import { Water } from "three/addons/objects/Water.js";

export function setupWaterSystem(params) {
  const { THREE, scene, renderer, root, SETTINGS, ground } = params || {};
  const noOp = { water: null, update: () => { }, dispose: () => { } };

  if (!THREE || !scene || !renderer || !root || !SETTINGS?.water) {
    return noOp;
  }

  const softReflection = SETTINGS?.mood?.softReflection === true;

  const waterRoot = root.getObjectByName("Water");
  if (!waterRoot) {
    console.warn("[Water] Node 'Water' not found in GLB.");
    return noOp;
  }

  const sourceMesh = findWaterSourceMesh(THREE, waterRoot, SETTINGS?.debug?.enabled === true);
  if (!sourceMesh) {
    console.warn("[Water] No mesh found under 'Water' node.");
    return noOp;
  }

  // Hide original water meshes from the GLB so we only see the Water.js surface.
  waterRoot.traverse((obj) => {
    if (obj.isMesh) obj.visible = false;
  });

  const sourcePosCount = sourceMesh.geometry?.attributes?.position?.count ?? 0;
  console.log("[Water] vertex count:", sourcePosCount);

  // Diagnostics: name + bbox + plane orientation hint.
  const sourceBox = new THREE.Box3().setFromObject(sourceMesh);
  const sourceSize = new THREE.Vector3();
  sourceBox.getSize(sourceSize);
  logWaterMeshInfo(sourceMesh.name, sourceSize.x, sourceSize.z);
  warnIfMeshTilted(THREE, sourceMesh);

  const flatNormals = createFlatNormalsTexture(THREE);
  const oceanNormals = createOceanNormalsTexture(THREE, 256);

  const waves = readWaveSettings(SETTINGS.water);
  if (softReflection) {
    // Calm ocean preset: softer reflection texture + slower motion (avoid shimmer).
    waves.distortionScale = 0.5;
    waves.timeScale = 0.09;
  }
  const distortion = clamp(waves.distortionScale, 0, 2);
  const normals = shouldUseOceanNormals(waves, distortion) ? oceanNormals : flatNormals;

  const { geometry: waterGeometry, ownsGeometry } = chooseWaterGeometry(THREE, sourceMesh, sourcePosCount);
  if (!waterGeometry) {
    return noOp;
  }

  const texSize = softReflection ? 512 : (SETTINGS.water.textureSize ?? 1024);
  const water = new Water(waterGeometry, {
    textureWidth: texSize,
    textureHeight: texSize,
    waterNormals: waves.debugMirror ? flatNormals : normals,
    sunDirection: new THREE.Vector3(1, 1, 1),
    sunColor: SETTINGS.water.sunColor,
    waterColor: SETTINGS.water.waterColor,
    distortionScale: waves.enabled ? distortion : 0,
    alpha: SETTINGS.water.alpha,
    fog: scene.fog !== undefined,
    clipBias: SETTINGS.water.clipBias ?? 0.0
  });

  if (water.material?.uniforms?.size && SETTINGS.water.size) {
    water.material.uniforms.size.value = SETTINGS.water.size;
  }
  if (water.material?.uniforms?.distortionScale) {
    water.material.uniforms.distortionScale.value = waves.enabled ? distortion : 0;
  }
  if (water.material) {
    water.material.transparent = true;
    water.material.depthWrite = false;
    // Reduce z-fighting if a coplanar ground/shadow plane exists.
    water.material.polygonOffset = true;
    water.material.polygonOffsetFactor = -1;
    water.material.polygonOffsetUnits = -1;
  }

  water.renderOrder = 10;
  water.position.copy(sourceMesh.position);
  water.quaternion.copy(sourceMesh.quaternion);
  water.scale.copy(sourceMesh.scale);

  // Ensure the Water.js mirror plane is horizontal in WORLD space.
  // Water.js uses the mesh rotation to derive the reflection plane from local +Z, so we must
  // align local +Z with world +Y, accounting for any parent transforms from the imported GLB.
  const parent = sourceMesh.parent || waterRoot;
  parent.updateWorldMatrix(true, false);
  const parentWorldQuat = new THREE.Quaternion();
  parent.getWorldQuaternion(parentWorldQuat);

  const upWorld = new THREE.Vector3(0, 1, 0);
  const desiredLocalNormal = upWorld.clone().applyQuaternion(parentWorldQuat.clone().invert()).normalize();
  const currentLocalNormal = new THREE.Vector3(0, 0, 1).applyQuaternion(water.quaternion).normalize();
  const qFix = new THREE.Quaternion().setFromUnitVectors(currentLocalNormal, desiredLocalNormal);
  water.quaternion.premultiply(qFix);

  const surfaceOffset = typeof SETTINGS.water.surfaceOffset === "number" ? SETTINGS.water.surfaceOffset : 0;
  if (surfaceOffset !== 0) {
    // Offset along world-up (expressed in parent local space) to avoid z-fighting.
    water.position.addScaledVector(desiredLocalNormal, surfaceOffset);
  }
  water.name = "Water_Surface";
  water.userData.isWater = true;

  (sourceMesh.parent || waterRoot).add(water);

  logWaterPlaneOrientation(THREE, water);

  let cachedPoints = [];
  let cachedReflectionFlags = [];
  const rebuildReflectionCache = () => {
    cachedPoints = [];
    cachedReflectionFlags = [];
    scene.traverse((obj) => {
      if (obj.isPoints) cachedPoints.push(obj);
      const ud = obj.userData;
      if (ud?.onlyReflection === true || ud?.ignoreReflection === true) {
        cachedReflectionFlags.push(obj);
      }
    });
  };
  rebuildReflectionCache();
  water.userData.rebuildReflectionCache = rebuildReflectionCache;

  const waterBefore = water.onBeforeRender;
  water.onBeforeRender = function (renderer, scene, camera, geometry, material, group) {
    let hiddenPoints = null;
    let groundVisible = null;
    let reflectionVisibility = null;

    // Default to hiding Points in reflections to avoid shimmer/aliasing.
    if (SETTINGS.water.hidePointsInReflection !== false) {
      hiddenPoints = [];
      for (const obj of cachedPoints) {
        if (!obj) continue;
        hiddenPoints.push({ obj, visible: obj.visible });
        obj.visible = false;
      }
    }

    if (SETTINGS.water.hideGroundInReflection && ground) {
      groundVisible = ground.visible;
      ground.visible = false;
    }

    // Respect userData flags for reflection-only / ignore-in-reflection objects.
    // This enables "proxy" background meshes that should only appear in the water reflection.
    reflectionVisibility = [];
    for (const obj of cachedReflectionFlags) {
      if (!obj) continue;
      const ud = obj.userData;
      if (!ud) continue;
      const only = ud.onlyReflection === true;
      const ignore = ud.ignoreReflection === true;
      if (!only && !ignore) continue;
      reflectionVisibility.push({ obj, visible: obj.visible });
      if (only) obj.visible = true;
      if (ignore) obj.visible = false;
    }
    if (reflectionVisibility.length === 0) reflectionVisibility = null;

    if (waterBefore) {
      waterBefore.call(this, renderer, scene, camera, geometry, material, group);
    }

    if (reflectionVisibility) {
      for (const item of reflectionVisibility) {
        item.obj.visible = item.visible;
      }
    }
    if (groundVisible !== null) {
      ground.visible = groundVisible;
    }
    if (hiddenPoints) {
      for (const item of hiddenPoints) {
        item.obj.visible = item.visible;
      }
    }
  };

  const update = (dt) => {
    if (!water?.material?.uniforms) return;

    const wavesNow = readWaveSettings(SETTINGS.water);
    if (SETTINGS?.mood?.softReflection === true) {
      wavesNow.distortionScale = 0.5;
      wavesNow.timeScale = 0.09;
    }
    const distNow = clamp(wavesNow.distortionScale, 0, 2);

    if (water.material.uniforms.distortionScale) {
      water.material.uniforms.distortionScale.value = wavesNow.enabled ? distNow : 0;
    }

    if (water.material.uniforms.normalSampler) {
      const targetNormals = shouldUseOceanNormals(wavesNow, distNow) ? oceanNormals : flatNormals;
      if (water.material.uniforms.normalSampler.value !== targetNormals) {
        water.material.uniforms.normalSampler.value = targetNormals;
      }
    }

    if (water.material.uniforms.time) {
      if (wavesNow.enabled && !wavesNow.freeze) {
        water.material.uniforms.time.value += dt * wavesNow.timeScale;
      }
    }
  };

  const dispose = () => {
    if (!water) return;
    if (water.parent) water.parent.remove(water);
    if (ownsGeometry && water.geometry?.dispose) water.geometry.dispose();
    if (water.material) {
      if (Array.isArray(water.material)) {
        water.material.forEach((mat) => mat.dispose && mat.dispose());
      } else if (water.material.dispose) {
        water.material.dispose();
      }
    }
    flatNormals?.dispose?.();
    oceanNormals?.dispose?.();
  };

  return { water, update, dispose };
}

function findWaterSourceMesh(THREE, waterRoot, debug = false) {
  if (waterRoot.isMesh) return waterRoot;

  const meshes = [];
  waterRoot.traverse((obj) => {
    if (obj.isMesh) meshes.push(obj);
  });

  if (meshes.length === 0) return null;
  if (meshes.length === 1) return meshes[0];

  // Prefer a thin, mostly-horizontal mesh (avoid accidentally picking big vertical walls/cylinders).
  const up = new THREE.Vector3(0, 1, 0);
  let best = meshes[0];
  let bestScore = -Infinity;

  for (const mesh of meshes) {
    const box = new THREE.Box3().setFromObject(mesh);
    const size = new THREE.Vector3();
    box.getSize(size);

    const maxXZ = Math.max(size.x, size.z, 1e-6);
    const flatness = size.y / maxXZ; // 0 = perfectly flat
    const area = size.x * size.z;

    const n = computeFirstTriangleWorldNormal(THREE, mesh);
    const alignment = n ? Math.abs(n.dot(up)) : 0; // 1 = aligned with world-up

    // Weighted score: strong bias for horizontal surfaces, then thinness, then footprint.
    const score = alignment * 10 + (1 - Math.min(flatness, 1)) * 2 + Math.log10(area + 1e-6);
    if (score > bestScore) {
      bestScore = score;
      best = mesh;
    }
  }

  if (debug) {
    console.log(`[Water] Water node has ${meshes.length} meshes; selected: ${best?.name || "(unnamed)"}`);
  }
  return best;
}

function chooseWaterGeometry(THREE, sourceMesh, vertexCount) {
  const geometry = sourceMesh?.geometry;
  if (!geometry) return { geometry: null, ownsGeometry: false };

  // Water.js assumes local +Z is the surface normal when building the reflection plane.
  // If the imported geometry's plane normal is not +Z (common with Blender->glTF XZ planes),
  // the reflection plane and the visible surface diverge -> "vertical invisible wall"/diagonal cut.
  const localNormal = computeFirstTriangleLocalNormal(THREE, geometry);
  const localZAlignment = localNormal ? Math.abs(localNormal.dot(new THREE.Vector3(0, 0, 1))) : 0;
  const axisMismatch = localZAlignment < 0.98;

  // Two triangles (indexed) => 4 vertices; non-indexed => 6 vertices.
  // Low-poly surfaces can show a diagonal seam in reflection/distortion.
  const lowPoly = vertexCount <= 6;

  if (!lowPoly && !axisMismatch) {
    return { geometry, ownsGeometry: false };
  }

  const reasons = [];
  if (lowPoly) reasons.push("low-poly");
  if (axisMismatch) reasons.push("geometry axis mismatch");
  console.log(`[Water] using generated PlaneGeometry(200x200 segments) (reason: ${reasons.join(", ")}).`);

  if (!geometry.boundingBox) {
    geometry.computeBoundingBox();
  }
  const box = geometry.boundingBox;
  const size = new THREE.Vector3();
  box.getSize(size);

  // We want "width x depth". Depending on authoring tool/export, the plane can be XY or XZ,
  // so pick X and (Z or Y) as the second dimension.
  let width = size.x;
  let depth = size.z;
  if (depth < 1e-4) depth = size.y;
  width = Math.max(width, 0.001);
  depth = Math.max(depth, 0.001);

  // IMPORTANT: Keep geometry unrotated (PlaneGeometry is XY, normal +Z).
  // Water.js assumes local +Z is the mirror normal and derives the reflection plane from the mesh transform.
  const plane = new THREE.PlaneGeometry(width, depth, 200, 200);
  return { geometry: plane, ownsGeometry: true };
}

function readWaveSettings(waterSettings) {
  const waves = waterSettings?.waves ?? {};
  const debugMirror = waterSettings?.debugMirror === true;
  const distortionScale = debugMirror ? 0 : (typeof waves.distortionScale === "number" ? waves.distortionScale : 0);
  const freeze = debugMirror ? true : (waves.freeze !== undefined ? waves.freeze : true);
  return {
    enabled: waves.enabled !== false,
    debugMirror,
    distortionScale,
    timeScale: typeof waves.timeScale === "number" ? waves.timeScale : 0.12,
    freeze
  };
}

function shouldUseOceanNormals(waves, distortionScale) {
  return waves.enabled && (distortionScale > 0 || !waves.freeze);
}

function createFlatNormalsTexture(THREE) {
  const size = 4;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const stride = i * 4;
    data[stride] = 128;
    data[stride + 1] = 128;
    data[stride + 2] = 255;
    data[stride + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  configureNormalsTexture(THREE, tex);
  return tex;
}

// Smooth ocean-like normals from a sine heightfield (no external assets).
function createOceanNormalsTexture(THREE, size = 256) {
  const data = new Uint8Array(size * size * 4);
  const twoPi = Math.PI * 2;
  // Water.js samples the normal texture at very low UV scales (uv/103, uv/107, ...).
  // So our generated texture must contain enough higher-frequency detail to be visible.
  const slopeScale = 0.0019;

  const layers = [
    { amp: 1.0, freq: 32, dirX: 0.92, dirY: 0.38, phase: 0.2 },
    { amp: 0.7, freq: 21, dirX: -0.35, dirY: 0.94, phase: 1.6 },
    { amp: 0.45, freq: 48, dirX: 0.12, dirY: -0.99, phase: -0.9 },
    { amp: 0.25, freq: 64, dirX: -0.78, dirY: -0.63, phase: 2.4 }
  ];

  const total = size * size;
  for (let i = 0; i < total; i++) {
    const x = i % size;
    const y = (i - x) / size;
    const u = x / size;
    const v = y / size;
    let dhdu = 0;
    let dhdv = 0;

    for (const layer of layers) {
      const s = layer.freq * (layer.dirX * u + layer.dirY * v);
      const angle = twoPi * s + layer.phase;
      const c = Math.cos(angle);
      const k = layer.amp * twoPi * layer.freq * c;
      dhdu += k * layer.dirX;
      dhdv += k * layer.dirY;
    }

    const nx = -dhdu * slopeScale;
    const ny = -dhdv * slopeScale;
    const nz = 1.0;
    const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
    const nxf = nx * invLen;
    const nyf = ny * invLen;
    const nzf = nz * invLen;

    const stride = i * 4;
    data[stride] = clampByte((nxf * 0.5 + 0.5) * 255);
    data[stride + 1] = clampByte((nyf * 0.5 + 0.5) * 255);
    data[stride + 2] = clampByte((nzf * 0.5 + 0.5) * 255);
    data[stride + 3] = 255;
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  configureNormalsTexture(THREE, tex);
  return tex;
}

function configureNormalsTexture(THREE, tex) {
  if (!tex) return;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
}

function logWaterMeshInfo(name, bboxX, bboxZ) {
  const safeName = name || "(unnamed)";
  console.log(
    `[Water] source mesh: ${safeName} | bbox x=${bboxX.toFixed(3)} z=${bboxZ.toFixed(3)}`
  );
}

function warnIfMeshTilted(THREE, mesh) {
  const up = new THREE.Vector3(0, 1, 0);
  const normal = computeFirstTriangleWorldNormal(THREE, mesh);
  if (!normal) return;
  const dot = Math.abs(normal.dot(up));
  if (dot < 0.98) {
    console.warn(`[Water] GLB Water mesh seems tilted (dot(up)=${dot.toFixed(3)}). Using a generated horizontal plane.`);
  }
}

function computeFirstTriangleWorldNormal(THREE, mesh) {
  const geom = mesh?.geometry;
  const pos = geom?.attributes?.position;
  if (!pos || pos.count < 3) return null;

  mesh.updateWorldMatrix(true, false);
  const ia = geom.index ? geom.index.getX(0) : 0;
  const ib = geom.index ? geom.index.getX(1) : 1;
  const ic = geom.index ? geom.index.getX(2) : 2;

  const a = new THREE.Vector3().fromBufferAttribute(pos, ia);
  const b = new THREE.Vector3().fromBufferAttribute(pos, ib);
  const c = new THREE.Vector3().fromBufferAttribute(pos, ic);

  const ab = new THREE.Vector3().subVectors(b, a);
  const ac = new THREE.Vector3().subVectors(c, a);
  const n = new THREE.Vector3().crossVectors(ab, ac);
  if (n.lengthSq() < 1e-10) return null;
  n.normalize();

  const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  n.applyMatrix3(normalMatrix).normalize();
  return n;
}

function computeFirstTriangleLocalNormal(THREE, geom) {
  const pos = geom?.attributes?.position;
  if (!pos || pos.count < 3) return null;

  const ia = geom.index ? geom.index.getX(0) : 0;
  const ib = geom.index ? geom.index.getX(1) : 1;
  const ic = geom.index ? geom.index.getX(2) : 2;

  const a = new THREE.Vector3().fromBufferAttribute(pos, ia);
  const b = new THREE.Vector3().fromBufferAttribute(pos, ib);
  const c = new THREE.Vector3().fromBufferAttribute(pos, ic);

  const ab = new THREE.Vector3().subVectors(b, a);
  const ac = new THREE.Vector3().subVectors(c, a);
  const n = new THREE.Vector3().crossVectors(ab, ac);
  if (n.lengthSq() < 1e-10) return null;
  n.normalize();
  return n;
}

function logWaterPlaneOrientation(THREE, water) {
  // Water.js mirror plane assumes local +Z is the surface normal.
  const up = new THREE.Vector3(0, 1, 0);
  const worldNormal = new THREE.Vector3(0, 0, 1);
  water.updateWorldMatrix(true, false);
  const q = new THREE.Quaternion();
  water.getWorldQuaternion(q);
  worldNormal.applyQuaternion(q).normalize();
  const dot = worldNormal.dot(up);
  const alignment = Math.abs(dot);
  console.log(
    `[Water] world normal: x=${worldNormal.x.toFixed(3)} y=${worldNormal.y.toFixed(3)} z=${worldNormal.z.toFixed(3)} | dot(up)=${dot.toFixed(3)}`
  );
  if (alignment < 0.98) {
    console.warn("[Water] Plane is tilted; reflections can clip.");
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function clampByte(value) {
  return clamp(Math.round(value), 0, 255);
}

import "./style.css";
import * as THREE from "three";

// Pós-processamento (Three examples)
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { BokehPass } from "three/examples/jsm/postprocessing/BokehPass.js";
import { FXAAShader } from "three/examples/jsm/shaders/FXAAShader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { setupWaterSystem } from "./waterSystem.js";
import { createLoaderUI } from "./loader.js";

// Environment (deixa vidro/pratinho MUITO mais bonito)
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// ---------------- SETTINGS (tweak here) ----------------
const SETTINGS = {
  render: {
    exposure: 0.88,
    pixelRatio: { desktop: 2, mobile: 1.4 }
  },
  camera: {
    fov: 55,
    near: 0.1,
    far: 200,
    target: { x: 0, y: 1.02, z: 0 },
    orbit: {
      radius: 3.3,
      min: 2.25,
      max: 5.2,
      azimuth: Math.PI,
      minAzimuth: -2.9,
      maxAzimuth: -0.2,
      polar: 1.15,
      minPolar: 1.05,
      maxPolar: 1.5,
      rotateSpeed: 0.006,
      zoomWheel: 0.35,
      zoomKeys: 1.25,
      damping: 0.10
    }
  },
  scene: {
    url: "/models/Scene_v13.glb"
  },
  debug: {
    enabled: true,
    logNodesOnLoad: false,
    cacheBustGLB: true
  },
  controls: {
    enableDamping: true,
    // When false, OrbitControls becomes "free": no zoom/angle clamps.
    // (Keep the limit numbers below for quick re-enable.)
    limitsEnabled: true,
    minDistance: 1.4,
    maxDistance: 4.6,
    // Limit vertical movement (no view below the table).
    minPolarAngle: 0.9,
    maxPolarAngle: 1.35,
    // Limit horizontal orbit to 100 degrees total, centered on current view.
    azimuthRangeDegrees: 100,
    targetOffset: { x: 0, y: 1.0, z: 0 }
  },
  mood: {
    // Paradise-on-the-sea vibe: subtle fog + softer water reflection + a bit more "magic" in city lights.
    fog: { enabled: true, density: 0.009, color: 0x05060b },
    // Low-lying "mystic" fog hugging the ground/water (no external textures).
    groundFog: {
      enabled: true,
      // Slightly brighter than the global fog so it reads against the dark water.
      // (Darker values tend to look like "nothing" because they only darken the already-dark sea.)
      color: 0x3a4a6b,
      // Overall opacity of the effect (it uses a soft radial fade + noise internally).
      opacity: 0.5,
      // Vertical thickness in world units (0.30 ~= 30cm in this scene scale).
      height: 0.30,
      // Base height above "sea level" to avoid z-fighting with the water surface.
      baseY: 0.08,
      // Coverage radius (should include the city horizon area).
      radius: 170,
      // Number of stacked layers to fake volume (more = thicker, but more fill-rate).
      layers: 4,
      // Noise scale and speed; keep low to avoid shimmer.
      noiseScale: 0.032,
      speed: 0.015,
      // When true, centers the fog on the chosen orbit target (table/bolo).
      followOrbitTarget: true
    },
    softReflection: true,
    cityMagic: {
      enabled: true,
      // A: subtle bloom tweak to help city lights read on the horizon (kept conservative to avoid blowout).
      bloomTweak: true,
      bloom: { strength: 0.62, radius: 0.42, threshold: 0.83 },
      // B: small emissive boost on city materials (only when emissive exists).
      emissiveBoost: 1.15
    }
  },
  water: {
    enabled: true,
    textureSize: 1024,
    alpha: 0.72,
    waterColor: 0x101820,
    size: 1.0,
    surfaceOffset: 0.002,
    debugMirror: false,
    waves: {
      enabled: true,
      distortionScale: 0.45,
      timeScale: 0.12,
      freeze: false
    },
    // Mirror baseline (stable): distortionScale=0, freeze=true
    // Preset bonito: distortionScale=0.45, timeScale=0.12, freeze=false
    // Avoid shimmer/noise in reflections from particles.
    hidePointsInReflection: true,
    clipBias: 0.002,
    sunColor: 0xffffff
  },
  flames: {
    enabled: true,
    nodes: ["Flame_L", "Flame_R"],
    width: 0.08,
    height: 0.16,
    color: 0xffb14d,
    opacity: 0.9,
    lightColor: 0xff9f3a,
    lightIntensity: 0.6,
    lightDistance: 1.6,
    flicker: { enabled: true, amount: 0.10, speed: 0.9, baseline: 0.90, smoothing: 12 },
    wobble: { enabled: true, amount: 0.06, speed1: 1.0, speed2: 2.0, smoothing: 12 }
  },
  frames: {
    yOffset: 0.12,
    fallbackY: 1.02,
    tiltX: -0.1,
    texture: {
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter
    },
    glass: {
      enabled: false,
      transmission: 0.9,
      thickness: 0.01,
      roughness: 0.03,
      ior: 1.45
    },
    size: {
      frame: { w: 0.38, h: 0.26, d: 0.03 },
      photo: { w: 0.32, h: 0.22 },
      glass: { w: 0.325, h: 0.225 }
    },
    depth: { photo: 0.016, glass: 0.017 },
    items: [
      { url: "/fotos/minha.jpg", x: -0.75, z: -0.62, rotY: Math.PI },
      { url: "/fotos/dela.jpg", x: 0.75, z: -0.62, rotY: Math.PI }
    ]
  },
  models: {
    table: {
      url: "/models/table.glb",
      targetDiameter: 1.9,
      scale: 1,
      rotateY: 0,
      yOffset: 0
    },
    cake: {
      url: "/models/cake.glb",
      targetDiameter: 1.15,
      scale: 1,
      rotateY: Math.PI,
      yOffset: 0.02
    },
    candles: {
      url: "/models/candle_model.glb",
      targetHeight: 0.22,
      scale: 1,
      rotateY: 0,
      yOffset: 0.02,
      count: 2,
      radius: 0
    }
  },
  background: {
    city: {
      enabled: true,
      url: "/models/city.glb",
      targetWidth: 18,
      scale: 1,
      rotateY: Math.PI,
      yOffset: -0.2,
      zOffset: 12
    },
    universe: {
      enabled: true,
      url: "/textures/universe_panorama.jpg",
      radius: 120,
      // (Legacy values kept for quick experimentation; the default sky is now a full 360 sphere.)
      height: 80,
      arcDegrees: 360,
      yOffset: 8,
      zOffset: 18,
      rotateY: 0,
      // Keep this at 1 to avoid visible repetition at the sphere seam (+X/-X extremes).
      // Only increase if your panorama is meant to tile seamlessly.
      repeatX: 1,
      reflectMode: "proxy360",
      // When true, renders the universe as a full 360 sphere (no visible edges).
      domeEnabled: true,
      domeRadius: 80
    }
  },
  picture: {
    enabled: true,
    url: "/models/picture.glb",
    targetWidth: 0.42,
    yOffset: 0.12,
    texture: {
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      flipY: false
    },
    items: [
      { photo: "/fotos/minha.jpg", x: -0.75, z: -0.62, rotY: Math.PI }
    ]
  },
  post: {
    bokeh: {
      enabled: false,
      focus: 1.6,
      aperture: 0.00022,
      maxblur: 0.008
    },
    bloom: {
      strength: 0.55,
      radius: 0.35,
      threshold: 0.85
    },
    vignette: {
      offset: 1.15,
      darkness: 1.05
    },
    fxaa: {
      enabled: true
    }
  }
};

const BLOOM_LAYER = 1;
const loaderUI = createLoaderUI({
  message: "Paciência é a chave do coração",
  onLoad: () => startRenderLoop()
});
const loadingManager = loaderUI.manager;
const gltfLoader = new GLTFLoader(loadingManager);
const textureLoader = new THREE.TextureLoader(loadingManager);

function beginFinalizeItems() {
  finalizeItemsPending = new Set(FINAL_ITEMS);
  for (const item of FINAL_ITEMS) {
    loadingManager?.itemStart?.(item);
  }
}

function endFinalizeItem(item) {
  if (!finalizeItemsPending?.has(item)) return;
  finalizeItemsPending.delete(item);
  loadingManager?.itemEnd?.(item);
}

function endAllFinalizeItems() {
  if (!finalizeItemsPending) return;
  for (const item of finalizeItemsPending) {
    loadingManager?.itemEnd?.(item);
  }
  finalizeItemsPending.clear();
}

async function yieldToMain() {
  if (globalThis.scheduler?.yield) {
    await globalThis.scheduler.yield();
  } else {
    await new Promise((r) => requestAnimationFrame(r));
  }
}

async function sleep(ms) {
  await new Promise((r) => window.setTimeout(r, ms));
}

// Chunked processing avoids long tasks that freeze the loader UI.
async function runInChunks(items, chunkSize, fnPerItem) {
  if (!items?.length) return;
  const size = Math.max(1, chunkSize | 0);
  for (let i = 0; i < items.length; i += 1) {
    fnPerItem(items[i], i);
    if ((i + 1) % size === 0) {
      await yieldToMain();
    }
  }
}

async function collectNodes(root, chunkSize = 240) {
  const nodes = [];
  if (!root) return nodes;
  const stack = [root];
  let processed = 0;
  while (stack.length) {
    const node = stack.pop();
    nodes.push(node);
    const children = node.children;
    if (children && children.length) {
      for (let i = children.length - 1; i >= 0; i -= 1) {
        stack.push(children[i]);
      }
    }
    processed += 1;
    if (processed % chunkSize === 0) {
      await yieldToMain();
    }
  }
  return nodes;
}

function createChunkProgress(total, chunkCount, prefix) {
  let released = 0;
  const safeTotal = Math.max(1, total | 0);
  const safeCount = Math.max(1, chunkCount | 0);
  const releaseToIndex = (index) => {
    const t = Math.min(1, (index + 1) / safeTotal);
    const target = Math.floor(t * safeCount);
    while (released < target) {
      endFinalizeItem(`${prefix}${released}`);
      released += 1;
    }
  };
  const releaseAll = () => {
    while (released < safeCount) {
      endFinalizeItem(`${prefix}${released}`);
      released += 1;
    }
  };
  return { releaseToIndex, releaseAll };
}

let scene, camera, renderer, composer, bloomComposer;
let fxaaPass;
let bgm;
let audioStarted = false;
let clock = new THREE.Clock();

let particles;
let controls;
let gltfScene;
let water;
let waterSystem;
let ground;
let universeMesh;
let universeDomeMesh;
let universeMeshReflection;
let groundFogGroup;
let groundFogMaterials = [];
let groundFogTime = 0;
let finalizePromise = null;
let renderStarted = false;
let firstFramePromise = null;
let firstFrameResolve = null;
let firstFrameResolved = false;
let firstFrameCount = 0;
const flames = [];
const orbitTarget = new THREE.Vector3();
const tmpV3 = new THREE.Vector3();
const FINALIZE_CHUNKS = 40;
const PREWARM_CHUNKS = 6;
const HOLD_98_MS = 300;
const BOOT_WARM_FRAMES = 3;
const FINALIZE_CHUNK_ITEMS = Array.from({ length: FINALIZE_CHUNKS }, (_, i) => `__finalize_chunk_${i}`);
const PREWARM_CHUNK_ITEMS = Array.from({ length: PREWARM_CHUNKS }, (_, i) => `__prewarm_chunk_${i}`);
const FINAL_ITEMS = [
  "__finalize:addScene__",
  "__finalize:teddyTune__",
  "__finalize:stripLights__",
  "__finalize:textureFiltering__",
  "__finalize:orbitTarget__",
  "__finalize:waterSystem__",
  "__finalize:flames__",
  "__prewarm:compile__",
  "__prewarm:warmFrames__",
  "__hold:98__",
  ...FINALIZE_CHUNK_ITEMS,
  ...PREWARM_CHUNK_ITEMS
];
let finalizeItemsPending = null;

const isMobile =
  matchMedia("(pointer:coarse)").matches ||
  /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);

init();

function startRenderLoop() {
  if (renderStarted) return firstFramePromise ?? Promise.resolve();
  renderStarted = true;
  firstFrameResolved = false;
  firstFrameCount = 0;
  firstFramePromise = new Promise((resolve) => {
    firstFrameResolve = resolve;
  });
  animate();
  return firstFramePromise;
}

function init() {
  // Scene
  scene = new THREE.Scene();
  applyMoodFog();

  // Camera
  camera = new THREE.PerspectiveCamera(
    SETTINGS.camera.fov,
    window.innerWidth / window.innerHeight,
    SETTINGS.camera.near,
    SETTINGS.camera.far
  );

  // Renderer
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(
    Math.min(
      devicePixelRatio,
      isMobile ? SETTINGS.render.pixelRatio.mobile : SETTINGS.render.pixelRatio.desktop
    )
  );

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = SETTINGS.render.exposure;

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // Anexa ao #app
  const app = document.querySelector("#app");
  app.innerHTML = "";
  app.appendChild(renderer.domElement);

  buildHUD();
  setupAudio();
  renderer.domElement.addEventListener("pointerdown", startAudioOnce);
  renderer.domElement.addEventListener("wheel", startAudioOnce, { passive: true });

  // Environment (deixa vidro/cerâmica com cara premium)
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  // Luzes
  addLights();

  // Fundo panorâmico (universo)
  loadUniverseBackground();

  // Chão (só pra sombras)
  ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.22 }));
  ground.material.polygonOffset = true;
  ground.material.polygonOffsetFactor = 1;
  ground.material.polygonOffsetUnits = 1;
  // Prevent the shadow receiver plane from "winning" the depth test against the water surface.
  ground.material.depthWrite = false;
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.position.y = -0.05;
  scene.add(ground);

  // Low-lying fog layer (optional, cinematic).
  setupGroundFog();

  // Cena principal (GLB)
  loadScene();

  // Fundo: luzinhas e partículas
  addFairyLights(isMobile ? 700 : 1400);
  // addParticles(isMobile ? 450 : 900); // removed: keeps table area clean

  // Pós-processamento: bloom + DOF + vinheta
  setupPost();

  // Resize
  window.addEventListener("resize", onResize);
  onResize();
}

function buildHUD() {
  const hud = document.createElement("div");
  hud.id = "hud";
  hud.innerHTML = `
    <div id="title">🌙 Noite com luzinhas</div>
    <div id="subtitle">Arraste para orbitar • Scroll ou I/O para zoom</div>
    <div id="hint">Dica: Segure Shift + I/O para zoom mais rápido</div>
  `;
  document.body.appendChild(hud);
}

function setupAudio() {
  bgm = new Audio("/audio/musica.mp3");
  bgm.preload = "none"; // lowest RAM use
  bgm.loop = true;
  bgm.volume = 0.5;
  bgm.playsInline = true;
}

function startAudioOnce() {
  if (!bgm || audioStarted) return;
  audioStarted = true;
  bgm.play().catch(() => {
    audioStarted = false;
  });
}

function addLights() {
  const ambient = new THREE.AmbientLight(0xffffff, 0.22);
  scene.add(ambient);

  const key = new THREE.SpotLight(0xffd2a6, 2.2, 20, Math.PI / 6, 0.55, 1.0);
  key.position.set(2.8, 4.6, 2.2);
  key.target.position.set(0, 1.0, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.00015;
  scene.add(key, key.target);

  const rim = new THREE.DirectionalLight(0x7aa7ff, 0.55);
  rim.position.set(-4, 3.5, -3);
  scene.add(rim);

  const fill = new THREE.PointLight(0xff6aa2, 0.6, 10);
  fill.position.set(-2.0, 1.8, 2.2);
  scene.add(fill);
}

function applyMoodFog() {
  const cfg = SETTINGS.mood?.fog;
  if (!cfg?.enabled) {
    if (scene) scene.fog = null;
    return;
  }
  scene.fog = new THREE.FogExp2(cfg.color ?? 0x05060b, cfg.density ?? 0.009);
}

function disposeGroundFog() {
  if (!groundFogGroup) return;
  scene.remove(groundFogGroup);
  groundFogGroup.traverse((obj) => {
    if (obj.geometry?.dispose) obj.geometry.dispose();
    if (obj.material?.dispose) obj.material.dispose();
  });
  groundFogGroup = null;
  groundFogMaterials = [];
  groundFogTime = 0;
}

function setupGroundFog() {
  disposeGroundFog();

  const cfg = SETTINGS.mood?.groundFog;
  if (!cfg?.enabled) return;

  const radius = Math.max(1, cfg.radius ?? 120);
  const layers = Math.max(1, Math.min(6, Math.floor(cfg.layers ?? 3)));
  const height = Math.max(0.01, cfg.height ?? 0.30);
  const baseY = typeof cfg.baseY === "number" ? cfg.baseY : 0.02;
  const opacity = THREE.MathUtils.clamp(cfg.opacity ?? 0.18, 0, 1);
  const noiseScale = Math.max(0.0001, cfg.noiseScale ?? 0.045);
  const speed = Math.max(0.0, cfg.speed ?? 0.02);
  const color = new THREE.Color(cfg.color ?? 0x07080f);

  // Geometry slightly larger than the fade radius so you never see a hard edge.
  const size = radius * 2.6;
  const geo = new THREE.PlaneGeometry(size, size, 1, 1);
  geo.rotateX(-Math.PI / 2);

  const makeMaterial = (layerT, seed) => {
    const layerStrength = THREE.MathUtils.lerp(1.0, 0.25, layerT);
    return new THREE.ShaderMaterial({
      transparent: true,
      toneMapped: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uRadius: { value: radius },
        uOpacity: { value: opacity * layerStrength },
        uColor: { value: color.clone() },
        uNoiseScale: { value: noiseScale },
        uSpeed: { value: speed },
        uSeed: { value: new THREE.Vector2(seed.x, seed.y) }
      },
      vertexShader: `
        varying vec2 vLocalXZ;
        varying vec3 vWorldPos;
        void main() {
          vLocalXZ = position.xz;
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorldPos = world.xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        #include <tonemapping_pars_fragment>
        #include <colorspace_pars_fragment>

        uniform float uTime;
        uniform float uRadius;
        uniform float uOpacity;
        uniform vec3 uColor;
        uniform float uNoiseScale;
        uniform float uSpeed;
        uniform vec2 uSeed;

        varying vec2 vLocalXZ;
        varying vec3 vWorldPos;

        float hash(vec2 p) {
          // Stable, low-cost hash.
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          // Smooth interpolation.
          vec2 u = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.55;
          // Keep octaves low to avoid shimmer/aliasing.
          for (int i = 0; i < 3; i++) {
            v += a * noise(p);
            p = p * 2.02 + 17.0;
            a *= 0.55;
          }
          return v;
        }

        void main() {
          float d = length(vLocalXZ) / uRadius;
          // Smooth radial fade (kills the square edge completely).
          // Start fading earlier so the fog reads as a "patch" instead of a perfectly flat layer.
          float radial = 1.0 - smoothstep(0.0, 1.0, d);

          vec2 p = vWorldPos.xz * uNoiseScale + uSeed;
          p += vec2(uTime * uSpeed, uTime * uSpeed * 0.77);
          float n = fbm(p);
          // Keep a baseline so the fog doesn't disappear entirely (still smooth / no shimmer).
          n = mix(0.55, 1.0, smoothstep(0.15, 0.90, n));

          float a = uOpacity * radial * n;
          if (a <= 0.001) discard;

          gl_FragColor = vec4(uColor, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
  };

  const group = new THREE.Group();
  group.name = "GroundFog";

  for (let i = 0; i < layers; i++) {
    const t = layers === 1 ? 0 : i / (layers - 1);
    const y = baseY + t * height;
    const seed = new THREE.Vector2(10.0 + i * 37.0, 20.0 + i * 53.0);
    const mat = makeMaterial(t, seed);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = y;
    mesh.renderOrder = 11; // render after the water surface (water uses renderOrder=10)
    mesh.userData.ignoreBloom = true;
    // Fog is a screen-space vibe layer; keep it OUT of planar reflections to avoid shimmer/feedback.
    mesh.userData.ignoreReflection = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    groundFogMaterials.push(mat);
  }

  groundFogGroup = group;
  scene.add(group);
  if (SETTINGS.debug?.enabled) {
    console.log(`[GroundFog] enabled: layers=${layers}, radius=${radius}, height=${height}, baseY=${baseY}`);
  }
}

function updateGroundFog(dt) {
  if (!groundFogGroup) return;
  const cfg = SETTINGS.mood?.groundFog;
  if (!cfg?.enabled) return;
  groundFogTime += dt;
  for (const mat of groundFogMaterials) {
    if (mat?.uniforms?.uTime) mat.uniforms.uTime.value = groundFogTime;
  }

  // Anchor the fog layer to the actual Water surface height so it stays visible
  // even if the imported GLB "Water" node isn't exactly at y=0.
  if (water) {
    water.getWorldPosition(tmpV3);
    groundFogGroup.position.y = tmpV3.y;
  }
}

async function finalizeSceneHeavyWork(gltf) {
  gltfScene = gltf.scene;
  scene.add(gltfScene);
  gltfScene.updateWorldMatrix(true, true);
  endFinalizeItem("__finalize:addScene__");
  await yieldToMain();

  const nodes = await collectNodes(gltfScene, 240);

  await tuneTeddyBear(gltfScene, nodes);
  endFinalizeItem("__finalize:teddyTune__");
  await yieldToMain();

  if (SETTINGS.debug.logNodesOnLoad) {
    debugListAllNodes(gltfScene, nodes);
  }

  const chunkProgress = createChunkProgress(nodes.length, FINALIZE_CHUNKS, "__finalize_chunk_");
  const glbLights = [];
  await runInChunks(nodes, 120, (obj, index) => {
    if (obj.isLight) glbLights.push(obj);
    chunkProgress.releaseToIndex(index);
  });
  for (const light of glbLights) {
    light.parent?.remove(light);
  }
  endFinalizeItem("__finalize:stripLights__");
  await yieldToMain();

  await applyTextureFiltering(gltfScene, nodes, chunkProgress.releaseToIndex);
  await disableFrustumCullingByName(gltfScene, "City", nodes);
  if (SETTINGS.mood?.cityMagic?.enabled) {
    const cityNode = findNodeLoose(gltfScene, "City", nodes);
    if (cityNode) applyCityMagic(cityNode);
  }
  chunkProgress.releaseAll();
  endFinalizeItem("__finalize:textureFiltering__");
  await yieldToMain();

  const orbitInfo = computeOrbitBaseTarget(gltfScene, nodes);
  const finalTarget = orbitInfo.target.clone();
  if (orbitInfo.applyOffset) {
    const offset = SETTINGS.controls.targetOffset;
    if (offset) {
      finalTarget.add(new THREE.Vector3(offset.x, offset.y, offset.z));
    }
  }
  orbitTarget.copy(finalTarget);
  if (groundFogGroup && SETTINGS.mood?.groundFog?.followOrbitTarget !== false) {
    groundFogGroup.position.x = finalTarget.x;
    groundFogGroup.position.z = finalTarget.z;
  }

  applyInitialCamera(finalTarget);
  setupOrbitControls(finalTarget, false);
  endFinalizeItem("__finalize:orbitTarget__");
  await yieldToMain();

  if (SETTINGS.debug.enabled) {
    console.log(`Orbit target reason: ${orbitInfo.reason}`);
    if (orbitInfo.foundName) {
      console.log(`Orbit target node: ${orbitInfo.foundName}`);
    }
  }

  if (SETTINGS.water?.enabled) {
    if (waterSystem) {
      waterSystem.dispose();
      waterSystem = null;
      water = null;
    }
    waterSystem = setupWaterSystem({
      THREE,
      scene,
      renderer,
      root: gltfScene,
      SETTINGS,
      textureLoader,
      findNodeLoose,
      ground
    });
    water = waterSystem?.water ?? null;
  }
  endFinalizeItem("__finalize:waterSystem__");
  await yieldToMain();
  if (SETTINGS.flames?.enabled) {
    setupFlames(gltfScene);
  }
  endFinalizeItem("__finalize:flames__");
}

async function tuneTeddyBear(root, nodes) {
  if (!root) return;
  const teddy = nodes
    ? nodes.find((obj) => obj.name === "Teddy_Bear")
    : root.getObjectByName("Teddy_Bear");
  if (!teddy) {
    console.warn("[Teddy] Teddy_Bear not found");
    return;
  }

  const roughnessMin = 0.8;
  const metalnessMax = 0.15;
  const envMax = 0.5;
  const clearcoatMax = 0.15;
  const clearcoatRoughnessMin = 0.85;

  const teddyNodes = await collectNodes(teddy, 120);
  await runInChunks(teddyNodes, 120, (obj) => {
    obj.userData.ignoreReflection = true;
    obj.layers.disable(BLOOM_LAYER);
    // Optional perf tweak (keep commented unless needed):
    // if (obj.isMesh) { obj.castShadow = false; obj.receiveShadow = false; }

    if (!obj.isMesh || !obj.material) return;
    const materialsList = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of materialsList) {
      if (!mat) continue;
      const isPBR = mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial || ("roughness" in mat || "metalness" in mat);
      if (!isPBR) continue;

      if (typeof mat.roughness === "number") {
        mat.roughness = Math.max(mat.roughness, roughnessMin);
      }
      if (typeof mat.metalness === "number") {
        mat.metalness = Math.min(mat.metalness, metalnessMax);
      }
      if (typeof mat.envMapIntensity === "number") {
        mat.envMapIntensity = Math.min(mat.envMapIntensity * 0.5, envMax);
      }
      if (typeof mat.clearcoat === "number") {
        mat.clearcoat = Math.min(mat.clearcoat, clearcoatMax);
      }
      if (typeof mat.clearcoatRoughness === "number") {
        mat.clearcoatRoughness = Math.max(mat.clearcoatRoughness, clearcoatRoughnessMin);
      }
      mat.needsUpdate = true;
    }
  });
}

function waitForPostReady(maxFrames = 20) {
  if (composer && bloomComposer) return Promise.resolve(true);
  return new Promise((resolve) => {
    let frames = 0;
    const tick = () => {
      if (composer && bloomComposer) {
        resolve(true);
        return;
      }
      frames += 1;
      if (frames >= maxFrames) {
        resolve(false);
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

async function prewarmGPU() {
  const postReady = await waitForPostReady();
  if (!postReady || !renderer || !scene || !camera || !composer) return;

  // Let layout settle before compiling shaders.
  await new Promise((r) => requestAnimationFrame(r));
  await new Promise((r) => requestAnimationFrame(r));

  const warmFrames = 2;
  const prewarmProgress = createChunkProgress(1 + warmFrames, PREWARM_CHUNKS, "__prewarm_chunk_");
  let prewarmStep = 0;

  await yieldToMain();
  if (typeof renderer.compile === "function") {
    renderer.compile(scene, camera);
  }
  await new Promise((r) => requestAnimationFrame(r));
  endFinalizeItem("__prewarm:compile__");
  prewarmProgress.releaseToIndex(prewarmStep);
  prewarmStep += 1;
  await yieldToMain();

  // Warm a few frames so the first visible render is smooth.
  for (let i = 0; i < warmFrames; i += 1) {
    renderBloom();
    composer.render();
    await yieldToMain();
    prewarmProgress.releaseToIndex(prewarmStep);
    prewarmStep += 1;
  }
  endFinalizeItem("__prewarm:warmFrames__");
  prewarmProgress.releaseAll();
}

async function loadScene() {
  // If loading stalls in production, consider offline GLB optimization to cut draw calls/triangles:
  // Example (gltfpack): ./gltfpack -i input.glb -v -cc -tc -ts 0.5 -o output.glb
  // Compression (meshopt/draco) helps download/decode; reducing triangles/draw calls helps runtime.
  // Stage heavy finalize work as virtual items to avoid the "94%" plateau.
  beginFinalizeItems();
  try {
    const gltf = await gltfLoader.loadAsync(withCacheBust(SETTINGS.scene.url));
    finalizePromise = finalizeSceneHeavyWork(gltf);
    await finalizePromise;
    try {
      await prewarmGPU();
    } catch (err) {
      if (SETTINGS.debug?.enabled) {
        console.warn("GPU prewarm skipped:", err);
      }
    }
    // Hold briefly near ~98% as a visual beat (no heavy work here).
    await yieldToMain();
    await yieldToMain();
    await sleep(HOLD_98_MS);
    endFinalizeItem("__hold:98__");
  } catch (err) {
    console.error("Failed to load scene.glb:", err);
  } finally {
    // Ensure a frame boundary passes before releasing the hold.
    await new Promise((r) => requestAnimationFrame(r));
    endAllFinalizeItems();
  }
}

function setupOrbitControls(target, applyOffset = true) {
  if (!controls) {
    controls = new OrbitControls(camera, renderer.domElement);
  }
  controls.enableDamping = SETTINGS.controls.enableDamping;
  if (SETTINGS.controls.limitsEnabled) {
    controls.minDistance = SETTINGS.controls.minDistance;
    controls.maxDistance = SETTINGS.controls.maxDistance;
    controls.minPolarAngle = SETTINGS.controls.minPolarAngle;
    controls.maxPolarAngle = SETTINGS.controls.maxPolarAngle;
  } else {
    // Unclamped OrbitControls.
    controls.minDistance = 0;
    controls.maxDistance = Infinity;
    controls.minPolarAngle = 0;
    controls.maxPolarAngle = Math.PI;
    controls.minAzimuthAngle = -Infinity;
    controls.maxAzimuthAngle = Infinity;
  }
  controls.target.copy(target);
  controls.update();
  const offset = SETTINGS.controls.targetOffset;
  if (applyOffset && offset) {
    controls.target.add(new THREE.Vector3(offset.x, offset.y, offset.z));
  }
  if (SETTINGS.controls.limitsEnabled && typeof SETTINGS.controls.azimuthRangeDegrees === "number") {
    const halfRange = THREE.MathUtils.degToRad(SETTINGS.controls.azimuthRangeDegrees * 0.5);
    const center = controls.getAzimuthalAngle();
    controls.minAzimuthAngle = center - halfRange;
    controls.maxAzimuthAngle = center + halfRange;
  }
  controls.update();
}

function applyInitialCamera(target) {
  const orbit = SETTINGS.camera.orbit;
  const sinP = Math.sin(orbit.polar);
  const x = orbit.radius * sinP * Math.cos(orbit.azimuth);
  const y = orbit.radius * Math.cos(orbit.polar);
  const z = orbit.radius * sinP * Math.sin(orbit.azimuth);
  camera.position.set(target.x + x, target.y + y, target.z + z);
  camera.lookAt(target);
}

function withCacheBust(url) {
  if (!SETTINGS.debug.cacheBustGLB) return url;
  const stamp = Date.now();
  return url.includes("?") ? `${url}&v=${stamp}` : `${url}?v=${stamp}`;
}

function normalizeNodeName(value) {
  if (!value) return "";
  let s = value.toString().trim().toLowerCase();
  s = s.replace(/\s+/g, " ");
  s = s.replace(/\.\d+$/g, "");
  return s;
}

function findNodeLoose(root, desiredName, nodes) {
  const desired = normalizeNodeName(desiredName);
  if (!desired) return null;
  let found = null;
  const list = nodes || null;
  if (list) {
    for (const obj of list) {
      if (found) break;
      const normalized = normalizeNodeName(obj.name);
      if (!normalized) continue;
      if (
        normalized === desired ||
        normalized.startsWith(desired) ||
        normalized.includes(desired)
      ) {
        found = obj;
      }
    }
  } else {
    root.traverse((obj) => {
      if (found) return;
      const normalized = normalizeNodeName(obj.name);
      if (!normalized) return;
      if (
        normalized === desired ||
        normalized.startsWith(desired) ||
        normalized.includes(desired)
      ) {
        found = obj;
      }
    });
  }
  return found;
}

function computeOrbitBaseTarget(root, nodes) {
  const orbitNode = findNodeLoose(root, "OrbitTarget", nodes);
  if (orbitNode) {
    const target = new THREE.Vector3();
    orbitNode.getWorldPosition(target);
    return { target, applyOffset: false, reason: "OrbitTarget", foundName: orbitNode.name };
  }

  const tableInfo = getNodeCenter(root, "Table", nodes);
  if (tableInfo) {
    return { target: tableInfo.center, applyOffset: true, reason: "Table bbox center", foundName: tableInfo.name };
  }

  const cakeInfo = getNodeCenter(root, "Cake", nodes);
  if (cakeInfo) {
    return { target: cakeInfo.center, applyOffset: true, reason: "Cake bbox center", foundName: cakeInfo.name };
  }

  const target = new THREE.Vector3();
  new THREE.Box3().setFromObject(root).getCenter(target);
  return { target, applyOffset: true, reason: "Scene bbox center (fallback)", foundName: null };
}

function getNodeCenter(root, name, nodes) {
  const node = findNodeLoose(root, name, nodes);
  if (!node) return null;
  const center = new THREE.Vector3();
  new THREE.Box3().setFromObject(node).getCenter(center);
  return { center, name: node.name };
}

function getNodeTopCenter(root, name, nodes) {
  const node = findNodeLoose(root, name, nodes);
  if (!node) return null;
  const box = new THREE.Box3().setFromObject(node);
  const center = new THREE.Vector3();
  box.getCenter(center);
  center.y = box.max.y;
  return { center, name: node.name };
}

function isNearOrigin(pos, eps = 0.0005) {
  return pos.lengthSq() < eps * eps;
}

function debugListAllNodes(root, nodes) {
  const rows = [];
  const list = nodes || null;
  if (list) {
    for (const obj of list) {
      rows.push({
        name: obj.name && obj.name.trim().length ? obj.name : "<no-name>",
        type: obj.type
      });
    }
  } else {
    root.traverse((obj) => {
      rows.push({
        name: obj.name && obj.name.trim().length ? obj.name : "<no-name>",
        type: obj.type
      });
    });
  }
  console.table(rows);
  const orbitRows = rows.filter((row) => row.name.toLowerCase().includes("orbit"));
  console.table(orbitRows);
}

async function disableFrustumCullingByName(root, name, nodes) {
  const node = findNodeLoose(root, name, nodes);
  if (!node) return false;
  const subNodes = await collectNodes(node, 120);
  await runInChunks(subNodes, 120, (obj) => {
    obj.frustumCulled = false;
  });
  return true;
}

async function applyTextureFiltering(root, nodes, onProgress) {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const seen = new Set();
  const textureKeys = [
    "map",
    "emissiveMap",
    "metalnessMap",
    "roughnessMap",
    "normalMap",
    "aoMap",
    "alphaMap"
  ];
  const list = nodes || await collectNodes(root, 200);
  await runInChunks(list, 120, (obj, index) => {
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;
      for (const key of textureKeys) {
        const tex = mat[key];
        if (!tex || seen.has(tex)) continue;
        tex.anisotropy = maxAniso;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = true;
        tex.needsUpdate = true;
        seen.add(tex);
      }
    }
    if (onProgress) onProgress(index);
  });
}

function findNodeByName(root, name) {
  const direct = root.getObjectByName(name);
  if (direct) return direct;
  const lower = name.trim().toLowerCase();
  let foundExact = null;
  let foundPartial = null;
  root.traverse((obj) => {
    if (!obj.name) return;
    const nodeName = obj.name.trim().toLowerCase();
    if (nodeName === lower) {
      foundExact = obj;
    } else if (!foundPartial && nodeName.includes(lower)) {
      foundPartial = obj;
    }
  });
  return foundExact || foundPartial;
}

function setupFlames(root) {
  const nodes = findFlameNodes(root);

  if (!nodes.length) return;

  const flameTexture = createFlameTexture();
  const baseMat = new THREE.MeshBasicMaterial({
    map: flameTexture,
    color: SETTINGS.flames.color,
    transparent: true,
    opacity: SETTINGS.flames.opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  const anchors = resolveFlameAnchors(root, nodes);
  if (!anchors.length) return;

  for (const anchor of anchors) {
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(SETTINGS.flames.width, SETTINGS.flames.height),
      baseMat.clone()
    );
    plane.position.y = SETTINGS.flames.height * 0.5;
    plane.layers.enable(BLOOM_LAYER);

    const light = new THREE.PointLight(
      SETTINGS.flames.lightColor,
      SETTINGS.flames.lightIntensity,
      SETTINGS.flames.lightDistance
    );
    light.position.y = SETTINGS.flames.height * 0.4;

    const group = new THREE.Group();
    group.add(plane);
    group.add(light);
    group.position.copy(anchor.position);
    scene.add(group);

    flames.push({
      mesh: plane,
      light,
      group,
      baseScale: plane.scale.clone(),
      baseIntensity: SETTINGS.flames.lightIntensity,
      seed: Math.random() * Math.PI * 2,
      currentIntensity: SETTINGS.flames.lightIntensity,
      currentWobble: 1.0
    });
  }
}

function findFlameNodes(root) {
  const nodes = [];
  const names = SETTINGS.flames?.nodes ?? ["Flame_L", "Flame_R"];
  const seen = new Set();
  for (const name of names) {
    const node = findNodeLoose(root, name);
    if (node && !seen.has(node.uuid)) {
      nodes.push(node);
      seen.add(node.uuid);
    }
  }
  if (nodes.length) return nodes;
  root.traverse((obj) => {
    const norm = normalizeNodeName(obj.name);
    if (norm.includes("flame") && !seen.has(obj.uuid)) {
      nodes.push(obj);
      seen.add(obj.uuid);
    }
  });
  return nodes;
}

function resolveFlameAnchors(root, nodes) {
  const anchors = [];
  for (const node of nodes) {
    const pos = new THREE.Vector3();
    node.getWorldPosition(pos);
    if (!isNearOrigin(pos)) {
      anchors.push({ position: pos });
    }
  }
  if (anchors.length) return anchors;

  return anchors;
}

function createFlameTexture() {
  const w = 64;
  const h = 128;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createRadialGradient(w * 0.5, h * 0.85, 2, w * 0.5, h * 0.85, w * 0.6);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,220,120,0.95)");
  grad.addColorStop(0.6, "rgba(255,140,40,0.6)");
  grad.addColorStop(1, "rgba(255,80,0,0)");

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function debugListMeshNames(root) {
  root.traverse((obj) => {
    if (obj.isMesh) console.log(obj.name);
  });
}

async function loadModels() {
  let tableTopY = SETTINGS.frames.fallbackY;
  let tableRadius = 1.0;
  let cakeRadius = 0.4;

  try {
    const tableGltf = await gltfLoader.loadAsync(SETTINGS.models.table.url);
    const table = tableGltf.scene;
    applyShadows(table);
    prepareModel(table, SETTINGS.models.table);
    table.position.y += SETTINGS.models.table.yOffset;
    table.updateWorldMatrix(true, true);
    const tableBox = new THREE.Box3().setFromObject(table);
    const tableSize = new THREE.Vector3();
    tableBox.getSize(tableSize);
    tableTopY = tableBox.max.y;
    tableRadius = Math.max(tableSize.x, tableSize.z) * 0.5;
    group.add(table);
  } catch (err) {
    console.error("Failed to load table model:", err);
  }

  if (SETTINGS.picture?.enabled) {
    await loadPictureFrames(tableTopY);
  } else {
    addPhotoFrames(tableTopY);
  }

  try {
    const cakeGltf = await gltfLoader.loadAsync(SETTINGS.models.cake.url);
    const cake = cakeGltf.scene;
    applyShadows(cake);
    prepareModel(cake, SETTINGS.models.cake);
    cake.position.y += tableTopY + SETTINGS.models.cake.yOffset;
    cake.updateWorldMatrix(true, true);
    const cakeBox = new THREE.Box3().setFromObject(cake);
    const cakeSize = new THREE.Vector3();
    cakeBox.getSize(cakeSize);
    cakeRadius = Math.max(cakeSize.x, cakeSize.z) * 0.5;
    group.add(cake);
  } catch (err) {
    console.error("Failed to load cake model:", err);
  }

  try {
    const candleGltf = await gltfLoader.loadAsync(SETTINGS.models.candles.url);
    const candleSource = candleGltf.scene;
    applyShadows(candleSource);
    const candleData = prepareModel(candleSource, SETTINGS.models.candles);
    const candleBaseY = -candleData.box.min.y;
    let candleRadius = SETTINGS.models.candles.radius;
    if (!candleRadius) {
      candleRadius = Math.min(tableRadius * 0.75, cakeRadius + 0.35);
    }
    const count = SETTINGS.models.candles.count;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const candle = candleSource.clone(true);
      candle.position.set(
        Math.cos(a) * candleRadius,
        tableTopY + candleBaseY + SETTINGS.models.candles.yOffset,
        Math.sin(a) * candleRadius
      );
      candle.rotation.y += SETTINGS.models.candles.rotateY;
      group.add(candle);
    }
  } catch (err) {
    console.error("Failed to load candle model:", err);
  }
}

function prepareModel(model, cfg) {
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  box.getSize(size);

  let fitScale = 1;
  if (cfg.targetWidth) {
    fitScale = cfg.targetWidth / Math.max(size.x, 0.0001);
  } else if (cfg.targetDiameter) {
    fitScale = cfg.targetDiameter / Math.max(size.x, size.z);
  } else if (cfg.targetHeight) {
    fitScale = cfg.targetHeight / Math.max(size.y, 0.0001);
  }

  model.scale.multiplyScalar(fitScale * (cfg.scale ?? 1));
  model.rotation.y += (cfg.rotateY ?? 0);
  model.updateWorldMatrix(true, true);

  const scaledBox = new THREE.Box3().setFromObject(model);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);
  model.position.x += -center.x;
  model.position.z += -center.z;
  model.updateWorldMatrix(true, true);

  const finalBox = new THREE.Box3().setFromObject(model);
  model.position.y += -finalBox.min.y;
  model.updateWorldMatrix(true, true);

  return { box: new THREE.Box3().setFromObject(model) };
}

function applyShadows(root) {
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
}

async function loadCityBackground() {
  const cityCfg = SETTINGS.background?.city;
  if (!cityCfg?.enabled) return;
  try {
    const gltf = await gltfLoader.loadAsync(cityCfg.url);
    const city = gltf.scene;
    applyNoShadows(city);
    prepareModel(city, cityCfg);
    city.position.y += cityCfg.yOffset ?? 0;
    city.position.z += cityCfg.zOffset ?? 0;
    city.updateWorldMatrix(true, true);
    scene.add(city);

    if (SETTINGS.mood?.cityMagic?.enabled) {
      applyCityMagic(city);
    }
  } catch (err) {
    console.error("Failed to load city model:", err);
  }
}

function applyCityMagic(root) {
  const cfg = SETTINGS.mood?.cityMagic;
  if (!cfg?.enabled) return;
  const boost = typeof cfg.emissiveBoost === "number" ? cfg.emissiveBoost : 1.0;
  if (boost === 1.0) return;

  root.traverse((obj) => {
    if (!obj.isMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;
      if (mat.emissive && typeof mat.emissiveIntensity === "number") {
        mat.emissiveIntensity *= boost;
        mat.needsUpdate = true;
      }
    }
  });
}

function loadUniverseBackground() {
  const bgCfg = SETTINGS.background?.universe;
  if (!bgCfg?.enabled || !bgCfg.url) return;
  if (universeMesh) {
    scene.remove(universeMesh);
    if (universeMesh.material?.map) universeMesh.material.map.dispose();
    if (universeMesh.material?.dispose) universeMesh.material.dispose();
    if (universeMesh.geometry?.dispose) universeMesh.geometry.dispose();
    universeMesh = null;
  }
  if (universeDomeMesh) {
    scene.remove(universeDomeMesh);
    if (universeDomeMesh.material?.dispose) universeDomeMesh.material.dispose();
    if (universeDomeMesh.geometry?.dispose) universeDomeMesh.geometry.dispose();
    universeDomeMesh = null;
  }
  if (universeMeshReflection) {
    scene.remove(universeMeshReflection);
    universeMeshReflection.traverse((obj) => {
      if (obj.geometry?.dispose) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach((mat) => mat.dispose && mat.dispose());
        } else if (obj.material.dispose) {
          obj.material.dispose();
        }
      }
    });
    universeMeshReflection = null;
  }
  textureLoader.load(
    bgCfg.url,
    (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      const repeatX = Math.max(1, bgCfg.repeatX ?? 1);
      if (repeatX > 1) {
        tex.wrapS = THREE.RepeatWrapping;
        tex.repeat.set(repeatX, 1);
      }
      tex.needsUpdate = true;
      const radius = bgCfg.radius ?? 80;

      // Sky: full 360 sphere (no edges / "fim do mundo"). Reuses the same panorama texture.
      const sphereRadius = Math.max(radius, bgCfg.domeRadius ?? 0);
      const sphereGeo = new THREE.SphereGeometry(sphereRadius, 64, 40);
      const sphereMat = new THREE.MeshBasicMaterial({
        map: tex,
        side: THREE.BackSide,
        depthWrite: false
      });
      const skySphere = new THREE.Mesh(sphereGeo, sphereMat);
      skySphere.position.y = bgCfg.yOffset ?? 0;
      skySphere.position.z = bgCfg.zOffset ?? 0;
      skySphere.rotation.y = bgCfg.rotateY ?? 0;
      skySphere.userData.ignoreBloom = true;
      skySphere.userData.ignoreReflection = bgCfg.reflectMode === "proxy360";
      skySphere.name = "Universe_SkySphere";
      universeMesh = skySphere;
      scene.add(skySphere);

      // Reflection proxy (rendered only during water reflection).
      if (bgCfg.reflectMode === "proxy360") {
        const proxySphere = new THREE.Mesh(sphereGeo, sphereMat);
        proxySphere.userData.ignoreBloom = true;
        proxySphere.userData.onlyReflection = true;
        proxySphere.visible = false;
        proxySphere.name = "Universe_SkySphere_Proxy";

        const proxyGroup = new THREE.Group();
        proxyGroup.add(proxySphere);
        proxyGroup.position.y = bgCfg.yOffset ?? 0;
        proxyGroup.position.z = bgCfg.zOffset ?? 0;
        proxyGroup.rotation.y = bgCfg.rotateY ?? 0;
        universeMeshReflection = proxyGroup;
        scene.add(proxyGroup);
      }

      // Refresh reflection caches so newly added sky/proxy meshes are respected.
      if (waterSystem?.water?.userData?.rebuildReflectionCache) {
        waterSystem.water.userData.rebuildReflectionCache();
      }
    },
    undefined,
    (err) => {
      console.warn("Failed to load universe background:", err);
    }
  );
}

function applyNoShadows(root) {
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
    }
  });
}

async function loadPictureFrames(baseY = SETTINGS.frames.fallbackY) {
  try {
    const gltf = await gltfLoader.loadAsync(SETTINGS.picture.url);
    const source = gltf.scene;
    applyShadows(source);
    prepareModel(source, SETTINGS.picture);
    source.updateWorldMatrix(true, true);

    const pictureItems = SETTINGS.picture.items ?? [];
    for (const item of pictureItems) {
      const frame = source.clone(true);
      const texture = textureLoader.load(item.photo);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      texture.minFilter = SETTINGS.picture.texture.minFilter;
      texture.magFilter = SETTINGS.picture.texture.magFilter;
      texture.flipY = SETTINGS.picture.texture.flipY;
      texture.generateMipmaps = true;
      texture.needsUpdate = true;

      applyPhotoToModel(frame, texture);

      frame.position.set(item.x, baseY + SETTINGS.picture.yOffset, item.z);
      frame.rotation.y = item.rotY ?? 0;
      frame.rotation.x = SETTINGS.frames.tiltX;
      frame.scale.setScalar(item.scale ?? 1);
      group.add(frame);
    }
  } catch (err) {
    console.error("Failed to load picture model:", err);
  }
}

function applyPhotoToModel(root, texture) {
  const photoMesh = findPhotoMesh(root);
  if (!photoMesh) return;
  const baseMat = photoMesh.material && photoMesh.material.clone
    ? photoMesh.material.clone()
    : new THREE.MeshStandardMaterial();
  baseMat.map = texture;
  baseMat.metalness = 0.0;
  baseMat.roughness = 0.85;
  baseMat.needsUpdate = true;
  photoMesh.material = baseMat;
}

function findPhotoMesh(root) {
  let best = null;
  let bestScore = 0;
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const geom = obj.geometry;
    if (!geom.boundingBox) geom.computeBoundingBox();
    const size = new THREE.Vector3();
    geom.boundingBox.getSize(size);
    const dims = [size.x, size.y, size.z].sort((a, b) => b - a);
    const minDim = dims[2];
    const isPlaneLike = minDim <= dims[0] * 0.12;
    if (!isPlaneLike) return;
    const area = dims[0] * dims[1];
    const nameBoost = /photo|picture|image|canvas/i.test(obj.name) ? 1.5 : 1.0;
    const score = area * nameBoost;
    if (score > bestScore) {
      best = obj;
      bestScore = score;
    }
  });
  return best;
}

function addPhotoFrames(baseY = SETTINGS.frames.fallbackY) {
  const y = baseY + SETTINGS.frames.yOffset;
  SETTINGS.frames.items.forEach((item) => {
    group.add(createPhotoFrame({ ...item, y }));
  });
}

function createPhotoFrame({ url, x, y, z, rotY = 0, scale = 1 }) {
  const { size, depth, tiltX, texture, glass: glassCfg } = SETTINGS.frames;
  const frameGroup = new THREE.Group();

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(size.frame.w, size.frame.h, size.frame.d),
    new THREE.MeshPhysicalMaterial({
      color: 0x2f160f,
      roughness: 0.35,
      metalness: 0.05,
      clearcoat: 0.5,
      clearcoatRoughness: 0.2
    })
  );
  frame.castShadow = true;
  frameGroup.add(frame);

  const tex = new THREE.TextureLoader().load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  tex.minFilter = texture.minFilter;
  tex.magFilter = texture.magFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;

  const photo = new THREE.Mesh(
    new THREE.PlaneGeometry(size.photo.w, size.photo.h),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, metalness: 0.0 })
  );
  photo.position.z = depth.photo;
  frameGroup.add(photo);

  if (glassCfg.enabled) {
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(size.glass.w, size.glass.h),
      new THREE.MeshPhysicalMaterial({
        transmission: glassCfg.transmission,
        thickness: glassCfg.thickness,
        roughness: glassCfg.roughness,
        ior: glassCfg.ior
      })
    );
    glass.position.z = depth.glass;
    frameGroup.add(glass);
  }

  frameGroup.position.set(x, y, z);
  frameGroup.rotation.y = rotY;
  frameGroup.rotation.x = tiltX;
  frameGroup.scale.setScalar(scale);
  return frameGroup;
}

function addFairyLights(count) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  // Split: a near cluster around the table + a wide ethereal field.
  const nearCount = Math.floor(count * 0.35);
  const farCount = count - nearCount;

  const nearMinR = 1.0;
  const nearMaxR = 8.0;
  const nearMinY = 0.8;
  const nearMaxY = 5.5;

  const farMinR = 8.0;
  const farMaxR = 60.0;
  const farMinY = 2.0;
  const farMaxY = 16.0;

  let i = 0;
  for (; i < nearCount; i++) {
    const t = Math.random() * Math.PI * 2;
    const r = nearMinR + Math.sqrt(Math.random()) * (nearMaxR - nearMinR);
    const y = nearMinY + Math.pow(Math.random(), 0.7) * (nearMaxY - nearMinY);

    positions[i * 3 + 0] = Math.cos(t) * r;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(t) * r;
  }

  for (; i < count; i++) {
    const t = Math.random() * Math.PI * 2;
    const r = farMinR + Math.sqrt(Math.random()) * (farMaxR - farMinR);
    const y = farMinY + Math.pow(Math.random(), 0.75) * (farMaxY - farMinY);

    positions[i * 3 + 0] = Math.cos(t) * r;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(t) * r;
  }

  for (let k = 0; k < count; k++) {
    colors[k * 3 + 0] = 1.0;
    colors[k * 3 + 1] = 1.0;
    colors[k * 3 + 2] = 1.0;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.PointsMaterial({
    size: 0.03,
    vertexColors: true,
    transparent: true,
    opacity: 0.8,
    depthWrite: false
  });

  const lights = new THREE.Points(geo, mat);
  lights.userData.ignoreBloom = true;
  scene.add(lights);
}

function addParticles(count) {
  const positions = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    positions[i * 3 + 0] = (Math.random() - 0.5) * 5.5;
    positions[i * 3 + 1] = 0.6 + Math.random() * 3.6;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 5.5;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.012,
    transparent: true,
    opacity: 0.35,
    depthWrite: false
  });

  particles = new THREE.Points(geo, mat);
  particles.userData.ignoreBloom = true;
  scene.add(particles);
}

function renderBloom() {
  const wasVisible = water?.visible ?? false;
  if (water) water.visible = false;
  const oldMask = camera.layers.mask;
  camera.layers.set(BLOOM_LAYER);
  bloomComposer.render();
  camera.layers.mask = oldMask;
  if (water) water.visible = wasVisible;
}

function setupPost() {
  const bloomRender = new RenderPass(scene, camera);
  const finalRender = new RenderPass(scene, camera);

  bloomComposer = new EffectComposer(renderer);
  if (bloomComposer.setPixelRatio) bloomComposer.setPixelRatio(renderer.getPixelRatio());
  bloomComposer.addPass(bloomRender);

  const cityMood = SETTINGS.mood?.cityMagic;
  const bloomTweak = cityMood?.enabled && cityMood?.bloomTweak === true;
  const bloomStrength = bloomTweak ? (cityMood.bloom?.strength ?? SETTINGS.post.bloom.strength) : SETTINGS.post.bloom.strength;
  const bloomRadius = bloomTweak ? (cityMood.bloom?.radius ?? SETTINGS.post.bloom.radius) : SETTINGS.post.bloom.radius;
  const bloomThreshold = bloomTweak ? (cityMood.bloom?.threshold ?? SETTINGS.post.bloom.threshold) : SETTINGS.post.bloom.threshold;
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    bloomStrength,
    bloomRadius,
    bloomThreshold
  );
  bloomComposer.addPass(bloomPass);

  composer = new EffectComposer(renderer);
  if (composer.setPixelRatio) composer.setPixelRatio(renderer.getPixelRatio());
  composer.addPass(finalRender);

  const bokeh = new BokehPass(scene, camera, {
    focus: SETTINGS.post.bokeh.focus,
    aperture: SETTINGS.post.bokeh.aperture,
    maxblur: SETTINGS.post.bokeh.maxblur
  });
  bokeh.enabled = SETTINGS.post.bokeh.enabled;
  composer.addPass(bokeh);

  const finalPass = new ShaderPass(
    new THREE.ShaderMaterial({
      uniforms: {
        baseTexture: { value: null },
        bloomTexture: { value: bloomComposer.renderTarget2.texture }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D baseTexture;
        uniform sampler2D bloomTexture;
        varying vec2 vUv;
        void main() {
          vec4 base = texture2D(baseTexture, vUv);
          vec4 bloom = texture2D(bloomTexture, vUv);
          gl_FragColor = base + bloom;
        }
      `
    }),
    "baseTexture"
  );
  finalPass.needsSwap = true;
  composer.addPass(finalPass);

  composer.addPass(new ShaderPass(VignetteShader(SETTINGS.post.vignette)));

  if (SETTINGS.post.fxaa?.enabled) {
    fxaaPass = new ShaderPass(FXAAShader);
    const pixelRatio = renderer.getPixelRatio();
    fxaaPass.material.uniforms["resolution"].value.set(
      1 / (window.innerWidth * pixelRatio),
      1 / (window.innerHeight * pixelRatio)
    );
    composer.addPass(fxaaPass);
  } else {
    fxaaPass = null;
  }
}

function VignetteShader({ offset, darkness }) {
  return {
    uniforms: {
      tDiffuse: { value: null },
      offset: { value: offset },
      darkness: { value: darkness }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float offset;
      uniform float darkness;
      varying vec2 vUv;

      float vignette(vec2 uv) {
        vec2 p = uv - 0.5;
        float len = dot(p, p);
        return smoothstep(0.65, 0.12, len * offset);
      }

      void main() {
        vec4 col = texture2D(tDiffuse, vUv);

        col.rgb *= vec3(1.03, 1.00, 0.98);

        float v = vignette(vUv);
        col.rgb *= mix(vec3(0.85), vec3(1.0), v);
        col.rgb = mix(col.rgb, col.rgb * v, darkness * 0.12);

        gl_FragColor = col;
      }
    `
  };
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.033);
  const t = clock.elapsedTime;

  if (waterSystem) {
    waterSystem.update(dt);
  }
  updateGroundFog(dt);

  for (const flame of flames) {
    const flickerCfg = SETTINGS.flames.flicker;
    const wobbleCfg = SETTINGS.flames.wobble;
    const flickerEnabled = flickerCfg?.enabled !== false;
    const wobbleEnabled = wobbleCfg?.enabled !== false;
    const flickerSpeed = flickerCfg?.speed ?? 0.9;
    const flickerAmount = flickerCfg?.amount ?? 0.1;
    const flickerBaseline = flickerCfg?.baseline ?? 0.9;
    const flickerSmoothing = flickerCfg?.smoothing ?? 12;
    const wobbleSpeed1 = wobbleCfg?.speed1 ?? 1.0;
    const wobbleSpeed2 = wobbleCfg?.speed2 ?? 2.0;
    const wobbleAmount = wobbleCfg?.amount ?? 0.06;
    const wobbleSmoothing = wobbleCfg?.smoothing ?? 12;

    const targetIntensity = flickerEnabled
      ? flame.baseIntensity * (flickerBaseline + Math.sin(t * flickerSpeed + flame.seed) * flickerAmount)
      : flame.baseIntensity;
    const alphaI = 1 - Math.exp(-dt * flickerSmoothing);
    flame.currentIntensity = THREE.MathUtils.lerp(flame.currentIntensity, targetIntensity, alphaI);
    flame.light.intensity = flame.currentIntensity;

    const targetWobble = wobbleEnabled
      ? 1 +
      Math.sin(t * wobbleSpeed1 + flame.seed) * wobbleAmount +
      Math.sin(t * wobbleSpeed2 + flame.seed) * wobbleAmount * 0.5
      : 1.0;
    const alphaW = 1 - Math.exp(-dt * wobbleSmoothing);
    flame.currentWobble = THREE.MathUtils.lerp(flame.currentWobble, targetWobble, alphaW);
    flame.mesh.scale.set(
      flame.baseScale.x * flame.currentWobble,
      flame.baseScale.y * flame.currentWobble,
      flame.baseScale.z
    );
    flame.mesh.lookAt(camera.position);
  }

  if (particles) particles.rotation.y += dt * 0.06;

  if (controls) controls.update();
  renderBloom();
  composer.render();
  if (!firstFrameResolved && firstFrameResolve) {
    firstFrameCount += 1;
    if (firstFrameCount >= BOOT_WARM_FRAMES) {
      firstFrameResolved = true;
      firstFrameResolve();
    }
  }
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(window.innerWidth, window.innerHeight);
  if (composer.setPixelRatio) composer.setPixelRatio(renderer.getPixelRatio());
  if (bloomComposer?.setPixelRatio) bloomComposer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(window.innerWidth, window.innerHeight);
  if (bloomComposer) bloomComposer.setSize(window.innerWidth, window.innerHeight);
  if (fxaaPass) {
    const pixelRatio = renderer.getPixelRatio();
    fxaaPass.material.uniforms["resolution"].value.set(
      1 / (window.innerWidth * pixelRatio),
      1 / (window.innerHeight * pixelRatio)
    );
  }
}

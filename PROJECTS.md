# Project Inventory

## Overview

The repository currently contains one application. It remains at the repository root to preserve its imports, root-relative asset paths, and npm commands.

| Project | Path | Description | Technologies | Status |
| --- | --- | --- | --- | --- |
| Romantic 3D Cake | `.` | Interactive romantic 3D scene with atmospheric rendering and local user-provided media. | JavaScript, Three.js, WebGL, Vite, HTML, CSS, GLB | Not Validated |

## Romantic 3D Cake

### Purpose

The application renders a consolidated 3D scene with cinematic lighting, water, orbit controls, a panoramic environment, optional audio, loading progress, and post-processing effects.

### Entry points and components

| Path | Role |
| --- | --- |
| `index.html` | Browser entry point and application mount element. |
| `src/main.js` | Scene configuration, asset loading, rendering, controls, lighting, and post-processing. |
| `src/loader.js` | Loading interface and progress coordination. |
| `src/waterSystem.js` | Water surface setup, configuration, updates, and cleanup. |
| `src/style.css` | Base application styles. |
| `src/loader.css` | Loading interface styles. |

### Dependencies

- `three` `^0.182.0`
- `vite`, installed through the `rolldown-vite` package at `7.2.5`

The dependency lockfile is present. Installed dependencies are local-only and excluded from version control.

### Known commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server. |
| `npm run build` | Generate a production build in `dist/`. |
| `npm run preview` | Preview a generated build locally. |

### Local asset contract

| Expected path | Purpose | Current requirement | Version-control policy |
| --- | --- | --- | --- |
| `public/models/Scene_v13.glb` | Consolidated primary 3D scene. | Required for the central scene. | Local-only pending an approved Git LFS strategy and confirmed publication rights. |
| `public/audio/musica.mp3` | Background music. | Optional. | Local-only; use authorized audio. |
| `public/textures/universe_panorama.jpg` | Panoramic background. | Optional. | Local-only; use an authorized image. |
| `public/fotos/minha.jpg` | Optional legacy photo-frame image. | Not used by the active consolidated-scene path. | Local-only; requires consent. |
| `public/fotos/dela.jpg` | Optional legacy photo-frame image. | Not used by the active consolidated-scene path. | Local-only; requires consent. |
| `public/heart-icon.png` | Page icon. | Used by `index.html`. | Trackable; no sensitive metadata was detected. |

### Status

**Not Validated**

Static checks completed during repository organization:

- JavaScript syntax was accepted for the three source modules.
- The declared dependency tree was present.
- Imported Three.js modules resolved locally.
- Active source paths referred to files present in the local working directory at audit time.

The application itself was not executed, rebuilt, or visually tested.

### Known limitations

- The primary GLB file exceeds GitHub's normal per-file limit and is not tracked.
- The experience is incomplete until a user supplies the required local scene.
- There are no automated tests.
- Root-relative URLs may require configuration for deployment under a subpath.
- The ignored local `dist/` build represents an earlier scene version and should be regenerated when validation is authorized.
- Retained legacy helper functions refer to separate table, cake, candle, city, picture, and photo assets. Those helpers are not invoked by the active consolidated-scene flow.
- Asset authorship and publication rights must be verified independently by each user.

### Notes

The current source uses `Scene_v13.glb` as its primary consolidated scene. Earlier scene versions and generated builds are preserved locally but intentionally excluded from normal Git tracking.

No repository-wide license has been selected. Individual assets must not be assumed to inherit permission from the source code.

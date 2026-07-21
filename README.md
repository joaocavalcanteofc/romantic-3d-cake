# Romantic 3D Cake

## About This Repository

This repository preserves a personal WebGL experiment built around an interactive romantic 3D scene. It combines a GLB scene, cinematic lighting, water, a panoramic background, optional music, loading feedback, and post-processing effects.

The project was originally developed and stored locally. It was later organized for version control while preserving its original source structure and implementation choices. It represents work from an earlier period and is retained as a record of technical exploration rather than as a statement of current production practices.

## Featured Project

### Romantic 3D Cake

An interactive Three.js experience centered on a consolidated 3D scene, atmospheric effects, orbit controls, local media, and a custom loading sequence.

- **Path:** `.`
- **Status:** Not Validated
- **Primary entry point:** `index.html`
- **Application module:** `src/main.js`
- **Detailed inventory:** [PROJECTS.md](PROJECTS.md)

This is the only application in the repository, so no additional projects are presented as artificial highlights.

## Project Directory

| Project | Description | Technologies | Status |
| --- | --- | --- | --- |
| Romantic 3D Cake | Interactive romantic 3D scene with local user-provided media and cinematic rendering effects. | JavaScript, Three.js, WebGL, Vite, HTML, CSS, GLB | Not Validated |

## Technologies

- JavaScript ES modules
- Three.js and WebGL
- Vite with the Rolldown-based package currently locked at `7.2.5`
- GLB/glTF assets
- Orbit controls
- Water rendering
- Bloom, depth of field, FXAA, and vignette post-processing
- HTML and CSS loading interfaces

## Repository Structure

```text
.
├── index.html
├── package.json
├── package-lock.json
├── src/
│   ├── loader.css
│   ├── loader.js
│   ├── main.js
│   ├── style.css
│   └── waterSystem.js
├── public/
│   ├── audio/
│   ├── fotos/
│   ├── models/
│   ├── textures/
│   └── heart-icon.png
├── MIGRATION_MAP.md
├── PROJECTS.md
└── SECURITY.md
```

Installed dependencies, generated builds, integrity audit data, editor-local settings, and real user media are intentionally excluded from version control.

## Running the Project

### Prerequisites

- Node.js `^20.19.0` or `>=22.12.0`, as required by the currently installed Vite package
- npm
- A modern browser with WebGL support

### Install and start

```bash
npm install
npm run dev
```

Open the local URL shown by Vite.

### Local assets

Real media and large models are not tracked. Supply only assets that you are authorized to use:

- Add the primary scene as `public/models/Scene_v13.glb` by following [the model instructions](public/models/README.md).
- Add optional background music as `public/audio/musica.mp3` by following [the audio instructions](public/audio/README.md).
- Add an optional panoramic background as `public/textures/universe_panorama.jpg` by following [the texture instructions](public/textures/README.md).
- Optional legacy photo-frame support expects local images described in [the photo instructions](public/fotos/README.md).

The primary GLB scene is required for the central 3D content. Missing optional media may reduce the experience or produce browser console warnings.

### Build and preview

```bash
npm run build
npm run preview
```

Generated output belongs in `dist/` and is intentionally ignored.

## Security and Local Configuration

- Never commit personal photographs, private audio, credentials, environment files, or unlicensed media.
- Do not bypass ignore rules with `git add -f`.
- No environment variables are currently required.
- Large GLB files remain local unless a Git LFS strategy is explicitly approved.
- Review [SECURITY.md](SECURITY.md) before contributing assets or reporting a vulnerability.

## Project Status

The source files pass static JavaScript syntax checks, the declared dependency tree is present, and imported Three.js modules resolve locally. The application has not been rebuilt or validated interactively as part of the repository organization process.

The current status is therefore **Not Validated**, not production-ready. There are no automated tests. Root-relative asset URLs may require deployment-specific configuration when hosting from a subpath.

## Background

This project was created as a personal visual experiment and kept locally during development. It was later prepared for Git-based version control with a focus on preserving the original code, separating private assets, documenting limitations, and making the setup understandable to future users.

Some implementation choices and retained helper functions reflect the project's development history. They are preserved to show its technical evolution.

## License

No repository-wide license has been selected. Individual projects may contain their own licensing information.

# MFF · ASCII Sculpture

Interactive Three.js sculpture reconstructed from a reference image: three independent rounded MFF letters, perspective, subtle floating motion, luminance-mapped ASCII, illuminated highlights, brief signal glitches, and click-triggered electronic pulses.

The geometry is a reconstruction from a single image, not the original 3D model.

## Run locally

Open `MFF-ASCII.html` directly in a WebGL-capable browser, or serve the modular version:

```sh
python3 -m http.server 8765 --directory public
```

Visit http://localhost:8765.

Move the pointer to tilt the sculpture. Drag to rotate; scroll or pinch to zoom. Click to emit a pulse. Arrow keys rotate, Space pauses, and R resets the view. Reduced-motion preferences pause automatic animation by default.

## Cloudflare Pages

- Framework preset: None
- Build command: leave empty
- Build output directory: `public`
- Production branch: `main`

No backend, API keys, build step, or external runtime CDN is required. Three.js r170 is bundled locally under the MIT license.

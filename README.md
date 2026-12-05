# MFF · ASCII Sculpture

## Current version · Liquid HUD / 自动故障恢复循环

**在线演示：https://mff-ascii-sculpture.pages.dev/**

当前完整源码和复用入口：[`versions/liquid-hud/`](versions/liquid-hud/)。下次修改请从此目录开始，而不是旧版 `public/main.js`。

- [版本说明、复用与构建部署](versions/liquid-hud/README.md)
- [详细参数修改指南（中文）](versions/liquid-hud/PARAMETERS.zh-CN.md)：字符颜色、白色外发光、故障频率/形态、开始混乱的秒数、脉冲、HUD 和液态玻璃。
- [本次发布记录与固定部署地址](versions/liquid-hud/DEPLOYMENT.md)
- [单文件 HTML](versions/liquid-hud/dist/index.html)：下载后可离线打开。

从仓库根目录运行 `node versions/liquid-hud/build.mjs`，会更新版本成品、`public/index.html` 和 `MFF-ASCII.html`。Cloudflare 使用直接上传，推送 GitHub 后仍需单独部署。

当前版保留圆润 MFF、纯白字符和白色外发光，支持矩形液态玻璃 HUD、随机显隐/换位、鼠标/触摸跟踪、低频短故障、扫描，以及第 10 秒开始的强故障—三维表面脉冲—恢复循环。

---

## Original baseline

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

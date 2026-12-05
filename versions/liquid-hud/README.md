# MFF ASCII · Liquid HUD 版本

外网预览：https://mff-ascii-sculpture.pages.dev/

下次复用从本目录 `versions/liquid-hud/` 开始。此目录是当前 ASCII 雕塑、HUD 与自动故障恢复循环版本；旧版 `public/main.js` 仅作基础模型历史参考，不是当前效果的修改入口。

## 文件与复用

- `src/sculpture.js`：Three.js 场景、灯光、MFF 轮廓与圆润倒角模型。
- `src/effects.js`：字符映射、尺寸、点击表面脉冲、故障、扫描、自动故障恢复时间轴和输入交互。
- `src/flat-hud.js`：默认随机 HUD、指针 HUD 和引线。
- `src/footer.js`：左下角页脚与文字修复动画。
- `src/template.html`：页面外壳与 CSS。
- `build.mjs`：零构建依赖的 Node.js 打包脚本；复用仓库 `public/vendor/three.module.js`，请保留该库和许可证。
- `dist/index.html`：可直接双击、离线使用的完整单文件成品。
- [参数修改指南](PARAMETERS.zh-CN.md)：常用参数具体修改位置。

从仓库根目录运行（Node.js 22 或更新版本）：

```sh
node versions/liquid-hud/build.mjs
```

脚本同时更新 `versions/liquid-hud/dist/index.html`、网站入口 `public/index.html`、离线入口 `MFF-ASCII.html`。修改源码后必须重新构建；不要直接编辑生成 HTML 中的大段压缩库。

部署现有 Cloudflare Pages 项目：

```sh
npx wrangler pages deploy versions/liquid-hud/dist --project-name mff-ascii-sculpture --branch main
```

本项目使用直接上传。GitHub 保存代码不等于自动部署；后续每次修改构建后需要再次部署。浏览器需支持 WebGL2；系统“减少动态效果”会停用强故障自动循环。

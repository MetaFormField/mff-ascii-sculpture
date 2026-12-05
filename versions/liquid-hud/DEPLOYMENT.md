# 当前发布记录

- 生产访问地址：https://mff-ascii-sculpture.pages.dev/
- 本次不可变部署地址：https://adc3d8b4.mff-ascii-sculpture.pages.dev/
- Cloudflare Pages 项目：`mff-ascii-sculpture`
- 发布日期：2026-12-05（Asia/Shanghai）
- 发布源码提交：`b40065f` — Publish liquid glass HUD source and parameter guide
- 发布目录：`versions/liquid-hud/dist`
- 生产分支标记：`main`
- 验证：在生产域名运行了 WebGL2、默认 HUD、混乱阶段 HUD 全隐藏、恢复后错时出现与脉冲恢复循环检查，无浏览器运行报错。

源码、参数说明、构建方式均在本目录。正式域名用于日常访问，不可变部署地址用于核对这一次发布。此项目为直接上传，不自动跟随 GitHub 更新；后续修改后先运行 `node versions/liquid-hud/build.mjs`，再执行 README 中的 Wrangler 部署命令。

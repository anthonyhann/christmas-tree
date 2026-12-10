# 贡献指南

感谢你愿意一起把这棵树做得更好。

## 本地开发

```bash
npm install
npm run dev
```

首次运行会执行 `scripts/prepare-assets.mjs`：拷贝 MediaPipe wasm、尝试下载手势模型、
用 ffmpeg 合成三首背景音乐和六张占位照片。所有步骤失败都不会中断构建，最坏情况是
手势不可用、音乐走内置合成器。

## 提交前

```bash
npm run typecheck
npm test
npm run build
```

三条命令都要过。

## 代码约定

- TypeScript 严格模式，不使用 `any`。
- 动效与审美参数只写在 `src/lib/motion.ts`，不要散落到组件里。
- 渲染循环里不要用 `Math.random()`，统一走 `src/lib/random.ts` 的 `mulberry32`，
  这样同一版本每次打开都是同一棵树，截图对比才有意义。
- 高频变化的量放 `src/lib/store.ts` 的 `live` 对象，不要放进 React state。
- 不加无意义的行内注释，导出符号写 JSDoc。

## 动效与审美的改动

改 `MOTION` / `PALETTE` / `QUALITY` 之前，建议先录一段对比：

```bash
node scripts/record-demo.mjs   # 需要 playwright
```

PR 里附上改动前后的 GIF，改动理由写清楚，我们一起判断气质有没有变。

## 音乐与素材

- 不要提交任何仍在版权保护期的录音或旋律。
- 想换曲子，替换 `public/audio/` 下的同名文件即可。

## 报告问题

用 issue 模板，附上浏览器、设备和控制台报错。手势相关的问题请说明摄像头型号。

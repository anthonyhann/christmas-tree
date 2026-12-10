<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/poster.jpg">
  <img src="docs/poster.jpg" alt="Aurora Noël：极光下的 3D 圣诞树，34000 个针叶粒子、520 颗灯串、46 个彩球、34 个礼盒" width="720">
</picture>

# Aurora Noël 🎄

### 打开一个链接，就是一份会散开的圣诞树

不用后端、不用装客户端：把照片和祝福装进网址，发给重要的人。

[![React 19](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)](https://react.dev)
[![Three.js 0.187](https://img.shields.io/badge/Three.js-0.187-000000?logo=three.js&logoColor=white)](https://threejs.org)
[![Vite 8](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)](https://vite.dev)
[![MediaPipe Hand](https://img.shields.io/badge/MediaPipe-Hand-4285f4?logo=google&logoColor=white)](https://developers.google.com/mediapipe)
[![tests](https://img.shields.io/badge/tests-99%20passed-brightgreen)](#-实测数据)
[![license](https://img.shields.io/badge/license-CC%20BY--NC%204.0-blue)](LICENSE)

[Quickstart](#-quickstart) · [它能做什么](#-它能做什么) · [实测数据](#-实测数据) · [动效固化](#-动效与审美是怎么固化的) · [目录](#-目录结构) · [限制](#️-什么时候别用它)

</div>

![demo](docs/demo.gif)
> 开场 → 圣诞树 → 散开 → 聚合 → 翻开照片，全程 14 秒，浏览器实时渲染，无预渲染视频。

## 🎯 它能做什么

抖音上很火的那类「电子圣诞树」视频，评论区都在求链接和源码。这个项目是从零实现的独立开源版本。

| 场景 | 你说 | 它做 |
|---|---|---|
| 送礼物 | 「把我们的照片做成圣诞树发给她」 | 照片 + 祝福 + 布置编码进一个链接，对方打开先看到祝福卡再拆礼物 |
| 伸手把玩 | 张开手掌 / 握拳 | 整棵树散开成星尘 / 聚合回原位，带阻尼回弹 |
| 看照片 | 捏合拇指食指，或点击相框 | 照片飞到镜头前翻一圈正面朝向你 |
| 布置 | 打开布置面板 | 换主题、换灯串配色、调彩球礼盒数量、拖动摆放、粒子树/实体树切换 |
| 换照片 | 打开照片面板 | 逐张删除、清空全部、恢复默认、继续添加；相框数量可手动固定 |
| 写祝福 | 点工具栏眼睛 | 填送礼人、被祝福人、祝福语，实时预览 |
| 截图发朋友圈 | 点右上角眼睛 | 纯净模式，只剩树和祝福语，按 Esc 退出 |

**兼容你的工具链：** 桌面浏览器 ✅ · 手机竖屏 ✅ · 无摄像头设备 ✅（自动回退鼠标/触摸）· 无 ffmpeg ✅（音乐走内置合成器）

## 🚀 Quickstart

需要 Node 20+。ffmpeg 可选，没有也能跑。

```bash
git clone https://github.com/anthonyhann/christmas-tree.git
cd christmas-tree
npm install && npm run dev
```

浏览器打开终端提示的地址。首次运行会自动准备运行时素材，全部失败也不会中断构建：

| 素材 | 行为 | 失败时 |
|---|---|---|
| MediaPipe wasm | 从 `node_modules` 拷到 `public/` | 警告，继续 |
| 手势模型 7.8 MB | 尝试三个镜像下载 | 手势不可用，回退鼠标 |
| 三首背景音乐 | ffmpeg 合成 MP3 | 走内置 Web Audio 合成器 |
| 六张占位照片 | ffmpeg 合成 JPEG | 照片墙为空 |

**For AI Agents：**（把这句话粘贴给你的 Agent）

> 请阅读 https://github.com/anthonyhann/christmas-tree 的 README 和 .github/CONTRIBUTING.md，克隆仓库、安装依赖、运行 `npm run typecheck && npm test && npm run build` 确认可用，然后告诉我怎么启动。

<details>
<summary>其他命令</summary>

```bash
npm run build && npm run preview   # 生产构建
npm run typecheck                  # 类型检查
npm test                           # 99 项单元测试
npm run record-demo                # 重录 README 演示帧（需先装 playwright）
```

</details>

## 📈 实测数据

> 2026-12-10 在 macOS 15 / Apple M5 Pro / Chrome 131 上测得。复现命令：`npm test && npm run build`。

| 指标 | 数值 | 构成 |
|---|---:|---|
| 单元测试 | 99 项全过 | 9 个测试文件，覆盖手势滤波、配置校验、链接编解码、摆放计算 |
| 实体树三角形 | 150150 | 286 根枝条 × 35 根针叶 × 15 片叶 |
| 低画质档三角形 | 36575 | 约为高档的 24%，手机可用 |
| 生产包体积 | 1.3 MB | gzip 后 374 KB，three.js 占大头 |
| 渲染方式 | 实时 | 无预渲染视频，60fps 取决于设备 |

<sub>主动披露：手势链路我用假摄像头设备验证过模型加载和检测循环，但捏合拾取照片没有真实摄像头端到端测过；15 万三角形在集成显卡上会掉帧，需要切到低画质。</sub>

## 📊 凭什么信我

- **视觉对标有据可查**：我把参考站 makehologram 的场景源码抓下来逐项分析了（PMREM 环境烘焙、彩球 `clearcoat: 0.8`、礼盒十字丝带加蝴蝶结、针叶按黄金角螺旋排布），本项目的材质和树体结构按这些参数实现，不是凭感觉调。
- **动效可复现**：整棵树由固定种子生成，渲染循环不用 `Math.random()`，同一版本每次打开完全一致，截图对比才有意义。
- **改动都有测试**：99 项测试，其中手势「松手不还原」这类回归专门加了用例，回退修复后测试会失败。

## 💰 开源与付费

本项目完全免费，无云服务、无 Pro 版本、无赞助位。

| | 自托管 |
|---|---|
| 价格 | 免费 |
| 适合 | 所有想送礼物的人 |

协议是 **CC BY-NC 4.0**（署名-非商业）：个人学习、修改、自用、送礼物都可以，商用需要先取得授权。

> 注意：GitHub 不把 CC 协议列为软件许可证，仓库页面会显示「Other」。如果你需要 GitHub 能识别的标准许可，可以改用 PolyForm Noncommercial 1.0。

## 🎨 动效与审美是怎么固化的

所有「气质」参数集中在 `src/lib/motion.ts`，不散落在组件里：

| Token | 管什么 |
|---|---|
| `MOTION.explode` / `MOTION.gather` | 两态弹簧的刚度、阻尼、质量和实例错峰窗口 |
| `MOTION.gesture` | 手势滞回阈值与捏合确认时长 |
| `MOTION.camera` | 视场角、待机漂移、照片聚焦距离 |
| `MOTION.post` | Bloom 强度、阈值、暗角 |
| `PALETTE` | 冷色环境 + 暖色主体的调色板 |
| `QUALITY` | 三档画质，同时降粒子密度、实体树叶片数和后期开销 |

四条让效果可复现的约定：

1. **固定随机种子**。树的布局由 `src/lib/random.ts` 的 `mulberry32` 生成，渲染循环里不用 `Math.random()`。
2. **目标值不直接改材质**。手势只写意图，弹簧去追，所以没有生硬的开关感。
3. **高频量不进 React state**。`live` 对象给渲染循环直接读，避免每帧重渲染。
4. **每帧只改 position / scale**，朝向交给 three 的 `lookAt`，射线拾取始终准确。

想导出稳定的成片，用固定时间轴驱动意图值，配合 `scripts/record-demo.mjs` 逐帧截图合成，不要屏摄。

## 🖐 手势

手势走 MediaPipe Tasks Vision 的 `HandLandmarker`，模型在浏览器本地推理，摄像头画面不会离开设备。

| 处理 | 做法 | 解决什么 |
|---|---|---|
| 尺度归一化 | 腕关节到中指掌指关节的距离做分母 | 手离镜头远近不影响判定 |
| 张开度 | 五指指尖到手腕的平均距离 ÷ 手部尺度 | 0 握拳，1 完全张开 |
| One Euro 滤波 | 静止强滤波、快速移动弱滤波 | 手抖不会让树来回抖 |
| 滞回阈值 | 张开 > 0.62 才散开，< 0.36 才聚合 | 中间位置保持原状态 |
| 捏合确认 | 保持 140ms 才选中 | 路过相框时不会误触 |

手势模型不在仓库里。自动下载失败时，手动放一份到 `public/mediapipe/hand_landmarker.task`。

## 🎵 音乐

播放链路是 Howler → Web Audio 合成器 → 报错，三级回退。想换曲子直接替换 `public/audio/` 下的同名文件。

| 曲目 | 合成器回退 |
|---|---|
| 冬夜华尔兹 | 原创 3/4 拍旋律，音乐盒音色 |
| Snowfall | 慢速和弦铺底 |
| 八音盒 · 铃儿响叮当 | 公有领域旋律 |

> **关于「坂本龙一的 Merry Christmas Mr. Lawrence」**：那首曲子仍在版权保护期内，本仓库不包含它的任何录音或旋律。默认曲目是原创的 3/4 拍冬夜华尔兹，你可以自行替换成有授权的音频。

## 📁 目录结构

```
src/
  scene/      3D 层：粒子树、实体树芯、灯串、彩球、礼盒、相框、极光、雪山、相机、后期、拖拽
  ui/         DOM 层：开场、HUD、工具栏、手势面板、布置面板、祝福卡、纯净模式、分享
  lib/
    motion.ts   动效与审美的唯一事实来源
    decor.ts    布置配置与校验
    store.ts    zustand 状态 + 渲染循环直接读的高频 live 值
    random.ts   可复现随机数与阻尼弹簧
    photos.ts   照片导入、裁剪、持久化
    giftLink.ts 分享链接编解码
    gesture/    MediaPipe 封装、One Euro 滤波、手势控制器
    audio/      音乐播放器与合成器
scripts/      素材准备、演示录制
public/       运行时素材
docs/         README 配图
```

## ⚠️ 什么时候别用它

- **照片很多时不适合直接发链接**：分享链接靠 URL hash 携带前 12 张照片，再多会超长。
- **低端机别开实体树**：15 万三角形在集成显卡上会掉帧，切到低画质或粒子树。
- **手势需要联网下载一次模型**：之后可离线，但没有摄像头的设备只能鼠标操作。
- **不要屏摄**：需要成片时用固定时间轴录制，屏摄会带上摩尔纹和帧率抖动。

## 🤝 贡献

欢迎 PR 和 issue，细节见 [CONTRIBUTING.md](.github/CONTRIBUTING.md)。行为准则见 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)，安全问题见 [SECURITY.md](SECURITY.md)。

如果这个项目帮到了你，点个 Star 让我知道 —— 圣诞快乐！

## 📜 License

[CC BY-NC 4.0](LICENSE) © 2026 anthonyhann

## 致谢

- [MediaPipe](https://developers.google.com/mediapipe) 手部关键点模型
- [React Three Fiber](https://github.com/pmndrs/react-three-fiber) / [drei](https://github.com/pmndrs/drei) / [postprocessing](https://github.com/pmndrs/postprocessing)
- [Howler.js](https://howlerjs.com/)
- 视觉参考 [makehologram Aurora Noël](https://makehologram.com/zh/templates/aurora-noel)，本项目为独立实现，未使用其代码或素材

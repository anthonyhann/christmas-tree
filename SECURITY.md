# Security Policy

## 数据与隐私

这个项目在浏览器里运行，不上传任何数据到服务器。

| 数据 | 存放位置 | 会不会上传 |
| --- | --- | --- |
| 摄像头画面 | 仅在浏览器内存 | 不会。手势模型本地推理，MediaPipe 不联网 |
| 上传的照片 | 浏览器 `localStorage`，512×512 JPEG | 不会 |
| 布置配置 | 浏览器 `localStorage` | 不会 |
| 祝福语 | 浏览器 `localStorage` | 不会 |

分享链接是纯前端方案：照片、祝福和布置配置被 base64 编码进 URL hash。

**这意味着链接本身就是数据载体。** 谁拿到链接，谁就能看到里面的照片和祝福。
不要用分享链接传递你不愿意让任何人看到的内容。

## 已知风险

- **分享链接可被转发**：没有访问控制，链接持有者即查看者。
- **localStorage 不加密**：同一浏览器配置文件的其他扩展可能读取到照片和祝福。
- **手势模型来自第三方 CDN**：`scripts/prepare-assets.mjs` 会从 Google Storage、
  jsDelivr、HuggingFace 下载 `hand_landmarker.task`。如果你不信任这些来源，
  删掉自动下载，手动放入模型文件。
- **无内容审核**：照片和祝福语直接进入页面，未做任何过滤。

## 报告安全问题

请**不要**在公开 issue 里报告安全问题。

通过 GitHub 的 [Private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability) 提交，或者在仓库主页点 Security → Report a vulnerability。

请包含：

- 复现步骤
- 影响范围
- 你认为的修复方向（如果有）

我会在 7 天内回复确认，修复后公开致谢（如果你愿意署名）。

## 部署建议

如果你打算把它部署成公开服务：

- 部署在 HTTPS 下，否则摄像头权限会被浏览器拒绝
- 考虑给分享链接加访问控制，或改用服务端存储
- 加上 `Content-Security-Policy` 头，限制脚本来源

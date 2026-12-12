<h1 align="center">badge-3d</h1>

<p align="center">
  <img src="../../docs/preview.png" alt="带薄荷绿星星和粉色圆盘的 3D 圆形徽章" width="300" height="300" />
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/badge-3d"><img src="https://img.shields.io/npm/v/badge-3d?label=npm&amp;color=f26d9c" alt="npm 版本" /></a>
  <a href="https://github.com/xinvxueyuan/badge-3d/actions/workflows/ci.yml"><img src="https://github.com/xinvxueyuan/badge-3d/actions/workflows/ci.yml/badge.svg" alt="CI 状态" /></a>
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-MIT-16826e" alt="MIT 许可证" /></a>
</p>

<p align="center">原生 3D 徽章 Web Component：360° 环绕、透明画布、零运行时依赖。</p>

<p align="center">
  <a href="../../README.md">English</a> ·
  <a href="README-zh.md">简体中文</a>
</p>

## 为什么用 badge-3d

- **真 3D。** 车削金属包边、内凹印刷面、球冠滴胶、D 形挂环，背面有真实别针，
  不是 CSS `rotateY` 假转。
- **360° 交互。** 拖拽或滑动环绕，滚轮或双指缩放，方向键微调，带阻尼惯性，
  不会在极点翻转。
- **即插即用。** 一个自定义元素、一个图案属性；three.js 已内联，消费方不需要
  框架、构建步骤或 peer dependency。
- **不干扰布局。** 画布透明，尺寸跟随容器，窗口变化时自动重新取景，不会裁掉
  徽章。

## 快速开始

```bash
npm install badge-3d
```

```js
import "badge-3d";
```

```html
<badge-3d
  src="./avatar.png"
  style="width: 420px; height: 420px"
  auto-rotate
  spin-speed="10"
  yaw="15"
  pitch="4">
</badge-3d>
```

元素占满自身盒子（默认 `340 × 340`）。组件本身没有底色，页面背景会直接透出。

也可以直接从 CDN 加载预构建的 ESM：

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/badge-3d/dist/badge-3d.min.js"></script>
```

## 属性

| 属性 | 默认 | 说明 |
| --- | --- | --- |
| `src` | — | 图案地址；GIF、动态 WebP、AVIF、APNG 会直接播放，正方形效果最好 |
| `size` | — | 宽高快捷设置（px），也可用 CSS |
| `yaw` | `15` | 初始方位角（度） |
| `pitch` | `4` | 初始俯仰角（度），正值从上方看 |
| `exposure` | `1` | 曝光 |
| `auto-rotate` | 关闭 | 存在即自动旋转 |
| `spin-speed` | `12` | 自动旋转速度（度/秒） |
| `interactive` | `true` | 设为 `false` 可当纯展示模型 |
| `zoom` | `true` | 设为 `false` 禁用滚轮/双指缩放 |
| `dpr` | `2` | 渲染像素比上限 |
| `crossorigin` | 浏览器默认 | 跨域图片可设为 `anonymous` |
| `label` | `3D circular badge` | 无障碍名称 |

## 动图

GIF、动态 WebP、AVIF、APNG 通过浏览器的 WebCodecs `ImageDecoder` 在印刷面上
播放：自动循环，元素离开视口或标签页隐藏时暂停，并尊重
`prefers-reduced-motion`，只显示首帧。没有 `ImageDecoder` 的浏览器同样退回
首帧；`badge-ready` 通过 `detail.animated` 告知当前是否在播放动图。

动图只从 `blob:`/`data:` URL 或 `.gif`、`.webp`、`.avif`、`.apng` 路径识别，
其他地址继续走静态加载，因此普通 PNG/JPEG 不会被重复请求。demo 的上传按钮与
拖放区使用 object URL，在本地预览动图。

## API

```js
const badge = document.querySelector("badge-3d");

badge.setView(180, 0); // 转到背面
badge.resetView();     // 回到初始视角
badge.view;            // { yaw, pitch, distance }

badge.addEventListener("badge-ready", (event) => {
  console.log("贴图已就绪", event.detail.element, event.detail.animated);
});

badge.addEventListener("badge-error", (event) => {
  console.error(event.detail.error);
});
```

| 成员 | 说明 |
| --- | --- |
| `setView(yawDeg, pitchDeg)` | 设置视角（角度制） |
| `resetView()` | 回到初始视角与距离 |
| `ready` | 贴图是否加载完成 |
| `view` | 当前 `{ yaw, pitch, distance }` |
| `badge-ready` | 图片加载完成；动图时 `detail.animated` 为 `true` |
| `badge-error` | 图片加载或 WebGL 出错 |

## 交互

| 输入 | 结果 |
| --- | --- |
| 左右拖拽 | 绕铭牌 360° 旋转 |
| 上下拖拽 | 查看正面、侧边、背面 |
| 滚轮 / 双指 | 在容器推导的范围内缩放 |
| 方向键 / `Home` | 微调视角 / 重置 |

## 构建前置

- Node.js 26 LTS（`.nvmrc` 固定 CI 版本）
- Chrome、Chromium 或 Edge 用于浏览器测试（可用 `CHROME_PATH` 覆盖查找）
- 浏览器需要 WebGL 2；无法创建上下文时元素保持空白并派发 `badge-error`

```bash
npm ci
npm run demo     # 构建并启动 http://127.0.0.1:5173/
npm run check    # Biome、markdownlint、构建、浏览器测试
npm run render -- --size 600 --out docs/preview.png
```

## 包内容

| 文件 | 用途 |
| --- | --- |
| `dist/badge-3d.js` | 内联 three.js 的 ESM 包 |
| `dist/badge-3d.min.js` | 压缩版 ESM 包 |
| `dist/badge-3d.d.ts` | 元素类型声明 |

源码在 `src/`：`badge-element.js` 负责自定义元素与交互，`badge.js` 负责几何体与
材质，`textures.js` 生成印刷面、拉丝金属和棚拍环境。浏览器测试在 `tests/` 中对
构建产物运行。

## 隐私与素材

组件只请求 `src` 指向的图片，没有遥测、存储或服务端请求。demo 上传的媒体不会
离开浏览器：它只通过 object URL 读取，不会发送到任何服务器。`demo/sample.svg`
是本项目原创演示图，随项目使用 MIT 协议。请勿提交没有 redistribution 授权的图片。

## 许可证

[MIT](../../LICENSE)。内联 three.js 的许可见
[`THIRD_PARTY_NOTICES.md`](../../THIRD_PARTY_NOTICES.md)。

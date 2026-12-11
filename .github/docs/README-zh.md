# badge-3d

| English                    | 简体中文     |
| -------------------------- | ------------ |
| [English](../../README.md) | **简体中文** |

[![CI](https://github.com/xinvxueyuan/badge-3d/actions/workflows/ci.yml/badge.svg)](https://github.com/xinvxueyuan/badge-3d/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/badge-3d)](https://www.npmjs.com/package/badge-3d)
[![license](https://img.shields.io/badge/license-MIT-blue)](../../LICENSE)
[![demo](https://img.shields.io/badge/demo-live-f26d9c)](https://xinvxueyuan.github.io/badge-3d/)

原生 `<badge-3d>` 自定义元素：一张图渲染成可 360° 旋转的实体感圆形徽章。透明画布，只画铭牌本体，没有背景、地面和投影。

![3D 圆形徽章](../../docs/preview.png)

## 特点

- **真 3D**：车削金属包边、内凹印刷面、球冠滴胶、D 形挂环，背面还有别针，不是 CSS `rotateY` 假转。
- **360° 交互**：拖拽旋转、滚轮/双指缩放、方向键微调，带阻尼惯性。
- **即插即用**：一个自定义元素 + 一个 `src` 属性；three.js 已内联，消费方不需要框架或额外依赖。
- **不干扰布局**：画布透明，尺寸跟随容器，窗口变化时自动重新取景，不会裁掉徽章。

## 安装

```bash
npm install badge-3d
```

```js
import "badge-3d";
```

也可以直接引入预构建的 ESM：

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/badge-3d/dist/badge-3d.min.js"></script>
```

## 用法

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

## 属性

| 属性          | 默认                | 说明                                     |
| ------------- | ------------------- | ---------------------------------------- |
| `src`         | —                   | 图案地址，正方形效果最好，圆形从中心裁切 |
| `size`        | —                   | 宽高快捷设置（px），也可用 CSS           |
| `yaw`         | `15`                | 初始方位角（度）                         |
| `pitch`       | `4`                 | 初始俯仰角（度），正值从上方看           |
| `exposure`    | `1`                 | 曝光                                     |
| `auto-rotate` | 关闭                | 存在即自动旋转                           |
| `spin-speed`  | `12`                | 自动旋转速度（度/秒）                    |
| `interactive` | `true`              | 设为 `false` 可当纯展示模型              |
| `zoom`        | `true`              | 设为 `false` 禁用滚轮/双指缩放           |
| `dpr`         | `2`                 | 渲染像素比上限                           |
| `crossorigin` | 浏览器默认          | 跨域图片可设为 `anonymous`               |
| `label`       | `3D circular badge` | 无障碍名称                               |

## 交互

- 左右拖拽：绕铭牌 360° 旋转
- 上下拖拽：查看正面、侧边、背面
- 滚轮 / 双指：缩放，范围按容器自动计算
- 聚焦后方向键微调，`Home` 重置

## JavaScript API

```js
const badge = document.querySelector("badge-3d");

badge.setView(180, 0); // 转到背面
badge.resetView(); // 回到初始视角
badge.view; // { yaw, pitch, distance }

badge.addEventListener("badge-ready", (event) => {
  console.log("贴图已就绪", event.detail.element);
});
```

| 成员                        | 说明                            |
| --------------------------- | ------------------------------- |
| `setView(yawDeg, pitchDeg)` | 设置视角（角度制）              |
| `resetView()`               | 回到初始视角与距离              |
| `ready`                     | 贴图是否加载完成                |
| `view`                      | 当前 `{ yaw, pitch, distance }` |
| `badge-ready`               | 图片加载完成                    |
| `badge-error`               | 图片加载或 WebGL 出错           |

## 浏览器支持

需要 WebGL 2，主流 Chrome、Edge、Firefox、Safari 均可。创建上下文失败时元素保持空白并派发 `badge-error`。模块可安全地在 SSR 中导入，只有存在 `customElements` 时才会注册元素。

## 本地开发

需要 Node 26 LTS（见 `.nvmrc`）。

```bash
npm install
npm run demo     # 构建并启动 http://127.0.0.1:5173/
npm test         # 构建 + 无头 Chrome 测试（需要 Chrome 或 CHROME_PATH）
npm run check    # Biome、markdownlint、构建、浏览器测试
npm run render -- --size 1600 --out docs/preview.png
```

`demo/sample.svg` 为本项目原创演示图，使用 MIT 协议。请勿把没有 redistribution 授权的图片提交进仓库。

## 许可证

[MIT](../../LICENSE) © 2026 badge-3d contributors。内联 three.js 的许可见
[THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md)。

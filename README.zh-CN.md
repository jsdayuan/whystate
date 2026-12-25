# WhyState for React

**按钮为什么点不了？** 选中它，查看 React 实际执行了哪些判断、哪一条触发了短路。你可以逐层核对源码位置，把证据交给 Codex、Claude Code 或 Cursor。

[在线体验](https://jsdayuan.github.io/whystate/) · [English](README.md) · [npm](https://www.npmjs.com/package/vite-plugin-whystate) · [Chrome 扩展下载](https://github.com/jsdayuan/whystate/releases/latest)

[![切换条件查看禁用原因](https://raw.githubusercontent.com/jsdayuan/whystate/main/docs/playground.gif)](https://jsdayuan.github.io/whystate/)

## 接入

适用于 Node.js 22.13 及以上版本、客户端渲染的 React + Vite 项目。

```sh
npm install -D vite-plugin-whystate
```

在 `vite.config.ts` 里把 WhyState 放在 React 插件前，重启开发服务器。

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { whyState } from 'vite-plugin-whystate';

export default defineConfig({ plugins: [whyState(), react()] });
```

按 **Alt+W**（Mac 上为 Option+W）选中控件，按 **Esc** 退出。点行号复制源码位置。无需模型、账号或 API Key。

## 如何体验

在演示页右上角切换到中文。先打开“正在部署”，再打开“审批通过”。按钮一直是灰色的，但禁用原因会从审批未通过变成正在部署。点“缓存示例”查看自定义 Hook 与 useMemo 的判断记录。演示不会发起真实部署。

- **原生控件**。Chrome 扩展解压后可在扩展管理页使用开发者模式加载。点击工具栏图标检查 disabled、fieldset、inert 和 aria-disabled。要追踪 React 源码，还需接入 Vite 插件。
- **源码追踪**。支持局部常量、显式布尔 Props、直接读取的 useState 变量、简单的 useMemo 回调和具名自定义 Hook 的同步布尔返回值。Setter 位置表示观察到的最近一次直接调用，无法证明它一定导致了本次提交。复用缓存时显示上次计算留下的判断。
- **边界**。复杂解构、被覆盖或复制的 Props、外部状态库、接口来源、服务端渲染和 CSS 遮挡可能无法追踪。插件默认只在 Vite 开发模式生效。详见[运行时约定](README.md#runtime-contract)。
- **交给 AI**。点“复制给 AI”或“导出”。可选的 [MCP 工具](https://github.com/jsdayuan/whystate/tree/main/integrations/mcp) 只读你明确指定的导出文件。分享前检查源码里的字符串和相对路径。[隐私说明](https://jsdayuan.github.io/whystate/privacy.html)

## 本地开发

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm check
pnpm dev
```

欢迎用虚构的最小示例[反馈问题](https://github.com/jsdayuan/whystate/issues)，或[关注作者](https://github.com/jsdayuan)。MIT 许可。

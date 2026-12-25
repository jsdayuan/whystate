# WhyState for React

**Click a disabled button. See the condition that stopped it.** Trace a live decision through React props, local variables, state and Hooks. Give your coding agent the exact file, line and branch evidence.

[Try the playground](https://jsdayuan.github.io/whystate/) · [中文](README.zh-CN.md) · [npm](https://www.npmjs.com/package/vite-plugin-whystate) · [Chrome extension](https://github.com/jsdayuan/whystate/releases/latest) · [MCP setup](https://github.com/jsdayuan/whystate/tree/main/integrations/mcp)

[![A disabled button changes its reason as the tests, approval and deployment switches change](https://raw.githubusercontent.com/jsdayuan/whystate/main/docs/playground.gif)](https://jsdayuan.github.io/whystate/)

## Install

Use Node.js 22.13+ in a client-rendered React + Vite project.

```sh
npm install -D vite-plugin-whystate
```

Add the plugin before React in `vite.config.ts` and restart the dev server.

```ts
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { whyState } from 'vite-plugin-whystate';

export default defineConfig({
  plugins: [whyState(), react()],
});
```

Press **Alt+W** (Option+W on macOS), then pick a control. The selection click won't submit your form. Press **Esc** to exit. Click a file location to copy it. No account, API key or browser extension is required.

## Try a real branch change

In the [playground](https://jsdayuan.github.io/whystate/), the app passes a boolean to a child.

```tsx
// Parent
<Deploy checksFailed={!testsPassing || !approved} deploying={deploying} zh={zh} />

// Deploy.tsx
const deployBlocked = checksFailed || deploying;
return <button disabled={deployBlocked}>Deploy to production</button>;
```

1. The button starts disabled because `!approved` is true. The child skips `deploying`.
2. Turn on **Deploy in progress**, then **Approval granted**. The button stays disabled. Its reason changes to `deploying`.
3. Click **Hooks**. Toggle **Archived** to see a cached decision. Change **Write access** to recompute it.

The demo changes local counters only. It does not deploy or approve anything.

## Chrome toolbar

Download the [extension ZIP](https://github.com/jsdayuan/whystate/releases/latest), unzip it and load that directory from `chrome://extensions` in developer mode. Click the toolbar icon and pick a control on a normal web page. You can inspect native restrictions such as disabled fieldsets and inert ancestors. For React source traces the page must also use the Vite plugin. [Privacy policy](https://jsdayuan.github.io/whystate/privacy.html)

## Runtime contract

- **Scope.** Client-side JSX and TSX inside the Vite root. The compiler targets explicit `disabled={...}` expressions on button, input, textarea, select, option, optgroup and fieldset elements. Build, preview, SSR transforms, production mode and dependencies are excluded. Use a client-rendered development app. Hydration is outside this preview.
- **Evaluation.** The transform wraps operands of `||`, `&&`, `??` and conditional expressions at the expression root. It keeps native operators in place. Each probe returns its input unchanged. The panel reports truthiness, so a false value may represent zero, an empty string or a nullish value. The inspector follows the first truthy operand of OR and the first falsy operand of AND, including through negation. When several operands are necessary, the explanation stops at the last unambiguous condition.
- **Local definitions (0.2).** A direct name or a negated name can link to an earlier, simple `const` binding declared in a block of the same function. WhyState uses lexical scope and records operands during initialization. No initializer is replayed. Shared definitions appear once. The inspector and clipboard omit definitions that the selected evaluation skipped, even if their initializers ran earlier. TypeScript assertions and non-null markers are transparent to this lookup.
- **Boolean props (0.3).** Each instrumented PascalCase JSX call inside a function can supply explicit boolean props written as JSX expressions. The inspector follows direct `props.locked` reads and simple destructuring such as `{ locked: blocked }` in a parameter or a local `const`. It can follow several component boundaries. Parent and child must use the same runtime. The link uses the actual React element's props object as a weak key. It adds no keys to application props. A memoized child that does not render again retains the evidence from its last render.
- **When a link ends.** A later spread, a copied props object, defaults on the selected field, computed access and non-boolean prop values stop that edge. The call-site transform skips reserved React props, event handlers, children, style and class names. Destructured arrows require a single plain immutable parameter pattern. Parent links are bounded to a budget of roughly 8 KiB of encoded flags per site. An unavailable link leaves local evidence intact.
- **React Hooks.** A direct local state binding links to its `useState` call. When the original setter is called directly, the inspector can show the last observed request site before render. Batched, deferred and identical updates can make that different from the cause of a commit. Aliased setters are outside this signal. A simple inline `useMemo` factory stores its operand flags alongside the memoized result. Reuse is labeled and the inspector does not project current dependency values onto a previous calculation. Direct synchronous `useX` calls assigned to local constants can link to boolean returns from named, instrumented custom Hooks. Objects, tuples, uninstrumented dependencies and complex factories end the trace.
- **Evidence.** The module registers source text and project-relative positions. Each rendered control carries a `data-whystate` attribute with a site ID and evaluation flags. The inspector reads the selected DOM instance and compares the expression to `:disabled`. A different result can indicate a disabled fieldset or an external DOM change. CSS overlays and application event handlers are outside this check.
- **Limits.** Mutable bindings, module scope, untracked parameters and calls into other functions end a local definition chain. Comparisons, member accesses and calls remain individual operands. WhyState does not infer API origins or inspect external stores. Select the native control rendered by a custom component. A later spread that could override its disabled prop, duplicate disabled props, or an expression containing nested JSX, await, yield or direct eval can prevent instrumentation. Existing browser shortcuts or host CSS may interfere with picking.
- **Privacy.** The inspector does not call a model, send data to a server or persist traces. Other scripts in your development page can read the flags, including those for precomputed definitions. Copied text includes project-relative paths and the original expression, including any string literals written in source. Review the clipboard before sharing it.

## AI handoff

Use **Copy for AI** to review and paste a trace, or **Export** to save a text snapshot for the optional [read-only MCP server](https://github.com/jsdayuan/whystate/tree/main/integrations/mcp). Review source literals before sharing.

## Development

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm check
```

The check builds the package, type-checks the demo and tests, runs Biome, compares original and instrumented behavior and launches Chromium against Vite. The production test compares generated JavaScript with and without the plugin. Run `pnpm dev` for the interactive demo. Only the explicit `pnpm site` demo build opts its own synthetic fixtures into instrumentation. To test the optional MCP server, run `pnpm --dir integrations/mcp install --frozen-lockfile` followed by `pnpm --dir integrations/mcp test`.

[Compiler](src/transform.ts) · [Component bindings](src/component.ts) · [Trace model](src/trace.ts) · [Evidence](src/evidence.ts) · [Inspector](src/inspector/runtime.ts) · [Tests](tests) · [MIT](LICENSE)

If a trace helped, star [WhyState](https://github.com/jsdayuan/whystate) or [follow @jsdayuan](https://github.com/jsdayuan). Please use synthetic examples when [reporting an issue](https://github.com/jsdayuan/whystate/issues).

MIT · [WhyState for React](https://github.com/jsdayuan/whystate) uses the package `vite-plugin-whystate`. The separate npm package `whystate` belongs to another project.

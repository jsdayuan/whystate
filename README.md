# WhyState

**Why is that button disabled?** Pick a control in your running React app. Follow a disabled prop through local variables and boolean props to the condition that stopped evaluation. See which branches JavaScript skipped. Copy the trace into your coding assistant when you want help.

![WhyState inspecting a deployment button whose approval check failed](docs/playground.png)

## Try the playground

Use Node.js 22.13+ and pnpm 10.33.0. This is a local preview.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL Vite prints. The playground starts with a real button selected. Its click handler only increments a local counter. The inspector follows a prop from [Deploy.tsx](demo/src/Deploy.tsx) back to [main.tsx](demo/src/main.tsx).

```tsx
// In the parent
<Deploy checksFailed={!testsPassing || !approved} deploying={state.deploying} zh={zh} />

// In Deploy
const deployBlocked = checksFailed || deploying;
return <button disabled={deployBlocked}>Deploy to production</button>;
```

1. Start with tests passing and approval missing. The trace points to `!approved` in the parent. Click a source location to copy its file, line and column.
2. Turn on **Deploy in progress**. The button still skips `deploying` because `checksFailed` is true.
3. Turn on **Approval granted**. The button stays disabled but the cause changes to `state.deploying`. **Copy for AI** includes the parent expression and the child's local definition.
4. Turn off **Deploy in progress** to enable the button. Use **Alt+W** (Option+W on macOS) to select it again. **Esc** closes the inspector.

The panel follows the document language. The playground has an English / 中文 switch.

## Use the package in another Vite app

Run `pnpm pack` in this repository. In your React app, install the resulting file as a dev dependency.

```sh
pnpm add -D /path/to/whystate-0.3.0.tgz
```

Add WhyState before the React plugin in `vite.config.ts` and restart the dev server.

```ts
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { whyState } from 'whystate';

export default defineConfig({
  plugins: [whyState(), react()],
});
```

The shortcut works without a browser extension. For a toolbar button, open `chrome://extensions`, enable developer mode and load the [extension](extension) directory unpacked. The optional Manifest V3 extension requests `activeTab` and `scripting` to activate the picker on demand. The target app must run the Vite plugin.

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

Use **Copy for AI** to review and paste a trace, or **Export** to save a text snapshot for the optional [read-only MCP server](integrations/mcp/README.md). Review source literals before sharing.

## Development

```sh
pnpm exec playwright install chromium
pnpm check
```

The check builds the package, type-checks the demo and tests, runs Biome, compares original and instrumented behavior and launches Chromium against Vite. The production test compares generated JavaScript with and without the plugin. After changing the plugin, rebuild it before testing the playground.

[Compiler](src/transform.ts) · [Component bindings](src/component.ts) · [Trace model](src/trace.ts) · [Evidence](src/evidence.ts) · [Inspector](src/inspector/runtime.ts) · [Tests](tests) · [MIT](LICENSE)

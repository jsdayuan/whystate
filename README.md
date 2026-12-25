# WhyState

**Why is that button disabled?** Pick a control in your running React app. Follow a disabled prop through local variables to the condition that stopped evaluation. See which branches JavaScript skipped. Copy the trace into your coding assistant when you want help.

![WhyState inspecting a deployment button whose approval check failed](docs/playground.png)

## Try the playground

Use Node.js 22.13+ and pnpm 10.33.0. This is a local preview.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL Vite prints. The playground starts with a real button selected. Its click handler only increments a local counter. The inspector follows two local bindings in [Deploy.tsx](demo/src/Deploy.tsx).

```tsx
const checksFailed = !testsPassing || !approved;
const deployBlocked = checksFailed || deploying;
return <button disabled={deployBlocked}>Deploy to production</button>;
```

With tests passing and approval missing, `!approved` makes `checksFailed` true. The outer OR returns before it reads `deploying`. Click the line number by a variable to copy its definition location.

- Turn off **Tests passing**. The first condition blocks the button and the other two show **skipped**.
- Turn tests back on and enable **Approval granted**. The button becomes clickable.
- Press **Alt+W** (Option+W on macOS) and pick a control. **Esc** closes the inspector. Click a source location to copy it, or **Copy for AI** to include the evaluation trace.

The panel follows the document language. The playground has an English / 中文 switch.

## Use the package in another Vite app

Run `pnpm pack` in this repository. In your React app, install the resulting file as a dev dependency.

```sh
pnpm add -D /path/to/whystate-0.2.0.tgz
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
- **Evidence.** The module registers source text and project-relative positions. Each rendered control carries a `data-whystate` attribute with a site ID and evaluation flags. The inspector reads the selected DOM instance and compares the expression to `:disabled`. A different result can indicate a disabled fieldset or an external DOM change. CSS overlays and application event handlers are outside this check.
- **Limits.** Mutable variables, parameters, destructuring, module scope and other functions end a definition chain. Comparisons, member accesses and calls remain individual operands. WhyState does not infer API origins, inspect stores or enter hooks. Custom components, later spreads that might override the prop, duplicate props, nested JSX, await, yield and direct eval are skipped. Existing browser shortcuts or host CSS may interfere with picking.
- **Privacy.** The inspector does not call a model, send data to a server or persist traces. Other scripts in your development page can read the flags, including those for precomputed definitions. Copied text includes project-relative paths and the original expression, including any string literals written in source. Review the clipboard before sharing it.

## Development

```sh
pnpm exec playwright install chromium
pnpm check
```

The check builds the package, type-checks the demo and tests, runs Biome, compares original and instrumented behavior and launches Chromium against Vite. The production test compares generated JavaScript with and without the plugin. After changing the plugin, rebuild it before testing the playground.

[Compiler](src/transform.ts) · [Trace model](src/trace.ts) · [Evidence](src/evidence.ts) · [Inspector](src/inspector/runtime.ts) · [Tests](tests) · [MIT](LICENSE)

# WhyState

Read [project state](docs/STATE.md) and the [runtime contract](README.md#runtime-contract) before changing how JSX is instrumented.

- Preserve native JavaScript evaluation order, short-circuiting, receivers, thrown exceptions and the return value. Skip unsupported syntax instead of evaluating it twice.
- Only instrument client-side JSX during Vite development. Never send captured data to a service. Use synthetic test inputs.
- Use strict TypeScript, pnpm and the checked-in lockfile. Run `pnpm check`. For compiler edits, compare original and transformed behavior. For UI edits, inspect the playground in desktop and phone viewports.
- Do not commit generated output. Publishing packages, browser extensions or repositories requires a separate release decision.

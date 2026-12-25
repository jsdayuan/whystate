# WhyState preview

Local 0.2.0 preview for React + Vite. The inspector and clipboard now follow same-function const definitions from a disabled control, including negated guards and skipped reads. The [runtime contract](../README.md#runtime-contract) defines supported expressions, exclusions and privacy boundaries.

The compiler uses TypeScript, Babel AST and MagicString. The playground and optional Chrome toolbar share one inspector. No hosted service or MCP bridge. The preview stops at the lexical and expression boundaries in the runtime contract.

The implementation has been exercised locally on macOS with React 19, Vite 8 and Chromium. Automated coverage lives in [tests](../tests). No public repository, package release, extension listing or owner acceptance is recorded for this preview.

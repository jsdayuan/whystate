# WhyState preview

Local 0.3.0 preview for React + Vite. The inspector and clipboard follow local constants and explicit boolean props across function components using the actual props object. Local work also traces direct React state, memoized guards and named custom Hook returns. Cached evidence is labeled. Setter requests never prove a commit. The [runtime contract](../README.md#runtime-contract) defines supported expressions, exclusions and privacy boundaries.

The compiler uses TypeScript, Babel AST and MagicString. The playground and optional Chrome toolbar share one inspector. No hosted service or MCP bridge. The preview stops at the lexical and expression boundaries in the runtime contract.

The implementation has been exercised locally on macOS with React 19, Vite 8 and Chromium. Automated coverage lives in [tests](../tests). No public repository, package release, extension listing or owner acceptance is recorded for this preview.

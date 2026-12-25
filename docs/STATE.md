# WhyState for React

The 1.0.0 release line targets client-rendered React + Vite. [Runtime contract](../README.md#runtime-contract) defines tracing, exclusions and privacy. The [optional local MCP integration](../integrations/mcp/README.md) reads a manually exported snapshot. The Chrome extension also inspects native restrictions without the compiler.

Use [release tags](https://github.com/jsdayuan/whystate/releases), [npm](https://www.npmjs.com/package/vite-plugin-whystate) and [Pages](https://jsdayuan.github.io/whystate/) to verify published versions independently. The unpacked extension is distributed with releases. Chrome Web Store review is separate from uploading a package. No hosted trace service. Local coverage includes React 19, Vite 8 and Chromium. GitHub Actions runs the checked-in suite on Linux.

# WhyState for React

The 1.0.0 release line targets client-rendered React + Vite. [Runtime contract](../README.md#runtime-contract) defines tracing, exclusions and privacy. The [optional local MCP integration](../integrations/mcp/README.md) reads a manually exported snapshot. The Chrome extension also inspects native restrictions without the compiler.

## Release status

On 2026-12-26, [v1.0.0](https://github.com/jsdayuan/whystate/releases/tag/v1.0.0) points to `f5ab595` and ships the plugin tarball and Chrome ZIP. The [npm package](https://www.npmjs.com/package/vite-plugin-whystate/v/1.0.0) is published as `vite-plugin-whystate`. The [playground](https://jsdayuan.github.io/whystate/) and [privacy page](https://jsdayuan.github.io/whystate/privacy.html) are deployed from `gh-pages`. There is no hosted trace service.

The Chrome Web Store accepted the 1.0.0 submission for item `plkdnhfjdpcfnnhcpglnacgnbfliflkf` with automatic publication after approval. The last confirmed status was pending review. Check the store before switching the installation links away from the release ZIP.

Local coverage includes React 19, Vite 8 and Chromium. The [release CI run](https://github.com/jsdayuan/whystate/actions/runs/51810431819) passed on Ubuntu 24.04. The GitHub, npm and Chrome publishing decisions cover this release only.

# WhyState MCP for React

Optional local stdio integration. The Vite package runs without it. Requires Node 22.13+ and pnpm 10.

1. Click **Export** in the inspector and review the downloaded `whystate-trace.txt`. It includes source expressions, literal strings and project-relative paths. Save the specific snapshot you want to share at a stable path outside the repo.
2. From this directory run `pnpm install --frozen-lockfile` and `pnpm build`.
3. Configure your client's stdio server with absolute paths. For example, in Codex TOML use the following entry.

```toml
[mcp_servers.whystate_react]
command = "node"
args = ["/absolute/path/to/whystate/integrations/mcp/dist/server.js", "/absolute/path/to/whystate-trace.txt"]
```

Ask the agent to call `read_whystate_trace` and explain the first decisive condition. The tool takes no path argument. It rereads the configured export on each call. Replace the file yourself to change snapshots. Removing the file stops subsequent reads. The client may send its tool results to its model provider. Only configure a file you are allowed to share.

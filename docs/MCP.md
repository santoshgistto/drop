# Drop MCP

The Drop app hosts an MCP server (Streamable HTTP, loopback-only) so Claude Desktop / Claude Code can read the directory and capture
into it. **The app must be running** — every operation executes through the
live board (single-writer vault), so cards appear on screen as Claude files
them.

**Opt-in:** the server is OFF by default. Enable it in Settings (Cmd+, or
"Open settings" in the command palette) — the toggle persists across
launches, and the Settings panel has one-click copy for the endpoint,
Claude Code command, and Claude Desktop config.

When enabled, the app writes a discovery file:

```
~/Library/Application Support/drop/drop-mcp.json
→ { "enabled": true, "port": 48752, "url": "http://127.0.0.1:48752/mcp" }
```

The port prefers 48752.

## Claude Code

```sh
claude mcp add --transport http drop http://127.0.0.1:48752/mcp
```

## Claude Desktop

Add to `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "drop": {
      "type": "streamable-http",
      "url": "http://127.0.0.1:48752/mcp"
    }
  }
}
```

## Other editors

Cursor, Windsurf, and Cline support MCP and can connect to the HTTP
endpoint directly. Ollama can work via an MCP bridge such as
[mcphost](https://github.com/nicholasgriffintn/mcphost) — larger models
(Llama 3.1 70B+, Qwen 2.5 72B) handle tool-use best. OpenAI Codex CLI
and ChatGPT Desktop do not support MCP.

## Tools (v1: read + capture, no mutate/delete)

| tool | what |
|---|---|
| `drop_list_spaces` | spaces + card counts |
| `drop_search_cards` | text search across titles/bodies/urls/tags, filter by type/space |
| `drop_read_card` | full content of one card |
| `drop_capture_url` | URL card with metadata + full-page snapshot (the real pipeline) |
| `drop_create_note` | markdown note, supports `[[card-id\|Label]]` wikilinks |
| `drop_create_prompt` | prompt card with tags |
| `drop_import_file` | copy a local file into the vault as a card |
| `drop_style_space` | restyle a space: background color, card gap, corner radius (cosmetic, reversible) |

All creation tools take an optional `space` (label or id); placement on the
grid is always Drop's own occupancy scan.

## Security model (v1 — intentionally minimal)

- Binds `127.0.0.1` only; DNS-rebinding protection on.
- **No auth yet**: any local process can use the endpoint while enabled.
  Bearer-token auth returns in a security pass before public release.
- Opt-in and off by default; the toggle in Settings stops the listener.
- No delete/update tools — an agent can add to the shoebox and read it,
  never rearrange or destroy it.

## Testing

With the app running and MCP enabled, point the Inspector at the HTTP endpoint:

```sh
npx @modelcontextprotocol/inspector --transport http http://127.0.0.1:48752/mcp
```

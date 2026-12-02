#!/usr/bin/env node
// Thin stdio-to-Streamable-HTTP bridge for https://monsitools.com/mcp.
// Lets stdio-only MCP clients (Claude Desktop, Cursor, Cline, Windsurf) run
// MonsiTools calculators with `npx -y monsitools-mcp` and zero dependencies.
import readline from "node:readline";

const ENDPOINT = process.env.MONSITOOLS_MCP_URL || "https://monsitools.com/mcp";
const API_KEY = (process.env.MONSITOOLS_API_KEY || "").trim();

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

async function forward(line) {
  const trimmed = line.trim();
  if (!trimmed) return;
  let req;
  try {
    req = JSON.parse(trimmed);
  } catch {
    process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }) + "\n");
    return;
  }
  const headers = {
    "Content-Type": "application/json",
    "Accept": "application/json"
  };
  if (API_KEY) headers.Authorization = `Bearer ${API_KEY}`;

  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify(req)
    });
    if (res.status === 202 || res.status === 204) return;
    const text = await res.text();
    if (!text.trim()) return;
    process.stdout.write(text.trim() + "\n");
  } catch (err) {
    if (req && Object.prototype.hasOwnProperty.call(req, "id")) {
      process.stdout.write(
        JSON.stringify({
          jsonrpc: "2.0",
          id: req.id,
          error: { code: -32000, message: `Upstream MCP request failed: ${err && err.message ? err.message : "network error"}` }
        }) + "\n"
      );
    }
  }
}

rl.on("line", (line) => {
  forward(line);
});

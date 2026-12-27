#!/usr/bin/env node
// Thin stdio-to-Streamable-HTTP bridge for https://monsitools.com/mcp.
// Lets stdio-only MCP clients (Claude Desktop, Cursor, Cline, Windsurf) run
// MonsiTools calculators with `npx -y monsitools-mcp` and zero dependencies.
import readline from "node:readline";

const ENDPOINT = process.env.MONSITOOLS_MCP_URL || "https://monsitools.com/mcp";
const API_KEY = (process.env.MONSITOOLS_API_KEY || "").trim();

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

function writeJsonRpcError(req, message) {
  if (req && Object.prototype.hasOwnProperty.call(req, "id") && req.id !== undefined) {
    process.stdout.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: req.id,
        error: { code: -32000, message }
      }) + "\n"
    );
  }
}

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
      body: JSON.stringify(req),
      signal: AbortSignal.timeout(30000)
    });
    if (res.status === 202 || res.status === 204) return;
    const text = await res.text();
    if (!res.ok) {
      let msg = `Upstream MCP HTTP ${res.status}`;
      try {
        const parsedErr = JSON.parse(text);
        if (parsedErr && parsedErr.error && typeof parsedErr.error.message === "string") msg = parsedErr.error.message;
      } catch { /* non-JSON error page */ }
      writeJsonRpcError(req, msg);
      return;
    }
    if (!text.trim()) return;
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      writeJsonRpcError(req, "Upstream MCP returned invalid JSON");
      return;
    }
    process.stdout.write(JSON.stringify(parsed) + "\n");
  } catch (err) {
    writeJsonRpcError(req, `Upstream MCP request failed: ${err && err.message ? err.message : "network error"}`);
  }
}

let queue = Promise.resolve();
rl.on("line", (line) => {
  queue = queue.then(() => forward(line));
});

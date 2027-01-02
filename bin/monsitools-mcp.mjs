#!/usr/bin/env node
// Thin stdio-to-Streamable-HTTP bridge for https://monsitools.com/mcp.
// Lets stdio-only MCP clients (Claude Desktop, Cursor, Cline, Windsurf) run
// MonsiTools calculators with `npx -y monsitools-mcp` and zero dependencies.
import readline from "node:readline";

const ENDPOINT = process.env.MONSITOOLS_MCP_URL || "https://monsitools.com/mcp";
const API_KEY = (process.env.MONSITOOLS_API_KEY || "").trim();

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

let sessionId = "";
let protocolVersion = "";

function writeJsonRpcError(req, message, code = -32000) {
  if (req && typeof req === "object" && !Array.isArray(req) && Object.prototype.hasOwnProperty.call(req, "id") && req.id !== undefined) {
    process.stdout.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: req.id,
        error: { code, message }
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
  if (!req || typeof req !== "object" || Array.isArray(req)) {
    process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid Request" } }) + "\n");
    return;
  }
  const headers = {
    "Content-Type": "application/json",
    "Accept": "application/json"
  };
  if (API_KEY) headers.Authorization = `Bearer ${API_KEY}`;
  if (protocolVersion) headers["Mcp-Protocol-Version"] = protocolVersion;
  if (sessionId) headers["Mcp-Session-Id"] = sessionId;

  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify(req),
      signal: AbortSignal.timeout(30000)
    });
    const nextSid = res.headers && typeof res.headers.get === "function" ? res.headers.get("mcp-session-id") : null;
    if (nextSid) sessionId = nextSid;
    if (res.status === 202 || res.status === 204) return;
    const text = await res.text();
    if (!res.ok) {
      let msg = `Upstream MCP HTTP ${res.status}`;
      let code = -32000;
      try {
        const parsedErr = JSON.parse(text);
        if (parsedErr && parsedErr.error) {
          if (typeof parsedErr.error.message === "string") msg = parsedErr.error.message;
          if (typeof parsedErr.error.code === "number") code = parsedErr.error.code;
        }
      } catch { /* non-JSON error page */ }
      writeJsonRpcError(req, msg, code);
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
    if (req.method === "initialize" && parsed && parsed.result && typeof parsed.result.protocolVersion === "string") {
      protocolVersion = parsed.result.protocolVersion;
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

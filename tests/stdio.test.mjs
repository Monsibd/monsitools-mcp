import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const BIN = join(dirname(fileURLToPath(import.meta.url)), "..", "bin", "monsitools-mcp.mjs");

function runBridge(lines, env = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [BIN], {
      env: { ...process.env, ...env },
      stdio: ["pipe", "pipe", "pipe"],
    });
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", reject);
    child.on("close", (code) => {
      resolve({ code, stderr: err, messages: out.trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) });
    });
    child.stdin.write(lines.join("\n") + "\n");
    child.stdin.end();
  });
}

test("rejects malformed JSON and array/primitive payloads locally", async () => {
  const res = await runBridge(["{bad", "[1,2,3]", '"hello"'], { MONSITOOLS_MCP_URL: "http://127.0.0.1:1/never" });
  assert.equal(res.code, 0);
  assert.equal(res.messages.length, 3);
  assert.equal(res.messages[0].error.code, -32700);
  assert.equal(res.messages[1].error.code, -32600);
  assert.equal(res.messages[2].error.code, -32600);
});

test("preserves upstream JSON-RPC error codes and forwards Mcp-Protocol-Version and Mcp-Session-Id", async () => {
  const seen = [];
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const msg = JSON.parse(body);
      seen.push({ headers: req.headers, method: msg.method });
      if (msg.method === "initialize") {
        res.writeHead(200, { "Content-Type": "application/json", "Mcp-Session-Id": "sess-123" });
        res.end(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: { protocolVersion: "2025-03-26" } }));
      } else {
        res.writeHead(429, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ jsonrpc: "2.0", id: msg.id, error: { code: -32029, message: "Rate limited" } }));
      }
    });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  try {
    const port = server.address().port;
    const res = await runBridge(
      [
        JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }),
        JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "calculate", arguments: {} } }),
      ],
      { MONSITOOLS_MCP_URL: `http://127.0.0.1:${port}/mcp` }
    );
    assert.equal(res.messages.length, 2);
    assert.equal(res.messages[0].result.protocolVersion, "2025-03-26");
    assert.equal(res.messages[1].error.code, -32029);
    assert.equal(res.messages[1].error.message, "Rate limited");
    assert.equal(seen[1].headers["mcp-protocol-version"], "2025-03-26");
    assert.equal(seen[1].headers["mcp-session-id"], "sess-123");
  } finally {
    server.close();
  }
});

import { test } from "node:test";
import assert from "node:assert/strict";
process.env.SESSION_SECRET = "test-secret-test-secret-test-secret-1234";
import { handleRpc, makeConnectorKey, readConnectorKey, TOOLS } from "../src/lib/mcp";

const session = { user: { email: "s@example.com" }, google: { accessToken: "a", refreshToken: "r", expiresAt: Date.now() + 3600e3, scope: "" } };

test("connector key round-trips and rejects junk", async () => {
  const key = await makeConnectorKey(session, { manual: [{ course: "Art", percent: 95 }] });
  const back = await readConnectorKey(key);
  assert.equal(back?.session.user.email, "s@example.com");
  assert.equal(back?.conn.manual?.[0].course, "Art");
  assert.equal(await readConnectorKey("not-a-key"), null);
});

test("MCP initialize, tools/list, notifications and unknown methods", async () => {
  const key = (await readConnectorKey(await makeConnectorKey(session, {})))!;
  const init = await handleRpc(key, { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } });
  assert.equal((init!.result as { protocolVersion: string }).protocolVersion, "2025-06-18");
  const old = await handleRpc(key, { jsonrpc: "2.0", id: 2, method: "initialize", params: { protocolVersion: "1999-01-01" } });
  assert.equal((old!.result as { protocolVersion: string }).protocolVersion, "2025-06-18");
  assert.equal(await handleRpc(key, { jsonrpc: "2.0", method: "notifications/initialized" }), null);
  const list = await handleRpc(key, { jsonrpc: "2.0", id: 3, method: "tools/list" });
  assert.deepEqual((list!.result as { tools: { name: string }[] }).tools.map((t) => t.name), TOOLS.map((t) => t.name));
  const bad = await handleRpc(key, { jsonrpc: "2.0", id: 4, method: "nope" });
  assert.equal((bad!.error as { code: number }).code, -32601);
  const unknownTool = await handleRpc(key, { jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "x" } });
  assert.equal((unknownTool!.result as { isError: boolean }).isError, true);
});

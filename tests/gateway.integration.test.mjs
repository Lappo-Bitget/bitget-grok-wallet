import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const root = new URL('../', import.meta.url);
const bearerToken = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGH';

async function freePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

test('serves the local wallet bridge through an authenticated Streamable HTTP session', async () => {
  const port = await freePort();
  const gatewayProcess = spawn(process.execPath, ['src/server.mjs'], {
    cwd: root,
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), GROK_MCP_BEARER_TOKEN: bearerToken },
    stdio: ['ignore', 'ignore', 'pipe']
  });
  let client;

  try {
    let healthy = false;
    for (let attempt = 0; attempt < 50; attempt += 1) {
      try {
        const response = await fetch(`http://127.0.0.1:${port}/healthz`);
        if (response.ok) { healthy = true; break; }
      } catch {}
      await delay(100);
    }
    assert.equal(healthy, true, 'gateway should start');

    const unauthorized = await fetch(`http://127.0.0.1:${port}/mcp`, { method: 'POST', body: '{}' });
    assert.equal(unauthorized.status, 401);

    const transport = new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`), {
      requestInit: { headers: { authorization: `Bearer ${bearerToken}` } }
    });
    client = new Client({ name: 'grok-gateway-test', version: '1.0.0' });
    await client.connect(transport);
    const result = await client.listTools();
    const toolNames = result.tools.map(tool => tool.name);
    assert.ok(toolNames.includes('connect_wallet'));
    assert.ok(toolNames.includes('wallet_status'));
    assert.ok(toolNames.includes('wallet_send_transaction'));
  } finally {
    try { await client?.close(); } catch {}
    gatewayProcess.kill();
    if (gatewayProcess.exitCode === null) await once(gatewayProcess, 'exit');
  }
});

import 'dotenv/config';
import express from 'express';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { createGateway } from './gateway.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const bridgeEntry = resolve(root, 'wallet', 'wallet-bridge', 'server.mjs');
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb', type: ['application/json', 'application/*+json'] }));

const gateway = createGateway({
  app,
  bearerToken: process.env.GROK_MCP_BEARER_TOKEN,
  bridgeEntry
});

const port = Number(process.env.PORT || 3001);
const host = process.env.HOST || '127.0.0.1';
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid TCP port.');

const httpServer = app.listen(port, host, () => {
  process.stdout.write(`Bitget Grok MCP listening at http://${host}:${port}/mcp\n`);
});

async function shutdown() {
  httpServer.close();
  await gateway.close();
}

process.once('SIGINT', () => { void shutdown().finally(() => process.exit(0)); });
process.once('SIGTERM', () => { void shutdown().finally(() => process.exit(0)); });

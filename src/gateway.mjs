import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema, isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import { isAuthorized } from './auth.mjs';

const IDLE_SESSION_MS = 30 * 60 * 1000;
const MAX_SESSIONS = 24;

function jsonRpcError(res, status, code, message) {
  return res.status(status).json({
    jsonrpc: '2.0',
    error: { code, message },
    id: null
  });
}

function connectWalletChild({ bridgeEntry, nodeExecutable }) {
  const childTransport = new StdioClientTransport({
    command: nodeExecutable,
    args: [bridgeEntry],
    stderr: 'pipe'
  });
  childTransport.stderr?.on('data', () => {});
  const client = new Client({ name: 'bitget-grok-gateway', version: '0.1.0' });
  return client.connect(childTransport).then(() => ({ client, childTransport }));
}

function createProxyServer(client) {
  const server = new Server(
    { name: 'bitget-grok-wallet', version: '0.1.0' },
    { capabilities: { tools: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => client.listTools());
  server.setRequestHandler(CallToolRequestSchema, async request => client.callTool({
    name: request.params.name,
    arguments: request.params.arguments ?? {}
  }));
  return server;
}

export function createGateway({
  app,
  bearerToken,
  bridgeEntry,
  nodeExecutable = process.execPath,
  connectChild = connectWalletChild,
  now = Date.now
}) {
  if (typeof bearerToken !== 'string' || bearerToken.length < 40) {
    throw new Error('GROK_MCP_BEARER_TOKEN must be a random token with at least 40 URL-safe characters.');
  }

  const sessions = new Map();

  async function closeSession(sessionId, session) {
    sessions.delete(sessionId);
    try { await session.transport.close(); } catch {}
    try { await session.proxyServer.close(); } catch {}
    try { await session.client.close(); } catch {}
    try { await session.childTransport.close(); } catch {}
  }

  app.get('/healthz', (_req, res) => res.status(200).json({ status: 'ok' }));

  app.all('/mcp', async (req, res) => {
    if (!isAuthorized(req.get('authorization'), bearerToken)) {
      res.set('WWW-Authenticate', 'Bearer');
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const sessionId = req.get('mcp-session-id');
    const session = sessionId ? sessions.get(sessionId) : undefined;
    let transport = session?.transport;

    if (req.method === 'POST' && !sessionId && isInitializeRequest(req.body)) {
      if (sessions.size >= MAX_SESSIONS) {
        return jsonRpcError(res, 503, -32000, 'Too many active Grok MCP sessions.');
      }

      let child;
      let proxyServer;
      try {
        child = await connectChild({ bridgeEntry, nodeExecutable });
        proxyServer = createProxyServer(child.client);
        transport = new StreamableHTTPServerTransport({
          sessionIdGenerator: () => randomUUID(),
          enableJsonResponse: true,
          onsessioninitialized: id => {
            sessions.set(id, {
              transport,
              proxyServer,
              client: child.client,
              childTransport: child.childTransport,
              lastActive: now()
            });
          }
        });
        transport.onclose = () => {
          const id = transport.sessionId;
          const active = id ? sessions.get(id) : undefined;
          if (id && active) void closeSession(id, active);
        };
        await proxyServer.connect(transport);
        await transport.handleRequest(req, res, req.body);
        return;
      } catch (error) {
        try { await transport?.close(); } catch {}
        try { await proxyServer?.close(); } catch {}
        try { await child?.client.close(); } catch {}
        try { await child?.childTransport.close(); } catch {}
        if (!res.headersSent) return jsonRpcError(res, 502, -32603, 'Could not start the local Bitget Wallet bridge.');
        return;
      }
    }

    if (!sessionId) return jsonRpcError(res, 400, -32000, 'Initialize a Grok MCP session first.');
    if (!session) return jsonRpcError(res, 404, -32001, 'The Grok MCP session has expired. Reconnect the connector.');
    session.lastActive = now();

    try {
      await transport.handleRequest(req, res, req.body);
    } catch {
      if (!res.headersSent) jsonRpcError(res, 500, -32603, 'The local Bitget Wallet bridge request failed.');
    }
  });

  app.use((_error, _req, res, _next) => {
    if (!res.headersSent) res.status(400).json({ error: 'Invalid MCP request.' });
  });

  const cleanupTimer = setInterval(() => {
    const idleBefore = now() - IDLE_SESSION_MS;
    for (const [id, session] of sessions) {
      if (session.lastActive < idleBefore) void closeSession(id, session);
    }
  }, 60_000);
  cleanupTimer.unref();

  return {
    sessions,
    async close() {
      clearInterval(cleanupTimer);
      await Promise.all([...sessions].map(([id, session]) => closeSession(id, session)));
    }
  };
}

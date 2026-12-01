# Bitget Wallet for Grok

Connect Bitget Wallet to Grok through a custom remote MCP connector. The
gateway runs on your Windows computer, exposes the existing Bitget Wallet MCP
over Streamable HTTP, and uses a temporary Cloudflare Tunnel URL so Grok's
servers can reach it. WalletConnect and the developer wallet remain on your
computer.

Grok's custom MCP connectors require a server reachable over the public
internet. This project uses Streamable HTTP, which works with Cloudflare Quick
Tunnels. Grok supports custom connectors in its web, iOS, and Android clients.

## Requirements

- Windows 10 or later
- Node.js 20 or later
- Git
- Cloudflare Tunnel (`winget install --id Cloudflare.cloudflared`)
- Grok with access to custom connectors
- Bitget Wallet installed on a separate phone or device for WalletConnect

## Install

Open PowerShell in this repository and run:

```powershell
npm ci --ignore-scripts
npm run setup
npm run install:wallet-bridge
```

`npm run setup` creates a random bearer token in `.env`. Keep that token
private. The generated `.env` is excluded from Git.

## Start the local gateway and tunnel

Double-click `start-grok-wallet.cmd`, or run:

```powershell
.\scripts\start-grok-wallet.ps1
```

The script starts the local MCP gateway and prints a public
`https://*.trycloudflare.com` URL. Keep both terminal windows open. The MCP
endpoint is that URL followed by `/mcp`.

In Grok, open **Connectors → New Connector → Custom**. Add the MCP endpoint and
configure **Bearer token** authentication with the value of
`GROK_MCP_BEARER_TOKEN` from `.env`. Confirm the connector's tool list appears.
If the connector setup page offers a dedicated bearer/API-token field, paste
the token there. Do not put it in the URL.

Cloudflare Quick Tunnel URLs change after restart. If that happens, replace the
URL on the Grok connector with the new one. The local gateway and tunnel must
be running whenever Grok calls its tools.

## Wallet flow

The remote gateway creates an isolated local bridge process for each Grok MCP
session and forwards the bridge's tools and results. Connect the wallet from
Grok, scan the returned QR with Bitget Wallet, and confirm the pairing. If the
Grok client is on the same phone as Bitget Wallet, use the WalletConnect URI
included with the QR response when available.

Lightweight-mode transactions still require review and signing in Bitget
Wallet. Developer mode uses the local Windows DPAPI wallet already provided
by the included skill. Its policy, seven-day cap, and NoGas settings must be
configured before local automatic signing can run. The public tunnel does not
store wallet keys.

## Test

```powershell
npm test
npm --prefix .\wallet\wallet-bridge test
```

## Security

- The MCP endpoint requires a random bearer token on every request.
- The gateway binds to `127.0.0.1`. Cloudflare Tunnel forwards requests to
  that local listener without opening a public inbound firewall port.
- The bearer token grants access to all wallet tools available in the included
  bridge. Do not publish it or paste it into chat.
- Cloudflare Tunnel is an external relay. MCP requests and responses pass
  through Cloudflare infrastructure. Grok also receives the tool arguments and
  results required to answer your requests. The private key stays local.
- The developer wallet key stays in the local Windows DPAPI record. It is never
  sent to Grok or the tunnel provider.
- Grok tool descriptions request user confirmation for wallet writes. Bitget
  Wallet remains the signer in lightweight mode.
- Do not use a shared or untrusted computer for this gateway.

## Included upstream skill

`wallet/bitget-agentic-wallet` contains the Bitget Wallet MCP bridge and Agent
Skill. The Grok adapter is in `src/`. Update the included wallet skill from the
upstream repository when it changes, then run both test suites.

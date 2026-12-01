import { randomBytes } from 'node:crypto';
import { copyFile, access, readFile, writeFile } from 'node:fs/promises';

const envPath = new URL('../.env', import.meta.url);
const examplePath = new URL('../.env.example', import.meta.url);

try {
  await access(envPath);
  process.stdout.write('.env already exists. It was left unchanged.\n');
} catch {
  const token = randomBytes(32).toString('base64url');
  await copyFile(examplePath, envPath);
  const existing = await readFile(envPath, 'utf8');
  const configured = existing.replace('replace-with-a-random-32-byte-token', token);
  await writeFile(envPath, configured, { encoding: 'utf8', mode: 0o600, flag: 'w' });
  process.stdout.write('Created .env with a random Grok MCP bearer token.\n');
  process.stdout.write('Keep this token private. Enter it only in the Grok custom connector authentication settings.\n');
}

'use strict';
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const args = process.argv.slice(2);
const value = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback;
const executable = value('--cloudflared', 'cloudflared');
const statePath = path.resolve(value('--state', path.join(os.tmpdir(), 'cct-private-preview-' + Date.now() + '.json')));
const password = crypto.randomBytes(18).toString('base64url');
const state = { url: null, password, expiresAt: new Date(Date.now() + 8 * 3600000).toISOString(), submissions: 'Simulated only; never sent or stored', serverPid: null, tunnelPid: null };
const server = spawn(process.execPath, [path.join(__dirname, 'server.cjs'), '--secure-preview'], { env: { ...process.env, CCT_PREVIEW_PASSWORD: password }, windowsHide: true, stdio: ['ignore','pipe','pipe'] });
let tunnel;
const save = () => fs.writeFileSync(statePath, JSON.stringify(state, null, 2), { mode: 0o600 });
const close = () => { server.kill(); tunnel?.kill(); };
server.on('error', error => { console.error(error.message); process.exitCode = 1; close(); });
server.stderr.on('data', data => process.stderr.write(data));
server.stdout.once('data', () => {
  state.serverPid = server.pid;
  tunnel = spawn(executable, ['tunnel', '--no-autoupdate', '--url', 'http://127.0.0.1:4178'], { windowsHide: true, stdio: ['ignore','pipe','pipe'] });
  state.tunnelPid = tunnel.pid;
  save();
  tunnel.on('error', error => { console.error(error.message); process.exitCode = 1; close(); });
  const read = data => {
    const message = data.toString();
    const url = message.match(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/)?.[0];
    if (url && !state.url) { state.url = url; save(); console.log('Private preview URL: ' + url); console.log('Credentials and expiry saved locally: ' + statePath); }
    if (/ERR|error/i.test(message) && !url) process.stderr.write(message);
  };
  tunnel.stdout.on('data', read);
  tunnel.stderr.on('data', read);
});
process.on('SIGINT', () => { close(); process.exit(); });
process.on('SIGTERM', () => { close(); process.exit(); });
setTimeout(() => { close(); process.exit(); }, 8 * 3600000);

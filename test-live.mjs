// Live smoke test: spawns the MCP server, calls every tool once, prints pass/fail (never prints the key).
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
const env = { ...process.env };
try { for (const l of readFileSync(new URL('./.env', import.meta.url), 'utf8').split(/\r?\n/)) { const m = l.match(/^([A-Z_]+)=(.*)$/); if (m) env[m[1]] = m[2]; } } catch {}
const p = spawn('node', ['index.js'], { cwd: new URL('.', import.meta.url), env, stdio: ['pipe', 'pipe', 'inherit'] });
let buf = ''; const waiters = new Map();
p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); try { const m = JSON.parse(line); waiters.get(m.id)?.(m); } catch {} } });
let id = 0;
const rpc = (method, params) => new Promise((res) => { const n = ++id; waiters.set(n, res); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n'); });
await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
p.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
async function t(name, args) {
  const r = (await rpc('tools/call', { name, arguments: args })).result;
  const text = r.content[0].text;
  console.log(`${r.isError ? 'FAIL' : 'PASS'}  ${name}  ${text.slice(0, 160).replace(/\s+/g, ' ')}`);
  return r.isError ? null : text;
}
await t('verify_email', { email: 'bill.gates@microsoft.com' });
await t('extract_website_contacts', { domain: 'apify.com' });
const jobs = await t('search_linkedin_jobs', { q: 'data analyst', location: 'Dubai', limit: 3 });
let jobId; try { const j = JSON.parse(jobs); jobId = (j.results || j.jobs || j.data || [])[0]?.jobId; } catch {}
if (jobId) await t('get_linkedin_job', { id: String(jobId) }); else console.log('SKIP  get_linkedin_job (no job id from search)');
await t('search_youtube', { q: 'cold email tips', limit: 3 });
await t('get_youtube_channel', { handle: '@MrBeast', limit: 2 });
await t('get_youtube_video', { id: 'dQw4w9WgXcQ' });
p.kill();

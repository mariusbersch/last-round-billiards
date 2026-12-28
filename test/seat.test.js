// Runs the real server.js and checks that nobody can take somebody else's seat at a table.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';

let server, port;
const freePort = () => new Promise(ok => { const s = createServer().listen(0, () => { const p = s.address().port; s.close(() => ok(p)); }); });
before(async () => {
  port = await freePort();
  server = spawn(process.execPath, [fileURLToPath(new URL('../server.js', import.meta.url))], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok, no) => { server.stdout.on('data', d => String(d).includes('listening') && ok()); server.on('exit', no); });
});
after(() => server?.kill());

// a player at a table: every frame it gets, and its close code
function join(room, key) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/room?room=${room}&key=${key}`, { origin: `http://127.0.0.1:${port}` });
  const p = { ws, frames: [], raw: [], closed: null };
  ws.on('message', d => { p.raw.push(String(d)); p.frames.push(JSON.parse(d)); });
  ws.on('close', code => { p.closed = code; });
  return new Promise((ok, no) => { ws.on('open', () => ok(p)); ws.on('unexpected-response', (_, res) => no(new Error('refused ' + res.statusCode))); ws.on('error', no); });
}
const until = async (f, ms = 2000) => { for (const end = Date.now() + ms; Date.now() < end; await new Promise(r => setTimeout(r, 10))) if (f()) return; assert.fail('timed out'); };
const secret = c => c.repeat(24);

test('the secret key is never sent to the other players', async () => {
  const a = await join('t1', secret('a')), b = await join('t1', secret('b'));
  a.ws.send(JSON.stringify({ id: 'cid-a', nick: 'Ann' }));
  await until(() => b.frames.some(f => f.set));
  b.ws.send(JSON.stringify({ id: 'cid-b' }));
  await until(() => a.frames.some(f => f.set));
  const c = await join('t1', secret('c'));
  await until(() => c.frames.some(f => f.all));
  b.ws.close();
  await until(() => a.frames.some(f => f.left));
  for (const p of [a, b, c]) for (const text of p.raw) for (const s of [secret('a'), secret('b'), secret('c')]) assert.ok(!text.includes(s), 'a secret key was sent: ' + text);
  const ids = c.frames.find(f => f.all).all.map(([id]) => id);
  assert.equal(ids.length, 2); assert.ok(ids.every(id => /^[0-9a-f]{16}$/.test(id)));
  a.ws.close(); c.ws.close();
});

test("connecting with somebody's public id does not take their seat", async () => {
  const a = await join('t2', secret('a')), b = await join('t2', secret('b'));
  a.ws.send(JSON.stringify({ id: 'cid-a' }));
  await until(() => b.frames.some(f => f.set));
  const pub = b.frames.find(f => f.set).set;
  await assert.rejects(join('t2', pub), /refused 403/); // too short to be a key
  const x = await join('t2', pub.padEnd(24, '0')); // a valid key that merely looks like it
  await until(() => x.frames.some(f => f.all));
  assert.equal(a.closed, null, 'the real player was kicked');
  assert.deepEqual(x.frames.find(f => f.all).all.find(([id]) => id === pub)?.[1], { id: 'cid-a' }, 'the real player is still seated');
  x.ws.send(JSON.stringify({ id: 'evil' }));
  await until(() => b.frames.filter(f => f.set).length >= 2);
  assert.notEqual(b.frames.filter(f => f.set).at(-1).set, pub, 'the stranger spoke in the real player\'s name');
  a.ws.send(JSON.stringify({ nick: 'still here' }));
  await until(() => b.frames.some(f => f.set === pub && f.patch.nick === 'still here'));
  a.ws.close(); b.ws.close(); x.ws.close();
});

test('reconnecting with the right secret gives the old seat back', async () => {
  const a = await join('t3', secret('a')), b = await join('t3', secret('b'));
  a.ws.send(JSON.stringify({ id: 'cid-a', nick: 'Ann' }));
  await until(() => b.frames.some(f => f.set));
  const pub = b.frames.find(f => f.set).set;
  // a reload: the new page connects while the server still holds the old connection
  const again = await join('t3', secret('a'));
  await until(() => a.closed !== null);
  assert.equal(a.closed, 4000);
  again.ws.send(JSON.stringify({ nick: 'Ann again' }));
  await until(() => b.frames.some(f => f.set === pub && f.patch.nick === 'Ann again'));
  assert.ok(!b.frames.some(f => f.left), 'the others saw the player leave');
  // the others see the same public id with the old state still there
  const c = await join('t3', secret('c'));
  await until(() => c.frames.some(f => f.all));
  assert.deepEqual(c.frames.find(f => f.all).all.find(([id]) => id === pub)?.[1], { id: 'cid-a', nick: 'Ann again' });
  again.ws.close(); b.ws.close(); c.ws.close();
});

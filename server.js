// Serves the game and relays live state between the players at a table.
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const ROOT = fileURLToPath(new URL('./public', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mp3': 'audio/mpeg' };
const MAX_ROOMS = 500, MAX_PEERS = 8, MAX_STATE = 32 * 1024, MAX_PER_SECOND = 60;

const server = createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
  let path;
  try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return res.writeHead(400).end(); }
  if (path === '/healthz') return res.writeHead(200).end('ok');
  const file = normalize(join(ROOT, path === '/' ? 'index.html' : path)), type = TYPES[extname(file)];
  if (!file.startsWith(ROOT + sep) || !type || file.includes('\0')) return res.writeHead(404).end('Not found');
  try {
    const info = await stat(file), etag = `"${info.size}-${info.mtimeMs}"`;
    const headers = { 'content-type': type, 'x-content-type-options': 'nosniff', etag, 'cache-control': type === 'audio/mpeg' ? 'public, max-age=86400' : 'no-cache' };
    if (req.headers['if-none-match'] === etag) return res.writeHead(304, headers).end();
    res.writeHead(200, { ...headers, 'content-length': info.size });
    if (req.method === 'HEAD') return res.end();
    createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch { res.writeHead(404).end('Not found'); }
});

// room name -> Map(secret key -> { ws, state, id }). The key is the client's own secret and never leaves the server:
// the others only ever see the public id, so nobody can connect as somebody else and take their seat.
const rooms = new Map();
const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_STATE });
const tell = (room, except, msg) => { const text = JSON.stringify(msg); for (const [key, p] of room) if (key !== except && p.ws.readyState === 1) p.ws.send(text); };
const newId = () => randomBytes(8).toString('hex');

server.on('upgrade', (req, socket, head) => {
  const refuse = () => socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
  let url, origin;
  try { url = new URL(req.url, 'http://x'); origin = new URL(req.headers.origin).host; } catch { return refuse(); }
  const name = url.searchParams.get('room') || '', key = url.searchParams.get('key') || '';
  if (url.pathname !== '/room' || origin !== req.headers.host || !/^[a-z0-9-]{1,32}$/.test(name) || !/^[a-z0-9]{20,64}$/.test(key)) return refuse();
  const room = rooms.get(name);
  if (room ? room.size >= MAX_PEERS && !room.has(key) : rooms.size >= MAX_ROOMS) return refuse();
  wss.handleUpgrade(req, socket, head, ws => seat(ws, name, key));
});

function seat(ws, name, key) {
  let room = rooms.get(name);
  if (!room) rooms.set(name, room = new Map());
  const old = room.get(key), me = { ws, state: old?.state ?? {}, id: old?.id ?? newId() };
  room.set(key, me); // a reload takes over its old seat instead of leaving a ghost
  old?.ws.close(4000, 'replaced');
  ws.alive = true;
  ws.send(JSON.stringify({ all: [...room].filter(([k]) => k !== key).map(([, p]) => [p.id, p.state]) }));
  let count = 0, since = Date.now();
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('message', data => {
    if (Date.now() - since > 1000) { count = 0; since = Date.now(); }
    if (++count > MAX_PER_SECOND) return ws.close(1008, 'too fast');
    let patch;
    try { patch = JSON.parse(data); } catch { return; }
    if (!patch || typeof patch !== 'object' || Array.isArray(patch) || room.get(key) !== me) return;
    const next = { ...me.state, ...patch };
    if (JSON.stringify(next).length > MAX_STATE) return ws.close(1009, 'too big');
    me.state = next;
    tell(room, key, { set: me.id, patch });
  });
  ws.on('close', () => {
    if (room.get(key) !== me) return;
    room.delete(key);
    if (room.size) tell(room, key, { left: me.id }); else rooms.delete(name);
  });
}

setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 25000).unref();
process.on('SIGTERM', () => { for (const ws of wss.clients) ws.close(1001); server.close(() => process.exit(0)); });
const port = process.env.PORT || 10000;
server.listen(port, '0.0.0.0', () => console.log('listening on ' + port));

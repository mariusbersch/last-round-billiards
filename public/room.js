// Live tables over this site's own server. Same shape as the claude.ai room the game was written for:
// use('room') -> join(name) -> { presence(patch), onPeers(cb, lost), leave() }.
{
const open = (name, key) => new Promise((ok, no) => {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/room?room=${encodeURIComponent(name)}&key=${key}`);
  ws.onopen = () => ok(ws); ws.onerror = () => no(new Error('no connection'));
});
async function join(name) {
  const key = sessionStorage.getItem('cid') || Math.random().toString(36).slice(2, 12);
  const peers = new Map(); let mine = {}, cb = null, lost = null, done = false, ws;
  const emit = (left = []) => cb?.({ peers: [...peers].map(([id, presence]) => ({ id, presence, sameTab: false })), left });
  const attach = s => { ws = s;
    s.onmessage = e => { const m = JSON.parse(e.data);
      if (m.all) { peers.clear(); for (const [k, v] of m.all) peers.set(k, v); emit(); }
      else if (m.set) { peers.set(m.set, { ...peers.get(m.set), ...m.patch }); emit(); }
      else if (m.left) { const presence = peers.get(m.left) || {}; peers.delete(m.left); emit([{ id: m.left, presence }]); } };
    s.onclose = e => { if (!done) e.code === 4000 ? (done = true, lost?.()) : retry(); }; };
  async function retry() { // phones drop connections all the time: come back quietly, then say who we are
    for (let i = 0; i < 12 && !done; i++) { await new Promise(r => setTimeout(r, Math.min(8000, 500 * 2 ** i)));
      if (done) return; try { const s = await open(name, key); if (done) return s.close(); attach(s); s.send(JSON.stringify(mine)); return; } catch {} }
    if (!done) { done = true; lost?.(); } }
  attach(await open(name, key));
  return {
    async presence(patch) { mine = { ...mine, ...patch }; if (ws.readyState === 1) ws.send(JSON.stringify(patch)); },
    onPeers(f, onLost) { cb = f; lost = onLost; emit(); },
    async leave() { done = true; cb = null; ws.close(); },
  };
}
window.claude = { use: async what => what === 'room' ? { join } : null };
}

// Live tables over this site's own server. Same shape as the claude.ai room the game was written for:
// use('room') -> join(name) -> { presence(patch), onPeers(cb, lost), leave() }.
{
const open = (name, key) => new Promise((ok, no) => {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/room?room=${encodeURIComponent(name)}&key=${key}`);
  ws.onopen = () => ok(ws); ws.onerror = () => no(new Error('no connection'));
});
// the key that holds your seat is a secret only this tab knows. The others see a public id the server hands out.
// It is kept with the cid it was made for: a copied tab gets a new cid from the game, and so a new key of its own
const secret = () => { let cid = ''; try { cid = sessionStorage.getItem('cid') || ''; const s = JSON.parse(sessionStorage.getItem('seat')); if (s && s.cid === cid && /^[a-z0-9]{24}$/.test(s.key)) return s.key; } catch {}
  const key = Array.from(crypto.getRandomValues(new Uint8Array(24)), b => (b % 36).toString(36)).join(''); try { sessionStorage.setItem('seat', JSON.stringify({ cid, key })); } catch {} return key; };
async function join(name) {
  const key = secret();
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
// tell an open page when a new version of the game is out
const files = s => (s.match(/[a-z]+\.js\?v=\w+/g) || []).join(); let told = false, asked = 0;
async function look() { if (told || document.hidden || Date.now() - asked < 60000) return; asked = Date.now(); try { const now = files(await (await fetch('/', { cache: 'no-store' })).text()), all = files([...document.scripts].map(s => s.src).join(' ')); if (!now || now === all) return; told = true;
  const b = document.createElement('button'); b.textContent = 'New version of the game. Reload'; b.style.cssText = 'position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:60;background:#f2a93b;color:#3a1420;font-size:17px;padding:10px 20px'; b.onclick = () => location.reload(); document.body.append(b); } catch {} }
setInterval(look, 180000); addEventListener('visibilitychange', look);
}

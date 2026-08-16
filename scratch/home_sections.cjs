const http = require('http');

function get(path) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: 9222, path }, (res) => {
      let d = '';
      res.on('data', (c) => (d += c));
      res.on('end', () => resolve(d));
    }).on('error', reject);
  });
}

let msgId = 0;
const pending = new Map();
function rawSend(ws, msg) {
  return new Promise((resolve, reject) => {
    const id = ++msgId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, ...msg }));
  });
}

async function main() {
  const version = JSON.parse(await get('/json/version'));
  const ws = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
    }
  };

  const { targetId } = await rawSend(ws, { method: 'Target.createTarget', params: { url: 'about:blank' } });
  const { sessionId } = await rawSend(ws, { method: 'Target.attachToTarget', params: { targetId, flatten: true } });
  async function cmd(method, params = {}) { return await rawSend(ws, { method, params, sessionId }); }
  async function evalJS(expression) {
    const r = await cmd('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    return r?.result?.value;
  }

  await cmd('Page.enable');
  await cmd('Runtime.enable');
  await cmd('Emulation.setDeviceMetricsOverride', { width: 1440, height: 2000, deviceScaleFactor: 1, mobile: false });

  await cmd('Page.navigate', { url: process.argv[2] || 'http://localhost:3000/' });
  await new Promise((r) => setTimeout(r, 9000));

  const out = await evalJS(`[...document.querySelectorAll('section')].map(s => ({
    heading: (s.querySelector('h2')||{}).textContent || 'NO-H2',
    imgs: [...s.querySelectorAll('img')].slice(0, 16).map(i => ({
      src: (i.src || '').replace(/^https:\\/\\/media\\.kitsu\\.app\\//, 'KITSU:').replace(/^https:\\/\\/donghuafun\\.com\\/img\\.php\\?url=/, 'DFUN:').slice(0, 72),
      alt: (i.alt || '').slice(0, 30),
      ok: i.complete && i.naturalWidth > 0
    }))
  }))`);
  console.log(JSON.stringify(out, null, 1));

  await rawSend(ws, { method: 'Target.closeTarget', params: { targetId } });
  ws.close();
  process.exit(0);
}

main().catch((e) => { console.error('ERR', e.message); process.exit(1); });

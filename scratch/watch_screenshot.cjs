const http = require('http');
const fs = require('fs');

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
  await cmd('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1200, deviceScaleFactor: 1, mobile: false });

  await cmd('Page.navigate', { url: process.argv[2] });
  await new Promise((r) => setTimeout(r, 9000));

  const imgs = await evalJS(`[...document.querySelectorAll('img')].map(i => ({ src: (i.src||'').slice(0,90), w: i.naturalWidth, complete: i.complete })).filter(x => x.src)`.slice(0, 5000));
  console.log('EP IMGS:', JSON.stringify(imgs).slice(0, 1500));

  const { data } = await cmd('Page.captureScreenshot', { format: 'png' });
  if (process.argv[3]) fs.writeFileSync(process.argv[3], Buffer.from(data, 'base64'));
  console.log('SHOT saved:', process.argv[3]);

  await rawSend(ws, { method: 'Target.closeTarget', params: { targetId } });
  ws.close();
  process.exit(0);
}

main().catch((e) => { console.error('ERR', e.message); process.exit(1); });

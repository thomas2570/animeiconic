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

  const url = process.argv[2] || 'http://localhost:3000/donghua';
  const errors = [];
  ws.addEventListener('message', (ev) => {
    try {
      const m = JSON.parse(ev.data);
      if (m.method === 'Runtime.exceptionThrown') {
        errors.push((m.params?.exceptionDetails?.exception?.description || m.params?.exceptionDetails?.text || '').slice(0, 150));
      }
      if (m.method === 'Runtime.consoleAPICalled' && m.params?.type === 'error') {
        errors.push((m.params.args?.[0]?.value || m.params.args?.[0]?.description || '').slice(0, 150));
      }
    } catch (_) {}
  });

  await cmd('Page.navigate', { url });
  await new Promise((r) => setTimeout(r, 9000));

  const out = await evalJS(`(() => {
    const imgs = [...document.querySelectorAll('img')];
    return {
      total: imgs.length,
      emptySrc: imgs.filter(i => !i.src || i.src === location.href).length,
      broken: imgs.filter(i => i.complete && i.naturalWidth === 0 && !(i.src || '').startsWith('data:image/svg')).length,
      cartoonDomains: imgs.filter(i => /kitsu|myanimelist/.test(i.src || '')).length,
      fallback: imgs.filter(i => (i.src || '').startsWith('data:image/svg')).length,
      samples: imgs.slice(0, 8).map(i => ((i.src || '(empty)').slice(0, 60)))
    };
  })()`);
  console.log(url);
  console.log(JSON.stringify(out, null, 1));
  if (errors.length) console.log('PAGE ERRORS:\n' + [...new Set(errors)].slice(0, 5).join('\n'));
  else console.log('NO PAGE ERRORS');

  await rawSend(ws, { method: 'Target.closeTarget', params: { targetId } });
  ws.close();
  process.exit(0);
}

main().catch((e) => { console.error('ERR', e.message); process.exit(1); });

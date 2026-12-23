// Servidor de respaldos de PixelCartera. Sin dependencias. Solo guarda archivos ya cifrados por la app.
const http = require('http'), fs = require('fs'), path = require('path'), C = require('crypto');
const DIR = process.env.DATOS || '/datos', ORIG = (process.env.ORIGENES || '').split(',').filter(Boolean);
const PUB = C.createPublicKey({ key: Buffer.from(process.env.LLAVE_PUBLICA, 'base64'), format: 'der', type: 'spki' });
const MAX = 5e6, KEEP = 30, DEVS = 5, PER_LIC = 5, CUPO = 60e6;
const sha = s => C.createHash('sha256').update(s).digest('hex');
const same = (a, b) => !!a && !!b && a.length === b.length && C.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const err = (s, e) => Object.assign(new Error(e), { s });
const KEY = /^[\w-]{43}$/, FILE = /^\d{4}-\d\d-\d\d_[a-f0-9]{12}$/;
fs.mkdirSync(DIR + '/u', { recursive: true });

const udir = id => path.join(DIR, 'u', id), meta = id => path.join(udir(id), 'meta.json');
const load = id => { try { return JSON.parse(fs.readFileSync(meta(id), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };
function write(f, data) { // escritura atómica: nunca deja un respaldo a medias
  const t = f + '.tmp', h = fs.openSync(t, 'w', 0o600);
  try { fs.writeSync(h, data); fs.fsyncSync(h); } finally { fs.closeSync(h); }
  fs.renameSync(t, f);
}
const store = (id, m) => write(meta(id), JSON.stringify(m));
const uname = u => { u = String(u || '').trim().toLowerCase(); if (!u || u.length > 40) throw err(400, 'usuario'); return u; };
const wrOK = w => !!w && typeof w.salt === 'string' && !!w.w && typeof w.w.ct === 'string' && JSON.stringify(w).length < 600;

function license(code) { // mismo código firmado que activa la app
  try {
    const [p, s] = String(code).split('.');
    if (!C.verify('sha256', Buffer.from(p), { key: PUB, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url'))) return null;
    const i = JSON.parse(Buffer.from(p, 'base64url'));
    return (i.exp && Date.now() > i.exp) || (i.app && i.app !== 'mis-gastos') ? null : sha(p);
  } catch (e) { return null; }
}
const hits = new Map();
setInterval(() => hits.clear(), 9e5).unref();
function limit(k, n) { const c = (hits.get(k) || 0) + 1; hits.set(k, c); if (c > n) throw err(429, 'espera'); }

function newToken(id, m) {
  const dev = C.randomBytes(6).toString('hex'), t = C.randomBytes(32).toString('base64url');
  m.tok = [...m.tok, { h: sha(t), dev }].slice(-DEVS); store(id, m);
  return { token: id + '.' + t };
}
function auth(q) {
  const [id, t] = String(q.headers.authorization || '').replace('Bearer ', '').split('.');
  const m = /^[a-f0-9]{64}$/.test(id) && t ? load(id) : null, k = m && m.tok.find(x => same(x.h, sha(t)));
  if (!k) throw err(401, 'sesion');
  return { id, m, k };
}
const files = id => fs.readdirSync(udir(id)).filter(f => FILE.test(f)).sort();

const R = {
  'GET /salud': () => ({ ok: true }),
  'POST /registro': (q, b, ip) => {
    limit('r' + ip, 20);
    const lic = license(b.codigo), u = uname(b.usuario), id = sha(u);
    if (!lic) throw err(403, 'licencia');
    if (!KEY.test(b.ap) || !KEY.test(b.ar) || !wrOK(b.wr)) throw err(400, 'datos');
    const old = load(id);
    if (old) { limit('e' + ip + id, 10); if (!same(old.ap, sha(b.ap))) throw err(409, 'ocupado'); old.ar = sha(b.ar); old.wr = b.wr; return newToken(id, old); }
    if (fs.readdirSync(DIR + '/u').filter(x => (load(x) || {}).lic === lic).length >= PER_LIC) throw err(403, 'cuentas');
    fs.mkdirSync(udir(id), { recursive: true });
    return newToken(id, { ap: sha(b.ap), ar: sha(b.ar), wr: b.wr, lic, tok: [] });
  },
  'POST /recuperar': (q, b, ip) => { limit('w' + ip, 20); const m = load(sha(uname(b.usuario))); if (!m) throw err(401, 'clave'); return { wr: m.wr }; },
  'POST /entrar': (q, b, ip) => {
    const id = sha(uname(b.usuario)); limit('e' + ip + id, 10); limit('E' + ip, 40);
    const m = load(id), h = sha(String(b.clave));
    if (!m || !(same(m.ap, h) || same(m.ar, h))) throw err(401, 'clave');
    return newToken(id, m);
  },
  'POST /claves': (q, b) => {
    const { id, m } = auth(q);
    if (KEY.test(b.ap)) m.ap = sha(b.ap); if (KEY.test(b.ar)) m.ar = sha(b.ar); if (wrOK(b.wr)) m.wr = b.wr;
    store(id, m); return { ok: true };
  },
  'POST /respaldo': (q, b) => {
    const { id, k } = auth(q);
    if (!/^\d{4}-\d\d-\d\d$/.test(b.dia) || !b.cuerpo || b.cuerpo.vault !== 1 || !b.cuerpo.enc || b.cuerpo.txs) throw err(400, 'sin cifrar');
    write(path.join(udir(id), b.dia + '_' + k.dev), JSON.stringify(b.cuerpo));
    for (const f of files(id).filter(f => f.endsWith(k.dev)).slice(0, -KEEP)) fs.unlinkSync(path.join(udir(id), f));
    let sum = 0; // cupo por cuenta: se van primero las copias más viejas
    for (const f of files(id).reverse()) { const x = path.join(udir(id), f), z = fs.statSync(x).size; if ((sum += z) > CUPO && sum > z) fs.unlinkSync(x); }
    return { ok: true };
  },
  'GET /respaldos': q => { const { id, k } = auth(q); return files(id).map(f => ({ id: f, mio: f.endsWith(k.dev), at: fs.statSync(path.join(udir(id), f)).mtimeMs })); },
  'POST /bajar': (q, b) => { const { id } = auth(q); if (!FILE.test(b.id)) throw err(400, 'id'); try { return JSON.parse(fs.readFileSync(path.join(udir(id), b.id), 'utf8')); } catch (e) { throw err(404, 'no existe'); } },
  'POST /salir': q => { const { id, m, k } = auth(q); m.tok = m.tok.filter(x => x !== k); store(id, m); return { ok: true }; },
  'POST /borrar': q => { const { id } = auth(q); fs.rmSync(udir(id), { recursive: true }); return { ok: true }; }
};

const srv = http.createServer((q, r) => {
  const o = q.headers.origin, end = (s, j) => { r.writeHead(s, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin', ...(ORIG.includes(o) ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Headers': 'authorization, content-type', 'Access-Control-Max-Age': '86400' } : {}) }); r.end(s === 204 ? '' : JSON.stringify(j)); };
  if (q.method === 'OPTIONS') return end(204);
  const fn = R[q.method + ' ' + q.url.split('?')[0]]; if (!fn) return end(404, { error: 'ruta' });
  let n = 0, big = false; const parts = [];
  q.on('data', d => { n += d.length; if (n > MAX) { if (!big) { big = true; end(413, { error: 'grande' }); q.destroy(); } } else parts.push(d); });
  q.on('error', () => {});
  q.on('end', () => {
    if (big) return;
    try {
      let b = {}; if (n) { try { b = JSON.parse(Buffer.concat(parts)) || {}; } catch (e) { throw err(400, 'json'); } }
      end(200, fn(q, b, q.headers['x-real-ip'] || q.socket.remoteAddress));
    } catch (e) { if (!e.s) console.error(e); end(e.s || 500, { error: e.s ? e.message : 'servidor' }); }
  });
});
srv.listen(process.env.PUERTO || 3000, () => console.log('respaldos listo'));
process.on('SIGTERM', () => srv.close(() => process.exit(0)));

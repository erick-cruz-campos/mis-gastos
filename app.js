/* Control de gastos — app personal (PWA). Datos: base de datos del artefacto si existe; si no, este dispositivo. */
{
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parse = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
let simDay = null; // solo mientras se calculan los avisos de un día futuro (dayMessage)
const today = () => { const d = simDay ? new Date(simDay) : new Date(); d.setHours(0, 0, 0, 0); return d; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const dim = (y, m) => new Date(y, m + 1, 0).getDate();
const dayIn = (y, m, day) => new Date(y, m, Math.min(day, dim(y, m)));
const diffDays = (a, b) => Math.round((parse(ymd(a)) - parse(ymd(b))) / 864e5);
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const fdate = s => { if (!s) return ''; const d = typeof s === 'string' ? parse(s) : s; return d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear(); };
const fdateS = s => { const d = typeof s === 'string' ? parse(s) : s; return d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3); };
const inFrame = typeof window.claude !== 'undefined';
/* iPhone y iPad: Safari y la app agregada a inicio guardan sus datos por separado (el iPad se anuncia como Mac con pantalla táctil) */
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const iosTab = !inFrame && isIOS && navigator.standalone !== true;

/* ---------- datos ---------- */
const CATS = [
  ['Comida', '#e4572e'], ['Súper', '#f29e4c'], ['Transporte', '#0b6bcb'], ['Gasolina', '#3d5a80'], ['Casa y renta', '#6d3fc0'],
  ['Servicios', '#0f9d8a'], ['Salud', '#c0182f'], ['Educación', '#2a9d8f'], ['Ropa', '#d6127e'], ['Entretenimiento', '#8338ec'],
  ['Suscripciones', '#5f0f40'], ['Mascotas', '#a8551b'], ['Regalos', '#ef476f'], ['Viajes', '#118ab2'], ['Intereses y comisiones', '#7a0019'], ['Otros', '#6c757d']
].map(([name, color]) => ({ id: name.toLowerCase().normalize('NFD').replace(/[^a-z]/g, ''), name, color }));
const INCATS = [['Sueldo', '#11795a'], ['Honorarios', '#2a9d8f'], ['Ventas', '#0f9d8a'], ['Otros ingresos', '#6c757d']]
  .map(([name, color]) => ({ id: 'in_' + name.toLowerCase().normalize('NFD').replace(/[^a-z]/g, ''), name, color, income: true }));
const THEMES = [
  { id: 'mapa', name: 'Mapa', acc: '#d6127e', pri: '#13242e' },
  { id: 'oceano', name: 'Océano', acc: '#0b6bcb', pri: '#0b2545' },
  { id: 'bosque', name: 'Bosque', acc: '#11795a', pri: '#0f2a22' },
  { id: 'uva', name: 'Uva', acc: '#7b3fe4', pri: '#221338' },
  { id: 'atardecer', name: 'Atardecer', acc: '#e4572e', pri: '#2b1a14' },
  { id: 'grafito', name: 'Grafito', acc: '#2f80ed', pri: '#1d1f24' },
  { id: 'rosa', name: 'Rosa', acc: '#e0115f', pri: '#3b0d23' },
  { id: 'oro', name: 'Oro', acc: '#b7791f', pri: '#1f1a10' }
];
const FONTS = [
  { id: 'Overpass', name: 'Overpass', g: 'Overpass:wght@400;600;800' },
  { id: 'Inter', name: 'Inter', g: 'Inter:wght@400;600;800' },
  { id: 'Roboto', name: 'Roboto', g: 'Roboto:wght@400;500;700;900' },
  { id: 'Poppins', name: 'Poppins', g: 'Poppins:wght@400;600;800' },
  { id: 'Nunito', name: 'Nunito', g: 'Nunito:wght@400;700;800' },
  { id: 'Montserrat', name: 'Montserrat', g: 'Montserrat:wght@400;600;800' },
  { id: 'Lato', name: 'Lato', g: 'Lato:wght@400;700;900' },
  { id: 'Merriweather', name: 'Merriweather', g: 'Merriweather:wght@400;700;900' },
  { id: 'system', name: 'Del sistema', g: '' }
];
const CARD_TYPES = ['Clásica', 'Oro', 'Platino', 'Black / Infinite', 'Garantizada', 'Departamental', 'Digital', 'Empresarial'];

/* Catálogo inicial de bancos y tarjetas de crédito en México (editable en Configuración).
   Fuentes: comparativos de Banxico de tarjetas clásicas y platino, y sitios de cada banco. */
const BANKS0 = [
  ['BBVA', [['Azul','Clásica','Visa'],['Oro','Oro','Visa'],['Platinum','Platino','Visa'],['Infinite','Black / Infinite','Visa'],['Vive','Clásica','Visa'],['Primera','Clásica','Visa'],['Rayados','Clásica','Visa'],['IPN','Clásica','Visa'],['Educación','Clásica','Visa']]],
  ['Banamex', [['Clásica','Clásica','Mastercard'],['Oro','Oro','Mastercard'],['Platinum','Platino','Mastercard'],['Simplicity','Clásica','Mastercard'],['Joy','Clásica','Mastercard'],['B·smart','Clásica','Mastercard'],['Costco','Clásica','Mastercard'],['The Home Depot','Clásica','Visa'],['Teletón','Clásica','Visa'],['Affinity Card','Clásica','Mastercard'],['Premier','Platino','Visa'],['Prestige','Black / Infinite','Visa'],['Conquista','Platino','Mastercard']]],
  ['Banorte', [['Clásica','Clásica','Visa'],['Oro','Oro','Visa'],['Platinum','Platino','Visa'],['Infinite','Black / Infinite','Visa'],['Por Ti','Clásica','Visa'],['Selección Nacional','Clásica','Visa'],['RappiCard','Digital','Visa']]],
  ['Santander', [['LikeU','Clásica','Mastercard'],['Free','Clásica','Visa'],['Fiesta Rewards Oro','Oro','Visa'],['Fiesta Rewards Platino','Platino','Visa'],['Aeroméxico','Oro','Visa'],['Unique Rewards Black','Black / Infinite','Mastercard']]],
  ['HSBC', [['Zero','Clásica','Visa'],['2Now','Clásica','Visa'],['Viva','Clásica','Visa'],['Air','Clásica','Visa'],['Oro','Oro','Visa'],['Platinum','Platino','Visa'],['Premier World Elite','Black / Infinite','Mastercard']]],
  ['Scotiabank', [['IDEAL','Clásica','Visa'],['Tradicional','Clásica','Visa'],['Oro','Oro','Visa'],['Platinum','Platino','Visa'],['Travel','Platino','Visa']]],
  ['Inbursa', [['Clásica','Clásica','Visa'],['Oro','Oro','Visa'],['Platinum','Platino','Visa'],["Sam's Club",'Clásica','Visa'],['Black American Express','Black / Infinite','American Express']]],
  ['INVEX', [['Volaris','Clásica','Visa'],["Sam's Club",'Clásica','Mastercard'],['Walmart','Clásica','Mastercard']]],
  ['Banregio', [['Más','Clásica','Visa'],['Platino','Platino','Visa']]],
  ['Hey Banco', [['Hey','Digital','Visa']]],
  ['Banco del Bajío', [['Visa Clásica Internacional','Clásica','Visa'],['Oro','Oro','Visa'],['Platinum','Platino','Visa']]],
  ['Afirme', [['Clásica','Clásica','Visa'],['Oro','Oro','Visa'],['Tigres','Clásica','Visa']]],
  ['BanCoppel', [['Tarjeta de Crédito','Clásica','Visa']]],
  ['Banco Azteca', [['Oro Garantizada','Garantizada','Visa']]],
  ['American Express', [['Green','Clásica','American Express'],['Gold Elite','Oro','American Express'],['Platinum Credit Card','Platino','American Express'],['The Platinum Card','Black / Infinite','American Express'],['Aeroméxico','Oro','American Express']]],
  ['Nu', [['Tarjeta de Crédito','Digital','Mastercard']]],
  ['Stori', [['Stori Card','Digital','Mastercard'],['Stori Black','Digital','Mastercard']]],
  ['Banco Plata', [['Plata Card','Digital','Mastercard']]],
  ['Ualá', [['Tarjeta de Crédito','Digital','Mastercard']]],
  ['Mercado Pago', [['Tarjeta de Crédito','Digital','Mastercard']]],
  ['Klar', [['Tarjeta de Crédito','Digital','Mastercard']]],
  ['Revolut', [['Tarjeta de Crédito','Digital','Visa']]],
  ['Liverpool', [['Departamental','Departamental',''],['Liverpool Visa','Clásica','Visa']]],
  ["El Palacio de Hierro", [['Departamental','Departamental',''],['Palacio Mastercard','Clásica','Mastercard']]],
  ['Suburbia', [['Departamental','Departamental',''],['Suburbia Visa','Clásica','Visa']]],
  ['Coppel', [['Departamental','Departamental','']]]
].map(([name, cards]) => ({ id: 'b' + name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, ''), name, cards: cards.map(([n, level, network]) => ({ name: n, level, network })) }));
const banks = () => S.settings.banks || BANKS0;
const bankByName = n => banks().find(b => b.name.toLowerCase() === String(n || '').trim().toLowerCase());
const NETWORKS = ['Visa', 'Mastercard', 'American Express', 'Carnet', 'Otra'];
const cardTypes = () => S.settings.cardTypes || CARD_TYPES;
const networks = () => S.settings.networks || NETWORKS;
const incats = () => S.settings.incats || INCATS;
const withCur = (list, v) => v && !list.includes(v) ? [...list, v] : list;
const EV_TYPES = { tarea: 'Tarea', actividad: 'Actividad', seguimiento: 'Seguimiento' };
const EV_STATUS = { pendiente: 'Pendiente', curso: 'En curso', concluida: 'Concluida' };
const CURRENCIES = { MXN: 'es-MX', USD: 'en-US', EUR: 'es-ES' };

const DEFAULT_SETTINGS = {
  theme: 'mapa', customAcc: '', mode: 'auto', font: 'Inter', size: 17, layout: 'mosaicos', calStyle: 'google', weekStart: 0,
  alertDays: [7, 3, 1], showCardDates: true, currency: 'MXN', name: 'PixelWallet', cats: null, incats: null, cardTypes: null, networks: null, banks: null, notif: false, hideAmounts: false, lockMin: 5, bell: true, backupEvery: 7, lastBackup: 0
};
const S = { settings: { ...DEFAULT_SETTINGS }, accounts: [], txs: [], bills: [], events: [], budgets: [], vault: [], goals: [], recs: [], loans: [] };
const KINDS = ['accounts', 'txs', 'bills', 'events', 'budgets', 'vault', 'goals', 'recs', 'loans'];
const cats = () => S.settings.cats || CATS;
const catById = id => cats().find(c => c.id === id) || incats().find(c => c.id === id) || { name: 'Sin categoría', color: '#6c757d' };
const acc = id => S.accounts.find(a => a.id === id);
let EXPORTING = false;
const money = (n, sign) => { if (S.settings.hideAmounts && !EXPORTING) return '$ *****'; const v = Math.round((Number(n) || 0) * 100) / 100; const s = new Intl.NumberFormat(CURRENCIES[S.settings.currency] || 'es-MX', { style: 'currency', currency: S.settings.currency || 'MXN' }).format(Math.abs(v)); return (v < 0 ? '−' : sign && v > 0 ? '+' : '') + s; };

/* ---------- seguridad: cifrado AES-GCM con llave derivada de la contraseña (PBKDF2) ---------- */
const LS = 'cg-datos-v1', LSV = 'cg-boveda-v1', LSP = 'cg-pub-v1', LSF = 'cg-intentos-v1';
const VA = { sec: null, key: null, fails: 0 };
const te = new TextEncoder(), td = new TextDecoder();
// por partes: con todos los bytes de una vez falla en datos de más de ~120 KB
const b64 = u => { const a = new Uint8Array(u); let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const cryptoOK = !!(window.crypto && crypto.subtle);
const ITER = 600000;
async function kek(pass, salt, iter = ITER) {
  const base = await crypto.subtle.importKey('raw', te.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function enc(key, bytes) { const iv = rnd(12); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes); return { iv: b64(iv), ct: b64(ct) }; }
async function dec(key, o) { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.iv) }, key, unb64(o.ct))); }
const encJSON = async (key, v) => enc(key, te.encode(JSON.stringify(v)));
const decJSON = async (key, o) => JSON.parse(td.decode(await dec(key, o)));
const dataKey = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
function newRecoveryCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const r = rnd(20); let s = ''; for (let i = 0; i < 20; i++) s += A[r[i] % 32] + (i % 5 === 4 && i < 19 ? '-' : ''); return s; }
async function wrapRaw(raw, secret) { const salt = rnd(16); return { salt: b64(salt), iter: ITER, w: await enc(await kek(secret, salt), raw) }; }
async function unwrapRaw(wr, secret) { return dec(await kek(secret, unb64(wr.salt), wr.iter || ITER), wr.w); }
function passProblem(p) { if (p.length < 8) return 'Usa al menos 8 caracteres'; if (!/[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(p) || !/\d/.test(p)) return 'Combina letras y números'; return ''; }
const isLocked = () => !!(VA.sec && !VA.key);

/* ---------- almacenamiento ---------- */
let db = null, dbPath = null, dl = null;
// respaldo en la nube (nube.js); si el archivo no está, la app funciona igual
const nube = window.crearNube ? window.crearNube({ S, VA, $, esc, enc, dec, te, td, rnd, today, ymd, fdate, inFrame, cryptoOK, toast, modal, ask, closeModal: () => closeModal(), backupBody, restoreFile, openBackup, useBackup, saveLocal, unwrapRaw, normCode, bindPw, pwField: (...a) => pwField(...a), license: () => { try { return JSON.parse(localStorage.getItem(LSA) || 'null').code; } catch (e) { return ''; } },
  refresh: () => { renderBell(); if (view === 'ajustes' && !$('#modal').innerHTML) render(); } })
  : { card: () => '', act() {}, changed() {}, start() {}, async newPass() {}, async beforeSecOff() {}, async renew() {}, linked: () => false, working: () => false, problem: () => '' };
// avisos con la app cerrada (avisos.js); si el archivo no está, solo avisa al abrir la app
const avisos = window.crearAvisos ? window.crearAvisos({ S, te, isLocked, today, addDays, inFrame, message: d => dayMessage(d), license: () => { try { return JSON.parse(localStorage.getItem(LSA) || 'null').code; } catch (e) { return ''; } },
  refresh: () => { if (view === 'ajustes' && !$('#modal').innerHTML) render(); } })
  : { can: false, sync: async () => false, changed() {}, enabled: () => false, working: () => false, status: () => '', test: async () => false };
const PUBK = ['theme', 'customAcc', 'mode', 'font', 'size', 'name'];
const pubItem = () => ({ ...Object.fromEntries(PUBK.map(k => [k, S.settings[k]])), sec: VA.sec });
let lsT;
function saveLocal() {
  nube.changed(); avisos.changed();
  try { localStorage.setItem(LSP, JSON.stringify(pubItem())); } catch (e) {}
  if (!VA.sec) { try { localStorage.setItem(LS, JSON.stringify(S)); localStorage.removeItem(LSV); } catch (e) {} return; }
  if (!VA.key) return;
  try { localStorage.removeItem(LS); } catch (e) {}
  clearTimeout(lsT); const key = VA.key;
  lsT = setTimeout(async () => { try { localStorage.setItem(LSV, JSON.stringify(await encJSON(key, S))); } catch (e) {} }, 150);
}
function loadPub() { try { const p = JSON.parse(localStorage.getItem(LSP) || 'null'); if (p) { for (const k of PUBK) if (p[k] !== undefined) S.settings[k] = p[k]; if (S.settings.name === 'PixelCartera') S.settings.name = 'PixelWallet'; VA.sec = p.sec || null; } } catch (e) {} }
function loadLocal() { try { const j = JSON.parse(localStorage.getItem(LS) || 'null'); if (j && !VA.sec) applyData(j); return !!j || !!localStorage.getItem(LSV); } catch (e) { return false; } }
function applyData(j) {
  j = migrate(j && typeof j === 'object' ? j : {});
  S.settings = { ...DEFAULT_SETTINGS, ...(j.settings || {}) };
  for (const k of KINDS) S[k] = Array.isArray(j[k]) ? j[k] : [];
}
const queue = new Map(); let flushing = false;
function remote(docId, val) { if (!db) return; queue.set(docId, val); flush(); }
async function flush() {
  if (flushing) return; flushing = true;
  try {
    while (queue.size) {
      if (isLocked()) break; // nunca escribir sin cifrar mientras está bloqueada
      const [k, v0] = queue.entries().next().value; queue.delete(k);
      let v = v0;
      try {
        if (v && v.kind !== 'pub' && VA.sec) v = { kind: v.kind, enc: await encJSON(VA.key, v.item) };
        const ref = db.doc(dbPath + '/' + k); v === null ? await ref.delete() : await ref.set(v);
      } catch (e) { setSync('err'); }
    }
  } finally { flushing = false; }
}
const waitFlush = async () => { for (let i = 0; i < 100 && (flushing || queue.size); i++) await new Promise(r => setTimeout(r, 100)); };
function writeAll() {
  remote('pub__main', { kind: 'pub', item: pubItem() });
  remote('settings__main', { kind: 'settings', item: S.settings });
  for (const k of KINDS) for (const it of S[k]) remote(k + '__' + it.id, { kind: k, item: it });
  saveLocal();
}
function put(kind, item) {
  const list = S[kind]; const i = list.findIndex(x => x.id === item.id);
  if (i >= 0) list[i] = item; else list.push(item);
  saveLocal(); remote(kind + '__' + item.id, { kind, item }); render();
}
function del(kind, id) {
  const item = S[kind].find(x => x.id === id);
  if (kind === 'txs' && item && item.photo) setTimeout(() => { if (!S.txs.some(x => x.id === id)) photoDel(id); }, 8000);
  S[kind] = S[kind].filter(x => x.id !== id);
  saveLocal(); remote(kind + '__' + id, null); render();
  return item;
}
function saveSettings() { saveLocal(); remote('settings__main', { kind: 'settings', item: S.settings }); remote('pub__main', { kind: 'pub', item: pubItem() }); applyTheme(); render(); }
let syncState = 'local';
function setSync(s) { syncState = s; }

async function fetchDocs() {
  let timer; const t = new Promise(r => { timer = setTimeout(() => r('timeout'), 10000); });
  const snap = await Promise.race([db.collection(dbPath).get(), t]); clearTimeout(timer);
  return snap === 'timeout' ? null : snap;
}
// arma los datos a partir de los documentos (descifra si hace falta)
async function docsToData(docs) {
  const j = { settings: {}, accounts: [], txs: [], bills: [], events: [], budgets: [], vault: [], goals: [], recs: [], loans: [] }; const plain = [];
  for (const ds of docs) {
    const v = ds.data(); if (!v || v.kind === 'pub') continue;
    let item = v.item;
    if (v.enc) { if (!VA.key) continue; try { item = await decJSON(VA.key, v.enc); } catch (e) { continue; } }
    else if (VA.sec) plain.push([v.kind, item]);
    if (v.kind === 'settings') j.settings = item; else if (j[v.kind]) j[v.kind].push(item);
  }
  return { j, plain };
}
async function initStore() {
  loadPub();
  const hadLocal = loadLocal();
  applyTheme(); route();
  if (VA.sec) { showLock(); sessResume(); }
  if (!inFrame) { setupPWA(); if (!VA.sec) { runAuto(); autoSnapshot(); nube.start(); avisos.changed(); } return; }
  try {
    const [d, u, dw] = await Promise.all([claude.use('db'), claude.use('user'), claude.use('downloads')]);
    dl = dw;
    if (!d || !u) return;
    const id = await u.id(); if (!id) return;
    db = d; dbPath = 'data/users/' + id;
    const snap = await fetchDocs();
    if (!snap) { db = null; return; }
    const docs = snap.docs || [];
    if (docs.length) {
      const pub = docs.map(x => x.data()).find(v => v && v.kind === 'pub');
      VA.sec = pub && pub.item && pub.item.sec || null;
      if (pub && pub.item) for (const k of PUBK) if (pub.item[k] !== undefined) S.settings[k] = pub.item[k];
      applyTheme();
      if (VA.sec && !VA.key) { applyData({ settings: S.settings }); render(); showLock(); setSync('cloud'); return; }
      if (!VA.sec) { document.body.classList.remove('locked'); const lk = $('#lock'); if (lk) lk.remove(); }
      const { j, plain } = await docsToData(docs);
      applyData(j); saveLocal(); setSync('cloud'); applyTheme(); render(); runAuto();
      if (plain.length) for (const [k, it] of plain) remote(k === 'settings' ? 'settings__main' : k + '__' + it.id, { kind: k, item: it });
    } else if (hadLocal && !(snap.metadata && snap.metadata.fromCache) && !VA.sec) {
      writeAll(); setSync('cloud'); // primera vez: subir lo de este dispositivo
    } else setSync('cloud');
  } catch (e) { db = null; }
}

/* ---------- tema ---------- */
function applyTheme() {
  const st = S.settings, r = document.documentElement.style;
  const th = THEMES.find(t => t.id === st.theme) || THEMES[0];
  const accC = st.theme === 'custom' && st.customAcc ? st.customAcc : th.acc;
  const pri = st.theme === 'custom' && st.customAcc && window.CSS && CSS.supports('color', 'color-mix(in srgb, red, blue)') ? `color-mix(in srgb, ${st.customAcc} 25%, #101418)` : th.pri;
  r.setProperty('--acc', accC); r.setProperty('--pri', pri);
  document.documentElement.dataset.modo = st.mode === 'claro' ? 'claro' : st.mode === 'oscuro' ? 'oscuro' : 'auto'; // para iPhone sin light-dark()
  r.colorScheme = st.mode === 'claro' ? 'light' : st.mode === 'oscuro' ? 'dark' : '';
  const f = FONTS.find(x => x.id === st.font) || FONTS[0];
  r.setProperty('--font', f.g ? `'${f.id}',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif` : `system-ui,-apple-system,'Segoe UI',Roboto,sans-serif`);
  if (f.g) { const l = $('#fontlink'); const href = 'https://fonts.googleapis.com/css2?family=' + f.g + '&display=swap'; if (l.getAttribute('href') !== href) l.setAttribute('href', href); }
  r.setProperty('--fs', (st.size || 17) + 'px');
  $('#apptitle').textContent = st.name || 'PixelWallet';
  const m = $('meta[name=theme-color]'); if (m) m.setAttribute('content', th.pri);
}

/* ---------- cálculos de cuentas y tarjetas ---------- */
const isCredit = a => a && a.type === 'credito';
// Compra a plazos fijos (con intereses): se paga fixedPay cada mes durante msi meses
const isFijo = t => t.plan === 'fijo' && Number(t.msi) > 1 && Number(t.fixedPay) > 0;
const txCharge = t => isFijo(t) ? Math.round(Number(t.fixedPay) * Number(t.msi) * 100) / 100 : Number(t.amount) || 0;
const planTxt = t => Number(t.msi) > 1 ? (isFijo(t) ? t.msi + ' plazos de ' + money(t.fixedPay) + ' (+' + money(txCharge(t) - Number(t.amount)) + ' de intereses)' : t.msi + ' MSI') : '';
function balance(a) {
  // efectivo/débito: saldo. crédito: deuda total (positiva = debes)
  let b = Number(a.initial) || 0;
  for (const t of S.txs) {
    const amt = Number(t.amount) || 0;
    if (isCredit(a)) { if (t.from === a.id) b += txCharge(t); if (t.to === a.id) b -= amt; }
    else { if (t.to === a.id) b += amt; if (t.from === a.id) b -= amt; }
  }
  return b;
}
function lastCorte(card, ref = today()) {
  const day = Number(card.cutDay) || 1;
  let d = dayIn(ref.getFullYear(), ref.getMonth(), day);
  if (d > ref) d = dayIn(ref.getFullYear(), ref.getMonth() - 1, day);
  return d;
}
const corteAfter = (card, d, n = 1) => dayIn(d.getFullYear(), d.getMonth() + n, Number(card.cutDay) || 1);
// Día límite de pago: el que captura el usuario (dueDay); si la tarjeta es anterior, corte + días para pagar
const dueDayOf = card => Number(card.dueDay) || addDays(dayIn(2027, 0, Number(card.cutDay) || 1), Number(card.payDays) || 20).getDate();
function dueFor(card, corte) {
  let d;
  if (Number(card.dueDay)) { d = dayIn(corte.getFullYear(), corte.getMonth(), Number(card.dueDay)); if (d <= corte) d = dayIn(corte.getFullYear(), corte.getMonth() + 1, Number(card.dueDay)); }
  else d = addDays(corte, Number(card.payDays) || 20);
  while (d.getDay() === 0 || d.getDay() === 6) d = addDays(d, 1); // si cae en inhábil, se recorre al siguiente día hábil
  return d;
}
const isDept = c => c.cardType === 'Departamental' || /departamental/i.test(c.product || '');
// Mensualidades que la tarjeta ya traía al darla de alta (incluidas en su deuda inicial)
const prevSchedule = (card, p) => Array.from({ length: Number(p.left) || 0 }, (_, k) => ({ date: corteAfter(card, parse(p.first), k), amount: Number(p.per) || 0 }));
const prevPseudo = p => ({ id: p.id, desc: p.desc || 'Compra a meses', cat: 'otros', msi: Number(p.of) || Number(p.left), prev: true });
function cardInstItems(card) {
  const out = [];
  for (const t of S.txs) if (t.from === card.id && Number(t.msi) > 1) out.push({ t, qs: msiSchedule(card, t) });
  for (const p of card.prevInst || []) out.push({ t: prevPseudo(p), qs: prevSchedule(card, p), p });
  return out;
}
function activeInst(card) {
  const lc = lastCorte(card), out = [];
  for (const { t, qs } of cardInstItems(card)) {
    const left = qs.filter(q => q.date > lc);
    if (!left.length) continue;
    const paid = S.txs.some(x => x.type === 'pago' && x.instOf === t.id && parse(x.date) > lc);
    out.push({ t, n: t.msi - left.length + 1, of: Number(t.msi), per: left[0].amount, paid });
  }
  return out;
}
function msiSchedule(card, t) {
  // primera mensualidad: primer corte en o después de la compra
  const pd = parse(t.date); let c = dayIn(pd.getFullYear(), pd.getMonth(), Number(card.cutDay) || 1);
  if (c < pd) c = corteAfter(card, c);
  const n = Number(t.msi), q = isFijo(t) ? Number(t.fixedPay) : (Number(t.amount) || 0) / n;
  return Array.from({ length: n }, (_, k) => ({ date: corteAfter(card, c, k), amount: q }));
}
function cardInfo(card, ref = today()) {
  const lc = lastCorte(card, ref), nc = corteAfter(card, lc);
  const prevC = corteAfter(card, lc, -1);
  let exig = Number(card.initial) || 0, payAfter = 0, msiPend = 0, msiMonth = 0, periodCharges = 0;
  for (const t of S.txs) {
    const d = parse(t.date), amt = Number(t.amount) || 0;
    if (t.from === card.id) {
      if (t.msi > 1) {
        for (const q of msiSchedule(card, t)) { if (q.date <= lc) exig += q.amount; else msiPend += q.amount; if (+q.date === +lc) msiMonth += q.amount; }
      } else if (d <= lc) exig += amt; else periodCharges += amt;
    }
    if (t.to === card.id) { if (d <= lc) exig -= amt; else payAfter += amt; }
  }
  for (const p of card.prevInst || []) for (const q of prevSchedule(card, p)) { if (q.date > lc) { exig -= q.amount; msiPend += q.amount; } if (+q.date === +lc) msiMonth += q.amount; }
  exig = Math.max(0, exig);
  const line = Number(card.limit) || 0;
  const p1 = (Number(card.minPctBal ?? 1.5) / 100) * exig, p2 = (Number(card.minPctLine ?? 1.25) / 100) * line;
  const minimo = Math.min(exig, Math.max(p1, p2));
  const pngi = Math.max(0, exig - payAfter);
  const minRest = Math.max(0, minimo - payAfter);
  const debt = balance(card);
  const due = dueFor(card, lc), nextDue = dueFor(card, nc);
  const rate = Number(card.rate) || 0;
  const interestIfMin = Math.max(0, exig - minimo) * rate / 100 / 12 * 1.16;
  const late = ref > due && payAfter < minimo - 0.5 && exig > 0;
  const paidFull = exig > 0 && pngi <= 0.5;
  // fecha a mostrar: si ya pasó la fecha límite del último corte, mostrar la siguiente
  const showDue = ref > due && !late ? nextDue : due;
  return { lc, nc, prevC, due, nextDue, showDue, exig, payAfter, minimo, minRest, pngi, debt, line, avail: line - debt, use: line ? debt / line : 0, msiPend, msiMonth, periodCharges, interestIfMin, late, paidFull };
}

/* ---------- compromisos y avisos ---------- */
function billPaidIn(b, y, m) { return S.txs.filter(t => t.billId === b.id && parse(t.date).getFullYear() === y && parse(t.date).getMonth() === m).reduce((s, t) => s + Number(t.amount), 0); }
function billAbonos(b) { return S.txs.filter(t => t.billId === b.id).reduce((s, t) => s + Number(t.amount), 0); }
function billNextDue(b, ref = today()) {
  if (b.kind === 'deuda') return b.due ? parse(b.due) : null;
  let d = dayIn(ref.getFullYear(), ref.getMonth(), Number(b.day) || 1);
  const paid = billPaidIn(b, d.getFullYear(), d.getMonth()) >= Number(b.amount) - 0.5;
  if (paid || (d < ref && false)) d = dayIn(d.getFullYear(), d.getMonth() + 1, Number(b.day) || 1);
  return d;
}
function alerts() {
  const t0 = today(), maxD = Math.max(0, ...(S.settings.alertDays || [7]));
  const out = [];
  for (const c of S.accounts.filter(isCredit)) {
    const ci = cardInfo(c);
    if (ci.late) out.push({ sev: 'bad', date: ci.due, title: 'Pago vencido: ' + c.name, sub: 'Mínimo ' + money(ci.minRest) + '. Puede generar comisión por pago tardío' + (c.lateFee ? ' (' + money(c.lateFee) + ' + IVA)' : '') + ' e intereses moratorios.', href: '#tarjetas/' + c.id, amount: ci.minRest, card: c.id });
    else if (ci.exig > 0 && !ci.paidFull) {
      const dd = diffDays(ci.due, t0);
      if (dd >= 0 && dd <= maxD) out.push({ sev: dd <= 1 ? 'bad' : dd <= 3 ? 'warn' : 'acc', date: ci.due, title: 'Pagar ' + c.name, sub: 'Para no generar intereses ' + money(ci.pngi) + ' • mínimo ' + money(ci.minRest), href: '#tarjetas/' + c.id, amount: ci.pngi, card: c.id });
    }
    const dc = diffDays(ci.nc, t0);
    if (dc >= 0 && dc <= 3) out.push({ sev: 'info', date: ci.nc, title: 'Corte de ' + c.name, sub: 'Compras después del corte pasan al siguiente estado de cuenta.', href: '#tarjetas/' + c.id, card: c.id });
  }
  for (const b of S.bills) {
    const due = billNextDue(b); if (!due) continue;
    const rest = b.kind === 'deuda' ? Number(b.amount) - billAbonos(b) : Number(b.amount) - billPaidIn(b, due.getFullYear(), due.getMonth());
    if (rest <= 0.5) continue;
    const dd = diffDays(due, t0);
    if (dd < 0) out.push({ sev: 'bad', date: due, title: 'Vencido: ' + b.name, sub: 'Pendiente ' + money(rest), href: '#compromisos/' + b.id, amount: rest, bill: b.id });
    else if (dd <= maxD) out.push({ sev: dd <= 1 ? 'bad' : dd <= 3 ? 'warn' : 'acc', date: due, title: b.name, sub: 'Por pagar ' + money(rest), href: '#compromisos/' + b.id, amount: rest, bill: b.id });
  }
  for (const e of S.events) {
    if (e.status === 'concluida' || !e.remind) continue;
    const d = parse(e.end || e.start), dd = diffDays(d, t0);
    if (dd >= -1 && dd <= Number(e.remind)) out.push({ sev: dd <= 0 ? 'warn' : 'info', date: d, title: (EV_TYPES[e.type] || 'Evento') + ': ' + e.title, sub: e.end ? 'Conclusión ' + fdate(e.end) : 'Inicio ' + fdate(e.start), href: '#calendario/' + e.id, ev: e.id });
  }
  for (const l of loanOpen()) {
    if (!l.due) continue; const dd = diffDays(parse(l.due), t0);
    if (dd <= maxD) out.push({ sev: dd < 0 ? 'warn' : 'info', date: parse(l.due), title: l.who + ' te debe ' + money(loanRest(l)), sub: (dd < 0 ? 'Debió pagarte el ' : 'Te paga el ') + fdateS(l.due) + (l.desc ? ' • ' + l.desc : ''), href: '#deben/' + l.id });
  }
  if (S.budgets.length) {
    const mS = ymd(new Date(t0.getFullYear(), t0.getMonth(), 1)), mE = ymd(new Date(t0.getFullYear(), t0.getMonth() + 1, 0)), sp = Object.fromEntries(spentByCat(mS, mE));
    for (const b of S.budgets) { const sv = sp[b.cat] || 0, pc = b.amount ? sv / b.amount * 100 : 0; if (pc >= 80) out.push({ sev: 'warn', date: t0, title: 'Presupuesto de ' + catById(b.cat).name + ' al ' + Math.round(pc) + '%', sub: pc >= 100 ? 'Te pasaste por ' + money(sv - b.amount) : 'Te quedan ' + money(b.amount - sv) + ' este mes', href: '#presupuestos/' + b.id }); }
  }
  if (nube.problem()) out.push({ sev: 'warn', date: t0, title: 'Tu respaldo en la nube se detuvo', sub: nube.problem(), href: '#ajustes/datos' });
  else if (backupDue()) out.push({ sev: 'info', date: t0, title: 'Haz un respaldo de tus datos', sub: 'Guárdalo en Google Drive, tu correo o WhatsApp para no perderlos si cambias de celular.', href: '#ajustes/datos' });
  return out.sort((a, b) => a.date - b.date);
}
function backupDue() { if (inFrame || nube.working()) return false; const ev = Number(S.settings.backupEvery ?? 7); if (!ev) return false; const lb = Number(S.settings.lastBackup) || 0; return lb ? Date.now() - lb > ev * 864e5 : S.txs.filter(t => !t.demo).length >= 10; }
const whenTxt = d => { const n = diffDays(d, today()); return n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : n === -1 ? 'Ayer' : n < 0 ? 'Hace ' + -n + ' días' : 'En ' + n + ' días'; };

/* ---------- navegación ---------- */
const IC = {
  inicio: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  movimientos: '<path d="M4 7h13l-3-3M20 17H7l3 3"/>',
  tarjetas: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6 15h4"/>',
  calendario: '<rect x="3" y="4.5" width="18" height="16" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  mas: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  reportes: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  compromisos: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>',
  presupuestos: '<circle cx="12" cy="12" r="9"/><path d="M12 3v9l6.5 6"/>',
  metas: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  cuentas: '<path d="M3 7h18v12H3zM3 7l3-4h12l3 4M16 13h2"/>',
  ajustes: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-2.7-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3.5 14H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.1-2.7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 9.7 3.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7h.1a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.1.8z"/>',
  claves: '<circle cx="8" cy="15" r="4"/><path d="M10.8 12.2 20 3M17 6l3 3M15 8l2 2"/>',
  deben: '<circle cx="8" cy="8" r="3.5"/><path d="M2 20c0-3.5 2.7-6 6-6 1.5 0 2.9.5 4 1.4M18 11v10M20.5 13.2c-.5-.8-1.4-1.2-2.5-1.2-1.4 0-2.5.7-2.5 1.9 0 2.7 5 1.5 5 4.2 0 1.2-1.1 1.9-2.5 1.9-1.2 0-2.2-.5-2.6-1.3"/>',
  guia: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>'
};
const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;
const NAV = [['inicio', 'Inicio'], ['movimientos', 'Movimientos'], ['tarjetas', 'Tarjetas'], ['calendario', 'Calendario'], ['reportes', 'Reportes'], ['compromisos', 'Compromisos'], ['presupuestos', 'Presupuestos'], ['metas', 'Metas de ahorro'], ['deben', 'Me deben'], ['cuentas', 'Cuentas'], ['claves', 'Contraseñas'], ['guia', 'Guía de tarjetas'], ['ajustes', 'Configuración']];
const TABS = ['inicio', 'movimientos', 'tarjetas', 'calendario', 'mas'];
let view = 'inicio';
function route() {
  const [h, prm] = location.hash.slice(1).split('/'), param = prm ? decodeURIComponent(prm) : '';
  if ($('#modal') && $('#modal').innerHTML && !location.hash.startsWith('#activar')) closeModal();
  view = [...NAV.map(n => n[0]), 'mas'].includes(h) ? h : 'inicio';
  let target = null, after = null;
  if (param) {
    if (view === 'tarjetas' && acc(param)) { UIT.tarjetas = param; if (lay() === 'plegable') UIT['tarjetas-abierto'] = param; if (lay() === 'mosaicos') after = () => openSheet('tarjetas', param); else target = `[data-card="${CSS.escape(param)}"]`; }
    else if (view === 'compromisos' && lay() === 'mosaicos' && (S.bills.some(x => x.id === param) || S.recs.some(r => r.id === param))) after = () => openSheet('comp', S.bills.some(x => x.id === param) ? param : 'ing');
    else if (view === 'compromisos') { const b = S.bills.find(x => x.id === param); if (b) { UIT.comp = b.kind === 'deuda' ? 'deudas' : 'mensuales'; target = `[data-bill="${CSS.escape(param)}"]`; } else if (S.recs.some(r => r.id === param)) { UIT.comp = 'ingresos'; target = `[data-act=edit-rec][data-id="${CSS.escape(param)}"]`; } }
    else if (view === 'calendario') { const ev = S.events.find(x => x.id === param); if (ev) after = () => evForm(ev); }
    else if (view === 'deben') { const l = S.loans.find(x => x.id === param); if (l) { const k = loanRest(l) > 0.005 ? 'p-' + nrm(l.who).trim() : 'done'; if (lay() === 'mosaicos') after = () => openSheet('deben', k); else { UIT.deben = k === 'done' ? 'done' : 'open'; UIT['deben-abierto'] = k; target = `[data-loan="${CSS.escape(param)}"]`; } } }
    else if (view === 'presupuestos') target = `[data-act=edit-budget][data-id="${CSS.escape(param)}"]`;
    else if (['ajustes', 'cuentas'].includes(view)) UIT[view] = param;
    try { localStorage.setItem('cg-tabs', JSON.stringify(UIT)); } catch (e) { }
    history.replaceState(null, '', '#' + view);
  }
  render(); window.scrollTo(0, 0);
  if (target) setTimeout(() => { const el = $('#main ' + target); if (!el) return; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('hl'); setTimeout(() => el.classList.remove('hl'), 2600); }, 60);
  if (after) setTimeout(after, 60);
}
function renderNav() {
  const inMore = !TABS.includes(view);
  $('#tabs').innerHTML = TABS.map(k => `<a href="#${k}" class="${view === k || (k === 'mas' && inMore) ? 'on' : ''}">${svg(k)}<span>${k === 'mas' ? 'Más' : NAV.find(n => n[0] === k)[1]}</span></a>`).join('');
  $('#side').innerHTML = NAV.map(([k, n]) => `<a href="#${k}" class="${view === k ? 'on' : ''}">${svg(k)}<span>${n}</span></a>`).join('');
}

/* ---------- vistas ---------- */
const V = {};
function render() { renderBell(); const eye = $('#eye'); if (eye) { eye.innerHTML = eyeSvg(!!S.settings.hideAmounts); eye.setAttribute('aria-label', S.settings.hideAmounts ? 'Mostrar importes' : 'Ocultar importes'); } const lb = $('#lockb'); if (lb) lb.hidden = !VA.sec; if (isLocked()) { $('#main').innerHTML = ''; return; } renderNav(); const m = $('#main'); m.innerHTML = (V[view] || V.inicio)(); helpBtn(m); bindView(); }
function helpBtn(m) {
  const h = $(':scope > .help', m); if (!h) return; h.hidden = true;
  const b = '<button type="button" class="qhelp" data-act="help" aria-expanded="false" aria-label="Ayuda de esta pantalla">?</button>', t = $(':scope > .ph h2', m);
  if (t) t.insertAdjacentHTML('beforeend', b); else h.insertAdjacentHTML('beforebegin', b);
}

function txRow(t) {
  const c = catById(t.cat), a = acc(t.from), b = acc(t.to);
  let title = t.desc || c.name, sub = '', amt = Number(t.amount), cls = 'neg', sign = -1, col = c.color, lbl = (c.name || '?').slice(0, 2);
  if (t.type === 'ingreso') { cls = 'pos'; sign = 1; sub = (methodOf(t) === 'efectivo' ? 'Efectivo • ' : 'Depósito • ') + (b ? b.name : ''); }
  else if (t.type === 'pago') { title = t.desc || 'Pago a ' + (b ? b.name : 'tarjeta'); sub = (a ? a.name : '') + ' → ' + (b ? b.name : ''); cls = ''; sign = 0; col = 'var(--pri)'; lbl = 'Pg'; }
  else if (t.loanId) { const l = S.loans.find(x => x.id === t.loanId), w = l ? l.who : '', out = t.kind === 'prestamo'; title = (out ? 'Le prestaste a ' : 'Te pagó ') + w; sub = [(out ? a : b) ? (out ? a : b).name : '', l && l.desc].filter(Boolean).join(' • '); cls = ''; sign = 0; col = '#0b6bcb'; lbl = out ? '→' : '←'; }
  else if (t.type === 'transfer') { title = t.desc || (t.kind === 'retiro' ? 'Retiro de efectivo' : 'Transferencia'); sub = (a ? a.name : '') + ' → ' + (b ? b.name : ''); cls = ''; sign = 0; col = '#6c757d'; lbl = '⇄'; }
  else if (t.type === 'abono') { const bl = S.bills.find(x => x.id === t.billId); title = t.desc || 'Abono • ' + (bl ? bl.name : ''); sub = a ? a.name : ''; }
  else sub = (MSHORT[methodOf(t)] ? MSHORT[methodOf(t)] + ' • ' : '') + (a ? a.name : '') + (t.msi > 1 ? ' • ' + planTxt(t) : '');
  if (t.photo) sub += ' • con ticket'; if (t.autoKey) sub += ' • automático';
  return `<div class="row click" data-tx="${esc(t.id)}"><div class="ic" style="background:${esc(col)}">${esc(lbl)}</div><div class="mid"><div class="t">${esc(title)}</div><div class="d">${esc(fdateS(t.date))} • ${esc(sub)}</div></div><div class="amt num ${cls}">${sign ? money(sign * amt, true) : money(amt)}</div></div>`;
}
function alertRow(a) {
  const chip = a.sev === 'info' ? '' : a.sev;
  return `<a class="row click" href="${a.href}" style="text-decoration:none;color:inherit"><div class="mid"><div class="t">${esc(a.title)}</div><div class="d">${esc(a.sub)}</div></div><span class="chip ${chip}">${esc(whenTxt(a.date))} • ${esc(fdateS(a.date))}</span></a>`;
}
function monthTotals(y, m) {
  let inc = 0, out = 0;
  for (const t of S.txs) { const d = parse(t.date); if (d.getFullYear() !== y || d.getMonth() !== m) continue; if (t.type === 'ingreso') inc += +t.amount; if (t.type === 'gasto' || t.type === 'abono') out += +t.amount; }
  return { inc, out };
}
function recDates(r, y, m) { return [...new Set((r.days || [1]).map(Number).filter(Boolean))].map(d => ymd(dayIn(y, m, d))); }
function monthFlow(y, m) {
  const mS = ymd(new Date(y, m, 1)), mE = ymd(new Date(y, m + 1, 0)), t0 = ymd(today());
  let inc = 0, spent = 0, cardPays = 0, toCards = 0, lent = 0;
  for (const t of S.txs) {
    if (t.date < mS || t.date > mE) continue; const amt = Number(t.amount) || 0;
    if (t.type === 'ingreso') inc += amt;
    else if ((t.type === 'gasto' || t.type === 'abono') && !isCredit(acc(t.from))) spent += amt;
    else if ((t.type === 'gasto' || t.type === 'abono') && isCredit(acc(t.from))) toCards += amt;
    else if (t.type === 'pago') cardPays += amt;
    else if (t.kind === 'prestamo' && !isCredit(acc(t.from))) lent += amt;
    else if (t.kind === 'cobro') lent -= amt;
  }
  let expected = 0;
  for (const r of S.recs) for (const d of recDates(r, y, m)) { if (r.auto === false ? d <= t0 : (d < (r.since || '') || S.txs.some(t => t.autoKey === r.id + '|' + d))) continue; expected += Number(r.amount) || 0; }
  let pendCards = 0;
  for (const c of S.accounts.filter(isCredit)) { const ci = cardInfo(c); if (ci.pngi > 0 && ymd(ci.showDue) <= mE) pendCards += ci.pngi; }
  let pendBills = 0;
  for (const b of S.bills) if (b.kind !== 'deuda') { const rest = Number(b.amount) - billPaidIn(b, y, m); if (rest > 0.5) pendBills += rest; }
  const now = inc - spent - cardPays - lent;
  return { inc, spent, lent, cardPays, toCards, expected, pendCards, pendBills, now, free: now + expected - pendCards - pendBills };
}
function flowCard() {
  const t0 = today(), f = monthFlow(t0.getFullYear(), t0.getMonth());
  if (!S.txs.length && !S.recs.length) return '';
  const r = (k, v, c = '', hint = '') => `<div class="frow"><span>${k}${hint ? `<small>${hint}</small>` : ''}</span><b class="num ${c}">${v}</b></div>`;
  return `<div class="card sect"><h3>Flujo de ${MESES[t0.getMonth()]} <a href="#compromisos">Ingresos fijos</a></h3>
   <p class="small mute" style="margin-top:0">Cuánto dinero te queda libre este mes después de tus gastos y de lo que todavía tienes que pagar.</p>
   ${r('Ingresos recibidos', money(f.inc), 'pos')}
   ${f.expected ? r('Ingresos por recibir', money(f.expected), 'pos', 'Tus ingresos fijos que aún no llegan') : ''}
   ${r('Gastos con efectivo, débito o transferencia', '−' + money(f.spent).replace('−', ''), 'neg')}
   ${r('Pagos a tarjetas', '−' + money(f.cardPays).replace('−', ''), 'neg')}
   ${f.lent ? r(f.lent > 0 ? 'Prestaste a otros' : 'Te pagaron lo que te debían', money(-f.lent, true), f.lent > 0 ? 'neg' : 'pos') : ''}
   ${f.pendCards ? r('Por pagar a tarjetas', '−' + money(f.pendCards).replace('−', ''), 'neg', 'Para no generar intereses, con fecha límite este mes') : ''}
   ${f.pendBills ? r('Compromisos pendientes', '−' + money(f.pendBills).replace('−', ''), 'neg', 'Renta, servicios y pagos mensuales que faltan') : ''}
   <div class="frow tot"><span>Te queda libre</span><b class="num ${f.free < 0 ? 'neg' : 'pos'}">${money(f.free)}</b></div>
   ${f.toCards ? `<p class="small mute" style="margin:6px 0 0">Además gastaste ${money(f.toCards)} con tarjetas de crédito; eso se paga en sus fechas límite.</p>` : ''}</div>`;
}
function spentByCat(from, to) {
  const m = {};
  for (const t of S.txs) { if (t.type !== 'gasto' && t.type !== 'abono') continue; if (t.date < from || t.date > to) continue; const c = t.cat || (t.billId && (S.bills.find(b => b.id === t.billId) || {}).cat) || 'otros'; m[c] = (m[c] || 0) + Number(t.amount); }
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
}
function catBars(list, total) {
  if (!list.length) return '<div class="empty">Sin gastos en este periodo.</div>';
  const max = list[0][1];
  return list.map(([id, v]) => { const c = catById(id); return `<div style="margin:10px 0"><div style="display:flex;justify-content:space-between;gap:8px;font-size:14px"><span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${esc(c.color)};margin-right:6px"></i>${esc(c.name)}</span><span class="num"><b>${money(v)}</b> <span class="mute">${total ? Math.round(v / total * 100) : 0}%</span></span></div><div class="bar" style="margin-top:4px"><i style="width:${(v / max * 100).toFixed(1)}%;background:${esc(c.color)}"></i></div></div>`; }).join('');
}
function iosTipHTML() {
  if (!iosTab) return ''; try { if (localStorage.getItem('cg-ios-tip')) return ''; } catch (e) {}
  const has = S.accounts.some(x => !x.demo);
  return `<div class="banner i" id="iostip"><div style="flex:1"><b>Ponla en tu pantalla de inicio</b><span class="small">En Safari toca Compartir y luego “Agregar a inicio”. Ábrela siempre desde ese ícono: el iPhone guarda aparte lo que registras aquí en Safari.${has ? ' Para llevarte lo que ya tienes, descarga un respaldo en Configuración y restáuralo desde el ícono.' : ''}</span></div><button class="btn sm" data-act="ios-tip">Entendido</button></div>`;
}
function emptyStart() {
  return `<div class="card" style="text-align:center;padding:28px 18px"><h3 style="justify-content:center;font-size:22px">Bienvenido</h3><p class="mute" style="max-width:520px;margin:0 auto 16px">Empieza dando de alta tu efectivo, tus tarjetas de débito y crédito. Después registra gastos, pagos y abonos; la app calcula saldos, fechas de corte, pagos mínimos y te avisa antes de cada fecha límite.</p><div class="btns" style="justify-content:center"><button class="btn p" data-act="new-acc">Agregar efectivo o débito</button><button class="btn p" data-act="new-card">Agregar tarjeta de crédito</button><button class="btn" data-act="demo">Probar con datos de ejemplo</button></div></div>`;
}

const UIT = (() => { try { return JSON.parse(localStorage.getItem('cg-tabs') || '{}'); } catch (e) { return {}; } })();
const tabOf = (k, items) => items.some(i => i[0] === UIT[k]) ? UIT[k] : items[0][0];
const tabBar = (k, items, cur) => `<div class="tabbar" role="tablist">${items.map(([v, n, c]) => `<button type="button" role="tab" aria-selected="${cur === v}" class="${cur === v ? 'on' : ''}" data-act="tab" data-k="${k}" data-v="${esc(v)}">${esc(n)}${c != null ? `<span class="cnt">${c}</span>` : ''}</button>`).join('')}</div>`;
const fdayW = k => { const d = parse(k), n = diffDays(d, today()); return n === 0 ? 'Hoy' : n === -1 ? 'Ayer' : ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][d.getDay()] + ' ' + d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3).toLowerCase(); };
/* ---------- diseño de pantallas: mosaicos, pestañas o plegable (Configuración > Apariencia) ---------- */
const LAYOUTS = [['mosaicos', 'Mosaicos', 'Cuadros con el dato clave; al tocar uno se abre el detalle'], ['pestanas', 'Pestañas', 'Cada pantalla dividida en pestañas que caben completas'], ['plegable', 'Plegable', 'Resumen arriba; cada bloque se abre al tocarlo']];
const lay = () => LAYOUTS.some(l => l[0] === S.settings.layout) ? S.settings.layout : 'mosaicos';
const SECS = {};
const layThumb = v => v === 'mosaicos'
  ? '<svg viewBox="0 0 60 44" aria-hidden="true"><rect x="2" y="2" width="56" height="12" rx="3" fill="var(--pri)"/><rect x="2" y="17" width="27" height="12" rx="3" fill="var(--panel2)" stroke="var(--line)"/><rect x="31" y="17" width="27" height="12" rx="3" fill="var(--panel2)" stroke="var(--line)"/><rect x="2" y="31" width="27" height="11" rx="3" fill="var(--panel2)" stroke="var(--line)"/><rect x="31" y="31" width="27" height="11" rx="3" fill="var(--panel2)" stroke="var(--line)"/></svg>'
  : v === 'pestanas'
  ? '<svg viewBox="0 0 60 44" aria-hidden="true"><rect x="2" y="2" width="17" height="8" rx="4" fill="var(--acc)"/><rect x="21" y="2" width="17" height="8" rx="4" fill="var(--panel2)" stroke="var(--line)"/><rect x="40" y="2" width="18" height="8" rx="4" fill="var(--panel2)" stroke="var(--line)"/><rect x="2" y="14" width="56" height="28" rx="3" fill="var(--panel2)" stroke="var(--line)"/></svg>'
  : '<svg viewBox="0 0 60 44" aria-hidden="true"><rect x="2" y="2" width="56" height="12" rx="3" fill="var(--pri)"/><rect x="2" y="17" width="56" height="7" rx="2" fill="var(--panel2)" stroke="var(--line)"/><rect x="2" y="26" width="56" height="7" rx="2" fill="var(--panel2)" stroke="var(--line)"/><rect x="2" y="35" width="56" height="7" rx="2" fill="var(--panel2)" stroke="var(--line)"/></svg>';
const chev = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
/* secs: [{ id, title, val, sub, cls, html, wide, dark, bg, extra, grp, href, go, tab }]; groups: [[id, nombre]] para pestañas */
// Un importe va en un renglón y un nombre puede partirse; --c dice cuántas letras tienen que caber en el mosaico
function tvFit(v) {
  const t = String(v ?? '').replace(/<[^>]*>/g, '').replace(/&[^;\s]+;/g, 'x'), num = /^[+−-]?\$|^\d+$/.test(t.trim());
  return ` style="--c:${Math.max(1, ...(num ? [t.length] : t.split(/\s+/).map(w => w.length)))}${num ? '' : ';white-space:normal'}"`;
}
function layoutSecs(key, secs, groups) {
  secs = secs.filter(Boolean); SECS[key] = secs;
  const L = lay();
  if (!secs.length) return '';
  if (L === 'pestanas') {
    const G = groups ? groups.filter(([g]) => secs.some(s => s.grp === g)) : secs.map(s => [s.id, s.tab || s.title]);
    const cur = tabOf(key, G);
    const show = groups ? secs.filter(s => s.grp === cur) : secs.filter(s => s.id === cur);
    return (G.length > 1 ? tabBar(key, G, cur) : '') + show.map(s => `<div class="card sect lsec"><h3>${esc(s.title)}${s.href ? ` <a href="${s.href}">${esc(s.go || 'Ver todo')}</a>` : ''}</h3>${s.html}</div>`).join('');
  }
  if (L === 'plegable') {
    const k = key + '-abierto', cur = UIT[k] ?? '';
    return `<div class="accl sect">${secs.map(s => `<button type="button" class="acch" data-act="acc" data-k="${esc(k)}" data-v="${esc(s.id)}" aria-expanded="${cur === s.id}"><b>${esc(s.title)}</b><span class="num ${s.cls || ''}">${s.val ?? ''}</span>${chev}</button>${cur === s.id ? `<div class="accb">${s.html}${s.href ? `<a class="btn sm" style="margin-top:10px" href="${s.href}">${esc(s.go || 'Ver todo')}</a>` : ''}</div>` : ''}`).join('')}</div>`;
  }
  return `<div class="tiles sect">${secs.map(s => s.tile ? `<button type="button" class="tile w2 cct" data-act="sheet" data-k="${esc(key)}" data-v="${esc(s.id)}" aria-label="${esc(s.title + ', ' + (s.sub || ''))}">${s.tile}</button>` : `<button type="button" class="tile${s.wide ? ' w2' : ''}${s.dark ? ' dk' : ''}" data-act="sheet" data-k="${esc(key)}" data-v="${esc(s.id)}"${s.bg ? ` style="background:${esc(s.bg)};border-color:transparent;color:#fff"` : ''}><span class="tt">${esc(s.wide ? s.title : s.short || s.title)}</span><span class="tv num ${s.cls || ''}"${tvFit(s.val)}>${s.val ?? ''}</span>${s.extra || ''}<span class="ts">${s.sub ? esc(s.sub) : ''}</span></button>`).join('')}</div>`;
}
function openSheet(key, id) {
  const s = (SECS[key] || []).find(x => x.id === id); if (!s) return;
  modal(s.title, `<div class="sheetb">${s.html}</div>`, `${s.href ? `<a class="btn" href="${s.href}">${esc(s.go || 'Ver todo')}</a>` : ''}<button class="btn p" data-close="1">Listo</button>`);
}
function flowRows(f) {
  const r = (k, v, c = '', hint = '') => `<div class="frow"><span>${k}${hint ? `<small>${hint}</small>` : ''}</span><b class="num ${c}">${v}</b></div>`;
  return `${r('Ingresos recibidos', money(f.inc), 'pos')}
   ${f.expected ? r('Ingresos por recibir', money(f.expected), 'pos', 'Tus ingresos fijos que aún no llegan') : ''}
   ${r('Gastos con efectivo, débito o transferencia', '−' + money(f.spent).replace('−', ''), 'neg')}
   ${r('Pagos a tarjetas', '−' + money(f.cardPays).replace('−', ''), 'neg')}
   ${f.lent ? r(f.lent > 0 ? 'Prestaste a otros' : 'Te pagaron lo que te debían', money(-f.lent, true), f.lent > 0 ? 'neg' : 'pos') : ''}
   ${f.pendCards ? r('Por pagar a tarjetas', '−' + money(f.pendCards).replace('−', ''), 'neg', 'Para no generar intereses, con fecha límite este mes') : ''}
   ${f.pendBills ? r('Compromisos pendientes', '−' + money(f.pendBills).replace('−', ''), 'neg', 'Renta, servicios y pagos mensuales que faltan') : ''}
   <div class="frow tot"><span>Te queda libre</span><b class="num ${f.free < 0 ? 'neg' : 'pos'}">${money(f.free)}</b></div>
   ${f.toCards ? `<p class="small mute" style="margin:6px 0 0">Además gastaste ${money(f.toCards)} con tarjetas de crédito; eso se paga en sus fechas límite.</p>` : ''}`;
}
const GUIDE = `<ol class="guide">
    <li><b>Da de alta dónde está tu dinero.</b> Tu efectivo y tus cuentas de débito en <a href="#cuentas">Cuentas</a>; tus tarjetas de crédito en <a href="#tarjetas">Tarjetas</a>. Solo una vez.</li>
    <li><b>Cada vez que gastes, toca el botón + → Gasto.</b> Escribe el monto, elige cómo pagaste (efectivo, transferencia, débito o crédito) y con qué tarjeta. Así se acumula el saldo de cada una.</li>
    <li><b>Cuando pagues tu tarjeta de crédito, usa “Pago de tarjeta”.</b> Baja la deuda y no se cuenta como gasto otra vez.</li>
    <li><b>Renta, servicios o préstamos:</b> créalos en <a href="#compromisos">Compromisos</a> y regístrales abonos. Te avisamos antes de cada fecha.</li>
    <li><b>Revisa aquí tus avisos</b> y saca reportes en PDF o Excel en <a href="#reportes">Reportes</a>.</li></ol>`;
const sortTx = l => [...l].sort((a, b) => b.date.localeCompare(a.date) || (b.ts || 0) - (a.ts || 0));
V.inicio = () => {
  const t0 = today(), mt = monthTotals(t0.getFullYear(), t0.getMonth()), L = lay();
  const cash = S.accounts.filter(a => !isCredit(a)), liquid = cash.reduce((s, a) => s + balance(a), 0);
  const credits = S.accounts.filter(isCredit);
  const debt = credits.reduce((s, a) => s + balance(a), 0);
  const avail = credits.filter(a => Number(a.limit)).reduce((s, a) => s + Number(a.limit) - balance(a), 0);
  const al = alerts(), late = al.filter(a => a.sev === 'bad');
  const demo = S.accounts.some(a => a.demo);
  const mStart = ymd(new Date(t0.getFullYear(), t0.getMonth(), 1)), mEnd = ymd(new Date(t0.getFullYear(), t0.getMonth() + 1, 0));
  const byCat = spentByCat(mStart, mEnd), story = monthStory(t0.getFullYear(), t0.getMonth()), owe = loanOpen(), f = monthFlow(t0.getFullYear(), t0.getMonth());
  const txs = sortTx(S.txs), lastG = txs.find(t => t.type === 'gasto');
  const sp = Object.fromEntries(byCat), over = S.budgets.filter(b => (sp[b.cat] || 0) > Number(b.amount));
  const nextPay = credits.map(c => ({ c, ci: cardInfo(c) })).filter(x => x.ci.pngi > 0).sort((a, b) => a.ci.showDue - b.ci.showDue)[0];
  const catStrip = byCat.length && mt.out ? `<span class="strip">${byCat.slice(0, 5).map(([id, v]) => `<i style="width:${(v / mt.out * 100).toFixed(1)}%;background:${esc(catById(id).color)}"></i>`).join('')}</span>` : '';
  const cashRows = cash.map(a => `<div class="row"><div class="ic" style="background:${esc(a.color || '#0f9d8a')}">${a.type === 'efectivo' ? '$' : 'D'}</div><div class="mid"><div class="t">${esc(a.name)}</div><div class="d">${a.type === 'efectivo' ? 'Efectivo' : a.type === 'cuenta' ? 'Cuenta' + (a.bank ? ' • ' + esc(a.bank) : '') : 'Débito' + (a.bank ? ' • ' + esc(a.bank) : '')}</div></div><div class="amt num">${money(balance(a))}</div></div>`).join('') || '<div class="empty">Agrega tu efectivo y tus cuentas de débito.<br><button class="btn sm" style="margin-top:8px" data-act="new-acc">Agregar cuenta</button></div>';
  const cardRows = credits.length ? credits.map(c => { const ci = cardInfo(c); const u = Math.min(100, ci.use * 100); return `<a class="row click" href="#tarjetas/${esc(c.id)}" style="text-decoration:none;color:inherit;display:block"><div class="hrow"><b>${esc(c.name)}</b><span class="num"><b>${money(ci.debt)}</b></span></div><div class="bar" style="margin:6px 0"><i class="${u > 70 ? 'bad' : u > 30 ? 'warn' : 'ok'}" style="width:${u.toFixed(1)}%"></i></div><div class="small mute" style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><span>Corte ${fdateS(ci.nc)}</span><span>${ci.pngi > 0 ? 'Paga ' + money(ci.pngi) + ' antes del ' + fdateS(ci.showDue) : 'Sin saldo por pagar'}</span></div></a>`; }).join('') : '<div class="empty">Aún no tienes tarjetas.<br><button class="btn sm" style="margin-top:8px" data-act="new-card">Agregar tarjeta</button></div>';
  const secs = [
    L === 'mosaicos' ? { id: 'cuentas', grp: 'dinero', title: 'Dinero disponible', val: money(liquid), sub: cash.slice(0, 2).map(a => a.name + ' ' + money(balance(a))).join(' • ') || 'Agrega tu efectivo y débito', html: cashRows, wide: true, dark: true, href: '#cuentas', go: 'Ver cuentas' } : null,
    { id: 'avisos', grp: 'hoy', title: 'Avisos', tab: 'Avisos', val: al.length ? String(al.length) : '0', sub: al.length ? al[0].title + ' • ' + whenTxt(al[0].date) : 'Todo al corriente', cls: late.length ? 'neg' : '', extra: late.length ? `<span class="chip bad">${late.length === 1 ? '1 urgente' : late.length + ' urgentes'}</span>` : '', html: al.length ? al.map(alertRow).join('') : '<div class="empty"><b>Todo al corriente</b>No hay pagos en los próximos ' + Math.max(...S.settings.alertDays, 0) + ' días.</div>', href: '#compromisos', go: 'Compromisos' },
    cardTodaySec('pagar'),
    { id: 'gastos', grp: 'mes', title: 'Gastado en ' + MESES[t0.getMonth()].slice(0, 3).toLowerCase(), val: money(mt.out), sub: story.short, wide: true, extra: catStrip, html: storyHTML(story), href: '#reportes', go: 'Reportes' },
    credits.length || L !== 'mosaicos' ? { id: 'tarjetas', grp: 'dinero', title: 'Debes en tarjetas', val: money(debt), cls: debt > 0 ? 'acc' : '', sub: nextPay ? 'Paga ' + money(nextPay.ci.pngi) + ' antes del ' + fdateS(nextPay.ci.showDue) : credits.length ? 'Crédito libre ' + money(avail) : 'Sin tarjetas', html: cardRows, href: '#tarjetas', go: 'Ver tarjetas' } : null,
    S.txs.length || S.recs.length ? { id: 'flujo', grp: 'mes', title: 'Te queda libre', val: money(f.free), cls: f.free < 0 ? 'neg' : '', sub: 'Después de lo que falta pagar', html: '<p class="small mute" style="margin-top:0">Cuánto dinero te queda libre este mes después de tus gastos y de lo que todavía tienes que pagar.</p>' + flowRows(f), href: '#compromisos', go: 'Ingresos fijos' } : null,
    S.budgets.length ? { id: 'presu', grp: 'mes', title: 'Presupuestos', val: over.length ? over.length + (over.length === 1 ? ' rebasado' : ' rebasados') : 'En orden', cls: over.length ? 'neg' : 'pos', sub: over.length ? catById(over[0].cat).name + ' +' + money((sp[over[0].cat] || 0) - over[0].amount) : S.budgets.length + ' del mes', html: budgetBars(), href: '#presupuestos', go: 'Editar' } : null,
    { id: 'movs', grp: 'hoy', title: 'Último gasto', tab: 'Movimientos', val: lastG ? money(-lastG.amount, true) : '—', cls: lastG ? 'neg' : '', sub: lastG ? (lastG.desc || catById(lastG.cat).name) + ' • ' + whenTxt(parse(lastG.date)).toLowerCase() : 'Sin movimientos', html: (txs.length ? txs.slice(0, 6).map(txRow).join('') : '<div class="empty">Sin movimientos todavía.</div>') + (lastG ? '<div class="btns" style="margin-top:10px"><button class="btn sm" data-act="rep-last">Repetir último gasto</button></div>' : ''), href: '#movimientos', go: 'Ver todos' },
    owe.length ? { id: 'deben', grp: 'dinero', title: 'Te deben', val: money(owe.reduce((s, l) => s + loanRest(l), 0)), sub: [...new Set(owe.map(l => l.who))].slice(0, 3).join(', '), html: owe.map(l => `<div class="small mute" style="margin-top:10px;font-weight:700">${esc(l.who)}</div>` + loanRow(l)).join(''), href: '#deben', go: 'Ver todo' } : null,
    S.goals.length ? { id: 'metas', grp: 'dinero', title: 'Metas de ahorro', val: money(S.goals.reduce((s, g) => s + goalSaved(g), 0)), sub: S.goals.length + (S.goals.length === 1 ? ' meta' : ' metas'), html: S.goals.map(goalRow).join(''), href: '#metas', go: 'Ver todas' } : null,
    L !== 'mosaicos' ? { id: 'cuentas', grp: 'dinero', title: 'Cuentas', val: money(liquid), html: cashRows, href: '#cuentas', go: 'Ver cuentas' } : null,
    S.settings.hideGuide ? null : { id: 'guia', grp: 'hoy', title: '¿Cómo se usa?', tab: 'Ayuda', val: '5 pasos', sub: 'Toca para ver la guía', html: GUIDE + '<button class="btn sm" data-act="hideguide">Ya no mostrar</button>' }
  ];
  const hero = L === 'mosaicos' ? '' : `<section class="hero mini">
    <div class="h1"><div class="k">Dinero disponible</div><div class="v num">${money(liquid)}</div></div>
    <div><div class="k">Debes en tarjetas</div><div class="v2 num acc">${money(debt)}</div></div>
    <div><div class="k">Gastado en ${MESES[t0.getMonth()].slice(0, 3).toLowerCase()}</div><div class="v2 num">${money(mt.out)}</div></div>
  </section>`;
  return `
  ${iosTipHTML()}${demo ? `<div class="banner w"><div style="flex:1"><b>Estás viendo datos de ejemplo</b><span class="small">Bórralos cuando quieras empezar con los tuyos.</span></div><button class="btn sm" data-act="undemo">Borrar ejemplo</button></div>` : ''}
  ${late.length ? `<div class="banner"><div style="flex:1"><b>${late.length === 1 ? 'Tienes un pago urgente' : 'Tienes ' + late.length + ' pagos urgentes'}</b><span class="small">${esc(late[0].title)} • ${esc(whenTxt(late[0].date))}</span></div><a class="btn sm" href="${late[0].href}">Ver</a></div>` : ''}
  ${!S.accounts.length ? '<div class="sect">' + emptyStart() + '</div>' : ''}
  ${hero}
  ${layoutSecs('inicio', secs, [['hoy', 'Hoy'], ['mes', 'Este mes'], ['dinero', 'Mi dinero'], ['pagar', 'Pagar']])}`;
};

let txFilter = { q: '', type: '', acc: '', month: '' };
V.movimientos = () => {
  const months = [...new Set(S.txs.map(t => t.date.slice(0, 7)))].sort().reverse();
  const list = S.txs.filter(t => (!txFilter.type || (txFilter.type === 'retiro' ? t.kind === 'retiro' : t.type === txFilter.type)) && (!txFilter.acc || t.from === txFilter.acc || t.to === txFilter.acc) && (!txFilter.month || t.date.startsWith(txFilter.month)) && (!txFilter.q || (t.desc + ' ' + catById(t.cat).name).toLowerCase().includes(txFilter.q.toLowerCase())))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.ts || 0) - (a.ts || 0));
  let groups = '', cur = '';
  let day = '';
  for (const t of list) { const k = t.date.slice(0, 7); if (k !== cur) { cur = k; day = ''; const [y, m] = k.split('-'); groups += (groups ? '</div></div>' : '') + `<h3 class="mhd">${MESES[+m - 1]} ${y}</h3><div>`; } if (t.date !== day) { groups += (day ? '</div>' : '') + `<div class="dhd">${esc(fdayW(t.date))}</div><div class="card dcard">`; day = t.date; } groups += txRow(t); }
  if (groups) groups += '</div></div>';
  return `<div class="ph"><h2>Movimientos</h2><div class="btns"><button class="btn" data-act="import">Importar</button><button class="btn p dsk" data-act="new-tx">+ Nuevo</button></div></div>
  <p class="help">Aquí queda todo lo que registras: gastos, ingresos, pagos a tarjetas, abonos y transferencias. Toca uno para corregirlo o borrarlo. Usa los filtros para buscar por cuenta, tipo o mes. Con “Importar” subes el estado de cuenta de tu banco y ves qué te faltó anotar.</p>
  <div class="filters"><input type="search" id="fq" placeholder="Buscar descripción o categoría" value="${esc(txFilter.q)}" aria-label="Buscar">
  <select id="ft" aria-label="Tipo"><option value="">Todos los tipos</option>${[['gasto', 'Gastos'], ['ingreso', 'Ingresos'], ['pago', 'Pagos de tarjeta'], ['abono', 'Abonos'], ['retiro', 'Retiros de efectivo'], ['transfer', 'Transferencias']].map(([v, n]) => `<option value="${v}" ${txFilter.type === v ? 'selected' : ''}>${n}</option>`).join('')}</select>
  <select id="fa" aria-label="Cuenta"><option value="">Todas las cuentas</option>${S.accounts.map(a => `<option value="${esc(a.id)}" ${txFilter.acc === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>
  <select id="fm" aria-label="Mes"><option value="">Todos los meses</option>${months.map(m => `<option value="${m}" ${txFilter.month === m ? 'selected' : ''}>${MESES[+m.slice(5) - 1]} ${m.slice(0, 4)}</option>`).join('')}</select></div>
  ${groups || '<div class="card empty"><b>No hay movimientos</b>Registra un gasto, ingreso, pago o abono con el botón +.</div>'}`;
};

function ccVisual(c) {
  const col = c.color || '#13242e';
  return `<div class="cc" style="background:${esc(col)};background:linear-gradient(135deg,${esc(col)},color-mix(in srgb,${esc(col)} 55%,#000))"><div class="b"><span>${esc(c.bank || 'Banco')}</span><span style="font-size:13px;opacity:.9">${esc(c.cardType || '')}</span></div><div class="chipx"></div><div class="n">•••• •••• •••• ${esc(c.last4 || '0000')}</div><div class="bt"><span>${esc(c.product || c.name)}</span><b style="font-size:15px">${esc(c.network || '')}</b></div></div>`;
}
function ccTile(c, ci) {
  const col = c.color || '#13242e', u = Math.min(100, ci.use * 100);
  const due = ci.late ? 'Pago vencido' : ci.pngi > 0 ? 'Paga ' + money(ci.pngi) + ' antes del ' + fdateS(ci.showDue) : 'Sin saldo por pagar este mes';
  return `<span class="cc ccm" style="background:${esc(col)};background:linear-gradient(135deg,${esc(col)},color-mix(in srgb,${esc(col)} 55%,#000))">
   <span class="b"><span>${esc(c.bank || c.name)}</span><span class="ty">${esc(c.cardType || '')}</span></span>
   <span class="mid"><span class="chipx"></span><span class="dv"><span class="k">Debes</span><b class="num">${money(ci.debt)}</b></span></span>
   <span class="n">•••• ${esc(c.last4 || '0000')}</span>
   ${ci.line ? `<span class="use"><i style="width:${u.toFixed(1)}%"></i></span>` : ''}
   <span class="bt"><span class="du${ci.late ? ' late' : ''}">${esc(due)}</span><b>${esc(c.network || '')}</b></span></span>`;
}
function cardDetail(c) {
    const ci = cardInfo(c), u = Math.min(100, ci.use * 100), dd = diffDays(ci.showDue, today());
    const st = ci.late ? '<span class="chip bad">Pago vencido</span>' : ci.exig <= 0 ? '<span class="chip ok">Sin saldo al corte</span>' : ci.paidFull ? '<span class="chip ok">Pagado para no generar intereses</span>' : ci.payAfter >= ci.minimo ? `<span class="chip warn" style="white-space:normal">Mínimo cubierto • faltan ${dd} días para liquidar sin intereses</span>` : `<span class="chip ${dd <= 3 ? 'bad' : 'acc'}">Faltan ${dd} días para pagar</span>`;
    return `<div class="card sect" data-card="${esc(c.id)}"><div class="ccwrap">${ccVisual(c)}<div>
      <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px">${st}<div class="btns"><button class="btn sm p" data-act="pay-card" data-id="${esc(c.id)}">Registrar pago</button><button class="btn sm" data-act="edit-acc" data-id="${esc(c.id)}">Editar</button></div></div>
      <div class="kv">
        <div><span>Deuda total</span><b>${money(ci.debt)}</b></div>
        ${ci.line ? `<div><span>Crédito disponible</span><b class="${ci.avail < 0 ? 'neg' : ''}">${money(ci.avail)}</b></div>` : ''}
        <div><span>Pago para no generar intereses</span><b>${money(ci.pngi)}</b></div>
        <div><span>Pago mínimo${ci.payAfter > 0 && ci.minRest < ci.minimo ? ' (restante)' : ''}</span><b>${money(ci.minRest)}</b></div>
        <div><span>Fecha de corte</span><b>${fdateS(ci.nc)}</b><span>último: ${fdateS(ci.lc)}</span></div>
        <div><span>Fecha límite de pago</span><b>${fdateS(ci.showDue)}</b><span>${esc(whenTxt(ci.showDue))}</span></div>
      </div>
      ${ci.line ? `<div style="margin-top:12px"><div style="display:flex;justify-content:space-between;font-size:13px" class="mute"><span>Uso de la línea ${money(ci.line)}</span><b>${u.toFixed(0)}%</b></div><div class="bar" style="margin-top:4px"><i class="${u > 70 ? 'bad' : u > 30 ? 'warn' : 'ok'}" style="width:${u.toFixed(1)}%"></i></div></div>` : ''}
      <div class="small mute" style="margin-top:10px;display:grid;gap:4px">
        <span>Saldo al corte ${money(ci.exig)} • compras después del corte ${money(ci.periodCharges)} • pagos desde el corte ${money(ci.payAfter)}</span>
        ${ci.msiPend > 0 ? `<span>Compras a meses pendientes ${money(ci.msiPend)} (mensualidad de este corte ${money(ci.msiMonth)})</span>` : ''}
        <span>Corte el día ${esc(c.cutDay)} • pago límite el día ${esc(dueDayOf(c))} de cada mes</span>
        ${c.rate || c.cat ? '' : '<!--'}<span>Tasa anual ${esc(c.rate || '—')}% • CAT ${esc(c.cat || '—')}% sin IVA${c.annualFee ? ' • Anualidad ' + money(c.annualFee) : ''}${c.lateFee ? ' • Pago tardío ' + money(c.lateFee) + ' + IVA' : ''}</span>${c.rate || c.cat ? '' : '-->'}
        ${ci.exig > ci.minimo && c.rate ? `<span>Si solo pagas el mínimo, pagarías aprox. <b class="neg">${money(ci.interestIfMin)}</b> de intereses con IVA el próximo mes.</span>` : ''}
      </div></div></div></div>`;
}
V.tarjetas = () => {
  const cs = S.accounts.filter(isCredit), inst = installments(), im = inst.active.length, L = lay();
  const head = `<div class="ph"><h2>Tarjetas de crédito</h2><div class="btns"><a class="btn" href="#guia">Cómo funcionan</a><button class="btn p" data-act="new-card">+ Tarjeta</button></div></div>
  <p class="help">Da de alta cada tarjeta de crédito con su día de corte y su día límite de pago; la app te avisa antes de cada fecha. Cuando registres un gasto con “Tarjeta de crédito” se suma a su deuda; cuando le pagues usa “Registrar pago”. Aquí ves cuánto pagar para no generar intereses, el mínimo y la fecha límite.</p>`;
  if (!cs.length) return head + `<div class="card empty"><b>No tienes tarjetas registradas</b>Agrega una tarjeta con su día de corte y su día límite de pago para que la app te avise.<br><button class="btn p" style="margin-top:12px" data-act="new-card">Agregar tarjeta de crédito</button></div>` + installmentsCard();
  if (L !== 'pestanas') {
    const info = cs.map(c => ({ c, ci: cardInfo(c) })), debt = info.reduce((x, y) => x + y.ci.debt, 0);
    const line = info.reduce((x, y) => x + (Number(y.ci.line) || 0), 0), avail = info.filter(y => y.ci.line).reduce((x, y) => x + y.ci.avail, 0);
    const mk = Object.keys(inst.months).sort()[0], mTot = mk ? Object.values(inst.months[mk]).reduce((x, y) => x + y, 0) : 0;
    const nc = [...info].sort((x, y) => x.ci.nc - y.ci.nc)[0];
    const secs = info.map(({ c, ci }) => ({ id: c.id, title: c.name + (c.last4 ? ' •••• ' + c.last4 : ''), val: money(ci.debt), sub: ci.late ? 'Pago vencido' : ci.pngi > 0 ? 'Paga ' + money(ci.pngi) + ' antes del ' + fdateS(ci.showDue) + ' • ' + whenTxt(ci.showDue).toLowerCase() : 'Sin saldo por pagar este mes', cls: ci.late ? 'neg' : '', wide: true, bg: c.color || 'var(--band)', html: cardDetail(c), tile: ccTile(c, ci) }));
    secs.push({ id: 'total', title: 'Debes en total', val: money(debt), cls: 'acc', sub: 'En ' + cs.length + (cs.length === 1 ? ' tarjeta' : ' tarjetas'), html: info.map(({ c, ci }) => `<div class="row"><div class="mid"><div class="t">${esc(c.name)}</div><div class="d">${ci.pngi > 0 ? 'Para no generar intereses ' + money(ci.pngi) : 'Sin saldo por pagar'}</div></div><b class="num">${money(ci.debt)}</b></div>`).join('') });
    secs.unshift(cardTodaySec('', true));
    if (line) secs.push({ id: 'libre', title: 'Crédito libre', val: money(avail), sub: 'De ' + money(line) + ' de línea', html: info.filter(y => y.ci.line).map(({ c, ci }) => `<div class="row" style="display:block"><div class="hrow"><b>${esc(c.name)}</b><span class="num">${money(ci.avail)} libres</span></div><div class="bar" style="margin-top:6px"><i class="${ci.use > .7 ? 'bad' : ci.use > .3 ? 'warn' : 'ok'}" style="width:${Math.min(100, ci.use * 100).toFixed(1)}%"></i></div><div class="small mute">Usas ${Math.round(ci.use * 100)}% de ${money(ci.line)}</div></div>`).join('') });
    secs.push({ id: 'mens', title: 'Mensualidades', val: money(mTot), sub: im ? 'Al mes • ' + im + (im === 1 ? ' compra a meses' : ' compras a meses') : 'Sin compras a meses', html: installmentsCard() });
    secs.push({ id: 'corte', title: 'Próximo corte', val: fdateS(nc.ci.nc), sub: nc.c.name + ' • ' + whenTxt(nc.ci.nc).toLowerCase(), html: info.map(({ c, ci }) => `<div class="row"><div class="mid"><div class="t">${esc(c.name)}</div><div class="d">Corte el día ${esc(c.cutDay)} • pago límite el día ${esc(dueDayOf(c))}</div></div><div style="text-align:right"><b>${fdateS(ci.nc)}</b><div class="small mute">límite ${fdateS(ci.showDue)}</div></div></div>`).join('') });
    return head + layoutSecs('tarjetas', secs);
  }
  const TT = [...cs.map(c => [c.id, c.name]), ['mens', 'Mensualidades', im], ['hoy', '¿Cuál uso hoy?']], tt = tabOf('tarjetas', TT);
  return `${head}
  ${tabBar('tarjetas', TT, tt)}
  <div class="tcompact">${cs.filter(c => tt === c.id).map(cardDetail).join('')}</div>
  ${tt === 'hoy' ? '<div class="card sect"><h3>¿Con qué tarjeta pago hoy?</h3>' + cardTodayHTML() + '</div>' : tt === 'mens' ? installmentsCard() : installmentsCard(tt)}`;
};

function installments() {
  const months = {}, cardsUsed = new Set(), active = [];
  for (const c of S.accounts.filter(isCredit)) {
    const lc = lastCorte(c);
    for (const { t, qs } of cardInstItems(c)) {
      const left = qs.filter(q => q.date > lc);
      if (!left.length) continue;
      active.push({ c, t, left: left.length, per: left[0].amount, rest: left.reduce((x, q) => x + q.amount, 0), last: left[left.length - 1].date });
      for (const q of left) { const k = ymd(q.date).slice(0, 7); months[k] = months[k] || {}; months[k][c.id] = (months[k][c.id] || 0) + q.amount; cardsUsed.add(c.id); }
    }
  }
  return { months, cards: S.accounts.filter(a => cardsUsed.has(a.id)), active };
}
function installmentsCard(only) {
  let { months, cards, active } = installments();
  if (only) { cards = cards.filter(c => c.id === only); active = active.filter(x => x.c.id === only); months = Object.fromEntries(Object.entries(months).filter(([, v]) => v[only]).map(([k, v]) => [k, { [only]: v[only] }])); }
  const keys = Object.keys(months).sort().slice(0, 12);
  if (!keys.length) return `<div class="card sect"><h3>Mensualidades por venir${only ? ' de ' + esc(acc(only)?.name || '') : ''}</h3><p class="help">Aquí verás cuánto te van a cobrar cada mes por compras a meses sin intereses o a plazos fijos${only ? ' en esta tarjeta' : ', separado por tarjeta'}. Para que aparezcan, registra un gasto con <b>Crédito (TDC)</b> y en “Forma de compra” elige <b>Meses sin intereses</b> o <b>Plazos fijos</b>.</p><div class="empty"><b>Sin mensualidades por ahora</b>No tienes compras a meses activas${only ? ' en esta tarjeta' : ''}.</div><p class="small mute" style="text-align:center;margin:10px 0 0">¿Tu deuda inicial ya incluía compras a meses? Agrégalas con “Mensualidades que ya traía”.</p><div class="btns" style="justify-content:center;margin-top:8px"><button class="btn" data-act="new-prev" data-id="${esc(only || '')}">+ Mensualidades que ya traía</button><button class="btn p" data-act="new-msi" data-id="${esc(only || (S.accounts.find(isCredit) || {}).id || '')}">+ Registrar compra a meses</button></div></div>`;
  const max = Math.max(...keys.map(k => Object.values(months[k]).reduce((a, b) => a + b, 0)));
  return `<div class="card sect"><h3>Mensualidades por venir${only ? ' de ' + esc(acc(only)?.name || '') : ''}</h3>
   <p class="help">Lo que te van a cobrar cada mes por compras a meses sin intereses y a plazos fijos, en cada tarjeta. Úsalo para no juntar demasiadas mensualidades en el mismo mes.</p>
   <div class="tblw"><table class="tbl${cards.length > 1 ? ' stack' : ''}"><thead><tr><th>Corte de</th>${cards.length > 1 ? cards.map(c => `<th>${esc(c.name)}</th>`).join('') : ''}<th>Total</th></tr></thead><tbody>
   ${keys.map(k => { const tot = Object.values(months[k]).reduce((a, b) => a + b, 0); return `<tr><td>${MESES[+k.slice(5) - 1].slice(0, 3)} ${k.slice(0, 4)}</td>${cards.length > 1 ? cards.map(c => `<td class="num${months[k][c.id] ? '' : ' nil'}" data-l="${esc(c.name)}">${months[k][c.id] ? money(months[k][c.id]) : '—'}</td>`).join('') : ''}<td class="num" data-l="Total"><b>${money(tot)}</b><div class="bar" style="margin-top:3px;height:5px"><i class="${tot / max > .8 ? 'warn' : 'ok'}" style="width:${(tot / max * 100).toFixed(1)}%"></i></div></td></tr>`; }).join('')}
   </tbody></table></div>
   <h4 style="margin:14px 0 4px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">Compras a meses activas <button class="btn sm" data-act="new-prev" data-id="${esc(only || '')}">+ Mensualidades que ya traía</button></h4>
   ${active.sort((a, b) => a.last - b.last).map(x => `<div class="row click" ${x.t.prev ? `data-act="edit-prev" data-id="${esc(x.t.id)}"` : `data-tx="${esc(x.t.id)}"`}><div class="mid"><div class="t">${esc(x.t.desc || catById(x.t.cat).name)}</div><div class="d">${esc(x.c.name)} • ${x.t.prev ? 'Ya la traías' : isFijo(x.t) ? 'Plazos fijos' : 'MSI'} • faltan ${x.left} de ${x.t.msi} • última ${fdateS(x.last)}</div></div><div style="display:grid;justify-items:end;gap:4px"><div class="amt num">${money(x.per)}<div class="small mute">resta ${money(x.rest)}</div></div>${S.txs.some(p => p.type === 'pago' && p.instOf === x.t.id && parse(p.date) > lastCorte(x.c)) ? '<span class="chip ok">Pagada este mes</span>' : `<button class="btn sm" data-act="pay-inst" data-id="${esc(x.t.id)}">Pagar mensualidad</button>`}</div></div>`).join('')}</div>`;
}
V.cuentas = () => {
  const G = [['efectivo', 'Efectivo', 'Efectivo', a => a.type === 'efectivo'], ['cuenta', 'Cuentas', 'Cuentas bancarias y de ahorro', a => a.type === 'cuenta'], ['debito', 'Débito', 'Tarjetas de débito', a => a.type === 'debito'], ['credito', 'Crédito', 'Tarjetas de crédito', isCredit]];
  const CT = [['todas', 'Todas', S.accounts.length], ...G.map(([k, n, , f]) => [k, n, S.accounts.filter(f).length])], ct = tabOf('cuentas', CT);
  const row = a => `<div class="row click" data-act="edit-acc" data-id="${esc(a.id)}"><div class="ic" style="background:${esc(a.color || '#0f9d8a')}">${a.type === 'efectivo' ? '$' : a.type === 'debito' ? 'D' : a.type === 'cuenta' ? 'B' : 'C'}</div><div class="mid"><div class="t">${esc(a.name)}</div><div class="d">${a.type === 'efectivo' ? 'Efectivo' : a.type === 'debito' ? 'Tarjeta de débito' : a.type === 'cuenta' ? 'Cuenta bancaria' : 'Tarjeta de crédito'}${a.bank ? ' • ' + esc(a.bank) : ''}${a.last4 ? ' • ' + esc(a.last4) : ''}</div></div><div class="amt num ${isCredit(a) ? 'neg' : ''}">${isCredit(a) ? money(-balance(a)) : money(balance(a))}</div></div>`;
  const sec = ([k, , title, f]) => {
    const l = S.accounts.filter(f); if (!l.length && ct === 'todas') return '';
    const tot = l.reduce((x, a) => x + (isCredit(a) ? -balance(a) : balance(a)), 0);
    const wd = (k === 'debito' || k === 'cuenta') && l.length ? `<button class="btn sm" data-act="retiro" data-id="${esc(l[0].id)}">Retirar efectivo</button>` : '';
    const add = wd + (k === 'credito' ? '<button class="btn sm" data-act="new-card">+ Tarjeta</button>' : `<button class="btn sm" data-act="new-acc" data-accty="${k}">+ ${k === 'efectivo' ? 'Efectivo' : k === 'cuenta' ? 'Cuenta' : 'Débito'}</button>`);
    return `<div class="card sect"><h3>${title} <span class="num ${tot < 0 ? 'neg' : ''}" style="font-size:15px">${money(tot)}</span></h3>${l.length ? l.map(row).join('') : `<div class="empty">Nada aquí todavía.</div>`}<div class="btns" style="margin-top:10px">${add}</div></div>`;
  };
  const body = G.filter(g => ct === 'todas' || ct === g[0]).map(sec).join('');
  return `<div class="ph"><h2>Cuentas</h2>${ct === 'credito' ? '<button class="btn p" data-act="new-card">+ Tarjeta</button>' : `<button class="btn p" data-act="new-acc" data-accty="${ct}">+ Cuenta</button>`}</div>
  <p class="help">Tu efectivo, tus cuentas y tus tarjetas, con el saldo que llevas. Usa las pestañas para ver solo un tipo. Dalas de alta una sola vez con el saldo que tienes hoy; después cada gasto, ingreso o transferencia lo actualiza solo.</p>
  ${tabBar('cuentas', CT, ct)}
  ${body || '<div class="card empty"><b>Sin cuentas todavía</b>Agrega tu efectivo o una cuenta con el botón de arriba.</div>'}
  <p class="small mute">Toca una cuenta para editarla. En tarjetas de crédito el saldo negativo es lo que debes.</p>`;
};

function billRowM(b) { const t0 = today(); const due = billNextDue(b); const paid = billPaidIn(b, t0.getFullYear(), t0.getMonth()); const ok = paid >= Number(b.amount) - 0.5; return `<div class="row" data-bill="${esc(b.id)}"><div class="ic" style="background:${esc(catById(b.cat).color)}">${esc(catById(b.cat).name.slice(0, 2))}</div><div class="mid"><div class="t">${esc(b.name)}</div><div class="d">Día ${esc(b.day)} de cada mes • ${money(b.amount)}${b.auto && acc(b.autoAcc) ? ' • automático con ' + esc(acc(b.autoAcc).name) : ''}</div></div><div style="display:grid;gap:4px;justify-items:end">${ok ? '<span class="chip ok">Pagado este mes</span>' : `<span class="chip ${diffDays(due, t0) <= 3 ? 'bad' : 'acc'}">${esc(whenTxt(due))}</span>`}<div class="btns"><button class="btn sm" data-act="abono" data-id="${esc(b.id)}">${ok ? 'Abonar' : 'Pagar'}</button><button class="btn sm" data-act="edit-bill" data-id="${esc(b.id)}" aria-label="Editar">Editar</button></div></div></div>`; }
function billRowD(b) { const ab = billAbonos(b), tot = Number(b.amount) || 0, p = tot ? Math.min(100, ab / tot * 100) : 0; return `<div class="row" data-bill="${esc(b.id)}" style="display:block"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><div class="mid"><div class="t">${esc(b.name)}</div><div class="d">${b.due ? 'Fecha límite ' + fdate(b.due) : 'Sin fecha límite'}${b.who ? ' • ' + esc(b.who) : ''}</div></div><div class="btns"><button class="btn sm p" data-act="abono" data-id="${esc(b.id)}">Abonar</button><button class="btn sm" data-act="edit-bill" data-id="${esc(b.id)}">Editar</button></div></div><div class="bar" style="margin:8px 0 4px"><i class="ok" style="width:${p.toFixed(1)}%"></i></div><div class="small" style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><span>Abonado <b class="num">${money(ab)}</b> de ${money(tot)}</span><span>Resta <b class="num">${money(Math.max(0, tot - ab))}</b></span></div>${S.txs.filter(t => t.billId === b.id).sort((x, y) => y.date.localeCompare(x.date)).slice(0, 4).map(t => `<div class="small mute num">${fdate(t.date)} • ${money(t.amount)} • ${esc(acc(t.from)?.name || '')}</div>`).join('')}</div>`; }
function recRow(r) { const tm = today(); const got = recDates(r, tm.getFullYear(), tm.getMonth()).filter(d => S.txs.some(t => t.autoKey === r.id + '|' + d)).length, all = recDates(r, tm.getFullYear(), tm.getMonth()).length; return `<div class="row click" data-act="edit-rec" data-id="${esc(r.id)}"><div class="ic" style="background:${esc(catById(r.cat || 'in_sueldo').color)}">$</div><div class="mid"><div class="t">${esc(r.name)}</div><div class="d">${(r.days || []).map(d => 'día ' + d).join(' y ')} • ${esc(acc(r.acct)?.name || 'sin cuenta')}${r.auto === false ? ' • manual' : ' • automático'}</div></div><div style="display:grid;justify-items:end;gap:4px"><b class="num pos">${money(r.amount)}</b><span class="chip ${got >= all ? 'ok' : ''}">${got} de ${all} este mes</span></div></div>`; }
V.compromisos = () => {
  const rec = S.bills.filter(b => b.kind !== 'deuda'), deu = S.bills.filter(b => b.kind === 'deuda'), t0 = today();
  const CT = [['mensuales', 'Pagos mensuales', rec.length], ['deudas', 'Abonos y deudas', deu.length], ['ingresos', 'Ingresos fijos', S.recs.length]], ct = tabOf('comp', CT);
  if (lay() !== 'pestanas') {
    const mos = lay() === 'mosaicos', y = t0.getFullYear(), m = t0.getMonth();
    const st = rec.map(b => { const paid = billPaidIn(b, y, m), rest = Number(b.amount) - paid; return { b, due: billNextDue(b), ok: rest <= 0.5, rest }; }).sort((a, b) => a.due - b.due);
    const pend = st.filter(x => !x.ok), pendTot = pend.reduce((a, x) => a + x.rest, 0), recTot = S.recs.reduce((a, r) => a + (Number(r.amount) || 0) * ((r.days || [1]).length), 0);
    const empty = (t, d) => `<div class="empty"><b>${t}</b>${d}</div>`;
    const secs = mos ? [
      { id: 'pend', title: 'Por pagar este mes', val: money(pendTot), sub: pend.length ? pend.length + (pend.length === 1 ? ' pago' : ' pagos') + ' • el próximo es ' + pend[0].b.name + ' ' + whenTxt(pend[0].due).toLowerCase() : 'Todo pagado este mes', wide: true, dark: true, html: pend.length ? pend.map(x => billRowM(x.b)).join('') : empty('Todo pagado', 'No te falta ningún pago mensual este mes.') },
      ...st.map(({ b, due, ok }) => ({ id: b.id, title: b.name, val: money(b.amount), cls: ok ? 'pos' : '', sub: ok ? 'Pagado este mes' : fdateS(due) + ' • ' + whenTxt(due).toLowerCase(), extra: !ok && diffDays(due, t0) <= 3 ? '<span class="chip bad">Pronto</span>' : '', html: billRowM(b) })),
      ...deu.map(b => { const rest = Math.max(0, (Number(b.amount) || 0) - billAbonos(b)); return { id: b.id, title: b.name, val: money(rest), sub: (b.due ? 'Vence ' + fdateS(b.due) + ' • ' : '') + 'abonado ' + money(billAbonos(b)), html: billRowD(b) }; }),
      { id: 'ing', title: 'Ingresos fijos', val: S.recs.length ? money(recTot) : '—', cls: S.recs.length ? 'pos' : '', sub: S.recs.length ? 'Al mes • ' + S.recs.length + (S.recs.length === 1 ? ' ingreso' : ' ingresos') : 'Agrega tu sueldo', html: (S.recs.length ? S.recs.map(recRow).join('') : empty('Sin ingresos fijos', 'Por ejemplo: Sueldo $12,000 los días 15 y 30.')) + '<button class="btn sm p" style="margin-top:10px" data-act="new-rec">+ Ingreso fijo</button>' }
    ] : [
      { id: 'mensuales', title: 'Pagos mensuales', val: pend.length ? money(pendTot) + ' por pagar' : rec.length ? 'Al corriente' : '0', html: rec.length ? rec.map(billRowM).join('') : empty('Sin pagos mensuales', 'Renta, luz, internet, colegiaturas…') },
      { id: 'deudas', title: 'Abonos y deudas', val: money(deu.reduce((a, b) => a + Math.max(0, (Number(b.amount) || 0) - billAbonos(b)), 0)), html: deu.length ? deu.map(billRowD).join('') : empty('Sin deudas', 'Préstamos o compras que pagas con abonos.') },
      { id: 'ingresos', title: 'Ingresos fijos', val: money(recTot), cls: 'pos', html: (S.recs.length ? S.recs.map(recRow).join('') : empty('Sin ingresos fijos', 'Por ejemplo: Sueldo $12,000 los días 15 y 30.')) + '<button class="btn sm p" style="margin-top:10px" data-act="new-rec">+ Ingreso fijo</button>' }
    ];
    return `<div class="ph"><h2>Compromisos</h2><button class="btn p" data-act="new-bill">+ Compromiso</button></div>
  <p class="help">Pagos que se repiten cada mes (renta, luz, internet, Netflix, colegiaturas), gastos o deudas que vas pagando con abonos, y tus ingresos fijos. Si marcas un pago mensual como automático, se registra solo en su día con la cuenta o tarjeta que elijas.</p>
  ${layoutSecs('comp', secs)}`;
  }
  return `<div class="ph"><h2>Compromisos</h2>${ct === 'ingresos' ? '<button class="btn p" data-act="new-rec">+ Ingreso fijo</button>' : '<button class="btn p" data-act="new-bill">+ Compromiso</button>'}</div>
  <p class="help">Pagos que se repiten cada mes (renta, luz, internet, Netflix, colegiaturas) y gastos o deudas que vas pagando con abonos. Si marcas un pago mensual como automático, se registra solo en su día con la cuenta o tarjeta que elijas.</p>
  ${tabBar('comp', CT, ct)}
  ${ct === 'mensuales' ? `<div class="card"><h3>Pagos mensuales</h3>${rec.length ? rec.map(billRowM).join('') : '<div class="empty">Sin pagos mensuales.</div>'}</div>` : ''}
  ${ct === 'deudas' ? `<div class="card"><h3>Gastos con abonos y deudas</h3>${deu.length ? deu.map(billRowD).join('') : '<div class="empty">Sin gastos a abonos.</div>'}</div>` : ''}
  ${ct === 'ingresos' ? `<div class="card"><h3>Ingresos fijos</h3>
   <p class="help">Tu sueldo u otros ingresos que llegan en días fijos. Se registran solos en la cuenta que elijas y cuentan en el flujo del mes de Inicio.</p>
   ${S.recs.length ? S.recs.map(recRow).join('') : '<div class="empty"><b>Sin ingresos fijos</b>Por ejemplo: Sueldo $12,000 los días 15 y 30.</div>'}</div>` : ''}`;
};

function budgetBars() {
  const t0 = today(), mS = ymd(new Date(t0.getFullYear(), t0.getMonth(), 1)), mE = ymd(new Date(t0.getFullYear(), t0.getMonth() + 1, 0));
  const sp = Object.fromEntries(spentByCat(mS, mE));
  return S.budgets.map(b => { const c = catById(b.cat), s = sp[b.cat] || 0, p = b.amount ? s / b.amount * 100 : 0; return `<div class="row click" data-act="edit-budget" data-id="${esc(b.id)}" style="display:block"><div class="hrow"><b>${esc(c.name)}</b><span class="num"><b class="${p > 100 ? 'neg' : ''}">${money(s)}</b> <span class="mute">de ${money(b.amount)}</span></span></div><div class="bar" style="margin-top:6px"><i class="${p > 100 ? 'bad' : p > 80 ? 'warn' : 'ok'}" style="width:${Math.min(100, p).toFixed(1)}%"></i></div><div class="small mute">${p > 100 ? 'Te pasaste por ' + money(s - b.amount) : 'Te quedan ' + money(b.amount - s)}</div></div>`; }).join('');
}
V.presupuestos = () => `<div class="ph"><h2>Presupuestos</h2><button class="btn p" data-act="new-budget">+ Presupuesto</button></div>
  <p class="help">Pon un tope mensual por categoría y ve cuánto te queda en ${MESES[today().getMonth()]}. Cuando llegues al 80% te avisamos en la campana y en tu celular.</p>
  <div class="card">${S.budgets.length ? budgetBars() : '<div class="empty"><b>Sin presupuestos</b>Por ejemplo: Comida $4,000 al mes.</div>'}</div>`;

const goalSaved = g => (g.aportes || []).reduce((a, x) => a + (Number(x.amount) || 0), 0);
function goalRow(g) {
  const sv = goalSaved(g), pc = g.target ? Math.min(100, Math.max(0, sv / g.target * 100)) : 0, rest = Math.max(0, g.target - sv);
  let plan = '';
  if (rest > 0 && g.date) { const t0 = today(), d = parse(g.date), months = Math.max(1, (d.getFullYear() - t0.getFullYear()) * 12 + d.getMonth() - t0.getMonth()); plan = d < t0 ? 'La fecha ya pasó • faltan ' + money(rest) : 'Aparta ' + money(rest / months) + ' al mes para llegar el ' + fdate(g.date); }
  else if (rest > 0) plan = 'Faltan ' + money(rest);
  else plan = '¡Meta cumplida!';
  return `<div class="row" style="display:block"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><div class="mid"><div class="t">${esc(g.name)}</div><div class="d num">${money(sv)} de ${money(g.target)} • ${pc.toFixed(0)}%</div></div><div class="btns"><button class="btn sm p" data-act="goal-add" data-id="${esc(g.id)}">Aportar</button><button class="btn sm" data-act="goal-out" data-id="${esc(g.id)}">Retirar</button><button class="btn sm" data-act="goal-edit" data-id="${esc(g.id)}">Editar</button></div></div><div class="bar" style="margin:8px 0 4px"><i style="width:${pc.toFixed(1)}%;background:${esc(g.color || 'var(--ok)')}"></i></div><div class="small ${rest > 0 ? 'mute' : 'pos'}">${esc(plan)}</div></div>`;
}
V.metas = () => `<div class="ph"><h2>Metas de ahorro</h2><button class="btn p" data-act="new-goal">+ Meta</button></div>
  <p class="help">Junta dinero para algo en específico: un viaje, un fondo de emergencia, un enganche. Cada vez que apartes dinero toca “Aportar”; si sacas, “Retirar”. Si le pones fecha, te decimos cuánto apartar al mes.</p>
  <div class="card">${S.goals.length ? S.goals.map(goalRow).join('') : '<div class="empty"><b>Sin metas todavía</b>Por ejemplo: Fondo de emergencia $30,000 para diciembre.</div>'}</div>`;
const MAS = [['reportes', 'Reportes', 'Resumen por periodo, PDF y Excel'], ['compromisos', 'Compromisos', 'Pagos mensuales y gastos con abonos'], ['claves', 'Contraseñas', 'Accesos de Netflix, GitHub y más, cifrados'], ['presupuestos', 'Presupuestos', 'Topes mensuales por categoría'], ['metas', 'Metas de ahorro', 'Viajes, fondo de emergencia y más'], ['deben', 'Me deben', 'Préstamos y gastos divididos'], ['cuentas', 'Cuentas', 'Efectivo, débito y crédito'], ['guia', 'Guía de tarjetas', 'Corte, fecha límite, mínimo, CAT e intereses'], ['ajustes', 'Configuración', 'Diseño, temas, letra, avisos y respaldo']];
V.mas = () => lay() === 'mosaicos'
  ? `<div class="ph"><h2>Más</h2></div><div class="tiles mas">${MAS.map(([k, n, d]) => `<a class="tile" href="#${k}">${svg(k)}<span class="tn">${n}</span><span class="ts">${d}</span></a>`).join('')}</div>`
  : `<div class="ph"><h2>Más</h2></div><div class="card more-list">
  ${MAS.map(([k, n, d]) => `<a href="#${k}">${svg(k)}<span>${n}<small>${d}</small></span></a>`).join('')}</div>`;

/* ---------- calendario ---------- */
let calRef = today(), calSel = today(), calMode = 'mes';
function dayItems(d) {
  const k = ymd(d), out = [];
  for (const e of S.events) { const s = e.start, en = e.end || e.start; if (k >= s && k <= en) out.push({ kind: 'ev', id: e.id, title: e.title, color: e.color || 'var(--acc)', time: k === s ? e.time || '' : '', sub: (EV_TYPES[e.type] || '') + ' • ' + (EV_STATUS[e.status] || ''), done: e.status === 'concluida', multi: s !== en, first: k === s, last: k === en }); }
  if (S.settings.showCardDates) for (const c of S.accounts.filter(isCredit)) {
    for (const off of [-1, 0, 1, 2]) {
      const cor = dayIn(d.getFullYear(), d.getMonth() + off, Number(c.cutDay) || 1);
      if (ymd(cor) === k) out.push({ kind: 'card', title: 'Corte ' + c.name, color: '#6c757d', sub: 'Fecha de corte', time: '' });
      if (ymd(dueFor(c, cor)) === k) out.push({ kind: 'card', title: 'Pagar ' + c.name, color: '#c0182f', sub: 'Fecha límite de pago', time: '' });
    }
  }
  for (const b of S.bills) {
    if (b.kind === 'deuda') { if (b.due === k) out.push({ kind: 'bill', title: b.name, color: '#a8551b', sub: 'Fecha límite', time: '' }); }
    else if (ymd(dayIn(d.getFullYear(), d.getMonth(), Number(b.day) || 1)) === k) out.push({ kind: 'bill', title: b.name + ' ' + money(b.amount), color: '#a8551b', sub: 'Pago mensual', time: '' });
  }
  for (const l of loanOpen()) if (l.due === k) out.push({ kind: 'loan', title: l.who + ' te paga ' + money(loanRest(l)), color: '#0b6bcb', sub: 'Lo que te deben', time: '' });
  return out.sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
}
V.calendario = () => {
  const st = S.settings.calStyle === 'apple' ? 'a' : 'g', ws = Number(S.settings.weekStart) || 0;
  const y = calRef.getFullYear(), m = calRef.getMonth();
  const first = new Date(y, m, 1), off = (first.getDay() - ws + 7) % 7, start = addDays(first, -off);
  const wd = st === 'a' ? ['D', 'L', 'M', 'M', 'J', 'V', 'S'] : ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const heads = Array.from({ length: 7 }, (_, i) => `<div class="wd">${wd[(i + ws) % 7]}</div>`).join('');
  const weeks = Math.ceil((off + dim(y, m)) / 7);
  let cells = '';
  for (let i = 0; i < weeks * 7; i++) {
    const d = addDays(start, i), its = dayItems(d), out = d.getMonth() !== m;
    const cls = ['cell', out ? 'out' : '', +d === +today() ? 'today' : '', +d === +calSel ? 'sel' : ''].join(' ');
    if (st === 'g') {
      const shown = its.slice(0, 3);
      cells += `<button class="${cls}" data-day="${ymd(d)}" aria-label="${d.getDate()} de ${MESES[d.getMonth()]}"><span class="dn">${d.getDate()}</span>${shown.map(e => `<span class="ev" style="background:${esc(e.color)};${e.done ? 'opacity:.55;text-decoration:line-through' : ''}">${e.time ? esc(e.time) + ' ' : ''}${esc(e.title)}</span>`).join('')}${its.length > 3 ? `<span class="more">${its.length - 3} más</span>` : ''}</button>`;
    } else {
      cells += `<button class="${cls}" data-day="${ymd(d)}" aria-label="${d.getDate()} de ${MESES[d.getMonth()]}"><span class="dn">${d.getDate()}</span><span class="dots">${its.slice(0, 3).map(e => `<i style="background:${esc(e.color)}"></i>`).join('')}</span></button>`;
    }
  }
  const sel = dayItems(calSel);
  const selTitle = (st === 'a' ? ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][calSel.getDay()] + ', ' : '') + calSel.getDate() + ' de ' + MESES[calSel.getMonth()];
  const agendaList = its => its.length ? its.map(e => `<div class="it" ${e.kind === 'ev' ? `data-ev="${esc(e.id)}"` : ''}><div class="tm">${esc(e.time || (st === 'a' ? 'todo el día' : ''))}</div><span class="cl" style="background:${esc(e.color)}"></span><div style="flex:1"><div style="font-weight:700;${e.done ? 'text-decoration:line-through;opacity:.6' : ''}">${esc(e.title)}</div><div class="small mute">${esc(e.sub)}</div></div></div>`).join('') : '<div class="empty">Nada programado.</div>';
  let body;
  if (calMode === 'agenda') {
    let html = '';
    for (let i = 0; i < 45; i++) { const d = addDays(today(), i), its = dayItems(d); if (its.length) html += `<h3 style="margin:14px 0 2px;font-size:15px;text-transform:capitalize">${whenTxt(d) === 'Hoy' || whenTxt(d) === 'Mañana' ? whenTxt(d) + ' • ' : ''}${fdate(d)}</h3><div class="agenda">${agendaList(its)}</div>`; }
    body = `<div class="card">${html || '<div class="empty">No hay nada en los próximos 45 días.</div>'}</div>`;
  } else body = `<div class="cal" role="grid">${heads}${cells}</div><div class="card sect"><h3>${esc(selTitle.charAt(0).toUpperCase() + selTitle.slice(1))} <button class="btn sm" data-act="new-ev" data-day="${ymd(calSel)}">+ Agregar</button></h3><div class="agenda">${agendaList(sel)}</div></div>`;
  const pend = S.events.filter(e => e.status !== 'concluida').sort((a, b) => (a.end || a.start).localeCompare(b.end || b.start));
  return `<div class="${st}">
  <div class="calh"><div class="ttl">${MESES[m]} ${y}</div>
   <button class="btn sm" data-act="cal-today">Hoy</button><button class="ib" data-act="cal-prev" aria-label="Mes anterior">‹</button><button class="ib" data-act="cal-next" aria-label="Mes siguiente">›</button>
   <div class="seg" role="tablist"><button class="${calMode === 'mes' ? 'on' : ''}" data-act="cal-mode" data-v="mes">Mes</button><button class="${calMode === 'agenda' ? 'on' : ''}" data-act="cal-mode" data-v="agenda">Agenda</button></div></div>
  <p class="help">Toca un día para ver lo que tiene y agregar tareas, actividades o seguimientos con fecha de inicio y de conclusión. También aparecen solos los cortes y fechas límite de tus tarjetas y tus pagos mensuales. El estilo (Google o Apple) se cambia en Configuración.</p>
  ${body}
  <div class="card sect"><h3>Seguimiento de tareas y actividades <span class="chip">${pend.length} abiertas</span></h3>${pend.length ? pend.map(e => `<div class="row click" data-ev="${esc(e.id)}"><span style="width:12px;height:12px;border-radius:50%;background:${esc(e.color || 'var(--acc)')};flex:none"></span><div class="mid"><div class="t">${esc(e.title)}</div><div class="d">${esc(EV_TYPES[e.type] || '')} • inicio ${fdateS(e.start)}${e.end ? ' • conclusión ' + fdateS(e.end) : ''}${(e.log || []).length ? ' • ' + e.log.length + ' seguimientos' : ''}</div></div><span class="chip ${e.status === 'curso' ? 'acc' : e.end && parse(e.end) < today() ? 'bad' : ''}">${esc(EV_STATUS[e.status] || 'Pendiente')}</span></div>`).join('') : '<div class="empty">No hay tareas abiertas.</div>'}</div>
  <button class="fab" data-act="new-ev" data-day="${ymd(calSel)}" aria-label="Crear evento">+</button></div>`;
};

/* ---------- reportes ---------- */
let rep = { p: 'mes', from: '', to: '' };
function repRange() {
  const t0 = today(), y = t0.getFullYear(), m = t0.getMonth();
  if (rep.p === 'mes') return [ymd(new Date(y, m, 1)), ymd(new Date(y, m + 1, 0)), MESES[m] + ' ' + y];
  if (rep.p === 'ant') return [ymd(new Date(y, m - 1, 1)), ymd(new Date(y, m, 0)), MESES[(m + 11) % 12] + ' ' + (m ? y : y - 1)];
  if (rep.p === 'anio') return [y + '-01-01', y + '-12-31', 'Año ' + y];
  return [rep.from || ymd(new Date(y, m, 1)), rep.to || ymd(t0), 'Del ' + fdate(rep.from || ymd(new Date(y, m, 1))) + ' al ' + fdate(rep.to || ymd(t0))];
}
function repData() {
  const [from, to, label] = repRange();
  const txs = S.txs.filter(t => t.date >= from && t.date <= to).sort((a, b) => a.date.localeCompare(b.date));
  const inc = txs.filter(t => t.type === 'ingreso').reduce((s, t) => s + +t.amount, 0);
  const out = txs.filter(t => t.type === 'gasto' || t.type === 'abono').reduce((s, t) => s + +t.amount, 0);
  const pay = txs.filter(t => t.type === 'pago').reduce((s, t) => s + +t.amount, 0);
  const byAcc = {}; for (const t of txs) if ((t.type === 'gasto' || t.type === 'abono') && t.from) byAcc[t.from] = (byAcc[t.from] || 0) + +t.amount;
  return { from, to, label, txs, inc, out, pay, byCat: spentByCat(from, to), byAcc: Object.entries(byAcc).sort((a, b) => b[1] - a[1]) };
}
const typeName = t => ({ gasto: 'Gasto', ingreso: 'Ingreso', pago: 'Pago de tarjeta', transfer: 'Transferencia', abono: 'Abono', retiro: 'Retiro de efectivo', prestamo: 'Préstamo a otros', cobro: 'Te pagaron' }[t] || t);
V.reportes = () => {
  const r = repData(), t0 = today(), st = rep.p === 'mes' ? monthStory(t0.getFullYear(), t0.getMonth()) : rep.p === 'ant' ? monthStory(+r.from.slice(0, 4), +r.from.slice(5, 7) - 1) : null;
  return `<div class="ph"><h2>Reportes</h2><div class="btns"><button class="btn p" data-act="pdf" aria-label="Descargar PDF">PDF</button><button class="btn p" data-act="xlsx" aria-label="Descargar Excel">Excel</button></div></div>
  <p class="help">Elige un periodo para ver cuánto entró, cuánto gastaste y en qué. Los pagos a tarjetas se muestran aparte para no contar dos veces la misma compra. Descarga el reporte en PDF o Excel.</p>
  <div class="filters"><div class="seg fill" style="flex:1 1 360px">${[['mes', 'Este mes'], ['ant', 'Mes anterior'], ['anio', 'Este año'], ['rango', 'Rango']].map(([v, n]) => `<button class="${rep.p === v ? 'on' : ''}" data-act="rep-p" data-v="${v}">${n}</button>`).join('')}</div>
  ${rep.p === 'rango' ? `<input type="date" id="rfrom" value="${esc(r.from)}" aria-label="Desde" style="flex:0 1 180px"><input type="date" id="rto" value="${esc(r.to)}" aria-label="Hasta" style="flex:0 1 180px">` : ''}</div>
  <h3 style="text-transform:capitalize;font-size:20px;margin:6px 0 ${st ? 6 : 12}px">${esc(r.label)}</h3>${st ? storyBox(st) : ''}
  ${repSecs(r)}`;
};
function repSecs(r) {
  const L = lay(), txs = sortTx(r.txs), inc = txs.filter(t => t.type === 'ingreso'), out = txs.filter(t => t.type === 'gasto' || t.type === 'abono');
  const top = r.byCat[0] ? catById(r.byCat[0][0]) : null, ta = r.byAcc[0];
  const strip = r.byCat.length && r.out ? `<span class="strip">${r.byCat.slice(0, 5).map(([id, v]) => `<i style="width:${(v / r.out * 100).toFixed(1)}%;background:${esc(catById(id).color)}"></i>`).join('')}</span>` : '';
  const rows = l => l.length ? l.map(txRow).join('') : '<div class="empty">Sin movimientos en este periodo.</div>';
  const secs = [
    L === 'mosaicos' ? { id: 'entro', title: 'Entró', val: money(r.inc), cls: 'pos', sub: inc.length + (inc.length === 1 ? ' ingreso' : ' ingresos'), html: rows(inc) } : null,
    L === 'mosaicos' ? { id: 'gasto', title: 'Gastaste', val: money(r.out), cls: 'neg', sub: out.length + (out.length === 1 ? ' gasto' : ' gastos'), html: rows(out) } : null,
    { id: 'cat', tab: 'Categorías', title: 'En qué gastaste', val: top ? money(r.byCat[0][1]) : money(0), sub: top ? Math.round(r.byCat[0][1] / (r.out || 1) * 100) + '% en ' + top.name + ' • ' + r.byCat.length + ' categorías' : 'Sin gastos', wide: true, extra: strip, html: catBars(r.byCat, r.out) },
    L === 'mosaicos' ? { id: 'bal', title: 'Balance', val: money(r.inc - r.out, true), cls: r.inc - r.out < 0 ? 'neg' : 'pos', sub: 'Pagos a tarjetas ' + money(r.pay), html: `<div class="frow"><span>Entró</span><b class="num pos">${money(r.inc)}</b></div><div class="frow"><span>Gastaste</span><b class="num neg">${money(r.out)}</b></div><div class="frow"><span>Pagos a tarjetas (aparte)</span><b class="num">${money(r.pay)}</b></div><div class="frow tot"><span>Balance</span><b class="num">${money(r.inc - r.out, true)}</b></div>` } : null,
    { id: 'cta', tab: 'Cuentas', title: 'Con qué pagaste', val: ta ? esc(acc(ta[0])?.name || '—') : '—', sub: ta ? money(ta[1]) + ' • ' + r.byAcc.length + (r.byAcc.length === 1 ? ' cuenta' : ' cuentas') : 'Sin gastos', html: r.byAcc.length ? r.byAcc.map(([id, v]) => `<div class="row"><div class="mid"><div class="t">${esc(acc(id)?.name || '—')}</div></div><b class="num">${money(v)}</b></div>`).join('') : '<div class="empty">Sin gastos.</div>' },
    { id: 'det', tab: 'Detalle', title: 'Cada movimiento', val: String(r.txs.length), sub: 'Toca para ver la lista', html: rows(txs) }
  ];
  return (L === 'mosaicos' ? '' : `<div class="kv"><div><span>Ingresos</span><b class="pos">${money(r.inc)}</b></div><div><span>Gastos</span><b class="neg">${money(r.out)}</b></div><div><span>Balance</span><b>${money(r.inc - r.out, true)}</b></div><div><span>Pagos a tarjetas</span><b>${money(r.pay)}</b></div></div>`) + layoutSecs('reportes', secs);
}

/* ---------- guía ---------- */
V.guia = () => `<div class="ph"><h2>Cómo funcionan las tarjetas de crédito</h2></div>
<div class="grid info">
<div class="card"><h3>Fechas</h3><ul><li><b>Fecha de corte:</b> el día del mes en que el banco cierra tu periodo y genera el estado de cuenta. Lo que compres después entra al siguiente periodo.</li><li><b>Fecha límite de pago:</b> en México normalmente son <b>20 días naturales</b> después del corte. Si cae en día inhábil, se recorre al siguiente día hábil. Tú capturas ese día en cada tarjeta y la app te avisa antes.</li><li>El estado de cuenta muestra el pago mínimo y el pago para no generar intereses desde el día siguiente al corte.</li></ul></div>
<div class="card"><h3>Cuánto pagar</h3><ul><li><b>Pago para no generar intereses:</b> el saldo al corte menos los saldos a meses sin intereses (de esos solo entra la mensualidad del mes). Si pagas esto, no pagas intereses.</li><li><b>Pago mínimo (regla de Banxico):</b> el mayor entre 1.5% del saldo al corte y 1.25% de la línea de crédito, más intereses e IVA. Si es mayor que tu saldo, pagas el saldo. La app lo estima con esos porcentajes, que puedes ajustar.</li><li>Pagar solo el mínimo hace que lo demás genere <b>intereses ordinarios</b> más <b>16% de IVA</b>.</li></ul></div>
<div class="card"><h3>Costos</h3><ul><li><b>Tasa de interés anual:</b> se cobra sobre el saldo que dejas sin pagar, por día.</li><li><b>CAT (Costo Anual Total):</b> incluye intereses y comisiones; sirve para comparar tarjetas. Se informa sin IVA.</li><li><b>Comisión por pago tardío:</b> si no cubres el mínimo a tiempo. Suele estar entre $300 y $650 más IVA, según el banco, y afecta tu historial en Buró de Crédito.</li><li><b>Intereses moratorios y cobranza:</b> pueden aplicar sobre lo vencido; revisa tu contrato y la carátula de tu tarjeta.</li><li><b>Anualidad:</b> cobro anual por tener la tarjeta; algunas la quitan si usas la tarjeta cierto monto.</li></ul></div>
<div class="card"><h3>Tipos de tarjeta</h3><ul><li><b>Clásica:</b> de entrada, líneas bajas, tasas más altas.</li><li><b>Oro y Platino:</b> líneas más altas, piden más ingreso; más beneficios y anualidad.</li><li><b>Black / Infinite:</b> premium, beneficios de viaje, anualidades altas.</li><li><b>Garantizada:</b> respaldada por un depósito; sirve para construir historial.</li><li><b>Departamental:</b> de tiendas; suelen tener tasas muy altas.</li><li><b>Digital:</b> se maneja desde una app (por ejemplo bancos digitales).</li></ul></div>
</div>
<p class="small mute sect">Fuentes: <a href="https://www.bbva.com/es/salud-financiera/que-es-el-pago-minimo-y-el-pago-para-no-generar-intereses-en-una-tarjeta-de-credito/">BBVA, pago mínimo y pago para no generar intereses</a> • <a href="https://www.bbva.mx/educacion-financiera/creditos/tarjeta-de-credito/tdc-que-es-pago-tardio-de-tarjeta-de-credito.html">BBVA México, pago tardío</a> • <a href="https://www.banxico.org.mx/tarjetascat/TarjetasEntrada.jsp">Banxico, comparativo de costos y CAT</a> • <a href="https://www.condusef.gob.mx/?idc=1667&p=contenido">Condusef, qué debes saber de una tarjeta de crédito</a>. Las cifras son estimaciones; tu estado de cuenta manda.</p>`;

/* ---------- configuración ---------- */
const calThumb = s => s === 'google'
  ? `<svg viewBox="0 0 140 84"><rect width="140" height="84" fill="#fff"/><g stroke="#dadce0">${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<line x1="${i * 20}" y1="10" x2="${i * 20}" y2="84"/>`).join('')}${[10, 35, 60].map(y => `<line x1="0" y1="${y}" x2="140" y2="${y}"/>`).join('')}</g><circle cx="50" cy="17" r="5" fill="#1a73e8"/><rect x="2" y="24" width="36" height="6" rx="2" fill="#0b8043"/><rect x="62" y="24" width="56" height="6" rx="2" fill="#1a73e8"/><rect x="22" y="49" width="16" height="6" rx="2" fill="#d50000"/><rect x="82" y="66" width="36" height="6" rx="2" fill="#f4511e"/></svg>`
  : `<svg viewBox="0 0 140 84"><rect width="140" height="84" fill="#fff"/><text x="6" y="14" font-size="11" font-weight="700" fill="#ff3b30" font-family="system-ui">Diciembre</text>${[0, 1, 2, 3, 4, 5, 6].map(i => `<circle cx="${12 + i * 19}" cy="32" r="${i === 3 ? 7 : 0}" fill="#ff3b30"/><text x="${12 + i * 19}" y="35" font-size="8" text-anchor="middle" fill="${i === 3 ? '#fff' : '#111'}" font-family="system-ui">${i + 14}</text>`).join('')}<line x1="0" y1="44" x2="140" y2="44" stroke="#e5e5ea"/>${[0, 2, 5].map(i => `<circle cx="${12 + i * 19}" cy="40.5" r="1.4" fill="#8e8e93"/>`).join('')}<rect x="6" y="52" width="3" height="10" rx="1" fill="#34c759"/><rect x="13" y="54" width="70" height="5" rx="2" fill="#e5e5ea"/><rect x="6" y="68" width="3" height="10" rx="1" fill="#007aff"/><rect x="13" y="70" width="54" height="5" rx="2" fill="#e5e5ea"/></svg>`;
V.ajustes = () => {
  const st = S.settings;
  const swatch = THEMES.map(t => `<button class="${st.theme === t.id ? 'on' : ''}" data-act="theme" data-v="${t.id}" title="${t.name}" aria-label="Tema ${t.name}" style="background:linear-gradient(135deg,${t.acc} 50%,${t.pri} 50%)"></button>`).join('');
  const AT = [['seguridad', 'Seguridad'], ['apariencia', 'Apariencia'], ['calendario', 'Calendario'], ['avisos', 'Avisos'], ['catalogos', 'Catálogos'], ['datos', 'Respaldos'], ['app', 'App y versión']], at = tabOf('ajustes', AT);
  const P = {
    seguridad: () => secCard(),
    apariencia: () => `<div class="card sect"><h3>Apariencia</h3>
   <div class="setrow"><div><b>Diseño de pantallas</b><span class="small mute">Cómo se agrupa la información para no subir y bajar tanto.</span></div><div class="opt lay" style="flex-basis:100%">${LAYOUTS.map(([v, n, d]) => `<button class="${lay() === v ? 'on' : ''}" data-act="set" data-k="layout" data-v="${v}" aria-pressed="${lay() === v}">${layThumb(v)}<b>${n}</b><span class="small mute">${d}</span></button>`).join('')}</div></div>
   <div class="setrow"><div><b>Tema de color</b><span class="small mute">Elige una combinación o tu propio color.</span></div><div class="sw" style="flex-basis:100%">${swatch}<label class="btn sm" style="position:relative;${st.theme === 'custom' ? 'border-color:var(--acc)' : ''}">Mi color <input type="color" id="customAcc" value="${esc(st.customAcc || '#d6127e')}" style="width:28px;height:28px;border:0;padding:0;background:none"></label></div></div>
   <div class="setrow"><div><b>Modo</b></div><div class="seg">${[['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro']].map(([v, n]) => `<button class="${st.mode === v ? 'on' : ''}" data-act="set" data-k="mode" data-v="${v}">${n}</button>`).join('')}</div></div>
   <div class="setrow"><div><b>Tipografía</b></div><div class="opt" style="flex-basis:100%">${FONTS.map(f => `<button class="${st.font === f.id ? 'on' : ''}" data-act="set" data-k="font" data-v="${f.id}" style="font-family:${f.g ? `'${f.id}',` : ''}system-ui;font-size:17px">${f.name}<br><span class="small mute">$1,234.50</span></button>`).join('')}</div></div>
   <div class="setrow"><div><b>Tamaño de letra</b></div><div class="seg">${[[15, 'Chica'], [17, 'Normal'], [19, 'Grande']].map(([v, n]) => `<button class="${+st.size === v ? 'on' : ''}" data-act="set" data-k="size" data-v="${v}">${n}</button>`).join('')}</div></div>
   <div class="setrow"><div><b>Guía “Cómo usar la app” en Inicio</b></div><div class="seg">${[[false, 'Mostrar'], [true, 'Ocultar']].map(([v, n]) => `<button class="${!!st.hideGuide === v ? 'on' : ''}" data-act="set" data-k="hideGuide" data-v="${v}">${n}</button>`).join('')}</div></div>
   <div class="setrow"><div><b>Nombre de la app</b></div><input id="appname" value="${esc(st.name)}" maxlength="24" style="min-height:44px;border-radius:10px;border:1px solid var(--line);background:var(--panel);padding:0 12px;font-size:16px;width:200px"></div>
  </div>`,
    calendario: () => `<div class="card sect"><h3>Calendario</h3>
   <div class="calprev">${[['google', 'Estilo Google', 'Eventos como barras de color en cada día'], ['apple', 'Estilo Apple', 'Vista limpia con puntos y lista del día']].map(([v, n, d]) => `<button class="${st.calStyle === v ? 'on' : ''}" data-act="set" data-k="calStyle" data-v="${v}">${calThumb(v)}<b>${n}</b><br><span class="small mute">${d}</span></button>`).join('')}</div>
   <div class="setrow"><div><b>La semana empieza en</b></div><div class="seg">${[[0, 'Domingo'], [1, 'Lunes']].map(([v, n]) => `<button class="${+st.weekStart === v ? 'on' : ''}" data-act="set" data-k="weekStart" data-v="${v}">${n}</button>`).join('')}</div></div>
   <div class="setrow"><div><b>Mostrar cortes y fechas de pago</b><span class="small mute">De tus tarjetas y compromisos</span></div><div class="seg">${[[true, 'Sí'], [false, 'No']].map(([v, n]) => `<button class="${st.showCardDates === v ? 'on' : ''}" data-act="set" data-k="showCardDates" data-v="${v}">${n}</button>`).join('')}</div></div>
  </div>`,
    avisos: () => `<div class="card sect"><h3>Avisos de pago</h3>
   <div class="setrow"><div><b>Avisarme con anticipación</b><span class="small mute">Los avisos aparecen en Inicio y en el calendario de tu celular si los exportas.</span></div><div class="seg">${[1, 3, 5, 7, 10, 15].map(v => `<button class="${(st.alertDays || []).includes(v) ? 'on' : ''}" data-act="alertday" data-v="${v}">${v} d</button>`).join('')}</div></div>
   <div class="setrow"><div><b>Recordatorios en el calendario del celular</b><span class="small mute">Descarga un archivo .ics con todas tus fechas de pago y alarmas; ábrelo en Google Calendar o en Calendario de iPhone y te llegarán notificaciones.</span></div><button class="btn" data-act="ics">Exportar recordatorios</button></div>
   <div class="setrow"><div><b>Campana de avisos</b><span class="small mute">Muestra arriba una campana con el número de pagos y tareas próximas.</span></div><div class="seg">${[[true, 'Activa'], [false, 'Oculta']].map(([v, n]) => `<button class="${(st.bell !== false) === v ? 'on' : ''}" data-act="set" data-k="bell" data-v="${v}">${n}</button>`).join('')}</div></div>
   <div class="setrow"><div><b>Notificaciones en el celular</b><span class="small mute">${inFrame ? 'Disponibles en la versión instalada en tu celular (erick-cruz-campos.github.io/mis-gastos).' : '' + notifTxt() + ' En iPhone necesitas tenerla instalada en tu pantalla de inicio (iOS 16.4 o más nuevo). Con la seguridad activada no muestra montos.'}</span></div>${inFrame || !('Notification' in window) ? '' : `<div class="btns"><button class="btn ${notifOn() ? '' : 'p'}" data-act="notif">${notifOn() ? 'Desactivar' : 'Activar'}</button>${notifOn() ? '<button class="btn" data-act="notif-test">Probar</button>' : ''}</div>`}</div>
  </div>`,
    catalogos: () => `<div class="card sect"><h3>Catálogos</h3>
   <p class="help">Listas que usa la app en los formularios. Puedes agregar, cambiar el nombre o quitar cualquier elemento.</p>
   <div class="setrow"><div><b>Moneda</b></div><div class="seg">${Object.keys(CURRENCIES).map(v => `<button class="${st.currency === v ? 'on' : ''}" data-act="set" data-k="currency" data-v="${v}">${v}</button>`).join('')}</div></div>
   <div class="setrow"><div><b>Bancos y sus tarjetas</b><span class="small mute">${banks().length} bancos y ${banks().reduce((x, b) => x + b.cards.length, 0)} tarjetas. Se sugieren al dar de alta una tarjeta.</span></div><button class="btn" data-act="banks">Editar</button></div>
   <div class="setrow"><div><b>Tipos de tarjeta</b><span class="small mute">${cardTypes().map(esc).join(', ')}</span></div><button class="btn" data-act="catlist" data-k="cardTypes">Editar</button></div>
   <div class="setrow"><div><b>Redes de tarjeta</b><span class="small mute">${networks().map(esc).join(', ')}</span></div><button class="btn" data-act="catlist" data-k="networks">Editar</button></div>
   <div class="setrow"><div><b>Categorías de gasto</b><span class="small mute">${cats().length} categorías: ${cats().slice(0, 5).map(c => esc(c.name)).join(', ')}${cats().length > 5 ? '…' : ''}</span></div><button class="btn" data-act="cats" data-k="cats">Editar</button></div>
   <div class="setrow"><div><b>Categorías de ingreso</b><span class="small mute">${incats().map(c => esc(c.name)).join(', ')}</span></div><button class="btn" data-act="cats" data-k="incats">Editar</button></div>
  </div>`,
    app: () => `<div class="card sect"><h3>Usarla en tu celular</h3><div class="info small">${inFrame ? `<p>Abre esta app desde la app de Claude o desde el navegador de tu celular; tus datos se guardan en tu cuenta y son los mismos en la computadora y el celular.</p><p><b>Acceso directo:</b> en el navegador del celular, abre el menú (⋮ en Android, Compartir en iPhone) y elige “Agregar a pantalla de inicio”.</p></div></div>` : `
   <p><b>Android (Chrome):</b> abre la app, toca el menú ⋮ y elige “Instalar aplicación” o “Agregar a pantalla principal”.</p>
   <p><b>iPhone (Safari):</b> abre la app, toca Compartir y elige “Agregar a inicio”.</p>
   <p class="mute">Esta versión funciona sin internet y guarda tus datos en este dispositivo. Haz respaldos seguido.</p></div></div>`}
  <div class="card sect"><h3>Versión y actualizaciones</h3>
   ${!inFrame ? (() => { try { const x = JSON.parse(localStorage.getItem(LSA) || 'null'); return x ? '<div class="setrow"><div><b>Activación</b><span class="small mute">Activada' + (x.n ? ' para ' + esc(x.n) : '') + (x.exp ? ' hasta el ' + fdate(ymd(new Date(x.exp))) : '') + '.</span></div></div>' : ''; } catch (e) { return ''; } })() : ''}<div class="setrow"><div><b>Versión ${APP_VERSION}</b><span class="small mute">${inFrame ? 'Dentro de Claude la app se actualiza sola y tus datos se quedan en tu cuenta.' : 'Cuando haya una versión nueva te aparece un aviso con el botón Actualizar. Antes de instalarla se guarda un respaldo de tus datos en el teléfono.'}</span></div>${inFrame ? '' : '<button class="btn" data-act="check-upd">Buscar actualización</button>'}</div>
   ${!inFrame && localStorage.getItem('cg-respaldo-previo') ? '<div class="setrow"><div><b>Respaldo previo a la última actualización</b><span class="small mute">Si algo no se ve bien después de actualizar, puedes regresar tus datos a como estaban.</span></div><button class="btn" data-act="prev-restore">Recuperar</button></div>' : ''}
   <details class="small mute"><summary style="cursor:pointer;font-weight:700;color:var(--ink);min-height:32px">Novedades de esta versión</summary><ul style="margin:6px 0 0;padding-left:20px">${NOVEDADES.map(n => '<li>' + esc(n) + '</li>').join('')}</ul></details></div>`,
    datos: () => `${nube.card()}<div class="card sect"><h3>Tus datos</h3>
   <p class="small mute" style="margin-top:0">${db ? 'Se guardan en tu cuenta de Claude, solo tú los ves' : 'Se guardan en este dispositivo'}${VA.sec ? ', cifrados con tu contraseña. Los respaldos también se descargan cifrados.' : '.'}</p>
   ${inFrame ? '' : `<div class="setrow"><div><b>Respaldo fuera del teléfono</b><span class="small mute">Toca “Respaldar y compartir” y elige Google Drive, Gmail o WhatsApp para guardar una copia${VA.sec ? ' (va cifrada con tu contraseña)' : ''}. Último: ${st.lastBackup ? fdate(ymd(new Date(st.lastBackup))) : 'nunca'}.</span></div><button class="btn p" data-act="backup-share">Respaldar y compartir</button></div>
   <div class="setrow"><div><b>Recordarme respaldar</b><span class="small mute">Te avisa en la campana y en Inicio.</span></div><div class="seg">${[[7, 'Cada semana'], [30, 'Cada mes'], [0, 'No']].map(([v, n]) => `<button class="${Number(st.backupEvery ?? 7) === v ? 'on' : ''}" data-act="set" data-k="backupEvery" data-v="${v}">${n}</button>`).join('')}</div></div>
   <div class="setrow"><div><b>Copias automáticas en este teléfono</b><span class="small mute">Cada día que abres la app se guarda una copia; se conservan las de los últimos 7 días.</span></div><div class="btns"><select id="snapsel" aria-label="Copia" style="min-height:44px;border-radius:10px;border:1px solid var(--line);background:var(--panel);color:var(--ink);padding:0 10px;font-size:15px"><option value="">Cargando…</option></select><button class="btn" data-act="snap-restore">Recuperar</button></div></div>`}
   <div class="btns"><button class="btn" data-act="backup">Descargar respaldo</button><label class="btn">Restaurar respaldo<input type="file" id="restore" accept=".json,application/json" hidden></label><button class="btn" data-act="demo">Cargar datos de ejemplo</button></div></div>
  <div class="card sect"><h3>Empezar de cero</h3><div class="setrow"><div><b>Reiniciar datos</b><span class="small mute">Borra todo lo que has capturado. ${VA.sec ? 'Tu usuario, contraseña y configuración se quedan. Te pide tu contraseña' : 'Tu configuración se queda. Te pide confirmar'} antes de borrar.</span></div><button class="btn d" data-act="reset">Reiniciar datos</button></div></div>`
  };
  return `<div class="ph"><h2>Configuración</h2></div>
  <p class="help">Personaliza colores, letra y estilo del calendario, decide con cuántos días de anticipación quieres avisos, edita los catálogos de bancos y categorías, y haz respaldos de tus datos. Elige una sección con las pestañas.</p>
  ${tabBar('ajustes', AT, at)}
  ${P[at]()}`;
};

/* ---------- modales ---------- */
function modal(title, body, foot, onMount) {
  $('#modal').innerHTML = `<div class="ov" data-close="1"><div class="dlg" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="hd"><h3>${esc(title)}</h3><button class="x" data-close="1" aria-label="Cerrar">×</button></div>${body}<div class="ft">${foot}</div></div></div>`;
  const ov = $('#modal .ov');
  ov.addEventListener('click', e => { if (e.target.dataset.close) closeModal(); });
  const f = $('#modal input:not([type=hidden]),#modal select'); if (f && matchMedia('(min-width:700px)').matches) f.focus();
  onMount && onMount($('#modal .dlg'));
}
const closeModal = () => { $('#modal').innerHTML = ''; };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#modal').innerHTML) closeModal(); });
function ask(title, text, okText, fn) { modal(title, `<p>${esc(text)}</p>`, `<button class="btn" data-close="1">Cancelar</button><button class="btn p d" id="okb" style="background:var(--bad);border-color:var(--bad);color:#fff">${esc(okText)}</button>`, dlg => $('#okb', dlg).onclick = () => { closeModal(); fn(); }); }
let toastT;
function toast(msg, undo) {
  $('#toast').innerHTML = `<div class="toast" role="status"><span>${esc(msg)}</span>${undo ? '<button id="undo">Deshacer</button>' : ''}</div>`;
  if (undo) $('#undo').onclick = () => { undo(); $('#toast').innerHTML = ''; };
  clearTimeout(toastT); toastT = setTimeout(() => { $('#toast').innerHTML = ''; }, 5000);
}
const opts = (list, sel, empty) => (empty ? `<option value="">${empty}</option>` : '') + list.map(([v, n]) => `<option value="${esc(v)}" ${String(v) === String(sel ?? '') ? 'selected' : ''}>${esc(n)}</option>`).join('');
const formData = dlg => Object.fromEntries($$('[name]', dlg).map(i => [i.name, i.type === 'checkbox' ? i.checked : i.value.trim()]));
function need(dlg, names) { for (const n of names) { const i = $(`[name=${n}]`, dlg); if (!i.value.trim() || (i.type === 'number' && !(Number(i.value) > 0) && n === 'amount')) { i.focus(); i.style.borderColor = 'var(--bad)'; toast('Completa el campo marcado'); return false; } } return true; }

const METHODS = { efectivo: 'Efectivo', transferencia: 'Transferencia', debito: 'Tarjeta de débito', credito: 'Tarjeta de crédito' };
const MSHORT = { efectivo: 'Efectivo', transferencia: 'Transf.', debito: 'TDD', credito: 'TDC' };
const methodOf = t => t.method || (a => !a ? '' : a.type === 'efectivo' ? 'efectivo' : a.type === 'credito' ? 'credito' : 'debito')(acc(t.type === 'ingreso' ? t.to : t.from));
const TX_HELP = {
  gasto: 'Algo que compraste o pagaste. Elige cómo lo pagaste: si fue con tarjeta de crédito se suma a la deuda de esa tarjeta; si fue en efectivo, transferencia o débito se descuenta del saldo de esa cuenta.',
  ingreso: 'Dinero que recibiste: sueldo, ventas, reembolsos. Se suma al saldo de la cuenta o efectivo donde entró.',
  pago: 'Lo que le pagas a tu tarjeta de crédito. Baja su deuda y se descuenta de la cuenta con la que pagaste. No cuenta como gasto, porque tus compras ya se registraron al hacerlas.',
  abono: 'Un pago completo o parcial a un compromiso: renta, un servicio, un préstamo o algo que pagas a plazos. Cuenta como gasto y descuenta lo que falta por pagar.',
  retiro: 'Sacar efectivo de tu cuenta o tarjeta de débito (cajero, ventanilla o tienda). Baja el saldo de la cuenta y sube tu efectivo; no cuenta como gasto. Si el cajero te cobró comisión, escríbela y se registra como gasto.',
  transfer: 'Mover dinero entre tus propias cuentas, por ejemplo retirar del cajero (de débito a efectivo). No es gasto ni ingreso.'
};
function txForm(t = {}, preset = {}) {
  t = { type: 'gasto', date: ymd(today()), ...preset, ...t };
  if (t.kind === 'retiro' && t.type === 'transfer') t = { ...t, type: 'retiro' };
  const feeTx = t.id ? S.txs.find(x => x.feeOf === t.id) : null;
  const bankAccs = S.accounts.filter(a => a.type === 'debito' || a.type === 'cuenta').map(a => [a.id, a.name + (a.last4 ? ' •••• ' + a.last4 : '')]);
  const cashAccs = S.accounts.filter(a => a.type === 'efectivo').map(a => [a.id, a.name]);
  if (!S.accounts.length) { modal('Primero agrega dónde está tu dinero', '<p>Para registrar gastos necesitas dar de alta al menos una forma de pago: tu efectivo, una cuenta o tarjeta de débito, o una tarjeta de crédito. Así la app sabe de dónde sale cada gasto y lleva el saldo de cada una.</p>', '<button class="btn" data-act="new-card">Tarjeta de crédito</button><button class="btn p" data-act="new-acc">Efectivo o débito</button>'); return; }
  const byType = ty => S.accounts.filter(a => ty === 'credito' ? isCredit(a) : ty === 'efectivo' ? a.type === 'efectivo' : (a.type === 'debito' || a.type === 'cuenta'));
  const liquid = S.accounts.filter(a => !isCredit(a)).map(a => [a.id, a.name]);
  const credits = S.accounts.filter(isCredit).map(a => [a.id, a.name]);
  const firstMethod = ty => ['efectivo', 'debito', 'credito'].find(m => (ty !== 'gasto' && m === 'credito') ? false : byType(m).length) || 'efectivo';
  let method = t.id || t.from || t.to ? (methodOf(t) || firstMethod(t.type)) : firstMethod(t.type);
  const recent = t.id ? [] : (() => { const seen = new Set(), out = []; for (const x of [...S.txs].filter(x => x.type === 'gasto').sort((a, b) => b.date.localeCompare(a.date) || (b.ts || 0) - (a.ts || 0))) { const k = (x.desc || x.cat) + '|' + x.from + '|' + x.amount; if (seen.has(k)) continue; seen.add(k); out.push(x); if (out.length >= 4) break; } return out; })();
  const body = `${!t.id && t.type === 'gasto' ? quickBox() : ''}${recent.length && t.type === 'gasto' ? `<div id="repw" style="margin-bottom:10px"><span class="small mute" style="font-weight:700">Repetir un gasto reciente</span><div class="repl">${recent.map(x => `<button type="button" class="repc" data-rep="${esc(x.id)}"><b>${esc(x.desc || catById(x.cat).name)}</b><span class="num">${money(x.amount)} • ${esc(MSHORT[methodOf(x)] || '')}</span></button>`).join('')}</div></div>` : ''}<div class="seg fill" id="ttype" style="margin-bottom:8px">${[['gasto', 'Gasto'], ['ingreso', 'Ingreso'], ['pago', 'Pago de tarjeta'], ['abono', 'Abono'], ['retiro', 'Retiro'], ['transfer', 'Transferir']].map(([v, n]) => `<button type="button" class="${t.type === v ? 'on' : ''}" data-v="${v}">${n}</button>`).join('')}</div>
  <p class="help" id="txhelp"></p>
  <form class="f" id="txf" onsubmit="return false"><input type="hidden" name="type" value="${esc(t.type)}"><input type="hidden" name="method" value="${esc(method)}">
   <label>Monto<input name="amount" type="number" inputmode="decimal" step="0.01" min="0" value="${esc(t.amount || '')}" placeholder="0.00"></label>
   <label>Fecha<input name="date" type="date" value="${esc(t.date)}"></label>
   <div class="full" id="mwrap"><span class="small mute" style="font-weight:700" id="mlbl">¿Cómo pagaste?</span><div class="seg fill" id="tmeth" style="margin-top:4px"></div></div>
   <label class="full" id="acwrap"><span id="aclbl">Cuenta</span><select name="acct"></select><span class="hint" id="achint"></span></label>
   <div class="full" id="noacc" style="display:none"></div>
   <label data-show="retiro">¿De qué cuenta retiras?<select name="rfrom">${bankAccs.length ? opts(bankAccs, t.from) : '<option value="">No tienes cuentas de débito</option>'}</select></label>
   <label data-show="retiro">¿A qué efectivo?<select name="rto">${cashAccs.length ? opts(cashAccs, t.to) : '<option value="">Efectivo (se crea solo)</option>'}</select></label>
   <label data-show="retiro" class="full">Comisión del cajero (opcional)<input name="fee" type="number" inputmode="decimal" step="0.01" min="0" value="${esc(feeTx ? feeTx.amount : '')}" placeholder="0.00"><span class="hint">Si te cobraron, se registra como gasto en Intereses y comisiones</span></label>
   <label data-show="transfer">Desde<select name="tfrom">${opts(liquid, t.from)}</select></label>
   <label data-show="transfer">Hacia<select name="tto">${opts(liquid, t.to)}</select></label>
   <label data-show="pago" class="full">Tarjeta de crédito que pagas<select name="card">${(() => { const sel = t.type === 'pago' ? t.to : '', all = S.accounts.filter(isCredit), g = (l, n) => l.length ? `<optgroup label="${n}">${opts(l.map(a => [a.id, a.name + (a.last4 ? ' •••• ' + a.last4 : '')]), sel)}</optgroup>` : ''; return g(all.filter(a => !isDept(a)), 'Tarjetas bancarias') + g(all.filter(isDept), 'Tarjetas departamentales'); })()}</select></label>
   <label data-show="pago" class="full" id="instw">¿Es la mensualidad de una compra a meses?<select name="instOf"></select><span class="hint" id="insthint">Elige la compra y se llena el monto de la mensualidad</span></label>
   <label data-show="abono" class="full">Compromiso al que abonas<select name="billId">${opts(S.bills.map(b => [b.id, b.name]), t.billId, S.bills.length ? '' : 'No hay compromisos: créalos en Compromisos')}</select></label>
   <label data-show="gasto ingreso" id="catw" class="full">Categoría<select name="cat">${opts((t.type === 'ingreso' ? incats() : cats()).map(c => [c.id, c.name]), t.cat)}</select><span class="hint">Para tus reportes y presupuestos</span></label>
   <fieldset data-show="gasto" id="msiw"><legend>Forma de compra</legend>
    <input type="hidden" name="plan" value="${esc(Number(t.msi) > 1 ? (t.plan === 'fijo' ? 'fijo' : 'msi') : 'contado')}">
    <div class="seg fill" id="tplan">${[['contado', 'Contado'], ['msi', 'Meses sin intereses'], ['fijo', 'Plazos fijos']].map(([v, n]) => `<button type="button" data-p="${v}">${n}</button>`).join('')}</div>
    <p class="small mute" id="planhelp" style="margin:0 0 4px"></p>
    <label id="mesw">Número de meses<select name="msi">${opts([...new Set([3, 6, 9, 12, 18, 24, 36, 48, ...(Number(t.msi) > 1 ? [Number(t.msi)] : [])])].sort((a, b) => a - b).map(n => [n, n + ' meses']), Number(t.msi) > 1 ? t.msi : 12)}</select></label>
    <div class="row2" id="fijow"><label>Pago por mes<input name="fixedPay" type="number" inputmode="decimal" step="0.01" min="0" value="${esc(t.fixedPay || '')}" placeholder="0.00"></label><label>Total a pagar<input name="fixedTotal" type="number" inputmode="decimal" step="0.01" min="0" value="${esc(isFijo(t) ? txCharge(t) : '')}" placeholder="0.00"></label></div>
    <div id="plansum"></div>
   </fieldset>
   <label class="full">Descripción<input name="desc" value="${esc(t.desc || '')}" placeholder="Ej. Súper de la semana" maxlength="80"></label>
   ${S.accounts.some(isCredit) ? `<div class="full small mute" data-show="gasto" id="instip">¿Estás pagando la mensualidad de una tarjeta bancaria o departamental (Liverpool, Coppel…)? <button type="button" class="btn sm" id="topago" style="margin-top:6px">Registrarlo como pago de tarjeta</button><br>Así baja la deuda de la tarjeta y no se cuenta doble como gasto.</div>` : ''}
   <div class="full" data-show="gasto abono" id="phw"><span class="small mute" style="font-weight:700">Foto del ticket (opcional)</span><div class="btns" style="margin-top:4px"><label class="btn sm">Tomar o elegir foto<input type="file" accept="image/*" id="phin" hidden></label><button type="button" class="btn sm" id="phdel" hidden>Quitar foto</button></div><img id="phimg" class="tkt" alt="Foto del ticket" hidden><span class="hint">Se guarda solo en este dispositivo${VA.sec ? ', cifrada' : ''}.</span></div>
   ${t.id && t.type === 'gasto' && !(Number(t.msi) > 1) && !t.splitId ? '<div class="full"><button type="button" class="btn sm" id="splitb">Dividir con otras personas</button></div>' : ''}
   <div class="full small mute" id="paytip"></div>
  </form>`;
  const foot = (t.id ? `<button class="btn d" id="delb">Eliminar</button><span class="sp"></span>` : '') + `<button class="btn" data-close="1">Cancelar</button><button class="btn p" id="saveb">Guardar</button>`;
  modal(t.id ? 'Editar movimiento' : 'Nuevo movimiento', body, foot, dlg => {
    const f = $('#txf', dlg);
    let acctSel = t.type === 'ingreso' ? t.to : t.from;
    $$('[data-rep]', dlg).forEach(b => b.onclick = () => { const x = S.txs.find(y => y.id === b.dataset.rep); if (!x) return; const { id, ts, date, photo, autoKey, demo, feeOf, splitId, imp, ...rest } = x; txForm({ ...rest, date: ymd(today()) }); });
    let photoNew; const phimg = $('#phimg', f), phdel = $('#phdel', f);
    const showPh = d => { phimg.hidden = !d; phdel.hidden = !d; if (d) phimg.src = d; else phimg.removeAttribute('src'); };
    if (t.id && t.photo) photoGet(t.id).then(d => { if (photoNew === undefined) showPh(d); });
    $('#phin', f).onchange = async e => { const file = e.target.files[0]; if (!file) return; try { photoNew = await shrinkImage(file); showPh(photoNew); } catch (x) { toast('No se pudo leer la foto'); } e.target.value = ''; };
    phdel.onclick = () => { photoNew = null; showPh(null); };
    phimg.onclick = () => { const w = window.open(); if (w) { w.document.title = 'Ticket'; const im = w.document.createElement('img'); im.src = phimg.src; im.style.maxWidth = '100%'; w.document.body.appendChild(im); } };
    const PLAN_HELP = { contado: 'Se cobra completo en tu siguiente corte.', msi: 'Pagas el mismo precio dividido en meses; cada corte se cobra una parte.', fijo: 'Compra a plazos con intereses: escribe cuánto pagas por mes (o el total) y la app calcula cuánto pagas de más.' };
    const syncPlan = () => {
      const pl = f.plan.value; $$('#tplan button', f).forEach(b => b.classList.toggle('on', b.dataset.p === pl));
      $('#planhelp', f).textContent = PLAN_HELP[pl];
      $('#mesw', f).style.display = pl === 'contado' ? 'none' : ''; $('#fijow', f).style.display = pl === 'fijo' ? '' : 'none';
      const amt = Number(f.amount.value) || 0, n = Number(f.msi.value) || 1, pay = Number(f.fixedPay.value) || 0, sum = $('#plansum', f);
      const line = (k, v, c = '') => `<div><span>${k}</span><strong class="${c}">${v}</strong></div>`;
      if (pl === 'msi' && amt > 0) sum.innerHTML = `<div class="psum i">${line(n + ' mensualidades de', money(amt / n))}${line('Total', money(amt) + ' (sin intereses)')}</div>`;
      else if (pl === 'fijo' && amt > 0 && pay > 0) { const tot = pay * n, dif = tot - amt; sum.innerHTML = `<div class="psum ${dif > 0 ? 'w' : 'i'}">${line('Precio de contado', money(amt))}${line('Total a plazos (' + n + ' × ' + money(pay) + ')', money(tot))}${line('Pagas de más', money(dif) + (amt ? ' (' + (dif / amt * 100).toFixed(1) + '%)' : ''), dif > 0 ? 'neg' : '')}</div>`; }
      else sum.innerHTML = '';
    };
    $$('#tplan button', f).forEach(b => b.onclick = () => { f.plan.value = b.dataset.p; syncPlan(); });
    f.fixedPay.addEventListener('input', () => { const p = Number(f.fixedPay.value); f.fixedTotal.value = p > 0 ? (p * (Number(f.msi.value) || 1)).toFixed(2) : ''; syncPlan(); });
    f.fixedTotal.addEventListener('input', () => { const tt = Number(f.fixedTotal.value); f.fixedPay.value = tt > 0 ? (tt / (Number(f.msi.value) || 1)).toFixed(2) : ''; syncPlan(); });
    f.msi.addEventListener('change', () => { const p = Number(f.fixedPay.value); if (p > 0) f.fixedTotal.value = (p * (Number(f.msi.value) || 1)).toFixed(2); });
    // resalta el botón de monto sugerido (pago sin intereses, mínimo, pagar todo) que coincide con el monto escrito
    const markFill = () => { const v = Number(f.amount.value); $$('#paytip [data-fill]', f).forEach(b => { const on = v > 0 && Math.abs(Number(b.dataset.fill) - v) < 0.005; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.textContent = b.textContent.replace(/^✓ /, ''); if (on) b.textContent = '✓ ' + b.textContent; }); };
    f.amount.addEventListener('input', () => { syncPlan(); markFill(); });
    const sync = () => {
      const ty = f.type.value;
      $('#txhelp', dlg).textContent = TX_HELP[ty];
      $$('[data-show]', f).forEach(l => l.style.display = l.dataset.show.split(' ').includes(ty) ? '' : 'none');
      const ms = ty === 'transfer' || ty === 'retiro' ? [] : ty === 'ingreso' ? ['efectivo', 'transferencia'] : ty === 'gasto' ? ['efectivo', 'transferencia', 'debito', 'credito'] : ['efectivo', 'transferencia', 'debito'];
      if (ms.length && !ms.includes(method)) method = ms.includes('debito') && method === 'credito' ? 'debito' : ms[0];
      f.method.value = method;
      $('#mwrap', f).style.display = ms.length ? '' : 'none';
      $('#mlbl', f).textContent = ty === 'ingreso' ? '¿Cómo lo recibiste?' : ty === 'pago' ? '¿Con qué pagaste la tarjeta?' : '¿Cómo pagaste?';
      $('#tmeth', f).innerHTML = ms.map(m => `<button type="button" data-m="${m}" class="${m === method ? 'on' : ''}" >${m === 'transferencia' && ty === 'ingreso' ? 'Depósito' : { efectivo: 'Efectivo', transferencia: 'Transferencia', debito: 'Débito (TDD)', credito: 'Crédito (TDC)' }[m]}</button>`).join('');
      $$('#tmeth button', f).forEach(b => b.onclick = () => { method = b.dataset.m; sync(); });
      const accType = method === 'transferencia' ? 'debito' : method;
      const list = ms.length ? byType(accType) : [];
      const sel = f.acct;
      if (list.some(a => a.id === sel.value)) acctSel = sel.value;
      sel.innerHTML = opts(list.map(a => [a.id, a.name + (a.last4 ? ' •••• ' + a.last4 : '')]), acctSel);
      $('#aclbl', f).textContent = { efectivo: '¿De qué efectivo?', transferencia: ty === 'ingreso' ? '¿A qué cuenta llegó?' : '¿Desde qué cuenta transferiste?', debito: '¿Qué tarjeta de débito?', credito: '¿Qué tarjeta de crédito?' }[method] || 'Cuenta';
      const nb = $('#noacc', f);
      if (ms.length && !list.length) {
        $('#acwrap', f).style.display = 'none'; nb.style.display = '';
        nb.innerHTML = `<div class="banner w" style="margin:0"><div style="flex:1"><b>No tienes ${method === 'efectivo' ? 'efectivo' : method === 'credito' ? 'tarjetas de crédito' : 'cuentas de débito'} registradas</b><span class="small">Dala de alta una vez y después solo la eliges.</span></div><button type="button" class="btn sm" data-act="${method === 'credito' ? 'new-card' : 'new-acc'}" data-accty="${accType}">Agregar</button></div>`;
      } else { $('#acwrap', f).style.display = ms.length ? '' : 'none'; nb.style.display = 'none'; }
      const a = acc(sel.value), h = $('#achint', f);
      h.textContent = !a ? '' : isCredit(a) ? 'Deuda actual ' + money(balance(a)) + (Number(a.limit) ? ' • disponible ' + money(Number(a.limit) - balance(a)) : '') + (ty === 'gasto' && f.date.value ? ' • se paga el ' + fdateS(payDateFor(a, parse(f.date.value)).due) : '') : 'Saldo actual ' + money(balance(a));
      $('#msiw', f).style.display = ty === 'gasto' && method === 'credito' ? '' : 'none';
      syncPlan();
      const cv = f.cat.value; f.cat.innerHTML = opts((ty === 'ingreso' ? incats() : cats()).map(c => [c.id, c.name]), cv);
      if (ty === 'pago') {
        const c = acc(f.card.value), list = c ? activeInst(c) : [], cur = f.instOf.value || t.instOf || '';
        f.instOf.innerHTML = '<option value="">No, es un pago normal</option>' + list.map(x => `<option value="${esc(x.t.id)}" ${x.t.id === cur ? 'selected' : ''}>${esc(x.t.desc || catById(x.t.cat).name)} • ${x.n} de ${x.of} • ${money(x.per)}${x.paid ? ' (ya pagada este mes)' : ''}</option>`).join('');
        $('#instw', f).style.display = list.length ? '' : 'none';
      }
      const tip = $('#paytip', f); tip.innerHTML = '';
      if (ty === 'pago' && f.card.value) { const c = acc(f.card.value); if (c) { const ci = cardInfo(c); tip.innerHTML = `Para no generar intereses: <b>${money(ci.pngi)}</b> • Mínimo: <b>${money(ci.minRest)}</b> • Límite: ${fdate(ci.showDue)} <div class="btns" style="margin-top:6px"><button type="button" class="btn sm" data-fill="${ci.pngi.toFixed(2)}">Usar pago sin intereses</button><button type="button" class="btn sm" data-fill="${ci.minRest.toFixed(2)}">Usar mínimo</button></div>`; } }
      if (ty === 'abono' && f.billId.value) { const b = S.bills.find(x => x.id === f.billId.value); if (b) { const rest = b.kind === 'deuda' ? b.amount - billAbonos(b) : b.amount - billPaidIn(b, today().getFullYear(), today().getMonth()); tip.innerHTML = `Pendiente: <b>${money(Math.max(0, rest))}</b> <button type="button" class="btn sm" data-fill="${Math.max(0, rest).toFixed(2)}">Pagar todo</button>`; } }
      $$('[data-fill]', tip).forEach(b => b.onclick = () => { f.amount.value = b.dataset.fill; markFill(); syncPlan(); });
      markFill();
    };
    $$('#ttype button', dlg).forEach(b => b.onclick = () => { $$('#ttype button', dlg).forEach(x => x.classList.toggle('on', x === b)); f.type.value = b.dataset.v; sync(); });
    f.addEventListener('change', sync); sync();
    const m0 = method, a0 = acctSel, sb = $('#splitb', f); if (sb) sb.onclick = () => splitForm(t);
    bindQuick(dlg, q => {
      const e = q || { type: 'gasto', date: ymd(today()), amount: 0, desc: '' };
      f.type.value = e.type; $$('#ttype button', dlg).forEach(x => x.classList.toggle('on', x.dataset.v === e.type));
      f.amount.value = e.amount || ''; f.date.value = e.date; f.desc.value = e.desc; f.plan.value = e.plan || 'contado'; if (e.msi) { if (![...f.msi.options].some(x => +x.value === e.msi)) f.msi.add(new Option(e.msi + ' meses', e.msi)); f.msi.value = e.msi; } f.fixedPay.value = e.fixedPay || ''; f.fixedTotal.value = e.fixedPay && e.msi ? (e.fixedPay * e.msi).toFixed(2) : '';
      method = e.method || m0; acctSel = e.acct || (e.method ? (byType(e.method === 'transferencia' ? 'debito' : e.method)[0] || {}).id : a0); f.acct.innerHTML = '';
      if (e.type === 'pago' || e.type === 'abono') { if (e.acct) f.card.value = e.acct; if (e.billId) f.billId.value = e.billId; f.instOf.innerHTML = ''; method = e.method || (m0 === 'credito' ? 'debito' : m0); acctSel = e.src || (byType(method === 'transferencia' ? 'debito' : method)[0] || {}).id; } else if (e.type === 'retiro' && e.acct) f.rfrom.value = e.acct;
      sync(); if (e.cat) f.cat.value = e.cat; if (e.instOf) f.instOf.value = e.instOf;
      return { src: f.acct.value, cat: e.type === 'gasto' || e.type === 'ingreso' ? f.cat.value : '', acct: e.type === 'pago' ? f.card.value : e.type === 'retiro' ? f.rfrom.value : f.acct.value };
    });
    f.instOf.addEventListener('change', () => { const c = acc(f.card.value), x = c && activeInst(c).find(y => y.t.id === f.instOf.value); if (x) { f.amount.value = x.per.toFixed(2); if (!f.desc.value) f.desc.value = 'Mensualidad ' + x.n + ' de ' + x.of + ' • ' + (x.t.desc || catById(x.t.cat).name); markFill(); } });
    const tp = $('#topago', f); if (tp) tp.onclick = () => { const b = $('#ttype [data-v=pago]', dlg); if (b) b.click(); };
    $('#saveb', dlg).onclick = () => {
      if (!need(dlg, ['amount', 'date'])) return;
      const v = formData(f); const amount = Number(v.amount); if (!(amount > 0)) { toast('Escribe un monto mayor a cero'); return; }
      const n = { id: t.id || uid(), ts: t.ts || Date.now(), type: v.type, amount, date: v.date, desc: v.desc };
      if (v.type === 'transfer') { n.from = v.tfrom; n.to = v.tto; if (!n.from || n.from === n.to) { toast('Elige dos cuentas distintas'); return; } }
      else if (v.type === 'retiro') {
        if (!v.rfrom) { toast('Primero agrega tu cuenta o tarjeta de débito en Cuentas'); return; }
        n.type = 'transfer'; n.kind = 'retiro'; n.from = v.rfrom; n.to = v.rto;
        if (!n.to) { const c = { id: uid(), ts: Date.now(), type: 'efectivo', name: 'Efectivo', color: '#0f9d8a', initial: 0 }; put('accounts', c); n.to = c.id; }
      }
      else {
        if (!v.acct) { toast('Primero agrega la cuenta o tarjeta con la que pagas'); return; }
        n.method = v.method;
        if (v.type === 'ingreso') n.to = v.acct; else n.from = v.acct;
      }
      if (v.type === 'pago') { if (!v.card) { toast('No tienes tarjetas de crédito registradas'); return; } n.to = v.card; if (v.instOf) n.instOf = v.instOf; }
      if (v.type === 'gasto' || v.type === 'ingreso') n.cat = v.cat;
      if (v.type === 'abono') { if (!v.billId) { toast('Primero crea un compromiso'); return; } n.billId = v.billId; n.cat = (S.bills.find(b => b.id === v.billId) || {}).cat || 'otros'; }
      if (v.type === 'gasto' && method === 'credito' && v.plan !== 'contado' && Number(v.msi) > 1) {
        n.msi = Number(v.msi);
        if (v.plan === 'fijo') { const pay = Number(v.fixedPay); if (!(pay > 0)) { toast('Escribe cuánto pagas por mes'); f.fixedPay.focus(); return; } n.plan = 'fijo'; n.fixedPay = Math.round(pay * 100) / 100; }
      }
      if (t.demo) n.demo = true;
      if (t.autoKey) n.autoKey = t.autoKey; if (t.splitId) n.splitId = t.splitId; if (t.imp) n.imp = true;
      const phOK = n.type === 'gasto' || n.type === 'abono';
      if (photoNew && phOK) { n.photo = true; photoPut(n.id, photoNew); }
      else if (t.photo && phOK && photoNew !== null) n.photo = true;
      else if (t.photo) photoDel(n.id);
      closeModal(); put('txs', n);
      const fee = n.kind === 'retiro' ? Math.round((Number(v.fee) || 0) * 100) / 100 : 0;
      if (fee > 0) { const fc = (cats().find(c => c.id === 'interesesycomisiones') || cats().find(c => /comisi/i.test(c.name)) || cats().find(c => c.id === 'otros') || cats()[0] || {}).id; put('txs', { ...(feeTx || { id: uid(), ts: Date.now() + 1 }), type: 'gasto', amount: fee, date: n.date, from: n.from, method: 'debito', cat: fc, desc: 'Comisión por retiro de efectivo', feeOf: n.id }); }
      else if (feeTx) del('txs', feeTx.id);
      toast(t.id ? 'Movimiento actualizado' : n.kind === 'retiro' ? 'Retiro guardado' + (fee > 0 ? ' con su comisión' : '') : 'Movimiento guardado');
    };
    if (t.id) $('#delb', dlg).onclick = () => { closeModal(); const old = del('txs', t.id); const oldF = feeTx ? del('txs', feeTx.id) : null; toast('Movimiento eliminado', () => { put('txs', old); if (oldF) put('txs', oldF); }); };
  });
}

function prevInstForm(cardId, p = {}) {
  const cs = S.accounts.filter(isCredit); if (!cs.length) return toast('Primero da de alta tu tarjeta de crédito');
  const c0 = acc(cardId) || cs[0];
  const corteOpts = c => { const nc = corteAfter(c, lastCorte(c)); return [0, 1, 2].map(k => { const d = corteAfter(c, nc, k); return [ymd(d), 'Corte del ' + fdate(ymd(d))]; }); };
  const body = `<p class="help">Si al dar de alta la tarjeta pusiste una deuda que incluye compras a meses que ya venías pagando, regístralas aquí. Así la app separa esa parte de tu saldo: solo cobra cada mensualidad en su corte y te la muestra en Mensualidades para que la pagues.</p>
  <form class="f" id="pvf" onsubmit="return false">
   <label class="full">Tarjeta<select name="card">${opts(cs.map(c => [c.id, c.name]), p.id ? cardId : c0.id)}</select></label>
   <label class="full">¿Qué compraste?<input name="desc" value="${esc(p.desc || '')}" placeholder="Ej. Celular, Pantalla" maxlength="60"></label>
   <label>Mensualidad<input name="per" type="number" inputmode="decimal" step="0.01" min="0" value="${esc(p.per || '')}" placeholder="0.00"></label>
   <label>¿Cuántas te faltan?<select name="left">${opts(Array.from({ length: 48 }, (_, i) => [i + 1, String(i + 1)]), p.left || 6)}</select><span class="hint">Contando la que sigue</span></label>
   <label>De cuántas en total<select name="of">${opts([['', 'No sé'], ...[3, 6, 9, 10, 12, 13, 15, 18, 20, 24, 30, 36, 48].map(n => [n, n + ' meses'])], p.of || '')}</select><span class="hint">Opcional</span></label>
   <label>La que sigue se cobra en<select name="first"></select></label>
   <div class="full" id="pvsum"></div>
  </form>`;
  const foot = (p.id ? '<button class="btn d" id="delb">Eliminar</button><span class="sp"></span>' : '') + '<button class="btn" data-close="1">Cancelar</button><button class="btn p" id="saveb">Guardar</button>';
  modal(p.id ? 'Editar mensualidades que ya traías' : 'Mensualidades que ya traías', body, foot, dlg => {
    const f = $('#pvf', dlg);
    const draw = () => { const c = acc(f.card.value), cur = f.first.value || p.first; f.first.innerHTML = opts(corteOpts(c), cur); if (!f.first.value) f.first.selectedIndex = 0;
      const per = Number(f.per.value) || 0, n = Number(f.left.value) || 0, tot = per * n, other = (c.prevInst || []).filter(x => x.id !== p.id).reduce((a, x) => a + (Number(x.per) || 0) * (Number(x.left) || 0), 0), ini = Number(c.initial) || 0;
      $('#pvsum', f).innerHTML = per > 0 ? `<div class="psum ${tot + other > ini + 0.5 ? 'w' : 'i'}"><div><span>Te falta pagar</span><strong>${money(tot)}</strong></div><div><span>Deuda inicial de la tarjeta</span><strong>${money(ini)}</strong></div>${tot + other > ini + 0.5 ? '<div><span>Ojo: tus mensualidades suman más que la deuda inicial. Revisa la deuda inicial en Editar tarjeta.</span></div>' : ''}</div>` : ''; };
    f.addEventListener('change', draw); f.per.addEventListener('input', draw); draw();
    $('#saveb', dlg).onclick = () => {
      if (!need(dlg, ['per'])) return; const v = formData(f); const c = acc(v.card);
      const item = { id: p.id || 'pv' + uid(), desc: v.desc, per: Math.round(Number(v.per) * 100) / 100, left: Number(v.left), of: Number(v.of) || '', first: v.first };
      for (const a of cs) if (a.id !== c.id && (a.prevInst || []).some(x => x.id === item.id)) { a.prevInst = a.prevInst.filter(x => x.id !== item.id); put('accounts', a); }
      c.prevInst = [...(c.prevInst || []).filter(x => x.id !== item.id), item];
      closeModal(); put('accounts', c); toast('Mensualidades guardadas');
    };
    if (p.id) $('#delb', dlg).onclick = () => { const c = acc(cardId); c.prevInst = (c.prevInst || []).filter(x => x.id !== p.id); closeModal(); put('accounts', c); toast('Eliminadas'); };
  });
}
function accForm(a = {}, credit) {
  const isC = credit ?? isCredit(a);
  a = isC ? { type: 'credito', payDays: 20, minPctBal: 1.5, minPctLine: 1.25, color: '#13242e', network: 'Visa', cardType: 'Clásica', ...a } : { type: 'efectivo', color: '#0f9d8a', ...a };
  const colors = ['#13242e', '#0b2545', '#004481', '#c8102e', '#e30613', '#6d3fc0', '#11795a', '#b7791f', '#1d1f24', '#d6127e', '#0f9d8a', '#e4572e'];
  const body = (isC ? '<p class="help">Escribe el banco y elige tu tarjeta de la lista; el tipo y la red se llenan solos. Solo necesitas el día de corte y el día límite de pago; vienen en tu estado de cuenta o en la app de tu banco.</p>' : '<p class="help">Tu efectivo (cartera) o una cuenta con tarjeta de débito. Pon el saldo que tienes hoy; los movimientos que registres lo irán actualizando.</p>') + (isC ? `<form class="f" id="af" onsubmit="return false">
    <label>Banco<input name="bank" list="dl-banks" autocomplete="off" value="${esc(a.bank || '')}" placeholder="Escribe: BBVA, Banamex, Nu…" maxlength="30"></label>
    <label>Tarjeta<input name="product" list="dl-prods" autocomplete="off" value="${esc(a.product || '')}" placeholder="Ej. Azul, Oro, LikeU" maxlength="40"><span class="hint" id="prodhint"></span></label>
    <label class="full">Nombre para identificarla<input name="name" value="${esc(a.name || '')}" placeholder="Se llena solo: BBVA Azul" maxlength="40"></label>
    <datalist id="dl-banks">${banks().map(b => `<option value="${esc(b.name)}">`).join('')}</datalist><datalist id="dl-prods"></datalist>
    <fieldset><legend>Fechas de cada mes</legend>
     <label>Día de corte<select name="cutDay">${opts(Array.from({ length: 31 }, (_, i) => [i + 1, 'Día ' + (i + 1)]), a.cutDay || 1)}</select><span class="hint">El día que cierra tu periodo</span></label>
     <label>Día límite de pago<select name="dueDay">${opts(Array.from({ length: 31 }, (_, i) => [i + 1, 'Día ' + (i + 1)]), a.cutDay ? dueDayOf(a) : 21)}</select><span class="hint">Si cae en fin de semana, se recorre al lunes</span></label>
    </fieldset>
    <details class="full more"><summary>Más datos (opcional)</summary><p class="help">Solo si quieres que la app calcule tu crédito disponible, el pago mínimo y los intereses. Puedes dejarlo vacío.</p><div class="f">
    <label>Red<select name="network">${opts(withCur(networks(), a.network).map(n => [n, n]), a.network)}</select></label>
    <label>Tipo de tarjeta<select name="cardType">${opts(withCur(cardTypes(), a.cardType).map(n => [n, n]), a.cardType)}</select></label>
    <label>Últimos 4 dígitos<input name="last4" inputmode="numeric" maxlength="4" pattern="[0-9]*" value="${esc(a.last4 || '')}"></label>
    <label>Línea de crédito<input name="limit" type="number" inputmode="decimal" step="0.01" value="${esc(a.limit || '')}" placeholder="0.00"><span class="hint">Tu límite autorizado</span></label>
    <label>Deuda actual al registrarla<input name="initial" type="number" step="0.01" value="${esc(a.initial || '')}" placeholder="0.00"><span class="hint">Lo que debes hoy según tu banco. Si incluye compras a meses, después agrégalas en Tarjetas › Mensualidades › “Mensualidades que ya traía”</span></label>
    <fieldset><legend>Pago mínimo (regla Banxico)</legend>
     <label>% del saldo al corte<input name="minPctBal" type="number" step="0.01" value="${esc(a.minPctBal)}"></label>
     <label>% de la línea de crédito<input name="minPctLine" type="number" step="0.01" value="${esc(a.minPctLine)}"></label>
    </fieldset>
    <fieldset><legend>Intereses y comisiones (de tu carátula o estado de cuenta)</legend>
     <label>Tasa de interés anual %<input name="rate" type="number" step="0.01" value="${esc(a.rate || '')}" placeholder="Ej. 54.5"></label>
     <label>CAT promedio % sin IVA<input name="cat" type="number" step="0.1" value="${esc(a.cat || '')}" placeholder="Ej. 72.3"></label>
     <label>Comisión por pago tardío<input name="lateFee" type="number" step="0.01" value="${esc(a.lateFee || '')}" placeholder="Ej. 450"></label>
     <label>Anualidad<input name="annualFee" type="number" step="0.01" value="${esc(a.annualFee || '')}" placeholder="0.00"></label>
    </fieldset>
    </div></details>
    <div class="full"><span class="small mute" style="font-weight:700">Color</span><div class="sw" style="margin-top:6px">${colors.map(c => `<button type="button" class="${a.color === c ? 'on' : ''}" data-col="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('')}</div><input type="hidden" name="color" value="${esc(a.color)}"></div>
  </form>` : `<form class="f" id="af" onsubmit="return false">
    <label>Tipo<select name="type">${opts([['efectivo', 'Efectivo'], ['debito', 'Tarjeta de débito'], ['cuenta', 'Cuenta bancaria o de ahorro (sin tarjeta)']], a.type)}</select></label>
    <label>Nombre<input name="name" value="${esc(a.name || '')}" placeholder="Ej. Cartera, Nómina Santander" maxlength="40"></label>
    <label>Banco<input name="bank" list="dl-banks" autocomplete="off" value="${esc(a.bank || '')}" maxlength="30"></label><datalist id="dl-banks">${banks().map(b => `<option value="${esc(b.name)}">`).join('')}</datalist>
    <label>Últimos 4 dígitos<input name="last4" inputmode="numeric" maxlength="4" value="${esc(a.last4 || '')}"></label>
    <label class="full">Saldo actual<input name="initial" type="number" step="0.01" value="${esc(a.initial || '')}" placeholder="0.00"></label>
    <div class="full"><span class="small mute" style="font-weight:700">Color</span><div class="sw" style="margin-top:6px">${colors.map(c => `<button type="button" class="${a.color === c ? 'on' : ''}" data-col="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('')}</div><input type="hidden" name="color" value="${esc(a.color)}"></div>
  </form>`);
  const foot = (a.id ? `<button class="btn d" id="delb">Eliminar</button><span class="sp"></span>` : '') + `<button class="btn" data-close="1">Cancelar</button><button class="btn p" id="saveb">Guardar</button>`;
  modal(a.id ? 'Editar ' + (isC ? 'tarjeta' : 'cuenta') : isC ? 'Nueva tarjeta de crédito' : 'Nueva cuenta', body, foot, dlg => {
    const f = $('#af', dlg);
    $$('[data-col]', dlg).forEach(b => b.onclick = () => { f.color.value = b.dataset.col; $$('[data-col]', dlg).forEach(x => x.classList.toggle('on', x === b)); });
    if (isC) {
      let autoName = !a.name;
      const fillProds = () => { const b = bankByName(f.bank.value); $('#dl-prods', dlg).innerHTML = (b ? b.cards : []).map(c => `<option value="${esc(c.name)}">${esc(c.level)}${c.network ? ' • ' + esc(c.network) : ''}</option>`).join(''); };
      const pickProd = () => {
        const b = bankByName(f.bank.value), c = b && b.cards.find(x => x.name.toLowerCase() === f.product.value.trim().toLowerCase());
        const h = $('#prodhint', dlg);
        if (c) { if (c.level) f.cardType.value = c.level; if (c.network) f.network.value = c.network; h.textContent = c.level + (c.network ? ' • ' + c.network : ''); }
        else h.textContent = f.product.value.trim() && f.bank.value.trim() ? 'Nueva: se agregará al catálogo' : '';
        if (autoName) f.name.value = [b ? b.name : f.bank.value.trim(), f.product.value.trim()].filter(Boolean).join(' ');
      };
      f.name.addEventListener('input', () => { autoName = !f.name.value.trim(); });
      f.bank.addEventListener('input', () => { fillProds(); pickProd(); });
      f.bank.addEventListener('change', () => { const b = bankByName(f.bank.value); if (b) f.bank.value = b.name; fillProds(); pickProd(); });
      f.product.addEventListener('input', pickProd); f.product.addEventListener('change', pickProd);
      fillProds(); if (a.product) pickProd();
    }
    $('#saveb', dlg).onclick = () => {
      if (isC && !f.name.value.trim() && (f.bank.value.trim() || f.product.value.trim())) f.name.value = [f.bank.value.trim(), f.product.value.trim()].filter(Boolean).join(' ');
      if (!need(dlg, ['name'])) return;
      const v = formData(f), n = { ...a, ...v };
      if (v.bank) learnBank(v.bank, isC ? v.product : '', v.cardType, v.network);
      for (const k of ['limit', 'cutDay', 'dueDay', 'payDays', 'minPctBal', 'minPctLine', 'rate', 'cat', 'lateFee', 'annualFee', 'initial']) if (k in v) n[k] = v[k] === '' ? '' : Number(v[k]);
      n.id = a.id || uid(); if (isC) n.type = 'credito';
      closeModal(); put('accounts', n); toast('Guardado');
    };
    if (a.id) $('#delb', dlg).onclick = () => {
      const used = S.txs.filter(t => t.from === a.id || t.to === a.id).length;
      ask('Eliminar ' + a.name, used ? `Tiene ${used} movimientos. Se eliminarán también.` : '¿Eliminar esta cuenta?', 'Eliminar', () => { for (const t of S.txs.filter(t => t.from === a.id || t.to === a.id)) del('txs', t.id); del('accounts', a.id); toast('Cuenta eliminada'); });
    };
  });
}

function billForm(b = {}) {
  b = { kind: 'mensual', cat: 'servicios', day: 1, ...b };
  const body = `<p class="help">Un pago mensual (renta, luz, internet, colegiatura) te avisa cada mes antes de su día. Un gasto o deuda a abonos (un préstamo, algo que pagas en partes) lleva cuánto has abonado y cuánto falta. Para abonar, toca “Pagar” o “Abonar” en la lista.</p><form class="f" id="bf" onsubmit="return false">
   <label class="full">Tipo<select name="kind">${opts([['mensual', 'Pago mensual (se repite)'], ['deuda', 'Gasto o deuda a abonos']], b.kind)}</select></label>
   <label>Nombre<input name="name" value="${esc(b.name || '')}" placeholder="Ej. Renta, Préstamo de Juan" maxlength="40"></label>
   <label><span class="lam">${b.kind === 'deuda' ? 'Monto total' : 'Monto mensual'}</span><input name="amount" type="number" step="0.01" value="${esc(b.amount || '')}" placeholder="0.00"></label>
   <label data-k="mensual">Día de pago<select name="day">${opts(Array.from({ length: 31 }, (_, i) => [i + 1, 'Día ' + (i + 1)]), b.day)}</select></label>
   <label data-k="deuda">Fecha límite<input name="due" type="date" value="${esc(b.due || '')}"></label>
   <label data-k="deuda">A quién (opcional)<input name="who" value="${esc(b.who || '')}" maxlength="40"></label>
   <label>Categoría<select name="cat">${opts(cats().map(c => [c.id, c.name]), b.cat)}</select></label>
   <label data-k="mensual" class="full chk"><input type="checkbox" name="auto" ${b.auto ? 'checked' : ''}><span>Registrarlo solo cada mes<small>El día de pago se anota como abono con la cuenta o tarjeta que elijas. Si ya lo pagaste ese mes, no se repite.</small></span></label>
   <label data-k="mensual" class="full" id="autow">¿Con qué se paga?<select name="autoAcc">${opts(S.accounts.map(a => [a.id, a.name + (isCredit(a) ? ' (crédito)' : '')]), b.autoAcc, S.accounts.length ? '' : 'Primero agrega una cuenta')}</select></label>
  </form>`;
  const foot = (b.id ? `<button class="btn d" id="delb">Eliminar</button><span class="sp"></span>` : '') + `<button class="btn" data-close="1">Cancelar</button><button class="btn p" id="saveb">Guardar</button>`;
  modal(b.id ? 'Editar compromiso' : 'Nuevo compromiso', body, foot, dlg => {
    const f = $('#bf', dlg);
    const sync = () => { $$('[data-k]', f).forEach(l => l.style.display = l.dataset.k === f.kind.value ? '' : 'none'); $('.lam', f).textContent = f.kind.value === 'deuda' ? 'Monto total' : 'Monto mensual'; if (f.kind.value === 'mensual') $('#autow', f).style.display = f.auto.checked ? '' : 'none'; };
    f.kind.onchange = sync; f.auto.onchange = sync; sync();
    $('#saveb', dlg).onclick = () => {
      if (!need(dlg, ['name', 'amount'])) return; const v = formData(f);
      const auto = v.kind === 'mensual' && v.auto;
      if (auto && !v.autoAcc) { toast('Elige con qué cuenta o tarjeta se paga'); return; }
      const n = { ...b, ...v, id: b.id || uid(), amount: Number(v.amount), day: Number(v.day), auto };
      if (auto && !b.auto) n.autoSince = ymd(today());
      closeModal(); put('bills', n); toast('Compromiso guardado'); runAuto();
    };
    if (b.id) $('#delb', dlg).onclick = () => ask('Eliminar ' + b.name, 'Los abonos registrados se conservan como movimientos.', 'Eliminar', () => { const old = del('bills', b.id); toast('Compromiso eliminado', () => put('bills', old)); });
  });
}

function recForm(r = {}) {
  r = { cat: 'in_sueldo', days: [15, 30], auto: true, ...r };
  const liquid = S.accounts.filter(a => !isCredit(a));
  const dayOpts = (sel, empty) => opts(Array.from({ length: 31 }, (_, i) => [i + 1, 'Día ' + (i + 1)]), sel, empty);
  const body = `<p class="help">Tu sueldo u otro ingreso que llega en días fijos. Si es quincenal pon los dos días (por ejemplo 15 y 30). Se registra solo en la cuenta que elijas cuando llega el día.</p><form class="f" id="rf2" onsubmit="return false">
   <label>Nombre<input name="name" value="${esc(r.name || '')}" placeholder="Ej. Sueldo" maxlength="40"></label>
   <label>Monto cada vez<input name="amount" type="number" inputmode="decimal" step="0.01" value="${esc(r.amount || '')}" placeholder="0.00"></label>
   <label>Día de pago<select name="d1">${dayOpts((r.days || [])[0] || 15)}</select></label>
   <label>Segundo día (quincenal)<select name="d2">${dayOpts((r.days || [])[1] || '', 'No, solo una vez al mes')}</select></label>
   <label>¿A qué cuenta llega?<select name="acct">${opts(liquid.map(a => [a.id, a.name]), r.acct, liquid.length ? '' : 'Primero agrega una cuenta')}</select></label>
   <label>Categoría<select name="cat">${opts(incats().map(c => [c.id, c.name]), r.cat)}</select></label>
   <label class="full chk"><input type="checkbox" name="auto" ${r.auto !== false ? 'checked' : ''}><span>Registrarlo solo cuando llegue el día<small>Si cambia el monto un mes, edita ese movimiento en Movimientos.</small></span></label>
  </form>`;
  const foot = (r.id ? `<button class="btn d" id="delb">Eliminar</button><span class="sp"></span>` : '') + `<button class="btn" data-close="1">Cancelar</button><button class="btn p" id="saveb">Guardar</button>`;
  modal(r.id ? 'Editar ingreso fijo' : 'Nuevo ingreso fijo', body, foot, dlg => {
    const f = $('#rf2', dlg);
    $('#saveb', dlg).onclick = () => {
      if (!need(dlg, ['name', 'amount'])) return; const v = formData(f);
      if (!v.acct) { toast('Primero agrega la cuenta donde recibes el dinero'); return; }
      const n = { ...r, id: r.id || uid(), name: v.name, amount: Number(v.amount), days: [Number(v.d1), Number(v.d2)].filter(Boolean), acct: v.acct, cat: v.cat, auto: v.auto };
      if (v.auto && (!r.since || r.auto === false)) n.since = ymd(today());
      closeModal(); put('recs', n); toast('Ingreso fijo guardado'); runAuto();
    };
    if (r.id) $('#delb', dlg).onclick = () => ask('Eliminar ' + r.name, 'Los ingresos que ya se registraron se quedan en Movimientos.', 'Eliminar', () => { const old = del('recs', r.id); toast('Ingreso fijo eliminado', () => put('recs', old)); });
  });
}
function goalForm(g = {}) {
  g = { color: '#11795a', aportes: [], ...g };
  const colors = ['#11795a', '#1a73e8', '#d6127e', '#e4572e', '#b7791f', '#6d3fc0', '#0f9d8a', '#13242e'];
  const body = `<p class="help">Una meta es algo para lo que quieres juntar dinero: un viaje, un fondo de emergencia, un enganche. Pon cuánto necesitas y, si quieres, para cuándo; la app te dice cuánto apartar cada mes.</p><form class="f" id="gf" onsubmit="return false">
   <label class="full">Nombre<input name="name" value="${esc(g.name || '')}" placeholder="Ej. Viaje a Cancún" maxlength="40"></label>
   <label>¿Cuánto necesitas?<input name="target" type="number" inputmode="decimal" step="0.01" value="${esc(g.target || '')}" placeholder="0.00"></label>
   <label>¿Para cuándo? (opcional)<input name="date" type="date" value="${esc(g.date || '')}"></label>
   <div class="full"><span class="small mute" style="font-weight:700">Color</span><div class="sw" style="margin-top:6px">${colors.map(c => `<button type="button" class="${g.color === c ? 'on' : ''}" data-col="${c}" style="background:${c}" aria-label="Color"></button>`).join('')}</div><input type="hidden" name="color" value="${esc(g.color)}"></div>
   ${g.id && g.aportes.length ? `<fieldset style="display:block"><legend>Aportaciones</legend>${g.aportes.slice().sort((a, b) => b.date.localeCompare(a.date)).map(a => `<div class="row" style="padding:6px 0"><div class="mid"><div class="t num ${a.amount < 0 ? 'neg' : ''}">${money(a.amount, true)}</div><div class="d">${fdate(a.date)}${a.note ? ' • ' + esc(a.note) : ''}</div></div><button type="button" class="x" data-rma="${esc(a.id)}" aria-label="Quitar aportación">×</button></div>`).join('')}</fieldset>` : ''}
  </form>`;
  const foot = (g.id ? `<button class="btn d" id="delb">Eliminar</button><span class="sp"></span>` : '') + `<button class="btn" data-close="1">Cancelar</button><button class="btn p" id="saveb">Guardar</button>`;
  modal(g.id ? 'Editar meta' : 'Nueva meta de ahorro', body, foot, dlg => {
    const f = $('#gf', dlg); let aportes = [...g.aportes];
    $$('[data-col]', dlg).forEach(b => b.onclick = () => { f.color.value = b.dataset.col; $$('[data-col]', dlg).forEach(x => x.classList.toggle('on', x === b)); });
    $$('[data-rma]', dlg).forEach(b => b.onclick = () => { aportes = aportes.filter(a => a.id !== b.dataset.rma); b.closest('.row').remove(); });
    $('#saveb', dlg).onclick = () => { if (!need(dlg, ['name', 'target'])) return; const v = formData(f); if (!(Number(v.target) > 0)) { toast('Escribe cuánto necesitas'); return; } closeModal(); put('goals', { ...g, id: g.id || uid(), name: v.name, target: Number(v.target), date: v.date, color: v.color, aportes }); toast('Meta guardada'); };
    if (g.id) $('#delb', dlg).onclick = () => ask('Eliminar ' + g.name, 'Se borrará la meta y su historial de aportaciones.', 'Eliminar', () => { const old = del('goals', g.id); toast('Meta eliminada', () => put('goals', old)); });
  });
}
function aporteForm(g, retiro) {
  const body = `<p class="help">${retiro ? 'Registra el dinero que sacaste de esta meta.' : 'Registra el dinero que apartaste para esta meta. Si lo pasaste a otra cuenta, registra también la transferencia en Movimientos.'}</p><form class="f" id="af2" onsubmit="return false">
   <label>Monto<input name="amount" type="number" inputmode="decimal" step="0.01" placeholder="0.00"></label>
   <label>Fecha<input name="date" type="date" value="${ymd(today())}"></label>
   <label class="full">Nota (opcional)<input name="note" maxlength="60" placeholder="${retiro ? 'Ej. Pago del hotel' : 'Ej. Aguinaldo'}"></label></form>`;
  modal((retiro ? 'Retirar de ' : 'Aportar a ') + g.name, body, '<button class="btn" data-close="1">Cancelar</button><button class="btn p" id="saveb">Guardar</button>', dlg => {
    const f = $('#af2', dlg); setTimeout(() => f.amount.focus(), 50);
    $('#saveb', dlg).onclick = () => { if (!need(dlg, ['amount', 'date'])) return; const v = formData(f), amt = Number(v.amount); if (!(amt > 0)) { toast('Escribe un monto mayor a cero'); return; } closeModal(); const n = { ...g, aportes: [...(g.aportes || []), { id: uid(), date: v.date, amount: retiro ? -amt : amt, note: v.note }] }; put('goals', n); const sv = goalSaved(n); toast(sv >= n.target ? '¡Meta cumplida!' : 'Llevas ' + money(sv) + ' de ' + money(n.target)); };
  });
}
function evForm(e = {}, day) {
  e = { type: 'tarea', status: 'pendiente', start: day || ymd(calSel), color: '#1a73e8', remind: 1, log: [], ...e };
  const colors = ['#1a73e8', '#0b8043', '#d50000', '#f4511e', '#f6bf26', '#8e24aa', '#039be5', '#616161'];
  const body = `<p class="help">Tarea: algo que debes terminar. Actividad: algo con fecha y hora. Seguimiento: un pendiente que vas revisando. Marca el inicio y la conclusión, y agrega notas de avance para llevar el historial.</p><form class="f" id="ef" onsubmit="return false">
   <label class="full">Título<input name="title" value="${esc(e.title || '')}" placeholder="Ej. Entregar declaración" maxlength="80"></label>
   <label>Tipo<select name="type">${opts(Object.entries(EV_TYPES), e.type)}</select></label>
   <label>Estado<select name="status">${opts(Object.entries(EV_STATUS), e.status)}</select></label>
   <label>Fecha de inicio<input name="start" type="date" value="${esc(e.start)}"></label>
   <label>Hora (opcional)<input name="time" type="time" value="${esc(e.time || '')}"></label>
   <label>Fecha de conclusión<input name="end" type="date" value="${esc(e.end || '')}"></label>
   <label>Recordar<select name="remind">${opts([[0, 'Sin aviso'], [1, '1 día antes'], [3, '3 días antes'], [7, '7 días antes']], e.remind)}</select></label>
   <label class="full">Notas<textarea name="notes" maxlength="500">${esc(e.notes || '')}</textarea></label>
   <div class="full"><span class="small mute" style="font-weight:700">Color</span><div class="sw" style="margin-top:6px">${colors.map(c => `<button type="button" class="${e.color === c ? 'on' : ''}" data-col="${c}" style="background:${c}" aria-label="Color"></button>`).join('')}</div><input type="hidden" name="color" value="${esc(e.color)}"></div>
   ${e.id ? `<fieldset style="display:block"><legend>Seguimientos</legend>
     ${e.startedAt ? `<div class="small">Iniciada: ${esc(new Date(e.startedAt).toLocaleString('es-MX'))}</div>` : ''}${e.doneAt ? `<div class="small">Concluida: ${esc(new Date(e.doneAt).toLocaleString('es-MX'))}</div>` : ''}
     <div id="loglist">${(e.log || []).slice().reverse().map(l => `<div class="row" style="padding:6px 0"><div class="mid"><div class="small mute">${esc(new Date(l.at).toLocaleString('es-MX'))}</div><div>${esc(l.text)}</div></div></div>`).join('') || '<div class="small mute">Sin seguimientos.</div>'}</div>
     <div style="display:flex;gap:8px;margin-top:8px"><input id="lognew" placeholder="Agregar nota de avance" style="flex:1;min-height:44px;border-radius:10px;border:1px solid var(--line);background:var(--panel);padding:0 12px;font-size:16px"><button type="button" class="btn" id="logadd">Agregar</button></div>
     <div class="btns" style="margin-top:10px">${e.status === 'pendiente' ? '<button type="button" class="btn" id="startb">Marcar inicio</button>' : ''}${e.status !== 'concluida' ? '<button type="button" class="btn" id="doneb">Marcar conclusión</button>' : ''}</div>
   </fieldset>` : ''}
  </form>`;
  const foot = (e.id ? `<button class="btn d" id="delb">Eliminar</button><span class="sp"></span>` : '') + `<button class="btn" data-close="1">Cancelar</button><button class="btn p" id="saveb">Guardar</button>`;
  modal(e.id ? 'Editar evento' : 'Nuevo evento', body, foot, dlg => {
    const f = $('#ef', dlg);
    $$('[data-col]', dlg).forEach(b => b.onclick = () => { f.color.value = b.dataset.col; $$('[data-col]', dlg).forEach(x => x.classList.toggle('on', x === b)); });
    const collect = () => { const v = formData(f); return { ...e, ...v, id: e.id || uid(), remind: Number(v.remind) }; };
    $('#saveb', dlg).onclick = () => {
      if (!need(dlg, ['title', 'start'])) return; const n = collect();
      if (n.end && n.end < n.start) { toast('La conclusión no puede ser antes del inicio'); return; }
      if (n.status === 'curso' && !n.startedAt) n.startedAt = Date.now();
      if (n.status === 'concluida' && !n.doneAt) n.doneAt = Date.now();
      closeModal(); put('events', n); toast('Evento guardado');
    };
    if (e.id) {
      $('#delb', dlg).onclick = () => { closeModal(); const old = del('events', e.id); toast('Evento eliminado', () => put('events', old)); };
      $('#logadd', dlg).onclick = () => { const t = $('#lognew', dlg).value.trim(); if (!t) return; const n = collect(); n.log = [...(e.log || []), { at: Date.now(), text: t }]; put('events', n); evForm(n); };
      const sb = $('#startb', dlg); if (sb) sb.onclick = () => { const n = collect(); n.status = 'curso'; n.startedAt = Date.now(); n.log = [...(e.log || []), { at: Date.now(), text: 'Inicio' }]; put('events', n); evForm(n); };
      const db2 = $('#doneb', dlg); if (db2) db2.onclick = () => { const n = collect(); n.status = 'concluida'; n.doneAt = Date.now(); if (!n.startedAt) n.startedAt = n.doneAt; n.log = [...(e.log || []), { at: Date.now(), text: 'Concluida' }]; closeModal(); put('events', n); toast('Marcada como concluida'); };
    }
  });
}

function budgetForm(b = {}) {
  const body = `<p class="help">Elige una categoría y cuánto quieres gastar como máximo al mes. Te avisamos con color cuando te acerques o te pases.</p><form class="f" id="pf" onsubmit="return false"><label>Categoría<select name="cat">${opts(cats().map(c => [c.id, c.name]), b.cat)}</select></label><label>Tope mensual<input name="amount" type="number" step="0.01" value="${esc(b.amount || '')}" placeholder="0.00"></label></form>`;
  const foot = (b.id ? `<button class="btn d" id="delb">Eliminar</button><span class="sp"></span>` : '') + `<button class="btn" data-close="1">Cancelar</button><button class="btn p" id="saveb">Guardar</button>`;
  modal(b.id ? 'Editar presupuesto' : 'Nuevo presupuesto', body, foot, dlg => {
    const f = $('#pf', dlg);
    $('#saveb', dlg).onclick = () => { if (!need(dlg, ['amount'])) return; const v = formData(f); const ex = S.budgets.find(x => x.cat === v.cat && x.id !== b.id); const n = { id: ex?.id || b.id || uid(), cat: v.cat, amount: Number(v.amount) }; if (ex && b.id) del('budgets', b.id); closeModal(); put('budgets', n); };
    if (b.id) $('#delb', dlg).onclick = () => { closeModal(); del('budgets', b.id); };
  });
}

function learnBank(bankName, prod, level, network) {
  const list = banks().map(b => ({ ...b, cards: [...b.cards] }));
  let b = list.find(x => x.name.toLowerCase() === bankName.trim().toLowerCase()), changed = false;
  if (!b) { b = { id: 'b' + uid(), name: bankName.trim(), cards: [] }; list.push(b); changed = true; }
  if (prod && !b.cards.some(c => c.name.toLowerCase() === prod.trim().toLowerCase())) { b.cards.push({ name: prod.trim(), level: level || 'Clásica', network: network || '' }); changed = true; }
  if (changed) { S.settings.banks = list; saveLocal(); remote('settings__main', { kind: 'settings', item: S.settings }); toast('Se agregó al catálogo de bancos'); }
}
function banksForm(openId) {
  let list = banks().map(b => ({ ...b, cards: b.cards.map(c => ({ ...c })) })), q = '', open = openId || null;
  const inp = 'min-height:44px;border-radius:10px;border:1px solid var(--line);background:var(--panel);padding:0 10px;font-size:16px';
  const draw = dlg => {
    const shown = list.map((b, i) => [b, i]).filter(([b]) => !q || b.name.toLowerCase().includes(q) || b.cards.some(c => c.name.toLowerCase().includes(q)));
    $('#bkl', dlg).innerHTML = shown.map(([b, i]) => `<div class="card" style="padding:10px 12px;margin-bottom:8px">
      <div style="display:flex;gap:8px;align-items:center"><button type="button" class="x" data-tg="${i}" aria-label="Ver tarjetas" style="font-size:16px">${open === b.id ? '▾' : '▸'}</button><input value="${esc(b.name)}" data-b="${i}" data-f="name" maxlength="30" style="flex:1;${inp};font-weight:700" aria-label="Banco"><span class="chip">${b.cards.length}</span><button type="button" class="x" data-rmb="${i}" aria-label="Quitar banco">×</button></div>
      ${open === b.id ? `<div style="margin-top:10px;display:grid;gap:8px">${b.cards.map((c, j) => `<div class="bkrow"><input value="${esc(c.name)}" data-b="${i}" data-c="${j}" data-f="name" maxlength="40" style="${inp}" aria-label="Tarjeta"><select data-b="${i}" data-c="${j}" data-f="level" style="${inp}" aria-label="Tipo">${opts(withCur(cardTypes(), c.level).map(n => [n, n]), c.level)}</select><select data-b="${i}" data-c="${j}" data-f="network" style="${inp}" aria-label="Red">${opts([['', 'Red'], ...withCur(networks(), c.network).map(n => [n, n])], c.network)}</select><button type="button" class="x" data-rmc="${i}:${j}" aria-label="Quitar tarjeta">×</button></div>`).join('') || '<div class="small mute">Sin tarjetas.</div>'}<button type="button" class="btn sm" data-addc="${i}" style="justify-self:start">+ Tipo de tarjeta</button></div>` : ''}
    </div>`).join('') || '<div class="empty">Sin resultados.</div>';
  };
  modal('Bancos y tarjetas', `<p class="small mute" style="margin-top:0">Catálogo que aparece como sugerencia al dar de alta una tarjeta. Viene precargado con los bancos y tarjetas más comunes de México; puedes editarlo, quitar o agregar.</p>
    <div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap"><input type="search" id="bkq" placeholder="Buscar banco o tarjeta" style="flex:1 1 200px;${inp}" aria-label="Buscar"><button type="button" class="btn" id="bkadd">+ Banco</button></div><div id="bkl"></div>`,
    '<button class="btn" id="bkreset">Restablecer catálogo</button><span class="sp"></span><button class="btn" data-close="1">Cancelar</button><button class="btn p" id="saveb">Guardar</button>', dlg => {
    draw(dlg);
    $('#bkq', dlg).oninput = e => { q = e.target.value.trim().toLowerCase(); draw(dlg); };
    dlg.addEventListener('input', ev => { const t = ev.target, i = t.dataset.b; if (i == null) return; if (t.dataset.c != null) list[i].cards[t.dataset.c][t.dataset.f] = t.value; else list[i][t.dataset.f] = t.value; });
    dlg.addEventListener('change', ev => { const t = ev.target, i = t.dataset.b; if (i != null && t.dataset.c != null) list[i].cards[t.dataset.c][t.dataset.f] = t.value; });
    dlg.addEventListener('click', ev => {
      const d = ev.target.closest('button'); if (!d) return; const ds = d.dataset;
      if (ds.tg != null) { const id = list[ds.tg].id; open = open === id ? null : id; draw(dlg); }
      else if (ds.rmb != null) { list.splice(+ds.rmb, 1); draw(dlg); }
      else if (ds.rmc != null) { const [i, j] = ds.rmc.split(':').map(Number); list[i].cards.splice(j, 1); draw(dlg); }
      else if (ds.addc != null) { list[ds.addc].cards.push({ name: '', level: 'Clásica', network: '' }); draw(dlg); const ins = $$(`input[data-b="${ds.addc}"][data-c]`, dlg); ins[ins.length - 1]?.focus(); }
    });
    $('#bkadd', dlg).onclick = () => { const b = { id: 'b' + uid(), name: '', cards: [] }; list.unshift(b); open = b.id; q = ''; $('#bkq', dlg).value = ''; draw(dlg); $('input[data-b="0"][data-f=name]', dlg).focus(); };
    $('#bkreset', dlg).onclick = () => { list = BANKS0.map(b => ({ ...b, cards: b.cards.map(c => ({ ...c })) })); open = null; draw(dlg); toast('Catálogo restablecido; toca Guardar para conservarlo'); };
    $('#saveb', dlg).onclick = () => {
      const clean = list.filter(b => b.name.trim()).map(b => ({ ...b, name: b.name.trim(), cards: b.cards.filter(c => c.name.trim()).map(c => ({ ...c, name: c.name.trim() })) }));
      S.settings.banks = clean; closeModal(); saveSettings(); toast('Catálogo guardado');
    };
  });
}
const inpS = 'flex:1;min-width:0;min-height:44px;border-radius:10px;border:1px solid var(--line);background:var(--panel);color:var(--ink);padding:0 12px;font-size:16px';
function catsForm(kind = 'cats') {
  const inc = kind === 'incats', defs = inc ? INCATS : CATS;
  let list = (inc ? incats() : cats()).map(c => ({ ...c }));
  const used = id => S.txs.filter(t => t.cat === id).length + S.bills.filter(b => b.cat === id).length + S.budgets.filter(b => b.cat === id).length + S.recs.filter(r => r.cat === id).length;
  const draw = dlg => { $('#catl', dlg).innerHTML = list.map((c, i) => { const u = used(c.id); return `<div class="catrow"><input type="color" value="${esc(c.color)}" data-i="${i}" data-f="color" aria-label="Color"><input value="${esc(c.name)}" data-i="${i}" data-f="name" maxlength="30" style="${inpS}" placeholder="Nombre" aria-label="Nombre">${u ? `<span class="chip">${u} en uso</span>` : ''}<button type="button" class="x" data-rm="${i}" aria-label="Quitar">×</button></div>`; }).join('') || '<div class="empty">Sin categorías.</div>'; };
  modal(inc ? 'Categorías de ingreso' : 'Categorías de gasto', `<p class="help">${inc ? 'Se usan al registrar un ingreso y en tus ingresos fijos.' : 'Se usan al registrar gastos, en presupuestos y en reportes.'} Cambia el nombre o el color, agrega nuevas o quita las que no uses. Si quitas una que está en uso, esos registros quedan como “Sin categoría”.</p><div id="catl"></div><button type="button" class="btn" id="catadd">+ Categoría</button>`, '<button class="btn" id="catreset">Restablecer</button><span class="sp"></span><button class="btn" data-close="1">Cancelar</button><button class="btn p" id="saveb">Guardar</button>', dlg => {
    draw(dlg);
    dlg.addEventListener('input', ev => { const i = ev.target.dataset.i; if (i != null) list[i][ev.target.dataset.f] = ev.target.value; });
    dlg.addEventListener('click', ev => { const r = ev.target.closest('[data-rm]')?.dataset.rm; if (r == null) return; const c = list[+r], u = used(c.id); list.splice(+r, 1); draw(dlg); if (u) toast(`${c.name}: ${u} registros quedarán como “Sin categoría” al guardar`); });
    $('#catadd', dlg).onclick = () => { list.push({ id: (inc ? 'in_c' : 'c') + uid(), name: '', color: '#6c757d', ...(inc ? { income: true } : {}) }); draw(dlg); const ins = $$('#catl input[data-f=name]', dlg); ins[ins.length - 1]?.focus(); };
    $('#catreset', dlg).onclick = () => { list = defs.map(c => ({ ...c })); draw(dlg); toast('Lista restablecida; toca Guardar para conservarla'); };
    $('#saveb', dlg).onclick = () => { const clean = list.filter(c => c.name.trim()).map(c => ({ ...c, name: c.name.trim() })); if (!clean.length) return toast('Deja al menos una categoría'); S.settings[kind] = clean; closeModal(); saveSettings(); toast('Categorías guardadas'); };
  });
}
function listForm(key) {
  const cfg = { cardTypes: ['Tipos de tarjeta', CARD_TYPES, 'cardType', 'level', 'Clásica, Oro, Platino… Aparecen al dar de alta una tarjeta de crédito y en el catálogo de bancos.'], networks: ['Redes de tarjeta', NETWORKS, 'network', 'network', 'Visa, Mastercard… Aparecen al dar de alta una tarjeta de crédito y en el catálogo de bancos.'] }[key];
  if (!cfg) return; const [title, defs, accF, bankF, help] = cfg;
  let list = (S.settings[key] || defs).map(n => ({ n, o: n }));
  const used = n => S.accounts.filter(a => a[accF] === n).length;
  const draw = dlg => { $('#lfl', dlg).innerHTML = list.map((x, i) => { const u = x.o ? used(x.o) : 0; return `<div class="catrow"><input value="${esc(x.n)}" data-i="${i}" maxlength="30" style="${inpS}" placeholder="Nombre" aria-label="Nombre">${u ? `<span class="chip">${u} en uso</span>` : ''}<button type="button" class="x" data-rm="${i}" aria-label="Quitar">×</button></div>`; }).join('') || '<div class="empty">Lista vacía.</div>'; };
  modal(title, `<p class="help">${help} Si cambias un nombre, también se cambia en tus tarjetas.</p><div id="lfl"></div><button type="button" class="btn" id="lfadd">+ Agregar</button>`, '<button class="btn" id="lfreset">Restablecer</button><span class="sp"></span><button class="btn" data-close="1">Cancelar</button><button class="btn p" id="saveb">Guardar</button>', dlg => {
    draw(dlg);
    dlg.addEventListener('input', ev => { const i = ev.target.dataset.i; if (i != null) list[i].n = ev.target.value; });
    dlg.addEventListener('click', ev => { const r = ev.target.closest('[data-rm]')?.dataset.rm; if (r != null) { list.splice(+r, 1); draw(dlg); } });
    $('#lfadd', dlg).onclick = () => { list.push({ n: '', o: '' }); draw(dlg); const ins = $$('#lfl input', dlg); ins[ins.length - 1]?.focus(); };
    $('#lfreset', dlg).onclick = () => { list = defs.map(n => ({ n, o: n })); draw(dlg); toast('Lista restablecida; toca Guardar para conservarla'); };
    $('#saveb', dlg).onclick = () => {
      const clean = [...new Set(list.map(x => x.n.trim()).filter(Boolean))]; if (!clean.length) return toast('Deja al menos un elemento');
      const ren = list.filter(x => x.o && x.n.trim() && x.n.trim() !== x.o);
      for (const { n, o } of ren) {
        for (const a of S.accounts) if (a[accF] === o) { a[accF] = n.trim(); remote('accounts__' + a.id, { kind: 'accounts', item: a }); }
        if (S.settings.banks) for (const b of S.settings.banks) for (const c of b.cards) if (c[bankF] === o) c[bankF] = n.trim();
      }
      S.settings[key] = clean; closeModal(); saveSettings(); toast(title + ' guardado');
    };
  });
}

/* ---------- exportar ---------- */
function loadScript(src) { return new Promise((res, rej) => { if ($(`script[src="${src}"]`)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('No se pudo cargar ' + src)); document.head.appendChild(s); }); }
async function saveFile(filename, data, mime) {
  if (dl) {
    try { await dl.save({ filename, data }); toast('Archivo listo: ' + filename); }
    catch (e) { if (e && e.code === 'declined') return; if (e && e.code === 'host_unavailable') toast('Esta app no puede guardar archivos aquí; ábrela en el navegador.'); else toast('No se pudo descargar (' + (e && e.code || 'error') + ')'); }
    return;
  }
  if (inFrame) { toast('Las descargas no están disponibles en esta vista'); return; }
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
  // App en la pantalla de inicio del iPhone: la hoja de compartir deja guardar en Archivos; la descarga normal puede dejar la app atorada en la vista previa
  if (isIOS && !iosTab) {
    try { const file = new File([blob], filename, { type: mime }); if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; } }
    catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
const fileStamp = () => ymd(today());
async function exportPDF() {
  toast('Generando PDF…');
  try { await loadScript('vendor/jspdf.umd.min.js'); await loadScript('vendor/jspdf.plugin.autotable.min.js'); } catch (e) { toast(e.message); return; }
  EXPORTING = true; try {
  const r = repData(), { jsPDF } = window.jspdf, doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const accRGB = hexRGB(getComputedStyle(document.documentElement).getPropertyValue('--acc').trim()) || [214, 18, 126];
  const W = doc.internal.pageSize.getWidth();
  doc.setFillColor(19, 36, 46); doc.rect(0, 0, W, 86, 'F');
  doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(22); doc.text(S.settings.name || 'PixelWallet', 40, 44);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(12); doc.text('Reporte de ' + r.label + '  •  generado ' + fdate(today()), 40, 66);
  doc.setTextColor(20);
  const boxes = [['Ingresos', money(r.inc)], ['Gastos', money(r.out)], ['Balance', money(r.inc - r.out, true)], ['Pagos a tarjetas', money(r.pay)]];
  const bw = (W - 80 - 30) / 4;
  boxes.forEach(([k, v], i) => { const x = 40 + i * (bw + 10); doc.setFillColor(240, 242, 234); doc.roundedRect(x, 104, bw, 56, 6, 6, 'F'); doc.setFontSize(9); doc.setTextColor(90); doc.text(k, x + 10, 122); doc.setFontSize(14); doc.setTextColor(20); doc.setFont('helvetica', 'bold'); doc.text(v, x + 10, 146); doc.setFont('helvetica', 'normal'); });
  const head = { fillColor: accRGB, textColor: 255, fontStyle: 'bold' };
  doc.autoTable({ startY: 180, head: [['Categoría', 'Gasto', '%']], body: r.byCat.map(([id, v]) => [catById(id).name, money(v), (r.out ? v / r.out * 100 : 0).toFixed(1) + '%']), headStyles: head, columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } }, margin: { left: 40, right: 40 }, styles: { fontSize: 10 } });
  const cards = S.accounts.filter(isCredit);
  if (cards.length) doc.autoTable({ startY: doc.lastAutoTable.finalY + 20, head: [['Tarjeta', 'Deuda', 'Disponible', 'Corte', 'Límite de pago', 'Sin intereses', 'Mínimo']], body: cards.map(c => { const ci = cardInfo(c); return [c.name, money(ci.debt), money(ci.avail), fdateS(ci.nc), fdateS(ci.showDue), money(ci.pngi), money(ci.minRest)]; }), headStyles: head, margin: { left: 40, right: 40 }, styles: { fontSize: 9 }, columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' } } });
  const liq = S.accounts.filter(a => !isCredit(a));
  if (liq.length) doc.autoTable({ startY: doc.lastAutoTable.finalY + 20, head: [['Cuenta', 'Tipo', 'Saldo']], body: liq.map(a => [a.name, a.type === 'efectivo' ? 'Efectivo' : 'Débito', money(balance(a))]), headStyles: head, margin: { left: 40, right: 40 }, styles: { fontSize: 10 }, columnStyles: { 2: { halign: 'right' } } });
  doc.autoTable({ startY: doc.lastAutoTable.finalY + 20, head: [['Fecha', 'Tipo', 'Descripción', 'Categoría', 'Forma de pago', 'Monto']], body: r.txs.map(t => [fdate(t.date), typeName(t.kind || t.type), t.desc || '', t.cat ? catById(t.cat).name : '', [t.type === 'transfer' ? '' : METHODS[methodOf(t)] || '', acc(t.from)?.name || acc(t.to)?.name || ''].filter(Boolean).join(' • '), money(t.amount)]), headStyles: head, margin: { left: 40, right: 40 }, styles: { fontSize: 8.5 }, columnStyles: { 5: { halign: 'right' } } });
  const n = doc.internal.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(120); doc.text('Página ' + i + ' de ' + n, W - 40, doc.internal.pageSize.getHeight() - 20, { align: 'right' }); }
  EXPORTING = false;
  await saveFile('reporte-gastos-' + fileStamp() + '.pdf', doc.output('blob'), 'application/pdf');
  } finally { EXPORTING = false; }
}
function hexRGB(h) { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
async function exportXLSX() {
  toast('Generando Excel…');
  try { await loadScript(inFrame ? 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js' : 'vendor/xlsx.full.min.js'); } catch (e) { toast(e.message); return; }
  const r = repData(), X = window.XLSX, wb = X.utils.book_new();
  const sheet = (rows, widths) => { const ws = X.utils.aoa_to_sheet(rows); ws['!cols'] = widths.map(w => ({ wch: w })); return ws; };
  X.utils.book_append_sheet(wb, sheet([['Reporte', r.label], ['Ingresos', r.inc], ['Gastos', r.out], ['Balance', r.inc - r.out], ['Pagos a tarjetas', r.pay], [], ['Categoría', 'Gasto', '%'], ...r.byCat.map(([id, v]) => [catById(id).name, v, r.out ? +(v / r.out * 100).toFixed(1) : 0])], [26, 16, 8]), 'Resumen');
  X.utils.book_append_sheet(wb, sheet([['Fecha', 'Tipo', 'Descripción', 'Categoría', 'Forma de pago', 'Desde', 'Hacia', 'Plan de pago', 'Monto'], ...r.txs.map(t => [t.date, typeName(t.kind || t.type), t.desc || '', t.cat ? catById(t.cat).name : '', t.type === 'transfer' ? '' : METHODS[methodOf(t)] || '', acc(t.from)?.name || '', acc(t.to)?.name || '', planTxt(t) || 'Contado', Number(t.amount)])], [12, 16, 32, 18, 18, 18, 18, 6, 14]), 'Movimientos');
  X.utils.book_append_sheet(wb, sheet([['Tarjeta', 'Banco', 'Tipo', 'Red', 'Línea', 'Deuda', 'Disponible', 'Día de corte', 'Próximo corte', 'Fecha límite', 'Saldo al corte', 'Pago sin intereses', 'Pago mínimo', 'Tasa anual %', 'CAT %', 'MSI pendientes'], ...S.accounts.filter(isCredit).map(c => { const ci = cardInfo(c); return [c.name, c.bank || '', c.cardType || '', c.network || '', ci.line, ci.debt, ci.avail, c.cutDay, ymd(ci.nc), ymd(ci.showDue), ci.exig, ci.pngi, ci.minRest, c.rate || '', c.cat || '', ci.msiPend]; })], [18, 12, 12, 12, 12, 12, 12, 10, 12, 12, 12, 14, 12, 10, 8, 12]), 'Tarjetas');
  X.utils.book_append_sheet(wb, sheet([['Cuenta', 'Tipo', 'Saldo'], ...S.accounts.filter(a => !isCredit(a)).map(a => [a.name, a.type === 'efectivo' ? 'Efectivo' : 'Débito', balance(a)])], [24, 12, 14]), 'Cuentas');
  X.utils.book_append_sheet(wb, sheet([['Compromiso', 'Tipo', 'Monto', 'Día / fecha límite', 'Abonado', 'Resta'], ...S.bills.map(b => [b.name, b.kind === 'deuda' ? 'A abonos' : 'Mensual', Number(b.amount), b.kind === 'deuda' ? b.due || '' : 'Día ' + b.day, b.kind === 'deuda' ? billAbonos(b) : billPaidIn(b, today().getFullYear(), today().getMonth()), b.kind === 'deuda' ? Math.max(0, b.amount - billAbonos(b)) : ''])], [24, 12, 12, 16, 12, 12]), 'Compromisos');
  if (S.loans.length) X.utils.book_append_sheet(wb, sheet([['Quién', 'Concepto', 'Fecha', 'Monto', 'Te ha pagado', 'Te debe', 'Fecha de pago'], ...S.loans.map(l => [l.who, l.desc || '', l.date, Number(l.amount), loanPaid(l), loanRest(l), l.due || ''])], [20, 28, 12, 12, 12, 12, 14]), 'Me deben');
  X.utils.book_append_sheet(wb, sheet([['Título', 'Tipo', 'Estado', 'Inicio', 'Conclusión', 'Iniciada', 'Concluida', 'Seguimientos', 'Notas'], ...S.events.map(e => [e.title, EV_TYPES[e.type] || '', EV_STATUS[e.status] || '', e.start, e.end || '', e.startedAt ? new Date(e.startedAt).toLocaleString('es-MX') : '', e.doneAt ? new Date(e.doneAt).toLocaleString('es-MX') : '', (e.log || []).map(l => new Date(l.at).toLocaleDateString('es-MX') + ': ' + l.text).join(' | '), e.notes || ''])], [28, 12, 12, 12, 12, 18, 18, 40, 30]), 'Calendario');
  const buf = X.write(wb, { type: 'array', bookType: 'xlsx' });
  await saveFile('reporte-gastos-' + fileStamp() + '.xlsx', new Blob([buf]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
function exportICS() {
  const days = S.settings.alertDays && S.settings.alertDays.length ? S.settings.alertDays : [3];
  const d8 = d => ymd(d).replace(/-/g, ''); const escI = s => String(s).replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
  const alarms = list => list.map(n => `BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:Recordatorio\r\nTRIGGER:-P${n}D\r\nEND:VALARM`).join('\r\n');
  const evs = []; const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  for (const c of S.accounts.filter(isCredit)) {
    let cor = lastCorte(c);
    for (let i = 0; i < 12; i++) {
      const due = dueFor(c, cor);
      if (due >= today()) evs.push(`BEGIN:VEVENT\r\nUID:${c.id}-${d8(due)}@mis-gastos\r\nDTSTAMP:${stamp}\r\nDTSTART;VALUE=DATE:${d8(due)}\r\nDTEND;VALUE=DATE:${d8(addDays(due, 1))}\r\nSUMMARY:${escI('Pagar tarjeta ' + c.name)}\r\nDESCRIPTION:${escI('Fecha límite de pago. Corte del ' + fdate(cor) + '.')}\r\n${alarms(days)}\r\nEND:VEVENT`);
      cor = corteAfter(c, cor);
    }
  }
  for (const b of S.bills) {
    if (b.kind === 'deuda') { if (b.due) evs.push(`BEGIN:VEVENT\r\nUID:${b.id}@mis-gastos\r\nDTSTAMP:${stamp}\r\nDTSTART;VALUE=DATE:${b.due.replace(/-/g, '')}\r\nSUMMARY:${escI('Fecha límite: ' + b.name)}\r\n${alarms(days)}\r\nEND:VEVENT`); }
    else { const d = billNextDue(b); evs.push(`BEGIN:VEVENT\r\nUID:${b.id}@mis-gastos\r\nDTSTAMP:${stamp}\r\nDTSTART;VALUE=DATE:${d8(d)}\r\nRRULE:FREQ=MONTHLY;BYMONTHDAY=${Math.min(28, b.day)}\r\nSUMMARY:${escI('Pagar ' + b.name + ' ' + money(b.amount))}\r\n${alarms(days)}\r\nEND:VEVENT`); }
  }
  for (const e of S.events) { if (e.status === 'concluida') continue; const st = e.time ? `DTSTART:${e.start.replace(/-/g, '')}T${e.time.replace(':', '')}00` : `DTSTART;VALUE=DATE:${e.start.replace(/-/g, '')}`; evs.push(`BEGIN:VEVENT\r\nUID:${e.id}@mis-gastos\r\nDTSTAMP:${stamp}\r\n${st}\r\nSUMMARY:${escI(e.title)}\r\nDESCRIPTION:${escI((EV_TYPES[e.type] || '') + (e.end ? ' • conclusión ' + fdate(e.end) : '') + (e.notes ? '\n' + e.notes : ''))}\r\n${e.remind ? alarms([e.remind]) + '\r\n' : ''}END:VEVENT`); }
  if (!evs.length) { toast('No hay fechas para exportar todavía'); return; }
  saveFile('recordatorios-pagos.ics', `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//PixelWallet//ES\r\nCALSCALE:GREGORIAN\r\nX-WR-CALNAME:Pagos y tareas\r\n${evs.join('\r\n')}\r\nEND:VCALENDAR\r\n`, 'text/calendar');
}

/* ---------- datos de ejemplo ---------- */
function loadDemo() {
  const t0 = today(), y = t0.getFullYear(), m = t0.getMonth(), D = (dd, mo = 0) => ymd(dayIn(y, m + mo, dd)), past = (n) => ymd(addDays(t0, -n));
  const A = [
    { id: 'dm-ef', type: 'efectivo', name: 'Cartera', initial: 1800, color: '#0f9d8a' },
    { id: 'dm-deb', type: 'debito', name: 'Nómina', bank: 'Santander', last4: '4821', initial: 14250, color: '#c8102e' },
    { id: 'dm-c1', type: 'credito', name: 'BBVA Azul', product: 'Azul', bank: 'BBVA', network: 'Visa', cardType: 'Clásica', last4: '1093', limit: 35000, cutDay: ((t0.getDate() + 18) % 28) + 1, payDays: 20, minPctBal: 1.5, minPctLine: 1.25, rate: 54.5, cat: 72.3, lateFee: 450, annualFee: 790, initial: 6200, color: '#004481' },
    { id: 'dm-c2', type: 'credito', name: 'Banamex Oro', product: 'Oro', bank: 'Banamex', network: 'Mastercard', cardType: 'Oro', last4: '7710', limit: 60000, cutDay: ((t0.getDate() + 7) % 28) + 1, payDays: 20, minPctBal: 1.5, minPctLine: 1.25, rate: 46.9, cat: 61.8, lateFee: 400, annualFee: 1250, initial: 0, color: '#1d1f24' }
  ];
  const T = [
    ['ingreso', 18500, past(12), null, 'dm-deb', 'in_sueldo', 'Quincena'], ['ingreso', 18500, past(27), null, 'dm-deb', 'in_sueldo', 'Quincena'],
    ['gasto', 1450.8, past(1), 'dm-c1', null, 'super', 'Súper de la semana'], ['gasto', 320, past(2), 'dm-ef', null, 'comida', 'Tacos'], ['gasto', 899, past(4), 'dm-c2', null, 'gasolina', 'Gasolina'],
    ['gasto', 219, past(6), 'dm-c1', null, 'suscripciones', 'Streaming'], ['gasto', 12999, past(9), 'dm-c2', null, 'casayrenta', 'Refrigerador', 12], ['gasto', 650, past(10), 'dm-deb', null, 'salud', 'Farmacia'],
    ['gasto', 1180, past(14), 'dm-c1', null, 'ropa', 'Tenis'], ['gasto', 540, past(16), 'dm-ef', null, 'transporte', 'Uber y metro'], ['gasto', 2300, past(20), 'dm-c1', null, 'entretenimiento', 'Concierto'],
    ['pago', 3000, past(5), 'dm-deb', 'dm-c1', null, 'Pago BBVA'], ['transfer', 2000, past(3), 'dm-deb', 'dm-ef', null, 'Retiro cajero'], ['gasto', 780, past(35), 'dm-c1', null, 'comida', 'Cena'], ['gasto', 1600, past(40), 'dm-deb', null, 'servicios', 'Internet y luz', 0, 'transferencia']
  ].map(([type, amount, date, from, to, cat, desc, msi, method], i) => ({ id: 'dm-t' + i, ts: i, type, amount, date, from: from || undefined, to: to || undefined, cat: cat || undefined, desc, msi, method, demo: true }));
  const B = [
    { id: 'dm-b1', kind: 'mensual', name: 'Renta', amount: 8500, day: Math.min(28, t0.getDate() + 4), cat: 'casayrenta', demo: true },
    { id: 'dm-b2', kind: 'mensual', name: 'Internet', amount: 499, day: Math.min(28, t0.getDate() + 9), cat: 'servicios', demo: true },
    { id: 'dm-b3', kind: 'deuda', name: 'Préstamo de mi hermano', amount: 6000, due: D(15, 2), who: 'Luis', cat: 'otros', demo: true }
  ];
  T.forEach(x => { if (x.desc === 'Retiro cajero') { x.kind = 'retiro'; x.desc = ''; } });
  T.push({ id: 'dm-ta', ts: 99, type: 'abono', amount: 1500, date: past(8), from: 'dm-deb', billId: 'dm-b3', cat: 'otros', desc: 'Abono préstamo', demo: true });
  const E = [
    { id: 'dm-e1', title: 'Declaración anual SAT', type: 'tarea', status: 'curso', start: past(3), end: ymd(addDays(t0, 6)), color: '#d50000', remind: 3, startedAt: Date.now() - 3 * 864e5, log: [{ at: Date.now() - 3 * 864e5, text: 'Inicio' }, { at: Date.now() - 864e5, text: 'Ya tengo las facturas' }], demo: true },
    { id: 'dm-e2', title: 'Cita con asesor', type: 'actividad', status: 'pendiente', start: ymd(addDays(t0, 2)), time: '10:30', color: '#1a73e8', remind: 1, log: [], demo: true },
    { id: 'dm-e3', title: 'Cotizar seguro del auto', type: 'seguimiento', status: 'pendiente', start: ymd(addDays(t0, 1)), end: ymd(addDays(t0, 12)), color: '#0b8043', remind: 1, log: [], demo: true },
    { id: 'dm-e4', title: 'Ejercicio', type: 'actividad', status: 'pendiente', start: ymd(t0), time: '07:00', color: '#f4511e', remind: 0, log: [], demo: true }
  ];
  const P = [{ id: 'dm-p1', cat: 'comida', amount: 3000, demo: true }, { id: 'dm-p2', cat: 'super', amount: 5000, demo: true }, { id: 'dm-p3', cat: 'entretenimiento', amount: 1500, demo: true }];
  const LN = [{ id: 'dm-l1', ts: 1, who: 'Luis', amount: 1200, date: past(11), due: ymd(addDays(t0, 5)), desc: 'Para la llanta', pays: [{ id: 'dm-lp1', date: past(3), amount: 400 }], demo: true }, { id: 'dm-l2', ts: 2, who: 'Ana', amount: 350, date: past(7), due: '', desc: 'Cena', pays: [], split: true, demo: true }];
  T.push({ id: 'dm-tl1', ts: 100, type: 'transfer', kind: 'prestamo', loanId: 'dm-l1', amount: 1200, date: past(11), from: 'dm-deb', demo: true }, { id: 'dm-tl2', ts: 101, type: 'transfer', kind: 'cobro', loanId: 'dm-l1', payId: 'dm-lp1', amount: 400, date: past(3), to: 'dm-ef', demo: true }, { id: 'dm-tl3', ts: 102, type: 'transfer', kind: 'prestamo', loanId: 'dm-l2', splitId: 'dm-s1', amount: 350, date: past(7), from: 'dm-c1', demo: true }, { id: 'dm-tl4', ts: 103, type: 'gasto', splitId: 'dm-s1', amount: 350, date: past(7), from: 'dm-c1', method: 'credito', cat: 'comida', desc: 'Cena', demo: true });
  for (const l of LN) put('loans', l);
  for (const a of A) put('accounts', { ...a, demo: true }); for (const t of T) put('txs', t); for (const b of B) put('bills', b); for (const e of E) put('events', e); for (const p of P) put('budgets', p);
  location.hash = '#inicio'; toast('Datos de ejemplo cargados');
}
function clearDemo() { for (const k of KINDS) for (const it of S[k].filter(x => x.demo)) del(k, it.id); toast('Datos de ejemplo borrados'); }

/* ---------- seguridad: pantalla de acceso, bloqueo y ajustes ---------- */
const lockSvg = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>';
const eyeSvg = off => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>${off ? '<path d="M3 3l18 18"/>' : ''}</svg>`;
const brandHTML = name => `<div class="brand"><img src="icons/cartera.png" alt="" width="92" height="92"><b>${esc(name)}</b><span>Tus gastos, tarjetas y pagos en orden</span></div>`;
function readFails() { try { return JSON.parse(localStorage.getItem(LSF) || '{"n":0,"until":0}'); } catch (e) { return { n: 0, until: 0 }; } }
function writeFails(f) { try { localStorage.setItem(LSF, JSON.stringify(f)); } catch (e) {} }
const inp = (name, label, type = 'text', extra = '') => `<label>${label}<input name="${name}" type="${type}" ${extra}></label>`;
const pwField = (name, label, ac) => `<label>${label}<span class="pw"><input name="${name}" type="password" autocomplete="${ac}"><button type="button" class="pwt" aria-label="Mostrar contraseña">${eyeSvg(false)}</button></span></label>`;
function bindPw(root) { $$('.pwt', root).forEach(b => b.onclick = () => { const i = b.previousElementSibling; const show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.innerHTML = eyeSvg(show); b.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña'); }); }
function showLock(mode = 'login') {
  closeModal(); document.body.classList.add('locked');
  let el = $('#lock'); if (!el) { el = document.createElement('div'); el.id = 'lock'; document.body.appendChild(el); }
  const rec = mode === 'recover';
  el.innerHTML = `<div class="lockwrap">${brandHTML(S.settings.name || 'PixelWallet')}<div class="lockbox"><div class="lockhd"><h2>${rec ? 'Recuperar acceso' : 'Inicia sesión'}</h2><p>${rec ? 'Recupera tu acceso con el código que guardaste al activar la seguridad.' : 'Tus datos están cifrados. Entra para verlos.'}</p></div>
  <form class="f" id="lockf" autocomplete="on" style="grid-template-columns:minmax(0,1fr)">
   ${rec ? inp('code', 'Código de recuperación', 'text', 'autocomplete="off" autocapitalize="characters" placeholder="XXXXX-XXXXX-XXXXX-XXXXX"') + pwField('p1', 'Nueva contraseña', 'new-password') + pwField('p2', 'Confirmar contraseña', 'new-password')
         : inp('user', 'Usuario', 'text', 'autocomplete="username" autocapitalize="none" spellcheck="false"') + pwField('pass', 'Contraseña', 'current-password')}
   <p class="lockerr" id="lockerr" role="alert"></p>
   <button class="btn p" type="submit" id="lockgo" style="width:100%">${rec ? 'Cambiar contraseña y entrar' : 'Entrar'}</button>
   <button class="btn" type="button" id="lockalt" style="width:100%;border:0;background:none;color:var(--acc)">${rec ? 'Volver a iniciar sesión' : 'Olvidé mi contraseña'}</button>
  </form></div></div>`;
  bindPw(el);
  const f = $('#lockf', el), err = $('#lockerr', el), go = $('#lockgo', el);
  $('#lockalt', el).onclick = () => showLock(rec ? 'login' : 'recover');
  setTimeout(() => { const first = $('input', f); first && first.focus(); }, 50);
  f.onsubmit = async e => {
    e.preventDefault(); err.textContent = '';
    const fl = readFails();
    if (Date.now() < fl.until) { err.textContent = 'Demasiados intentos. Espera ' + Math.ceil((fl.until - Date.now()) / 1000) + ' segundos.'; return; }
    go.disabled = true; go.textContent = 'Verificando…';
    try {
      let raw;
      if (rec) {
        const v = formData(f); const pp = passProblem(v.p1); if (pp) throw new Error(pp); if (v.p1 !== v.p2) throw new Error('Las contraseñas no coinciden');
        try { raw = await unwrapRaw(VA.sec.wr, normCode(v.code)); } catch (x) { throw new Error('bad'); }
        VA.sec = { ...VA.sec, wp: await wrapRaw(raw, v.p1) };
      } else {
        const v = formData(f);
        if (v.user.trim().toLowerCase() !== String(VA.sec.user).toLowerCase()) throw new Error('bad');
        try { raw = await unwrapRaw(VA.sec.wp, $('[name=pass]', f).value); } catch (x) { throw new Error('bad'); }
      }
      VA.key = await dataKey(raw); if (rec) await nube.newPass($('[name=p1]', f).value, raw); raw.fill(0);
      writeFails({ n: 0, until: 0 });
      await loadUnlocked();
      if (rec) { remote('pub__main', { kind: 'pub', item: pubItem() }); saveLocal(); toast('Contraseña cambiada'); }
    } catch (x) {
      if (x.message !== 'bad') { err.textContent = x.message; }
      else { const n = fl.n + 1; writeFails({ n, until: n >= 5 ? Date.now() + 30000 * 2 ** (n - 5) : 0 }); err.textContent = (rec ? 'Código incorrecto.' : 'Usuario o contraseña incorrectos.') + (n >= 5 ? ' Por seguridad espera ' + 30 * 2 ** (n - 5) + ' segundos.' : n >= 3 ? ' Te quedan ' + (5 - n) + ' intentos antes de una espera.' : ''); }
      go.disabled = false; go.textContent = rec ? 'Cambiar contraseña y entrar' : 'Entrar';
    }
  };
}
async function loadUnlocked() {
  let j = null;
  if (db) { const snap = await fetchDocs(); if (snap) { const r = await docsToData(snap.docs || []); j = r.j; for (const [k, it] of r.plain) remote(k === 'settings' ? 'settings__main' : k + '__' + it.id, { kind: k, item: it }); } }
  if (!j) { const e = JSON.parse(localStorage.getItem(LSV) || 'null'); if (e) j = await decJSON(VA.key, e); }
  if (j) applyData(j);
  document.body.classList.remove('locked'); const el = $('#lock'); if (el) el.remove();
  view = 'inicio'; VUNLOCK = 0; if (location.hash && location.hash !== '#inicio') history.replaceState(null, '', '#inicio');
  applyTheme(); render(); bump(); sessSave(true); flush(); window.scrollTo(0, 0); runAuto(); notifyDue(); autoSnapshot(); nube.start(); avisos.changed();
}
async function lockNow() {
  if (!VA.sec || !VA.key) return;
  closeModal(); await waitFlush();
  clearTimeout(lsT); try { localStorage.setItem(LSV, JSON.stringify(await encJSON(VA.key, S))); } catch (e) {}
  VA.key = null; VUNLOCK = 0; clearTimeout(idleT); sessClear();
  const keep = Object.fromEntries(PUBK.map(k => [k, S.settings[k]]));
  applyData({ settings: keep }); render(); showLock();
}
/* Sesión del dispositivo: guarda la llave de datos (no exportable, no se puede leer como texto) en IndexedDB
   para no pedir la contraseña al recargar o actualizar. Respeta el bloqueo automático y se borra al bloquear. */
function sessIDB(mode, fn) {
  return new Promise(res => {
    try {
      const r = indexedDB.open('cg-sesion', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('s');
      r.onerror = () => res(null);
      r.onsuccess = () => { const d = r.result; try { const tx = d.transaction('s', mode), q = fn(tx.objectStore('s')); tx.oncomplete = () => { d.close(); res(q && q.result); }; tx.onerror = tx.onabort = () => { d.close(); res(null); }; } catch (e) { d.close(); res(null); } };
    } catch (e) { res(null); }
  });
}
function idbDo(name, mode, fn) {
  return new Promise(res => {
    try {
      const r = indexedDB.open(name, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('s');
      r.onerror = () => res(null);
      r.onsuccess = () => { const d = r.result; try { const tx = d.transaction('s', mode), q = fn(tx.objectStore('s')); tx.oncomplete = () => { d.close(); res(q && q.result); }; tx.onerror = tx.onabort = () => { d.close(); res(null); }; } catch (e) { d.close(); res(null); } };
    } catch (e) { res(null); }
  });
}
/* Fotos de tickets: reducidas a ~1100 px y guardadas en IndexedDB de este dispositivo (cifradas si hay seguridad) */
async function shrinkImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, 1100 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.62);
  } finally { URL.revokeObjectURL(url); }
}
async function photoPut(id, data) { const v = VA.sec && VA.key ? { enc: await encJSON(VA.key, data) } : { d: data }; return idbDo('cg-fotos', 'readwrite', st => st.put(v, id)); }
async function photoGet(id) {
  const v = await idbDo('cg-fotos', 'readonly', st => st.get(id)); if (!v) return null;
  if (v.d) { if (VA.sec && VA.key) photoPut(id, v.d); return v.d; }
  if (v.enc && VA.key) { try { return await decJSON(VA.key, v.enc); } catch (e) {} }
  return null;
}
const photoDel = id => idbDo('cg-fotos', 'readwrite', st => st.delete(id));
/* Movimientos automáticos: pagos mensuales marcados como automáticos e ingresos fijos */
function autoDates(days, since) {
  const out = [], t0 = today(), s = parse(since || ymd(t0)), from = ymd(s), to = ymd(t0);
  let y = s.getFullYear(), m = s.getMonth();
  for (let i = 0; i < 24 && (y < t0.getFullYear() || (y === t0.getFullYear() && m <= t0.getMonth())); i++) {
    for (const d of [...new Set(days.map(Number).filter(Boolean))]) { const k = ymd(dayIn(y, m, d)); if (k >= from && k <= to) out.push(k); }
    if (++m > 11) { m = 0; y++; }
  }
  return out;
}
let autoBusy = false;
function runAuto() {
  if (autoBusy || isLocked() || !S.accounts.length) return; autoBusy = true;
  try {
    const made = [], has = key => S.txs.some(t => t.autoKey === key);
    for (const b of S.bills) {
      if (b.kind === 'deuda' || !b.auto) continue; const a = acc(b.autoAcc); if (!a) continue;
      for (const d of autoDates([Number(b.day) || 1], b.autoSince)) {
        const key = b.id + '|' + d; if (has(key)) continue;
        const pd = parse(d); if (billPaidIn(b, pd.getFullYear(), pd.getMonth()) >= Number(b.amount) - 0.5) continue;
        made.push({ id: uid(), ts: Date.now(), type: 'abono', amount: Number(b.amount), date: d, from: a.id, method: a.type === 'credito' ? 'credito' : a.type === 'efectivo' ? 'efectivo' : 'debito', billId: b.id, cat: b.cat, desc: b.name, autoKey: key });
      }
    }
    for (const r of S.recs) {
      if (r.auto === false) continue; const a = acc(r.acct); if (!a) continue;
      for (const d of autoDates(r.days || [1], r.since)) { const key = r.id + '|' + d; if (has(key)) continue; made.push({ id: uid(), ts: Date.now(), type: 'ingreso', amount: Number(r.amount), date: d, to: a.id, method: a.type === 'efectivo' ? 'efectivo' : 'transferencia', cat: r.cat || 'in_sueldo', desc: r.name, autoKey: key, recId: r.id }); }
    }
    if (made.length) {
      for (const n of made) { S.txs.push(n); remote('txs__' + n.id, { kind: 'txs', item: n }); }
      saveLocal(); render(); toast(made.length === 1 ? 'Se registró 1 movimiento automático: ' + made[0].desc : 'Se registraron ' + made.length + ' movimientos automáticos');
    }
  } finally { autoBusy = false; }
}
/* Respaldos: copia diaria automática en el teléfono (últimos 7 días) y compartir a Drive, correo o WhatsApp */
async function backupBody() { return VA.sec && VA.key ? JSON.stringify({ app: 'mis-gastos', vault: 1, sec: { v: 1, user: VA.sec.user, wp: VA.sec.wp, wr: VA.sec.wr }, enc: await encJSON(VA.key, S) }) : JSON.stringify(S, null, 1); }
async function autoSnapshot() {
  if (inFrame || isLocked() || !S.txs.length) return;
  const k = ymd(today()), keys = (await idbDo('cg-respaldos', 'readonly', st => st.getAllKeys())) || [];
  if (keys.includes(k)) return;
  const body = await backupBody();
  await idbDo('cg-respaldos', 'readwrite', st => st.put({ at: Date.now(), v: APP_VERSION, body }, k));
  if (view === 'ajustes') render();
  const old = keys.filter(x => x !== k).sort().reverse().slice(6);
  for (const o of old) await idbDo('cg-respaldos', 'readwrite', st => st.delete(o));
}
async function snapList() { return ((await idbDo('cg-respaldos', 'readonly', st => st.getAllKeys())) || []).sort().reverse(); }
async function shareBackup() {
  const name = 'respaldo-pixelwallet-' + fileStamp() + '.json', body = await backupBody();
  try {
    const file = new File([body], name, { type: 'application/json' });
    if (!inFrame && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Respaldo PixelWallet', text: 'Respaldo de PixelWallet del ' + fdate(today()) }); S.settings.lastBackup = Date.now(); saveSettings(); toast('Respaldo enviado'); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  await saveFile(name, body, 'application/json'); S.settings.lastBackup = Date.now(); saveSettings();
}
let sessAt = 0;
function sessSave(force) { if (!VA.sec || !VA.key) return; const now = Date.now(); if (!force && now - sessAt < 15000) return; sessAt = now; return sessIDB('readwrite', st => st.put({ key: VA.key, at: now, user: VA.sec.user }, 'k')); }
function sessClear() { sessAt = 0; return sessIDB('readwrite', st => st.delete('k')); }
async function sessResume() {
  if (!VA.sec || VA.key) return false;
  const r = await sessIDB('readonly', st => st.get('k'));
  if (!r || !r.key || !VA.sec || VA.key || String(r.user).toLowerCase() !== String(VA.sec.user).toLowerCase()) return false;
  const m = Number(S.settings.lockMin ?? 5);
  if (m > 0 && Date.now() - r.at > m * 60000) { sessClear(); return false; }
  try { VA.key = r.key; await loadUnlocked(); return true; } catch (e) { VA.key = null; sessClear(); showLock(); return false; }
}
let idleT, hiddenAt = 0;
function bump() { clearTimeout(idleT); if (!VA.sec || !VA.key) return; sessSave(); const m = Number(S.settings.lockMin ?? 5); if (m > 0) idleT = setTimeout(lockNow, m * 60000); }
['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => document.addEventListener(ev, bump, { passive: true }));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); sessSave(true); if (S.settings.hideAmounts || VA.sec) document.body.classList.add('priv'); }
  else { document.body.classList.remove('priv'); const m = Number(S.settings.lockMin ?? 5); if (VA.sec && VA.key && m > 0 && Date.now() - hiddenAt > m * 60000) lockNow(); }
});
function recoveryModal(code) {
  modal('Guarda tu código de recuperación', `<p class="help">Si olvidas tu contraseña, este código es la <b>única</b> forma de entrar. Nadie más lo tiene, ni siquiera Claude. Guárdalo en un lugar seguro (por ejemplo en tu gestor de contraseñas o escrito en papel).</p>
    <div class="code" id="rcode">${esc(code)}</div>
    <div class="btns" style="justify-content:center;margin:12px 0"><button class="btn" id="rcopy">Copiar</button><button class="btn" id="rdl">Descargar .txt</button></div>
    <label class="chk"><input type="checkbox" id="rok"> Ya lo guardé en un lugar seguro</label>`,
    '<button class="btn p" id="rdone" disabled>Listo</button>', dlg => {
      $('#rcopy', dlg).onclick = async () => { try { await navigator.clipboard.writeText(code); toast('Código copiado'); } catch (e) { toast('No se pudo copiar; anótalo a mano'); } };
      $('#rdl', dlg).onclick = () => saveFile('codigo-recuperacion-pixelwallet.txt', 'Código de recuperación de PixelWallet\n' + code + '\nUsuario: ' + VA.sec.user + '\n', 'text/plain');
      $('#rok', dlg).onchange = e => { $('#rdone', dlg).disabled = !e.target.checked; };
      $('#rdone', dlg).onclick = closeModal;
      $('#modal .ov').onclick = null; $$('#modal [data-close]').forEach(x => x.removeAttribute('data-close'));
      $('#modal .x').style.display = 'none';
    });
}
function secForm(mode) {
  if (!cryptoOK) { toast('Tu navegador no permite cifrar datos aquí'); return; }
  const titles = { on: 'Activar usuario y contraseña', change: 'Cambiar usuario o contraseña', code: 'Nuevo código de recuperación', off: 'Desactivar la seguridad' };
  const helps = {
    on: 'Al activarla, todos tus datos se cifran con tu contraseña antes de guardarse. Sin la contraseña (o el código de recuperación que te daremos) no se pueden leer.',
    change: 'Escribe tu contraseña actual y la nueva. Tus datos siguen cifrados; solo cambia la llave para abrirlos.',
    code: 'Se genera un código nuevo y el anterior deja de servir.',
    off: 'Tus datos dejarán de estar cifrados y la app abrirá sin pedir contraseña.'
  };
  let body = `<p class="help">${helps[mode]}</p><form class="f" id="sf" onsubmit="return false" style="grid-template-columns:minmax(0,1fr)">`;
  if (mode === 'on' || mode === 'change') body += inp('user', 'Usuario', 'text', `autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="40" value="${esc(VA.sec ? VA.sec.user : '')}"`);
  if (mode !== 'on') body += pwField('cur', 'Contraseña actual', 'current-password');
  if (mode === 'on' || mode === 'change') body += pwField('p1', 'Nueva contraseña', 'new-password') + '<span class="small mute" id="pmeter" style="margin:-6px 0 12px">Mínimo 8 caracteres, con letras y números.</span>' + pwField('p2', 'Confirmar contraseña', 'new-password');
  body += '<p class="lockerr" id="serr" role="alert"></p></form>';
  modal(titles[mode], body, `<button class="btn" data-close="1">Cancelar</button><button class="btn p ${mode === 'off' ? 'd' : ''}" id="sgo" ${mode === 'off' ? 'style="background:var(--bad);border-color:var(--bad);color:#fff"' : ''}>${mode === 'off' ? 'Desactivar' : mode === 'code' ? 'Generar código' : 'Guardar'}</button>`, dlg => {
    bindPw(dlg); const f = $('#sf', dlg), err = $('#serr', dlg), go = $('#sgo', dlg);
    const p1 = $('[name=p1]', f); if (p1) p1.oninput = () => { const pr = passProblem(p1.value); const m = $('#pmeter', f); m.textContent = p1.value ? (pr || (p1.value.length >= 12 && /[^A-Za-z0-9]/.test(p1.value) ? 'Contraseña fuerte' : 'Contraseña aceptable; más larga y con símbolos es mejor')) : 'Mínimo 8 caracteres, con letras y números.'; m.style.color = p1.value ? (pr ? 'var(--bad)' : 'var(--ok)') : ''; };
    go.onclick = async () => {
      err.textContent = ''; const v = formData(f); const pv = n => ($(`[name=${n}]`, f) || {}).value || '';
      try {
        if (v.user !== undefined && !v.user.trim()) throw new Error('Escribe un usuario');
        if (mode === 'on' || mode === 'change') { const pr = passProblem(pv('p1')); if (pr) throw new Error(pr); if (pv('p1') !== pv('p2')) throw new Error('Las contraseñas no coinciden'); }
        go.disabled = true; go.textContent = 'Procesando…';
        let raw;
        if (mode !== 'on') { try { raw = await unwrapRaw(VA.sec.wp, pv('cur')); } catch (x) { throw new Error('La contraseña actual no es correcta'); } }
        if (mode === 'on') {
          raw = rnd(32); const code = newRecoveryCode();
          VA.sec = { v: 1, user: v.user.trim(), wp: await wrapRaw(raw, pv('p1')), wr: await wrapRaw(raw, normCode(code)) };
          VA.key = await dataKey(raw); await nube.newPass(pv('p1'), raw); raw.fill(0);
          writeAll(); try { localStorage.removeItem(LS); } catch (e) {}
          render(); bump(); recoveryModal(code); return;
        }
        if (mode === 'change') { VA.sec = { ...VA.sec, user: v.user.trim(), wp: await wrapRaw(raw, pv('p1')) }; await nube.newPass(pv('p1'), raw); raw.fill(0); remote('pub__main', { kind: 'pub', item: pubItem() }); saveLocal(); sessSave(true); closeModal(); render(); toast('Datos de acceso actualizados'); return; }
        if (mode === 'code') { const code = newRecoveryCode(); VA.sec = { ...VA.sec, wr: await wrapRaw(raw, normCode(code)) }; await nube.newPass('', raw); raw.fill(0); remote('pub__main', { kind: 'pub', item: pubItem() }); saveLocal(); recoveryModal(code); return; }
        if (mode === 'off' && S.vault.length) { raw.fill(0); throw new Error('Tienes ' + S.vault.length + ' contraseñas guardadas. Bórralas primero para desactivar el cifrado.'); }
        if (mode === 'off') { raw.fill(0); await nube.beforeSecOff(); VA.sec = null; VA.key = null; clearTimeout(idleT); sessClear(); writeAll(); try { localStorage.removeItem(LSV); } catch (e) {} closeModal(); render(); toast('Seguridad desactivada'); }
      } catch (x) { err.textContent = x.message; go.disabled = false; go.textContent = mode === 'off' ? 'Desactivar' : mode === 'code' ? 'Generar código' : 'Guardar'; }
    };
  });
}
async function backupData() {
  await saveFile('respaldo-pixelwallet-' + fileStamp() + '.json', await backupBody(), 'application/json');
  if (!inFrame) { S.settings.lastBackup = Date.now(); saveSettings(); }
}
async function snapRestore(k) {
  const r = await idbDo('cg-respaldos', 'readonly', st => st.get(k)); if (!r || !r.body) { toast('No se encontró esa copia'); return; }
  ask('Recuperar copia del ' + fdate(k), 'Tus datos regresarán a como estaban ese día. Lo que capturaste después se reemplaza.', 'Recuperar', () => restoreFile(JSON.parse(r.body)));
}
function replaceData(j, own) {
  for (const k of KINDS) for (const it of [...S[k]]) del(k, it.id);
  const keepPub = Object.fromEntries(PUBK.map(k => [k, S.settings[k]])), lock = S.settings.lockMin;
  // teléfono sin contraseña: se queda con la del respaldo, para no guardar sin cifrar lo que venía cifrado
  if (own) { VA.sec = own.sec; VA.key = own.key; }
  applyData(j); if (VA.sec && !own) { Object.assign(S.settings, keepPub); S.settings.lockMin = lock; }
  writeAll(); applyTheme(); render(); toast('Respaldo restaurado');
}
async function openBackup(j, secret) { // contraseña o código de recuperación
  let raw; try { raw = await unwrapRaw(j.sec.wp, secret); } catch (x) { raw = await unwrapRaw(j.sec.wr, normCode(secret)); }
  const key = await dataKey(raw); raw.fill(0); return { data: await decJSON(key, j.enc), key };
}
function useBackup(j, o) { closeModal(); replaceData(o.data, VA.sec ? null : { sec: j.sec, key: o.key }); bump(); sessSave(true); nube.start(); }
function restoreFile(j) {
  if (j && j.vault) {
    modal('Respaldo cifrado', '<p class="help">Este respaldo está protegido. Escribe la contraseña que tenías cuando se hizo, o tu código de recuperación.' + (VA.sec ? '' : ' Después, este teléfono pedirá ese mismo usuario y contraseña.') + '</p><form class="f" id="rf" onsubmit="return false" style="grid-template-columns:minmax(0,1fr)">' + pwField('pass', 'Contraseña o código de recuperación', 'current-password') + '<p class="lockerr" id="rerr"></p></form>', '<button class="btn" data-close="1">Cancelar</button><button class="btn p" id="rgo">Restaurar</button>', dlg => {
      bindPw(dlg);
      $('#rgo', dlg).onclick = async () => {
        try { useBackup(j, await openBackup(j, $('[name=pass]', dlg).value)); }
        catch (e) { $('#rerr', dlg).textContent = 'Contraseña o código incorrecto'; }
      };
    });
    return;
  }
  if (!j || !Array.isArray(j.txs)) { toast('El archivo no es un respaldo válido'); return; }
  ask('Restaurar respaldo', 'Se reemplazarán tus datos actuales por los del archivo.', 'Restaurar', () => replaceData(j));
}
function secCard() {
  const st = S.settings, on = !!VA.sec;
  return `<div class="card sect"><h3>Seguridad ${on ? '<span class="chip ok">Activada</span>' : '<span class="chip warn">Sin contraseña</span>'}</h3>
   <div class="setrow"><div><b>Usuario y contraseña</b><span class="small mute">${on ? 'La app pide el usuario «' + esc(VA.sec.user) + '» y contraseña al abrir. Tus datos se guardan cifrados.' : 'Pide usuario y contraseña al abrir la app y cifra todos tus datos.'}</span></div>${on ? '<div class="btns"><button class="btn" data-act="sec-change">Cambiar</button><button class="btn" data-act="lock">Bloquear ahora</button></div>' : `<button class="btn p" data-act="sec-on" ${cryptoOK ? '' : 'disabled'}>Activar</button>`}</div>
   ${on ? `<div class="setrow"><div><b>Bloqueo automático</b><span class="small mute">Se bloquea si no la usas o si sales de la app por este tiempo. Mientras no pase ese tiempo, recargar o actualizar no cierra tu sesión.</span></div><div class="seg">${[[1, '1 min'], [5, '5 min'], [15, '15 min'], [30, '30 min'], [60, '1 hora'], [0, 'Nunca']].map(([v, n]) => `<button class="${Number(st.lockMin ?? 5) === v ? 'on' : ''}" data-act="set" data-k="lockMin" data-v="${v}">${n}</button>`).join('')}</div></div>
   <div class="setrow"><div><b>Código de autenticador (2 pasos)</b><span class="small mute">${st.totp ? 'Activado. Ver o copiar contraseñas acepta el código de 6 dígitos de tu app.' : 'Usa Google Authenticator u otra app para confirmar con un código de 6 dígitos al ver tus contraseñas.'}</span></div>${st.totp ? '<button class="btn" data-act="totp-off">Quitar</button>' : '<button class="btn p" data-act="totp-on">Activar</button>'}</div>
   <div class="setrow"><div><b>Código de recuperación</b><span class="small mute">Sirve para entrar si olvidas tu contraseña.</span></div><button class="btn" data-act="sec-code">Generar uno nuevo</button></div>` : ''}
   <div class="setrow"><div><b>Ocultar importes</b><span class="small mute">Muestra ***** en lugar de saldos y montos. También con el botón del ojo arriba.</span></div><div class="seg">${[[false, 'Mostrar'], [true, 'Ocultar']].map(([v, n]) => `<button class="${!!st.hideAmounts === v ? 'on' : ''}" data-act="set" data-k="hideAmounts" data-v="${v}">${n}</button>`).join('')}</div></div>
   ${on ? '<div class="setrow"><div><b>Desactivar la seguridad</b><span class="small mute">Quita la contraseña y el cifrado.</span></div><button class="btn d" data-act="sec-off">Desactivar</button></div>' : ''}
   <details class="small mute" style="margin-top:10px"><summary style="cursor:pointer;font-weight:700;color:var(--ink);min-height:32px">Cómo te protege</summary><ul style="margin:8px 0 0;padding-left:20px">
    <li>Solo tu cuenta de Claude puede abrir esta app y tus datos están en un espacio privado de tu cuenta.</li>
    <li>Con la contraseña activada, todo se cifra con AES-256 en tu dispositivo antes de guardarse; la contraseña nunca se guarda, solo se usa para derivar la llave (PBKDF2 con 600,000 vueltas).</li>
    <li>Después de 5 intentos fallidos la app espera 30 segundos, y el tiempo se duplica con cada fallo.</li>
    <li>Se bloquea sola por inactividad y oculta el contenido cuando cambias de app.</li>
    <li>Los respaldos se descargan cifrados con la misma contraseña.</li>
    <li>Si olvidas la contraseña y el código de recuperación, nadie puede recuperar tus datos.</li></ul></details></div>`;
}

/* ---------- segundo factor: código de autenticador (TOTP, RFC 6238) ---------- */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const b32enc = u => { let bits = 0, val = 0, out = ''; for (const b of u) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } } if (bits) out += B32[(val << (5 - bits)) & 31]; return out; };
const b32dec = s => { s = s.replace(/[^A-Z2-7]/gi, '').toUpperCase(); let bits = 0, val = 0; const out = []; for (const c of s) { val = (val << 5) | B32.indexOf(c); bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } } return new Uint8Array(out); };
async function totpAt(secret, step) {
  const key = await crypto.subtle.importKey('raw', b32dec(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const msg = new Uint8Array(8); let x = step; for (let i = 7; i >= 0; i--) { msg[i] = x & 255; x = Math.floor(x / 256); }
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg)); const o = h[19] & 15;
  return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, '0');
}
async function totpOK(secret, code) { code = String(code).replace(/\D/g, ''); if (code.length !== 6) return false; const st = Math.floor(Date.now() / 30000); for (const d of [-1, 0, 1]) if (await totpAt(secret, st + d) === code) return true; return false; }
// Pide contraseña de la app o código del autenticador antes de una acción sensible
function verifyThen(title, fn) {
  const has2 = !!S.settings.totp;
  let mode = has2 ? 'code' : 'pass';
  const draw = dlg => {
    $('#vbody', dlg).innerHTML = (has2 ? `<div class="seg fill" style="margin-bottom:12px"><button type="button" class="${mode === 'code' ? 'on' : ''}" data-vm="code">Código del autenticador</button><button type="button" class="${mode === 'pass' ? 'on' : ''}" data-vm="pass">Contraseña</button></div>` : '') +
      `<form class="f" id="vf" onsubmit="return false" style="grid-template-columns:minmax(0,1fr)">${mode === 'code' ? `<label>Código de 6 dígitos<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123 456" style="font-size:22px;letter-spacing:4px;text-align:center"></label>` : pwField('vp', 'Contraseña de la app', 'current-password')}<p class="lockerr" id="vferr"></p></form>`;
    bindPw(dlg); $$('[data-vm]', dlg).forEach(b => b.onclick = () => { mode = b.dataset.vm; draw(dlg); });
    setTimeout(() => $('#vf input', dlg)?.focus(), 30);
    $('#vf', dlg).onsubmit = e => { e.preventDefault(); $('#vgo2', dlg).click(); };
  };
  modal(title, `<p class="help">Por seguridad confirma que eres tú${has2 ? ' con el código de tu app autenticadora o tu contraseña' : ' con tu contraseña'}.</p><div id="vbody"></div>`, '<button class="btn" data-close="1">Cancelar</button><button class="btn p" id="vgo2">Confirmar</button>', dlg => {
    draw(dlg);
    $('#vgo2', dlg).onclick = async () => {
      const fl = readFails(), err = $('#vferr', dlg);
      if (Date.now() < fl.until) { err.textContent = 'Demasiados intentos. Espera ' + Math.ceil((fl.until - Date.now()) / 1000) + ' s'; return; }
      let ok = false;
      try {
        if (mode === 'code') ok = await totpOK(S.settings.totp, $('[name=code]', dlg).value);
        else { const raw = await unwrapRaw(VA.sec.wp, $('[name=vp]', dlg).value); raw.fill(0); ok = true; }
      } catch (e) { ok = false; }
      if (!ok) { const n = fl.n + 1; writeFails({ n, until: n >= 5 ? Date.now() + 30000 * 2 ** (n - 5) : 0 }); err.textContent = mode === 'code' ? 'Código incorrecto o vencido' : 'Contraseña incorrecta'; return; }
      writeFails({ n: 0, until: 0 }); closeModal(); fn();
    };
  });
}
/* Reiniciar datos: borra lo capturado. Pide la contraseña (no acepta el código del autenticador);
   si no hay contraseña, pide escribir REINICIAR. Conserva usuario y contraseña, configuración, activación y las copias que ya están en la nube. */
function resetForm() {
  const sec = !!VA.sec, cloud = nube.linked();
  modal('Reiniciar datos', `<p class="help"><b>No se puede deshacer.</b> Se borran tus cuentas, movimientos, ${S.vault.length ? 'contraseñas guardadas, ' : ''}fotos${inFrame ? '' : ' y copias en este teléfono'}.</p>
   <p class="small mute" style="margin:0 0 12px">Se quedan ${sec ? 'tu usuario, tu contraseña y ' : ''}tu configuración${cloud ? ', y las copias que ya están en la nube' : ''}.</p>
   <div class="btns" style="margin-bottom:14px"><button type="button" class="btn" id="rsbk">Descargar respaldo antes</button></div>
   <form class="f" id="rsf" onsubmit="return false" style="grid-template-columns:minmax(0,1fr)">${sec ? pwField('rp', 'Contraseña de la app', 'current-password') : inp('rw', 'Escribe REINICIAR para confirmar', 'text', 'autocomplete="off" autocapitalize="characters" spellcheck="false"')}<p class="lockerr" id="rserr" role="alert"></p></form>`,
  '<button class="btn" data-close="1">Cancelar</button><button class="btn p d" id="rsgo" style="background:var(--bad);border-color:var(--bad);color:#fff">Borrar y reiniciar</button>', dlg => {
    bindPw(dlg); const err = $('#rserr', dlg), go = $('#rsgo', dlg);
    $('#rsbk', dlg).onclick = async () => { try { await saveFile('respaldo-pixelwallet-' + fileStamp() + '.json', await backupBody(), 'application/json'); } catch (e) { toast('No se pudo descargar el respaldo'); } };
    $('#rsf', dlg).onsubmit = e => { e.preventDefault(); go.click(); };
    go.onclick = async () => {
      err.textContent = '';
      if (sec) {
        const fl = readFails();
        if (Date.now() < fl.until) { err.textContent = 'Demasiados intentos. Espera ' + Math.ceil((fl.until - Date.now()) / 1000) + ' segundos.'; return; }
        go.disabled = true; go.textContent = 'Verificando…';
        let ok = false; try { (await unwrapRaw(VA.sec.wp, $('[name=rp]', dlg).value)).fill(0); ok = true; } catch (e) {}
        if (!dlg.isConnected) return; // se cerró o se bloqueó mientras verificaba
        if (!ok) { const n = fl.n + 1; writeFails({ n, until: n >= 5 ? Date.now() + 30000 * 2 ** (n - 5) : 0 }); err.textContent = 'Contraseña incorrecta'; go.disabled = false; go.textContent = 'Borrar y reiniciar'; return; }
      } else if ($('[name=rw]', dlg).value.trim().toUpperCase() !== 'REINICIAR') { err.textContent = 'Escribe la palabra REINICIAR'; return; }
      // ya no se puede cancelar: se quitan las salidas del cuadro
      $$('#modal [data-close]').forEach(x => x.removeAttribute('data-close')); $('#modal .x').style.display = 'none'; $$('button', dlg).forEach(b => { b.disabled = true; });
      go.textContent = 'Borrando…';
      try { await resetAll(sec ? $('[name=rp]', dlg).value : ''); } catch (e) { closeModal(); toast('No se pudo borrar todo. Cierra la app, ábrela e intenta de nuevo.'); }
    };
  });
}
async function resetAll(pass) {
  for (const n of ['cg-fotos', 'cg-respaldos']) {
    await idbDo(n, 'readwrite', st => st.clear());
    if (((await idbDo(n, 'readonly', st => st.getAllKeys())) || []).length) throw new Error(n);
  }
  await nube.renew(pass); await waitFlush();
  if (isLocked()) throw new Error('locked'); // se bloqueó a medio camino: sin la llave no se puede guardar vacío
  clearTimeout(lsT);
  const docs = KINDS.flatMap(k => S[k].map(it => k + '__' + it.id));
  for (const k of KINDS) S[k] = [];
  S.settings.lastBackup = 0; VUNLOCK = 0;
  try { localStorage.removeItem('cg-respaldo-previo'); } catch (e) {}
  if (VA.sec) localStorage.setItem(LSV, JSON.stringify(await encJSON(VA.key, S)));
  for (const d of docs) remote(d, null);
  closeModal(); location.hash = '#inicio'; saveSettings(); window.scrollTo(0, 0); toast('Listo, tus datos empiezan de cero');
}
async function totpSetup() {
  if (!VA.key) return;
  const secret = b32enc(rnd(20));
  const label = encodeURIComponent((S.settings.name || 'PixelWallet') + ':' + VA.sec.user);
  const uri = `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(S.settings.name || 'PixelWallet')}&algorithm=SHA1&digits=6&period=30`;
  let qr = '';
  try { await loadScript('vendor/qrcode.js'); const q = qrcode(0, 'M'); q.addData(uri); q.make(); qr = q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); } catch (e) {}
  modal('Activar código de autenticador', `<p class="help">1. Instala Google Authenticator, Microsoft Authenticator o la app que prefieras.<br>2. Toca “+” y escanea este código QR, o elige “Ingresar clave” y escribe la clave.<br>3. Escribe el código de 6 dígitos que aparece para confirmar.</p>
    ${qr ? `<div class="qr">${qr}</div>` : ''}<div class="code" style="font-size:16px">${esc(secret.match(/.{1,4}/g).join(' '))}</div>
    <div class="btns" style="justify-content:center;margin:10px 0"><button type="button" class="btn sm" id="tcopy">Copiar clave</button></div>
    <form class="f" id="tf" onsubmit="return false" style="grid-template-columns:minmax(0,1fr)"><label>Código de 6 dígitos<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" style="font-size:22px;letter-spacing:4px;text-align:center"></label><p class="lockerr" id="terr"></p></form>`,
    '<button class="btn" data-close="1">Cancelar</button><button class="btn p" id="tgo">Activar</button>', dlg => {
      $('#tcopy', dlg).onclick = () => copySecret(secret, 'Clave');
      $('#tgo', dlg).onclick = async () => { if (!(await totpOK(secret, $('[name=code]', dlg).value))) { $('#terr', dlg).textContent = 'El código no coincide. Revisa que la hora de tu celular sea automática.'; return; } S.settings.totp = secret; closeModal(); saveSettings(); toast('Código de autenticador activado'); };
    });
}

/* ---------- contraseñas (bóveda) ---------- */
let VUNLOCK = 0, vq = '';
const VREAUTH = 2 * 60000;
const vaultOpen = () => VA.key && Date.now() - VUNLOCK < VREAUTH;
function genPass(n = 16) { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*?-_+='; const r = rnd(n); let s = ''; for (let i = 0; i < n; i++) s += A[r[i] % A.length]; return /\d/.test(s) && /[!@#$%&*?\-_+=]/.test(s) ? s : genPass(n); }
async function copySecret(txt, what) {
  try { await navigator.clipboard.writeText(txt); toast(what + ' copiado. Se borra del portapapeles en 30 s');
    setTimeout(async () => { try { await navigator.clipboard.writeText(''); } catch (e) {} }, 30000);
  } catch (e) { toast('No se pudo copiar en esta vista'); }
}
V.claves = () => {
  const head = `<div class="ph"><h2>Contraseñas</h2>${VA.sec && vaultOpen() ? '<button class="btn p" data-act="new-pw">+ Contraseña</button>' : ''}</div>
  <p class="help">Guarda aquí los accesos de tus servicios (Netflix, GitHub, correo…). Se guardan cifrados con tu contraseña de la app y te la volvemos a pedir al entrar a esta sección. No guardes NIP ni números completos de tarjetas.</p>`;
  if (!VA.sec) return head + `<div class="card empty"><b>Primero activa la seguridad</b>Para guardar contraseñas, la app necesita estar protegida con usuario y contraseña, así todo queda cifrado.<br><button class="btn p" style="margin-top:12px" data-act="sec-on">Activar seguridad</button></div>`;
  if (!vaultOpen()) return head + `<div class="card" style="max-width:420px"><h3>Confirma que eres tú</h3>${S.settings.totp ? '<p class="small mute" style="margin-top:0">Escribe tu contraseña o el código de 6 dígitos de tu app autenticadora.</p>' : ''}<form class="f" id="vauth" onsubmit="return false" style="grid-template-columns:minmax(0,1fr)">${pwField('vp', S.settings.totp ? 'Contraseña o código' : 'Contraseña de la app', 'current-password')}<p class="lockerr" id="verr"></p><button class="btn p" id="vgo" type="submit">Abrir contraseñas</button></form></div>`;
  const list = S.vault.filter(v => !vq || (v.site + ' ' + v.user + ' ' + (v.notes || '')).toLowerCase().includes(vq.toLowerCase())).sort((a, b) => a.site.localeCompare(b.site, 'es'));
  return head + `<div class="filters"><input type="search" id="vq" placeholder="Buscar servicio o usuario" value="${esc(vq)}" aria-label="Buscar"></div>
  <div class="card">${list.length ? list.map(v => `<div class="row vrow"><div class="ic" style="background:${esc(v.color || 'var(--pri)')}">${esc((v.site || '?').slice(0, 2))}</div><div class="mid"><div class="t">${esc(v.site)}</div><div class="d">${esc(v.user || 'Sin usuario')}</div><div class="d num vpw" id="pw-${esc(v.id)}">••••••••••</div></div>
    <div class="btns"><button class="btn sm" data-act="pw-show" data-id="${esc(v.id)}">Ver</button><button class="btn sm" data-act="pw-copy" data-id="${esc(v.id)}">Copiar</button><button class="btn sm" data-act="pw-edit" data-id="${esc(v.id)}">Editar</button></div></div>`).join('') : `<div class="empty"><b>${S.vault.length ? 'Sin resultados' : 'Aún no tienes contraseñas'}</b>${S.vault.length ? '' : 'Toca “+ Contraseña” para guardar la primera.'}</div>`}</div>
  <p class="small mute">Para ver, copiar o editar cada contraseña te pedimos tu contraseña${S.settings.totp ? ' o el código de tu app autenticadora' : ''}. Se ocultan a los 15 segundos y la sección se cierra a los 2 minutos.${S.settings.totp ? '' : ' Puedes activar un código de autenticador en Configuración → Seguridad.'}</p>`;
};
function bindVault() {
  const f = $('#vauth'); if (f) { bindPw(f); setTimeout(() => $('[name=vp]', f)?.focus(), 50); f.onsubmit = async e => { e.preventDefault(); const fl = readFails(); if (Date.now() < fl.until) { $('#verr').textContent = 'Espera ' + Math.ceil((fl.until - Date.now()) / 1000) + ' s'; return; } try { const val = $('[name=vp]', f).value; if (!(S.settings.totp && /^\s*\d{3}\s?\d{3}\s*$/.test(val) && await totpOK(S.settings.totp, val))) { const raw = await unwrapRaw(VA.sec.wp, val); raw.fill(0); } writeFails({ n: 0, until: 0 }); VUNLOCK = Date.now(); render(); setTimeout(() => { if (view === 'claves') render(); }, VREAUTH + 500); } catch (x) { const n = fl.n + 1; writeFails({ n, until: n >= 5 ? Date.now() + 30000 * 2 ** (n - 5) : 0 }); $('#verr').textContent = 'Contraseña incorrecta'; } }; }
  const q = $('#vq'); if (q) q.oninput = () => { vq = q.value; const p = q.selectionStart; render(); const n = $('#vq'); n.focus(); n.setSelectionRange(p, p); };
}
function pwForm(v = {}) {
  if (!vaultOpen()) { location.hash = '#claves'; render(); return; }
  const body = `<p class="help">Solo tú puedes verla: se guarda cifrada con tu contraseña de la app.</p><form class="f" id="pwf" onsubmit="return false">
   <label>Servicio<input name="site" value="${esc(v.site || '')}" placeholder="Ej. Netflix, GitHub" maxlength="60" autocomplete="off"></label>
   <label>Usuario o correo<input name="user" value="${esc(v.user || '')}" maxlength="120" autocomplete="off" autocapitalize="none" spellcheck="false"></label>
   <label class="full">Contraseña<span class="pw"><input name="pass" type="password" value="${esc(v.pass || '')}" autocomplete="new-password" spellcheck="false"><button type="button" class="pwt" aria-label="Mostrar contraseña">${eyeSvg(false)}</button></span><span class="hint"><button type="button" class="btn sm" id="pwgen" style="margin-top:4px">Generar una segura</button></span></label>
   <label class="full">Sitio web (opcional)<input name="url" value="${esc(v.url || '')}" placeholder="https://…" maxlength="200" autocomplete="off"></label>
   <label class="full">Notas (opcional)<textarea name="notes" maxlength="500">${esc(v.notes || '')}</textarea></label>
  </form>`;
  const foot = (v.id ? '<button class="btn d" id="delb">Eliminar</button><span class="sp"></span>' : '') + '<button class="btn" data-close="1">Cancelar</button><button class="btn p" id="saveb">Guardar</button>';
  modal(v.id ? 'Editar contraseña' : 'Nueva contraseña', body, foot, dlg => {
    bindPw(dlg); const f = $('#pwf', dlg);
    $('#pwgen', dlg).onclick = () => { f.pass.value = genPass(); f.pass.type = 'text'; };
    $('#saveb', dlg).onclick = () => { if (!need(dlg, ['site'])) return; const d = formData(f); d.pass = f.pass.value; if (!vaultOpen() && !VA.key) return; put('vault', { ...v, ...d, id: v.id || uid(), updated: Date.now() }); closeModal(); toast('Guardada'); };
    if (v.id) $('#delb', dlg).onclick = () => ask('Eliminar ' + v.site, 'Se borrará esta contraseña de la app.', 'Eliminar', () => { del('vault', v.id); toast('Eliminada'); });
  });
}

/* ---------- campana, notificaciones y actualizaciones ---------- */
const APP_VERSION = '1.22.0';
const NOVEDADES = ['Reiniciar datos: en Configuración > Respaldos puedes borrar todo lo capturado y seguir con tu mismo usuario; te pide tu contraseña antes de borrar', 'Los avisos de pagos y tareas ahora llegan a las 9 de la mañana aunque la app esté cerrada: actívalos o pruébalos en Configuración > Avisos', 'Mejoras para iPhone: activar desde el ícono de inicio es más fácil, los colores se ven bien en iOS anterior y el registro rápido ya no falla', 'Las pantallas de activación y de inicio de sesión estrenan fondo y muestran el ícono de PixelWallet', 'El menú de abajo se queda fijo y las pantallas se ajustan al ancho de tu celular, sin moverse de lado', 'La app ahora se llama PixelWallet y estrena ícono. Tus datos y tu código de activación siguen igual', 'El registro rápido y el dictado reconocen si es pago de tarjeta, mensualidad o compromiso, y si compraste de contado, a meses sin intereses o a plazos fijos', '¿Con qué pago hoy?: en Inicio y Tarjetas ves qué tarjeta te da más días para pagar sin intereses', 'Registro rápido: en el botón + escribe o dicta “250 gasolina BBVA” y se llenan monto, categoría y tarjeta', 'Importar estado de cuenta (PDF, Excel o CSV) en Movimientos: te dice qué te faltó anotar', 'Me deben: anota préstamos y gastos divididos con sus abonos, sin que cuenten como gasto tuyo', 'Resumen del mes en una frase, comparado con los mismos días del mes anterior', 'Respaldo automático en la nube: actívalo en Configuración > Respaldos y cada cambio se guarda solo, cifrado con tu contraseña', 'Corrección importante: con contraseña activada, los datos y fotos grandes no se guardaban', 'En Mosaicos, cada tarjeta de crédito se ve como una tarjeta de verdad: banco, chip, últimos 4 dígitos, cuánto debes y cuándo pagar', 'Nuevo: elige el diseño de pantallas en Configuración > Apariencia: Mosaicos, Pestañas o Plegable, para casi no tener que hacer scroll', 'Inicio, Tarjetas, Reportes, Compromisos y Más se reorganizaron para caber en una sola vista', 'Movimientos agrupados por día', 'Letra Inter más grande (17 px) y la ayuda de cada pantalla en el botón ?', 'Nuevo nombre: PixelWallet, con ícono de cartera y pantalla de activación tipo ticket', 'Mensualidades que ya traías: separa de la deuda inicial de tu tarjeta las compras a meses que ya venías pagando', 'Pago de mensualidades: liga el pago a la compra a meses de tu tarjeta bancaria o departamental, con botón Pagar mensualidad', 'Mensualidades por venir siempre visible: pestaña general y en cada tarjeta, aunque todavía no tengas compras a meses', 'Retiro de efectivo: saca dinero de tu cuenta o débito a tu efectivo, con la comisión del cajero si te cobraron', 'Pestañas en Cuentas (efectivo, cuentas, débito, crédito), Tarjetas, Compromisos y Configuración para no tener listas largas', 'Catálogos editables: bancos, tipos de tarjeta, redes, categorías de gasto y de ingreso', 'Nuevo tipo de cuenta: cuenta bancaria o de ahorro sin tarjeta', 'Al tocar un aviso te lleva directo a esa tarjeta, pago o tarea', 'Textos y botones mejor alineados: foto del ticket, opciones de pago en dos columnas y tablas', 'Lo que seleccionas se ve resaltado con tu color y los botones se distinguen del fondo', 'En el celular queda solo el botón flotante + para registrar', 'Botón flotante + y “Repetir” para registrar un gasto en segundos', 'Aviso cuando un presupuesto llega al 80%', 'Flujo del mes en Inicio: cuánto te queda libre', 'Ingresos fijos (sueldo) y pagos mensuales que se registran solos', 'Foto del ticket en cada gasto', 'Mensualidades por venir en cada tarjeta', 'Metas de ahorro', 'Copias automáticas diarias y respaldo a Google Drive, Gmail o WhatsApp', 'Compras con tarjeta: contado, meses sin intereses o plazos fijos, con la diferencia que pagas de intereses', 'Ya no se cierra tu sesión al actualizar o recargar (respeta el bloqueo automático)', 'Tarjetas más simples: solo pides día de corte y día límite de pago; lo demás es opcional', 'Los códigos de activación de tus otras apps no sirven aquí', 'Código de activación: solo personas autorizadas pueden usar la app', 'Campana de avisos en pantalla', 'Notificaciones en el celular', 'Aviso de nueva versión con respaldo automático de tus datos'];
let swReg = null, updReady = false;
function bellHTML() {
  const al = alerts(), n = al.filter(a => a.sev !== 'info').length;
  return al.length ? al.map(alertRow).join('') : '<div class="empty"><b>Sin avisos</b>No hay pagos ni tareas próximas.</div>';
}
function renderBell() {
  const b = $('#bell'); if (!b) return;
  const show = S.settings.bell !== false && !isLocked();
  b.hidden = !show; if (!show) return;
  const n = alerts().filter(a => a.sev !== 'info').length;
  b.querySelector('.badge').textContent = n > 9 ? '9+' : n || '';
  b.querySelector('.badge').hidden = !n;
  b.setAttribute('aria-label', n ? n + ' avisos' : 'Avisos');
}
function openBell() {
  modal('Avisos', `<div class="bellist">${bellHTML()}</div>${updReady ? '<div class="banner w" style="margin-top:12px"><div style="flex:1"><b>Hay una nueva versión</b><span class="small">Toca Actualizar para instalarla.</span></div><button class="btn sm p" data-act="update-now">Actualizar</button></div>' : ''}`, '<a class="btn" href="#ajustes" data-close="1">Configurar avisos</a><button class="btn p" data-close="1">Cerrar</button>', dlg => {
    $$('.bellist a', dlg).forEach(a => a.addEventListener('click', closeModal));
  });
}
// Texto del aviso. Con seguridad activada no muestra montos ni nombres (se ve en pantalla bloqueada).
const dueBody = due => VA.sec || S.settings.hideAmounts ? (due.length === 1 ? 'Tienes 1 pago o tarea próxima. Abre la app para verla.' : 'Tienes ' + due.length + ' pagos o tareas próximas. Abre la app para verlas.') : due.slice(0, 4).map(a => a.title + ' • ' + whenTxt(a.date)).join('\n');
const dueUrl = due => './' + (due.length === 1 ? due[0].href : '#inicio');
// Aviso que toca un día dado: los días de anticipación elegidos, el mismo día y, si se venció, 3 días seguidos y luego cada semana
function dayMessage(day) {
  simDay = day;
  try {
    const ant = (S.settings.alertDays || []).map(Number);
    const due = alerts().filter(a => {
      if ((a.card && a.sev === 'info') || /^#(ajustes|presupuestos)/.test(a.href)) return false; // cortes, presupuestos y respaldo solo se ven en la app
      const n = diffDays(a.date, day);
      if (n < 0) { const b = a.bill && S.bills.find(x => x.id === a.bill); return !(b && b.auto) && (n >= -3 || n % 7 === 0); }
      if (n === 0) return true;
      const e = a.ev && S.events.find(x => x.id === a.ev);
      return e ? n === 1 || n === Number(e.remind) : ant.includes(n);
    });
    return due.length ? { t: 'PixelWallet: avisos', b: dueBody(due), u: dueUrl(due) } : null;
  } finally { simDay = null; }
}
const notifOn = () => !!S.settings.notif && 'Notification' in window && Notification.permission === 'granted';
const notifTxt = () => notifOn() && avisos.can ? avisos.status() || 'Activadas. Te llegan a las 9:00 de la mañana aunque la app esté cerrada, los días de anticipación que elegiste, el mismo día y si se vence un pago.' : avisos.can ? 'Te avisa de pagos y tareas a las 9:00 de la mañana, aunque la app esté cerrada.' : 'Te avisa de pagos y tareas próximas cuando abres la app y mientras está abierta.';
// Aviso al abrir la app; si el servidor ya los manda con la app cerrada, no se repite aquí.
async function notifyDue(force) {
  if (inFrame || !S.settings.notif || !('Notification' in window) || Notification.permission !== 'granted' || isLocked() || (!force && avisos.working())) return;
  const k = 'cg-notif-' + ymd(today());
  if (!force && localStorage.getItem(k)) return;
  const due = alerts().filter(a => a.sev === 'bad' || a.sev === 'warn');
  if (!due.length) return;
  const body = dueBody(due);
  try {
    const opts = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'mis-gastos-avisos', data: { url: dueUrl(due) } };
    if (swReg && swReg.showNotification) await swReg.showNotification('PixelWallet: avisos', opts); else new Notification('PixelWallet: avisos', opts);
    localStorage.setItem(k, '1');
  } catch (e) {}
}
function showUpdate() {
  updReady = true; renderBell();
  let el = $('#updbar'); if (!el) { el = document.createElement('div'); el.id = 'updbar'; document.body.appendChild(el); }
  el.innerHTML = `<div><b>Nueva versión disponible</b><span>Tus datos se respaldan antes de actualizar y no se borran.</span></div><div class="btns"><button class="btn sm" data-act="upd-later">Después</button><button class="btn sm p" data-act="update-now">Actualizar</button></div>`;
}
async function applyUpdate() {
  // 1) respaldo de seguridad dentro del teléfono antes de cambiar de versión
  await preUpdateBackup(); await sessSave(true);
  const w2 = swReg && swReg.waiting; if (!w2) { location.reload(); return; }
  let done = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (!done) { done = true; location.reload(); } });
  w2.postMessage('actualizar');
}
async function preUpdateBackup() {
  try {
    await waitFlush();
    const snap = VA.sec ? (VA.key ? { enc: await encJSON(VA.key, S) } : { enc: JSON.parse(localStorage.getItem(LSV) || 'null') }) : { plain: S };
    localStorage.setItem('cg-respaldo-previo', JSON.stringify({ at: Date.now(), from: APP_VERSION, ...snap }));
  } catch (e) {}
}
/* Migraciones de datos: cada versión que cambie la forma de los datos agrega un paso.
   Solo agregan campos con valores por omisión; nunca borran ni cambian lo que ya capturaste. */
const DATA_VERSION = 6;
const MIGRATIONS = {
  2: j => { for (const k of KINDS) if (!Array.isArray(j[k])) j[k] = []; j.settings = j.settings || {}; if (j.settings.bell === undefined) j.settings.bell = true; return j; },
  // 3: metas de ahorro e ingresos fijos (listas nuevas) y recordatorio de respaldo
  3: j => { for (const k of KINDS) if (!Array.isArray(j[k])) j[k] = []; j.settings = j.settings || {}; if (j.settings.backupEvery === undefined) j.settings.backupEvery = 7; return j; },
  // 4: la app ahora se llama PixelCartera (solo cambia el nombre si seguía el de fábrica)
  4: j => { j.settings = j.settings || {}; if (!j.settings.name || j.settings.name === 'Mis Gastos') j.settings.name = 'PixelCartera'; return j; },
  // 5: diseño de pantallas (mosaicos por defecto), letra Inter y tamaños 15/17/19 (antes 14/16/18)
  5: j => { const st = j.settings = j.settings || {}; if (!st.layout) st.layout = 'mosaicos'; if (!st.font || st.font === 'Overpass') st.font = 'Inter'; st.size = ({ 14: 15, 16: 17, 18: 19 })[Number(st.size) || 16] || Number(st.size) || 17; return j; },
  // 6: la app ahora se llama PixelWallet (solo cambia el nombre si seguía el de fábrica)
  6: j => { const st = j.settings = j.settings || {}; if (!st.name || st.name === 'PixelCartera') st.name = 'PixelWallet'; return j; }
};
function migrate(j) {
  let v = Number(j && j.settings && j.settings.dataVersion) || 1;
  if (v >= DATA_VERSION) return j;
  for (let n = v + 1; n <= DATA_VERSION; n++) if (MIGRATIONS[n]) j = MIGRATIONS[n](j);
  j.settings.dataVersion = DATA_VERSION; return j;
}
async function restorePrev() {
  const r = JSON.parse(localStorage.getItem('cg-respaldo-previo') || 'null'); if (!r) { toast('No hay respaldo previo'); return; }
  ask('Recuperar datos previos', 'Se restaurarán tus datos como estaban el ' + new Date(r.at).toLocaleString('es-MX') + ' (antes de actualizar). Lo que hayas capturado después se reemplaza.', 'Recuperar', async () => {
    try { const j = r.plain || (VA.key ? await decJSON(VA.key, r.enc) : null); if (!j) throw 0; replaceData(j); } catch (e) { toast('No se pudo leer el respaldo previo'); }
  });
}
function setupUpdates() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    swReg = reg;
    if (reg.waiting && navigator.serviceWorker.controller) showUpdate();
    reg.addEventListener('updatefound', () => { const nw = reg.installing; nw && nw.addEventListener('statechange', () => { if (nw.state === 'installed' && navigator.serviceWorker.controller) showUpdate(); }); });
    const check = () => reg.update().catch(() => {});
    setInterval(check, 60 * 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    notifyDue();
  }).catch(() => {});
}

/* ---------- activación: solo quien tenga un código firmado por el dueño puede usar la app instalada ---------- */
const ACT_PUB = 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEnRzUsQtUcl4mhzz1MUsuczDqhgYS8fUlXvzbZ0TDi8AkMXvyDp2MDG0yQBAKHtoEfqu7+aiGfRBzDJt81jBCEQ==';
const LSA = 'cg-activacion-v1';
const b64u = s => unb64(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
async function verifyActivation(code) {
  // Acepta el código solo, el enlace o el mensaje completo de WhatsApp, aunque venga partido en renglones
  const t = String(code || '').replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/^[\s\S]*[#?&]activar=/, '').trim();
  const m = /[\w-]{20,}\.[\w-]{40,}/.exec(t);
  for (const c of new Set([t.replace(/\s/g, ''), m ? m[0] : ''])) { const a = await verifyCode(c); if (a) return a; }
  return null;
}
async function verifyCode(code) {
  try {
    const [p, sg] = code.split('.'); if (!p || !sg) return null;
    const key = await crypto.subtle.importKey('spki', unb64(ACT_PUB), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, b64u(sg), te.encode(p));
    if (!ok) return null;
    const info = JSON.parse(td.decode(b64u(p)));
    if (info.exp && Date.now() > info.exp) return null;
    if (info.app && info.app !== 'mis-gastos') return null;
    return { code, ...info };
  } catch (e) { return null; }
}
// En Safari del iPhone deja el código en la dirección: "Agregar a inicio" la copia y así el ícono ya abre activado
function keepCode(code) { if (iosTab && code) try { history.replaceState(null, '', location.pathname + '?activar=' + code + location.hash); } catch (e) {} }
async function activationGate() {
  if (inFrame || !cryptoOK) return true;
  const h = decodeURIComponent(location.hash || '');
  if (h.startsWith('#activar=')) { const a = await verifyActivation(h); history.replaceState(null, '', location.pathname + '#inicio'); if (a) { try { localStorage.setItem(LSA, JSON.stringify(a)); } catch (e) {} keepCode(a.code); return true; } }
  try { const a = JSON.parse(localStorage.getItem(LSA) || 'null'); if (a && await verifyActivation(a.code)) { keepCode(a.code); return true; } } catch (e) {}
  // iPhone: el ícono de inicio abre con el código en la dirección y se activa solo la primera vez
  const q = new URLSearchParams(location.search).get('activar');
  if (q) { const a = await verifyActivation(q); if (a) { try { localStorage.setItem(LSA, JSON.stringify(a)); } catch (e) {} return true; } }
  document.body.classList.add('locked');
  const el = document.createElement('div'); el.id = 'lock'; document.body.appendChild(el);
  el.classList.add('act');
  el.innerHTML = `<div class="tk">
   ${brandHTML('PixelWallet')}
   <div class="tkpaper"><h2>Tu licencia</h2>
    <div class="tkrow"><span>App</span><b>PixelWallet</b></div>
    <div class="tkrow"><span>Tipo</span><b>Licencia personal</b></div>
    <div class="tkrow"><span>Hecha por</span><b>PixelLab</b></div>
    <div class="tkrow" id="tkname" hidden><span>Titular</span><b></b></div>
    <div class="tkrow"><span>Estado</span><b id="tkst" class="tkoff">Sin activar</b></div>
   </div><div class="tkzig" aria-hidden="true"></div>
   <form id="actf" class="tkf"><label for="actcode">Código de activación</label><textarea id="actcode" name="code" rows="3" placeholder="Pega aquí tu código o enlace" autocomplete="off" autocapitalize="none" spellcheck="false"></textarea>
   <p class="lockerr" id="acterr" role="alert"></p><button class="tkbtn" type="submit">Activar licencia</button></form>
   ${isIOS && !iosTab ? '<p class="tkfoot">¿Ya la activaste en Safari? Pega aquí el mismo código: el iPhone guarda el ícono por separado.</p>' : ''}<p class="tkfoot">¿No tienes código? Pídelo a PixelLab.</p></div>`;
  const done = (a, res) => {
    keepCode(a.code);
    try { localStorage.setItem(LSA, JSON.stringify(a)); } catch (x) {}
    $('#acterr', el).textContent = ''; const st = $('#tkst', el); st.textContent = 'Activada'; st.className = 'tkon';
    if (a.n) { const r = $('#tkname', el); r.hidden = false; $('b', r).textContent = a.n; }
    $('.tkbtn', el).disabled = true;
    setTimeout(() => { el.remove(); document.body.classList.remove('locked'); toast('App activada' + (a.n ? ' para ' + a.n : '')); res(true); }, 1100);
  };
  return new Promise(res => {
    const onHash = async () => { const hh = decodeURIComponent(location.hash || ''); if (!hh.startsWith('#activar=')) return; const a = await verifyActivation(hh); history.replaceState(null, '', location.pathname + '#inicio'); if (!a) { $('#acterr', el).textContent = 'Enlace no válido o vencido'; return; } window.removeEventListener('hashchange', onHash); done(a, res); };
    window.addEventListener('hashchange', onHash);
    $('#actf', el).onsubmit = async e => {
      e.preventDefault(); const fl = readFails();
      if (Date.now() < fl.until) { $('#acterr', el).textContent = 'Espera ' + Math.ceil((fl.until - Date.now()) / 1000) + ' s'; return; }
      const a = await verifyActivation($('[name=code]', el).value);
      if (!a) { const n = fl.n + 1; writeFails({ n, until: n >= 5 ? Date.now() + 30000 * 2 ** (n - 5) : 0 }); $('#acterr', el).textContent = 'Código no válido o vencido'; return; }
      writeFails({ n: 0, until: 0 }); done(a, res);
    };
  });
}

/* ---------- 1.17: con qué tarjeta pagar hoy ---------- */
// Corte en el que cae una compra (el primero en o después de la fecha) y cuándo se paga
function payDateFor(card, date) { let c = dayIn(date.getFullYear(), date.getMonth(), Number(card.cutDay) || 1); if (c < date) c = corteAfter(card, c); return { corte: c, due: dueFor(card, c) }; }
function cardRank(amt = 0) {
  const t0 = today();
  return S.accounts.filter(isCredit).map(c => {
    const ci = cardInfo(c), { corte, due } = payDateFor(c, t0), days = diffDays(due, t0);
    const noCred = ci.line > 0 && ci.avail < Math.max(amt, 1), carry = !ci.late && t0 > ci.due && ci.pngi > 0.5;
    const rank = noCred ? 4 : ci.late ? 3 : carry ? 2 : isDept(c) ? 1 : 0;
    const why = noCred ? (ci.avail > 0 ? 'Solo te quedan ' + money(ci.avail) + ' de crédito' : 'Sin crédito disponible') : ci.late ? 'Tiene un pago vencido: ponte al corriente antes de usarla' : carry ? 'Traes saldo sin pagar: lo que compres puede generar intereses' : isDept(c) ? 'Solo para compras en su tienda' : '';
    return { c, ci, corte, due, days, rank, why };
  }).sort((a, b) => a.rank - b.rank || b.days - a.days || b.ci.avail - a.ci.avail);
}
function cardRankRows(amt) {
  const l = cardRank(amt); let best = l[0] && l[0].rank === 0;
  return (best ? '' : '<div class="banner w"><div><b>Hoy ninguna te conviene</b><span class="small">Mejor paga con efectivo o débito.</span></div></div>') + l.map((x, i) => {
    const top = best && i === 0, near = diffDays(x.corte, today());
    return `<div class="row crk${top ? ' best' : ''}"><div class="ic" style="background:${esc(x.c.color || '#13242e')}">${i + 1}</div><div class="mid"><div class="t">${esc(x.c.name)}${top ? ' <span class="chip ok">La mejor hoy</span>' : ''}</div><div class="d wrap">${x.why ? `<span class="${x.rank > 1 ? 'neg' : ''}">${esc(x.why)}</span>` : 'Se paga el ' + fdateS(x.due) + (near <= 1 ? ' • corta ' + whenTxt(x.corte).toLowerCase() : '')}</div></div><div class="amt num">${x.days}<div class="small mute">días</div></div></div>`;
  }).join('');
}
function cardTodayHTML() {
  return `<p class="small mute" style="margin:0 0 10px">Días que tienes para pagar, sin intereses, si compras hoy.</p>
  <label class="lbl">¿Cuánto vas a gastar? (opcional)<input id="crkamt" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0.00"></label>
  <div id="crklist">${cardRankRows(0)}</div>
  <p class="small mute" style="margin:10px 0 0">Si compras el día del corte o un día antes, el banco puede registrarla en el periodo siguiente.</p>`;
}
function cardTodaySec(grp, wide) {
  const l = cardRank(); if (!l.length) return null; const b = l[0], ok = b.rank === 0;
  return { id: 'conq', grp, wide, title: '¿Con qué pago hoy?', short: 'Paga hoy con', tab: '¿Cuál uso hoy?', val: ok ? esc(b.c.name) : 'Débito', sub: ok ? b.days + ' días para pagar • hasta el ' + fdateS(b.due) : 'Hoy ninguna tarjeta te conviene', html: cardTodayHTML() };
}

/* ---------- 1.17: resumen del mes en una frase ---------- */
function monthStory(y, m) {
  const t0 = today(), now = y === t0.getFullYear() && m === t0.getMonth(), last = dim(y, m);
  const part = now && t0.getDate() < last, py = m ? y : y - 1, pm = (m + 11) % 12;
  const F = (a, b, d) => ymd(dayIn(a, b, d)), to = part ? F(y, m, t0.getDate()) : F(y, m, 31), pto = part ? F(py, pm, t0.getDate()) : F(py, pm, 31);
  const cur = spentByCat(F(y, m, 1), to), prev = spentByCat(F(py, pm, 1), pto), sum = l => l.reduce((s, x) => s + x[1], 0);
  const tot = sum(cur), ptot = sum(prev), P = Object.fromEntries(prev), C = Object.fromEntries(cur);
  const first = S.txs.filter(t => t.type === 'gasto' || t.type === 'abono').reduce((a, t) => !a || t.date < a ? t.date : a, '');
  const cmp = ptot > 0 && first && first <= F(py, pm, 7); // sin un mes anterior completo no se compara
  const dif = [...new Set([...Object.keys(P), ...Object.keys(C)])].map(id => ({ id, now: C[id] || 0, before: P[id] || 0, d: (C[id] || 0) - (P[id] || 0) }));
  const M = MESES[m], PM = MESES[pm], ref = part ? 'a estas alturas de ' + PM : 'en ' + PM, verb = now ? 'llevas gastado' : 'gastaste';
  const pct = cmp ? (tot - ptot) / ptot * 100 : null; let text, short, cls = '';
  if (!tot) { text = (now ? 'Todavía no registras gastos en ' : 'No registraste gastos en ') + M + '.'; short = 'Sin gastos este mes'; }
  else if (pct == null) { const c = catById(cur[0][0]).name; text = `En ${M} ${verb} ${money(tot)}, sobre todo en ${c} (${Math.round(cur[0][1] / tot * 100)}%).`; short = Math.round(cur[0][1] / tot * 100) + '% en ' + c; }
  else {
    const up = pct > 0, big = dif.sort((a, b) => up ? b.d - a.d : a.d - b.d)[0], n = catById(big.id).name, x = tot / ptot;
    if (Math.abs(pct) < 3) { text = `En ${M} ${verb} ${money(tot)}, casi lo mismo que ${ref}.`; short = 'Casi igual que ' + (part ? 'a estas alturas de ' : 'en ') + PM; }
    else {
      const how = x >= 2 ? (Math.round(x * 10) / 10) + ' veces ' + (part ? 'lo que llevabas' : 'lo de') : Math.round(Math.abs(pct)) + '% ' + (up ? 'más' : 'menos') + ' que'; cls = up ? 'neg' : 'pos';
      text = `En ${M} ${verb} ${money(tot)}: ${how} ${x >= 2 && !part ? PM : ref}, ${up ? 'sobre todo en ' + n + ' (' + money(big.d, true) + ')' : 'porque bajaste en ' + n + ' (' + money(big.d) + ')'}.`;
      short = (x >= 2 ? (Math.round(x * 10) / 10) + ' veces lo de ' : how + ' en ') + PM.slice(0, 3) + ', ' + (up ? 'sobre todo en ' : 'bajó ') + n;
    }
  }
  return { text, short, cls, tot, ptot, cmp, part, M, PM, dif: dif.sort((a, b) => Math.abs(b.d) - Math.abs(a.d)), cur };
}
const storyBox = st => `<p class="story">${esc(st.text)}</p>`;
function storyHTML(st) {
  return storyBox(st) + (st.cmp ? `<h4 class="sh4">Lo que más cambió${st.part ? ', en los mismos días' : ''}</h4>${st.dif.filter(x => Math.abs(x.d) >= 1).slice(0, 4).map(x => `<div class="frow"><span>${esc(catById(x.id).name)}<small>${st.PM.slice(0, 3)} ${money(x.before)} • ${st.M.slice(0, 3)} ${money(x.now)}</small></span><b class="num ${x.d > 0 ? 'neg' : 'pos'}">${money(x.d, true)}</b></div>`).join('')}` : '') + (st.cur.length ? `<h4 class="sh4">En qué gastaste</h4>${catBars(st.cur.slice(0, 6), st.tot)}` : '');
}

/* ---------- 1.17: registro rápido: "250 gasolina BBVA" ---------- */
const nrm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const CATWORDS = {
  gasolina: 'gasolina gas gasolinera pemex magna premium diesel shell mobil oxxogas hidrosina',
  super: 'super supermercado despensa mandado mercado walmart soriana chedraui heb costco sams aurrera oxxo comer tianguis verduras fruta tortillas lacomer fresko citymarket',
  comida: 'comida comidas restaurante restaurant tacos taco cena desayuno almuerzo lonche pizza hamburguesa hamburguesas cafe starbucks sushi pollo mariscos torta tortas antojitos helado nieve refresco rappi ubereats didifood mcdonalds burger kfc vips toks dominos subway cerveza cervezas bar botana coca agua',
  transporte: 'uber didi cabify taxi camion metro metrobus autobus pasaje caseta peaje estacionamiento transporte cabi tag pase',
  casayrenta: 'renta tele television lavadora refrigerador estufa colchon sala cama televisor pantalla alquiler casa muebles mueble hogar ikea homedepot mantenimiento plomero electricista hipoteca',
  servicios: 'luz cfe agua internet telmex izzi totalplay megacable telefono celular telcel att movistar recarga gasnatural servicio servicios predial',
  salud: 'farmacia medicina medicinas medicamento doctor doctora medico dentista consulta hospital laboratorio similares guadalajara benavides ahorro lentes',
  educacion: 'escuela colegiatura curso libro libros utiles universidad colegio papeleria inscripcion',
  ropa: 'ropa zapatos tenis camisa pantalon vestido chamarra zara shein bershka coppel liverpool suburbia',
  entretenimiento: 'cine cinepolis cinemex concierto fiesta juego videojuego teatro museo boliche antro ticketmaster steam',
  suscripciones: 'netflix spotify disney hbo max prime youtube icloud suscripcion streaming crunchyroll gimnasio gym smartfit claude chatgpt',
  mascotas: 'perro gato mascota veterinario veterinaria croquetas petco',
  regalos: 'regalo regalos flores cumpleanos',
  viajes: 'hotel vuelo avion airbnb viaje volaris aeromexico vivaaerobus hospedaje maleta booking',
  interesesycomisiones: 'interes intereses comision comisiones anualidad iva moratorios'
};
const WORDCAT = Object.fromEntries(Object.entries(CATWORDS).flatMap(([c, l]) => l.split(' ').map(w => [w, c])).reverse());
const STOPW = new Set('de del la el los las con en por para a al y o un una uno mi mis me se que lo le su pesos peso mxn fue pague pago gaste gasto compre compra tarjeta'.split(' '));
const words = s => nrm(s).split(/[^a-z0-9]+/).filter(Boolean);
// Categoría para una descripción: el nombre de la categoría, lo que elegiste antes para algo parecido, o palabras conocidas
function guessCat(desc, income) {
  const ws = words(desc).filter(w => w.length > 2 && !STOPW.has(w)), list = income ? incats() : cats();
  const byName = list.find(c => words(c.name).some(w => w.length > 3 && w !== 'otros' && ws.includes(w))); if (byName) return byName.id;
  const key = ws.filter(w => w.length > 3 && !/^\d+$/.test(w));
  if (key.length) {
    let best = null, bs = 0;
    for (const t of S.txs) { if (t.type !== (income ? 'ingreso' : 'gasto') || !t.cat || !t.desc || !list.some(c => c.id === t.cat)) continue; const tw = words(t.desc), n = key.filter(w => tw.includes(w)).length / key.length; if (n >= 0.5 && (n > bs || (n === bs && (t.ts || 0) > (best.ts || 0)))) { best = t; bs = n; } }
    if (best) return best.cat;
  }
  for (const w of ws) { const c = WORDCAT[w]; if (c && list.some(x => x.id === c)) return c; }
  return income ? (list.find(c => c.id === 'in_otrosingresos') || list[0] || {}).id : (list.find(c => c.id === 'otros') || list[list.length - 1] || {}).id;
}
const BANKALIAS = { bbva: ['bancomer', 'b b v a', 'bebeuvea', 'be be uve a', 'bbv'], banamex: ['citibanamex', 'citi'], americanexpress: ['amex'], nu: ['nubank', 'nu bank'], mercadopago: ['mercadopago'], heybanco: ['hey'], bancodelbajio: ['bajio', 'banbajio'], elpalaciodehierro: ['palacio'], bancoplata: ['plata'], bancoazteca: ['azteca'], santander: ['santader'], hsbc: ['h s b c'] };
const NUMW = { cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900 };
const DIASEM = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const RXNW = '(?:' + Object.keys(NUMW).sort((a, b) => b.length - a.length).join('|') + '|mil)';
const wordNum = t => { let tot = 0, cur = 0; for (const x of t.split(' ')) { if (x === 'mil') { tot += (cur || 1) * 1000; cur = 0; } else if (x in NUMW) cur += NUMW[x]; } return tot + cur; };
const PAYFILL = new Set('pague pago pagos pagar abone abono liquide tarjeta tarjetas credito tdc minimo total todo completo no generar intereses sin mensualidad mensual hice hacer registra deuda saldo corte parte cuenta'.split(' '));
function parseQuick(raw) {
  const out = { type: 'gasto', date: ymd(today()), amount: 0 }, t0 = today();
  // El texto normalizado conserva el largo del original para poder recortar lo ya entendido
  let src = String(raw || '').normalize('NFC'), n = [...src].map(c => { const x = nrm(c); return x.length === c.length ? x : ' '; }).join('');
  const cut = (i, len) => { src = src.slice(0, i) + ' '.repeat(len) + src.slice(i + len); n = n.slice(0, i) + ' '.repeat(len) + n.slice(i + len); };
  const eat = re => { const m = re.exec(n); if (m) cut(m.index, m[0].length); return m; };
  let m;
  // "a doce meses", "plazos de seiscientos cincuenta": a números, solo junto a meses, plazos o pagos
  for (const re of [new RegExp('\\b' + RXNW + '(?: (?:y )?' + RXNW + ')*(?= (?:msi|meses|plazos|pagos|mensualidades|(?:pesos )?(?:al mes|por mes|mensuales|cada mes))\\b)'), new RegExp('(\\b(?:msi|meses|plazos|pagos|mensualidades|fijos|fijas|intereses) de )' + RXNW + '(?: (?:y )?' + RXNW + ')*\\b')]) if ((m = re.exec(n))) { const pre = (m[1] || '').length, v = String(wordNum(m[0].slice(pre))), i = m.index + pre, e = m.index + m[0].length; src = src.slice(0, i) + v + src.slice(e); n = n.slice(0, i) + v + n.slice(e); }
  // (sin "lookbehind" en las expresiones: iOS anterior a 16.4 no lo entiende y el registro rápido fallaba)
  // alguien te pagó lo que te debía
  if (/\bme (?:pago|abono|deposito)\b/.test(n)) { out.type = 'ingreso'; const l = loanOpen().filter(x => words(x.who).some(w => w.length > 2 && words(n).includes(w))).sort((a, b) => a.date.localeCompare(b.date))[0]; if (l) out.cobro = l; eat(/\bme (?:pago|abono|deposito)\b/); }
  // préstamo a otra persona
  if ((m = /\b(?:le )?preste\b/.exec(n))) { out.loan = true; cut(m.index, m[0].length); if ((m = /\ba ([a-z\u00f1]+(?: [a-z\u00f1]+)?)/.exec(n))) { out.who = src.slice(m.index + 2, m.index + m[0].length).replace(/\s(con|de|en|por|para|ayer|hoy|el|la|desde)$/i, '').trim(); cut(m.index, 2 + out.who.length); } }
  const num = x => parseFloat(x.replace(/,/g, '')), N = '\\$? ?(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?)', CADA = '(?:al mes|por mes|mensuales|mensual|cada mes|cada uno|cada una)';
  // forma de compra: "a 12 meses sin intereses", "a 12 plazos fijos de 650", "a 18 meses con intereses de 450"
  const inst1 = !out.loan && eat(/\bmensualidad\b(?: \d{1,2} de \d{1,2}\b)?/); // una mensualidad que ya debes, no una compra nueva
  let plan = null, sure = false, per = 0;
  if (!out.loan && !inst1 && out.type === 'gasto') {
    const kind = t => { if (/sin intereses|msi/.test(t)) { plan = 'msi'; sure = true; } else if (/fij|plazos|pagos|con intereses/.test(t)) { plan = 'fijo'; sure = true; } else plan = plan || 'msi'; };
    if ((m = eat(new RegExp('\\b(?:(a |en )(\\d{1,2}) ?(?:msi|meses|plazos|pagos|mensualidades)|(\\d{1,2}) ?(?:msi|plazos(?= fij)|meses(?! de [a-z])|mensualidades))\\b(?: fij[oa]s)?(?: (?:sin|con) intereses)?(?: de ' + N + '(?! ?(?:de |k\\b|mil\\b))(?: ?pesos)?(?: ' + CADA + ')?(?: (?:sin|con) intereses)?)?')))) { const k = +(m[2] || m[3]); kind(m[0]); if (k >= 2 && k <= 60) out.msi = k; if (m[4]) per = num(m[4]); }
    if ((m = eat(/\b(?:a |en )?(?:meses sin intereses|msi|plazos fijos|pagos fijos|meses con intereses)\b|\ba (?:meses|plazos)\b|\bsin intereses\b|\bcon intereses\b/))) { if (plan || !/^(?:sin|con)/.test(m[0])) kind(m[0]); }
    if ((m = eat(new RegExp('\\b(?:pagando |de )?' + N + '(?: ?pesos)? ' + CADA + '\\b')))) { if (plan) per = num(m[1]); else { cut(0, 0); src = src.slice(0, m.index) + m[0] + src.slice(m.index + m[0].length); n = n.slice(0, m.index) + m[0] + n.slice(m.index + m[0].length); } }
  }
  // fecha
  const past = d => d > t0 ? null : d;
  if (eat(/\b(antier|anteayer|antes de ayer)\b/)) out.date = ymd(addDays(t0, -2));
  else if (eat(/\bayer\b/)) out.date = ymd(addDays(t0, -1));
  else if (eat(/\bhoy\b/)) out.date = ymd(t0);
  else if ((m = eat(/\b(?:el )?(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/))) { const mo = MESES.indexOf(m[2]); out.date = ymd(past(dayIn(t0.getFullYear(), mo, +m[1])) || dayIn(t0.getFullYear() - 1, mo, +m[1])); }
  else if ((m = eat(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/)) && +m[2] <= 12 && +m[1] <= 31) { const y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : t0.getFullYear(), d = dayIn(y, +m[2] - 1, +m[1]); out.date = ymd(past(d) || dayIn(t0.getFullYear() - 1, +m[2] - 1, +m[1])); }
  else if ((m = eat(/\bel (?:dia )?(\d{1,2})\b(?! ?(?:pesos|mil))/)) && +m[1] >= 1 && +m[1] <= 31) out.date = ymd(past(dayIn(t0.getFullYear(), t0.getMonth(), +m[1])) || dayIn(t0.getFullYear(), t0.getMonth() - 1, +m[1]));
  else if ((m = eat(/\bel (domingo|lunes|martes|miercoles|jueves|viernes|sabado)(?: pasado)?\b/))) out.date = ymd(addDays(t0, -(((t0.getDay() - DIASEM.indexOf(m[1]) + 7) % 7) || 7)));
  // tipo
  if (!out.loan && out.type === 'gasto' && !plan) {
    if (/\b(recibi|me pagaron|me depositaron|ingreso|cobre|sueldo|quincena|nomina de|aguinaldo)\b/.test(n)) out.type = 'ingreso';
    else if (/\b(retire|retiro|saque)\b/.test(n)) { out.type = 'retiro'; eat(/\b(retire|retiro|saque)(?: de(?:l)?)?(?: efectivo)?\b/); eat(/\b(?:de |del |en )?(?:el )?cajero\b/); }
  }
  // cuenta o tarjeta que se menciona, entre las que cumplen el filtro
  const used = a => S.txs.reduce((x, t) => (t.from === a.id || t.to === a.id) && (t.ts || 0) > x ? t.ts || 0 : x, 0);
  const find = (okT, txt = n) => {
    const has = p => new RegExp('(?:^|[^a-z0-9])(' + p.replace(/[^a-z0-9 ]/g, '.').replace(/ /g, '[^a-z0-9]+') + ')(?=$|[^a-z0-9])').exec(txt);
    let best = null;
    for (const a of S.accounts.filter(okT)) {
      const bank = nrm(a.bank).trim(), hits = []; let sc = 0;
      const hit = (p, w) => { const h = p && has(p); if (!h) return false; const i = h.index + h[0].length - h[1].length, pre = /\b(?:con|en|de)(?: la| el| mi)? *(?:tarjeta *)?$/.exec(txt.slice(0, i)); sc += w + (pre && /^con/.test(pre[0]) ? 2 : 0); hits.push([i, h[1].length]); return true; };
      if (bank) [bank, ...(BANKALIAS[bank.replace(/[^a-z0-9]/g, '')] || [])].some(p => hit(p, 3));
      if (a.last4) hit(String(a.last4), 4);
      const bw = words(bank), pw = words(a.product);
      for (const w of words(a.name)) if (w.length > 2 && !STOPW.has(w) && !bw.includes(w) && !/^(credito|debito|banco|cuenta|efectivo)$/.test(w)) hit(w, pw.includes(w) ? 1 : 2);
      if (sc >= 2) { const r = { a, sc, hits, u: used(a) }; if (!best || sc > best.sc || (sc === best.sc && r.u > best.u)) best = r; }
    }
    return best;
  };
  const cutHits = b => { for (const [i, len] of b.hits) { const pre = /\b(?:con|en|de|desde|a)?(?: ?\b(?:la|el|mi))? *(?:tarjeta *)?(?:de *)?$/.exec(n.slice(0, i)); cut(pre ? pre.index : i, len + (pre ? i - pre.index : 0)); } };
  // pago de tarjeta, mensualidad de una compra a meses o compromiso ("pagué la renta"). Si sobra algo más, es un gasto
  const payTry = () => {
    if (out.loan || plan || out.type !== 'gasto' || !(inst1 || /\b(pague|pago|abone|abono|liquide)\b/.test(n))) return;
    const s0 = src, n0 = n, no = () => { src = s0; n = n0; };
    const cs = /\b(?:con|desde)\b/.exec(n); let from = null, method = '';
    if (cs) { const seg = ' '.repeat(cs.index) + n.slice(cs.index), l = find(a => !isCredit(a), seg), c = find(isCredit, seg); if (c && (!l || c.sc > l.sc)) return; if (/\b(credito|tdc)\b/.test(seg)) return; if (l) { from = l.a.id; cutHits(l); } }
    if (eat(/\b(?:en |con )?(?:efectivo|cash)\b/)) method = 'efectivo'; else if (eat(/\b(?:por |con |desde )?(?:transferencia|spei)\b/)) method = 'transferencia'; else if (eat(/\b(?:con |desde )?(?:la |mi )?(?:tarjeta de )?(?:debito|tdd)\b/)) method = 'debito';
    const card = find(isCredit), tdc = /\b(tarjeta|tdc)\b/.test(n);
    if (card && /\ben (?:la |el )?$/.test(n.slice(0, card.hits[0][0]))) return no();
    const amt0 = (/\d[\d,]*(?:\.\d+)?/.exec(n) || [])[0], rest0 = () => words(n).filter(w => !/^\d+$/.test(w) && !(w in NUMW) && w !== 'mil' && w !== 'k' && !STOPW.has(w) && !PAYFILL.has(w));
    const all = rest0(), min = /\bminimo\b/.test(n);
    const src2 = () => { out.src = from || undefined; out.method = method || (from ? (acc(from).type === 'efectivo' ? 'efectivo' : 'debito') : ''); };
    // mensualidad de una compra a meses
    const insts = S.accounts.filter(a => isCredit(a) && (!card || a.id === card.a.id)).flatMap(c => activeInst(c).map(x => ({ c, x })));
    let it = insts.filter(({ x }) => all.some(w => w.length > 3 && words(x.t.desc).includes(w))).sort((a, b) => a.x.paid - b.x.paid)[0];
    if (it && !inst1 && !(amt0 == null || Math.abs(num(amt0) - it.x.per) <= 1)) it = null;
    if (!it && inst1 && insts.length === 1) it = insts[0];
    if (it) { out.type = 'pago'; out.acct = it.c.id; out.instOf = it.x.t.id; out.auto = it.x.per; out.payDesc = 'Mensualidad ' + it.x.n + ' de ' + it.x.of + ' • ' + (it.x.t.desc || catById(it.x.t.cat).name); if (card) cutHits(card); src2(); return; }
    // compromiso
    const bill = S.bills.filter(b => { const w = words(b.name).filter(x => x.length > 2 && !STOPW.has(x)); return w.length && w.every(x => all.includes(x)) && all.every(x => w.includes(x)); })[0];
    if (bill) { const t = today(); out.type = 'abono'; out.billId = bill.id; out.auto = Math.max(0, bill.kind === 'deuda' ? bill.amount - billAbonos(bill) : bill.amount - billPaidIn(bill, t.getFullYear(), t.getMonth())); src2(); return; }
    // tarjeta
    if (card) cutHits(card);
    if ((card || tdc || inst1) && !rest0().length && S.accounts.some(isCredit)) {
      const c = card ? card.a : S.accounts.filter(isCredit).sort((a, b) => (cardInfo(b).pngi > 0) - (cardInfo(a).pngi > 0) || cardInfo(a).showDue - cardInfo(b).showDue || used(b) - used(a))[0], ci = cardInfo(c);
      out.type = 'pago'; out.acct = c.id; out.auto = min ? ci.minRest : /\b(total|todo|completo|generar|liquide|corte)\b/.test(n) ? ci.pngi : 0; out.nada = out.auto <= 0 && (min || /\b(total|todo|completo|generar|liquide|corte)\b/.test(n)); src2(); return;
    }
    no();
  };
  payTry(); const paying = out.type === 'pago' || out.type === 'abono';
  // forma de pago
  if (paying) { /* ya se entendió con el pago */ }
  else if (eat(/\b(?:en |con )?(?:efectivo|cash)\b/)) out.method = 'efectivo';
  else if (eat(/\b(?:por |con )?(?:transferencia|transferi|spei)\b/)) out.method = 'transferencia';
  else if (eat(/\b(?:con |en |a )?(?:la |mi )?(?:tarjeta de |tarjeta )?(?:debito|tdd)\b/)) out.method = 'debito';
  else if (eat(/\b(?:con |en |a )?(?:la |mi )?(?:tarjeta de |tarjeta )?(?:credito|tdc)\b/)) out.method = 'credito';
  if (plan && !out.method) out.method = 'credito'; // a meses o a plazos solo con tarjeta de crédito
  const okT = a => out.type === 'ingreso' || out.type === 'retiro' ? !isCredit(a) && (out.type !== 'retiro' || a.type !== 'efectivo') : !out.method || (out.method === 'credito' ? isCredit(a) : out.method === 'efectivo' ? a.type === 'efectivo' : a.type === 'debito' || a.type === 'cuenta');
  const best = paying ? null : find(okT); if (best) { out.acct = best.a.id; cutHits(best); }
  // monto: con $ o "pesos" manda; si no, el número más grande que no sea una medida
  const nums = [...n.matchAll(/(\$ ?)?(\d{1,3}(?:[, ]\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)( ?mil\b(?: (\d{1,3})\b)?| ?k\b)?( ?(?:pesos|mxn|varos)\b)?/g)]
    .filter(x => x[1] || x[5] || !/^ ?(?:ml|kg|kilos?|g|gr|gramos|lt|lts|l|litros?|pzas?|piezas|%|x)\b/.test(n.slice(x.index + x[0].length)))
    .map(x => ({ i: x.index, len: x[0].length, sure: !!(x[1] || x[5]), v: parseFloat(x[2].replace(/[, ]/g, '')) * (x[3] ? 1000 : 1) + (x[4] ? +x[4] : 0) }));
  const pick = nums.sort((a, b) => b.sure - a.sure || b.v - a.v)[0];
  if (pick) { out.amount = Math.round(pick.v * 100) / 100; cut(pick.i, pick.len); }
  else {
    // cantidad dictada con palabras: "mil doscientos cincuenta"
    m = new RegExp('\\b' + RXNW + '(?: (?:y )?' + RXNW + ')*(?: pesos)?\\b').exec(n);
    if (m) { const tot = wordNum(m[0]); if (tot > 1) { out.amount = tot; cut(m.index, m[0].length); } }
  }
  eat(/\bpesos\b/);
  if (out.type === 'gasto') eat(/^\s*(?:gaste|pague|compre|gasto|pago)\b/);
  if (out.type === 'ingreso') eat(/\b(?:recibi|me pagaron|me depositaron|ingreso|cobre)\b/);
  let d = src.replace(/[$,;]+/g, ' ').replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 4; i++) d = d.replace(/^(?:de|del|en|con|por|para|a|al|y|la|el|un|una)\s+/i, '').replace(/(?:^|\s+)(?:de|del|en|con|por|para|a|al|y|la|el|mi|un|una)$/i, '').trim();
  out.desc = d ? d[0].toUpperCase() + d.slice(1, 80) : '';
  if (out.type === 'gasto' || out.type === 'ingreso') { out.cat = d || out.type === 'ingreso' ? guessCat(d + (out.type === 'ingreso' ? ' ' + nrm(raw) : ''), out.type === 'ingreso') : ''; }
  if (out.type === 'gasto' && !out.loan && !out.acct && !out.method && d) { // si antes registraste algo igual, usa la misma cuenta
    const k = words(d).filter(x => x.length > 3), x = k.length && [...S.txs].filter(t => t.type === 'gasto' && acc(t.from) && k.every(q => words(t.desc).includes(q))).sort((a, b) => b.date.localeCompare(a.date) || (b.ts || 0) - (a.ts || 0))[0];
    if (x) { out.acct = x.from; out.method = methodOf(x); }
  }
  if (paying) {
    if (!out.amount && out.auto) out.amount = Math.round(out.auto * 100) / 100; out.desc = out.payDesc || ''; delete out.cat;
    if (!out.src && !out.method) { const l = S.txs.filter(t => (out.type === 'pago' ? t.type === 'pago' && t.to === out.acct : t.billId === out.billId) && acc(t.from)).sort((a, b) => (b.ts || 0) - (a.ts || 0))[0]; if (l) { out.src = l.from; out.method = methodOf(l); } }
    out.ready = out.amount > 0; return out;
  }
  if (plan && out.method === 'credito') {
    if (per && out.amount && per > out.amount) [per, out.amount] = [out.amount, per];
    if (per && !out.amount && out.msi) out.amount = Math.round(per * out.msi * 100) / 100;
    if (per && out.msi && !sure && Math.abs(per * out.msi - out.amount) > out.amount * 0.01) plan = 'fijo';
    out.plan = plan; if (plan === 'fijo') out.fixedPay = per;
  }
  if (out.acct && !(out.method === 'transferencia' && !isCredit(acc(out.acct)))) out.method = { efectivo: 'efectivo', credito: 'credito' }[acc(out.acct).type] || (out.type === 'ingreso' ? 'transferencia' : 'debito');
  if (out.type === 'ingreso' && out.method === 'debito') out.method = 'transferencia';
  if (!out.plan) delete out.msi;
  out.ready = out.amount > 0 && (!out.plan || !!out.msi) && (out.plan !== 'fijo' || out.fixedPay > 0); return out;
}
const micSvg = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5 11.5a7 7 0 0 0 14 0M12 18.5v3"/></svg>';
const quickBox = () => `<div class="qk"><label for="qin">Registro rápido</label><div class="qkr"><input id="qin" type="text" enterkeyhint="done" autocomplete="off" placeholder="250 gasolina BBVA"><button type="button" id="qmic" aria-label="Dictar">${micSvg}</button></div><div id="qout" aria-live="polite"><span class="small mute">Escribe o dicta: un gasto, “6000 lavadora a 12 meses sin intereses” o “pagué 3000 a la BBVA”.</span></div></div>`;
let micOn = null;
function dictate(btn, inp) {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  const manual = () => { inp.focus(); toast('Toca aquí y usa el micrófono de tu teclado'); };
  if (micOn) { micOn.stop(); return; }
  if (!R) return manual();
  const r = new R(); r.lang = 'es-MX'; r.interimResults = true; r.maxAlternatives = 1; micOn = r;
  const end = () => { micOn = null; btn.classList.remove('on'); btn.setAttribute('aria-label', 'Dictar'); };
  r.onresult = e => { if (!inp.isConnected) return; inp.value = [...e.results].map(x => x[0].transcript).join(' '); inp.dispatchEvent(new Event('input')); };
  r.onerror = e => { end(); if (e.error === 'no-speech') toast('No te escuché. Inténtalo otra vez'); else if (e.error !== 'aborted') manual(); };
  r.onend = end;
  try { r.start(); btn.classList.add('on'); btn.setAttribute('aria-label', 'Detener dictado'); } catch (e) { end(); manual(); }
}
function bindQuick(dlg, apply) {
  const i = $('#qin', dlg), o = $('#qout', dlg); if (!i) return; const empty = o.innerHTML;
  const go = () => { const q = parseQuick(i.value); if (q.cobro) return loanPayForm(q.cobro, q.amount); if (q.loan) return loanForm({ who: q.who, amount: q.amount || '', from: q.acct, date: q.date, desc: q.desc }); const s = $('#saveb', dlg); if (s) s.click(); };
  i.oninput = () => {
    if (!i.value.trim()) { o.innerHTML = empty; apply(null); return; }
    const q = parseQuick(i.value);
    if (q.cobro) o.innerHTML = `<div class="qkc"><span class="chip acc">${esc(q.cobro.who)} te pagó</span>${q.amount ? `<span class="chip ok">${money(q.amount)}</span>` : ''}</div><button type="button" class="btn p" id="qgo">Registrar lo que te pagó</button>`;
    else if (q.loan) o.innerHTML = `<div class="qkc"><span class="chip acc">Préstamo${q.who ? ' a ' + esc(q.who) : ''}</span>${q.amount ? `<span class="chip">${money(q.amount)}</span>` : ''}</div><button type="button" class="btn p" id="qgo">Anotar lo que te debe</button>`;
    else {
      const r = apply(q), chip = (t, c = '') => t ? `<span class="chip ${c}">${esc(t)}</span>` : '', name = id => (acc(id) || {}).name || '';
      const T = { ingreso: 'Ingreso', pago: q.instOf ? 'Pago de mensualidad' : 'Pago de tarjeta', retiro: 'Retiro', abono: 'Pago de compromiso' }[q.type];
      const extra = q.fixedPay && q.msi ? q.fixedPay * q.msi - q.amount : 0;
      const how = q.plan === 'fijo' ? chip((q.msi ? q.msi + ' plazos fijos' : 'Plazos fijos') + (q.fixedPay ? ' de ' + money(q.fixedPay) : ''), 'acc') + (extra > 0.5 ? chip('+' + money(extra) + ' de intereses', 'warn') : '') : q.plan ? chip(q.msi ? q.msi + ' meses sin intereses' + (q.amount ? ' de ' + money(q.amount / q.msi) : '') : 'Meses sin intereses', 'acc') : q.type === 'gasto' && isCredit(acc(r.acct)) ? chip('Contado') : '';
      const paid = q.type === 'pago' || q.type === 'abono';
      o.innerHTML = `<div class="qkc">${chip(T, 'acc')}${chip(q.amount ? money(q.amount) : q.nada ? 'Ese pago ya está cubierto' : 'Falta el monto', q.amount || q.nada ? 'ok' : 'bad')}${r.cat ? chip(catById(r.cat).name) : ''}${chip(q.type === 'abono' ? (S.bills.find(b => b.id === q.billId) || {}).name : name(r.acct))}${q.instOf ? chip(q.desc) : ''}${how}${paid && r.src ? chip('Desde ' + name(r.src)) : ''}${chip(q.date === ymd(today()) ? 'Hoy' : fdayW(q.date))}</div>`
        + (q.plan && !q.msi ? `<div class="qkn">¿A cuántos ${q.plan === 'fijo' ? 'plazos' : 'meses'}?</div><div class="qkm">${[3, 6, 9, 12, 18, 24].map(k => `<button type="button" class="btn sm" data-qm="${k}">${k}</button>`).join('')}</div>` : q.plan === 'fijo' && !q.fixedPay ? '<div class="qkn">¿Cuánto pagas por mes? Agrega, por ejemplo, “650 al mes”.</div>' : '')
        + (q.ready ? '<button type="button" class="btn p" id="qgo">Guardar</button>' : '');
      $$('[data-qm]', o).forEach(b => b.onclick = () => { i.value = i.value.trim() + ' a ' + b.dataset.qm + (q.plan === 'fijo' ? ' plazos fijos' : ' msi'); i.oninput(); });
    }
    const b = $('#qgo', o); if (b) b.onclick = go;
  };
  i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const q = parseQuick(i.value); if (q.ready || q.loan || q.cobro) go(); } };
  $('#qmic', dlg).onclick = e => dictate(e.currentTarget, i);
}

/* ---------- 1.17: lo que te deben (préstamos y gastos divididos) ---------- */
/* loans: { id, who, amount, date, due, desc, pays: [{ id, date, amount }], split }. El dinero se mueve con movimientos
   tipo transfer ligados por loanId: kind 'prestamo' (sale de tu cuenta) y 'cobro' (regresa). No cuentan como gasto ni ingreso. */
const loanPaid = l => (l.pays || []).reduce((a, p) => a + (Number(p.amount) || 0), 0);
const loanRest = l => Math.max(0, Math.round((Number(l.amount) - loanPaid(l)) * 100) / 100);
const loanOpen = () => S.loans.filter(l => loanRest(l) > 0.005);
const loanOut = l => S.txs.find(t => t.loanId === l.id && t.kind === 'prestamo');
function loanRow(l) {
  const paid = loanPaid(l), rest = loanRest(l), p = l.amount ? Math.min(100, paid / l.amount * 100) : 0, late = rest && l.due && parse(l.due) < today();
  return `<div class="row" data-loan="${esc(l.id)}" style="display:block"><div class="lnh"><div class="mid"><div class="t">${esc(l.desc || (l.split ? 'Gasto dividido' : 'Préstamo'))}</div><div class="d wrap">${fdateS(l.date)}${l.due && rest ? ' • <span class="' + (late ? 'neg' : '') + '">' + (late ? 'debió pagar el ' : 'paga el ') + fdateS(l.due) + '</span>' : ''}${l.lost ? ' • perdonaste ' + money(l.lost) : ''}</div></div><b class="num">${money(rest || l.amount)}</b></div>${paid ? `<div class="bar" style="margin:8px 0 4px"><i class="ok" style="width:${p.toFixed(1)}%"></i></div><div class="small mute">Te ha pagado ${money(paid)} de ${money(l.amount)}</div>` : ''}<div class="btns" style="margin-top:8px">${rest ? `<button class="btn sm p" data-act="loan-pay" data-id="${esc(l.id)}">Me pagó</button><button class="btn sm" data-act="loan-ask" data-id="${esc(l.id)}">Recordarle</button>` : '<span class="chip ok">Pagado</span>'}<button class="btn sm" data-act="loan-edit" data-id="${esc(l.id)}">Editar</button></div></div>`;
}
V.deben = () => {
  const open = loanOpen(), done = S.loans.filter(l => !open.includes(l)), tot = open.reduce((a, l) => a + loanRest(l), 0), L = lay(), by = {};
  for (const l of [...open].sort((a, b) => a.date.localeCompare(b.date))) { const k = nrm(l.who).trim(); (by[k] = by[k] || []).push(l); }
  const ppl = Object.values(by).map(ls => ({ n: ls[0].who, ls, t: ls.reduce((a, l) => a + loanRest(l), 0), due: ls.map(l => l.due).filter(Boolean).sort()[0] })).sort((a, b) => b.t - a.t);
  const secs = [
    L === 'mosaicos' && ppl.length ? { id: 'total', title: 'Te deben en total', val: money(tot), wide: true, dark: true, sub: ppl.length + (ppl.length === 1 ? ' persona' : ' personas') + ' • ' + open.length + (open.length === 1 ? ' cuenta pendiente' : ' cuentas pendientes'), html: ppl.map(p => `<div class="frow"><span>${esc(p.n)}</span><b class="num">${money(p.t)}</b></div>`).join('') } : null,
    ...ppl.map(p => ({ id: 'p-' + nrm(p.n).trim(), grp: 'open', title: p.n, val: money(p.t), cls: p.due && parse(p.due) < today() ? 'neg' : '', sub: p.due ? (parse(p.due) < today() ? 'Debió pagar el ' : 'Paga el ') + fdateS(p.due) : p.ls.length === 1 ? p.ls[0].desc || 'Desde el ' + fdateS(p.ls[0].date) : p.ls.length + ' cuentas', html: p.ls.map(loanRow).join('') })),
    done.length ? { id: 'done', grp: 'done', title: 'Ya te pagaron', val: String(done.length), sub: 'Toca para ver la lista', html: [...done].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30).map(l => `<div class="small mute" style="margin-top:10px;font-weight:700">${esc(l.who)}</div>` + loanRow(l)).join('') } : null
  ];
  return `<div class="ph"><h2>Me deben</h2><div class="btns"><button class="btn" data-act="split-new">Dividir gasto</button><button class="btn p" data-act="loan-new">+ Préstamo</button></div></div>
  <p class="help">Anota aquí el dinero que prestas y los gastos que pagas por otros. Baja del saldo de tu cuenta, pero no cuenta como gasto tuyo. Cuando te paguen toca “Me pagó” y el dinero regresa a la cuenta que elijas.</p>
  ${S.loans.length ? (L !== 'mosaicos' && ppl.length ? `<section class="hero mini"><div><div class="k">Te deben</div><div class="v num">${money(tot)}</div></div><div><div class="k">Personas</div><div class="v num">${ppl.length}</div></div></section>` : '') + (ppl.length ? '' : '<div class="card empty"><b>Nadie te debe</b>Todo lo que prestaste ya te lo pagaron.</div>') + layoutSecs('deben', secs, [['open', 'Por cobrar'], ['done', 'Ya te pagaron']])
    : '<div class="card empty"><b>Nadie te debe</b>¿Prestaste dinero o pagaste la cuenta de todos? Anótalo aquí para que no se te olvide cobrarlo.</div>'}`;
};
const whoList = () => `<datalist id="whol">${[...new Set(S.loans.map(l => l.who))].map(w => `<option value="${esc(w)}">`).join('')}</datalist>`;
const acctOpts = (sel, none, list = S.accounts) => opts(list.map(a => [a.id, a.name + (a.last4 ? ' •••• ' + a.last4 : '')]), sel, none);
const loanTx = (l, from, extra) => ({ id: uid(), ts: Date.now(), type: 'transfer', kind: 'prestamo', loanId: l.id, amount: l.amount, date: l.date, from, method: methodOf({ from }), desc: '', ...extra });
function loanForm(l = {}) {
  l = { date: ymd(today()), pays: [], ...l }; const ot = l.id ? loanOut(l) : null, from = ot ? ot.from : l.id ? '' : l.from || (S.accounts.find(a => !isCredit(a)) || {}).id;
  const body = `${whoList()}<form class="f" id="lf" onsubmit="return false">
   <label>¿A quién?<input name="who" list="whol" value="${esc(l.who || '')}" placeholder="Ej. Luis" maxlength="40"></label>
   <label>¿Cuánto?<input name="amount" type="number" inputmode="decimal" step="0.01" min="0" value="${esc(l.amount || '')}" placeholder="0.00"></label>
   <label>Fecha<input name="date" type="date" value="${esc(l.date)}"></label>
   <label>¿Cuándo te paga? (opcional)<input name="due" type="date" value="${esc(l.due || '')}"></label>
   <label class="full">¿De dónde salió el dinero?<select name="from">${acctOpts(from, 'No descontar de ninguna cuenta')}</select></label>
   <label class="full">Nota (opcional)<input name="desc" value="${esc(l.desc || '')}" placeholder="Ej. Para la llanta" maxlength="60"></label>
   ${l.id && l.pays.length ? `<fieldset style="display:block"><legend>Lo que te ha pagado</legend>${[...l.pays].sort((a, b) => b.date.localeCompare(a.date)).map(p => `<div class="row" style="padding:6px 0"><div class="mid"><div class="t num pos">${money(p.amount)}</div><div class="d">${fdate(p.date)}</div></div><button type="button" class="x" data-rmp="${esc(p.id)}" aria-label="Quitar pago">×</button></div>`).join('')}</fieldset>` : ''}
   ${l.id && loanRest(l) ? '<div class="full"><button type="button" class="btn sm" id="lostb">Ya no me lo va a pagar</button></div>' : ''}
  </form>`;
  modal(l.id ? 'Editar lo que te debe' : 'Me deben', body, (l.id ? '<button class="btn d" id="delb">Eliminar</button><span class="sp"></span>' : '') + '<button class="btn" data-close="1">Cancelar</button><button class="btn p" id="saveb">Guardar</button>', dlg => {
    const f = $('#lf', dlg); let pays = [...l.pays]; const gone = [];
    $$('[data-rmp]', dlg).forEach(b => b.onclick = () => { gone.push(b.dataset.rmp); pays = pays.filter(p => p.id !== b.dataset.rmp); b.closest('.row').remove(); });
    $('#saveb', dlg).onclick = () => {
      if (!need(dlg, ['who', 'amount', 'date'])) return; const v = formData(f), amount = Math.round(Number(v.amount) * 100) / 100;
      if (pays.reduce((a, p) => a + p.amount, 0) > amount + 0.005) { toast('Ya te ha pagado más que ese monto'); f.amount.focus(); return; }
      const { from: _f, ...base } = l, n = { ...base, id: l.id || uid(), ts: l.ts || Date.now(), who: v.who, amount, date: v.date, due: v.due, desc: v.desc, pays };
      closeModal();
      for (const id of gone) { const t = S.txs.find(x => x.payId === id); if (t) del('txs', t.id); }
      if (v.from) put('txs', ot ? { ...ot, amount, date: n.date, from: v.from, method: methodOf({ from: v.from }) } : loanTx(n, v.from)); else if (ot) del('txs', ot.id);
      put('loans', n); toast(l.id ? 'Cambios guardados' : n.who + ' te debe ' + money(amount));
    };
    if (l.id) {
      $('#delb', dlg).onclick = () => ask('Eliminar lo de ' + l.who, 'Se borra la cuenta pendiente y el dinero regresa al saldo de donde salió, como si nunca lo hubieras prestado. Si ya no te lo va a pagar, usa mejor “Ya no me lo va a pagar”.', 'Eliminar', () => { const ts = S.txs.filter(t => t.loanId === l.id); ts.forEach(t => del('txs', t.id)); del('loans', l.id); toast('Eliminado', () => { ts.forEach(t => put('txs', t)); put('loans', l); }); });
      const lb = $('#lostb', dlg); if (lb) lb.onclick = () => { const rest = loanRest(l); ask('¿No te lo va a pagar?', 'Los ' + money(rest) + ' que faltan se pasan a tus gastos y ' + l.who + ' ya no aparece como pendiente.', 'Pasar a gastos', () => {
        const paid = loanPaid(l), cat = (cats().find(c => c.id === 'otros') || cats()[0] || {}).id;
        if (ot) { if (paid > 0) put('txs', { ...ot, amount: paid }); else del('txs', ot.id); put('txs', { id: uid(), ts: Date.now(), type: 'gasto', amount: rest, date: ot.date, from: ot.from, method: ot.method || methodOf(ot), cat, desc: 'No pagó ' + l.who, ...(ot.splitId ? { splitId: ot.splitId } : {}) }); }
        put('loans', { ...l, amount: paid, lost: (l.lost || 0) + rest }); toast(ot ? 'Pasó a tus gastos' : 'Listo'); }); };
    }
  });
}
function loanPayForm(l, amt0) {
  const rest = loanRest(l), last = S.txs.filter(t => t.kind === 'cobro').sort((a, b) => (b.ts || 0) - (a.ts || 0))[0], ot = loanOut(l), liq = S.accounts.filter(a => !isCredit(a));
  const sel = (last && acc(last.to) || (ot && !isCredit(acc(ot.from)) && acc(ot.from)) || liq[0] || {}).id;
  modal(l.who + ' te pagó', `<form class="f" id="pf" onsubmit="return false"><label>¿Cuánto?<input name="amount" type="number" inputmode="decimal" step="0.01" min="0" value="${(amt0 > 0 ? Math.min(amt0, rest) : rest).toFixed(2)}"><span class="hint">Te debe ${money(rest)}</span></label><label>Fecha<input name="date" type="date" value="${ymd(today())}"></label><label class="full">¿A dónde llegó?<select name="to">${acctOpts(sel, 'No sumar a ninguna cuenta', liq)}</select></label></form>`, '<button class="btn" data-close="1">Cancelar</button><button class="btn p" id="saveb">Guardar</button>', dlg => {
    $('#saveb', dlg).onclick = () => {
      if (!need(dlg, ['amount', 'date'])) return; const v = formData($('#pf', dlg)), amt = Math.round(Number(v.amount) * 100) / 100;
      if (amt > rest + 0.005) { toast('Solo te debe ' + money(rest)); return; }
      const p = { id: uid(), date: v.date, amount: amt }, n = { ...l, pays: [...(l.pays || []), p] }; closeModal();
      if (v.to) put('txs', { id: uid(), ts: Date.now(), type: 'transfer', kind: 'cobro', loanId: l.id, payId: p.id, amount: amt, date: v.date, to: v.to, desc: '' });
      put('loans', n); toast(loanRest(n) ? 'Le falta pagarte ' + money(loanRest(n)) : l.who + ' ya no te debe nada de esto');
    };
  });
}
async function loanAsk(l) {
  EXPORTING = true; const r = money(loanRest(l)); EXPORTING = false;
  const text = `Hola ${l.who}, te recuerdo que quedan pendientes ${r}${l.desc ? ' de “' + l.desc + '”' : ''} del ${fdateS(l.date)}. ¡Gracias!`;
  try { if (navigator.share) { await navigator.share({ text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast('Mensaje copiado: pégalo en WhatsApp'); } catch (e) { modal('Mensaje para ' + l.who, `<p>${esc(text)}</p>`, '<button class="btn p" data-close="1">Listo</button>'); }
}
/* Dividir un gasto: tu parte queda como gasto y la de los demás como préstamo, todo con el mismo splitId */
function splitForm(t) {
  if (!S.accounts.length) return txForm();
  const base = t || { date: ymd(today()), from: (cardRank()[0] && cardRank()[0].rank === 0 ? cardRank()[0].c : S.accounts[0]).id };
  modal('Dividir gasto', `${whoList()}<form class="f" id="sf" onsubmit="return false">
   <label>Total de la cuenta<input name="amount" type="number" inputmode="decimal" step="0.01" min="0" value="${esc(base.amount || '')}" placeholder="0.00"></label>
   <label>Fecha<input name="date" type="date" value="${esc(base.date)}"></label>
   <label class="full">¿Qué fue?<input name="desc" value="${esc(base.desc || '')}" placeholder="Ej. Cena de Navidad" maxlength="60"></label>
   <label>¿Con qué pagaste?<select name="from">${acctOpts(base.from)}</select></label>
   <label>Categoría<select name="cat">${opts(cats().map(c => [c.id, c.name]), base.cat || 'comida')}</select></label>
   <div class="full"><span class="small mute" style="font-weight:700">¿Entre quiénes?</span><div id="spl"></div><div class="btns" style="margin-top:8px"><button type="button" class="btn sm" id="spadd">+ Persona</button><button type="button" class="btn sm" id="speq">Partes iguales</button></div></div></form>`, '<button class="btn" data-close="1">Cancelar</button><button class="btn p" id="saveb">Guardar</button>', dlg => {
    const f = $('#sf', dlg), box = $('#spl', dlg); let P = [{ me: true, a: '' }, { n: '', a: '' }], auto = true;
    const cents = v => Math.round((Number(v) || 0) * 100);
    const equal = () => { const tot = cents(f.amount.value), k = P.length, b = Math.floor(tot / k); let r = tot - b * k; P.forEach((p, i) => { p.a = tot ? ((b + (i >= k - r ? 1 : 0)) / 100).toFixed(2) : ''; }); };
    // tu parte absorbe la diferencia cuando cambias la de alguien más
    const mine = () => { P[0].a = ((cents(f.amount.value) - P.slice(1).reduce((a, p) => a + cents(p.a), 0)) / 100).toFixed(2); };
    const draw = () => { box.innerHTML = P.map((p, i) => `<div class="spr"><input ${p.me ? 'value="Yo" disabled' : `list="whol" value="${esc(p.n)}" placeholder="Nombre" maxlength="40"`} data-n="${i}" aria-label="Nombre"><input type="number" inputmode="decimal" step="0.01" min="0" value="${esc(p.a)}" placeholder="0.00" data-a="${i}" aria-label="Le toca" ${p.me ? 'disabled' : ''}>${p.me || P.length < 3 ? '<span></span>' : `<button type="button" class="x" data-x="${i}" aria-label="Quitar">×</button>`}</div>`).join('');
      $$('[data-n]', box).forEach(x => x.oninput = () => { P[+x.dataset.n].n = x.value; });
      $$('[data-a]', box).forEach(x => x.oninput = () => { auto = false; P[+x.dataset.a].a = x.value; mine(); $('[data-a="0"]', box).value = P[0].a; });
      $$('[data-x]', box).forEach(x => x.onclick = () => { P.splice(+x.dataset.x, 1); auto ? equal() : mine(); draw(); }); };
    f.amount.oninput = () => { auto ? equal() : mine(); draw(); };
    $('#spadd', dlg).onclick = () => { P.push({ n: '', a: '' }); if (auto) equal(); draw(); const l = $$('[data-n]', box).pop(); l.focus(); };
    $('#speq', dlg).onclick = () => { auto = true; equal(); draw(); }; equal(); draw();
    $('#saveb', dlg).onclick = () => {
      if (!need(dlg, ['amount', 'date'])) return; const v = formData(f), others = P.slice(1).filter(p => cents(p.a) > 0);
      if (!others.length) { toast('Escribe cuánto le toca a cada quien'); return; }
      if (others.some(p => !p.n.trim())) { toast('Falta el nombre de una persona'); $$('[data-n]', box).find(x => !x.value).focus(); return; }
      mine(); const me = cents(P[0].a) / 100; if (me < 0) { toast('Las partes suman más que el total'); return; }
      closeModal(); const sid = (t && t.splitId) || uid(), method = methodOf({ from: v.from });
      if (me > 0) put('txs', { ...(t || { id: uid(), ts: Date.now() }), type: 'gasto', amount: me, date: v.date, from: v.from, method: t && t.from === v.from && t.method || method, cat: v.cat, desc: v.desc, splitId: sid }); else if (t) del('txs', t.id);
      for (const p of others) { const l = { id: uid(), ts: Date.now(), who: p.n.trim(), amount: cents(p.a) / 100, date: v.date, due: '', desc: v.desc || catById(v.cat).name, pays: [], split: true }; put('txs', loanTx(l, v.from, { splitId: sid })); put('loans', l); }
      toast('Te deben ' + money(others.reduce((a, p) => a + cents(p.a), 0) / 100) + ' de esta cuenta');
    };
  });
}

/* ---------- 1.17: importar estado de cuenta (Excel, CSV o PDF). Todo se lee en el teléfono ---------- */
const MON3 = { ene: 0, jan: 0, feb: 1, mar: 2, abr: 3, apr: 3, may: 4, jun: 5, jul: 6, ago: 7, aug: 7, sep: 8, set: 8, oct: 9, nov: 10, dic: 11, dec: 11 };
const RXD = /^\s*(?:(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?!\d)|(\d{1,2})[-\/.](\d{1,2})(?:[-\/.](\d{4}|\d{2}))?(?!\d)|(\d{1,2})[-\/. ]{1,3}(?:de )?(ene|jan|feb|mar|abr|apr|may|jun|jul|ago|aug|sep|set|oct|nov|dic|dec)[a-z]*\.?(?:[-\/. ]{1,3}(?:de(?:l)? )?(\d{4}|\d{2})(?![\d,.]))?|(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)[a-z]*\.?[-\/ ](\d{1,2})(?!\d)(?:,? (\d{4})(?!\d))?)(?:[T ]+\d{1,2}:\d{2}(?::\d{2})?)?/i;
const y4 = y => y == null || y === '' ? null : +y < 100 ? 2000 + +y : +y;
function readDate(s) {
  if (s instanceof Date) return isNaN(s) ? null : { y: s.getFullYear(), m: s.getMonth(), d: s.getDate(), len: 0 };
  const x = RXD.exec(nrm(s)); if (!x) return null; let r;
  if (x[1]) r = { y: +x[1], m: +x[2] - 1, d: +x[3] };
  else if (x[4]) r = { y: y4(x[6]), m: +x[5] - 1, d: +x[4], num: true };
  else if (x[7]) r = { y: y4(x[9]), m: MON3[x[8].slice(0, 3)], d: +x[7] };
  else r = { y: y4(x[12]), m: MON3[x[10].slice(0, 3)], d: +x[11] };
  r.len = x[0].length; return r;
}
function fixDates(rows) { // día/mes o mes/día según el archivo, y año cuando no viene
  const nums = rows.filter(r => r.dt.num), us = nums.some(r => r.dt.m > 11) && !nums.some(r => r.dt.d > 12), t0 = today(), lim = addDays(t0, 3);
  return rows.map(r => { let { y, m, d, num } = r.dt; if (num && us) [m, d] = [d - 1, m + 1]; if (m > 11 || m < 0 || d < 1 || d > 31) return null; if (!y) { y = t0.getFullYear(); if (new Date(y, m, d) > lim) y--; } if (d > dim(y, m) || y < 2000 || y > 2100) return null; const { dt, ...o } = r; return { ...o, date: ymd(new Date(y, m, d)) }; }).filter(Boolean);
}
function readAmt(v) {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  let s = String(v ?? '').replace(/\u2212/g, '-').replace(/\s|\$|mxn|mn\b|m\.n\./gi, ''); if (!s) return null;
  const neg = /^\(.*\)$/.test(s) || /^-|-$/.test(s) || /cr$/i.test(s); s = s.replace(/[()+-]|cr$|db$/gi, '');
  if (/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(s) || /^\d+,\d{2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
  return /^\d+(\.\d+)?$|^\.\d+$/.test(s) ? (neg ? -1 : 1) * parseFloat(s) : null;
}
const RXABONO = /\b(su pago|pago recibido|gracias|abono|deposito|devoluc|reembolso|bonificac|cashback|spei recibido|transferencia recibida|recibiste|nomina|pago tdc|pago interbancario|rendimiento|intereses? ganados?|saldo a favor)/;
const RXSKIP = /^(saldo|total|subtotal|limite|pago minimo|pago para no|credito disponible|periodo|fecha|corte)\b/;
const instOfDesc = d => { const m = /\b(\d{1,2}) ?(?:de|\/) ?(\d{1,2})\b/.exec(nrm(d)); return m && +m[1] >= 1 && +m[1] <= +m[2] && +m[2] >= 2 && +m[2] <= 60 ? { n: +m[1], of: +m[2] } : null; };
function tableRows(aoa, credit) {
  const H = c => nrm(c).replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim(); let hi = -1, col = {};
  const K = { date: /^(fecha|date|dia\b)/, desc: /(descripcion|concepto|detalle|comercio|establecimiento|description|movimiento)/, out: /^(cargos?|retiros?|debe|debito|egresos?|withdrawals?|debit)\b/, inn: /^(abonos?|depositos?|haber|credito|ingresos?|credit|deposits?)\b/, amt: /(monto|importe|cantidad|amount|valor)/, type: /^(tipo|naturaleza|cargo abono|type)/, bal: /saldo|balance/ };
  for (let i = 0; i < Math.min(aoa.length, 60) && hi < 0; i++) {
    const h = (aoa[i] || []).map(H), c = {};
    h.forEach((t, j) => { if (!t || t.length > 40) return; if (c.type == null && (t === 'cargo abono' || K.type.test(t))) c.type = j; else if (K.bal.test(t)) c.bal ??= j; else if (K.date.test(t)) c.date ??= j; else if (K.amt.test(t)) c.amt ??= j; else if (K.out.test(t)) c.out ??= j; else if (K.inn.test(t)) c.inn ??= j; else if (K.desc.test(t)) c.desc ??= j; });
    if (c.date != null && (c.amt != null || c.out != null || c.inn != null)) { hi = i; col = c; }
  }
  const body = aoa.slice(hi + 1).filter(r => r && r.some(x => x !== '' && x != null)), N = Math.max(0, ...body.map(r => r.length));
  if (hi < 0) { // sin encabezados: se deduce por el contenido
    const cnt = f => Array.from({ length: N }, (_, j) => body.filter(r => f(r[j])).length), best = a => a.indexOf(Math.max(...a));
    const ds = cnt(v => typeof v !== 'number' && readDate(v)); if (!N || Math.max(...ds) < Math.max(1, body.length * 0.4)) return []; col.date = best(ds);
    const am = cnt(v => v !== '' && v != null && readAmt(v) != null && !(v instanceof Date)); am[col.date] = 0; const c1 = am.map((v, j) => [v, j]).filter(x => x[0] >= body.length * 0.4); if (!c1.length) return []; col.amt = c1.sort((a, b) => a[1] - b[1])[0][1];
  }
  if (col.desc == null) { const len = Array.from({ length: N }, (_, j) => j === col.date || Object.values(col).includes(j) ? 0 : body.reduce((a, r) => a + (typeof r[j] === 'string' && readAmt(r[j]) == null && !readDate(r[j]) ? r[j].length : 0), 0)); if (N && Math.max(...len)) col.desc = len.indexOf(Math.max(...len)); }
  const rows = []; let signed = false;
  for (const r of body) {
    const dv = r[col.date], dt = typeof dv === 'number' && dv > 36000 && dv < 73000 ? readDate(ymd(new Date(1899, 11, 30 + Math.floor(dv)))) : readDate(dv); if (!dt) continue; const desc = String(r[col.desc] ?? '').replace(/\s+/g, ' ').trim(); if (RXSKIP.test(nrm(desc)) && !/^(corte|fecha|periodo)/.test(nrm(desc))) continue;
    let a = null, dir = 0; const o = col.out != null ? readAmt(r[col.out]) : null, i = col.inn != null ? readAmt(r[col.inn]) : null;
    if (o) { a = o; dir = 1; } else if (i) { a = i; dir = -1; }
    else if (col.amt != null) { a = readAmt(r[col.amt]); const ty = col.type != null ? H(r[col.type]) : ''; if (/^(cargo|debito|retiro|compra|egreso|gasto|c$|d$|debit)/.test(ty) && ty !== 'c') dir = 1; else if (/^(abono|credito|deposito|pago|ingreso|a$|credit)/.test(ty)) dir = -1; if (a < 0) signed = true; }
    if (!a) continue; rows.push({ dt, desc, amount: Math.abs(a), dir, neg: a < 0 });
  }
  // una sola columna con signo: en crédito lo positivo es cargo; en débito lo negativo es cargo
  for (const r of rows) { if (!r.dir) r.dir = signed ? ((credit ? r.neg : !r.neg) ? -1 : 1) : RXABONO.test(nrm(r.desc)) ? -1 : 1; delete r.neg; }
  return fixDates(rows);
}
const RXM = /(?:([+\-\u2212])\s*)?\$?\s*(?:([+\-\u2212])\s*)?(\d{1,3}(?:,\d{3})+\.\d{2}|\d+\.\d{2})(?!\d)(?:\s*(-|cr\b))?/gi;
function pdfRows(lines, credit) {
  const rows = []; let cols = null, prevBal = null;
  for (const L of lines) {
    const s = L.s, ns = nrm(s), at = i => L.x[Math.min(i, L.x.length - 1)];
    // encabezado con columnas de cargos y abonos: después cada importe se asigna a la columna más cercana
    const ho = /\b(cargos?|retiros?)\b/.exec(ns), hi = /\b(abonos?|depositos?)\b/.exec(ns), hb = /\bsaldos?\b/.exec(ns);
    if (ho && hi && !/\d{2}\.\d{2}|\d+\.\d{2}/.test(ns) && ns.length < 160) { const mid = h => (at(h.index) + at(h.index + h[0].length - 1)) / 2; cols = { o: mid(ho), i: mid(hi), b: hb ? mid(hb) : null }; continue; }
    const d1 = readDate(s); if (!d1) { const pb = /saldo (?:anterior|inicial)/.test(ns) && [...s.matchAll(RXM)].pop(); if (pb) prevBal = readAmt(pb[3]); continue; }
    let i = d1.len; const d2 = readDate(s.slice(i)); if (d2) i += d2.len;
    const ms = [...s.slice(i).matchAll(RXM)].map(m => ({ i: m.index + i, end: m.index + i + m[0].length, v: readAmt(m[3]), sg: m[1] || m[2] ? (/\+/.test(m[1] || m[2]) ? 1 : -1) : m[4] ? -1 : 0, x: (at(m.index + i + m[0].trimEnd().length - 1) + at(m.index + i + m[0].indexOf(m[3]))) / 2 })); if (!ms.length) continue;
    let desc = s.slice(i, ms[0].i).replace(/\s+/g, ' ').replace(/[$+\-\s]+$/, '').trim(); if (RXSKIP.test(nrm(desc)) || !desc) { if (/^saldo/.test(nrm(desc))) prevBal = ms[ms.length - 1].v; continue; }
    const row = { dt: d1, desc }; const inst = instOfDesc(s.slice(ms[0].end)) || instOfDesc(desc);
    if (credit && inst && ms.length >= 3) { row.amount = ms[2].v; row.dir = 1; row.inst = inst; }
    else if (cols && !credit) {
      const near = m => { const c = [['o', cols.o], ['i', cols.i]]; if (cols.b != null) c.push(['b', cols.b]); return c.sort((a, b) => Math.abs(a[1] - m.x) - Math.abs(b[1] - m.x))[0][0]; };
      const a = ms.find(m => near(m) !== 'b') || ms[0]; row.amount = a.v; row.dir = near(a) === 'i' ? -1 : 1; const b = ms.find(m => near(m) === 'b' && m !== a); if (b) prevBal = b.v;
    } else {
      const bal = !credit && ms.length > 1 ? ms[ms.length - 1].v : null, a = credit ? ms[ms.length - 1] : ms[0]; row.amount = a.v;
      if (a.sg) row.dir = credit ? a.sg : -a.sg;
      else if (bal != null && prevBal != null && Math.abs(prevBal - a.v - bal) < 0.02) row.dir = 1;
      else if (bal != null && prevBal != null && Math.abs(prevBal + a.v - bal) < 0.02) row.dir = -1;
      else row.dir = RXABONO.test(nrm(desc)) ? -1 : 1;
      if (bal != null) prevBal = bal;
    }
    if (row.amount) rows.push(row);
  }
  return fixDates(rows);
}
async function pdfLines(buf, password) {
  const base = new URL('vendor/', document.baseURI), lib = await import(new URL('pdf.min.mjs', base)); lib.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', base).href;
  const doc = await lib.getDocument({ data: buf, password, isEvalSupported: false, disableFontFace: true }).promise, out = [];
  try {
    for (let p = 1; p <= Math.min(doc.numPages, 60); p++) {
      const its = (await (await doc.getPage(p)).getTextContent()).items.filter(i => i.str && i.str.trim()).map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width })).sort((a, b) => b.y - a.y);
      const rows = []; for (const i of its) { const r = rows[rows.length - 1]; if (r && Math.abs(r.y - i.y) < 3) r.l.push(i); else rows.push({ y: i.y, l: [i] }); }
      for (const r of rows) { let s = '', x = []; for (const i of r.l.sort((a, b) => a.x - b.x)) { const e = r.e; if (s && i.x - e > 1) { s += ' '; x.push(i.x); } for (let k = 0; k < i.s.length; k++) x.push(i.x + i.w * k / i.s.length); s += i.s; r.e = i.x + i.w; } out.push({ s, x }); }
    }
  } finally { doc.destroy(); }
  return out;
}
function csvRows(txt) {
  const head = txt.split(/\r?\n/).slice(0, 30).join('\n'), n = c => head.split(c).length, sep = ['\t', ';', '|', ','].sort((a, b) => n(b) - n(a))[0], S0 = n(';') > 5 && n(';') >= n(',') / 3 ? ';' : sep;
  const out = []; let row = [], cell = '', q = false;
  for (let i = 0; i < txt.length; i++) { const c = txt[i]; if (q) { if (c === '"') { if (txt[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; } else if (c === '"' && !cell.trim()) { q = true; cell = ''; } else if (c === S0) { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell.replace(/\r$/, '')); out.push(row); row = []; cell = ''; } else cell += c; }
  if (cell || row.length) { row.push(cell); out.push(row); } return out;
}
async function readStatement(file, credit, password) {
  const buf = await file.arrayBuffer(), u = new Uint8Array(buf), sig = String.fromCharCode(...u.slice(0, 5));
  if (sig.startsWith('%PDF')) { const lines = await pdfLines(u, password); if (!lines.length) throw new Error('Este PDF es una imagen y no se puede leer. Descarga el original desde la página o la app de tu banco.'); return pdfRows(lines, credit); }
  if (sig.startsWith('PK') || (u[0] === 0xD0 && u[1] === 0xCF) || /\.xlsx?$/i.test(file.name)) {
    await loadScript(inFrame ? 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js' : 'vendor/xlsx.full.min.js'); const X = window.XLSX, wb = X.read(u, { type: 'array', cellNF: true });
    let best = []; for (const nm of wb.SheetNames) { const ws = wb.Sheets[nm]; for (const k in ws) { const c = ws[k]; if (k[0] !== '!' && c.t === 'n' && X.SSF.is_date(c.z || '')) { const p = X.SSF.parse_date_code(c.v); if (p && p.y > 1990) { c.t = 's'; c.v = c.w = p.y + '-' + pad(p.m) + '-' + pad(p.d); } } } const r = tableRows(X.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' }), credit); if (r.length > best.length) best = r; } return best;
  }
  let txt = new TextDecoder('utf-8').decode(u); if (txt.includes('\ufffd')) txt = new TextDecoder('windows-1252').decode(u); return tableRows(csvRows(txt.replace(/^\ufeff/, '')), credit);
}
// Empareja lo del banco con lo ya anotado: mismo monto y sentido, con hasta 5 días de diferencia
function matchRows(rows, a) {
  const pool = [], seen = {}, spl = new Set();
  for (const t of S.txs) {
    if (t.from !== a.id && t.to !== a.id) continue; const dir = t.from === a.id ? 1 : -1;
    if (Number(t.msi) > 1 && isCredit(a)) { for (const q of msiSchedule(a, t)) pool.push({ t, dir: 1, amt: q.amount, date: ymd(q.date), slack: 35, inst: true }); pool.push({ t, dir: 1, amt: Number(t.amount), date: t.date }); continue; }
    if (t.splitId && dir === 1) { if (seen[t.splitId]) { seen[t.splitId].amt += Number(t.amount); seen[t.splitId].ts.push(t); if (t.type === 'gasto') seen[t.splitId].t = t; } else pool.push(seen[t.splitId] = { t, ts: [t], dir, amt: Number(t.amount), date: t.date }); continue; }
    pool.push({ t, dir, amt: Number(t.amount), date: t.date });
  }
  if (isCredit(a)) for (const p of a.prevInst || []) for (const q of prevSchedule(a, p)) pool.push({ t: prevPseudo(p), dir: 1, amt: q.amount, date: ymd(q.date), slack: 35, inst: true });
  const pairs = []; rows.forEach((r, i) => pool.forEach((p, j) => { if (p.dir !== r.dir || Math.abs(p.amt - r.amount) > (p.inst ? 0.5 : 0.011)) return; const dd = Math.abs(diffDays(parse(p.date), parse(r.date))); if (dd <= (p.slack || 5) || (p.inst && r.inst)) pairs.push([dd, i, j]); }));
  const used = new Set(); for (const [, i, j] of pairs.sort((x, y) => x[0] - y[0])) { if (rows[i].m || used.has(j)) continue; rows[i].m = pool[j].t; used.add(j); }
  pool.forEach((p, j) => { if (used.has(j)) (p.ts || [p.t]).forEach(t => spl.add(t.id)); }); return spl;
}
function importForm(acctId) {
  if (!S.accounts.some(a => a.type !== 'efectivo')) { modal('Primero agrega tu tarjeta o cuenta', '<p>Para comparar tu estado de cuenta necesito saber a cuál pertenece.</p>', '<button class="btn" data-act="new-acc">Cuenta o débito</button><button class="btn p" data-act="new-card">Tarjeta de crédito</button>'); return; }
  const list = [...S.accounts.filter(isCredit), ...S.accounts.filter(a => a.type === 'debito' || a.type === 'cuenta')];
  modal('Importar estado de cuenta', `<p class="help">Sube el archivo de tu banco y te digo qué movimientos te faltó anotar. Se lee aquí mismo, en tu teléfono: no se envía a ningún lado. Nada se guarda hasta que tú lo revises.</p>
  <form class="f" id="imf" onsubmit="return false"><label class="full">¿De qué tarjeta o cuenta es?<select name="acct">${acctOpts(acctId, '', list)}</select></label>
  <div class="full"><label class="btn p" style="width:100%;color:#fff;font-size:17px">Elegir archivo<input type="file" id="imfile" accept=".pdf,.csv,.txt,.xls,.xlsx,application/pdf,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></label><span class="hint small mute" style="display:block;margin-top:6px">PDF, Excel o CSV</span></div>
  <label class="full" id="impw" hidden>Contraseña del PDF<input name="pass" type="password" autocomplete="off"><span class="hint">Muchos bancos usan tu RFC o fecha de nacimiento</span></label>
  <div class="full" id="imst" role="status"></div></form>`, '<button class="btn" data-close="1">Cancelar</button><button class="btn p" id="imgo" hidden>Abrir</button>', dlg => {
    const f = $('#imf', dlg), st = $('#imst', dlg), pw = $('#impw', dlg), go = $('#imgo', dlg); let file = null;
    const run = async () => {
      if (!file) return; const a = acc(f.acct.value); st.innerHTML = '<p class="mute">Leyendo ' + esc(file.name) + '…</p>';
      try {
        const rows = await readStatement(file, isCredit(a), f.pass.value || undefined); if (!st.isConnected) return;
        if (!rows.length) { st.innerHTML = '<div class="banner w" style="margin:0"><div><b>No encontré movimientos en este archivo</b><span class="small">Prueba con otro formato: si tu banco te deja, bájalo en Excel o CSV.</span></div></div>'; return; }
        importReview(a, rows);
      } catch (e) {
        if (!st.isConnected) return;
        if (e && e.name === 'PasswordException') { pw.hidden = false; go.hidden = false; st.innerHTML = e.code === 2 ? '<p class="neg">Contraseña incorrecta.</p>' : '<p>El archivo está protegido. Escribe su contraseña.</p>'; f.pass.focus(); return; }
        st.innerHTML = '<div class="banner" style="margin:0"><div><b>No pude leer el archivo</b><span class="small">' + esc(/imagen/.test(e && e.message) ? e.message : /import|fetch|cargar/i.test(e && e.message) ? 'La primera vez necesitas internet para abrir este formato.' : 'Revisa que sea el estado de cuenta que descargaste de tu banco.') + '</span></div></div>';
      }
    };
    $('#imfile', dlg).onchange = e => { file = e.target.files[0]; f.pass.value = ''; pw.hidden = go.hidden = true; e.target.value = ''; run(); }; go.onclick = run; f.pass.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); run(); } };
  });
}
function importReview(a, rows) {
  const cr = isCredit(a), liq = S.accounts.filter(x => !isCredit(x)), cards = S.accounts.filter(isCredit), cash = S.accounts.find(x => x.type === 'efectivo');
  let tab = 'new', extra = [];
  const setup = () => {
    rows.forEach(r => { delete r.m; delete r.act; }); const got = matchRows(rows, a);
    for (const r of rows) {
      if (r.m) { r.on = false; continue; } const d = nrm(r.desc); r.on = true; r.ask = false;
      if (r.dir === 1) {
        r.act = 'g:' + guessCat(r.desc); r.inst = r.inst || (cr ? instOfDesc(r.desc) : null);
        if (cr && r.inst) { r.on = false; r.ask = 'Mensualidad ' + r.inst.n + ' de ' + r.inst.of; }
        else if (!cr && /\b(retiro|cajero|disposicion)\b/.test(d) && cash) r.act = 'r:' + cash.id;
        else if (!cr && /\bpago\b.*\b(tarjeta|tdc|credito)\b/.test(d) && cards.length) { r.act = 'p:' + (cards.find(c => c.bank && d.includes(nrm(c.bank))) || cards[0]).id; r.on = false; r.ask = 'Parece un pago de tarjeta'; }
      } else if (cr) { const pay = /\bpago\b|gracias|abono|spei/.test(d); const lp = S.txs.filter(t => t.type === 'pago' && acc(t.from)).sort((x, y) => (y.ts || 0) - (x.ts || 0))[0]; r.act = pay && liq.length ? 'f:' + (lp ? lp.from : (liq.find(x => x.type !== 'efectivo') || liq[0]).id) : 'i:' + guessCat('', true); r.on = false; r.ask = pay ? 'Pago a tu tarjeta: confirma de qué cuenta salió' : 'Devolución o bonificación'; }
      else r.act = 'i:' + guessCat(r.desc, true);
    }
    const ds = rows.map(r => r.date).sort(); extra = S.txs.filter(t => (t.from === a.id || t.to === a.id) && !got.has(t.id) && !(Number(t.msi) > 1) && t.date >= ds[0] && t.date <= ds[ds.length - 1]);
  };
  const og = (n, l) => l.length ? `<optgroup label="${n}">${l.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</optgroup>` : '';
  const oOut = og('Gasto', cats().map(c => ['g:' + c.id, c.name])) + (cr ? '' : og('Retiro de efectivo', S.accounts.filter(x => x.type === 'efectivo').map(x => ['r:' + x.id, 'A ' + x.name])) + og('Pago de tarjeta', cards.map(c => ['p:' + c.id, 'A ' + c.name])));
  const oIn = (cr ? og('Pago de la tarjeta', liq.map(x => ['f:' + x.id, 'Desde ' + x.name])) : '') + og(cr ? 'Devolución o ingreso' : 'Ingreso', incats().map(c => ['i:' + c.id, c.name]));
  const show = () => {
    const nw = rows.filter(r => !r.m && !r.ask), rv = rows.filter(r => !r.m && r.ask), ok = rows.filter(r => r.m), T = [['new', 'Te faltan', nw.length], ['rev', 'Por revisar', rv.length], ['ok', 'Ya anotados', ok.length], ['ex', 'Solo en la app', extra.length]].filter(t => t[2] || t[0] === 'new');
    if (!T.some(t => t[0] === tab)) tab = 'new'; const l = { new: nw, rev: rv, ok, ex: [] }[tab], sel = rows.filter(r => !r.m && r.on);
    const item = r => { const i = rows.indexOf(r); return `<div class="imr${r.on ? '' : ' off'}"><input type="checkbox" data-on="${i}" ${r.on ? 'checked' : ''} aria-label="Agregar ${esc(r.desc)}"><div class="mid"><div class="t">${esc(r.desc || 'Sin descripción')}</div><div class="d">${fdateS(r.date)}${r.ask ? ' • ' + esc(r.ask) : ''}</div></div><b class="num ${r.dir === 1 ? 'neg' : 'pos'}">${money(-r.dir * r.amount, true)}</b><select data-act2="${i}" aria-label="Qué es">${r.dir === 1 ? oOut : oIn}</select></div>`; };
    const hint = { new: nw.length ? 'Revisa la categoría y quita la palomita de lo que no quieras agregar.' : '', rev: 'Estos no están marcados porque podrían duplicarse. Marca solo los que de verdad falten.', ok: 'Ya los tenías registrados con el mismo monto y fecha parecida.', ex: 'Los anotaste en la app, pero no aparecen en este archivo. Revisa la tarjeta, el monto o la fecha.' }[tab];
    modal('Revisar ' + a.name, `<div class="tabbar">${T.map(([k, n, c]) => `<button type="button" class="${tab === k ? 'on' : ''}" data-tab="${k}" aria-pressed="${tab === k}">${n}<span class="cnt">${c}</span></button>`).join('')}</div>${hint ? `<p class="small mute" style="margin:0 0 6px">${hint}</p>` : ''}
    ${tab === 'ex' ? extra.map(t => `<div class="row"><div class="mid"><div class="t">${esc(t.desc || (t.cat ? catById(t.cat).name : typeName(t.kind || t.type)))}</div><div class="d">${fdateS(t.date)}</div></div><b class="num">${money(t.amount)}</b></div>`).join('') : tab === 'ok' ? l.map(r => `<div class="row"><div class="mid"><div class="t">${esc(r.desc)}</div><div class="d">${fdateS(r.date)} • en la app: ${esc(r.m.desc || (r.m.cat ? catById(r.m.cat).name : typeName(r.m.kind || r.m.type)))}</div></div><b class="num">${money(r.amount)}</b></div>`).join('') : l.map(item).join('') || '<div class="empty"><b>No te faltó nada</b>Todo lo que viene en el archivo ya está anotado.</div>'}
    ${tab === 'new' && nw.length ? '<button type="button" class="btn sm" id="imflip" style="margin-top:12px">¿Cargos y abonos al revés? Cambiar</button>' : ''}`, `<button class="btn" data-close="1">Cancelar</button><button class="btn p" id="imsave" ${sel.length ? '' : 'disabled'}>${sel.length ? 'Agregar ' + sel.length + (sel.length === 1 ? ' movimiento' : ' movimientos') : 'Nada por agregar'}</button>`, dlg => {
      dlg.classList.add('imp'); $$('[data-tab]', dlg).forEach(b => b.onclick = () => { tab = b.dataset.tab; show(); });
      $$('[data-act2]', dlg).forEach(s => { const r = rows[+s.dataset.act2]; s.value = r.act; s.onchange = () => { r.act = s.value; }; });
      $$('[data-on]', dlg).forEach(c => c.onchange = () => { rows[+c.dataset.on].on = c.checked; const y = dlg.scrollTop; show(); $('#modal .dlg').scrollTop = y; });
      const fl = $('#imflip', dlg); if (fl) fl.onclick = () => { rows.forEach(r => { r.dir = -r.dir; }); setup(); show(); };
      $('#imsave', dlg).onclick = () => save(sel);
    });
  };
  const save = sel => {
    const mtd = x => methodOf({ from: x }), made = sel.map((r, i) => {
      const [k, v] = [r.act[0], r.act.slice(2)], t = { id: uid(), ts: Date.now() + i, amount: Math.round(r.amount * 100) / 100, date: r.date, desc: r.desc.slice(0, 80), imp: true };
      if (k === 'g') return { ...t, type: 'gasto', from: a.id, method: mtd(a.id), cat: v };
      if (k === 'i') return { ...t, type: 'ingreso', to: a.id, method: cr ? 'credito' : 'transferencia', cat: v };
      if (k === 'r') return { ...t, type: 'transfer', kind: 'retiro', from: a.id, to: v };
      return k === 'p' ? { ...t, type: 'pago', from: a.id, to: v, method: mtd(a.id) } : { ...t, type: 'pago', from: v, to: a.id, method: mtd(v) };
    });
    for (const n of made) { S.txs.push(n); remote('txs__' + n.id, { kind: 'txs', item: n }); } saveLocal(); closeModal(); render();
    toast(made.length === 1 ? 'Se agregó 1 movimiento' : 'Se agregaron ' + made.length + ' movimientos', () => made.forEach(n => del('txs', n.id)));
  };
  setup(); show();
}

/* ---------- eventos ---------- */
function bindView() {
  const m = $('#main'); bindVault();
  const fq = $('#fq', m); if (fq) { fq.oninput = () => { txFilter.q = fq.value; const pos = fq.selectionStart; render(); const n = $('#fq'); n.focus(); n.setSelectionRange(pos, pos); }; }
  for (const [id, k] of [['ft', 'type'], ['fa', 'acc'], ['fm', 'month']]) { const s = $('#' + id, m); if (s) s.onchange = () => { txFilter[k] = s.value; render(); }; }
  const rf = $('#rfrom', m), rt = $('#rto', m); if (rf) { rf.onchange = () => { rep.from = rf.value; render(); }; rt.onchange = () => { rep.to = rt.value; render(); }; }
  const ca = $('#customAcc', m); if (ca) ca.oninput = () => { S.settings.theme = 'custom'; S.settings.customAcc = ca.value; applyTheme(); }; if (ca) ca.onchange = () => saveSettings();
  const an = $('#appname', m); if (an) an.onchange = () => { S.settings.name = an.value.trim() || 'PixelWallet'; saveSettings(); };
  const ss = $('#snapsel', m); if (ss) snapList().then(l => { if (!ss.isConnected) return; ss.innerHTML = l.length ? l.map(k => `<option value="${k}">${fdate(k)}</option>`).join('') : '<option value="">Aún no hay copias</option>'; });
  const rs = $('#restore', m); if (rs) rs.onchange = async () => { const f = rs.files[0]; if (!f) return; try { restoreFile(JSON.parse(await f.text())); } catch (e) { toast('El archivo no es un respaldo válido'); } rs.value = ''; };
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act],[data-tx],[data-day],[data-ev]'); if (!el) return;
  if (el.dataset.tx) { const t = S.txs.find(t => t.id === el.dataset.tx), l = t && t.loanId && S.loans.find(x => x.id === t.loanId); return l ? loanForm(l) : txForm(t); }
  if (el.dataset.ev && !el.dataset.act) { const ev = S.events.find(x => x.id === el.dataset.ev); if (ev) evForm(ev); return; }
  if (el.dataset.day && !el.dataset.act) { const d = parse(el.dataset.day); if (+d === +calSel && S.settings.calStyle !== 'apple') return evForm({}, el.dataset.day); calSel = d; if (d.getMonth() !== calRef.getMonth()) calRef = new Date(d.getFullYear(), d.getMonth(), 1); render(); return; }
  const a = el.dataset.act, id = el.dataset.id, v = el.dataset.v;
  switch (a) {
    case 'new-tx': return txForm();
    case 'pay-inst': { const c0 = S.accounts.find(a => (a.prevInst || []).some(p => p.id === id)); const x = S.txs.find(y => y.id === id) || (c0 && prevPseudo(c0.prevInst.find(p => p.id === id))), c = c0 || (x && acc(x.from)); if (!c || !x) return; const i = activeInst(c).find(y => y.t.id === id); return txForm({}, { type: 'pago', to: c.id, instOf: id, amount: i ? Math.round(i.per * 100) / 100 : '', desc: i ? 'Mensualidad ' + i.n + ' de ' + i.of + ' • ' + (x.desc || catById(x.cat).name) : '' }); }
    case 'new-prev': return prevInstForm(id || null);
    case 'edit-prev': { const c = S.accounts.find(a => (a.prevInst || []).some(p => p.id === id)); if (c) return prevInstForm(c.id, c.prevInst.find(p => p.id === id)); return; }
    case 'new-msi': return txForm({}, { type: 'gasto', from: id || undefined, msi: 12 });
    case 'new-acc': return accForm(['debito', 'cuenta', 'efectivo'].includes(el.dataset.accty) ? { type: el.dataset.accty } : {}, false);
    case 'new-card': return accForm({}, true);
    case 'edit-acc': return accForm(acc(id));
    case 'pay-card': { const c = acc(id), ci = cardInfo(c); return txForm({}, { type: 'pago', to: id, amount: ci.pngi > 0 ? ci.pngi.toFixed(2) : '' }); }
    case 'new-bill': return billForm();
    case 'edit-bill': return billForm(S.bills.find(b => b.id === id));
    case 'abono': { const b = S.bills.find(x => x.id === id); const rest = b.kind === 'deuda' ? b.amount - billAbonos(b) : b.amount - billPaidIn(b, today().getFullYear(), today().getMonth()); return txForm({}, { type: 'abono', billId: id, amount: rest > 0 ? rest.toFixed(2) : '', from: (S.accounts.find(x => !isCredit(x)) || {}).id }); }
    case 'new-ev': return evForm({}, el.dataset.day);
    case 'new-budget': return budgetForm();
    case 'new-rec': return recForm();
    case 'edit-rec': return recForm(S.recs.find(r => r.id === id));
    case 'new-goal': return goalForm();
    case 'import': return importForm(txFilter.acc);
    case 'loan-new': return loanForm();
    case 'loan-edit': return loanForm(S.loans.find(l => l.id === id));
    case 'loan-pay': return loanPayForm(S.loans.find(l => l.id === id));
    case 'loan-ask': return loanAsk(S.loans.find(l => l.id === id));
    case 'split-new': return splitForm();
    case 'goal-edit': return goalForm(S.goals.find(g => g.id === id));
    case 'goal-add': return aporteForm(S.goals.find(g => g.id === id));
    case 'goal-out': return aporteForm(S.goals.find(g => g.id === id), true);
    case 'rep-last': { const x = [...S.txs].filter(t => t.type === 'gasto').sort((a, b) => b.date.localeCompare(a.date) || (b.ts || 0) - (a.ts || 0))[0]; if (!x) return; const { id: _i, ts, date, photo, autoKey, demo, feeOf, splitId, imp, ...rest } = x; return txForm({ ...rest, date: ymd(today()) }); }
    case 'nube-on': case 'nube-in': case 'nube-now': case 'nube-list': case 'nube-off': case 'nube-del': return nube.act(a);
    case 'backup-share': return shareBackup();
    case 'snap-restore': { const k = ($('#snapsel') || {}).value; if (!k) return toast('Aún no hay copias'); return snapRestore(k); }
    case 'edit-budget': return budgetForm(S.budgets.find(b => b.id === id));
    case 'cal-prev': calRef = new Date(calRef.getFullYear(), calRef.getMonth() - 1, 1); return render();
    case 'cal-next': calRef = new Date(calRef.getFullYear(), calRef.getMonth() + 1, 1); return render();
    case 'cal-today': calRef = today(); calSel = today(); return render();
    case 'cal-mode': calMode = v; return render();
    case 'rep-p': rep.p = v; return render();
    case 'pdf': return exportPDF();
    case 'xlsx': return exportXLSX();
    case 'ics': return exportICS();
    case 'theme': S.settings.theme = v; return saveSettings();
    case 'set': { const k = el.dataset.k; S.settings[k] = v === 'true' ? true : v === 'false' ? false : /^\d+$/.test(v) ? Number(v) : v; return saveSettings(); }
    case 'alertday': { const n = Number(v), l = new Set(S.settings.alertDays || []); l.has(n) ? l.delete(n) : l.add(n); S.settings.alertDays = [...l].sort((x, y) => y - x); return saveSettings(); }
    case 'cats': return catsForm(el.dataset.k || 'cats');
    case 'catlist': return listForm(el.dataset.k);
    case 'retiro': return txForm({}, { type: 'retiro', from: id });
    case 'sheet': return openSheet(el.dataset.k, v);
    case 'acc': { UIT[el.dataset.k] = UIT[el.dataset.k] === v ? '' : v; try { localStorage.setItem('cg-tabs', JSON.stringify(UIT)); } catch (e) { } render(); const b = $(`#main .acch[data-v="${CSS.escape(v)}"]`); if (b && b.getBoundingClientRect().top < 60) b.scrollIntoView({ block: 'start' }); return; }
    case 'help': { const h = $('#main .help'); if (h) { h.hidden = !h.hidden; el.setAttribute('aria-expanded', String(!h.hidden)); } return; }
    case 'tab': { UIT[el.dataset.k] = v; try { localStorage.setItem('cg-tabs', JSON.stringify(UIT)); } catch (e) { } render(); const tb = $('#main .tabbar'); if (tb && tb.getBoundingClientRect().top < 0) tb.scrollIntoView({ block: 'start' }); return; }
    case 'ios-tip': { try { localStorage.setItem('cg-ios-tip', '1'); } catch (e) {} const b = $('#iostip'); if (b) b.remove(); return; }
    case 'hideguide': S.settings.hideGuide = true; saveSettings(); return toast('Puedes volver a verla en Configuración');
    case 'banks': return banksForm();
    case 'demo': closeModal(); return loadDemo();
    case 'undemo': return ask('Borrar datos de ejemplo', 'Se quitarán las cuentas, movimientos y eventos de ejemplo. Lo que tú hayas agregado se queda.', 'Borrar', clearDemo);
    case 'reset': return resetForm();
    case 'backup': return backupData();
    case 'sec-on': return secForm('on');
    case 'sec-change': return secForm('change');
    case 'sec-code': return secForm('code');
    case 'sec-off': return secForm('off');
    case 'lock': return lockNow();
    case 'bell': return openBell();
    case 'update-now': return applyUpdate();
    case 'upd-later': { const u = $('#updbar'); if (u) u.remove(); return toast('Puedes actualizar desde la campana o Configuración'); }
    case 'check-upd': if (swReg) { swReg.update().then(() => { if (!swReg.waiting) toast('Ya tienes la versión más reciente'); }).catch(() => toast('Sin conexión')); } else toast(inFrame ? 'Aquí la app se actualiza sola' : 'Sin conexión'); return;
    case 'prev-restore': return restorePrev();
    case 'notif-test': toast('Preparando la prueba…'); return avisos.test().then(ok => ok ? toast('Cierra la app ahora: el aviso llega en unos 15 segundos') : notifyDue(true).then(() => toast(avisos.can ? 'No se pudo conectar con el servidor de avisos. Intenta de nuevo' : 'Si no ves la notificación, revisa los permisos del navegador')));
    case 'new-pw': return pwForm();
    case 'pw-edit': { const v = S.vault.find(x => x.id === id); return verifyThen('Editar ' + v.site, () => pwForm(v)); }
    case 'totp-on': return totpSetup();
    case 'totp-off': return verifyThen('Quitar código de autenticador', () => { S.settings.totp = ''; saveSettings(); toast('Código de autenticador desactivado'); });
    case 'pw-copy': { if (!vaultOpen()) return render(); const v = S.vault.find(x => x.id === id); return verifyThen('Copiar contraseña de ' + v.site, () => copySecret(v.pass || '', 'Contraseña')); }
    case 'pw-show': { if (!vaultOpen()) return render(); const v = S.vault.find(x => x.id === id); return verifyThen('Ver contraseña de ' + v.site, () => { const el2 = $('#pw-' + CSS.escape(id)); if (!el2) return; el2.textContent = v.pass || '(vacía)'; setTimeout(() => { if (el2.isConnected) el2.textContent = '••••••••••'; }, 15000); }); }
    case 'notif': if (S.settings.notif && (!('Notification' in window) || Notification.permission === 'granted')) { S.settings.notif = false; saveSettings(); return toast('Notificaciones desactivadas'); } if ('Notification' in window) Notification.requestPermission().then(p => { S.settings.notif = p === 'granted'; saveSettings(); toast(p === 'granted' ? 'Notificaciones activadas' : 'El celular no dio permiso. Actívalo en los ajustes del navegador'); if (p === 'granted') notifyDue(true); }); return;
  }
});
document.addEventListener('input', e => { if (e.target.id === 'crkamt') { const l = $('#crklist', e.target.closest('.card,.dlg,.accb') || document); if (l) l.innerHTML = cardRankRows(Number(e.target.value) || 0); } });
$('#qadd').onclick = () => txForm();
{ const fb = document.createElement('button'); fb.id = 'qfab'; fb.type = 'button'; fb.setAttribute('aria-label', 'Registrar gasto'); fb.innerHTML = '<span aria-hidden="true">+</span>'; fb.onclick = () => txForm(); document.body.appendChild(fb); }
setInterval(() => runAuto(), 60 * 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) runAuto(); });
$('#eye').onclick = () => { S.settings.hideAmounts = !S.settings.hideAmounts; saveSettings(); toast(S.settings.hideAmounts ? 'Importes ocultos' : 'Importes visibles'); };
$('#lockb').onclick = () => lockNow();
window.addEventListener('hashchange', route);

/* ---------- PWA (solo fuera de Claude) ---------- */
// En iPhone el manifest no lleva start_url: el ícono abre la dirección actual, que trae el código de activación
function linkPWA() {
  if (inFrame) return;
  const l = document.createElement('link'); l.rel = 'manifest'; l.href = isIOS ? 'manifest-ios.webmanifest' : 'manifest.webmanifest'; document.head.appendChild(l);
  const ap = document.createElement('link'); ap.rel = 'apple-touch-icon'; ap.href = 'icons/icon-180.png'; document.head.appendChild(ap);
}
function setupPWA() {
  try {
    setupUpdates();
    setInterval(() => notifyDue(), 30 * 60000);
  } catch (e) {}
}

linkPWA();
activationGate().then(ok => { if (ok) initStore(); });
}

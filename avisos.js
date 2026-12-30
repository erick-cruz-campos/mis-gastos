/* Avisos que llegan con la app cerrada (Web Push). Solo en la versión instalable.
   - El teléfono calcula los avisos de los próximos días y los deja programados en el servidor (carpeta servidor/).
   - Cada aviso sale ya cifrado con la llave de notificaciones de este teléfono: el servidor solo ve la hora, no el texto.
   - Cada cambio en los datos vuelve a programar todo, así un pago ya hecho no se avisa. */
window.crearAvisos = ctx => {
  'use strict';
  const SERVER = 'https://respaldos.mipixlab.tech';
  const LSA = 'cg-avisos-v1', DAYS = 60, HOUR = 9, WAIT = 3000;
  const { S, te, isLocked, today, addDays } = ctx;
  const can = !ctx.inFrame && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const url64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  let st = {}; try { st = JSON.parse(localStorage.getItem(LSA) || 'null') || {}; } catch (e) {}
  const save = p => { const was = st.err; st = { ...st, ...p }; try { localStorage.setItem(LSA, JSON.stringify(st)); } catch (e) {} if (was !== st.err) ctx.refresh(); };
  const granted = () => 'Notification' in window && Notification.permission === 'granted';
  const enabled = () => can && !!S.settings.notif && granted();

  async function api(ruta, body) {
    const r = await fetch(SERVER + '/' + ruta, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
    if (!r.ok) throw new Error(r.status === 403 ? 'licencia' : 'servidor');
    return r.json();
  }
  // Cifrado estándar de Web Push (RFC 8291, aes128gcm)
  async function seal(sub, obj) {
    const hkdf = async (salt, ikm, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
    const cat = (...a) => { const o = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
    const ua = new Uint8Array(sub.getKey('p256dh')), auth = new Uint8Array(sub.getKey('auth')), EC = { name: 'ECDH', namedCurve: 'P-256' };
    const kp = await crypto.subtle.generateKey(EC, false, ['deriveBits']), me = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
    const dh = await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', ua, EC, false, []) }, kp.privateKey, 256);
    const ikm = await hkdf(auth, dh, cat(te.encode('WebPush: info\0'), ua, me), 32), salt = crypto.getRandomValues(new Uint8Array(16));
    const key = await crypto.subtle.importKey('raw', await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12) }, key, cat(te.encode(JSON.stringify(obj)), new Uint8Array([2])));
    return url64(cat(salt, new Uint8Array([0, 0, 16, 0, 65]), me, new Uint8Array(ct)));
  }

  function plan() { // un aviso por día, solo los días que toca
    const out = [];
    for (let i = 0; i <= DAYS; i++) {
      const day = addDays(today(), i), at = new Date(day); at.setHours(HOUR);
      if (+at <= Date.now()) continue;
      const m = ctx.message(day); if (m) out.push([+at, m]);
    }
    return out;
  }
  async function subscribe() {
    const reg = await navigator.serviceWorker.ready;
    const { llave } = await api('avisos/llave');
    let sub = await reg.pushManager.getSubscription();
    if (sub && sub.options.applicationServerKey && url64(sub.options.applicationServerKey) !== llave) { await sub.unsubscribe(); sub = null; }
    return sub || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(llave) });
  }
  async function cancel() {
    const reg = await navigator.serviceWorker.getRegistration(), sub = reg && await reg.pushManager.getSubscription();
    if (sub) { await api('avisos', { ep: sub.endpoint, q: [] }).catch(() => {}); await sub.unsubscribe(); }
    save({ hash: '', err: '' });
  }
  let timer, busy = null, again = false;
  async function run() {
    if (!can || isLocked()) return false; // bloqueada: sigue vigente lo último programado
    try {
      if (!enabled()) { await cancel(); return false; }
      const reg = await navigator.serviceWorker.ready, cur = await reg.pushManager.getSubscription(), list = plan();
      const hash = ep => crypto.subtle.digest('SHA-256', te.encode(JSON.stringify([ep, list]))).then(url64);
      if (cur && !st.err && st.hash === await hash(cur.endpoint)) return true;
      const sub = await subscribe(), q = [];
      for (const [at, m] of list) q.push([at, await seal(sub, m)]);
      await api('avisos', { codigo: ctx.license(), ep: sub.endpoint, q });
      save({ hash: await hash(sub.endpoint), err: '' }); return true;
    } catch (e) { save({ err: e.message === 'licencia' ? 'licencia' : 'net' }); return false; }
  }
  function sync() {
    clearTimeout(timer);
    if (busy) { again = true; return busy; }
    return busy = run().finally(() => { busy = null; if (again) { again = false; changed(); } });
  }
  function changed() { if (!can) return; clearTimeout(timer); timer = setTimeout(sync, WAIT); }
  if (can) {
    document.addEventListener('visibilitychange', () => { if (document.hidden) sync(); else changed(); });
    window.addEventListener('online', changed);
  }
  return {
    can, sync, changed, enabled,
    working: () => enabled() && !!st.hash && !st.err,
    status: () => st.err === 'licencia' ? 'Tu código de activación no es válido o ya venció, por eso no se pueden programar los avisos.' : st.err ? 'No se pudo conectar con el servidor de avisos. Se intentará de nuevo solo; por ahora solo te llegan al abrir la app.' : '',
    // Prueba real: el servidor la manda unos segundos después, para que dé tiempo de cerrar la app
    async test() {
      if (busy) await busy;
      save({ hash: '' }); // vuelve a registrar el teléfono, por si el servidor ya no lo tenía
      if (!await sync()) return false;
      try {
        const sub = await subscribe();
        await api('avisos', { codigo: ctx.license(), ep: sub.endpoint, prueba: await seal(sub, { t: 'PixelWallet: prueba', b: 'Listo. Tus avisos ya llegan aunque la app esté cerrada.', u: './#inicio', g: 'mis-gastos-prueba' }) });
        return true;
      } catch (e) { return false; }
    }
  };
};

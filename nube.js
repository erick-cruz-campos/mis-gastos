/* Respaldo automático en el servidor de respaldos (carpeta servidor/). Solo en la versión instalable.
   - Lo que se sube va siempre cifrado con la llave de la app; sin usuario y contraseña activos no se sube nada.
   - La contraseña nunca sale del teléfono: al servidor solo llega una clave derivada, distinta de la que cifra los datos.
   - Cada dispositivo escribe sus propios archivos: un teléfono nuevo o vacío nunca pisa los respaldos de otro. */
window.crearNube = ctx => {
  'use strict';
  // Dirección del servidor. Vacía = la función no aparece en la app.
  const SERVER = 'https://respaldos.mipixlab.tech';
  const LSN = 'cg-nube-v1', WAIT = 4000, GAP = 30000, STALE = 3 * 864e5;
  const { S, VA, $, esc, toast, modal, closeModal, ask, enc, dec, te, td, today, ymd, fdate, normCode } = ctx;
  const on = !!SERVER && !ctx.inFrame && ctx.cryptoOK;
  const url64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  let st = {}; try { st = JSON.parse(localStorage.getItem(LSN) || 'null') || {}; } catch (e) {}
  const save = p => { st = { ...st, ...p }; try { localStorage.setItem(LSN, JSON.stringify(st)); } catch (e) {} };
  const isLocked = () => !!(VA.sec && !VA.key);
  const connected = () => on && !!st.ses;
  const ready = () => connected() && !!VA.sec && !!VA.key;
  const refresh = () => ctx.refresh();

  /* ---------- claves y sesión ---------- */
  async function passKey(user, pass) { // independiente de la llave que cifra los datos
    const salt = await crypto.subtle.digest('SHA-256', te.encode('pixelcartera-nube:' + user.trim().toLowerCase()));
    const base = await crypto.subtle.importKey('raw', te.encode(pass), 'PBKDF2', false, ['deriveBits']);
    return url64(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' }, base, 256));
  }
  async function rawKey(raw) { // demuestra que se abrió el respaldo con el código de recuperación
    const k = await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return url64(await crypto.subtle.sign('HMAC', k, te.encode('pixelcartera-nube-recuperar')));
  }
  // La sesión {t: token, pend: claves por actualizar} se guarda cifrada igual que los datos
  async function setSes(s) { save({ ses: VA.sec && VA.key ? { e: await enc(VA.key, te.encode(JSON.stringify(s))) } : { p: s } }); }
  async function getSes() {
    if (!st.ses) throw fail('auth');
    if (st.ses.p) { const s = st.ses.p; if (VA.sec && VA.key) await setSes(s); return s; }
    if (!VA.key) throw fail('locked');
    try { return JSON.parse(td.decode(await dec(VA.key, st.ses.e))); } catch (e) { throw fail('auth'); }
  }
  const fail = kind => Object.assign(new Error(kind), { kind });
  async function api(ruta, body, token) {
    let r;
    try { r = await fetch(SERVER + '/' + ruta, { method: body ? 'POST' : 'GET', headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined }); } catch (e) { throw fail('net'); }
    if (r.ok) return r.json();
    const j = await r.json().catch(() => ({}));
    throw fail(r.status === 401 ? (j.error === 'clave' ? 'clave' : 'auth') : r.status === 413 ? 'big' : r.status === 429 ? 'wait' : ['licencia', 'cuentas', 'ocupado'].includes(j.error) ? j.error : 'net');
  }
  const authed = async (ruta, body) => api(ruta, body, (await getSes()).t);
  const ERR = {
    auth: 'Este teléfono perdió su acceso al respaldo. Vuelve a activarlo.', big: 'Tus datos ya no caben en un respaldo. Avísale a PixelLab.', net: 'No se pudo subir el último cambio. Se intentará de nuevo solo.',
    clave: 'Usuario o contraseña incorrectos', wait: 'Demasiados intentos. Espera 15 minutos.', licencia: 'Tu código de activación no es válido o ya venció. Pide uno nuevo a PixelLab.',
    cuentas: 'Tu código de activación ya se usó en demasiadas cuentas.', ocupado: 'Ese usuario ya existe con otra contraseña. Elige otro nombre.'
  };
  const msg = (e, d) => e.kind === 'net' || !ERR[e.kind] ? d || 'Sin conexión con el servidor. Intenta de nuevo.' : ERR[e.kind];

  /* ---------- subida automática ---------- */
  let timer, busy = null, lastTry = 0;
  const later = ms => { clearTimeout(timer); timer = setTimeout(sync, ms); };
  function changed() { if (ready() && st.err !== 'auth') later(Math.max(WAIT, lastTry + GAP - Date.now())); }
  function sync(force) { return busy || (busy = run(force === true).finally(() => { busy = null; })); }
  async function fingerprint() {
    const { lastBackup, ...settings } = S.settings;
    return url64(await crypto.subtle.digest('SHA-256', te.encode(JSON.stringify([{ ...S, settings }, VA.sec]))));
  }
  async function run(force) {
    if (!ready()) return false;
    try {
      const ses = await getSes();
      if (ses.pend) { await api('claves', ses.pend, ses.t); const now = await getSes(); if (JSON.stringify(now.pend) === JSON.stringify(ses.pend)) await setSes({ t: now.t }); }
      if (!(S.txs.length || S.accounts.length)) return false; // nunca subir una app vacía
      const hash = await fingerprint();
      if (!force && hash === st.hash) { if (st.since || st.err) { save({ since: 0, err: '' }); refresh(); } return true; }
      if (!st.since) save({ since: Date.now() });
      lastTry = Date.now();
      const cuerpo = JSON.parse(await ctx.backupBody());
      if (!cuerpo.vault) return false; // se bloqueó o se quitó la contraseña a medio camino
      await api('respaldo', { dia: ymd(today()), cuerpo }, ses.t);
      save({ hash, last: Date.now(), since: 0, err: '' });
      if (!isLocked()) { S.settings.lastBackup = Date.now(); ctx.saveLocal(); }
      refresh(); return true;
    } catch (e) {
      if (e.kind === 'locked' || !connected()) return false;
      save({ err: ['auth', 'big'].includes(e.kind) ? e.kind : 'net' }); refresh();
      if (st.err === 'net') later(5 * 60000);
      return false;
    }
  }
  if (on) {
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (st.err !== 'auth') sync(); } else changed(); });
    window.addEventListener('online', changed);
  }

  /* ---------- pantallas ---------- */
  const when = ms => { const d = new Date(ms), h = d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }); return (ymd(d) === ymd(today()) ? 'hoy' : fdate(ymd(d))) + ', ' + h; };
  function card() {
    if (!on) return '';
    const row = (b, t, btn) => `<div class="setrow"><div><b>${b}</b><span class="small mute" role="status">${t}</span></div>${btn}</div>`;
    let h = '<div class="card sect"><h3>Respaldo automático en la nube</h3>';
    if (!connected()) {
      h += VA.sec ? row('Guardar cada cambio solo', 'Tus datos se guardan en el servidor de PixelLab, cifrados: nadie los puede leer sin tu contraseña.', '<button class="btn p" data-act="nube-on">Activar</button>')
        : row('Primero pon tu usuario y contraseña', 'Los respaldos se suben cifrados con tu contraseña. Actívala y después regresa aquí.', '<button class="btn p" data-act="sec-on">Poner contraseña</button>');
      h += row('¿Teléfono nuevo?', 'Recupera tus datos con tu usuario y contraseña del respaldo.', '<button class="btn" data-act="nube-in">Recuperar mis datos</button>');
    } else {
      const state = !VA.sec ? 'Se detuvo porque quitaste la contraseña de la app.' : st.err ? ERR[st.err] : st.last ? 'Último respaldo: ' + when(st.last).replace(/\.$/, '') + '.' : 'El primer respaldo se sube en cuanto tengas datos.';
      h += row(!VA.sec || st.err ? 'Necesita atención' : 'Activado', state + ' Se conservan las copias de 30 días. Las fotos de tickets no se incluyen.',
        !VA.sec ? '<button class="btn p" data-act="sec-on">Poner contraseña</button>' : st.err === 'auth' ? '<button class="btn p" data-act="nube-on">Volver a activar</button>' : '<button class="btn p" data-act="nube-now">Respaldar ahora</button>');
      h += row('Tu usuario del respaldo: ' + esc(st.user), 'Lo necesitas, junto con tu contraseña, para recuperar tus datos en otro teléfono.', '<button class="btn" data-act="nube-list">Ver copias</button>');
      h += '<div class="btns" style="margin-top:12px"><button class="btn" data-act="nube-off">Desactivar</button><button class="btn d" data-act="nube-del">Borrar mis copias</button></div>';
    }
    return h + '</div>';
  }
  function form(title, help, user, passLabel, okText, fn) {
    modal(title, `<p class="help">${help}</p><form class="f" id="nbf" onsubmit="return false" style="grid-template-columns:minmax(0,1fr)"><label>Usuario del respaldo<input name="user" type="text" maxlength="40" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(user)}"></label>${ctx.pwField('pass', passLabel, 'current-password')}<p class="lockerr" id="nberr" role="alert"></p></form>`,
      `<button class="btn" data-close="1">Cancelar</button><button class="btn p" id="nbok">${okText}</button>`, dlg => {
        ctx.bindPw(dlg); const b = $('#nbok', dlg);
        b.onclick = async () => {
          const u = $('[name=user]', dlg).value.trim(), p = $('[name=pass]', dlg).value; $('#nberr', dlg).textContent = '';
          if (!u || !p) { $('#nberr', dlg).textContent = 'Escribe tu usuario y contraseña'; return; }
          b.disabled = true; b.textContent = 'Un momento…';
          try { await fn(u, p); } catch (e) { b.disabled = false; b.textContent = okText; $('#nberr', dlg).textContent = msg(e); }
        };
      });
  }
  const connect = async (user, t) => { save({ user, err: '', hash: '', since: 0, last: 0 }); await setSes({ t }); };
  function enroll() {
    form('Activar respaldo en la nube', 'Escribe la contraseña con la que abres la app. El usuario te servirá para recuperar tus datos en otro teléfono.', st.user || VA.sec.user, 'Contraseña de la app', 'Activar', async (u, p) => {
      let raw; try { raw = await ctx.unwrapRaw(VA.sec.wp, p); } catch (e) { throw fail('clave'); }
      const ar = await rawKey(raw); raw.fill(0);
      const j = await api('registro', { codigo: ctx.license(), usuario: u, ap: await passKey(u, p), ar, wr: VA.sec.wr });
      await connect(u, j.token); closeModal(); refresh();
      toast(await sync(true) ? 'Respaldo activado y guardado' : 'Respaldo activado. Se guardará solo con tus cambios');
    });
  }
  function recover() {
    form('Recuperar mis datos', 'Usa el usuario y la contraseña de tu respaldo. Si la olvidaste, escribe tu código de recuperación en lugar de la contraseña.', st.user || '', 'Contraseña o código de recuperación', 'Buscar mis copias', async (u, p) => {
      let clave = await passKey(u, p), j;
      const code = normCode(p);
      if (code.length === 20) { // con forma de código de recuperación
        try { const { wr } = await api('recuperar', { usuario: u }); const raw = await ctx.unwrapRaw(wr, code); clave = await rawKey(raw); raw.fill(0); } catch (e) { if (e.kind && e.kind !== 'clave') throw e; }
      }
      j = await api('entrar', { usuario: u, clave });
      const fs = await api('respaldos', null, j.token);
      pick(fs, async f => {
        const file = await api('bajar', { id: f.id }, j.token);
        let o; try { o = await ctx.openBackup(file, p); } catch (e) { return ctx.restoreFile(file); } // copia hecha con otra contraseña
        const had = !!VA.sec;
        ask('Recuperar copia', 'Los datos de este teléfono se reemplazan por los de la copia de ' + when(f.at) + '.' + (had ? '' : ' Para abrir la app usarás el usuario y contraseña de esa copia.'), 'Recuperar', async () => {
          // Solo queda conectado si estrena la contraseña del respaldo; si ya tenía otra, se activa aparte
          ctx.useBackup(file, o);
          if (!had) { await connect(u, j.token); refresh(); changed(); } else api('salir', {}, j.token).catch(() => {});
        });
      });
    });
  }
  function pick(files, fn) {
    files = files.sort((a, b) => b.at - a.at);
    modal('Copias en la nube', files.length ? `<p class="help">La primera es la más reciente.</p>${files.map((f, i) => `<div class="setrow"><div><b>${esc(when(f.at))}</b><span class="small mute">${f.mio ? 'Este teléfono' : 'Otro teléfono'}</span></div><button class="btn${i ? '' : ' p'}" data-i="${i}">Recuperar</button></div>`).join('')}` : '<div class="empty"><b>Aún no hay copias</b>Se crean solas después de tus primeros cambios.</div>',
      '<button class="btn" data-close="1">Cerrar</button>', dlg => {
        for (const b of dlg.querySelectorAll('[data-i]')) b.onclick = async () => { b.disabled = true; try { await fn(files[b.dataset.i]); } catch (e) { b.disabled = false; toast(msg(e, 'No se pudo bajar la copia. Intenta de nuevo')); } };
      });
  }
  const forget = async () => { clearTimeout(timer); save({ ses: null, err: '', hash: '', since: 0, last: 0 }); refresh(); };
  async function act(a) {
    if (!on) return;
    if (a === 'nube-on') return enroll();
    if (a === 'nube-in') return recover();
    if (a === 'nube-now') { toast('Respaldando…'); if (busy) await busy; return toast(await sync(true) ? 'Respaldo guardado' : ERR[st.err] || 'Todavía no hay datos que respaldar'); }
    if (a === 'nube-list') { try { return pick(await authed('respaldos'), async f => ctx.restoreFile(await authed('bajar', { id: f.id }))); } catch (e) { return toast(msg(e)); } }
    if (a === 'nube-off') return ask('Desactivar respaldo', 'Se dejarán de subir copias desde este teléfono. Las que ya están en la nube no se borran.', 'Desactivar', async () => {
      if (busy) await busy; try { await authed('salir', {}); } catch (e) {} await forget(); toast('Respaldo desactivado');
    });
    if (a === 'nube-del') return ask('Borrar mis copias', 'Se borran del servidor todas tus copias y tu usuario del respaldo, también las de tus otros teléfonos. No se puede deshacer. Los datos de este teléfono no cambian.', 'Borrar todo', async () => {
      if (busy) await busy; try { await authed('borrar', {}); } catch (e) { return toast(msg(e)); } await forget(); toast('Copias borradas de la nube');
    });
  }
  function problem() {
    if (!connected() || !VA.sec) return '';
    if (st.err === 'auth' || st.err === 'big') return ERR[st.err];
    return st.since && Date.now() - st.since > STALE ? 'Llevas más de 3 días sin subir cambios. Revisa tu conexión.' : '';
  }
  return {
    card, act, changed, problem,
    working: () => ready() && !problem(),
    start() { if (on && ready() && st.err !== 'auth') sync(); }, // al abrir o desbloquear la app
    // Contraseña o código nuevos: el servidor se entera en la siguiente subida, aunque ahora no haya conexión
    async newPass(pass, raw) {
      if (!connected()) return;
      try { const s = await getSes(); await setSes({ t: s.t, pend: { ...s.pend, ...(pass ? { ap: await passKey(st.user, pass) } : {}), ar: await rawKey(raw), wr: VA.sec.wr } }); changed(); } catch (e) {}
    },
    linked: connected,
    // Al reiniciar los datos: sube lo último y sigue con una sesión nueva, para que las copias siguientes
    // no reemplacen la de hoy. Sin conexión se queda con la sesión que tenía.
    async renew(pass) {
      if (!ready()) return;
      const max = (p, ms) => Promise.race([p.catch(() => {}), new Promise(r => setTimeout(r, ms))]);
      if (busy) await max(busy, 8000);
      if (await max(sync(), 8000) !== true) return;
      const s = await getSes().catch(() => null), j = s && await max(passKey(st.user, pass).then(clave => api('entrar', { usuario: st.user, clave })), 8000);
      if (j && ready()) { await setSes({ ...s, t: j.token }); max(api('salir', {}, s.t), 4000); }
    },
    // Al quitar la contraseña, la sesión deja de depender de la llave que se va a borrar
    async beforeSecOff() { if (st.ses && st.ses.e) { try { save({ ses: { p: await getSes() }, hash: '' }); } catch (e) {} } }
  };
};

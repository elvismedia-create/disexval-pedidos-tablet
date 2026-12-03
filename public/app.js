// App de tablet «Pedidos web» de Disexval. Sin librerías: funciona en iPad/Android y se instala como app.
(() => {
  const $ = s => document.querySelector(s);
  const app = $('#app');
  const ESTADOS = { processing: 'Nuevo', 'on-hold': 'En espera', 'en-preparacion': 'En preparación', enviado: 'Enviado', 'listo-oficina': 'Listo para oficina', 'enviado-oficina': 'Enviado a oficina', albaranado: 'Preparado', 'revision-oficina': 'Revisión oficina', completed: 'Completado', cancelled: 'Cancelado' };
  const PILL = { 'en-preparacion': 'prep', enviado: 'ok', 'revision-oficina': 'rev', 'listo-oficina': 'ofi', 'enviado-oficina': 'ofi', albaranado: 'ok', completed: 'ok' };
  const PESTANAS = [['nuevos', 'Por chequear'], ['revision', 'Revisión oficina'], ['historial', 'Historial']];
  const EDITABLES = ['processing', 'on-hold', 'en-preparacion', 'revision-oficina'];
  let estado = { tab: 'nuevos', pedido: null, prep: {}, hecho: {}, q: '', ocultos: false, pagina: 1 };

  const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const leer = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fecha = f => f ? new Date(f).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

  function aviso(txt, error) {
    const a = $('#aviso'); a.textContent = txt; a.className = 'aviso no-print' + (error ? ' error' : ''); a.hidden = false;
    clearTimeout(aviso.t); aviso.t = setTimeout(() => (a.hidden = true), error ? 6000 : 3000);
  }

  async function api(ruta, opciones = {}) {
    const r = await fetch('/api/' + ruta, {
      ...opciones,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (leer('token') || '') },
    });
    const j = await r.json().catch(() => ({ error: 'Respuesta rara del servidor' }));
    if (r.status === 401 && ruta !== 'login') { guardar('token', ''); pantallaLogin(); throw new Error(j.error); }
    if (!r.ok) throw new Error(j.error || 'Error ' + r.status);
    if ('demo' in j) $('#etiqueta-demo').hidden = !j.demo;
    return j;
  }

  // ---------- login con PIN
  function pantallaLogin() {
    $('#btn-atras').hidden = true; $('#titulo').textContent = 'Pedidos web';
    app.innerHTML = `<form class="login" id="f-login">
      <h2>Disexval · Pedidos web</h2>
      <p class="suave">Escribe tu nombre y el PIN del almacén</p>
      <input id="l-nombre" placeholder="Tu nombre" autocomplete="name" value="${esc(leer('nombre') || '')}">
      <input id="l-pin" type="password" inputmode="numeric" placeholder="PIN" autocomplete="off">
      <button class="btn" style="width:100%">Entrar</button></form>`;
    $('#f-login').onsubmit = async e => {
      e.preventDefault();
      try {
        const nombre = $('#l-nombre').value.trim() || 'Almacén';
        const j = await api('login', { method: 'POST', body: JSON.stringify({ pin: $('#l-pin').value, nombre }) });
        guardar('token', j.token); guardar('nombre', nombre); lista();
      } catch (err) { aviso(err.message, true); }
    };
  }

  // ---------- lista de pedidos
  async function lista() {
    estado.pedido = null;
    $('#btn-atras').hidden = true; $('#titulo').textContent = 'Pedidos web';
    app.innerHTML = '<p class="vacio">Cargando…</p>';
    try {
      const hist = estado.tab === 'historial';
      const j = await api('pedidos?tab=' + estado.tab + (hist ? `&q=${encodeURIComponent(estado.q)}&ocultos=${estado.ocultos ? 1 : 0}&pagina=${estado.pagina}` : ''));
      const pest = PESTANAS.map(([k, n]) => `<button data-tab="${k}" class="${k === estado.tab ? 'on' : ''}${k === 'nuevos' && avisos.nuevos.size ? ' hay-nuevos' : ''}">${n} (${j.cuentas[k] ?? 0})</button>`).join('');
      const tarjetas = j.pedidos.map(p => {
        const uds = p.lineas.reduce((s, l) => s + l.cantidad, 0);
        return `<button class="tarjeta" data-id="${p.id}"><div>
          <strong>#${p.id} · ${esc(p.cliente)}</strong>${avisos.nuevos.has(p.id) ? ' <span class="nuevo">NUEVO</span>' : ''}<br>
          <span class="suave">${fecha(p.fecha)} · ${p.lineas.length} productos, ${uds} uds · ${p.codigo_oficina ? 'Cliente ' + esc(p.codigo_oficina) : '<span class="falta">sin código de cliente</span>'}</span>
          ${p.albaran ? `<br><span class="suave">Albarán ${esc(p.albaran)} · Factura ${esc(p.factura)}</span>` : ''}
          ${p.chequeado ? `<br><span class="suave">Chequeado por ${esc(p.chequeado.por)} · ${fecha(p.chequeado.fecha)}</span>` : ''}
        </div><span class="pill ${PILL[p.estado] || ''}">${ESTADOS[p.estado] || p.estado}</span></button>`;
      }).join('');
      const buscador = hist ? `<form class="buscador" id="f-buscar">
          <input id="q" type="search" placeholder="Buscar nº de pedido o cliente" value="${esc(estado.q)}">
          <button class="btn sec">Buscar</button>
          <label class="suave"><input type="checkbox" id="ver-ocultos" ${estado.ocultos ? 'checked' : ''}> Ver quitados</label>
        </form>` : '';
      const paginas = hist && (estado.pagina > 1 || j.hayMas) ? `<div class="paginas">
          ${estado.pagina > 1 ? '<button class="btn sec" id="pag-ant">‹ Más recientes</button>' : ''}
          ${j.hayMas ? '<button class="btn sec" id="pag-sig">Más antiguos ›</button>' : ''}</div>` : '';
      app.innerHTML = `<div class="pestanas">${pest}</div>${buscador}${tarjetas || `<p class="vacio">${hist && estado.ocultos ? 'No hay pedidos quitados.' : 'No hay pedidos aquí.'}</p>`}${paginas}`;
      if (hist) {
        $('#f-buscar').onsubmit = e => { e.preventDefault(); estado.q = $('#q').value.trim(); estado.pagina = 1; lista(); };
        $('#ver-ocultos').onchange = e => { estado.ocultos = e.target.checked; estado.pagina = 1; lista(); };
        if ($('#pag-ant')) $('#pag-ant').onclick = () => { estado.pagina--; lista(); };
        if ($('#pag-sig')) $('#pag-sig').onclick = () => { estado.pagina++; lista(); };
      }
      app.querySelectorAll('[data-tab]').forEach(b => (b.onclick = () => { estado.tab = b.dataset.tab; estado.pagina = 1; guardar('tab', estado.tab); lista(); }));
      app.querySelectorAll('[data-id]').forEach(b => (b.onclick = () => detalle(+b.dataset.id)));
    } catch (err) { if (leer('token')) app.innerHTML = `<p class="vacio">${esc(err.message)}</p>`; }
  }

  // ---------- detalle y chequeo
  async function detalle(id) {
    if (avisos.nuevos.delete(id)) pintarAviso();
    $('#btn-atras').hidden = false; $('#titulo').textContent = 'Pedido #' + id;
    app.innerHTML = '<p class="vacio">Cargando…</p>';
    try {
      const { pedido: p } = await api('pedido?id=' + id);
      estado.pedido = p; estado.prep = {}; estado.hecho = {};
      p.lineas.forEach(l => { estado.prep[l.item_id] = l.preparado ?? l.cantidad; });
      pintarDetalle();
    } catch (err) { app.innerHTML = `<p class="vacio">${esc(err.message)}</p>`; }
  }

  function pintarDetalle() {
    const p = estado.pedido, editable = EDITABLES.includes(p.estado);
    const lineas = p.lineas.map(l => {
      const q = estado.prep[l.item_id], hecho = !!estado.hecho[l.item_id];
      return `<div class="linea ${hecho || !editable ? 'hecho' : ''}" data-item="${l.item_id}">
        ${editable ? `<button class="check" data-check="${l.item_id}" aria-label="Marcar">✓</button>` : '<span class="check">✓</span>'}
        <div><div class="nombre">${esc(l.nombre)}</div><div class="suave">${esc(l.sku)} · pedido <strong>${l.cantidad}</strong></div></div>
        <div class="cant">${editable ? `<button data-menos="${l.item_id}">−</button><input data-q="${l.item_id}" type="number" inputmode="numeric" min="0" value="${q}" class="${q != l.cantidad ? 'dif' : ''}"><button data-mas="${l.item_id}">+</button>` : `<strong>${q}</strong>`}</div>
      </div>`;
    }).join('');
    const marcadas = Object.values(estado.hecho).filter(Boolean).length;
    app.innerHTML = `<div class="cabecera">
        <h2>${esc(p.cliente)}</h2>
        <div class="suave">${esc(p.direccion)}${p.telefono ? ' · ' + esc(p.telefono) : ''} · ${fecha(p.fecha)}</div>
        <div style="margin-top:6px"><span class="pill ${PILL[p.estado] || ''}">${ESTADOS[p.estado] || p.estado}</span>
        ${p.albaran ? ` <strong>Albarán ${esc(p.albaran)} · Factura ${esc(p.factura)}</strong>` : ''}
        ${p.oculto ? ' <span class="pill rev">Quitado del historial</span>' : ''}</div>
        ${p.chequeado ? `<div class="suave" style="margin-top:6px">Chequeado por ${esc(p.chequeado.por)} el ${fecha(p.chequeado.fecha)}${p.version > 1 ? ' · versión ' + p.version : ''}</div>` : ''}
        ${p.nota_cliente ? `<div class="nota"><strong>Nota del cliente:</strong> ${esc(p.nota_cliente)}</div>` : ''}
        <div class="campo"><label for="codigo">Código cliente oficina</label>
          <input id="codigo" inputmode="numeric" value="${esc(p.codigo_oficina)}" ${editable ? '' : 'disabled'}>
          ${p.codigo_oficina ? '' : '<span class="falta">falta: búscalo en el programa de la oficina</span>'}</div>
      </div>
      ${lineas}
      ${editable ? `<p><label>Observaciones para la oficina (opcional)</label><textarea id="obs" rows="2">${esc(p.obs)}</textarea></p>` : ''}
      <div class="pie">
        <button class="btn sec" id="btn-imprimir">🖨 ${editable ? 'Imprimir hoja' : 'Reimprimir hoja'}</button>
        ${!editable && p.estado !== 'cancelled' ? '<button class="btn sec" id="btn-reabrir">↺ Volver a chequear</button>' : ''}
        ${!editable ? `<button class="btn sec" id="btn-ocultar">${p.oculto ? '↩ Recuperar en historial' : '🗑 Quitar del historial'}</button>` : ''}
        ${editable ? `<span class="suave">${marcadas < p.lineas.length ? `Marca cada línea al prepararla: ${marcadas} de ${p.lineas.length}` : 'Todo chequeado'}</span>
        <button class="btn verde" id="btn-enviar" ${marcadas < p.lineas.length ? 'disabled' : ''}>Crear albarán y factura</button>` : ''}
      </div>`;
    app.querySelectorAll('[data-check]').forEach(b => (b.onclick = () => { const k = b.dataset.check; estado.hecho[k] = !estado.hecho[k]; pintarDetalle(); }));
    app.querySelectorAll('[data-mas]').forEach(b => (b.onclick = () => { const k = b.dataset.mas; estado.prep[k] = (+estado.prep[k] || 0) + 1; pintarDetalle(); }));
    app.querySelectorAll('[data-menos]').forEach(b => (b.onclick = () => { const k = b.dataset.menos; estado.prep[k] = Math.max(0, (+estado.prep[k] || 0) - 1); pintarDetalle(); }));
    app.querySelectorAll('[data-q]').forEach(i => (i.onchange = () => { estado.prep[i.dataset.q] = Math.max(0, parseInt(i.value, 10) || 0); pintarDetalle(); }));
    const cod = $('#codigo'); if (cod) cod.oninput = () => (estado.pedido.codigo_oficina = cod.value.trim());
    const obs = $('#obs'); if (obs) obs.oninput = () => (estado.pedido.obs = obs.value);
    $('#btn-imprimir').onclick = imprimir;
    const env = $('#btn-enviar'); if (env) env.onclick = enviar;
    const re = $('#btn-reabrir'); if (re) re.onclick = () => accion('reabrir');
    const oc = $('#btn-ocultar'); if (oc) oc.onclick = () => accion(estado.pedido.oculto ? 'mostrar' : 'ocultar');
  }

  async function enviar() {
    const p = estado.pedido;
    if (!p.codigo_oficina) return aviso('Falta el código de oficina del cliente', true);
    const dif = p.lineas.filter(l => +estado.prep[l.item_id] !== l.cantidad);
    if (dif.length && !window.confirm('Hay cantidades distintas a lo pedido:\n' + dif.map(l => `${l.nombre}: ${estado.prep[l.item_id]} de ${l.cantidad}`).join('\n') + '\n\n¿Mandar así a la oficina?')) return;
    const b = $('#btn-enviar'); b.disabled = true; b.textContent = 'Enviando…';
    try {
      await api('chequear', { method: 'POST', body: JSON.stringify({
        id: p.id, codigo: p.codigo_oficina, obs: p.obs || '',
        lineas: p.lineas.map(l => ({ item_id: l.item_id, preparado: +estado.prep[l.item_id] })),
      }) });
      p.estado = 'listo-oficina';
      aviso('Pedido #' + p.id + ' mandado a la oficina');
      pintarDetalle();
      if (window.confirm('¿Imprimir la hoja del pedido ahora?')) imprimir();
    } catch (err) { aviso(err.message, true); b.disabled = false; b.textContent = 'Crear albarán y factura'; }
  }

  async function accion(que) {
    const p = estado.pedido;
    const preguntas = {
      reabrir: ['enviado-oficina', 'albaranado', 'completed'].includes(p.estado)
        ? `El pedido #${p.id} YA ESTÁ en la oficina.\nSi lo vuelves a chequear, irá otra vez como versión nueva y la oficina tendrá que corregir el albarán.\n\n¿Volver a chequearlo?`
        : `¿Volver a chequear el pedido #${p.id}?`,
      ocultar: `¿Quitar el pedido #${p.id} del historial?\n(No se borra de la tienda; se puede recuperar con «Ver quitados».)`,
      mostrar: null,
    };
    if (preguntas[que] && !window.confirm(preguntas[que])) return;
    try {
      const j = await api('accion', { method: 'POST', body: JSON.stringify({ id: p.id, accion: que }) });
      aviso(j.aviso || { reabrir: 'Pedido devuelto a «Por chequear»', ocultar: 'Quitado del historial', mostrar: 'Recuperado en el historial' }[que], !!j.aviso);
      if (que === 'reabrir') detalle(p.id); else lista();
    } catch (err) { aviso(err.message, true); }
  }

  // ---------- hoja para imprimir (sin precios; la factura la hace la oficina)
  function imprimir() {
    const p = estado.pedido;
    const filas = p.lineas.map(l => `<tr><td>${esc(l.sku)}</td><td>${esc(l.nombre)}</td><td class="n">${l.cantidad}</td><td class="n"><strong>${estado.prep[l.item_id] ?? l.cantidad}</strong></td><td style="width:40pt"></td></tr>`).join('');
    $('#hoja').innerHTML = `<div class="hoja">
      <div style="display:flex;justify-content:space-between;align-items:flex-end">
        <div><h1>PEDIDO WEB Nº ${p.id}</h1><div>Distribuciones Exclusivas Valencianas · disexval.es</div></div>
        <div style="text-align:right">Impreso: ${fecha(new Date().toISOString())}<br>Pedido: ${fecha(p.fecha)}</div></div>
      <div class="cab"><div><strong>${esc(p.cliente)}</strong><br>${esc(p.direccion)}<br>${esc(p.telefono)}</div>
        <div style="text-align:right">Código cliente: <strong>${esc(p.codigo_oficina || '—')}</strong><br>Referencia: <strong>WEB-${p.id}</strong><br>Estado: ${ESTADOS[p.estado] || p.estado}</div></div>
      ${p.nota_cliente ? `<p><strong>Nota del cliente:</strong> ${esc(p.nota_cliente)}</p>` : ''}
      <table><thead><tr><th>Ref.</th><th>Producto</th><th class="n">Pedido</th><th class="n">Preparado</th><th>✓</th></tr></thead><tbody>${filas}</tbody></table>
      ${p.obs ? `<p><strong>Observaciones:</strong> ${esc(p.obs)}</p>` : ''}
      <p style="margin-top:12pt">Pedido web nº ${p.id}. El albarán y la factura los emite la oficina.</p>
      <div class="firma"><div>Preparado por: ____________________</div><div>Recibí cliente: ____________________</div></div>
    </div>`;
    setTimeout(() => window.print(), 50);
  }

  // ---------- aviso de pedidos nuevos (sonido, banda arriba, vibración y contador)
  // Mira la pestaña «Por chequear» cada 30 s mientras la app está abierta en pantalla.
  const avisos = { vistos: new Set(JSON.parse(leer('vistos') || '[]')), nuevos: new Set(), info: {}, primera: !leer('vistos'), ctx: null, ultimoPitido: 0 };
  function desbloquearSonido() {
    if (avisos.ctx) return;
    try { avisos.ctx = new (window.AudioContext || window.webkitAudioContext)(); const o = avisos.ctx.createOscillator(), g = avisos.ctx.createGain(); g.gain.value = 0; o.connect(g); g.connect(avisos.ctx.destination); o.start(); o.stop(avisos.ctx.currentTime + .05); } catch {}
  }
  ['touchstart', 'click', 'keydown'].forEach(ev => document.addEventListener(ev, desbloquearSonido, { passive: true }));
  function pitido() {
    const c = avisos.ctx; if (!c) return;
    if (c.state === 'suspended') c.resume();
    [880, 1175, 880, 1175].forEach((f, i) => {
      const o = c.createOscillator(), g = c.createGain(); o.connect(g); g.connect(c.destination); o.frequency.value = f; o.type = 'sine';
      const t = c.currentTime + i * .22; g.gain.setValueAtTime(.35, t); g.gain.exponentialRampToValueAtTime(.001, t + .2); o.start(t); o.stop(t + .25);
    });
    try { navigator.vibrate && navigator.vibrate([300, 150, 300]); } catch {}
    avisos.ultimoPitido = Date.now();
  }
  function pintarAviso() {
    const n = avisos.nuevos.size, b = $('#banda-nuevo');
    document.title = (n ? `(${n}) ` : '') + 'Pedidos web · Disexval';
    try { n ? navigator.setAppBadge && navigator.setAppBadge(n) : navigator.clearAppBadge && navigator.clearAppBadge(); } catch {}
    if (!n) { b.hidden = true; return; }
    const ids = [...avisos.nuevos];
    const txt = n === 1 ? `Pedido nuevo #${ids[0]} · ${avisos.info[ids[0]] || ''}` : `${n} pedidos nuevos: ${ids.map(i => '#' + i).join(', ')}`;
    b.innerHTML = `<span>🔔 ${esc(txt)}</span><span class="banda-acc">${n === 1 ? 'Abrir' : 'Ver'}</span><button class="banda-x" aria-label="Cerrar aviso">✕</button>`;
    b.hidden = false;
  }
  async function vigilar() {
    if (!leer('token') || document.hidden) return;
    try {
      const j = await api('pedidos?tab=nuevos');
      const ahora = new Set(j.pedidos.map(p => p.id));
      const llegados = j.pedidos.filter(p => !avisos.vistos.has(p.id));
      j.pedidos.forEach(p => { avisos.info[p.id] = p.cliente; avisos.vistos.add(p.id); });
      [...avisos.nuevos].forEach(id => { if (!ahora.has(id)) avisos.nuevos.delete(id); });  // ya chequeado en otra tablet
      guardar('vistos', JSON.stringify([...avisos.vistos].slice(-500)));
      if (avisos.primera) { avisos.primera = false; return; }  // la primera vez solo aprende lo que ya había
      if (llegados.length) {
        llegados.forEach(p => avisos.nuevos.add(p.id));
        pitido();
        if (!estado.pedido && estado.tab === 'nuevos') lista();
      } else if (avisos.nuevos.size && Date.now() - avisos.ultimoPitido > 120000) {
        pitido();  // recordatorio cada 2 min mientras nadie lo abra
      }
      pintarAviso();
    } catch {}
  }
  $('#banda-nuevo').onclick = e => {
    if (e.target.classList.contains('banda-x')) { avisos.nuevos.clear(); pintarAviso(); return; }
    if (avisos.nuevos.size === 1) detalle([...avisos.nuevos][0]);
    else { estado.tab = 'nuevos'; guardar('tab', 'nuevos'); lista(); }
  };
  setInterval(vigilar, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) vigilar(); });
  setTimeout(vigilar, 1500);

  $('#btn-atras').onclick = () => lista();
  $('#btn-recargar').onclick = () => (estado.pedido ? detalle(estado.pedido.id) : lista());
  estado.tab = leer('tab') || 'nuevos';
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  leer('token') ? lista() : pantallaLogin();
})();

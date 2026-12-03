const { DEMO, exigirSesion, wc, meta, PESTANAS, resumen, demoPedidos } = require('./_lib');

// Lista de una pestaña. En «historial»: buscador (q = nº de pedido, cliente o código), ocultos y páginas.
module.exports = async (req, res) => {
  if (!exigirSesion(req, res)) return;
  const tab = PESTANAS[req.query.tab] ? req.query.tab : 'nuevos';
  const hist = tab === 'historial';
  const q = String(req.query.q || '').trim().toLowerCase();
  const verOcultos = req.query.ocultos === '1';
  const pagina = Math.max(1, parseInt(req.query.pagina, 10) || 1);
  try {
    const cuentas = {};
    let pedidos, hayMas = false;
    if (DEMO) {
      for (const [k, est] of Object.entries(PESTANAS)) cuentas[k] = demoPedidos.filter(o => est.includes(o.status) && !(k === 'historial' && meta(o, '_disx_oculto') === '1')).length;
      pedidos = demoPedidos.filter(o => PESTANAS[tab].includes(o.status)).sort((a, b) => hist ? b.id - a.id : a.id - b.id);
    } else {
      const tot = await wc('GET', 'reports/orders/totals');
      const porEstado = Object.fromEntries(tot.map(x => [x.slug, x.total]));
      for (const [k, est] of Object.entries(PESTANAS)) cuentas[k] = est.reduce((s, e) => s + (porEstado[e] || 0), 0);
      const params = { status: PESTANAS[tab].join(','), per_page: hist ? 50 : 100, page: hist ? pagina : 1, orderby: 'date', order: hist ? 'desc' : 'asc' };
      if (hist && /^\d+$/.test(q)) params.include = q;          // nº de pedido exacto
      else if (hist && q) params.search = q;                     // cliente, dirección, etc.
      pedidos = await wc('GET', 'orders', null, params);
      hayMas = hist && pedidos.length === 50;
    }
    let lista = pedidos.map(resumen);
    if (hist) {
      if (DEMO && q) lista = lista.filter(p => String(p.id).includes(q) || p.cliente.toLowerCase().includes(q) || p.codigo_oficina.includes(q));
      lista = lista.filter(p => verOcultos ? p.oculto : !p.oculto);
    }
    res.status(200).json({ demo: DEMO, tab, cuentas, pedidos: lista, pagina, hayMas });
  } catch (e) {
    res.status(502).json({ error: e.message });
  }
};

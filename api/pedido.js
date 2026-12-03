const { DEMO, exigirSesion, wc, resumen, demoPedidos } = require('./_lib');

module.exports = async (req, res) => {
  const ses = exigirSesion(req, res); if (!ses) return;
  const id = parseInt(req.query.id, 10);
  if (!id) return res.status(400).json({ error: 'Falta el número de pedido' });
  try {
    const o = DEMO ? demoPedidos.find(p => p.id === id) : await wc('GET', `orders/${id}`);
    if (!o) return res.status(404).json({ error: 'No existe ese pedido' });
    // Al abrirlo en la tablet, el pedido pasa a «En preparación» (el cliente lo ve en su cuenta)
    if (['processing', 'on-hold'].includes(o.status)) {
      if (DEMO) o.status = 'en-preparacion';
      else {
        try {
          const upd = await wc('PUT', `orders/${id}`, { status: 'en-preparacion', meta_data: [{ key: '_disx_en_preparacion', value: JSON.stringify({ por: ses.n, fecha: new Date().toISOString() }) }] });
          Object.assign(o, { status: upd.status, meta_data: upd.meta_data });
          await wc('POST', `orders/${id}/notes`, { note: `En preparación: abierto en la tablet por ${ses.n}.`, customer_note: false });
        } catch { /* si falla, se puede chequear igual */ }
      }
    }
    const r = resumen(o);
    // si el pedido no lleva código de oficina, mirar la ficha del cliente
    if (!r.codigo_oficina && r.customer_id && !DEMO) {
      try {
        const c = await wc('GET', `customers/${r.customer_id}`);
        r.codigo_oficina = ((c.meta_data || []).find(m => m.key === 'disx_codigo_oficina') || {}).value || '';
      } catch { /* sin ficha: se pide a mano */ }
    }
    res.status(200).json({ demo: DEMO, pedido: r });
  } catch (e) {
    res.status(e.status === 404 ? 404 : 502).json({ error: e.message });
  }
};

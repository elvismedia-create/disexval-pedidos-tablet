const { DEMO, exigirSesion, wc, resumen, demoPedidos } = require('./_lib');

module.exports = async (req, res) => {
  if (!exigirSesion(req, res)) return;
  const id = parseInt(req.query.id, 10);
  if (!id) return res.status(400).json({ error: 'Falta el número de pedido' });
  try {
    const o = DEMO ? demoPedidos.find(p => p.id === id) : await wc('GET', `orders/${id}`);
    if (!o) return res.status(404).json({ error: 'No existe ese pedido' });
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

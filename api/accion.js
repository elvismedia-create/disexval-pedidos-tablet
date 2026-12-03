// Acciones del historial: ocultar / mostrar / reabrir (volver a chequear).
// Nunca borra pedidos de la tienda: «Quitar del historial» solo lo esconde en la app y se puede recuperar.
const { DEMO, exigirSesion, leerCuerpo, wc, meta, demoPedidos, demoMeta } = require('./_lib');

module.exports = async (req, res) => {
  const ses = exigirSesion(req, res); if (!ses) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  const { id, accion } = await leerCuerpo(req);
  if (!id || !['ocultar', 'mostrar', 'reabrir'].includes(accion)) return res.status(400).json({ error: 'Acción no válida' });
  try {
    const o = DEMO ? demoPedidos.find(p => p.id === id) : await wc('GET', `orders/${id}`);
    if (!o) return res.status(404).json({ error: 'No existe ese pedido' });
    let cambios, nota, aviso = '';
    if (accion === 'ocultar') {
      cambios = { meta_data: [{ key: '_disx_oculto', value: '1' }] };
      nota = `Quitado del historial de la tablet por ${ses.n}.`;
    } else if (accion === 'mostrar') {
      cambios = { meta_data: [{ key: '_disx_oculto', value: '' }] };
      nota = `Recuperado en el historial de la tablet por ${ses.n}.`;
    } else {
      if (['processing', 'en-preparacion'].includes(o.status)) return res.status(409).json({ error: 'Este pedido ya está por chequear' });
      if (['cancelled', 'refunded', 'failed'].includes(o.status)) return res.status(409).json({ error: 'Pedido cancelado: no se puede reabrir' });
      const yaEnOficina = ['enviado-oficina', 'albaranado', 'enviado', 'completed'].includes(o.status);
      cambios = { status: 'processing', meta_data: [{ key: '_disx_oculto', value: '' }] };
      nota = `Reabierto en la tablet por ${ses.n} para volver a chequear.` +
        (yaEnOficina ? ' ATENCIÓN: ya estaba en la oficina; al mandarlo otra vez irá como versión nueva (v' + ((parseInt(meta(o, '_disx_version_envio'), 10) || 0) + 1) + '). Avisar a la oficina para que corrija el albarán y no duplique.' : '');
      if (yaEnOficina) aviso = 'Ya estaba en la oficina: avisa para que no dupliquen el albarán.';
    }
    if (DEMO) {
      if (cambios.status) o.status = cambios.status;
      cambios.meta_data.forEach(m => demoMeta(o, m.key, m.value));
    } else {
      await wc('PUT', `orders/${id}`, cambios);
      await wc('POST', `orders/${id}/notes`, { note: nota, customer_note: false });
    }
    res.status(200).json({ ok: true, aviso });
  } catch (e) {
    res.status(502).json({ error: e.message });
  }
};

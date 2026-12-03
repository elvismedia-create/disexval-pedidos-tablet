// Guarda el chequeo de la tablet y deja el pedido «Listo para oficina» (el puente lo recoge).
const { DEMO, exigirSesion, leerCuerpo, wc, meta, demoPedidos, demoMeta } = require('./_lib');
const EDITABLES = ['processing', 'on-hold', 'en-preparacion', 'revision-oficina'];

module.exports = async (req, res) => {
  const ses = exigirSesion(req, res); if (!ses) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  const { id, codigo, lineas, obs } = await leerCuerpo(req);
  const cod = String(codigo || '').trim();
  if (!id) return res.status(400).json({ error: 'Falta el número de pedido' });
  if (!cod) return res.status(400).json({ error: 'Falta el código de oficina del cliente' });
  try {
    const o = DEMO ? demoPedidos.find(p => p.id === id) : await wc('GET', `orders/${id}`);
    if (!o) return res.status(404).json({ error: 'No existe ese pedido' });
    if (!EDITABLES.includes(o.status)) return res.status(409).json({ error: 'Este pedido ya se mandó a la oficina' });

    const prep = Object.fromEntries((lineas || []).map(l => [String(l.item_id), Math.max(0, Number(l.preparado) || 0)]));
    const faltan = o.line_items.filter(it => !(String(it.id) in prep));
    if (faltan.length) return res.status(400).json({ error: 'Faltan líneas por chequear' });

    const cambios = o.line_items.filter(it => prep[it.id] !== it.quantity).map(it => `${it.name}: pedido ${it.quantity}, preparado ${prep[it.id]}`);
    const version = (parseInt(meta(o, '_disx_version_envio'), 10) || 0) + 1;
    const texto = String(obs || '').slice(0, 500);

    if (DEMO) {
      o.status = 'listo-oficina';
      o.meta_data = (o.meta_data || []).filter(m => m.key !== '_disx_codigo_oficina').concat({ key: '_disx_codigo_oficina', value: cod });
      demoMeta(o, '_disx_preparado', JSON.stringify(prep));
      demoMeta(o, '_disx_chequeado', JSON.stringify({ por: ses.n, fecha: new Date().toISOString() }));
      demoMeta(o, '_disx_version_envio', String(version));
      return res.status(200).json({ ok: true, demo: true, version });
    }

    await wc('PUT', `orders/${id}`, {
      status: 'listo-oficina',
      meta_data: [
        { key: '_disx_codigo_oficina', value: cod },
        { key: '_disx_version_envio', value: String(version) },
        { key: '_disx_obs_oficina', value: texto },
        // cantidades preparadas por línea {id_linea: cantidad}; no se tocan las líneas para no recalcular el pedido
        { key: '_disx_preparado', value: JSON.stringify(prep) },
        { key: '_disx_chequeado', value: JSON.stringify({ por: ses.n, fecha: new Date().toISOString() }) },
        { key: '_disx_oculto', value: '' },
      ],
    });
    let nota = `Chequeado en la tablet por ${ses.n}. Listo para crear albarán y factura.`;
    if (cambios.length) nota += ' Cambios: ' + cambios.join('; ') + '.';
    if (texto) nota += ' Obs.: ' + texto;
    await wc('POST', `orders/${id}/notes`, { note: nota, customer_note: false });
    // guardar el código en la ficha del cliente para la próxima vez
    if (o.customer_id) {
      try { await wc('PUT', `customers/${o.customer_id}`, { meta_data: [{ key: 'disx_codigo_oficina', value: cod }] }); } catch { /* no bloquea */ }
    }
    res.status(200).json({ ok: true, version });
  } catch (e) {
    res.status(502).json({ error: e.message });
  }
};

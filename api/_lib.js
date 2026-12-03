// Utilidades comunes: sesión con PIN, llamadas a WooCommerce y datos de demostración.
const crypto = require('crypto');

const DEMO = process.env.DEMO === '1' || !process.env.WC_KEY;
const SECRET = process.env.APP_SECRET || 'demo-secret';
const DIAS_SESION = 30;

function firmar(texto) {
  return crypto.createHmac('sha256', SECRET).update(texto).digest('hex');
}
function crearToken(nombre) {
  const exp = Date.now() + DIAS_SESION * 864e5;
  const datos = Buffer.from(JSON.stringify({ n: nombre, exp })).toString('base64url');
  return datos + '.' + firmar(datos);
}
function leerToken(req) {
  const h = req.headers.authorization || '';
  const t = h.startsWith('Bearer ') ? h.slice(7) : '';
  const [datos, firma] = t.split('.');
  if (!datos || !firma) return null;
  const ok = firma.length === 64 && crypto.timingSafeEqual(Buffer.from(firma), Buffer.from(firmar(datos)));
  if (!ok) return null;
  try {
    const s = JSON.parse(Buffer.from(datos, 'base64url').toString());
    return s.exp > Date.now() ? s : null;
  } catch { return null; }
}
function exigirSesion(req, res) {
  const s = leerToken(req);
  if (!s) { res.status(401).json({ error: 'Sesión caducada. Vuelve a escribir el PIN.' }); return null; }
  return s;
}

async function leerCuerpo(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const trozos = [];
  for await (const c of req) trozos.push(c);
  return JSON.parse(Buffer.concat(trozos).toString() || '{}');
}

async function wc(metodo, ruta, datos, params) {
  const base = (process.env.WC_URL || 'https://disexval.es').replace(/\/$/, '') + '/wp-json/wc/v3/';
  const url = new URL(base + ruta);
  Object.entries(params || {}).forEach(([k, v]) => url.searchParams.set(k, v));
  const auth = Buffer.from(process.env.WC_KEY + ':' + process.env.WC_SECRET).toString('base64');
  const r = await fetch(url, {
    method: metodo,
    headers: { Authorization: 'Basic ' + auth, 'Content-Type': 'application/json', 'User-Agent': 'DisexvalTablet/1.0' },
    body: datos ? JSON.stringify(datos) : undefined,
  });
  const txt = await r.text();
  let j; try { j = JSON.parse(txt); } catch { j = null; }
  if (!r.ok) {
    const msg = (j && j.message) || txt.slice(0, 200);
    const e = new Error(`La tienda respondió ${r.status}: ${msg}`); e.status = r.status; throw e;
  }
  return j;
}

// cambia o añade un meta en un pedido de demostración
function demoMeta(o, clave, valor) {
  o.meta_data = (o.meta_data || []).filter(m => m.key !== clave).concat({ key: clave, value: valor });
}

const meta = (obj, clave) => ((obj.meta_data || []).find(m => m.key === clave) || {}).value;

// Pestañas → estados de WooCommerce
const PESTANAS = {
  nuevos: ['processing', 'on-hold', 'en-preparacion'],
  revision: ['revision-oficina'],
  // historial = todo lo ya chequeado: en la oficina, albaranado o completado
  historial: ['listo-oficina', 'enviado-oficina', 'albaranado', 'enviado', 'completed'],
};

// Resumen de un pedido para la tablet (sin precios)
function resumen(o) {
  let prep = {};
  try { prep = JSON.parse(meta(o, '_disx_preparado') || '{}'); } catch { prep = {}; }
  return {
    id: o.id,
    estado: o.status,
    fecha: o.date_created,
    cliente: (o.billing && (o.billing.company || `${o.billing.first_name} ${o.billing.last_name}`.trim())) || 'Cliente',
    direccion: [o.shipping && o.shipping.address_1 || o.billing.address_1, o.shipping && o.shipping.city || o.billing.city].filter(Boolean).join(', '),
    telefono: o.billing && o.billing.phone || '',
    nota_cliente: o.customer_note || '',
    customer_id: o.customer_id,
    codigo_oficina: meta(o, '_disx_codigo_oficina') || '',
    albaran: meta(o, '_disx_albaran') || '',
    factura: meta(o, '_disx_factura') || '',
    obs: meta(o, '_disx_obs_oficina') || '',
    oculto: meta(o, '_disx_oculto') === '1',
    chequeado: (() => { try { return JSON.parse(meta(o, '_disx_chequeado') || 'null'); } catch { return null; } })(),
    version: parseInt(meta(o, '_disx_version_envio'), 10) || 0,
    lineas: (o.line_items || []).map(it => ({
      item_id: it.id,
      product_id: it.product_id,
      nombre: it.name,
      sku: it.sku || '',
      cantidad: it.quantity,
      preparado: String(it.id) in prep ? prep[it.id] : null,
      imagen: it.image && it.image.src || '',
    })),
  };
}

// ---------- demostración (no toca la tienda)
const demoPedidos = globalThis.__demo || (globalThis.__demo = [
  { id: 2481, status: 'processing', date_created: new Date(Date.now() - 3600e3).toISOString(), customer_id: 0, customer_note: 'Dejar en la puerta de atrás',
    billing: { company: 'Bar La Plaza (demo)', address_1: 'C/ Mayor 12', city: 'Valencia', phone: '600 000 000' }, shipping: {}, meta_data: [{ key: '_disx_codigo_oficina', value: '00000' }],
    line_items: [
      { id: 1, product_id: 779, name: 'Gaseosa Enjoy 50cl pack 12', sku: 'DXV-41261', quantity: 3, meta_data: [] },
      { id: 2, product_id: 749, name: 'Anís Seco Ferri 45º 1L', sku: 'DXV-01003', quantity: 6, meta_data: [] },
      { id: 3, product_id: 1328, name: 'Crema de Whisky Baileys 1L', sku: 'DXV-06209', quantity: 2, meta_data: [] },
      { id: 4, product_id: 1505, name: 'Vermouth Rojo H. Ferri 5L', sku: 'DXV-19019', quantity: 1, meta_data: [] },
    ] },
  { id: 2482, status: 'processing', date_created: new Date(Date.now() - 1800e3).toISOString(), customer_id: 0, customer_note: '',
    billing: { company: 'Cafetería Nueva (demo)', address_1: 'Av. del Puerto 3', city: 'Valencia', phone: '611 111 111' }, shipping: {}, meta_data: [],
    line_items: [{ id: 5, product_id: 749, name: 'Anís Seco Ferri 45º 1L', sku: 'DXV-01003', quantity: 4, meta_data: [] }] },
  { id: 2470, status: 'albaranado', date_created: new Date(Date.now() - 86400e3).toISOString(), customer_id: 0, customer_note: '',
    billing: { company: 'Restaurante El Puerto (demo)', address_1: 'C/ Pescadores 7', city: 'Valencia', phone: '' }, shipping: {},
    meta_data: [{ key: '_disx_codigo_oficina', value: '01234' }, { key: '_disx_albaran', value: '00/09020' }, { key: '_disx_factura', value: '00/08588' },
      { key: '_disx_chequeado', value: JSON.stringify({ por: 'Elvis', fecha: new Date(Date.now() - 86400e3).toISOString() }) }],
    line_items: [{ id: 6, product_id: 754, name: 'Anís Seco Ferri 45º 3L', sku: 'DXV-01010', quantity: 2, meta_data: [] }] },
  { id: 2465, status: 'completed', date_created: new Date(Date.now() - 2 * 86400e3).toISOString(), customer_id: 0, customer_note: '',
    billing: { company: 'Bar Central (demo)', address_1: 'Pl. Ayuntamiento 1', city: 'Valencia', phone: '' }, shipping: {},
    meta_data: [{ key: '_disx_codigo_oficina', value: '00777' }, { key: '_disx_albaran', value: '00/09011' }, { key: '_disx_factura', value: '00/08580' },
      { key: '_disx_chequeado', value: JSON.stringify({ por: 'Javi', fecha: new Date(Date.now() - 2 * 86400e3).toISOString() }) }],
    line_items: [{ id: 7, product_id: 779, name: 'Gaseosa Enjoy 50cl pack 12', sku: 'DXV-41261', quantity: 5, meta_data: [] }] },
]);

module.exports = { demoMeta, DEMO, crearToken, exigirSesion, leerCuerpo, wc, meta, PESTANAS, resumen, demoPedidos };

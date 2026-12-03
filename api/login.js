const crypto = require('crypto');
const { DEMO, crearToken, leerCuerpo } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });
  const { pin, nombre } = await leerCuerpo(req);
  const bueno = String(process.env.APP_PIN || (DEMO ? '1234' : ''));
  const a = Buffer.from(String(pin || '')), b = Buffer.from(bueno);
  const ok = bueno && a.length === b.length && crypto.timingSafeEqual(a, b);
  if (!ok) {
    await new Promise(r => setTimeout(r, 800)); // frena a quien pruebe PINs
    return res.status(401).json({ error: 'PIN incorrecto' });
  }
  res.status(200).json({ token: crearToken(String(nombre || 'Almacén').slice(0, 40)), demo: DEMO });
};

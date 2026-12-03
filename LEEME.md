# App de tablet «Pedidos web» (Disexval)

App para la tablet del almacén:
1. Ves los pedidos web nuevos.
2. Marcas cada línea al prepararla y corriges la cantidad si falta algo.
3. Pulsas **Crear albarán y factura**.
4. Imprimes la hoja del pedido.

El pedido queda en «Listo para oficina», y el programa puente lo deja en la carpeta de la oficina.

**Pestañas:** Por chequear · Revisión oficina · **Historial**.

El Historial contiene todo lo ya chequeado: en la oficina, albaranado o completado. Puedes buscar por nº de pedido o por cliente, y en cada pedido verás quién lo chequeó y cuándo. Dentro de cada pedido tienes estos botones:

- **Reimprimir hoja**.
- **Volver a chequear**: lo devuelve a «Por chequear». Si ya estaba en la oficina, avisa, porque al mandarlo otra vez irá como versión nueva y la oficina tendrá que corregir el albarán.
- **Quitar del historial**: lo esconde de la app, pero **nunca borra el pedido de la tienda**. Para recuperarlo, marca «Ver quitados» y pulsa «Recuperar».

La app solo trabaja con pedidos que vienen de la tienda online.
La hoja **no lleva precios**: el albarán y la factura los hace el programa de la oficina.

## Seguridad

- Las claves de la tienda **no están en la tablet**. Se guardan en Vercel, como variables, y la tablet solo habla con Vercel.
- Para entrar hace falta un PIN.
- Sin claves, la app arranca en **modo demostración** (etiqueta DEMO, PIN 1234). Así se puede ver sin tocar la tienda.

## Subirla a internet (unos 10 minutos)

1. **GitHub**
   1. Crea un repositorio **privado** llamado `disexval-pedidos-tablet`.
   2. Sube todo el contenido de esta carpeta. Desde la web: *Add file → Upload files*, arrastra los archivos y las carpetas `api` y `public`, y luego *Commit*.
2. **Vercel**
   1. *Add New → Project*, elige ese repositorio y pulsa *Deploy*. No hace falta tocar ningún ajuste.
   2. Ve a *Settings → Environment Variables* y añade estas variables (tienes un modelo en `.env.example`):
      - `WC_URL` = `https://disexval.es`
      - `WC_KEY` y `WC_SECRET`: crea **otra clave** en WooCommerce → Ajustes → Avanzado → API REST, con el nombre «App tablet» y permisos de Lectura/Escritura. Es mejor no reutilizar la del puente.
      - `APP_PIN`: el PIN del almacén (por ejemplo, 6 cifras).
      - `APP_SECRET`: una frase larga cualquiera.
   3. Ve a *Deployments → ⋯ → Redeploy* para que coja las variables.
3. **En la tablet**
   1. Abre la dirección que te da Vercel (`https://disexval-pedidos-tablet.vercel.app` o parecida).
   2. iPad (Safari): *Compartir → Añadir a pantalla de inicio*. Android (Chrome): *⋮ → Instalar aplicación*.
   3. Ya queda como una app normal, con su icono.

## Imprimir

El botón **🖨 Imprimir hoja** abre la impresión normal de la tablet:

- **iPad**: AirPrint. Tiene que ser una impresora AirPrint conectada al mismo wifi.
- **Android**: el servicio de impresión de la marca de la impresora (HP, Brother, Epson…).

La hoja sale en A4 con lo siguiente:
- Nº de pedido web y referencia WEB-nº.
- Cliente y código de oficina.
- Cantidades pedidas y preparadas.
- Casilla de comprobación y firmas.

## Probarla en el ordenador sin subirla

Con Node instalado, ejecuta `node dev-server.js` y abre http://localhost:3000. Arranca en modo demostración, con PIN 1234.

## Si algo falla

- **«La tienda respondió 401/403»**: revisa `WC_KEY` y `WC_SECRET`, y que la clave tenga permiso de Lectura/Escritura. Si la clave está bien, puede ser Cloudflare bloqueando a Vercel; dímelo y se añade una regla.
- **Sale «DEMO» arriba**: faltan las variables en Vercel, o no se hizo *Redeploy* después de añadirlas.

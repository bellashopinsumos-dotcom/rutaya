# Mi Negocio ERP

Aplicación para GitHub Pages, con acceso directo sin inicio de sesión y almacenamiento local mediante IndexedDB. Los datos, movimientos y fotografías se guardan en el navegador y no se suben al repositorio público. Los respaldos JSON incluyen los datos y las fotos incrustadas. Borrar los datos del sitio o usar otro perfil/dispositivo puede hacer que el espacio aparezca vacío.

La rama respaldo-rutaya-v34 conserva el código anterior. La base de datos de RutaYa no se modificó. El historial Git no contiene copias de la base de datos.

## Integración de nube pendiente
storage-cloud.ts y migration.sql conservan la implementación de Supabase con autenticación y políticas de acceso. La base de datos real aún requiere acceso administrativo y pruebas. Para sincronizar entre dispositivos debe habilitarse un mecanismo de identificación seguro. El almacenamiento de ChatGPT Sites es independiente.

## Desarrollo
Con Node 24 ejecutar npm ci, node test.mjs y npm run build. Publicar la raíz con index.html, globals.css, favicon.svg y erp.js.

## Operación
Crear referencias y proveedor. Registrar gastos individuales en la compra antes de confirmar recepción. Al recibir, el sistema actualiza el precio según costo promedio. Las ventas descuentan inventario. El flujo financiero estimado incluye créditos como ventas y pedidos recibidos como gastos. Los comprobantes son internos sin emisión DIAN.

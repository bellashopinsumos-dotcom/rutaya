# Mi Negocio ERP

Aplicación para GitHub Pages. La rama respaldo-rutaya-v34 conserva el código anterior. El historial Git no contiene copias de la base de datos.

## Activación del servidor
1. Verificar acceso al proyecto Supabase configurado en storage.ts y respaldar sus datos desde el panel antes de retirar objetos de RutaYa. Revisar las políticas antiguas de storage.objects para descartar permisos globales.
2. Aplicar migration.sql una vez en el editor SQL del mismo proyecto. Crea almacenamiento privado por usuario y control de versiones. No elimina datos previos.
3. Usar una cuenta de Supabase Auth con correo y contraseña. Cada usuario tiene su propio espacio. El acceso a ChatGPT es independiente y sus registros no se importan automáticamente.
4. Validar escritura, lectura y fotografías desde la sesión real. No subir secretos ni copias de negocio a este repositorio público.

## Desarrollo
Con Node 24 ejecutar npm ci, node test.mjs y npm run build. Publicar la raíz con index.html, globals.css, favicon.svg y erp.js. La clave pública se limita mediante las políticas del servidor.

## Operación
Crear referencias y proveedor. Registrar gastos individuales en la compra antes de confirmar recepción. Al recibir, el sistema actualiza el precio según costo promedio. Las ventas descuentan inventario. El flujo financiero estimado incluye créditos como ventas y pedidos recibidos como gastos. Los comprobantes son internos sin emisión DIAN. El respaldo JSON contiene rutas de fotos, no sus archivos.

# ASTRÉON DE PARFUM

Tienda pública: https://bellashopinsumos-dotcom.github.io/rutaya/astreon/
Administración única: https://bellashopinsumos-dotcom.github.io/rutaya/?v=20#tienda

El frontend conserva el diseño aprobado y se sirve con GitHub Pages. El backend independiente de ChatGPT es la función Supabase `astreon-api` del proyecto que ya utiliza RutaYa. Su código se encuentra en `backend/index.ts`; el esquema de datos está en `backend/schema.sql`. No hay claves privadas en el repositorio.

RutaYa publica automáticamente una proyección de referencias, precios, disponibilidad (descontando reservas, testers y dañados), línea, descripción, notas y fotos optimizadas. El acceso administrativo utiliza la prueba del vínculo privado de RutaYa, no una nueva cuenta. Los datos internos y los clientes de RutaYa no se publican. El backend usa tablas aisladas en `astreon_private`; las solicitudes son privadas y los pedidos no facturan ni reservan automáticamente. Se registran en RutaYa al ser confirmados.

Para mantener o reinstalar: conservar una copia de la base Supabase y del acceso GitHub; ejecutar el esquema una sola vez en un proyecto que tenga el vault de RutaYa; desplegar `backend/index.ts` como `astreon-api` con verificación JWT de gateway deshabilitada (la función realiza su propia autenticación por capacidad; las consultas públicas no requieren cuenta). Las variables de servicio Supabase se mantienen exclusivamente en el entorno de la función. Si se cambia el dominio del sitio, actualizar la lista de orígenes de la función. El catálogo y el ERP usan el mismo backend Supabase y funcionan sin una suscripción a ChatGPT, mientras GitHub Pages y Supabase permanezcan activos.

Las fotografías se editan en RutaYa > Tienda ASTRÉON > Productos y fotos. Los productos con stock aparecen en el catálogo por defecto. Los agotados solo se muestran cuando el cliente escribe un texto que coincide con su nombre en el buscador; también se omiten en favoritos y en las selecciones de portada que coinciden con el producto agotado. Las fragancias con precio cero aparecen con opción de consulta y no se pueden añadir a la bolsa; las desactivadas no aparecen. El administrador muestra todas las referencias para corregirlas. El control de movimiento de la portada permite respetar o cambiar la preferencia del dispositivo.

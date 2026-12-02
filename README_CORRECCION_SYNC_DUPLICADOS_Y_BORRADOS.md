# Corrección de sincronización y eliminaciones

- Se normalizan `user_id`, `entity` y `local_id` antes de sincronizar.
- Se deduplican los candidatos usando la clave primaria completa.
- Las eliminaciones pendientes (`deleted: true`) prevalecen sobre una copia local antigua del mismo registro.
- Se envía cada fila con una operación `upsert` individual para impedir que PostgreSQL reciba dos veces la misma clave dentro de un mismo `INSERT ... ON CONFLICT`.
- Se comprueba la sesión antes de cada escritura para no sincronizar datos bajo otra cuenta.
- Se incrementó la versión del service worker para que los navegadores descarguen los archivos actualizados.

## Nota sobre los borrados

Esta aplicación usa borrado lógico: en Supabase la fila se conserva con `deleted = true` para que los otros dispositivos sepan que deben borrar el registro. No debe borrarse físicamente de la tabla inmediatamente, porque un dispositivo desconectado podría volver a subir una copia antigua.

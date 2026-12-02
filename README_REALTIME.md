# Actualización en vivo entre dispositivos

Esta versión usa Supabase Realtime (Postgres Changes) para detectar cambios en `public.studyflow_records` y ejecutar la sincronización en los otros dispositivos sin recargar la página.

## Activar Realtime en Supabase
1. Abre Supabase → Database → Publications.
2. En `supabase_realtime`, habilita la tabla `studyflow_records` (o en Database → Replication, activa Realtime para esa tabla).
3. Mantén RLS habilitado y políticas que limiten cada fila a `user_id = auth.uid()`.
4. Publica estos archivos actualizados. En una PWA ya instalada, cierra y vuelve a abrirla para obtener la versión nueva.

La tabla debe tener `user_id`, `entity`, `local_id`, `data`, `deleted`, `updated_at` y una restricción única sobre `(user_id, entity, local_id)`.

Realtime notifica cambios mientras la aplicación está abierta y conectada. Si el navegador suspende o cierra la app, los cambios se recuperan al volver a abrirla o recuperar conexión.

# Configurar Supabase para STUDYFLOW

1. Crea un proyecto en https://supabase.com.
2. En **SQL Editor**, pega y ejecuta `SUPABASE_SETUP.sql`.
3. En **Project Settings > API**, copia Project URL y la clave **anon/public** (nunca la `service_role`).
4. Abre `js/supabase-config.js` y reemplaza `https://TU-PROYECTO.supabase.co` y `PEGA_AQUI_TU_ANON_KEY`.
5. En **Authentication > URL Configuration**, agrega la URL donde publicarás la app a Site URL/Redirect URLs.
6. Para probar, sirve el proyecto mediante localhost o HTTPS (no abras `index.html` con `file://`). Crea cuenta o inicia sesión; si la confirmación por correo está activa, confirma el correo primero.
7. Presiona **Sincronizar ahora**. El botón envía los registros locales y recupera los registros remotos del usuario autenticado.

## Importante
- No pongas la clave `service_role` en el frontend. La clave anon/public está protegida por las políticas RLS del SQL.
- IndexedDB sigue siendo el almacenamiento local offline. La sincronización se inicia manualmente; no es sincronización automática en segundo plano.
- La sincronización actual fusiona por entidad e ID y no implementa resolución de conflictos por fecha ni propagación de eliminaciones. Prueba con datos de respaldo antes de usar información importante.
- El registro e inicio de sesión usan validación básica de correo y contraseña de 8 caracteres. Configura también las políticas de contraseña y confirmación de correo en Supabase.

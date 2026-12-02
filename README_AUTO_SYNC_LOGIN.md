# STUDYFLOW: acceso y sincronización automática

## Cambios
- Pantalla de acceso renovada y adaptable a laptop y móvil.
- Pestañas para iniciar sesión y crear cuenta.
- La app espera a que IndexedDB termine de abrir antes de sincronizar.
- Intenta sincronizar al iniciar sesión, al detectar `online`, al volver a la pestaña y al recuperar el foco.
- Los cambios locales siguen disparando sincronización con debounce cuando hay conexión.
- El botón manual se conserva como opción para forzar la sincronización.

## Configuración
Edita `js/supabase-config.js` y coloca Project URL y Publishable key. No uses una clave `sb_secret_` ni `service_role` en el frontend.

## Importante
La sincronización automática requiere que la aplicación esté abierta o vuelva a estar activa; un navegador no garantiza ejecutar JavaScript en segundo plano cuando la app está cerrada. Los datos locales pendientes se procesan al volver a abrirla y recuperar conexión.

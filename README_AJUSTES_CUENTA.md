# Ajustes del panel de cuenta y sincronización

- El panel de cuenta ahora se fija en la esquina inferior derecha cuando hay sesión y se adapta a laptop, tablet y móvil.
- En pantallas pequeñas se coloca por encima de la navegación inferior para evitar que quede cortado.
- El botón `Sincronizar ahora` muestra el estado mientras trabaja y muestra el error recibido si Supabase rechaza la operación.
- Se incrementó la versión de caché del Service Worker para que el navegador descargue los archivos actualizados.

## Configuración necesaria

1. En `js/supabase-config.js`, coloca el Project URL y la clave `sb_publishable_` de tu proyecto.
2. En Supabase > SQL Editor, ejecuta `SUPABASE_SETUP.sql`. El script crea la tabla `studyflow_records`, agrega la columna `deleted` si faltaba y configura RLS.
3. Recarga con Ctrl+F5. Si sigue apareciendo la versión anterior, en Chrome abre F12 > Application > Service Workers, pulsa Unregister y recarga.
4. Inicia sesión y pulsa `Sincronizar ahora`. El mensaje debajo del botón mostrará el resultado o el error exacto.

No coloques claves `sb_secret_` ni `service_role` en el frontend.

# STUDYFLOW: corrección de carga inicial y actualización entre dispositivos

## Qué se corrigió
- Al iniciar sesión, la aplicación espera a abrir IndexedDB y descargar/mezclar los datos de Supabase antes de mostrar el panel principal.
- Después de aplicar los datos remotos, se emite `studyflow:remote-data-applied`; `app.js` vuelve a leer IndexedDB y redibuja las secciones sin recargar.
- Al recibir eventos de Supabase Realtime, se sincronizan los registros y se actualiza la interfaz.
- Los cambios recibidos conservan el `updated_at` remoto para no convertir datos viejos en cambios locales nuevos.
- Los registros nuevos usan UUID para evitar que dos dispositivos creen, por ejemplo, una tarea con el mismo ID numérico y se sobrescriban.
- El SQL habilita `studyflow_records` en `supabase_realtime` si todavía no estaba publicada.
- El Service Worker usa una nueva versión de caché y estrategia network-first para HTML, CSS y JavaScript, con respaldo offline.

## Pasos para aplicar
1. Sustituye el contenido de tu repositorio por esta carpeta del proyecto.
2. Conserva tu URL y `sb_publishable_...` en `js/supabase-config.js`.
3. En Supabase > SQL Editor, ejecuta de nuevo `SUPABASE_SETUP.sql`.
4. Publica el repositorio y espera el despliegue de Vercel.
5. Cierra y vuelve a abrir STUDYFLOW en cada dispositivo una vez para instalar la versión nueva del Service Worker.

## Comprobación
1. Inicia sesión en un dispositivo que tenga datos en Supabase.
2. En un segundo dispositivo, inicia sesión con la misma cuenta: el panel principal permanece oculto mientras descarga y después muestra los datos.
3. Agrega una tarea en el primer dispositivo. El segundo debe actualizarse sin recargar, si está abierto y conectado.
4. Si no llegan eventos, revisa que `studyflow_records` esté en la publicación `supabase_realtime` y que RLS permita al usuario leer solo sus propias filas.

## Limitación normal del navegador
Realtime funciona mientras la aplicación está abierta y conectada. Si está cerrada o suspendida por el sistema, al volver a abrirla o recuperar conexión se ejecuta una sincronización de recuperación.

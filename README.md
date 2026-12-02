# STUDYFLOW — PWA con cuenta y sincronización

## Incluye
- Registro, inicio y cierre de sesión con Supabase Auth.
- Recuperación de contraseña por correo.
- Datos locales en IndexedDB para trabajar offline.
- Sincronización de tareas, materias, eventos, notas y perfil al iniciar sesión, al modificar datos y al recuperar internet.
- Registros de eliminación (tombstones) para propagar borrados.
- RLS en Supabase para que cada cuenta solo acceda a sus propios datos.

## Configuración obligatoria
1. Crea un proyecto en https://supabase.com.
2. En SQL Editor ejecuta todo `SUPABASE_SETUP.sql`.
3. En Project Settings > API copia Project URL y la Publishable key (o la legacy anon key).
4. Pega esos valores en `js/supabase-config.js`. No uses `service_role` ni `secret`.
5. En Authentication > URL Configuration configura Site URL con la URL pública de STUDYFLOW y agrega esa misma URL (y sus rutas necesarias) en Redirect URLs. El registro ahora envía emailRedirectTo con el dominio/ruta actual de la app; no uses localhost en producción.
6. Sirve la app por HTTPS (o localhost para pruebas); no abras el HTML con `file://`.

## Cómo probar
1. Registra una cuenta con correo válido y confirma el correo si Supabase lo solicita.
2. Inicia sesión con internet; la app sincroniza al entrar.
3. Crea o edita tareas, materias, eventos y notas. En línea se sincronizan automáticamente; también puedes usar “Sincronizar ahora”.
4. En otro dispositivo abre la misma URL, inicia sesión con la misma cuenta y espera la sincronización.
5. En el primer dispositivo desconecta internet, crea/edita datos y vuelve a conectarlo. Debe sincronizar cuando el navegador detecte `online`.
6. Prueba también eliminar registros y verificar que no reaparezcan en el otro dispositivo.

## Notas y limitaciones
- La primera sincronización combina registros por usuario/entidad/ID. Si dos dispositivos editan el mismo registro simultáneamente, se usa la marca de tiempo más reciente; no es una resolución colaborativa de conflictos.
- Los datos creados offline quedan en IndexedDB de ese navegador hasta recuperar conexión y poder sincronizar.
- El navegador debe conservar el almacenamiento del sitio; borrar sus datos elimina cambios locales aún no sincronizados.
- La API de Supabase debe estar disponible y las credenciales deben configurarse para que el login/sync funcione. No se incluyen credenciales privadas.
- Antes de entregar, prueba instalación, HTTPS, offline, recuperación de conexión, diferentes dispositivos y permisos/RLS.

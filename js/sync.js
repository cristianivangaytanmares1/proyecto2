"use strict";
/* Estado de conectividad. La sincronización con Supabase está en auth-sync.js. */
window.StudyFlowSync = { conectado: () => navigator.onLine, estado: () => navigator.onLine ? "online" : "offline" };

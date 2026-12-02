"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const stores = ["tasks", "subjects", "events", "notes", "profile"];
  const getters = { tasks: "getAllTasks", subjects: "getAllSubjects", events: "getAllEvents", notes: "getAllNotes", profile: "getProfile" };
  const writers = { tasks: "updateTask", subjects: "updateSubject", events: "updateEvent", notes: "updateNote", profile: "saveProfile" };
  const deleters = { tasks: "deleteTask", subjects: "deleteSubject", events: "deleteEvent", notes: "deleteNote" };

  let client = null;
  const syncPromises = new Map();
  let sessionQueue = Promise.resolve();
  let suppressLocalEvents = false;
  let localChangeTimer = null;
  let realtimeChannel = null;
  let realtimeUserId = null;
  let realtimeDebounce = null;
  let initialHydrationUser = null;

  const configured = () =>
    window.supabase?.createClient &&
    /^https:\/\/.+\.supabase\.co$/.test(window.STUDYFLOW_SUPABASE_URL || "") &&
    !!window.STUDYFLOW_SUPABASE_ANON_KEY &&
    !window.STUDYFLOW_SUPABASE_ANON_KEY.includes("PEGA_AQUI");

  const message = (text, error = false) => {
    const el = $("sfAuthMessage");
    if (el) {
      el.textContent = text;
      el.style.color = error ? "#ff647c" : "var(--green)";
    }
  };

  const tombKey = userId => `studyflow_tombstones_${userId}`;
  const getTombs = userId => {
    try { return JSON.parse(localStorage.getItem(tombKey(userId)) || "[]"); }
    catch { return []; }
  };
  const saveTombs = (userId, list) => localStorage.setItem(tombKey(userId), JSON.stringify(list));
  function markTomb(userId, entity, id, updatedAt = new Date().toISOString()) {
    const list = getTombs(userId).filter(x => !(x.entity === entity && x.local_id === String(id)));
    list.push({ entity, local_id: String(id), updated_at: updatedAt });
    saveTombs(userId, list);
  }
  function clearTomb(userId, entity, id) {
    saveTombs(userId, getTombs(userId).filter(x => !(x.entity === entity && x.local_id === String(id))));
  }
  async function currentUser() {
    const { data, error } = await client.auth.getUser();
    if (error) throw error;
    return data.user;
  }
  function announceDataApplied(source = "remote") {
    // app.js escucha este evento y vuelve a leer IndexedDB para redibujar TODAS las secciones.
    window.dispatchEvent(new CustomEvent("studyflow:remote-data-applied", { detail: { source, at: Date.now() } }));
    window.dispatchEvent(new CustomEvent("studyflow:data-updated", { detail: { source, at: Date.now() } }));
  }
  function stopRealtime() {
    if (client && realtimeChannel) client.removeChannel(realtimeChannel);
    realtimeChannel = null;
    realtimeUserId = null;
    clearTimeout(realtimeDebounce);
  }
  function startRealtime(userId) {
    if (!client || !userId) return Promise.resolve(false);
    if (realtimeChannel && realtimeUserId === userId) {
      return realtimeChannelReady;
    }
    stopRealtime();
    realtimeUserId = userId;
    let resolveReady;
    realtimeChannelReady = new Promise(resolve => { resolveReady = resolve; });
    let settled = false;
    const settle = value => {
      if (!settled) { settled = true; resolveReady(value); }
    };

    realtimeChannel = client.channel(`studyflow-records-${userId}`)
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "studyflow_records",
        filter: `user_id=eq.${userId}`
      }, payload => {
        // Debounce ráfagas de cambios y no perder avisos recibidos mientras otra sync está activa.
        clearTimeout(realtimeDebounce);
        realtimeDebounce = setTimeout(async () => {
          try {
            await syncNow("realtime", userId);
          } catch (error) {
            message(`No se pudieron actualizar los cambios de otro dispositivo: ${error.message || error}`, true);
          }
        }, 350);
      })
      .subscribe(status => {
        if (status === "SUBSCRIBED") {
          message("Conectado: recibirás automáticamente los cambios de tus otros dispositivos.");
          settle(true);
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          message("No se pudo activar la actualización en vivo. Se intentará sincronizar al recuperar conexión.", true);
          settle(false);
        }
      });

    // No bloquear el acceso indefinidamente si el canal no logra suscribirse.
    setTimeout(() => settle(false), 7000);
    return realtimeChannelReady;
  }
  let realtimeChannelReady = Promise.resolve(false);

  async function applyRemoteRows(user, remoteRows) {
    let changed = false;
    // Una eliminación local pendiente (tombstone) debe impedir que una lectura
    // remota atrasada vuelva a crear el registro antes de que se suba el borrado.
    const pendingDeletes = new Map(getTombs(user.id).map(tomb => [
      `${tomb.entity}:${tomb.local_id}`, tomb
    ]));
    suppressLocalEvents = true;
    try {
      for (const row of remoteRows || []) {
        if (!stores.includes(row.entity)) continue;
        const pendingDelete = pendingDeletes.get(`${row.entity}:${row.local_id}`);
        if (pendingDelete && Date.parse(pendingDelete.updated_at || 0) >= Date.parse(row.updated_at || 0)) {
          continue;
        }
        const id = row.entity === "profile" ? "main" : toId(row.local_id);
        if (row.deleted) {
          if (row.entity === "profile") {
            await StudyFlowDB.deleteProfile();
          } else {
            await StudyFlowDB[deleters[row.entity]](id);
          }
          markTomb(user.id, row.entity, row.local_id, row.updated_at);
          changed = true;
          continue;
        }

        clearTomb(user.id, row.entity, row.local_id);
        const data = {
          ...(row.data || {}),
          id,
          updatedAt: row.updated_at || row.data?.updatedAt || row.data?.updated_at || new Date().toISOString()
        };
        await StudyFlowDB[writers[row.entity]](data);
        changed = true;
      }
    } finally {
      suppressLocalEvents = false;
    }
    if (changed) announceDataApplied("remote");
  }

  function toId(id) {
    return /^\d+$/.test(String(id)) ? Number(id) : id;
  }

  async function performSync(source = "manual", expectedUserId = null) {
    if (!client) throw new Error("No hay conexión configurada con Supabase.");
    if (!navigator.onLine) {
      message("Sin internet. Los cambios quedan guardados en este dispositivo y se enviarán al recuperar conexión.");
      return;
    }
    await StudyFlowDB.openDatabase();
    const user = await currentUser();
    if (!user) {
      message("Inicia sesión para sincronizar.", true);
      return;
    }
    if (expectedUserId && user.id !== expectedUserId) return false;

    message(source === "initial" ? "Cargando tus datos guardados…" : "Sincronizando datos…");
    const localRows = [];
    for (const entity of stores) {
      const result = await StudyFlowDB[getters[entity]]();
      const records = entity === "profile" ? (result ? [result] : []) : (result || []);
      for (const item of records) {
        const id = entity === "profile" ? "main" : String(item.id);
        localRows.push({
          user_id: user.id,
          entity,
          local_id: id,
          data: item,
          deleted: false,
          updated_at: item.updatedAt || item.updated_at || item.createdAt || new Date(0).toISOString()
        });
      }
    }

    const { data: before, error: readError } = await client
      .from("studyflow_records")
      .select("entity,local_id,data,deleted,updated_at")
      .eq("user_id", user.id);
    if (readError) throw readError;

    const remoteByKey = new Map((before || []).map(row => [`${row.entity}:${row.local_id}`, row]));
    const tombstones = getTombs(user.id).map(tomb => ({
      user_id: user.id,
      entity: tomb.entity,
      local_id: tomb.local_id,
      data: {},
      deleted: true,
      updated_at: tomb.updated_at
    }));

    // Normalizar y deduplicar por TODA la clave primaria de Supabase.
    // Las eliminaciones pendientes tienen prioridad sobre copias locales antiguas:
    // el registro ya no existe en IndexedDB y su tombstone debe llegar a la nube.
    const candidatesByKey = new Map();
    for (const raw of [...localRows, ...tombstones]) {
      const row = {
        ...raw,
        user_id: user.id,
        entity: String(raw.entity),
        local_id: String(raw.local_id)
      };
      const key = JSON.stringify([row.user_id, row.entity, row.local_id]);
      const previous = candidatesByKey.get(key);
      if (!previous || (row.deleted && !previous.deleted) ||
          (row.deleted === previous.deleted &&
           Date.parse(row.updated_at || 0) > Date.parse(previous.updated_at || 0))) {
        candidatesByKey.set(key, row);
      }
    }

    // Sólo enviar versiones más recientes que la nube. Una fila por petición
    // evita que PostgreSQL reciba dos veces la misma clave en un único
    // INSERT ... ON CONFLICT, incluso si algún origen produce duplicados.
    const outgoing = [...candidatesByKey.values()].filter(row => {
      const remote = remoteByKey.get(`${row.entity}:${row.local_id}`);
      if (!remote) return true;
      return Date.parse(row.updated_at || 0) > Date.parse(remote.updated_at || 0);
    });

    if (outgoing.length) {
      const stillCurrentUser = await currentUser();
      if (!stillCurrentUser || stillCurrentUser.id !== user.id) return false;
      for (const row of outgoing) {
        const activeUser = await currentUser();
        if (!activeUser || activeUser.id !== user.id) return false;
        const { error } = await client
          .from("studyflow_records")
          .upsert(row, { onConflict: "user_id,entity,local_id" });
        if (error) throw new Error(`No se pudo sincronizar ${row.entity}/${row.local_id}: ${error.message || error}`);
      }
    }

    const { data: latestRows, error: latestError } = await client
      .from("studyflow_records")
      .select("entity,local_id,data,deleted,updated_at")
      .eq("user_id", user.id);
    if (latestError) throw latestError;

    const stillCurrentUser = await currentUser();
    if (!stillCurrentUser || stillCurrentUser.id !== user.id) return false;
    await applyRemoteRows(user, latestRows || []);
    if (source === "initial") {
      initialHydrationUser = user.id;
      message("Tus datos están cargados y actualizados.");
    } else {
      message("Sincronización completada.");
    }
  }

  const syncAgain = new Set();
  async function syncNow(source = "manual", expectedUserId = null) {
    const user = await currentUser();
    if (!user) {
      message("Inicia sesión para sincronizar.", true);
      return false;
    }
    if (expectedUserId && user.id !== expectedUserId) return false;
    const userId = user.id;
    const running = syncPromises.get(userId);
    if (running) {
      // No perder cambios locales que ocurran mientras hay otra sincronización.
      syncAgain.add(userId);
      return running;
    }

    const promise = (async () => {
      let result;
      do {
        syncAgain.delete(userId);
        result = await performSync(source, userId);
      } while (syncAgain.has(userId));
      return result;
    })();
    syncPromises.set(userId, promise);
    try {
      return await promise;
    } finally {
      syncAgain.delete(userId);
      if (syncPromises.get(userId) === promise) syncPromises.delete(userId);
    }
  }

  // Serializa los cambios de sesión: evita que dos renderSession() limpien
  // IndexedDB o hidraten usuarios distintos al mismo tiempo.
  function renderSession() {
    const run = sessionQueue.then(() => renderSessionInternal());
    sessionQueue = run.catch(error => {
      message(`No se pudo actualizar la sesión: ${error.message || error}`, true);
    });
    return run;
  }

  async function renderSessionInternal() {
    if (!client) return;
    const { data, error } = await client.auth.getSession();
    if (error) { message(error.message, true); return; }
    const session = data.session;
    const app = $("studyflowApp");
    const panel = $("sfAuthPanel");
    const form = $("sfAuthForm");
    if (!session) {
      stopRealtime();
      if (app) app.hidden = true;
      if (form) form.hidden = false;
      if ($("sfAuthTitle")) $("sfAuthTitle").textContent = "¡Qué bueno tenerte aquí!";
      if ($("sfSessionInfo")) $("sfSessionInfo").textContent = "Inicia sesión para continuar organizando tus actividades.";
      if ($("sfSignOut")) $("sfSignOut").hidden = true;
      if ($("sfSyncNow")) $("sfSyncNow").hidden = true;
      if (panel) {
        panel.classList.remove("sf-authenticated");
        panel.classList.add("sf-logged-out");
      }
      initialHydrationUser = null;
      return;
    }

    if (form) form.hidden = true;
    if ($("sfAuthTitle")) $("sfAuthTitle").textContent = "Cuenta STUDYFLOW";
    if ($("sfSessionInfo")) $("sfSessionInfo").textContent = `Sesión iniciada: ${session.user.email}`;
    if ($("sfSignOut")) $("sfSignOut").hidden = false;
    if ($("sfSyncNow")) { $("sfSyncNow").hidden = false; $("sfSyncNow").disabled = false; }
    if (panel) {
      panel.classList.remove("sf-logged-out");
      panel.classList.add("sf-authenticated");
    }

    // Nunca mostrar el panel con ceros: primero hidratar desde la nube.
    if (app) app.hidden = true;
    try {
      await StudyFlowDB.openDatabase();
      // IndexedDB es compartida por todas las cuentas del mismo navegador.
      // Antes de sincronizar, impedir que los datos locales de otra cuenta
      // se suban al usuario recién autenticado.
      const activeUserKey = "studyflow_active_local_user";
      const previousUserId = localStorage.getItem(activeUserKey);
      if (previousUserId !== session.user.id) {
        await StudyFlowDB.clearAllUserData();
        initialHydrationUser = null;
        localStorage.setItem(activeUserKey, session.user.id);
      }
      await startRealtime(session.user.id);
      if (initialHydrationUser !== session.user.id) {
        await syncNow("initial", session.user.id);
      }
      if (app) app.hidden = false;
      announceDataApplied("initial");
    } catch (err) {
      if (app) app.hidden = false;
      message(`No se pudieron cargar tus datos de la nube: ${err.message || err}`, true);
      announceDataApplied("local-fallback");
    }
  }

  async function onLocalChange(event) {
    if (suppressLocalEvents || !client) return;
    try {
      const user = await currentUser();
      if (!user) return;
      const { store, action, data } = event.detail || {};
      if (!stores.includes(store)) return;
      if (action === "delete" && data?.id != null) markTomb(user.id, store, data.id);
      if (action === "upsert" && data?.id != null) clearTomb(user.id, store, data.id);
      clearTimeout(localChangeTimer);
      localChangeTimer = setTimeout(() => {
        if (navigator.onLine) syncNow("local", user.id).catch(error =>
          message(`Sincronización pendiente: ${error.message || error}`, true));
      }, 650);
    } catch (error) {
      message(`Sincronización pendiente: ${error.message || error}`, true);
    }
  }

  function setAuthAction(action) {
    if (!$("sfAuthAction")) return;
    $("sfAuthAction").value = action;
    $("sfTabSignin")?.classList.toggle("active", action === "signin");
    $("sfTabSignup")?.classList.toggle("active", action === "signup");
    $("sfTabSignin")?.setAttribute("aria-pressed", String(action === "signin"));
    $("sfTabSignup")?.setAttribute("aria-pressed", String(action === "signup"));
    if ($("sfAuthSubmit")) {
      $("sfAuthSubmit").innerHTML = action === "signup"
        ? 'Crear mi cuenta <span aria-hidden="true">→</span>'
        : 'Entrar a mi cuenta <span aria-hidden="true">→</span>';
      $("sfPassword").autocomplete = action === "signup" ? "new-password" : "current-password";
    }
  }

  function init() {
    if (!$("sfAuthPanel")) return;

    $("sfTabSignin")?.addEventListener("click", () => setAuthAction("signin"));
    $("sfTabSignup")?.addEventListener("click", () => setAuthAction("signup"));

    $("sfAuthForm")?.addEventListener("submit", async event => {
      event.preventDefault();
      if (!configured()) return message("Configura la URL y la clave pública en js/supabase-config.js.", true);
      const email = $("sfEmail").value.trim().toLowerCase();
      const password = $("sfPassword").value;
      const action = $("sfAuthAction").value;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return message("Escribe un correo válido.", true);
      if (password.length < 8 || password.length > 128) return message("La contraseña debe tener entre 8 y 128 caracteres.", true);
      $("sfAuthSubmit").disabled = true;
      try {
        const result = action === "signup"
          ? await client.auth.signUp({
              email,
              password,
              options: {
                // Regresa al dominio/ruta donde está publicada STUDYFLOW, no al Site URL local de Supabase.
                emailRedirectTo: `${window.location.origin}${window.location.pathname}`
              }
            })
          : await client.auth.signInWithPassword({ email, password });
        if (result.error) throw result.error;
        message(action === "signup"
          ? "Cuenta creada. Si está activada la confirmación, revisa tu correo y luego inicia sesión."
          : "Sesión iniciada. Cargando tus datos…");
        await renderSession();
      } catch (error) {
        message(error.message || "No se pudo autenticar.", true);
      } finally {
        $("sfAuthSubmit").disabled = false;
      }
    });

    $("sfReset")?.addEventListener("click", async () => {
      if (!configured()) return message("Configura Supabase primero.", true);
      const email = $("sfEmail").value.trim();
      if (!email) return message("Escribe tu correo para recuperar la contraseña.", true);
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: location.href });
      message(error ? error.message : "Revisa tu correo para restablecer la contraseña.", !!error);
    });

    $("sfSignOut")?.addEventListener("click", async () => {
      const { error } = await client.auth.signOut();
      if (error) message(error.message, true);
      else message("Sesión cerrada.");
      await renderSession();
    });

    $("sfSyncNow")?.addEventListener("click", async () => {
      const button = $("sfSyncNow");
      if (button) { button.disabled = true; button.textContent = "Sincronizando…"; }
      try {
        await syncNow("manual");
        announceDataApplied("manual");
      } catch (error) {
        console.error("STUDYFLOW sync error:", error);
        message(`No se pudo sincronizar: ${error.message || error}`, true);
      } finally {
        if (button) { button.textContent = "Sincronizar ahora"; button.disabled = false; }
      }
    });

    window.addEventListener("studyflow:local-change", onLocalChange);
    const syncWhenAvailable = () => {
      if (client && navigator.onLine) {
        syncNow("resume").then(() => announceDataApplied("resume"))
          .catch(error => message(`Sincronización pendiente: ${error.message || error}`, true));
      }
    };
    window.addEventListener("online", syncWhenAvailable);
    window.addEventListener("pageshow", syncWhenAvailable);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") syncWhenAvailable();
    });
    window.addEventListener("focus", syncWhenAvailable);

    if (!configured()) {
      const app = $("studyflowApp");
      if (app) app.hidden = true;
      message("Falta configurar la URL y la clave publicable en js/supabase-config.js.", true);
      return;
    }

    client = window.supabase.createClient(window.STUDYFLOW_SUPABASE_URL, window.STUDYFLOW_SUPABASE_ANON_KEY);
    client.auth.onAuthStateChange(() => {
      // Evita ejecutar operaciones de Supabase dentro del callback de Auth.
      setTimeout(() => renderSession().catch(error => message(error.message, true)), 0);
    });

    (async () => {
      try {
        await StudyFlowDB.openDatabase();
        await renderSession();
      } catch (error) {
        message(`No se pudo iniciar el almacenamiento local: ${error.message || error}`, true);
      }
    })();
  }

  document.addEventListener("DOMContentLoaded", init);
})();


"use strict";

/* ==========================================
   STUDYFLOW DATABASE V2
   IndexedDB - almacenamiento local
========================================== */

const StudyFlowDB = (() => {
    const DB_NAME = "studyflow_database";
    const DB_VERSION = 2;

    const STORES = {
        tasks: "tasks",
        subjects: "subjects",
        events: "events",
        notes: "notes",
        profile: "profile"
    };

    let database = null;

    function openDatabase() {
        return new Promise((resolve, reject) => {
            if (database) {
                resolve(database);
                return;
            }

            if (!window.indexedDB) {
                reject(new Error("IndexedDB no está disponible."));
                return;
            }

            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onupgradeneeded = event => {
                const db = event.target.result;

                function createStore(name, options) {
                    if (!db.objectStoreNames.contains(name)) {
                        db.createObjectStore(name, options);
                    }
                }

                // Se conserva el almacén tasks de la versión anterior.
                createStore("tasks", {
                    keyPath: "id",
                    autoIncrement: true
                });

                createStore("subjects", {
                    keyPath: "id",
                    autoIncrement: true
                });

                createStore("events", {
                    keyPath: "id",
                    autoIncrement: true
                });

                createStore("notes", {
                    keyPath: "id",
                    autoIncrement: true
                });

                createStore("profile", {
                    keyPath: "id"
                });
            };

            request.onsuccess = () => {
                database = request.result;

                database.onversionchange = () => {
                    database.close();
                    database = null;
                };

                resolve(database);
            };

            request.onerror = () => {
                reject(request.error || new Error("Error abriendo la base de datos."));
            };

            request.onblocked = () => {
                console.warn("Cierra otras pestañas de STUDYFLOW para actualizar la base de datos.");
            };
        });
    }

    async function getAll(storeName) {
        const db = await openDatabase();

        return new Promise((resolve, reject) => {
            const transaction = db.transaction(storeName, "readonly");
            const request = transaction.objectStore(storeName).getAll();

            request.onsuccess = () => resolve(request.result || []);
            request.onerror = () => reject(request.error);
        });
    }

    function notifyChange(storeName, action, data) {
        window.dispatchEvent(new CustomEvent("studyflow:local-change", { detail: { store: storeName, action, data } }));
    }

    function createGlobalId() {
        if (window.crypto && typeof window.crypto.randomUUID === "function") {
            return window.crypto.randomUUID();
        }
        return "sf-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
    }

    async function add(storeName, data) {
        // IDs UUID evitan colisiones cuando dos dispositivos crean registros sin conexión.
        data = { ...data, id: data.id ?? createGlobalId(), updatedAt: data.updatedAt || new Date().toISOString() };
        const db = await openDatabase();

        return new Promise((resolve, reject) => {
            const transaction = db.transaction(storeName, "readwrite");
            const request = transaction.objectStore(storeName).add(data);

            request.onsuccess = () => {
                const saved = { ...data, id: request.result };
                notifyChange(storeName, "upsert", saved);
                resolve(saved);
            };

            request.onerror = () => reject(request.error);
        });
    }

    async function update(storeName, data) {
        data = { ...data, updatedAt: data.updatedAt || new Date().toISOString() };
        const db = await openDatabase();

        return new Promise((resolve, reject) => {
            const transaction = db.transaction(storeName, "readwrite");
            const request = transaction.objectStore(storeName).put(data);

            request.onsuccess = () => { notifyChange(storeName, "upsert", data); resolve(data); };
            request.onerror = () => reject(request.error);
        });
    }

    async function remove(storeName, id) {
        const db = await openDatabase();

        return new Promise((resolve, reject) => {
            const transaction = db.transaction(storeName, "readwrite");
            const request = transaction.objectStore(storeName).delete(id);

            request.onsuccess = () => { notifyChange(storeName, "delete", { id }); resolve(true); };
            request.onerror = () => reject(request.error);
        });
    }

    async function getOne(storeName, id) {
        const db = await openDatabase();

        return new Promise((resolve, reject) => {
            const transaction = db.transaction(storeName, "readonly");
            const request = transaction.objectStore(storeName).get(id);

            request.onsuccess = () => resolve(request.result || null);
            request.onerror = () => reject(request.error);
        });
    }

    async function clearAllUserData() {
        const db = await openDatabase();
        return new Promise((resolve, reject) => {
            const names = Object.values(STORES);
            const transaction = db.transaction(names, "readwrite");
            names.forEach(name => transaction.objectStore(name).clear());
            transaction.oncomplete = () => resolve(true);
            transaction.onerror = () => reject(transaction.error || new Error("No se pudieron limpiar los datos locales."));
            transaction.onabort = () => reject(transaction.error || new Error("Se canceló la limpieza de datos locales."));
        });
    }

    // API compatible con el app.js anterior.
    return {
        clearAllUserData,

        openDatabase,

        addTask: data => add(STORES.tasks, {
            title: String(data.title || "").trim(),
            subject: String(data.subject || "").trim(),
            priority: data.priority || "medium",
            completed: Boolean(data.completed),
            dueDate: data.dueDate || "",
            createdAt: new Date().toISOString()
        }),

        getAllTasks: () => getAll(STORES.tasks),
        updateTask: data => update(STORES.tasks, data),
        deleteTask: id => remove(STORES.tasks, id),
        clearTasks: async () => {
            const existing = await getAll("tasks");
            existing.forEach(item => notifyChange("tasks", "delete", { id: item.id }));
            const db = await openDatabase();
            return new Promise((resolve, reject) => {
                const request = db.transaction("tasks", "readwrite")
                    .objectStore("tasks").clear();
                request.onsuccess = () => { notifyChange("tasks", "clear", null); resolve(true); };
                request.onerror = () => reject(request.error);
            });
        },

        addSubject: data => add(STORES.subjects, {
            name: String(data.name || "").trim(),
            teacher: String(data.teacher || "").trim(),
            schedule: String(data.schedule || "").trim(),
            color: data.color || "#8b5cf6",
            createdAt: new Date().toISOString()
        }),
        getAllSubjects: () => getAll(STORES.subjects),
        updateSubject: data => update(STORES.subjects, data),
        deleteSubject: id => remove(STORES.subjects, id),

        addEvent: data => add(STORES.events, {
            title: String(data.title || "").trim(),
            date: data.date || "",
            time: data.time || "",
            subjectId: data.subjectId || "",
            description: String(data.description || "").trim(),
            createdAt: new Date().toISOString()
        }),
        getAllEvents: () => getAll(STORES.events),
        updateEvent: data => update(STORES.events, data),
        deleteEvent: id => remove(STORES.events, id),

        addNote: data => add(STORES.notes, {
            title: String(data.title || "").trim(),
            content: String(data.content || ""),
            subjectId: data.subjectId || "",
            updatedAt: new Date().toISOString()
        }),
        getAllNotes: () => getAll(STORES.notes),
        updateNote: data => update(STORES.notes, {
            ...data,
            updatedAt: new Date().toISOString()
        }),
        deleteNote: id => remove(STORES.notes, id),

        getProfile: () => getOne(STORES.profile, "main"),
        deleteProfile: () => remove(STORES.profile, "main"),
        saveProfile: data => update(STORES.profile, {
            ...data,
            id: "main",
            updatedAt: new Date().toISOString()
        })
    };
})();

// Exponer la base de datos para que auth-sync.js pueda comprobarla e iniciar la sincronización.
window.StudyFlowDB = StudyFlowDB;


"use strict";

/* ==========================================
   STUDYFLOW - ENHANCEMENTS
   Perfil editable + estadísticas reales
   + notificaciones de actividades
========================================== */

document.addEventListener("DOMContentLoaded", async () => {

    const $ = id => document.getElementById(id);

    let tasks = [];
    let subjects = [];
    let events = [];
    let notes = [];
    let profile = null;

    // ======================================
    // 1. ESTILOS DARK
    // ======================================

    const style = document.createElement("style");

    style.textContent = `
        .sf-enhanced-grid {
            display:grid;
            grid-template-columns:repeat(auto-fit,minmax(190px,1fr));
            gap:18px;
            margin-top:24px;
        }

        .sf-enhanced-card {
            background:#191a29;
            border:1px solid #292a3d;
            border-radius:16px;
            padding:22px;
        }

        .sf-enhanced-card span {
            color:#a5a6bb;
            font-size:13px;
        }

        .sf-enhanced-card strong {
            display:block;
            font-size:30px;
            margin:12px 0;
            color:#fff;
        }

        .sf-profile-form {
            display:grid;
            grid-template-columns:repeat(2,minmax(0,1fr));
            gap:17px;
            margin-top:20px;
        }

        .sf-profile-form label {
            display:flex;
            flex-direction:column;
            gap:8px;
            color:#c4c4d5;
            font-size:13px;
        }

        .sf-profile-form input,
        .sf-profile-form textarea {
            width:100%;
            padding:12px;
            border-radius:9px;
            border:1px solid #34354b;
            background:#11121e;
            color:white;
            font:inherit;
            box-sizing:border-box;
        }

        .sf-profile-form textarea {
            min-height:90px;
            resize:vertical;
        }

        .sf-profile-form .full {
            grid-column:1/-1;
        }

        .sf-profile-actions {
            display:flex;
            gap:10px;
            flex-wrap:wrap;
            margin-top:20px;
        }

        .sf-profile-data {
            display:grid;
            gap:15px;
            margin-top:20px;
        }

        .sf-profile-row {
            padding:14px;
            border-radius:10px;
            background:#11121e;
            border:1px solid #292a3d;
        }

        .sf-profile-row small {
            display:block;
            color:#999bb2;
            margin-bottom:5px;
        }

        .sf-profile-row strong {
            color:white;
            overflow-wrap:anywhere;
        }

        .sf-notification-popup {
            position:fixed;
            top:75px;
            right:22px;
            width:min(360px,calc(100vw - 30px));
            max-height:75vh;
            overflow-y:auto;
            z-index:9999;
            background:#191a29;
            border:1px solid #34354b;
            border-radius:16px;
            padding:20px;
            box-shadow:0 15px 50px #0009;
            display:none;
        }

        .sf-notification-popup.show {
            display:block;
            animation:sfAppear .2s ease;
        }

        @keyframes sfAppear {
            from { opacity:0; transform:translateY(-8px); }
            to { opacity:1; transform:translateY(0); }
        }

        .sf-notification-item {
            padding:13px;
            border-radius:10px;
            background:#11121e;
            margin-top:12px;
            border-left:3px solid #9875f5;
        }

        .sf-notification-item strong {
            display:block;
            color:white;
            margin-bottom:5px;
        }

        .sf-notification-item small {
            color:#a5a6bb;
        }

        .sf-notification-empty {
            color:#a5a6bb;
            padding:18px 5px;
            text-align:center;
        }

        .sf-notification-heading {
            display:flex;
            justify-content:space-between;
            align-items:center;
            gap:10px;
        }

        .sf-notification-heading button {
            background:transparent;
            border:0;
            color:white;
            font-size:23px;
            cursor:pointer;
        }

        .sf-profile-hero {
            display:flex;
            align-items:center;
            gap:18px;
            flex-wrap:wrap;
            padding:20px;
            margin:-25px -25px 22px;
            border-radius:16px 16px 0 0;
            background:linear-gradient(120deg,#24213d,#191a29);
            border-bottom:1px solid #34354b;
        }
        .sf-profile-photo {
            width:88px;
            height:88px;
            flex:0 0 88px;
            border-radius:50%;
            object-fit:cover;
            border:3px solid #9875f5;
            background:#28243f;
        }
        .sf-profile-photo-placeholder {
            display:grid;
            place-items:center;
            color:white;
            font-size:30px;
            font-weight:800;
        }
        .sf-photo-help { color:#a5a6bb; font-size:12px; }
        .sf-profile-hero h2 { margin:0 0 5px; }
        .sf-notification-button-wrap { position:relative; }
        .sf-notification-badge {
            position:absolute;
            top:-5px;
            right:-5px;
            min-width:18px;
            height:18px;
            padding:0 4px;
            display:none;
            align-items:center;
            justify-content:center;
            border-radius:20px;
            background:#ef5c79;
            color:white;
            font-size:10px;
            font-weight:800;
            border:2px solid #10111b;
        }
        .sf-notification-badge.visible { display:flex; }

        .sf-save-message {
            color:#42c99a;
            font-size:13px;
            margin-top:12px;
        }

        @media(max-width:600px) {
            .sf-profile-form {
                grid-template-columns:1fr;
            }
            .sf-profile-form .full {
                grid-column:auto;
            }
            .sf-notification-popup {
                top:65px;
                right:12px;
            }
        }
    `;

    document.head.appendChild(style);

    // ======================================
    // 2. UTILIDADES
    // ======================================

    function createElement(tag, className, text) {
        const element = document.createElement(tag);

        if (className) element.className = className;
        if (text !== undefined) element.textContent = text;

        return element;
    }

    function formatDate(dateString) {
        if (!dateString) return "Sin fecha";

        const date = new Date(dateString + "T00:00:00");

        if (Number.isNaN(date.getTime())) return "Sin fecha";

        return date.toLocaleDateString("es-MX", {
            day: "numeric",
            month: "short"
        });
    }

    function getToday() {
        const date = new Date();
        date.setHours(0, 0, 0, 0);
        return date;
    }

    function getWeekEnd() {
        const date = getToday();
        const day = date.getDay();
        const daysUntilSunday = day === 0 ? 0 : 7 - day;

        date.setDate(date.getDate() + daysUntilSunday);
        return date;
    }

    function isWithinWeek(dateString) {
        if (!dateString) return false;

        const date = new Date(dateString + "T00:00:00");

        return date >= getToday() && date <= getWeekEnd();
    }

    function makeButton(text, callback) {
        const button = createElement(
            "button",
            "primary-button",
            text
        );

        button.type = "button";
        button.addEventListener("click", callback);

        return button;
    }

    // ======================================
    // 3. CARGAR INFORMACIÓN
    // ======================================

    async function loadData() {
        await StudyFlowDB.openDatabase();

        [
            tasks,
            subjects,
            events,
            notes,
            profile
        ] = await Promise.all([
            StudyFlowDB.getAllTasks(),
            StudyFlowDB.getAllSubjects(),
            StudyFlowDB.getAllEvents(),
            StudyFlowDB.getAllNotes(),
            StudyFlowDB.getProfile()
        ]);

        tasks = tasks || [];
        subjects = subjects || [];
        events = events || [];
        notes = notes || [];
    }

    // ======================================
    // 4. PERFIL
    // ======================================

    function renderProfile() {
        const section = $("page-perfil");
        if (!section) return;

        section.replaceChildren();

        const heading = createElement("div", "section-title");
        heading.appendChild(
            createElement("span", "welcome-tag", "PERSONALIZACIÓN")
        );
        heading.appendChild(
            createElement("h1", "", "Mi perfil")
        );
        heading.appendChild(
            createElement("p", "", "Administra y personaliza tu información.")
        );

        const panel = createElement("div", "panel");
        panel.style.padding = "25px";
        panel.style.marginTop = "20px";

        const hero = createElement("div", "sf-profile-hero");
        let avatar;
        if (profile?.photo) {
            avatar = document.createElement("img");
            avatar.src = profile.photo;
            avatar.alt = "Foto de perfil";
            avatar.className = "sf-profile-photo";
        } else {
            avatar = createElement(
                "div",
                "sf-profile-photo sf-profile-photo-placeholder",
                (profile?.name || "E").trim().charAt(0).toUpperCase()
            );
        }
        hero.appendChild(avatar);
        const heroText = createElement("div");
        heroText.appendChild(createElement("h2", "", profile?.name || "Mi información"));
        heroText.appendChild(createElement("p", "sf-photo-help",
            profile?.career || "Tu espacio personal en STUDYFLOW"));
        hero.appendChild(heroText);
        panel.appendChild(hero);

        if (profile && profile.name) {
            const data = createElement("div", "sf-profile-data");

            const fields = [
                ["Nombre completo", profile.name],
                ["Correo electrónico", profile.email],
                ["Institución", profile.institution],
                ["Carrera", profile.career],
                ["Semestre", profile.semester],
                ["Acerca de mí", profile.bio]
            ];

            fields.forEach(([label, value]) => {
                const row = createElement("div", "sf-profile-row");
                row.appendChild(createElement("small", "", label));
                row.appendChild(
                    createElement("strong", "", value || "No especificado")
                );
                data.appendChild(row);
            });

            panel.appendChild(data);
        }

        const editButton = makeButton(
            profile ? "Editar mi perfil" : "Completar mi perfil",
            () => renderProfileForm(panel)
        );

        const actions = createElement("div", "sf-profile-actions");
        actions.appendChild(editButton);
        panel.appendChild(actions);

        section.appendChild(heading);
        section.appendChild(panel);
    }

    function renderProfileForm(panel) {
        panel.replaceChildren();

        panel.appendChild(
            createElement("h2", "", "Información personal")
        );

        const form = createElement("form", "sf-profile-form");

        const fields = [
            ["name", "Nombre completo", "text"],
            ["email", "Correo electrónico", "email"],
            ["institution", "Institución educativa", "text"],
            ["career", "Carrera", "text"],
            ["semester", "Semestre", "text"]
        ];

        fields.forEach(([id, label, type]) => {
            const wrapper = createElement("label");
            wrapper.appendChild(createElement("span", "", label));

            const input = document.createElement("input");
            input.id = "sfProfile_" + id;
            input.name = id;
            input.type = type;
            input.required = id === "name";
            input.value = profile?.[id] || "";

            wrapper.appendChild(input);
            form.appendChild(wrapper);
        });

        const photoWrapper = createElement("label", "full");
        photoWrapper.appendChild(createElement("span", "", "Foto de perfil"));
        const photoInput = document.createElement("input");
        photoInput.type = "file";
        photoInput.accept = "image/png,image/jpeg,image/webp";
        photoInput.id = "sfProfile_photo";
        photoInput.setAttribute("aria-describedby", "sfPhotoHelp");
        photoWrapper.appendChild(photoInput);
        photoWrapper.appendChild(createElement("small", "sf-photo-help",
            "Elige una imagen JPG, PNG o WebP. Se guardará en este dispositivo."));
        form.appendChild(photoWrapper);

        let selectedPhoto = profile?.photo || "";
        photoInput.addEventListener("change", () => {
            const file = photoInput.files && photoInput.files[0];
            if (!file) return;
            if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
                message.textContent = "Selecciona una imagen JPG, PNG o WebP.";
                photoInput.value = "";
                return;
            }
            if (file.size > 2 * 1024 * 1024) {
                message.textContent = "La imagen debe pesar menos de 2 MB.";
                photoInput.value = "";
                return;
            }
            const reader = new FileReader();
            reader.onload = () => { selectedPhoto = String(reader.result || ""); };
            reader.onerror = () => { message.textContent = "No se pudo leer la imagen."; };
            reader.readAsDataURL(file);
        });

        const bioWrapper = createElement("label", "full");
        bioWrapper.appendChild(
            createElement("span", "", "Acerca de mí")
        );

        const bio = document.createElement("textarea");
        bio.name = "bio";
        bio.id = "sfProfile_bio";
        bio.value = profile?.bio || "";
        bio.placeholder = "Escribe algo sobre ti...";

        bioWrapper.appendChild(bio);
        form.appendChild(bioWrapper);

        const actions = createElement("div", "sf-profile-actions full");

        const save = createElement(
            "button",
            "primary-button",
            "Guardar información"
        );
        save.type = "submit";

        const cancel = createElement(
            "button",
            "text-link",
            "Cancelar"
        );
        cancel.type = "button";
        cancel.addEventListener("click", renderProfile);

        actions.appendChild(save);
        actions.appendChild(cancel);
        form.appendChild(actions);

        const message = createElement("p", "sf-save-message");
        message.setAttribute("aria-live", "polite");
        form.appendChild(message);

        form.addEventListener("submit", async event => {
            event.preventDefault();

            const data = Object.fromEntries(
                new FormData(form).entries()
            );

            data.name = data.name.trim();
            data.photo = selectedPhoto;

            if (!data.name) {
                message.textContent = "Escribe tu nombre.";
                return;
            }

            try {
                await StudyFlowDB.saveProfile(data);
                profile = await StudyFlowDB.getProfile();

                renderProfile();

            } catch (error) {
                console.error("Error guardando perfil:", error);
                message.textContent =
                    "No se pudo guardar. Inténtalo de nuevo.";
            }
        });

        panel.appendChild(form);
    }

    // ======================================
    // 5. ESTADÍSTICAS REALES
    // ======================================

    function renderStatistics() {
        const section = $("page-estadisticas");
        if (!section) return;

        section.replaceChildren();

        const completed = tasks.filter(task => task.completed).length;
        const pending = tasks.length - completed;

        const percentage = tasks.length
            ? Math.round(completed / tasks.length * 100)
            : 0;

        const heading = createElement("div", "section-title");

        heading.appendChild(
            createElement("span", "welcome-tag", "RENDIMIENTO")
        );

        heading.appendChild(
            createElement("h1", "", "Mis estadísticas")
        );

        heading.appendChild(
            createElement("p", "", "Tu progreso académico actualizado.")
        );

        const grid = createElement("div", "sf-enhanced-grid");

        const cards = [
            ["Total de tareas", tasks.length, "▤"],
            ["Tareas completadas", completed, "✓"],
            ["Tareas pendientes", pending, "◷"],
            ["Materias registradas", subjects.length, "▧"],
            ["Notas guardadas", notes.length, "✎"],
            ["Actividades", events.length, "▦"],
            ["Productividad", percentage + "%", "↗"]
        ];

        cards.forEach(([label, value, icon]) => {
            const card = createElement("article", "sf-enhanced-card");

            card.appendChild(createElement("span", "", icon + " " + label));
            card.appendChild(createElement("strong", "", String(value)));

            grid.appendChild(card);
        });

        const progressPanel = createElement("div", "panel");
        progressPanel.style.padding = "22px";
        progressPanel.style.marginTop = "20px";

        progressPanel.appendChild(
            createElement("h2", "", "Progreso de tus tareas")
        );

        const progress = document.createElement("progress");
        progress.max = 100;
        progress.value = percentage;
        progress.style.width = "100%";
        progress.style.height = "14px";
        progress.style.accentColor = "#9875f5";

        progressPanel.appendChild(progress);
        progressPanel.appendChild(
            createElement("p", "", percentage + "% de tareas completadas")
        );

        section.appendChild(heading);
        section.appendChild(grid);
        section.appendChild(progressPanel);
    }

    // ======================================
    // 6. NOTIFICACIONES
    // ======================================

    const popup = createElement("div", "sf-notification-popup");
    popup.id = "sfNotificationPopup";
    popup.setAttribute("role", "dialog");
    popup.setAttribute("aria-label", "Actividades próximas");

    const popupHeading = createElement(
        "div",
        "sf-notification-heading"
    );

    popupHeading.appendChild(
        createElement("h3", "", "Tus actividades")
    );

    const close = createElement("button", "", "×");
    close.type = "button";
    close.setAttribute("aria-label", "Cerrar notificaciones");
    close.addEventListener("click", () => {
        popup.classList.remove("show");
    });

    popupHeading.appendChild(close);
    popup.appendChild(popupHeading);

    const popupContent = createElement("div");
    popup.appendChild(popupContent);

    document.body.appendChild(popup);

    function renderNotifications() {
        popupContent.replaceChildren();

        const today = getToday();
        const todayString = [
            today.getFullYear(),
            String(today.getMonth() + 1).padStart(2, "0"),
            String(today.getDate()).padStart(2, "0")
        ].join("-");

        const activities = [];

        tasks.forEach(task => {
            if (!task.completed && task.dueDate) {
                if (task.dueDate < todayString) {
                    activities.push({
                        title: task.title,
                        date: task.dueDate,
                        type: "Tarea vencida",
                        time: ""
                    });
                } else if (isWithinWeek(task.dueDate)) {
                    activities.push({
                        title: task.title,
                        date: task.dueDate,
                        type: task.dueDate === todayString
                            ? "Tarea para hoy"
                            : "Tarea próxima",
                        time: ""
                    });
                }
            }
        });

        events.forEach(event => {
            if (isWithinWeek(event.date)) {
                activities.push({
                    title: event.title,
                    date: event.date,
                    type: event.date === todayString
                        ? "Actividad para hoy"
                        : "Actividad de esta semana",
                    time: event.time || ""
                });
            }
        });

        activities.sort((a, b) =>
            a.date.localeCompare(b.date)
        );

        if (notificationBadge) {
            notificationBadge.textContent = activities.length > 9 ? "9+" : String(activities.length);
            notificationBadge.classList.toggle("visible", activities.length > 0);
            notificationButton.setAttribute("aria-label",
                activities.length
                    ? `Ver ${activities.length} notificaciones`
                    : "Ver notificaciones de actividades");
        }

        if (activities.length === 0) {
            popupContent.appendChild(
                createElement(
                    "div",
                    "sf-notification-empty",
                    "¡Todo tranquilo! No tienes actividades programadas para hoy o esta semana."
                )
            );
            return;
        }

        activities.forEach(activity => {
            const item = createElement(
                "div",
                "sf-notification-item"
            );

            if (activity.type === "Tarea vencida") {
                item.style.borderLeftColor = "#ff647c";
            }

            item.appendChild(
                createElement("strong", "", activity.title)
            );

            item.appendChild(
                createElement(
                    "small",
                    "",
                    activity.type + " · " +
                    formatDate(activity.date) +
                    (activity.time ? " · " + activity.time : "")
                )
            );

            popupContent.appendChild(item);
        });
    }

    const notificationButton = document.querySelector(
        ".notification-button"
    );

    let notificationBadge = null;
    if (notificationButton) {
        notificationButton.style.position = "relative";
        notificationBadge = createElement("span", "sf-notification-badge");
        notificationBadge.setAttribute("aria-hidden", "true");
        notificationButton.appendChild(notificationBadge);
        notificationButton.setAttribute(
            "aria-label",
            "Ver notificaciones de actividades"
        );

        notificationButton.addEventListener("click", () => {
            renderNotifications();
            popup.classList.toggle("show");
        });
    }

    document.addEventListener("click", event => {
        if (
            popup.classList.contains("show") &&
            !popup.contains(event.target) &&
            !notificationButton?.contains(event.target)
        ) {
            popup.classList.remove("show");
        }
    });

    // ======================================
    // 7. ACTUALIZACIÓN
    // ======================================

    async function refresh() {
        await loadData();
        renderProfile();
        renderStatistics();
        renderNotifications();

        const initial = (profile?.name || "E").trim().charAt(0).toUpperCase() || "E";
        document.querySelectorAll(".top-avatar, .avatar").forEach(element => {
            if (profile?.photo) {
                element.textContent = "";
                element.style.backgroundImage = `url("${profile.photo}")`;
                element.style.backgroundSize = "cover";
                element.style.backgroundPosition = "center";
                element.setAttribute("aria-label", "Foto de perfil");
            } else {
                element.style.backgroundImage = "";
                element.textContent = initial;
            }
        });
    }

   // Actualizar información al entrar a cada sección.
document.querySelectorAll('[data-page]').forEach(button => {
    button.addEventListener("click", () => {
        if (
            button.dataset.page === "estadisticas" ||
            button.dataset.page === "perfil"
        ) {
            refresh();
        }
    });
});

// Actualizar cuando se regrese a la aplicación.
window.addEventListener("pageshow", () => {
    refresh();
});

// Sincronización instantánea cuando app.js guarda/completa/elimina datos.
let refreshQueued = false;
window.addEventListener("studyflow:data-updated", () => {
    if (refreshQueued) return;
    refreshQueued = true;
    queueMicrotask(async () => {
        refreshQueued = false;
        try { await refresh(); }
        catch (error) { console.error("No se pudo actualizar el panel:", error); }
    });
});

    try {
        await refresh();

        console.log(
            "STUDYFLOW: perfil, estadísticas y notificaciones listos."
        );

    } catch (error) {
        console.error(
            "Error iniciando las mejoras de STUDYFLOW:",
            error
        );
    }

});

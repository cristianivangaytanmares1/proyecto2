
"use strict";

/* ==========================================
   STUDYFLOW APP V3
   Tareas + Materias + Calendario
   Notas + Perfil
========================================== */

document.addEventListener("DOMContentLoaded", async () => {
    const $ = id => document.getElementById(id);

    const state = {
        tasks: [],
        subjects: [],
        events: [],
        notes: [],
        profile: {},
        page: "inicio",
        month: new Date().getMonth(),
        year: new Date().getFullYear()
    };

    const names = {
        inicio: "Inicio",
        tareas: "Mis tareas",
        calendario: "Calendario",
        materias: "Mis materias",
        notas: "Mis notas",
        estadisticas: "Estadísticas",
        perfil: "Mi perfil"
    };

    const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);

    const notify = message => window.alert(message);

    function subjectName(id) {
        const subject = state.subjects.find(s => String(s.id) === String(id));
        return subject ? subject.name : "Sin materia";
    }

    function openModal(title, content) {
        let modal = $("dynamicModal");

        if (!modal) {
            modal = document.createElement("div");
            modal.id = "dynamicModal";
            modal.className = "modal-overlay";
            modal.setAttribute("aria-hidden", "true");
            document.body.appendChild(modal);
        }

        modal.innerHTML = `
            <div class="modal" role="dialog" aria-modal="true">
                <div class="modal-heading">
                    <div><span class="welcome-tag">STUDYFLOW</span><h2>${escapeHTML(title)}</h2></div>
                    <button type="button" class="close-modal" data-close-modal aria-label="Cerrar">×</button>
                </div>
                ${content}
            </div>
        `;

        modal.classList.add("show");
        modal.setAttribute("aria-hidden", "false");

        const first = modal.querySelector("input:not([type=hidden]), textarea, select");
        if (first) first.focus();
    }

    function closeModal() {
        ["dynamicModal", "taskModal"].forEach(id => {
            const modal = $(id);
            if (modal) {
                modal.classList.remove("show");
                modal.setAttribute("aria-hidden", "true");
            }
        });
    }

    document.addEventListener("click", event => {
        if (event.target.closest("[data-close-modal]")) closeModal();

        if (event.target.classList.contains("modal-overlay")) closeModal();

        const action = event.target.closest("[data-action]");
        if (action) handleAction(action.dataset.action, action);
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeModal();
    });

    // NAVEGACIÓN

    function navigate(page) {
        const section = $("page-" + page);
        if (!section) return;

        state.page = page;

        document.querySelectorAll(".page-section").forEach(element => {
            element.classList.toggle("active", element === section);
        });

        document.querySelectorAll("[data-page]").forEach(element => {
            const active = element.dataset.page === page;
            element.classList.toggle("active", active);

            if (active) element.setAttribute("aria-current", "page");
            else element.removeAttribute("aria-current");
        });

        if ($("breadcrumbTitle")) {
            $("breadcrumbTitle").textContent = names[page] || "Inicio";
        }

        $("sidebar")?.classList.remove("open");
        $("menuToggle")?.setAttribute("aria-expanded", "false");

        if (page === "calendario") renderCalendar();
        if (page === "materias") renderSubjects();
        if (page === "notas") renderNotes();
        if (page === "perfil") renderProfile();
        if (page === "tareas") renderAllTasks();
    }

    document.querySelectorAll("[data-page]").forEach(element => {
        element.addEventListener("click", event => {
            event.preventDefault();
            navigate(element.dataset.page);
        });
    });

    $("menuToggle")?.addEventListener("click", () => {
        const sidebar = $("sidebar");
        const opened = sidebar.classList.toggle("open");
        $("menuToggle").setAttribute("aria-expanded", String(opened));
    });

    // MODAL DE TAREAS

    function taskFormHTML(task = {}) {
        return `
            <form id="taskEditor">
                <label for="editorTaskName">Nombre de la tarea</label>
                <input id="editorTaskName" maxlength="100" required
                    value="${escapeHTML(task.title || "")}"
                    placeholder="Ej. Terminar proyecto">

                <label for="editorTaskSubject">Materia</label>
                <input id="editorTaskSubject" maxlength="60"
                    value="${escapeHTML(task.subject || "")}"
                    placeholder="Ej. Matemáticas">

                <label for="editorTaskDate">Fecha de entrega</label>
                <input id="editorTaskDate" type="date"
                    value="${escapeHTML(task.dueDate || "")}">

                <label for="editorTaskPriority">Prioridad</label>
                <select id="editorTaskPriority">
                    <option value="high" ${task.priority === "high" ? "selected" : ""}>Alta</option>
                    <option value="medium" ${!task.priority || task.priority === "medium" ? "selected" : ""}>Media</option>
                    <option value="low" ${task.priority === "low" ? "selected" : ""}>Baja</option>
                </select>

                <button class="primary-button submit-button" type="submit">Guardar tarea</button>
            </form>
        `;
    }

    function showTaskForm(task = null) {
        openModal(task ? "Editar tarea" : "Nueva tarea", taskFormHTML(task || {}));

        $("taskEditor").addEventListener("submit", async event => {
            event.preventDefault();

            const data = {
                title: $("editorTaskName").value.trim(),
                subject: $("editorTaskSubject").value.trim(),
                dueDate: $("editorTaskDate").value,
                priority: $("editorTaskPriority").value,
                completed: task ? task.completed : false
            };

            if (!data.title) return;

            try {
                if (task) {
                    await StudyFlowDB.updateTask({ ...task, ...data });
                } else {
                    await StudyFlowDB.addTask(data);
                }

                await loadData();
                closeModal();
            } catch (error) {
                console.error(error);
                notify("No se pudo guardar la tarea.");
            }
        });
    }

    // TAREAS

    function taskCard(task, full = false) {
        return `
            <article class="task-item task-record" data-id="${task.id}">
                <label class="task-record-main">
                    <input type="checkbox" class="task-check"
                        data-task-check="${task.id}" ${task.completed ? "checked" : ""}>
                    <span class="custom-check"></span>
                    <span class="task-details">
                        <strong>${escapeHTML(task.title)}</strong>
                        <small>${escapeHTML(task.subject || "Sin materia")}
                        ${task.dueDate ? " · " + escapeHTML(task.dueDate) : ""}</small>
                    </span>
                </label>
                <span class="priority ${escapeHTML(task.priority || "medium")}">
                    ${task.priority === "high" ? "Alta" : task.priority === "low" ? "Baja" : "Media"}
                </span>
                ${full ? `
                    <button type="button" class="small-action" data-action="edit-task" data-id="${task.id}">Editar</button>
                    <button type="button" class="small-action danger-action" data-action="delete-task" data-id="${task.id}">Eliminar</button>
                ` : ""}
            </article>
        `;
    }

    function renderTasks() {
        const pending = state.tasks.filter(t => !t.completed).length;
        const completed = state.tasks.length - pending;
        const percentage = state.tasks.length
            ? Math.round(completed / state.tasks.length * 100)
            : 0;

        if ($("dashboardTasks")) {
            $("dashboardTasks").innerHTML = state.tasks.length
                ? state.tasks.slice(0, 5).map(t => taskCard(t)).join("")
                : '<p class="empty-message">Todavía no tienes tareas. ¡Agrega la primera!</p>';
        }

        const values = {
            statPending: pending,
            statCompleted: completed,
            pendingCount: pending,
            progressPending: pending,
            productivityValue: percentage + "%"
        };

        Object.entries(values).forEach(([id, value]) => {
            if ($(id)) $(id).textContent = value;
        });

        document.querySelectorAll(".progress-legend div strong").forEach((el, i) => {
            el.textContent = i === 0 ? completed : pending;
        });

        const circle = document.querySelector(".circle-value");
        if (circle) {
            const circumference = 2 * Math.PI * 65;
            circle.style.strokeDasharray = circumference;
            circle.style.strokeDashoffset = circumference * (1 - percentage / 100);
        }

        const circleText = document.querySelector(".circle-text strong");
        if (circleText) circleText.textContent = percentage + "%";
    }

    function renderAllTasks() {
        const list = $("allTasksList");
        if (!list) return;

        const query = ($("taskSearch")?.value || "").toLowerCase();
        const filter = document.querySelector("[data-filter].active")?.dataset.filter || "all";

        let filtered = state.tasks.filter(task => {
            const matches = (task.title + " " + (task.subject || "")).toLowerCase().includes(query);
            const status = filter === "all" ||
                (filter === "pending" && !task.completed) ||
                (filter === "completed" && task.completed);
            return matches && status;
        });

        const sort = $("taskSort")?.value || "recent";

        if (sort === "date") {
            filtered.sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999"));
        } else if (sort === "priority") {
            const rank = { high: 0, medium: 1, low: 2 };
            filtered.sort((a, b) => rank[a.priority] - rank[b.priority]);
        } else {
            filtered.sort((a, b) => Number(b.id) - Number(a.id));
        }

        list.innerHTML = filtered.length
            ? filtered.map(t => taskCard(t, true)).join("")
            : '<p class="empty-message">No hay tareas que mostrar.</p>';

        if ($("taskResultsCount")) {
            $("taskResultsCount").textContent = `${filtered.length} tarea(s)`;
        }
    }

    // MATERIAS

    function subjectFormHTML(subject = {}) {
        return `
            <form id="subjectEditor">
                <label for="subjectName">Nombre de la materia</label>
                <input id="subjectName" required maxlength="80"
                    value="${escapeHTML(subject.name || "")}" placeholder="Ej. Matemáticas">

                <label for="subjectTeacher">Profesor</label>
                <input id="subjectTeacher" maxlength="80"
                    value="${escapeHTML(subject.teacher || "")}" placeholder="Nombre del profesor">

                <label for="subjectSchedule">Horario</label>
                <input id="subjectSchedule" maxlength="100"
                    value="${escapeHTML(subject.schedule || "")}" placeholder="Lunes y miércoles, 10:00">

                <label for="subjectColor">Color identificador</label>
                <input id="subjectColor" type="color" value="${escapeHTML(subject.color || "#8b5cf6")}">

                <button class="primary-button submit-button">Guardar materia</button>
            </form>
        `;
    }

    function showSubjectForm(subject = null) {
        openModal(subject ? "Editar materia" : "Nueva materia", subjectFormHTML(subject || {}));

        $("subjectEditor").addEventListener("submit", async event => {
            event.preventDefault();

            const data = {
                name: $("subjectName").value.trim(),
                teacher: $("subjectTeacher").value.trim(),
                schedule: $("subjectSchedule").value.trim(),
                color: $("subjectColor").value
            };

            if (!data.name) return;

            try {
                if (subject) {
                    await StudyFlowDB.updateSubject({ ...subject, ...data });
                } else {
                    await StudyFlowDB.addSubject(data);
                }

                await loadData();
                closeModal();
            } catch (error) {
                console.error(error);
                notify("No se pudo guardar la materia.");
            }
        });
    }

    function renderSubjects() {
        const container = $("subjectsList");
        if (!container) return;

        container.innerHTML = state.subjects.length
            ? state.subjects.map(subject => `
                <article class="feature-card subject-card">
                    <span class="subject-color" style="background:${escapeHTML(subject.color)}"></span>
                    <h3>${escapeHTML(subject.name)}</h3>
                    <p>Profesor: ${escapeHTML(subject.teacher || "Sin asignar")}</p>
                    <p>Horario: ${escapeHTML(subject.schedule || "Sin horario")}</p>
                    <div class="card-actions">
                        <button class="small-action" data-action="edit-subject" data-id="${subject.id}">Editar</button>
                        <button class="small-action danger-action" data-action="delete-subject" data-id="${subject.id}">Eliminar</button>
                    </div>
                </article>
            `).join("")
            : '<p class="empty-message">Aún no tienes materias. Agrega tu primera asignatura.</p>';
    }

    // CALENDARIO

    function renderCalendar() {
        const container = $("calendarContent");
        if (!container) return;

        const firstDay = new Date(state.year, state.month, 1).getDay();
        const days = new Date(state.year, state.month + 1, 0).getDate();
        const monthName = new Date(state.year, state.month, 1)
            .toLocaleDateString("es-MX", { month: "long", year: "numeric" });

        const offset = (firstDay + 6) % 7;
        const today = new Date();
        const todayString = [
            today.getFullYear(),
            String(today.getMonth() + 1).padStart(2, "0"),
            String(today.getDate()).padStart(2, "0")
        ].join("-");

        let cells = "";

        for (let i = 0; i < offset; i++) {
            cells += '<div class="calendar-day blank"></div>';
        }

        for (let day = 1; day <= days; day++) {
            const date = `${state.year}-${String(state.month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const events = state.events.filter(e => e.date === date);
            const tasks = state.tasks.filter(t => t.dueDate === date);

            cells += `
                <button type="button" class="calendar-day ${date === todayString ? "today" : ""}"
                    data-action="select-day" data-date="${date}">
                    <strong>${day}</strong>
                    ${events.length + tasks.length
                        ? `<span class="calendar-marker">${events.length + tasks.length} actividad(es)</span>`
                        : ""}
                </button>
            `;
        }

        const weekdays = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

        container.innerHTML = `
            <div class="calendar-toolbar">
                <button class="secondary-button" data-action="prev-month">←</button>
                <h2>${escapeHTML(monthName)}</h2>
                <button class="secondary-button" data-action="next-month">→</button>
            </div>
            <div class="calendar-grid">
                ${weekdays.map(day => `<div class="calendar-weekday">${day}</div>`).join("")}
                ${cells}
            </div>
            <div id="selectedDayEvents" class="selected-day-events">
                <p class="empty-message">Selecciona un día para consultar sus actividades.</p>
            </div>
        `;
    }

    function renderSelectedDay(date) {
        const container = $("selectedDayEvents");
        if (!container) return;

        const events = state.events.filter(e => e.date === date);
        const tasks = state.tasks.filter(t => t.dueDate === date);

        container.innerHTML = `
            <div class="panel-heading">
                <div><h3>${escapeHTML(date)}</h3><p>Actividades de este día</p></div>
                <button class="primary-button" data-action="add-event" data-date="${date}">＋ Agregar evento</button>
            </div>
            ${events.map(event => `
                <article class="event-record">
                    <div><strong>${escapeHTML(event.title)}</strong>
                    <p>${escapeHTML(event.time || "Sin hora")} · ${escapeHTML(subjectName(event.subjectId))}</p>
                    <small>${escapeHTML(event.description)}</small></div>
                    <button class="small-action danger-action" data-action="delete-event" data-id="${event.id}">Eliminar</button>
                </article>
            `).join("")}
            ${tasks.map(task => `
                <article class="event-record">
                    <div><strong>${escapeHTML(task.title)}</strong><p>Tarea · ${escapeHTML(task.subject || "Sin materia")}</p></div>
                </article>
            `).join("")}
            ${!events.length && !tasks.length ? '<p class="empty-message">No hay actividades para este día.</p>' : ""}
        `;
    }

    function eventFormHTML(date = "") {
        return `
            <form id="eventEditor">
                <label for="eventTitle">Nombre del evento</label>
                <input id="eventTitle" required maxlength="100" placeholder="Ej. Examen parcial">

                <label for="eventDate">Fecha</label>
                <input id="eventDate" type="date" required value="${escapeHTML(date)}">

                <label for="eventTime">Hora</label>
                <input id="eventTime" type="time">

                <label for="eventSubject">Materia</label>
                <select id="eventSubject">
                    <option value="">Sin materia</option>
                    ${state.subjects.map(s => `<option value="${s.id}">${escapeHTML(s.name)}</option>`).join("")}
                </select>

                <label for="eventDescription">Descripción</label>
                <textarea id="eventDescription" rows="3" maxlength="500"></textarea>

                <button class="primary-button submit-button">Guardar evento</button>
            </form>
        `;
    }

    function showEventForm(date = "") {
        openModal("Nuevo evento", eventFormHTML(date));

        $("eventEditor").addEventListener("submit", async event => {
            event.preventDefault();

            const data = {
                title: $("eventTitle").value.trim(),
                date: $("eventDate").value,
                time: $("eventTime").value,
                subjectId: $("eventSubject").value,
                description: $("eventDescription").value.trim()
            };

            if (!data.title || !data.date) return;

            try {
                await StudyFlowDB.addEvent(data);
                await loadData();
                closeModal();
                renderCalendar();
                renderSelectedDay(data.date);
            } catch (error) {
                console.error(error);
                notify("No se pudo guardar el evento.");
            }
        });
    }

    // NOTAS

    function noteFormHTML(note = {}) {
        return `
            <form id="noteEditor">
                <label for="noteTitle">Título de la nota</label>
                <input id="noteTitle" required maxlength="100"
                    value="${escapeHTML(note.title || "")}" placeholder="Ej. Apuntes de clase">

                <label for="noteSubject">Materia</label>
                <select id="noteSubject">
                    <option value="">Sin materia</option>
                    ${state.subjects.map(s => `
                        <option value="${s.id}" ${String(note.subjectId) === String(s.id) ? "selected" : ""}>
                            ${escapeHTML(s.name)}
                        </option>
                    `).join("")}
                </select>

                <label for="noteContent">Contenido</label>
                <textarea id="noteContent" rows="9" required maxlength="20000"
                    placeholder="Escribe tus apuntes aquí...">${escapeHTML(note.content || "")}</textarea>

                <button class="primary-button submit-button">Guardar nota</button>
            </form>
        `;
    }

    function showNoteForm(note = null) {
        openModal(note ? "Editar nota" : "Nueva nota", noteFormHTML(note || {}));

        $("noteEditor").addEventListener("submit", async event => {
            event.preventDefault();

            const data = {
                title: $("noteTitle").value.trim(),
                subjectId: $("noteSubject").value,
                content: $("noteContent").value
            };

            if (!data.title || !data.content.trim()) return;

            try {
                if (note) {
                    await StudyFlowDB.updateNote({ ...note, ...data });
                } else {
                    await StudyFlowDB.addNote(data);
                }

                await loadData();
                closeModal();
            } catch (error) {
                console.error(error);
                notify("No se pudo guardar la nota.");
            }
        });
    }

    function renderNotes() {
        const container = $("notesList");
        if (!container) return;

        container.innerHTML = state.notes.length
            ? state.notes.map(note => `
                <article class="feature-card note-card">
                    <h3>${escapeHTML(note.title)}</h3>
                    <small>${escapeHTML(subjectName(note.subjectId))}</small>
                    <p>${escapeHTML(note.content).slice(0, 180)}${note.content.length > 180 ? "…" : ""}</p>
                    <div class="card-actions">
                        <button class="small-action" data-action="edit-note" data-id="${note.id}">Abrir / editar</button>
                        <button class="small-action danger-action" data-action="delete-note" data-id="${note.id}">Eliminar</button>
                    </div>
                </article>
            `).join("")
            : '<p class="empty-message">Todavía no tienes notas. Crea tu primer apunte.</p>';
    }

    // PERFIL

    function renderProfile() {
        const container = $("profileContent");
        if (!container) return;

        const p = state.profile;

        container.innerHTML = `
            <form id="profileEditor" class="profile-form">
                <div class="profile-avatar-large">${escapeHTML((p.name || "E").charAt(0).toUpperCase())}</div>

                <label for="profileName">Nombre completo</label>
                <input id="profileName" maxlength="100" required value="${escapeHTML(p.name || "")}" placeholder="Tu nombre">

                <label for="profileInstitution">Institución educativa</label>
                <input id="profileInstitution" maxlength="120" value="${escapeHTML(p.institution || "")}" placeholder="Tu escuela">

                <label for="profileCareer">Carrera o programa</label>
                <input id="profileCareer" maxlength="120" value="${escapeHTML(p.career || "")}" placeholder="Tu carrera">

                <label for="profileSemester">Semestre o grado</label>
                <input id="profileSemester" maxlength="60" value="${escapeHTML(p.semester || "")}" placeholder="Ej. 4.º semestre">

                <label for="profileEmail">Correo (opcional)</label>
                <input id="profileEmail" type="email" maxlength="150" value="${escapeHTML(p.email || "")}" placeholder="correo@ejemplo.com">

                <button type="submit" class="primary-button submit-button">Guardar perfil</button>
            </form>
        `;

        $("profileEditor").addEventListener("submit", async event => {
            event.preventDefault();

            const data = {
                name: $("profileName").value.trim(),
                institution: $("profileInstitution").value.trim(),
                career: $("profileCareer").value.trim(),
                semester: $("profileSemester").value.trim(),
                email: $("profileEmail").value.trim()
            };

            try {
                await StudyFlowDB.saveProfile(data);
                state.profile = data;

                document.querySelectorAll(".top-avatar, .avatar").forEach(el => {
                    el.textContent = (data.name || "E").charAt(0).toUpperCase();
                });

                notify("¡Tu perfil se guardó correctamente!");
                renderProfile();
            } catch (error) {
                console.error(error);
                notify("No se pudo guardar tu perfil.");
            }
        });
    }

    // ACCIONES DE BOTONES

    async function handleAction(action, element) {
        const id = element.dataset.id;

        try {
            switch (action) {
                case "add-task":
                    showTaskForm();
                    break;

                case "edit-task":
                    showTaskForm(state.tasks.find(t => String(t.id) === String(id)));
                    break;

                case "delete-task":
                    if (confirm("¿Eliminar esta tarea?")) {
                        await StudyFlowDB.deleteTask(id);
                        await loadData();
                    }
                    break;

                case "edit-subject":
                    showSubjectForm(state.subjects.find(s => String(s.id) === String(id)));
                    break;

                case "delete-subject":
                    if (confirm("¿Eliminar esta materia?")) {
                        await StudyFlowDB.deleteSubject(id);
                        await loadData();
                    }
                    break;

                case "add-subject":
                    showSubjectForm();
                    break;

                case "add-event":
                    showEventForm(element.dataset.date || "");
                    break;

                case "delete-event":
                    if (confirm("¿Eliminar este evento?")) {
                        await StudyFlowDB.deleteEvent(id);
                        await loadData();
                        renderCalendar();
                    }
                    break;

                case "select-day":
                    renderSelectedDay(element.dataset.date);
                    break;

                case "prev-month":
                    state.month--;
                    if (state.month < 0) {
                        state.month = 11;
                        state.year--;
                    }
                    renderCalendar();
                    break;

                case "next-month":
                    state.month++;
                    if (state.month > 11) {
                        state.month = 0;
                        state.year++;
                    }
                    renderCalendar();
                    break;

                case "add-note":
                    showNoteForm();
                    break;

                case "edit-note":
                    showNoteForm(state.notes.find(n => String(n.id) === String(id)));
                    break;

                case "delete-note":
                    if (confirm("¿Eliminar esta nota?")) {
                        await StudyFlowDB.deleteNote(id);
                        await loadData();
                    }
                    break;
            }
        } catch (error) {
            console.error(error);
            notify("Ocurrió un error. Inténtalo de nuevo.");
        }
    }

    document.addEventListener("change", async event => {
        const check = event.target.closest("[data-task-check]");
        if (!check) return;

        const id = check.dataset.taskCheck;
        const task = state.tasks.find(t => String(t.id) === String(id));
        if (!task) return;

        try {
            await StudyFlowDB.updateTask({ ...task, completed: check.checked });
            await loadData();
        } catch (error) {
            console.error(error);
            notify("No se pudo actualizar la tarea.");
        }
    });

    // BOTONES GENERALES

    $("addTaskButton")?.addEventListener("click", () => showTaskForm());
    $("addTaskButton2")?.addEventListener("click", () => showTaskForm());
    $("addTaskButtonPage")?.addEventListener("click", () => showTaskForm());

    $("taskSearch")?.addEventListener("input", renderAllTasks);
    $("taskSort")?.addEventListener("change", renderAllTasks);

    document.querySelectorAll("[data-filter]").forEach(button => {
        button.addEventListener("click", () => {
            document.querySelectorAll("[data-filter]").forEach(b => b.classList.remove("active"));
            button.classList.add("active");
            renderAllTasks();
        });
    });

    // CARGA DE DATOS

    async function loadData() {
        await StudyFlowDB.openDatabase();

        const [tasks, subjects, events, notes, profile] = await Promise.all([
            StudyFlowDB.getAllTasks(),
            StudyFlowDB.getAllSubjects(),
            StudyFlowDB.getAllEvents(),
            StudyFlowDB.getAllNotes(),
            StudyFlowDB.getProfile()
        ]);

        state.tasks = tasks.sort((a, b) => String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || "")));
        state.subjects = subjects.sort((a, b) => a.name.localeCompare(b.name));
        state.events = events.sort((a, b) => a.date.localeCompare(b.date));
        state.notes = notes.sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
        state.profile = profile || {};

        renderTasks();
        renderAllTasks();

        if (state.page === "materias") renderSubjects();
        if (state.page === "calendario") renderCalendar();
        if (state.page === "notas") renderNotes();
        if (state.page === "perfil") renderProfile();

        // Mantiene sincronizados perfil, estadísticas y notificaciones
        // después de cualquier alta, edición o cambio de estado.
        window.dispatchEvent(new CustomEvent("studyflow:data-updated"));
    }

    // Cuando Supabase descarga cambios de otro dispositivo, volver a leer IndexedDB
    // y redibujar las secciones sin recargar la página.
    window.addEventListener("studyflow:remote-data-applied", async () => {
        try {
            await loadData();
        } catch (error) {
            console.error("No se pudo actualizar la interfaz con los datos sincronizados:", error);
        }
    });

    // FECHA Y CONEXIÓN

    function updateDate() {
        const now = new Date();

        if ($("dayName")) {
            $("dayName").textContent = now.toLocaleDateString("es-MX", { weekday: "long" }).toUpperCase();
        }

        if ($("currentDate")) $("currentDate").textContent = now.getDate();

        if ($("monthName")) {
            $("monthName").textContent = now.toLocaleDateString("es-MX", { month: "long" }).toUpperCase();
        }
    }

    function updateConnection() {
        if ($("connectionText")) {
            $("connectionText").textContent = navigator.onLine ? "En línea" : "Sin conexión";
        }

        const dot = document.querySelector(".status-dot");
        if (dot) {
            dot.style.background = navigator.onLine ? "var(--green)" : "var(--danger)";
        }
    }

    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);

    try {
        updateDate();
        updateConnection();
        await loadData();

        if (state.profile.name) {
            document.querySelectorAll(".top-avatar, .avatar").forEach(el => {
                el.textContent = state.profile.name.charAt(0).toUpperCase();
            });
        }

        console.log("STUDYFLOW V3 iniciado correctamente.");
    } catch (error) {
        console.error("Error iniciando STUDYFLOW:", error);
        notify("No se pudo iniciar la base de datos. Revisa la consola.");
    }
});

"use strict";

/* API externa: consejos/frases para el espacio académico de STUDYFLOW.
   Endpoint público de DummyJSON; no requiere clave. */
window.StudyFlowAPI = (() => {
    const ENDPOINT = "https://dummyjson.com/quotes/random";

    async function obtenerConsejo() {
        if (!navigator.onLine) throw new Error("No hay conexión a internet.");
        const response = await fetch(ENDPOINT, { headers: { Accept: "application/json" } });
        if (!response.ok) throw new Error(`La API respondió con estado ${response.status}.`);
        const data = await response.json();
        if (!data || !data.quote) throw new Error("La respuesta de la API no contiene un consejo.");
        return { texto: data.quote, autor: data.author || "Autor desconocido" };
    }

    function iniciarConsejos() {
        const button = document.getElementById("refreshStudyTip");
        const text = document.getElementById("studyTipText");
        const status = document.getElementById("studyTipStatus");
        if (!button || !text || !status) return;

        button.addEventListener("click", async () => {
            button.disabled = true;
            status.textContent = "Consultando API…";
            try {
                const consejo = await obtenerConsejo();
                text.textContent = `“${consejo.texto}” — ${consejo.autor}`;
                status.textContent = "Consejo actualizado desde la API.";
            } catch (error) {
                status.textContent = error.message + " Tus tareas y notas locales siguen disponibles.";
            } finally {
                button.disabled = false;
            }
        });
    }

    document.addEventListener("DOMContentLoaded", iniciarConsejos);
    return { obtenerConsejo };
})();

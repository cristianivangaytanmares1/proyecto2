
"use strict";

(function () {

    let deferredPrompt = null;

    const installButton = document.getElementById("installButton");

    // Detectar iPhone y iPad
    function isAppleMobile() {
        return /iphone|ipad|ipod/i.test(navigator.userAgent) ||
            (navigator.platform === "MacIntel" &&
             navigator.maxTouchPoints > 1);
    }

    // Detectar si ya está instalada
    function isInstalled() {
        const standalone = window.matchMedia &&
            window.matchMedia("(display-mode: standalone)").matches;
        const fullscreen = window.matchMedia &&
            window.matchMedia("(display-mode: fullscreen)").matches;

        // iOS Safari usa navigator.standalone; Chromium usa display-mode.
        return Boolean(standalone || fullscreen || navigator.standalone === true);
    }

    // Mostrar el botón solo cuando la app NO está instalada.
    function updateButton() {
        if (!installButton) return;

        const installed = isInstalled();
        installButton.hidden = installed;
        installButton.setAttribute("aria-hidden", String(installed));
        if (installed) installButton.setAttribute("tabindex", "-1");
        else installButton.removeAttribute("tabindex");
    }

    // Registrar Service Worker
    async function registerServiceWorker() {

        if (!("serviceWorker" in navigator)) {
            console.warn("Service Worker no disponible.");
            return;
        }

        try {
            const registration =
                await navigator.serviceWorker.register("./service-worker.js");

            console.log("STUDYFLOW PWA registrada:", registration.scope);

        } catch (error) {
            console.error("Error registrando PWA:", error);
        }
    }

    // El navegador permite instalar
    window.addEventListener("beforeinstallprompt", event => {

        event.preventDefault();

        deferredPrompt = event;

        updateButton();

        console.log("STUDYFLOW está lista para instalar.");

    });

    // Instalar desde el botón
    if (installButton) {

        installButton.addEventListener("click", async () => {

            if (isAppleMobile()) {

                window.alert(
                    "Para instalar STUDYFLOW en tu iPhone:\n\n" +
                    "1. Abre esta página en Safari.\n" +
                    "2. Presiona el botón Compartir.\n" +
                    "3. Selecciona 'Añadir a pantalla de inicio'.\n" +
                    "4. Confirma con 'Añadir'."
                );

                return;
            }

            if (!deferredPrompt) {
                window.alert(
                    "La instalación todavía no está disponible. " +
                    "Comprueba que estás usando HTTPS y que la PWA cumple los requisitos."
                );

                return;
            }

            try {

                deferredPrompt.prompt();

                const result = await deferredPrompt.userChoice;

                console.log("Resultado de instalación:", result.outcome);

                deferredPrompt = null;

                updateButton();

            } catch (error) {

                console.error("Error de instalación:", error);

            }

        });

    }

    // Detectar instalación completada
    window.addEventListener("appinstalled", () => {

        deferredPrompt = null;

        updateButton();

        console.log("¡STUDYFLOW instalada correctamente!");

    });

    // Inicio
    document.addEventListener("DOMContentLoaded", async () => {

        await registerServiceWorker();

        updateButton();

    });

    // Detectar cambios de modo de visualización
    const displayMode = window.matchMedia("(display-mode: standalone)");

    if (displayMode.addEventListener) {
        displayMode.addEventListener("change", updateButton);
    } else if (displayMode.addListener) {
        displayMode.addListener(updateButton);
    }

    // Revalidar al volver a la app o cambiar de pestaña.
    window.addEventListener("pageshow", updateButton);
    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) updateButton();
    });

})();

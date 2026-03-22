import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App.tsx";
import "./index.css";

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;

      registration.update().catch((error) => {
        console.error("Service worker update failed:", error);
      });

      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
          registration.update().catch((error) => {
            console.error("Service worker refresh check failed:", error);
          });
        }
      });
    },
    onRegisterError(error) {
      console.error("Service worker registration failed:", error);
    },
  });

  window.addEventListener("load", () => {
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      registrations.forEach((registration) => {
        const scriptUrl = registration.active?.scriptURL || registration.waiting?.scriptURL || registration.installing?.scriptURL || "";

        if (!scriptUrl) return;

        const isCurrentAppWorker = scriptUrl.startsWith(window.location.origin) && scriptUrl.endsWith("/sw.js");
        if (!isCurrentAppWorker) {
          registration.unregister().catch((error) => {
            console.error("Failed to unregister legacy service worker:", error);
          });
        }
      });
    }).catch((error) => {
      console.error("Unable to inspect service workers:", error);
    });
  });
}

createRoot(document.getElementById("root")!).render(<App />);

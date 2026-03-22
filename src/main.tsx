import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App.tsx";
import "./index.css";

const SPA_FALLBACK_QUERY_KEY = "__lovable_spa";

if (typeof window !== "undefined") {
  const url = new URL(window.location.href);
  const fallbackPath = url.searchParams.get(SPA_FALLBACK_QUERY_KEY);

  if (fallbackPath?.startsWith("/")) {
    sessionStorage.setItem(SPA_FALLBACK_QUERY_KEY, fallbackPath);
    url.searchParams.delete(SPA_FALLBACK_QUERY_KEY);
    window.history.replaceState({}, "", `${fallbackPath}${url.hash}`);
  } else {
    const persistedFallbackPath = sessionStorage.getItem(SPA_FALLBACK_QUERY_KEY);
    if (persistedFallbackPath?.startsWith("/") && window.location.pathname === "/") {
      sessionStorage.removeItem(SPA_FALLBACK_QUERY_KEY);
      window.history.replaceState({}, "", persistedFallbackPath);
    }
  }
}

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

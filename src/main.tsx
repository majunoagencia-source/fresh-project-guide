import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App.tsx";
import "./index.css";

registerSW({
  immediate: true,
  onRegisteredSW: (_swUrl, registration) => {
    registration?.update().catch((error) => {
      console.error("Service worker update failed:", error);
    });
  },
  onRegisterError: (error) => {
    console.error("Service worker registration failed:", error);
  },
});

createRoot(document.getElementById("root")!).render(<App />);

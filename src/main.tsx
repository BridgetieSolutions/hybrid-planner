import { createRoot } from "react-dom/client";
import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-500.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow-condensed/latin-500.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "./index.css";
import App from "./App";

createRoot(document.getElementById("root")!).render(<App />);

if (import.meta.env.PROD && import.meta.env.MODE !== "single" && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js").catch(() => {});

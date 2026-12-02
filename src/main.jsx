import { createRoot } from "react-dom/client";
import { App } from "./App";
import { RaizOnline } from "./auth/Acesso";
import { THEME_KEY } from "./data/seed";
import { modoDados, SUPABASE_URL, SUPABASE_KEY } from "./config";
import { criarBackendSupabase } from "./services/backend/supabase";
import "./styles/base.css";
import "./styles/extra.css";

try { const t = localStorage.getItem(THEME_KEY); if (t) document.documentElement.setAttribute("data-theme", t); } catch {}

/* Versão Windows (.exe): avisa o servidor local que a janela continua aberta.
   Quando a janela fecha, os avisos param e o servidor desliga sozinho. */
if (location.hostname === "127.0.0.1" && location.port === "47823") {
  const vivo = () => fetch("/__vivo", { cache: "no-store" }).catch(() => {});
  vivo(); setInterval(vivo, 10000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") vivo(); });
  window.addEventListener("pagehide", () => { try { navigator.sendBeacon("/__fechar"); } catch {} });
}
const raiz = createRoot(document.getElementById("root"));
const modo = modoDados();
if (modo === "local") raiz.render(<App />);
else if (import.meta.env.MODE === "simulado") import("./services/backend/simulado").then(({ criarBackendSimulado }) => raiz.render(<RaizOnline criarBackend={criarBackendSimulado} />));
else raiz.render(<RaizOnline criarBackend={() => criarBackendSupabase(SUPABASE_URL, SUPABASE_KEY)} />);

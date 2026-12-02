import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { Icon } from "./lib/icons";
import { dayNum, pad, storage, toISO, todayISO, uid } from "./lib/utils";
import { THEME_KEY } from "./data/seed";
import { carregarDados, salvarDados } from "./services/repositorio";
import { normalizarIds } from "./services/mapeamento";
import { salvarPrefs } from "./auth/Acesso";
import { computeAll } from "./lib/rules";
import { AppCtx, ConfirmDialog } from "./components/ui";
import { BottomNav, Header, Sidebar, navItems } from "./layout/Layout";
import { Dashboard } from "./modules/painel/Painel";
import { EmployeesPage } from "./modules/funcionarios/Funcionarios";
import { PostosPage } from "./modules/postos/Postos";
import { SchedulesPage } from "./modules/escalas/Escalas";
import { HoursPage } from "./modules/horas/Horas";
import { VacationsPage } from "./modules/ferias/Ferias";
import { CnvPage } from "./modules/cnv/Cnv";
import { NftPage } from "./modules/nft/Nft";
import { ReportsPage } from "./modules/relatorios/Relatorios";
import { NotificationsPage } from "./modules/notificacoes/Notificacoes";
import { SettingsPage } from "./modules/configuracoes/Configuracoes";

/* =====================================================================
   APLICAÇÃO
   ===================================================================== */
export const PAGES = ["painel", "funcionarios", "postos", "escalas", "horas", "nft", "ferias", "cnv", "relatorios", "notificacoes", "config"];

/* Campos de configuração que são preferências pessoais (não vão para o banco) */
const semPrefs = (st) => { const { appearance, display, user, empresa, ...rest } = st; return JSON.stringify(rest); };
function permissao(prev, next, papel) {
  if (!papel || papel === "administrador") return null;
  const mudou = Object.keys({ ...prev, ...next }).filter((k) => prev[k] !== next[k]);
  const cfg = mudou.includes("settings") && semPrefs(prev.settings) !== semPrefs(next.settings);
  if (mudou.includes("settings") && prev.settings.empresa !== next.settings.empresa) return "Somente o administrador pode alterar o nome da empresa.";
  if (papel === "consulta") { if (cfg || mudou.some((k) => !["settings", "readNotifs"].includes(k))) return "Seu acesso é somente de consulta."; return null; }
  if (papel === "operador" && cfg) return "Somente administrador ou supervisor podem alterar as configurações.";
  return null;
}

export function App({ inicial, online } = {}) {
  const [db, setDbRaw] = useState(() => inicial || carregarDados());
  const setDb = useCallback((v) => setDbRaw((prev) => {
    const n = typeof v === "function" ? v(prev) : v;
    if (!online) return n;
    // no modo online, mantém o usuário, a empresa e as preferências atuais ao substituir os dados
    return normalizarIds({ ...n, usuarios: prev.usuarios, settings: { ...n.settings, user: prev.settings.user, empresa: prev.settings.empresa, appearance: prev.settings.appearance, display: prev.settings.display } });
  }), [online]);
  const [syncInfo, setSyncInfo] = useState(online ? online.status : null);
  const primeira = useRef(true);
  const prevSet = useRef(db.settings);
  const [tick, setTick] = useState(0);
  const [route, setRoute] = useState(() => { const h = (location.hash || "").slice(1); return { page: PAGES.includes(h) ? h : "painel", params: {} }; });
  const [toastMsg, setToast] = useState(null);
  const [confirmCfg, setConfirmCfg] = useState(null);
  const [sysDark, setSysDark] = useState(() => { try { return matchMedia("(prefers-color-scheme: dark)").matches; } catch { return false; } });

  useEffect(() => { const t = setInterval(() => setTick((x) => x + 1), 60000); return () => clearInterval(t); }, []);
  useEffect(() => {
    if (!online) { const t = setTimeout(() => salvarDados(db), 250); return () => clearTimeout(t); }
    if (primeira.current) { primeira.current = false; return; }
    online.sync.agendar(db);
    salvarPrefs({ appearance: db.settings.appearance, display: db.settings.display });
    const a = prevSet.current, b = db.settings; prevSet.current = b;
    if (a.user !== b.user && (a.user.nome !== b.user.nome || a.user.cargo !== b.user.cargo)) online.backend.update("perfis", "user_id", online.userId, { nome: b.user.nome, cargo: b.user.cargo || null }).catch((e) => toast(e.message, "error"));
    if (a.empresa !== b.empresa && online.papel === "administrador") online.backend.update("empresas", "id", online.empresaId, { nome: b.empresa }).catch((e) => toast(e.message, "error"));
  }, [db]); // eslint-disable-line
  useEffect(() => { if (online) setSyncInfo(online.status); }, [online && online.status]); // eslint-disable-line
  /* Atualiza com as alterações feitas por outros usuários ao voltar para a aba */
  useEffect(() => {
    if (!online) return;
    let ultimo = Date.now();
    const h = async () => {
      if (document.visibilityState !== "visible" || Date.now() - ultimo < 60000 || !online.sync.ocioso()) return;
      ultimo = Date.now();
      try { const novo = await online.recarregar(); primeira.current = true; prevSet.current = novo.settings; setDbRaw(novo); } catch {}
    };
    document.addEventListener("visibilitychange", h); window.addEventListener("focus", h);
    const t = setInterval(h, 180000);
    return () => { document.removeEventListener("visibilitychange", h); window.removeEventListener("focus", h); clearInterval(t); };
  }, [online]);
  useEffect(() => { try { const m = matchMedia("(prefers-color-scheme: dark)"); const h = (e) => setSysDark(e.matches); m.addEventListener("change", h); return () => m.removeEventListener("change", h); } catch {} }, []);
  const theme = db.settings.appearance === "system" ? (sysDark ? "dark" : "light") : db.settings.appearance;
  useEffect(() => { document.documentElement.setAttribute("data-theme", theme); storage.set(THEME_KEY, theme); }, [theme]);
  useEffect(() => { document.title = `${db.settings.systemName} — ${(navItems(db).find((n) => n.id === route.page) || {}).label || ""}`; }, [db.settings.systemName, route.page]);
  useEffect(() => { const h = () => { const p = (location.hash || "").slice(1); if (PAGES.includes(p)) setRoute((r) => (r.page === p ? r : { page: p, params: {} })); }; window.addEventListener("hashchange", h); return () => window.removeEventListener("hashchange", h); }, []);
  useEffect(() => { if (!toastMsg) return; const t = setTimeout(() => setToast(null), 3200); return () => clearTimeout(t); }, [toastMsg]);

  const T = useMemo(() => todayISO(), [tick]); // eslint-disable-line
  const nowAbs = useMemo(() => { const n = new Date(); return dayNum(todayISO()) * 1440 + n.getHours() * 60 + n.getMinutes(); }, [tick]); // eslint-disable-line
  const d = useMemo(() => computeAll(db, T, nowAbs), [db, T, nowAbs]);

  const negado = useRef(null);
  const update = useCallback((fn, act) => setDbRaw((prev) => {
    let next = fn(prev);
    const motivo = online ? permissao(prev, next, online.papel) : null;
    if (motivo) { if (negado.current !== motivo) { negado.current = motivo; setTimeout(() => { setToast({ msg: motivo, type: "error", k: Date.now() }); negado.current = null; }, 0); } return prev; }
    if (act) { const n = new Date(); next = { ...next, activities: [{ id: uid("a"), ts: `${toISO(n)}T${pad(n.getHours())}:${pad(n.getMinutes())}`, tipo: act[0], texto: act[1], autor: online ? online.userId : "" }, ...(next.activities || [])].slice(0, 300) }; }
    return next;
  }), [online]);
  const toast = useCallback((msg, type = "info") => setToast({ msg, type, k: Date.now() }), []);
  useEffect(() => { if (online && online.aviso) toast(online.aviso, "error"); else if (online && online.offline) toast("Sem internet: usando a cópia salva neste aparelho. As alterações serão enviadas quando a conexão voltar.", "info"); }, []); // eslint-disable-line
  const confirm = useCallback((cfg) => new Promise((resolve) => setConfirmCfg({ ...cfg, resolve })), []);
  const nav = useCallback((page, params = {}) => {
    const { page: _p, ...rest } = params || {};
    setRoute({ page, params: { ...rest, _k: Date.now() } });
    try { if (location.hash !== `#${page}`) history.replaceState(null, "", `#${page}`); } catch {}
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);
  const ctx = { db, setDb, update, d, T, nowAbs, toast, confirm, nav, online: online ? { ...online, status: syncInfo || online.status } : null };
  const items = navItems(db);
  const title = (items.find((n) => n.id === route.page) || items[0]).label;
  const P = route.params;
  return (
    <AppCtx.Provider value={ctx}>
      <div className="app">
        <Sidebar page={route.page} onNav={(p) => nav(p)} />
        <div className="main">
          <Header title={title} theme={theme} onTheme={() => update((db) => ({ ...db, settings: { ...db.settings, appearance: theme === "dark" ? "light" : "dark" } }))} />
          <main className={`content ${db.settings.display.density === "compact" ? "density-compact" : ""}`} key={route.page}>
            {online && online.papel === "consulta" && <div className="readonly-banner"><Icon name="eye" size={16} style={{ color: "var(--yellow)" }} />Seu acesso é somente de consulta: você pode ver os dados e gerar relatórios, mas não alterar cadastros.</div>}
            {route.page === "painel" && <Dashboard />}
            {route.page === "funcionarios" && <EmployeesPage params={P} />}
            {route.page === "postos" && <PostosPage params={P} />}
            {route.page === "escalas" && <SchedulesPage params={P} />}
            {route.page === "horas" && <HoursPage params={P} />}
            {route.page === "nft" && <NftPage params={P} />}
            {route.page === "ferias" && <VacationsPage params={P} />}
            {route.page === "cnv" && <CnvPage params={P} />}
            {route.page === "relatorios" && <ReportsPage params={P} />}
            {route.page === "notificacoes" && <NotificationsPage params={P} />}
            {route.page === "config" && <SettingsPage params={P} />}
          </main>
        </div>
        <BottomNav page={route.page} onNav={(p) => nav(p)} />
        {confirmCfg && <ConfirmDialog cfg={confirmCfg} onDone={(r) => { confirmCfg.resolve(r); setConfirmCfg(null); }} />}
        {toastMsg && <div key={toastMsg.k} className={`toast ${toastMsg.type}`} role="status"><Icon name={toastMsg.type === "success" ? "check" : toastMsg.type === "error" ? "error" : "info"} size={18} />{toastMsg.msg}</div>}
      </div>
    </AppCtx.Provider>
  );
}

import { useState, useEffect, useRef, useCallback } from "react";
import { Icon } from "../lib/icons";
import { addDays, fmtShort, storage, toneStyle } from "../lib/utils";
import { NTIPO, URG } from "../lib/rules";
import { Avatar, useApp, useOutside } from "../components/ui";

/* =====================================================================
   LAYOUT (menu lateral, cabeçalho, navegação móvel) + PAINEL PRINCIPAL
   ===================================================================== */
export const navItems = (db) => [
  { id: "painel", label: "Painel principal", icon: "dashboard" },
  { id: "funcionarios", label: "Funcionários", icon: "users" },
  { id: "postos", label: "Postos", icon: "building" },
  { id: "escalas", label: "Escalas", icon: "calendar" },
  { id: "horas", label: "Horas trabalhadas", icon: "clock" },
  { id: "nft", label: `Controle de ${db.settings.nft.nome}`, icon: "doc" },
  { id: "ferias", label: "Férias", icon: "beach" },
  { id: "cnv", label: "CNV", icon: "badge" },
  { id: "relatorios", label: "Relatórios", icon: "report" },
  { id: "notificacoes", label: "Notificações", icon: "bell" },
  { id: "config", label: "Configurações", icon: "settings" },
];
export const ACT_ICON = { funcionario: ["person", "green"], escala: ["calendar", "blue"], horas: ["clock", "yellow"], ferias: ["beach", "green"], cnv: ["badge", "blue"], nft: ["doc", "blue"], config: ["settings", "gray"], sistema: ["restore", "red"] };
export const fmtTs = (ts, T) => { const [d, t] = ts.split("T"); return `${d === T ? "Hoje" : d === addDays(T, -1) ? "Ontem" : fmtShort(d)}, ${t}`; };

function SidebarFoot() {
  const { online } = useApp();
  const papel = { administrador: "Administrador", supervisor: "Supervisor", operador: "Operador", consulta: "Consulta" };
  return <div className="sidebar-foot">Versão 0.7.1 · {online ? `banco online · ${papel[online.papel] || ""}` : `modo local · dados ${storage.ok ? "neste navegador" : "temporários"}`}</div>;
}

export function Sidebar({ page, onNav }) {
  const { db, d } = useApp();
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-logo"><Icon name="badge" size={20} /></div>
        <div className="brand-text"><div className="brand-name">{db.settings.systemName}</div><div className="brand-sub">{db.settings.empresa}</div></div>
      </div>
      <nav className="nav">
        {navItems(db).map((n) => (
          <button key={n.id} className={`nav-item ${page === n.id ? "active" : ""}`} onClick={() => onNav(n.id)} title={n.label}>
            <Icon name={n.icon} size={19} /><span className="nav-label">{n.label}</span>
            {n.id === "notificacoes" && d.unread > 0 && <span className="nav-soon" style={{ background: "var(--red)", color: "#fff", opacity: 1 }}>{d.unread}</span>}
          </button>))}
      </nav>
      <SidebarFoot />
    </aside>
  );
}

export function BottomNav({ page, onNav }) {
  const { db, d } = useApp();
  const [sheet, setSheet] = useState(false);
  const main = ["painel", "funcionarios", "escalas", "horas"];
  const all = navItems(db); const rest = all.filter((n) => !main.includes(n.id));
  const short = { painel: "Painel", funcionarios: "Equipe", escalas: "Escalas", horas: "Horas" };
  return (<>
    <nav className="bottom-nav"><div className="inner">
      {main.map((id) => { const n = all.find((x) => x.id === id); return (
        <button key={id} className={`bn-item ${page === id ? "active" : ""}`} onClick={() => onNav(id)}><Icon name={n.icon} size={22} />{short[id]}</button>); })}
      <button className={`bn-item ${rest.some((r) => r.id === page) ? "active" : ""}`} onClick={() => setSheet(true)} style={{ position: "relative" }}>
        <Icon name="more" size={22} />Mais{d.unread > 0 && <span className="badge" style={{ top: 0, right: "calc(50% - 20px)" }}>{d.unread}</span>}</button>
    </div></nav>
    {sheet && (<>
      <div className="overlay" style={{ zIndex: 84 }} onClick={() => setSheet(false)} />
      <div className="sheet"><div className="sheet-grip" />
        <div className="sheet-grid">{rest.map((n) => (
          <button key={n.id} className="sheet-item" onClick={() => { setSheet(false); onNav(n.id); }}>
            <Icon name={n.icon} size={24} style={{ color: "var(--chart)" }} />{n.id === "nft" ? db.settings.nft.nome : n.label}</button>))}</div>
      </div></>)}
  </>);
}

export function Header({ title, theme, onTheme }) {
  const { db, d, nav, update, toast, online: on } = useApp();
  const [online, setOnline] = useState(navigator.onLine !== false);
  const [openN, setOpenN] = useState(false), [openP, setOpenP] = useState(false);
  const nRef = useRef(null), pRef = useRef(null);
  useOutside(nRef, useCallback(() => setOpenN(false), []));
  useOutside(pRef, useCallback(() => setOpenP(false), []));
  useEffect(() => { const on = () => setOnline(true), off = () => setOnline(false); window.addEventListener("online", on); window.addEventListener("offline", off); return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); }; }, []);
  const hoje = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
  const latest = d.notifications.slice(0, 6);
  const markRead = (ids) => update((db) => ({ ...db, readNotifs: { ...db.readNotifs, ...Object.fromEntries(ids.map((i) => [i, true])) } }));
  return (
    <header className="header">
      <div className="mobile-brand"><div className="brand-logo" style={{ width: 32, height: 32 }}><Icon name="badge" size={18} /></div><b style={{ fontSize: 14 }}>{db.settings.systemName}</b></div>
      <div className="header-title"><h1>{title}</h1><p>{hoje.charAt(0).toUpperCase() + hoje.slice(1)}</p></div>
      <div className="header-actions">
        {on ? (() => { const st = on.status || {}; const est = !online ? "offline" : st.estado || "ok";
          const lbl = { ok: "Sincronizado", salvando: "Salvando…", offline: "Offline", erro: "Erro ao salvar" }[est];
          const msg = { ok: "Todas as alterações estão salvas no banco online.", salvando: "Enviando alterações para o banco online…", offline: "Sem conexão. As alterações ficam guardadas e serão enviadas quando a internet voltar — não feche a página.", erro: `Não foi possível salvar: ${st.msg || "erro desconhecido"}. O sistema tentará novamente.` }[est];
          return <button className={`conn ${est === "ok" || est === "salvando" ? "" : "off"} ${est === "salvando" ? "sync" : ""}`} title={msg} onClick={() => toast(msg, est === "ok" ? "success" : est === "salvando" ? "info" : "error")}><span className="dot" /><span className="conn-text">{lbl}</span></button>; })()
        : <button className={`conn ${online ? "" : "off"}`} title={online ? "Conectado" : "Sem conexão"}
          onClick={() => toast(online ? `Modo local · dados salvos ${storage.ok ? "neste navegador" : "apenas nesta sessão"}` : "Sem conexão. O sistema continua funcionando com os dados locais.", online ? "info" : "error")}>
          <span className="dot" /><span className="conn-text">{online ? "Local" : "Offline"}</span></button>}
        <button className="icon-btn" onClick={onTheme} aria-label="Alternar tema" title={theme === "dark" ? "Tema claro" : "Tema escuro"}><Icon name={theme === "dark" ? "sun" : "moon"} /></button>
        <div style={{ position: "relative" }} ref={nRef}>
          <button className="icon-btn" onClick={() => { setOpenN((v) => !v); setOpenP(false); }} aria-label="Notificações"><Icon name="bell" />{d.unread > 0 && <span className="badge">{d.unread > 99 ? "99+" : d.unread}</span>}</button>
          {openN && (
            <div className="dropdown" style={{ width: 360 }}>
              <div className="dd-head">Notificações{d.unread > 0 && <button className="link-btn" onClick={() => markRead(d.notifications.map((n) => n.id))}>Marcar todas como lidas</button>}</div>
              {latest.length === 0 && <div className="empty small">Nenhuma notificação.</div>}
              {latest.map((n) => { const read = db.readNotifs[n.id]; return (
                <button key={n.id} className={`dd-item ${read ? "" : "unread"}`} onClick={() => { markRead([n.id]); setOpenN(false); nav(n.go.page, n.go); }}>
                  <span className="alert-ico" style={{ ...toneStyle(URG[n.urg].tone), width: 28, height: 28 }}><Icon name={NTIPO[n.tipo].icon} size={15} /></span>
                  <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontWeight: read ? 500 : 700 }}>{n.titulo}</span><span className="muted" style={{ fontSize: 11.5 }}>{n.desc}</span></span>
                </button>); })}
              <button className="dd-item" style={{ justifyContent: "center", fontWeight: 600, color: "var(--chart)" }} onClick={() => { setOpenN(false); nav("notificacoes"); }}>Abrir central de notificações ({d.notifications.length})</button>
            </div>)}
        </div>
        <div style={{ position: "relative" }} ref={pRef}>
          <button className="profile-btn" onClick={() => { setOpenP((v) => !v); setOpenN(false); }}>
            <Avatar name={db.settings.user.nome} /><span className="profile-meta"><b>{db.settings.user.nome}</b><span>{db.settings.user.cargo}</span></span></button>
          {openP && (
            <div className="dropdown">
              <div className="dd-head" style={{ flexDirection: "column", alignItems: "flex-start", gap: 2 }}>{db.settings.user.nome}<span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>{db.settings.user.email}</span></div>
              <button className="dd-item" onClick={() => { setOpenP(false); nav("config", { tab: "perfil" }); }}><Icon name="person" size={18} style={{ color: "var(--muted)" }} />Meu perfil</button>
              <button className="dd-item" onClick={() => { setOpenP(false); nav("config"); }}><Icon name="settings" size={18} style={{ color: "var(--muted)" }} />Configurações</button>
              <button className="dd-item" onClick={async () => { setOpenP(false); if (on) await on.sair(); else toast("Modo local: não há login. Use a versão online para entrar com usuário e senha.", "info"); }}><Icon name="logout" size={18} style={{ color: "var(--muted)" }} />Sair</button>
            </div>)}
        </div>
      </div>
    </header>
  );
}

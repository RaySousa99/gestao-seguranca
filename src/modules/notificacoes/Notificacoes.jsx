import { useState } from "react";
import { Icon } from "../../lib/icons";
import { toneStyle } from "../../lib/utils";
import { NTIPO, URG } from "../../lib/rules";
import { Empty, PageHead, Pager, Pill, StatCard, Tabs, useApp, usePaged } from "../../components/ui";

/* =====================================================================
   CENTRAL DE NOTIFICAÇÕES
   ===================================================================== */
export function NotificationsPage() {
  const { db, d, nav, update, toast } = useApp();
  const [tipo, setTipo] = useState(""); const [urg, setUrg] = useState(""); const [lida, setLida] = useState("");
  const list = d.notifications.filter((n) => (!tipo || n.tipo === tipo) && (!urg || n.urg === urg) && (!lida || (lida === "nao" ? !db.readNotifs[n.id] : !!db.readNotifs[n.id])));
  const pg = usePaged(list, [tipo, urg, lida]);
  const setRead = (ids, val) => update((db) => { const r = { ...db.readNotifs }; ids.forEach((i) => (val ? (r[i] = true) : delete r[i])); return { ...db, readNotifs: r }; });
  const cu = (u) => d.notifications.filter((n) => n.urg === u).length;
  return (<>
    <PageHead title="Central de notificações" subtitle={`${d.notifications.length} notificação(ões) · ${d.unread} não lida(s)`}>
      <button className="btn btn-ghost" disabled={!list.some((n) => !db.readNotifs[n.id])} onClick={() => { setRead(list.map((n) => n.id), true); toast("Notificações marcadas como lidas.", "success"); }}><Icon name="check" size={16} />Marcar {tipo || urg || lida ? "filtradas" : "todas"} como lidas</button>
    </PageHead>
    <div className="mini-stats">
      <StatCard icon="error" tone="red" value={cu("urgente")} label="Urgentes" onClick={() => setUrg(urg === "urgente" ? "" : "urgente")} selected={urg === "urgente"} />
      <StatCard icon="warn" tone="yellow" value={cu("atencao")} label="Atenção" onClick={() => setUrg(urg === "atencao" ? "" : "atencao")} selected={urg === "atencao"} />
      <StatCard icon="info" tone="green" value={cu("info")} label="Informativas" onClick={() => setUrg(urg === "info" ? "" : "info")} selected={urg === "info"} />
      <StatCard icon="bell" tone="navy" value={d.unread} label="Não lidas" onClick={() => setLida(lida === "nao" ? "" : "nao")} selected={lida === "nao"} />
    </div>
    <div className="card">
      <div className="toolbar">
        <Tabs value={tipo} onChange={setTipo} options={[{ value: "", label: "Todos os tipos" }, ...Object.entries(NTIPO).map(([k, v]) => ({ value: k, label: v.label, count: d.notifications.filter((n) => n.tipo === k && !db.readNotifs[n.id]).length }))]} />
        <select className="select" style={{ width: "auto" }} value={urg} onChange={(e) => setUrg(e.target.value)} aria-label="Urgência"><option value="">Todas as urgências</option>{Object.entries(URG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
        <select className="select" style={{ width: "auto" }} value={lida} onChange={(e) => setLida(e.target.value)} aria-label="Leitura"><option value="">Lidas e não lidas</option><option value="nao">Somente não lidas</option><option value="sim">Somente lidas</option></select>
      </div>
      {list.length === 0 ? <Empty icon="check" title="Nenhuma notificação" text="Não há alertas para os filtros escolhidos." /> : pg.rows.map((n) => { const read = !!db.readNotifs[n.id]; return (
        <div key={n.id} className={`notif-row ${read ? "" : "unread"}`}>
          <span className="alert-ico" style={toneStyle(URG[n.urg].tone)}><Icon name={NTIPO[n.tipo].icon} size={17} /></span>
          <button style={{ flex: 1, minWidth: 0, textAlign: "left" }} onClick={() => { setRead([n.id], true); nav(n.go.page, n.go); }}>
            <b style={{ fontWeight: read ? 600 : 700, display: "block" }}>{n.titulo}</b><span className="muted small">{n.desc}</span>
            <div className="flex" style={{ marginTop: 5 }}><Pill tone={URG[n.urg].tone}>{URG[n.urg].label}</Pill><span className="tag">{NTIPO[n.tipo].label}</span></div></button>
          <button className="icon-btn" title={read ? "Marcar como não lida" : "Marcar como lida"} onClick={() => setRead([n.id], !read)}><Icon name={read ? "bell" : "check"} size={18} /></button>
        </div>); })}
      <Pager pg={pg} />
    </div>
  </>);
}

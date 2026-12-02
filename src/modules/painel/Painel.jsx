import { useState, useMemo } from "react";
import { Icon } from "../../lib/icons";
import { MONTHS, addDays, addMonths, fmtDate, fmtN, fmtShort, monthEnd, monthLabel, monthStart, sortBy, toneStyle, wdName, weekStart } from "../../lib/utils";
import { NTIPO, URG, calcRecord, empName, postoName, schedAbs, schedStatus } from "../../lib/rules";
import { Avatar, Empty, Pill, Tabs, useApp } from "../../components/ui";
import { ACT_ICON, fmtTs } from "../../layout/Layout";
import { ScheduleForm } from "../escalas/Escalas";

/* ---------------- Painel principal ---------------- */
export function Dashboard() {
  const { db, d, T, nav, nowAbs } = useApp();
  const [schedModal, setSchedModal] = useState(null);
  const urg = d.notifications.filter((n) => n.urg === "urgente").length;
  const semCob = d.notifications.filter((n) => n.id.startsWith("cob-") || n.id.startsWith("conf-")).length;
  const h = new Date().getHours();
  const cards = [
    { id: "", label: "Funcionários cadastrados", value: d.kpi.total, icon: "users", tone: "navy", sub: `${d.kpi.desligados} desligado(s) arquivado(s)` },
    { id: "Ativo", label: "Ativos", value: d.kpi.ativos, icon: "check", tone: "green", sub: d.kpi.total ? `${Math.round((d.kpi.ativos / d.kpi.total) * 100)}% do quadro` : "—" },
    { id: "Afastado", label: "Afastados", value: d.kpi.afastados, icon: "pause", tone: "red", sub: "Licenças e afastamentos" },
    { id: "Férias", label: "De férias", value: d.kpi.ferias, icon: "beach", tone: "yellow", sub: "Neste momento" },
  ];
  return (<>
    <div className="greeting">
      <div><h2>{h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"}, {db.settings.user.nome.split(" ")[0]}</h2>
        <p>{urg > 0 ? <>Há <b style={{ color: "var(--redt)" }}>{urg} alerta{urg > 1 ? "s" : ""} urgente{urg > 1 ? "s" : ""}</b>{semCob > 0 && <> e <b>{semCob} problema{semCob > 1 ? "s" : ""} de escala</b></>} para tratar.</> : "Nenhum alerta urgente no momento."}</p></div>
      <div style={{ display: "flex", gap: 8 }}>
        <button className="btn btn-ghost" onClick={() => nav("relatorios")}><Icon name="report" size={16} />Relatórios</button>
        <button className="btn btn-primary" onClick={() => nav("funcionarios", { novo: true })}><Icon name="plus" size={16} />Novo funcionário</button>
      </div>
    </div>
    <section className="kpis">
      {cards.map((c) => (
        <button key={c.label} className="kpi" onClick={() => nav("funcionarios", { status: c.id })}>
          <div className="kpi-icon" style={toneStyle(c.tone)}><Icon name={c.icon} size={22} /></div>
          <div><div className="kpi-value">{c.value}</div><div className="kpi-label">{c.label}</div><div className="kpi-sub">{c.sub}</div></div>
        </button>))}
    </section>
    <div className="grid-2">
      <DashAlerts />
      {db.settings.display.showHoursChart && <DashHours />}
    </div>
    <div className="grid-2 wide">
      <DashSchedules onOpen={setSchedModal} />
      {db.settings.display.showActivities && <DashActivities />}
    </div>
    {schedModal && <ScheduleForm initial={schedModal} onClose={() => setSchedModal(null)} />}
  </>);
}

export function DashAlerts() {
  const { d, nav } = useApp();
  const [tab, setTab] = useState("todos");
  const [all, setAll] = useState(false);
  const N = d.notifications.filter((n) => n.urg !== "info");
  const groups = [
    { id: "cnvv", label: "CNVs vencidas", f: (n) => n.id.startsWith("cnvv-"), tone: "red" },
    { id: "cnvp", label: "CNVs a vencer", f: (n) => n.id.startsWith("cnvp-"), tone: "yellow" },
    { id: "aso", label: "ASOs vencidos / a vencer", f: (n) => n.tipo === "aso", tone: "yellow", split: true },
    { id: "rec", label: "Reciclagens vencidas / a vencer", f: (n) => n.tipo === "reciclagem", tone: "yellow", split: true },
    { id: "fer", label: "Férias no prazo final", f: (n) => n.tipo === "ferias", tone: "yellow" },
    { id: "pend", label: "Pendências", f: (n) => n.tipo === "cadastro" || n.tipo === "escala", tone: "yellow" },
  ];
  const g = groups.find((x) => x.id === tab);
  const list = g ? N.filter(g.f) : N;
  const shown = all ? list : list.slice(0, 5);
  return (
    <div className="card" id="alertas">
      <div className="card-head">
        <h3><Icon name="warn" size={18} style={{ color: "var(--red)" }} />Alertas importantes</h3>
        <button className="link-btn" onClick={() => setTab("todos")} style={{ visibility: tab === "todos" ? "hidden" : "visible" }}>Mostrar todos</button>
      </div>
      <div className="card-body">
        <div className="alert-chips">
          {groups.map((x) => { const l = N.filter(x.f); const c = l.length; const v = l.filter((n) => n.urg === "urgente").length; return (
            <button key={x.id} className={`achip ${tab === x.id ? "sel" : ""}`} onClick={() => { setTab(tab === x.id ? "todos" : x.id); setAll(false); }}>
              {x.split ? <b><span style={{ color: v ? "var(--redt)" : "var(--green)" }}>{v}</span><span className="muted" style={{ fontSize: 14, fontWeight: 500 }}> / </span><span style={{ color: c - v ? "var(--yellow)" : "var(--green)" }}>{c - v}</span></b>
                : <b style={{ color: c ? (x.id === "cnvv" ? "var(--redt)" : "var(--yellow)") : "var(--green)" }}>{c}</b>}<span>{x.label}</span></button>); })}
        </div>
        {list.length === 0 ? <Empty icon="check" title="Tudo em dia" text="Nenhum alerta nesta categoria." /> : (
          <div className="alert-list">
            {shown.map((n) => (
              <button key={n.id} className={`alert ${URG[n.urg].tone}`} onClick={() => nav(n.go.page, n.go)}>
                <span className="alert-ico" style={toneStyle(URG[n.urg].tone)}><Icon name={NTIPO[n.tipo].icon} size={17} /></span>
                <span className="alert-main"><b>{n.titulo.split(" — ")[1] || n.titulo}</b><span>{n.titulo.split(" — ")[0]} · {n.desc}</span></span>
                {n.data && <span className="alert-date"><b>{fmtDate(n.data)}</b></span>}
              </button>))}
          </div>)}
        {list.length > 5 && <div style={{ textAlign: "center", marginTop: 10 }}><button className="link-btn" onClick={() => setAll(!all)}>{all ? "Mostrar menos" : `Ver todos os ${list.length} alertas`}</button></div>}
        <div className="legend"><span><i style={{ background: "var(--redt)" }} />Urgente / vencido</span><span><i style={{ background: "var(--yellow)" }} />Atenção</span><span><i style={{ background: "var(--green)" }} />Normal</span></div>
      </div>
    </div>
  );
}

export function monthHours(db, mStart) {
  const mEnd = monthEnd(mStart);
  const recs = db.records.filter((r) => r.data >= mStart && r.data <= mEnd);
  let trab = 0, extra = 0, closed = 0; const weeks = [];
  for (let w = weekStart(mStart); w <= mEnd; w = addDays(w, 7)) weeks.push({ ini: w < mStart ? mStart : w, fim: addDays(w, 6) > mEnd ? mEnd : addDays(w, 6), min: 0 });
  recs.forEach((r) => { const c = calcRecord(db, r); if (c.aberto) return; closed++; trab += c.trabalhado; extra += c.extra; const wk = weeks.find((w) => r.data >= w.ini && r.data <= w.fim); if (wk) wk.min += c.trabalhado; });
  return { trab, extra, closed, weeks };
}

export function DashHours() {
  const { db, T, nav } = useApp();
  const [m, setM] = useState(monthStart(T));
  const [hover, setHover] = useState(null);
  const months = [monthStart(addMonths(T, -1)), monthStart(T)];
  const H = useMemo(() => monthHours(db, m), [db, m]);
  const W = 520, Hh = 220, padL = 46, padB = 30, padT = 16;
  const maxV = Math.max(60, ...H.weeks.map((w) => w.min / 60));
  const step = maxV > 1500 ? 500 : maxV > 600 ? 200 : maxV > 200 ? 100 : 50;
  const max = Math.ceil(maxV / step) * step; const ticks = []; for (let t = 0; t <= max; t += step) ticks.push(t);
  const bw = (W - padL - 10) / Math.max(1, H.weeks.length);
  const y = (v) => padT + (Hh - padT - padB) * (1 - v / max);
  return (
    <div className="card">
      <div className="card-head">
        <h3><Icon name="clock" size={18} style={{ color: "var(--chart)" }} />Resumo de horas trabalhadas</h3>
        <Tabs value={m} onChange={setM} options={months.map((x) => ({ value: x, label: MONTHS[Number(x.slice(5, 7)) - 1].replace(/^./, (c) => c.toUpperCase()) + (x === monthStart(T) ? " (parcial)" : "") }))} />
      </div>
      <div className="card-body">
        <div className="hours-stats">
          <div className="hstat"><span>Horas no mês</span><b>{fmtN(Math.round(H.trab / 60))} h</b></div>
          <div className="hstat"><span>Horas extras</span><b style={{ color: "var(--red)" }}>{fmtN(Math.round(H.extra / 60))} h</b></div>
          <div className="hstat"><span>Registros</span><b>{fmtN(H.closed)}</b></div>
        </div>
        <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>Horas trabalhadas por semana · {monthLabel(m)}</div>
        <div className="chart">
          <svg viewBox={`0 0 ${W} ${Hh}`} role="img" aria-label="Gráfico de horas por semana">
            {ticks.map((t) => (<g key={t}><line x1={padL} x2={W - 6} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeDasharray={t ? "3 4" : ""} />
              <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{fmtN(t)}</text></g>))}
            {H.weeks.map((w, i) => { const v = w.min / 60; const x = padL + i * bw + bw * 0.22, bwi = bw * 0.56, top = y(v);
              const pos = { i, x: ((x + bwi / 2) / W) * 100, y: (top / Hh) * 100 };
              return (<g key={w.ini} onMouseEnter={() => setHover(pos)} onMouseLeave={() => setHover(null)} onClick={() => setHover(pos)} style={{ cursor: "pointer" }}>
                <rect x={padL + i * bw} y={padT} width={bw} height={Hh - padT - padB} fill="transparent" />
                <rect x={x} y={top} width={bwi} height={Math.max(0, y(0) - top)} rx="5" fill="var(--chart)" opacity={hover && hover.i !== i ? 0.45 : 1} />
                <text x={x + bwi / 2} y={Hh - 10} textAnchor="middle" fontSize="11.5" fill="var(--muted)">Sem {i + 1}</text></g>); })}
          </svg>
          {hover && H.weeks[hover.i] && <div className="tooltip" style={{ left: `${hover.x}%`, top: `${hover.y}%` }}><b>{fmtN(Math.round(H.weeks[hover.i].min / 60))} h</b> · {fmtShort(H.weeks[hover.i].ini)}–{fmtShort(H.weeks[hover.i].fim)}</div>}
        </div>
        <div style={{ textAlign: "right", marginTop: 8 }}><button className="link-btn" onClick={() => nav("horas")}>Ver controle de jornada →</button></div>
      </div>
    </div>
  );
}

export function DashSchedules({ onOpen }) {
  const { db, d, nav, nowAbs, T } = useApp();
  const [f, setF] = useState("todas");
  const upcoming = useMemo(() => sortBy(db.schedules.filter((s) => schedAbs(s)[1] > nowAbs), (s) => schedAbs(s)[0]), [db.schedules, nowAbs]);
  const list = upcoming.filter((s) => f === "todas" || (f === "hoje" ? s.data <= T : f === "amanha" ? s.data === addDays(T, 1) : s.data > addDays(T, 1))).slice(0, 8);
  return (
    <div className="card">
      <div className="card-head">
        <h3><Icon name="calendar" size={18} style={{ color: "var(--chart)" }} />Próximas escalas</h3>
        <Tabs value={f} onChange={setF} options={[{ value: "todas", label: "Todas" }, { value: "hoje", label: "Hoje" }, { value: "amanha", label: "Amanhã" }, { value: "prox", label: "Próximos dias" }]} />
      </div>
      <div className="card-body">
        {list.length === 0 ? <Empty icon="calendar" title="Nenhuma escala" text="Não há escalas para este filtro." /> : (<>
          <div className="table-wrap"><table>
            <thead><tr><th>Funcionário</th><th>Posto</th><th>Data</th><th>Entrada</th><th>Saída</th><th>Situação</th></tr></thead>
            <tbody>{list.map((s) => { const st = schedStatus(db, s, nowAbs, d.conflicts.ids); return (
              <tr key={s.id} onClick={() => onOpen(s)}>
                <td><div className="emp"><Avatar name={empName(db, s.empId)} /><b style={{ fontWeight: 600, whiteSpace: "nowrap" }}>{empName(db, s.empId)}</b></div></td>
                <td className="muted">{postoName(db, s.postoId)}</td><td className="nowrap">{wdName(s.data)} {fmtShort(s.data)}</td><td>{s.entrada}</td><td>{s.saida}</td>
                <td><Pill tone={st.tone} title={st.hint}>{st.label}</Pill></td></tr>); })}</tbody>
          </table></div>
          <div className="sched-cards">{list.map((s) => { const st = schedStatus(db, s, nowAbs, d.conflicts.ids); return (
            <button key={s.id} className="sched-card" onClick={() => onOpen(s)}>
              <div className="row"><div className="emp"><Avatar name={empName(db, s.empId)} /><b>{empName(db, s.empId)}</b></div><Pill tone={st.tone}>{st.label}</Pill></div>
              <div className="muted" style={{ fontSize: 12.5, marginTop: 8, display: "flex", gap: 6, alignItems: "center" }}><Icon name="pin" size={14} />{postoName(db, s.postoId)}</div>
              <div style={{ fontSize: 12.5, marginTop: 4, display: "flex", gap: 6, alignItems: "center" }}><Icon name="clock" size={14} style={{ color: "var(--muted)" }} />{wdName(s.data)} {fmtDate(s.data)} · {s.entrada} – {s.saida}</div>
            </button>); })}</div></>)}
        <div style={{ marginTop: 12, textAlign: "right" }}><button className="link-btn" onClick={() => nav("escalas")}>Ver todas as escalas →</button></div>
      </div>
    </div>
  );
}

export function DashActivities() {
  const { db, T, nav, online } = useApp();
  const [n, setN] = useState(6);
  const list = db.activities.slice(0, n);
  return (
    <div className="card">
      <div className="card-head"><h3><Icon name="report" size={18} style={{ color: "var(--chart)" }} />Atividades recentes</h3></div>
      <div className="card-body">
        {list.length === 0 ? <Empty title="Sem atividades" /> : <div className="activity">{list.map((a) => { const [ic, tone] = ACT_ICON[a.tipo] || ["info", "gray"]; return (
          <div key={a.id} className="act"><div className="act-ico" style={toneStyle(tone)}><Icon name={ic} size={17} /></div>
            <div><div>{a.texto}</div><div className="act-time">{fmtTs(a.ts, T)}{a.autor && online ? (() => { const u = (online.usuarios || []).find((x) => x.userId === a.autor); return u ? ` · ${u.nome.split(" ")[0]}` : ""; })() : ""}</div></div></div>); })}</div>}
        {db.activities.length > n && <div style={{ marginTop: 10, textAlign: "center" }}><button className="btn btn-ghost" onClick={() => setN(n + 10)}>Mostrar mais atividades</button></div>}
      </div>
    </div>
  );
}

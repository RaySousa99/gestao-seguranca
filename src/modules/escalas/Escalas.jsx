import { useState, useEffect, useMemo } from "react";
import { Icon } from "../../lib/icons";
import { WD, addDays, addMonths, cap, fmtDate, fmtDur, fmtHours, fmtShort, monthEnd, monthLabel, monthStart, norm, parseISO, sortBy, spanMin, toMin, toneStyle, uid, wdName, weekStart } from "../../lib/utils";
import { conflictsFor, empName, postoName, schedAbs, schedStatus, unavailableReason } from "../../lib/rules";
import { Avatar, EmpSelect, Empty, Field, Modal, PageHead, Pager, Pill, PostoSelect, Seg, Switch, useApp, useForm, usePaged } from "../../components/ui";

/* =====================================================================
   ESCALAS — calendário mensal, semana, lista, por funcionário, por posto
   ===================================================================== */
export const plannedMin = (s) => Math.max(0, (spanMin(s.entrada, s.saida) || 0) - (Number(s.intervalo) || 0));

export function SchedulesPage({ params }) {
  const { db, d, T, nowAbs, confirm, update, toast } = useApp();
  const [view, setView] = useState("mes");
  const [empId, setEmpId] = useState(params.empId || "");
  const [postoId, setPostoId] = useState("");
  const [anchor, setAnchor] = useState(T);
  const [selDay, setSelDay] = useState(T);
  const [range, setRange] = useState({ ini: T, fim: addDays(T, 13) });
  const [onlyIssues, setOnlyIssues] = useState(false);
  const [form, setForm] = useState(null);
  useEffect(() => { if (params.schedId) { const s = db.schedules.find((x) => x.id === params.schedId); if (s) { setForm(s); setAnchor(s.data); setSelDay(s.data); } } if (params.empId) setEmpId(params.empId); }, [params]);

  const filtered = useMemo(() => db.schedules.filter((s) => (!empId || s.empId === empId) && (!postoId || s.postoId === postoId) && (!onlyIssues || d.conflicts.ids.has(s.id) || schedStatus(db, s, nowAbs, d.conflicts.ids).tone === "red")), [db, empId, postoId, onlyIssues, d, nowAbs]);
  const byDay = useMemo(() => { const m = {}; filtered.forEach((s) => (m[s.data] = m[s.data] || []).push(s)); Object.values(m).forEach((a) => a.sort((x, y) => toMin(x.entrada) - toMin(y.entrada))); return m; }, [filtered]);
  const issues = d.notifications.filter((n) => n.tipo === "escala").length;

  const del = async (s) => {
    const ok = await confirm({ title: "Excluir escala", danger: true, confirmLabel: "Excluir", message: <>Excluir a escala de <b>{empName(db, s.empId)}</b> em {fmtDate(s.data)} ({s.entrada}–{s.saida})?</> });
    if (!ok) return;
    update((db) => ({ ...db, schedules: db.schedules.filter((x) => x.id !== s.id) }), ["escala", `Escala de ${empName(db, s.empId)} em ${fmtShort(s.data)} excluída`]);
    toast("Escala excluída.", "success");
  };
  const views = [{ value: "mes", label: "Mês", icon: "calendar" }, { value: "semana", label: "Semana", icon: "week" }, { value: "lista", label: "Lista", icon: "list" }, { value: "func", label: "Por funcionário", icon: "users" }, { value: "posto", label: "Por posto", icon: "building" }];

  return (<>
    <PageHead title="Escalas" subtitle={`${db.schedules.filter((s) => schedAbs(s)[1] > nowAbs).length} escalas futuras${issues ? ` · ${issues} com problema` : ""}`}>
      <button className="btn btn-primary" onClick={() => setForm({ data: view === "mes" ? selDay : T, empId, postoId })}><Icon name="plus" size={17} />Nova escala</button>
    </PageHead>
    {issues > 0 && <div className="conflict-box red"><Icon name="warn" size={18} style={{ color: "var(--redt)" }} /><div><b>{issues} escala(s) com conflito de horário ou sem cobertura.</b> <button className="link-btn" onClick={() => { setOnlyIssues(true); setView("lista"); setRange({ ini: T, fim: addDays(T, 60) }); }}>Ver somente problemas</button></div></div>}
    <div className="card">
      <div className="toolbar">
        <Seg value={view} onChange={setView} options={views} />
      </div>
      <div className="toolbar">
        <div style={{ flex: "1 1 200px" }}><EmpSelect value={empId} onChange={setEmpId} allLabel="Todos os funcionários" /></div>
        <div style={{ flex: "1 1 200px" }}><PostoSelect value={postoId} onChange={setPostoId} allLabel="Todos os postos" /></div>
        {(view === "lista" || view === "func" || view === "posto") && (<div className="period-bar">
          <input type="date" className="input" value={range.ini} onChange={(e) => setRange({ ...range, ini: e.target.value })} aria-label="Data inicial" />
          <span className="muted">até</span>
          <input type="date" className="input" value={range.fim} onChange={(e) => setRange({ ...range, fim: e.target.value })} aria-label="Data final" /></div>)}
        <label className="flex small" style={{ cursor: "pointer" }}><Switch on={onlyIssues} onChange={setOnlyIssues} label="Somente problemas" />Somente problemas</label>
        {(empId || postoId || onlyIssues) && <button className="link-btn" onClick={() => { setEmpId(""); setPostoId(""); setOnlyIssues(false); }}>Limpar filtros</button>}
      </div>
      {view === "mes" && <MonthView anchor={anchor} setAnchor={setAnchor} byDay={byDay} selDay={selDay} setSelDay={setSelDay} onOpen={setForm} onNew={(dd) => setForm({ data: dd, empId, postoId })} onDel={del} />}
      {view === "semana" && <WeekView anchor={anchor} setAnchor={setAnchor} byDay={byDay} onOpen={setForm} onNew={(dd) => setForm({ data: dd, empId, postoId })} />}
      {view === "lista" && <ScheduleList list={filtered.filter((s) => s.data >= range.ini && s.data <= range.fim)} onOpen={setForm} onDel={del} />}
      {(view === "func" || view === "posto") && <GroupedSchedules by={view} list={filtered.filter((s) => s.data >= range.ini && s.data <= range.fim)} onOpen={setForm} />}
    </div>
    {form && <ScheduleForm initial={form} onClose={() => setForm(null)} />}
  </>);
}

export function evTone(db, s, nowAbs, ids) { const st = schedStatus(db, s, nowAbs, ids); return st.tone === "red" ? "red" : st.tone === "yellow" ? "yellow" : st.tone === "gray" ? "gray" : "blue"; }

export function MonthView({ anchor, setAnchor, byDay, selDay, setSelDay, onOpen, onNew, onDel }) {
  const { db, d, T, nowAbs } = useApp();
  const m0 = monthStart(anchor), start = weekStart(m0);
  const days = []; for (let i = 0; i < 42; i++) days.push(addDays(start, i));
  const weeks = days[35] > monthEnd(m0) ? 5 : 6;
  const dayList = byDay[selDay] || [];
  return (<div className="card-body" style={{ paddingTop: 14 }}>
    <div className="flex" style={{ justifyContent: "space-between", marginBottom: 10, flexWrap: "wrap" }}>
      <div className="cal-nav"><button className="icon-btn" onClick={() => setAnchor(addMonths(m0, -1))} aria-label="Mês anterior"><Icon name="chevL" /></button>
        <b>{cap(monthLabel(m0))}</b><button className="icon-btn" onClick={() => setAnchor(addMonths(m0, 1))} aria-label="Próximo mês"><Icon name="chevR" /></button></div>
      <button className="btn btn-ghost btn-sm" onClick={() => { setAnchor(T); setSelDay(T); }}>Hoje</button>
    </div>
    <div className="cal">
      {WD.map((w) => <div key={w} className="cal-h">{w}</div>)}
      {days.slice(0, weeks * 7).map((dd) => { const ev = byDay[dd] || []; const hasRed = ev.some((s) => evTone(db, s, nowAbs, d.conflicts.ids) === "red"); return (
        <button key={dd} className={`cal-d ${dd.slice(0, 7) !== m0.slice(0, 7) ? "out" : ""} ${dd === T ? "today" : ""} ${dd === selDay ? "sel" : ""}`} onClick={() => setSelDay(dd)}>
          <span className="dnum">{Number(dd.slice(8))}</span>
          {ev.slice(0, 3).map((s) => <span key={s.id} className={`cal-ev ${evTone(db, s, nowAbs, d.conflicts.ids)}`}>{s.entrada} {empName(db, s.empId).split(" ")[0]}</span>)}
          {ev.length > 3 && <span className="cal-more">+{ev.length - 3} escalas</span>}
          {ev.length > 0 && <span className={`cal-count ${hasRed ? "red" : ""}`}>{ev.length}</span>}
        </button>); })}
    </div>
    <div className="mt">
      <div className="flex" style={{ justifyContent: "space-between", marginBottom: 6 }}><b>{cap(parseISO(selDay).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" }))} · {dayList.length} escala(s)</b>
        <button className="btn btn-ghost btn-sm" onClick={() => onNew(selDay)}><Icon name="plus" size={15} />Nova neste dia</button></div>
      {dayList.length === 0 ? <div className="muted small" style={{ padding: "8px 0" }}>Nenhuma escala neste dia.</div> : <ScheduleRows list={dayList} onOpen={onOpen} onDel={onDel} />}
    </div>
  </div>);
}

export function ScheduleRows({ list, onOpen, onDel }) {
  const { db, d, nowAbs } = useApp();
  return list.map((s) => { const st = schedStatus(db, s, nowAbs, d.conflicts.ids); return (
    <div key={s.id} className="list-row" style={{ flexWrap: "wrap" }}>
      <button style={{ display: "flex", gap: 10, alignItems: "center", flex: 1, minWidth: 0, textAlign: "left" }} onClick={() => onOpen(s)}>
        <Avatar name={empName(db, s.empId)} size={30} />
        <div style={{ minWidth: 0 }}><b>{empName(db, s.empId)}</b><div className="muted small">{s.entrada}–{s.saida} · {postoName(db, s.postoId)}</div></div></button>
      <Pill tone={st.tone} title={st.hint}>{st.label}</Pill>
      {onDel && <div className="row-actions"><button className="icon-btn" title="Editar" onClick={() => onOpen(s)}><Icon name="edit" size={17} /></button><button className="icon-btn" title="Excluir" onClick={() => onDel(s)}><Icon name="trash" size={17} /></button></div>}
    </div>); });
}

export function WeekView({ anchor, setAnchor, byDay, onOpen, onNew }) {
  const { db, d, T, nowAbs } = useApp();
  const w0 = weekStart(anchor); const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(w0, i));
  return (<div className="card-body" style={{ paddingTop: 14 }}>
    <div className="flex" style={{ justifyContent: "space-between", marginBottom: 10, flexWrap: "wrap" }}>
      <div className="cal-nav"><button className="icon-btn" onClick={() => setAnchor(addDays(w0, -7))} aria-label="Semana anterior"><Icon name="chevL" /></button>
        <b>{fmtShort(days[0])} a {fmtShort(days[6])}</b><button className="icon-btn" onClick={() => setAnchor(addDays(w0, 7))} aria-label="Próxima semana"><Icon name="chevR" /></button></div>
      <button className="btn btn-ghost btn-sm" onClick={() => setAnchor(T)}>Semana atual</button>
    </div>
    <div className="week">{days.map((dd) => { const ev = byDay[dd] || []; return (
      <div key={dd} className={`wday ${dd === T ? "today" : ""}`}>
        <div className="wday-h"><span>{wdName(dd)} {fmtShort(dd)}</span><button className="icon-btn" style={{ width: 26, height: 26 }} title="Nova escala" onClick={() => onNew(dd)}><Icon name="plus" size={16} /></button></div>
        <div className="wday-b">{ev.length === 0 && <span className="muted small" style={{ padding: 4 }}>Sem escalas</span>}
          {ev.map((s) => { const st = schedStatus(db, s, nowAbs, d.conflicts.ids); return (
            <button key={s.id} className={`wev ${st.tone}`} onClick={() => onOpen(s)} title={st.hint || st.label}>
              <b>{empName(db, s.empId)}</b><span className="muted">{s.entrada}–{s.saida}</span><div className="muted" style={{ fontSize: 10.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{postoName(db, s.postoId)}</div>
              {st.tone === "red" && <div style={{ color: "var(--redt)", fontWeight: 600, fontSize: 10.5 }}>{st.label}</div>}</button>); })}</div>
      </div>); })}</div>
  </div>);
}

export function ScheduleList({ list, onOpen, onDel }) {
  const { db, d, nowAbs } = useApp();
  const sorted = useMemo(() => sortBy(list, (s) => schedAbs(s)[0]), [list]);
  const pg = usePaged(sorted, [list.length]);
  if (!sorted.length) return <Empty icon="calendar" title="Nenhuma escala no período" text="Altere o período ou os filtros." />;
  return (<>
    <div className="d-table table-wrap"><table>
      <thead><tr><th>Data</th><th>Funcionário</th><th>Posto</th><th>Entrada</th><th>Saída</th><th>Intervalo</th><th>Horas</th><th>Situação</th><th></th></tr></thead>
      <tbody>{pg.rows.map((s) => { const st = schedStatus(db, s, nowAbs, d.conflicts.ids); return (
        <tr key={s.id} onClick={() => onOpen(s)}>
          <td className="nowrap"><b>{fmtShort(s.data)}</b> <span className="muted">{wdName(s.data)}</span></td><td className="nowrap">{empName(db, s.empId)}</td><td className="muted">{postoName(db, s.postoId)}</td>
          <td>{s.entrada}</td><td>{s.saida}</td><td>{s.intervalo} min</td><td>{fmtDur(plannedMin(s))}</td><td><Pill tone={st.tone} title={st.hint}>{st.label}</Pill></td>
          <td onClick={(e) => e.stopPropagation()}><div className="row-actions"><button className="icon-btn" title="Editar" onClick={() => onOpen(s)}><Icon name="edit" size={17} /></button><button className="icon-btn" title="Excluir" onClick={() => onDel(s)}><Icon name="trash" size={17} /></button></div></td></tr>); })}</tbody>
    </table></div>
    <div className="m-list">{pg.rows.map((s) => { const st = schedStatus(db, s, nowAbs, d.conflicts.ids); return (
      <button key={s.id} className="m-item" onClick={() => onOpen(s)}><div style={{ width: 46, textAlign: "center" }}><b>{fmtShort(s.data)}</b><div className="muted small">{wdName(s.data)}</div></div>
        <div className="grow"><b>{empName(db, s.empId)}</b><span>{s.entrada}–{s.saida} · {postoName(db, s.postoId)}</span></div><Pill tone={st.tone}>{st.label}</Pill></button>); })}</div>
    <Pager pg={pg} />
  </>);
}

export function GroupedSchedules({ by, list, onOpen }) {
  const { db } = useApp();
  const [open, setOpen] = useState({});
  const groups = useMemo(() => {
    const m = {}; list.forEach((s) => { const k = by === "func" ? s.empId : s.postoId; (m[k] = m[k] || []).push(s); });
    return sortBy(Object.entries(m).map(([k, arr]) => ({ k, nome: by === "func" ? empName(db, k) : postoName(db, k), arr: sortBy(arr, (s) => schedAbs(s)[0]), min: arr.reduce((a, s) => a + plannedMin(s), 0) })), (g) => norm(g.nome));
  }, [list, by, db]);
  if (!groups.length) return <Empty icon="calendar" title="Nenhuma escala no período" />;
  return (<div className="card-body" style={{ paddingTop: 14 }}>
    <div className="muted small" style={{ marginBottom: 10 }}>{groups.length} {by === "func" ? "funcionário(s)" : "posto(s)"} · {list.length} escala(s) · {fmtHours(groups.reduce((a, g) => a + g.min, 0))} planejadas</div>
    {groups.map((g) => (<div key={g.k} className="group">
      <button className={`group-h ${open[g.k] ? "open" : ""}`} onClick={() => setOpen({ ...open, [g.k]: !open[g.k] })}>
        {by === "func" ? <Avatar name={g.nome} size={30} /> : <span className="alert-ico" style={toneStyle("blue")}><Icon name="building" size={16} /></span>}
        <span style={{ minWidth: 0 }}>{g.nome}<div className="muted small" style={{ fontWeight: 400 }}>{g.arr.length} escala(s) · {fmtDur(g.min)} planejadas</div></span>
        <Icon name="chevR" className="chev" /></button>
      {open[g.k] && <div style={{ padding: "4px 14px" }}>{g.arr.map((s) => (
        <button key={s.id} className="list-row small" style={{ width: "100%", textAlign: "left" }} onClick={() => onOpen(s)}>
          <span style={{ width: 80 }}><b>{fmtShort(s.data)}</b> {wdName(s.data)}</span><span style={{ width: 100 }}>{s.entrada}–{s.saida}</span>
          <span className="muted" style={{ flex: 1, minWidth: 0 }}>{by === "func" ? postoName(db, s.postoId) : empName(db, s.empId)}</span></button>))}</div>}
    </div>))}
  </div>);
}

export function ScheduleForm({ initial, onClose }) {
  const { db, update, toast, confirm, T } = useApp();
  const isNew = !initial.id;
  const empInit = db.employees.find((e) => e.id === initial.empId);
  const f = useForm({ empId: "", postoId: (empInit && empInit.postoId) || "", data: T, entrada: "07:00", saida: "19:00", intervalo: 60, status: "Confirmada", obs: "", repetir: "nao", ate: addDays(initial.data || T, 13), ...initial });
  const { v, err, set } = f;
  const setEmp = (id) => { const e = db.employees.find((x) => x.id === id); f.setV((p) => ({ ...p, empId: id, postoId: p.postoId || (e && e.postoId) || "" })); f.setErr({}); };
  const dates = useMemo(() => {
    if (!isNew || v.repetir === "nao" || !v.data) return [v.data];
    const out = []; const step = v.repetir === "12x36" ? 2 : 1;
    for (let dd = v.data; dd <= v.ate && out.length < 120; dd = addDays(dd, step)) { const wd = parseISO(dd).getDay(); if (v.repetir === "uteis" && (wd === 0 || wd === 6)) continue; out.push(dd); }
    return out;
  }, [v.data, v.ate, v.repetir, isNew]);
  const valid = v.empId && v.data && v.entrada && v.saida;
  const conflicts = valid ? dates.flatMap((dd) => conflictsFor(db, { ...v, data: dd, id: initial.id })) : [];
  const emp = db.employees.find((e) => e.id === v.empId);
  const unav = valid ? dates.map((dd) => [dd, unavailableReason(db, emp, dd)]).filter((x) => x[1]) : [];
  const span = spanMin(v.entrada, v.saida); const liq = span != null ? span - (Number(v.intervalo) || 0) : null;
  const save = async () => {
    const e = {};
    if (!v.empId) e.empId = "Selecione o funcionário."; if (!v.postoId) e.postoId = "Selecione o posto."; if (!v.data) e.data = "Informe a data.";
    if (!v.entrada) e.entrada = "Informe a entrada."; if (!v.saida) e.saida = "Informe a saída.";
    if (v.entrada && v.saida && v.entrada === v.saida) e.saida = "A saída deve ser diferente da entrada.";
    if (Number(v.intervalo) < 0 || (span != null && Number(v.intervalo) >= span)) e.intervalo = "Intervalo inválido para a jornada.";
    if (isNew && v.repetir !== "nao" && (!v.ate || v.ate < v.data)) e.ate = "Informe a data final da repetição.";
    if (Object.keys(e).length) { f.setErr(e); return; }
    if (conflicts.length || unav.length) {
      const ok = await confirm({ title: "Possível conflito", confirmLabel: "Salvar mesmo assim", message: <>
        {conflicts.length > 0 && <div>Há <b>{conflicts.length}</b> sobreposição(ões) de horário para {emp.nome}: {conflicts.slice(0, 3).map((c) => `${fmtShort(c.data)} ${c.entrada}–${c.saida}`).join(", ")}{conflicts.length > 3 ? "…" : ""}.</div>}
        {unav.length > 0 && <div style={{ marginTop: 6 }}>{emp.nome} estará <b>{unav[0][1]}</b> em {unav.length} data(s) escolhida(s).</div>}
        <div style={{ marginTop: 6 }}>Deseja salvar mesmo assim?</div></> });
      if (!ok) return;
    }
    const base = { empId: v.empId, postoId: v.postoId, entrada: v.entrada, saida: v.saida, intervalo: Number(v.intervalo) || 0, status: v.status, obs: v.obs };
    if (isNew) {
      const items = dates.map((dd) => ({ ...base, id: uid("s"), data: dd }));
      update((db) => ({ ...db, schedules: [...db.schedules, ...items] }), ["escala", items.length > 1 ? `${items.length} escalas criadas para ${emp.nome} (${postoName(db, v.postoId)})` : `Escala de ${emp.nome} criada para ${fmtShort(v.data)} (${postoName(db, v.postoId)})`]);
      toast(items.length > 1 ? `${items.length} escalas criadas.` : "Escala criada.", "success");
    } else {
      update((db) => ({ ...db, schedules: db.schedules.map((s) => (s.id === initial.id ? { ...s, ...base, data: v.data } : s)) }), ["escala", `Escala de ${emp.nome} em ${fmtShort(v.data)} atualizada`]);
      toast("Escala atualizada.", "success");
    }
    onClose();
  };
  const del = async () => {
    const ok = await confirm({ title: "Excluir escala", danger: true, confirmLabel: "Excluir", message: <>Excluir esta escala de <b>{empName(db, initial.empId)}</b> em {fmtDate(initial.data)}?</> });
    if (!ok) return;
    update((db) => ({ ...db, schedules: db.schedules.filter((s) => s.id !== initial.id) }), ["escala", `Escala de ${empName(db, initial.empId)} em ${fmtShort(initial.data)} excluída`]);
    toast("Escala excluída.", "success"); onClose();
  };
  return (
    <Modal size="lg" title={isNew ? "Nova escala" : "Editar escala"} onClose={onClose} footer={<>
      {!isNew && <button className="btn btn-danger" style={{ marginRight: "auto" }} onClick={del}><Icon name="trash" size={16} />Excluir</button>}
      <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
      <button className="btn btn-primary" onClick={save}><Icon name="check" size={16} />{isNew ? (dates.length > 1 ? `Criar ${dates.length} escalas` : "Criar escala") : "Salvar"}</button></>}>
      <div className="form-grid">
        <Field label="Funcionário" req error={err.empId}><EmpSelect value={v.empId} onChange={setEmp} error={err.empId} /></Field>
        <Field label="Posto de trabalho" req error={err.postoId}><PostoSelect value={v.postoId} onChange={set("postoId")} error={err.postoId} /></Field>
        <Field label="Data" req error={err.data}><input type="date" className={`input ${err.data ? "err" : ""}`} value={v.data} onChange={set("data")} /></Field>
        <Field label="Situação"><select className="select" value={v.status} onChange={set("status")}><option>Confirmada</option><option>Pendente</option></select></Field>
        <Field label="Horário de entrada" req error={err.entrada}><input type="time" className={`input ${err.entrada ? "err" : ""}`} value={v.entrada} onChange={set("entrada")} /></Field>
        <Field label="Horário de saída" req error={err.saida} hint={span != null && toMin(v.saida) <= toMin(v.entrada) ? "Termina no dia seguinte" : null}><input type="time" className={`input ${err.saida ? "err" : ""}`} value={v.saida} onChange={set("saida")} /></Field>
        <Field label="Intervalo (minutos)" error={err.intervalo}><input type="number" min="0" step="5" className={`input ${err.intervalo ? "err" : ""}`} value={v.intervalo} onChange={set("intervalo")} /></Field>
        <Field label="Jornada planejada"><div className="input" style={{ background: "var(--surface-2)" }}>{span != null ? `${fmtDur(span)} total · ${fmtDur(liq)} líquidas` : "—"}</div></Field>
        {isNew && (<>
          <Field label="Repetir" hint={dates.length > 1 ? `${dates.length} datas serão criadas` : null}><select className="select" value={v.repetir} onChange={set("repetir")}>
            <option value="nao">Não repetir</option><option value="12x36">A cada 2 dias (12x36)</option><option value="diario">Diariamente</option><option value="uteis">Dias úteis (seg–sex)</option></select></Field>
          {v.repetir !== "nao" && <Field label="Repetir até" error={err.ate}><input type="date" className={`input ${err.ate ? "err" : ""}`} value={v.ate} onChange={set("ate")} /></Field>}
        </>)}
        <Field label="Observações" full><textarea className="textarea" value={v.obs} onChange={set("obs")} /></Field>
        {conflicts.length > 0 && <div className="full conflict-box red"><Icon name="warn" size={18} style={{ color: "var(--redt)" }} /><div><b>Conflito de horário:</b> {emp && emp.nome} já possui escala em {conflicts.slice(0, 4).map((c) => `${fmtShort(c.data)} ${c.entrada}–${c.saida} (${postoName(db, c.postoId)})`).join("; ")}{conflicts.length > 4 ? "…" : ""}.</div></div>}
        {unav.length > 0 && <div className="full conflict-box"><Icon name="warn" size={18} style={{ color: "var(--yellow)" }} /><div>{emp.nome} está <b>{unav[0][1]}</b> em {unav.slice(0, 4).map((x) => fmtShort(x[0])).join(", ")}{unav.length > 4 ? "…" : ""}. A escala ficará <b>sem cobertura</b>.</div></div>}
      </div>
    </Modal>
  );
}

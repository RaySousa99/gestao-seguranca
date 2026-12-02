import { useState, useEffect, useMemo } from "react";
import { Icon } from "../../lib/icons";
import { addDays, addMonths, fmtDate, fmtDur, fmtShort, monthEnd, monthLabel, monthStart, nowHM, sortBy, toMin, uid, wdName, weekStart } from "../../lib/utils";
import { calcRecord, empName, jornadaOf } from "../../lib/rules";
import { EmpSelect, Empty, Field, Modal, PageHead, Pager, Pill, StatCard, Tabs, useApp, useForm, usePaged } from "../../components/ui";

/* =====================================================================
   HORAS TRABALHADAS — ponto, registros, totais diário/semanal/mensal
   ===================================================================== */
export function periodPreset(p, T) {
  if (p === "semana") return { ini: weekStart(T), fim: addDays(weekStart(T), 6) };
  if (p === "mes") return { ini: monthStart(T), fim: monthEnd(T) };
  if (p === "mesant") { const m = monthStart(addMonths(T, -1)); return { ini: m, fim: monthEnd(m) }; }
  if (p === "30") return { ini: addDays(T, -29), fim: T };
  return null;
}

export function HoursPage({ params }) {
  const { db, T, confirm, update, toast, nav } = useApp();
  const [empId, setEmpId] = useState(params.empId || "");
  const [preset, setPreset] = useState("mes");
  const [range, setRange] = useState(periodPreset("mes", T));
  const [tab, setTab] = useState("diario");
  const [form, setForm] = useState(null);
  useEffect(() => { if (params.empId) setEmpId(params.empId); }, [params]);
  const choose = (p) => { setPreset(p); const r = periodPreset(p, T); if (r) setRange(r); };

  const rows = useMemo(() => sortBy(db.records.filter((r) => (!empId || r.empId === empId) && r.data >= range.ini && r.data <= range.fim), (r) => r.data + r.entrada, -1)
    .map((r) => ({ r, c: calcRecord(db, r) })), [db, empId, range]);
  const tot = rows.reduce((a, { c }) => { if (!c.aberto) { a.t += c.trabalhado; a.i += c.intervalo; a.e += c.extra; a.n++; } else a.open++; return a; }, { t: 0, i: 0, e: 0, n: 0, open: 0 });
  const days = new Set(rows.filter((x) => !x.c.aberto).map((x) => x.r.empId + x.r.data)).size;

  const group = (keyFn, labelFn) => {
    const m = {}; rows.forEach(({ r, c }) => { if (c.aberto) return; const k = keyFn(r); m[k] = m[k] || { k, label: labelFn(r), n: 0, t: 0, i: 0, e: 0 }; m[k].n++; m[k].t += c.trabalhado; m[k].i += c.intervalo; m[k].e += c.extra; });
    return Object.values(m);
  };
  const daily = sortBy(group((r) => r.data, (r) => `${wdName(r.data)} ${fmtDate(r.data)}`), (g) => g.k, -1);
  const weekly = sortBy(group((r) => weekStart(r.data), (r) => `${fmtShort(weekStart(r.data))} a ${fmtShort(addDays(weekStart(r.data), 6))}`), (g) => g.k, -1);
  const monthly = sortBy(group((r) => r.data.slice(0, 7), (r) => monthLabel(r.data)), (g) => g.k, -1);
  const perEmp = sortBy(group((r) => r.empId, (r) => empName(db, r.empId)), (g) => -g.t);

  const del = async (r) => {
    const ok = await confirm({ title: "Excluir registro", danger: true, confirmLabel: "Excluir", message: <>Excluir o registro de <b>{empName(db, r.empId)}</b> em {fmtDate(r.data)}?</> });
    if (!ok) return;
    update((db) => ({ ...db, records: db.records.filter((x) => x.id !== r.id) }), ["horas", `Registro de ponto de ${empName(db, r.empId)} (${fmtShort(r.data)}) excluído`]);
    toast("Registro excluído.", "success");
  };

  return (<>
    <PageHead title="Horas trabalhadas" subtitle="Controle de jornada com cálculo automático de intervalos e horas extras">
      <button className="btn btn-primary" onClick={() => setForm({ empId, data: T })}><Icon name="plus" size={17} />Lançar registro</button>
    </PageHead>
    <ClockIn />
    <div className="card">
      <div className="toolbar">
        <div style={{ flex: "1 1 220px" }}><EmpSelect value={empId} onChange={setEmpId} allLabel="Todos os funcionários" includeArchived /></div>
        <select className="select" style={{ width: "auto" }} value={preset} onChange={(e) => choose(e.target.value)} aria-label="Período">
          <option value="semana">Semana atual</option><option value="mes">Mês atual</option><option value="mesant">Mês anterior</option><option value="30">Últimos 30 dias</option><option value="custom">Personalizado</option></select>
        <div className="period-bar">
          <input type="date" className="input" value={range.ini} onChange={(e) => { setPreset("custom"); setRange({ ...range, ini: e.target.value }); }} aria-label="Data inicial" />
          <span className="muted">até</span>
          <input type="date" className="input" value={range.fim} onChange={(e) => { setPreset("custom"); setRange({ ...range, fim: e.target.value }); }} aria-label="Data final" /></div>
      </div>
      <div className="card-body" style={{ paddingTop: 16 }}>
        <div className="stat-row">
          <StatCard icon="clock" tone="navy" value={fmtDur(tot.t)} label="Horas trabalhadas" sub={days ? `Média ${fmtDur(tot.t / days)} por dia` : null} />
          <StatCard icon="coffee" tone="gray" value={fmtDur(tot.i)} label="Tempo de intervalo" />
          <StatCard icon="plus" tone="red" value={fmtDur(tot.e)} label="Horas extras" sub="Sobre a jornada de referência" />
          <StatCard icon="list" tone="green" value={tot.n} label="Registros fechados" sub={tot.open ? `${tot.open} em aberto` : null} />
        </div>
        {!db.settings.calcExtras && <div className="conflict-box mt"><Icon name="info" size={18} /><div>O cálculo de horas extras está desativado. <button className="link-btn" onClick={() => nav("config", { tab: "jornada" })}>Configurar jornada de referência</button></div></div>}
      </div>
      <div className="toolbar" style={{ borderTop: "1px solid var(--border)" }}>
        <Tabs value={tab} onChange={setTab} options={[{ value: "diario", label: "Registros" }, { value: "dia", label: "Total diário" }, { value: "semana", label: "Total semanal" }, { value: "mes", label: "Total mensal" }, { value: "func", label: "Por funcionário" }]} />
      </div>
      {tab === "diario" && <RecordTable rows={rows} onEdit={setForm} onDel={del} />}
      {tab !== "diario" && <TotalsTable groups={{ dia: daily, semana: weekly, mes: monthly, func: perEmp }[tab]} first={{ dia: "Dia", semana: "Semana", mes: "Mês", func: "Funcionário" }[tab]} />}
    </div>
    {form && <RecordForm initial={form} onClose={() => setForm(null)} />}
  </>);
}

export function RecordTable({ rows, onEdit, onDel }) {
  const { db } = useApp();
  const pg = usePaged(rows, [rows.length]);
  if (!rows.length) return <Empty icon="clock" title="Nenhum registro no período" text="Lance um registro ou use o ponto rápido." />;
  return (<>
    <div className="d-table table-wrap"><table>
      <thead><tr><th>Data</th><th>Funcionário</th><th>Entrada</th><th>Saída</th><th>Intervalo</th><th>Trabalhadas</th><th>Referência</th><th>Extras</th><th></th></tr></thead>
      <tbody>{pg.rows.map(({ r, c }) => (
        <tr key={r.id} onClick={() => onEdit(r)}>
          <td className="nowrap"><b>{fmtShort(r.data)}</b> <span className="muted">{wdName(r.data)}</span></td><td className="nowrap">{empName(db, r.empId)}</td>
          <td>{r.entrada}</td><td>{r.saida || <Pill tone="blue">Em aberto</Pill>}</td><td>{fmtDur(c.intervalo)}</td><td><b>{c.aberto ? "—" : fmtDur(c.trabalhado)}</b></td>
          <td className="muted">{c.ref != null ? fmtDur(c.ref) : "—"}</td><td style={{ color: c.extra ? "var(--red)" : undefined, fontWeight: c.extra ? 700 : 400 }}>{c.extra ? `+${fmtDur(c.extra)}` : "—"}</td>
          <td onClick={(e) => e.stopPropagation()}><div className="row-actions"><button className="icon-btn" title="Editar" onClick={() => onEdit(r)}><Icon name="edit" size={17} /></button><button className="icon-btn" title="Excluir" onClick={() => onDel(r)}><Icon name="trash" size={17} /></button></div></td></tr>))}</tbody>
    </table></div>
    <div className="m-list">{pg.rows.map(({ r, c }) => (
      <button key={r.id} className="m-item" onClick={() => onEdit(r)}><div style={{ width: 46, textAlign: "center" }}><b>{fmtShort(r.data)}</b><div className="muted small">{wdName(r.data)}</div></div>
        <div className="grow"><b>{empName(db, r.empId)}</b><span>{r.entrada}–{r.saida || "em aberto"} · intervalo {fmtDur(c.intervalo)}</span></div>
        <div className="right"><b>{c.aberto ? "—" : fmtDur(c.trabalhado)}</b>{c.extra > 0 && <div className="small" style={{ color: "var(--red)" }}>+{fmtDur(c.extra)}</div>}</div></button>))}</div>
    <Pager pg={pg} />
  </>);
}

export function TotalsTable({ groups, first }) {
  const pg = usePaged(groups, [groups.length, first]);
  if (!groups.length) return <Empty icon="clock" title="Sem dados no período" />;
  const sum = groups.reduce((a, g) => ({ n: a.n + g.n, t: a.t + g.t, i: a.i + g.i, e: a.e + g.e }), { n: 0, t: 0, i: 0, e: 0 });
  return (<>
    <div className="table-wrap"><table>
      <thead><tr><th>{first}</th><th className="right">Registros</th><th className="right">Intervalos</th><th className="right">Trabalhadas</th><th className="right">Extras</th></tr></thead>
      <tbody>{pg.rows.map((g) => (<tr key={g.k} style={{ cursor: "default" }}><td className="nowrap" style={{ textTransform: first === "Mês" ? "capitalize" : undefined }}>{g.label}</td><td className="right">{g.n}</td><td className="right">{fmtDur(g.i)}</td><td className="right"><b>{fmtDur(g.t)}</b></td><td className="right" style={{ color: g.e ? "var(--red)" : undefined }}>{g.e ? `+${fmtDur(g.e)}` : "—"}</td></tr>))}
        <tr style={{ cursor: "default" }}><td><b>Total do período</b></td><td className="right"><b>{sum.n}</b></td><td className="right"><b>{fmtDur(sum.i)}</b></td><td className="right"><b>{fmtDur(sum.t)}</b></td><td className="right"><b style={{ color: "var(--red)" }}>{sum.e ? `+${fmtDur(sum.e)}` : "—"}</b></td></tr></tbody>
    </table></div><Pager pg={pg} /></>);
}

/* Ponto rápido: entrada, intervalo e saída com o horário atual */
export function ClockIn() {
  const { db, update, toast, T } = useApp();
  const [empId, setEmpId] = useState("");
  const [now, setNow] = useState(nowHM());
  const [hora, setHora] = useState("");
  useEffect(() => { const t = setInterval(() => setNow(nowHM()), 15000); return () => clearInterval(t); }, []);
  const open = empId && sortBy(db.records.filter((r) => r.empId === empId && !r.saida && r.data >= addDays(T, -1)), (r) => r.data + r.entrada, -1)[0];
  const openInt = open && (open.intervalos || []).find((i) => i.inicio && !i.fim);
  const h = hora || now;
  const emp = db.employees.find((e) => e.id === empId);
  const act = (kind) => {
    if (!empId) return toast("Selecione o funcionário.", "error");
    if (kind === "entrada") {
      const rec = { id: uid("r"), empId, data: T, entrada: h, saida: "", intervalos: [], obs: "", origem: "Ponto" };
      update((db) => ({ ...db, records: [...db.records, rec] }), ["horas", `Entrada de ${emp.nome} registrada às ${h}`]);
      toast(`Entrada registrada às ${h}.`, "success");
    } else {
      update((db) => ({ ...db, records: db.records.map((r) => {
        if (r.id !== open.id) return r;
        if (kind === "intIni") return { ...r, intervalos: [...(r.intervalos || []), { inicio: h, fim: "" }] };
        if (kind === "intFim") return { ...r, intervalos: r.intervalos.map((i) => (i.inicio && !i.fim ? { ...i, fim: h } : i)) };
        return { ...r, saida: h, intervalos: (r.intervalos || []).map((i) => (i.inicio && !i.fim ? { ...i, fim: h } : i)) };
      }) }), ["horas", kind === "saida" ? `Saída de ${emp.nome} registrada às ${h}` : kind === "intIni" ? `Início de intervalo de ${emp.nome} (${h})` : `Fim de intervalo de ${emp.nome} (${h})`]);
      toast(kind === "saida" ? `Saída registrada às ${h}.` : kind === "intIni" ? "Intervalo iniciado." : "Intervalo encerrado.", "success");
    }
    setHora("");
  };
  return (
    <div className="card">
      <div className="card-head"><h3><Icon name="play" size={18} style={{ color: "var(--red)" }} />Ponto rápido</h3><span className="muted small">Registra com o horário atual (ou ajuste antes de confirmar)</span></div>
      <div className="card-body">
        <div className="clock-card">
          <div className="clock-now">{now}</div>
          <div style={{ flex: "1 1 240px" }}><EmpSelect value={empId} onChange={(id) => { setEmpId(id); setHora(""); }} /></div>
          <input type="time" className="input" style={{ width: 120 }} value={h} onChange={(e) => setHora(e.target.value)} aria-label="Horário" />
          {!open && <button className="btn btn-primary" onClick={() => act("entrada")} disabled={!empId}><Icon name="play" size={16} />Registrar entrada</button>}
          {open && !openInt && <button className="btn btn-ghost" onClick={() => act("intIni")}><Icon name="coffee" size={16} />Iniciar intervalo</button>}
          {open && openInt && <button className="btn btn-ghost" onClick={() => act("intFim")}><Icon name="coffee" size={16} />Encerrar intervalo</button>}
          {open && <button className="btn btn-primary" onClick={() => act("saida")}><Icon name="stop" size={16} />Registrar saída</button>}
        </div>
        {open && <div className="muted small mt">Jornada em aberto desde {fmtShort(open.data)} às {open.entrada}{openInt ? ` · em intervalo desde ${openInt.inicio}` : ""}.</div>}
      </div>
    </div>
  );
}

export function RecordForm({ initial, onClose }) {
  const { db, update, toast, confirm, T } = useApp();
  const isNew = !initial.id;
  const f = useForm({ empId: "", data: T, entrada: "", saida: "", intervalos: [{ inicio: "", fim: "" }], obs: "", ...initial, intervalos: initial.intervalos && initial.intervalos.length ? initial.intervalos.map((i) => ({ ...i })) : [{ inicio: "", fim: "" }] });
  const { v, err, set } = f;
  const setInt = (i, k, val) => f.setV((p) => ({ ...p, intervalos: p.intervalos.map((x, j) => (j === i ? { ...x, [k]: val } : x)) }));
  const draft = { ...v, intervalos: v.intervalos.filter((i) => i.inicio && i.fim) };
  const c = v.empId && v.entrada ? calcRecord(db, draft) : null;
  const emp = db.employees.find((e) => e.id === v.empId); const j = jornadaOf(db, emp);
  const save = async () => {
    const e = {};
    if (!v.empId) e.empId = "Selecione o funcionário."; if (!v.data) e.data = "Informe a data."; if (!v.entrada) e.entrada = "Informe a entrada.";
    if (v.saida && v.saida === v.entrada) e.saida = "Saída igual à entrada.";
    if (v.intervalos.some((i) => (i.inicio && !i.fim && v.saida) || (!i.inicio && i.fim))) e.intervalos = "Complete os horários do intervalo.";
    if (c && !c.aberto && c.intervalo >= c.span) e.intervalos = "O intervalo não pode ser maior que a jornada.";
    if (Object.keys(e).length) { f.setErr(e); return; }
    const dup = db.records.find((r) => r.id !== initial.id && r.empId === v.empId && r.data === v.data);
    if (dup && !(await confirm({ title: "Registro existente", confirmLabel: "Salvar mesmo assim", message: <>Já existe um registro de {emp.nome} em {fmtDate(v.data)} ({dup.entrada}–{dup.saida || "aberto"}). Deseja salvar outro registro para o mesmo dia?</> }))) return;
    const data = { empId: v.empId, data: v.data, entrada: v.entrada, saida: v.saida, intervalos: v.intervalos.filter((i) => i.inicio), obs: v.obs };
    if (isNew) { update((db) => ({ ...db, records: [...db.records, { ...data, id: uid("r"), origem: "Manual" }] }), ["horas", `Registro de horas de ${emp.nome} lançado (${fmtShort(v.data)})`]); toast("Registro lançado.", "success"); }
    else { update((db) => ({ ...db, records: db.records.map((r) => (r.id === initial.id ? { ...r, ...data, editado: T } : r)) }), ["horas", `Registro de horas de ${emp.nome} (${fmtShort(v.data)}) editado`]); toast("Registro atualizado.", "success"); }
    onClose();
  };
  return (
    <Modal size="lg" title={isNew ? "Lançar registro de jornada" : "Editar registro de jornada"} onClose={onClose} footer={<>
      <button className="btn btn-ghost" onClick={onClose}>Cancelar</button><button className="btn btn-primary" onClick={save}><Icon name="check" size={16} />Salvar</button></>}>
      <div className="form-grid">
        <Field label="Funcionário" req error={err.empId}><EmpSelect value={v.empId} onChange={set("empId")} error={err.empId} /></Field>
        <Field label="Data trabalhada" req error={err.data}><input type="date" className={`input ${err.data ? "err" : ""}`} value={v.data} onChange={set("data")} /></Field>
        <Field label="Entrada" req error={err.entrada}><input type="time" className={`input ${err.entrada ? "err" : ""}`} value={v.entrada} onChange={set("entrada")} /></Field>
        <Field label="Saída" error={err.saida} hint={v.saida && v.entrada && toMin(v.saida) < toMin(v.entrada) ? "Saída no dia seguinte" : "Deixe em branco se a jornada estiver em andamento"}><input type="time" className={`input ${err.saida ? "err" : ""}`} value={v.saida} onChange={set("saida")} /></Field>
        <div className="full field"><label>Intervalos</label>
          {v.intervalos.map((it, i) => (<div key={i} className="interval-row">
            <input type="time" className="input" value={it.inicio} onChange={(e) => setInt(i, "inicio", e.target.value)} aria-label="Início do intervalo" />
            <input type="time" className="input" value={it.fim} onChange={(e) => setInt(i, "fim", e.target.value)} aria-label="Fim do intervalo" />
            <button className="icon-btn" title="Remover intervalo" onClick={() => f.setV((p) => ({ ...p, intervalos: p.intervalos.filter((_, k) => k !== i) }))}><Icon name="trash" size={17} /></button></div>))}
          <button className="link-btn" onClick={() => f.setV((p) => ({ ...p, intervalos: [...p.intervalos, { inicio: "", fim: "" }] }))}>+ Adicionar intervalo</button>
          {err.intervalos && <div className="error">{err.intervalos}</div>}
        </div>
        <div className="full calc-box">
          <div><span>Total da jornada</span><b>{c && !c.aberto ? fmtDur(c.span) : "—"}</b></div>
          <div><span>Intervalos</span><b>{c ? fmtDur(c.intervalo) : "—"}</b></div>
          <div><span>Horas trabalhadas</span><b>{c && !c.aberto ? fmtDur(c.trabalhado) : "—"}</b></div>
          <div><span>Extras {j ? `(ref. ${fmtDur(j.refMin)})` : ""}</span><b style={{ color: c && c.extra ? "var(--red)" : undefined }}>{!j ? "Sem referência" : c && !c.aberto ? fmtDur(c.extra) : "—"}</b></div>
        </div>
        <Field label="Observações" full><textarea className="textarea" value={v.obs} onChange={set("obs")} /></Field>
      </div>
    </Modal>
  );
}

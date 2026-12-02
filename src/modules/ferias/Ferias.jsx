import { useState, useEffect, useMemo } from "react";
import { Icon } from "../../lib/icons";
import { addDays, addYears, diffDays, fmtDate, fmtShort, norm, relDays, sortBy, uid } from "../../lib/utils";
import { empName, vacationPeriods } from "../../lib/rules";
import { EmpSelect, Empty, Field, Modal, PageHead, Pager, Pill, SearchInput, StatCard, Tabs, useApp, useForm, usePaged } from "../../components/ui";

/* =====================================================================
   CONTROLE DE FÉRIAS
   ===================================================================== */
export function VacationsPage({ params }) {
  const { db, d, T, confirm, update, toast, nav } = useApp();
  const [q, setQ] = useState("");
  const [f, setF] = useState("abertos");
  const [tab, setTab] = useState("periodos");
  const [form, setForm] = useState(null);
  useEffect(() => { if (params.empId) { setQ(empName(db, params.empId)); setF("todos"); } }, [params]);
  const all = useMemo(() => db.employees.filter((e) => !e.arquivado).flatMap((e) => vacationPeriods(db, e, T).map((p) => ({ ...p, emp: e }))), [db, T]);
  const cnt = (k) => all.filter((p) => p.st.key === k).length;
  const filters = [
    { value: "abertos", label: "Em aberto" }, { value: "vencida", label: "Prazo ultrapassado", count: cnt("vencida") }, { value: "proxima", label: "Próximas do vencimento", count: cnt("proxima") },
    { value: "programada", label: "Programadas", count: cnt("programada") }, { value: "gozo", label: "Em gozo", count: cnt("gozo") }, { value: "aprogramar", label: "A programar" },
    { value: "realizada", label: "Realizadas" }, { value: "aquisicao", label: "Em aquisição" }, { value: "todos", label: "Todos" },
  ];
  const list = useMemo(() => {
    const nq = norm(q).trim();
    const l = all.filter((p) => (!nq || norm(p.emp.nome).includes(nq) || norm(p.emp.matricula).includes(nq)) &&
      (f === "todos" || (f === "abertos" ? ["vencida", "proxima", "aprogramar", "programada", "gozo"].includes(p.st.key) : p.st.key === f)));
    const ord = { vencida: 0, proxima: 1, gozo: 2, programada: 3, aprogramar: 4, aquisicao: 5, realizada: 6 };
    return sortBy(l, (p) => `${ord[p.st.key]}-${p.limite}`);
  }, [all, q, f]);
  const pg = usePaged(list, [q, f]);
  const hist = useMemo(() => sortBy(db.vacations.map((v) => ({ v, emp: db.employees.find((e) => e.id === v.empId) })).filter((x) => x.emp && (!norm(q).trim() || norm(x.emp.nome).includes(norm(q).trim()))), (x) => x.v.inicio, -1), [db, q]);
  const pgH = usePaged(hist, [q, tab]);
  const delRec = async (v) => {
    const ok = await confirm({ title: "Excluir registro de férias", danger: true, confirmLabel: "Excluir", message: <>Excluir as férias de <b>{empName(db, v.empId)}</b> ({fmtDate(v.inicio)} a {fmtDate(addDays(v.retorno, -1))})? O período voltará a constar como pendente.</> });
    if (!ok) return;
    update((db) => ({ ...db, vacations: db.vacations.filter((x) => x.id !== v.id) }), ["ferias", `Férias de ${empName(db, v.empId)} excluídas`]);
    toast("Registro de férias excluído.", "success");
  };
  return (<>
    <PageHead title="Controle de férias" subtitle="Períodos aquisitivos, prazos concessivos e férias programadas">
      <button className="btn btn-primary" onClick={() => { const p = list.find((x) => !x.rec && x.st.key !== "aquisicao"); setForm(p ? { period: p } : { pick: true }); }}><Icon name="plus" size={17} />Programar férias</button>
    </PageHead>
    <div className="mini-stats">
      <StatCard icon="error" tone="red" value={cnt("vencida")} label="Prazo ultrapassado" onClick={() => setF("vencida")} selected={f === "vencida"} />
      <StatCard icon="warn" tone="yellow" value={cnt("proxima")} label={`Vencem em até ${db.settings.feriasAlertDays} dias`} onClick={() => setF("proxima")} selected={f === "proxima"} />
      <StatCard icon="calendar" tone="blue" value={cnt("programada")} label="Férias programadas" onClick={() => setF("programada")} selected={f === "programada"} />
      <StatCard icon="beach" tone="green" value={cnt("gozo")} label="Em gozo agora" onClick={() => setF("gozo")} selected={f === "gozo"} />
    </div>
    <div className="conflict-box" style={{ borderColor: "var(--border)", background: "var(--surface)" }}><Icon name="info" size={18} style={{ color: "var(--chart)" }} />
      <div className="small"><b>Período aquisitivo</b>: 12 meses de trabalho que geram o direito. <b>Prazo concessivo</b>: 12 meses seguintes, até a data limite para conceder. <b>Férias programadas</b>: datas efetivas de gozo e retorno. Períodos encerrados antes de {fmtDate(db.settings.feriasControleDesde)} não são controlados (ajustável em Configurações).</div></div>
    <div className="card">
      <div className="toolbar"><Tabs value={tab} onChange={setTab} options={[{ value: "periodos", label: "Períodos aquisitivos" }, { value: "historico", label: `Histórico de férias (${db.vacations.length})` }]} /></div>
      <div className="toolbar">
        <SearchInput value={q} onChange={setQ} placeholder="Pesquisar funcionário ou matrícula" />
        {tab === "periodos" && <select className="select" style={{ width: "auto" }} value={f} onChange={(e) => setF(e.target.value)} aria-label="Filtrar por vencimento">
          {filters.map((o) => <option key={o.value} value={o.value}>{o.label}{o.count ? ` (${o.count})` : ""}</option>)}</select>}
      </div>
      {tab === "periodos" && (list.length === 0 ? <Empty icon="beach" title="Nenhum período encontrado" /> : (<>
        <div className="d-table table-wrap"><table>
          <thead><tr><th>Funcionário</th><th>Período aquisitivo</th><th>Prazo concessivo (limite)</th><th>Férias programadas</th><th>Situação</th><th></th></tr></thead>
          <tbody>{pg.rows.map((p) => (
            <tr key={p.emp.id + p.aqInicio} onClick={() => p.st.key !== "aquisicao" || p.rec ? setForm({ period: p }) : null}>
              <td><b style={{ fontWeight: 600 }}>{p.emp.nome}</b><div className="muted small">Admissão {fmtDate(p.emp.admissao)}</div></td>
              <td className="nowrap">{fmtDate(p.aqInicio)} – {fmtDate(p.aqFim)}<div className="muted small">{p.n}º período</div></td>
              <td className="nowrap">até <b>{fmtDate(p.limite)}</b>{p.st.dias != null && <div className="muted small">{relDays(diffDays(T, p.limite))}</div>}</td>
              <td className="nowrap">{p.rec ? <>{fmtDate(p.rec.inicio)} → {fmtDate(p.rec.retorno)}<div className="muted small">{p.rec.dias} dias · retorno em {fmtDate(p.rec.retorno)}</div></> : <span className="muted">—</span>}</td>
              <td><Pill tone={p.st.tone}>{p.st.label}</Pill></td>
              <td onClick={(e) => e.stopPropagation()}><div className="row-actions">
                {!p.rec && p.st.key !== "aquisicao" && <button className="btn btn-ghost btn-sm" onClick={() => setForm({ period: p })}>Programar</button>}
                {p.rec && <><button className="icon-btn" title="Editar" onClick={() => setForm({ period: p })}><Icon name="edit" size={17} /></button><button className="icon-btn" title="Excluir" onClick={() => delRec(p.rec)}><Icon name="trash" size={17} /></button></>}
              </div></td></tr>))}</tbody>
        </table></div>
        <div className="m-list">{pg.rows.map((p) => (
          <button key={p.emp.id + p.aqInicio} className="m-item" onClick={() => (p.st.key !== "aquisicao" || p.rec) && setForm({ period: p })}>
            <div className="grow"><b>{p.emp.nome}</b><span>Aquisitivo {fmtShort(p.aqInicio)}/{p.aqInicio.slice(2, 4)} – {fmtShort(p.aqFim)}/{p.aqFim.slice(2, 4)} · limite {fmtDate(p.limite)}</span>
              {p.rec && <span>Férias: {fmtDate(p.rec.inicio)} → {fmtDate(p.rec.retorno)}</span>}</div><Pill tone={p.st.tone}>{p.st.label}</Pill></button>))}</div>
        <Pager pg={pg} /></>))}
      {tab === "historico" && (hist.length === 0 ? <Empty icon="beach" title="Nenhuma férias registrada" /> : (<>
        <div className="table-wrap"><table>
          <thead><tr><th>Funcionário</th><th>Período aquisitivo</th><th>Início</th><th>Retorno</th><th>Dias</th><th>Situação</th><th>Observações</th></tr></thead>
          <tbody>{pgH.rows.map(({ v, emp }) => { const st = T < v.inicio ? ["Programada", "blue"] : T < v.retorno ? ["Em gozo", "blue"] : ["Realizada", "green"]; return (
            <tr key={v.id} onClick={() => { const p = vacationPeriods(db, emp, T).find((x) => x.aqInicio === v.aqInicio) || { emp, aqInicio: v.aqInicio, aqFim: addDays(addYears(v.aqInicio, 1), -1), limite: addYears(addDays(addYears(v.aqInicio, 1), -1), 1), rec: v, n: "" }; setForm({ period: { ...p, emp } }); }}>
              <td className="nowrap">{emp.nome}</td><td className="nowrap">{fmtDate(v.aqInicio)} – {fmtDate(addDays(addYears(v.aqInicio, 1), -1))}</td><td>{fmtDate(v.inicio)}</td><td>{fmtDate(v.retorno)}</td><td>{v.dias}</td><td><Pill tone={st[1]}>{st[0]}</Pill></td><td className="muted small">{v.obs || "—"}</td></tr>); })}</tbody>
        </table></div><Pager pg={pgH} /></>))}
    </div>
    {form && <VacationForm cfg={form} onClose={() => setForm(null)} />}
  </>);
}

export function VacationForm({ cfg, onClose }) {
  const { db, update, toast, confirm, T } = useApp();
  const [empId, setEmpId] = useState(cfg.period ? cfg.period.emp.id : "");
  const emp = db.employees.find((e) => e.id === empId);
  const periods = emp ? vacationPeriods(db, emp, T) : [];
  const [aqInicio, setAq] = useState(cfg.period ? cfg.period.aqInicio : "");
  const p = periods.find((x) => x.aqInicio === aqInicio) || (cfg.period && cfg.period.aqInicio === aqInicio ? cfg.period : null);
  const rec = p && p.rec;
  const f = useForm({ inicio: rec ? rec.inicio : (p ? (addDays(p.aqFim, 1) > T ? addDays(p.aqFim, 1) : addDays(T, 30)) : addDays(T, 30)), dias: rec ? rec.dias : 30, obs: rec ? rec.obs : "", limparEscalas: true });
  const { v, err, set } = f;
  useEffect(() => { if (!cfg.period && emp) { const firstOpen = periods.find((x) => !x.rec && x.st.key !== "aquisicao") || periods[periods.length - 1]; if (firstOpen) setAq(firstOpen.aqInicio); } }, [empId]); // eslint-disable-line
  const retorno = v.inicio && Number(v.dias) > 0 ? addDays(v.inicio, Number(v.dias)) : "";
  const fimGozo = retorno ? addDays(retorno, -1) : "";
  const overl = emp && retorno ? db.schedules.filter((s) => s.empId === emp.id && s.data >= v.inicio && s.data < retorno) : [];
  const status = !retorno ? null : T < v.inicio ? "Programada" : T < retorno ? "Em gozo" : "Realizada";
  const save = async () => {
    const e = {};
    if (!emp) e.emp = "Selecione o funcionário."; if (!p) e.periodo = "Selecione o período aquisitivo.";
    if (!v.inicio) e.inicio = "Informe a data de início.";
    const dias = Number(v.dias); if (!dias || dias < 5 || dias > 30) e.dias = "Informe entre 5 e 30 dias.";
    if (Object.keys(e).length) { f.setErr(e); return; }
    const other = db.vacations.find((x) => x.empId === emp.id && x.id !== (rec && rec.id) && x.inicio < retorno && v.inicio < x.retorno);
    if (other) { f.setErr({ inicio: `Sobrepõe outras férias (${fmtDate(other.inicio)} a ${fmtDate(addDays(other.retorno, -1))}).` }); return; }
    const warns = [];
    if (v.inicio <= p.aqFim) warns.push("O início é anterior ao fim do período aquisitivo (férias antecipadas).");
    if (fimGozo > p.limite) warns.push(`O gozo termina após a data limite de concessão (${fmtDate(p.limite)}).`);
    if (warns.length && !(await confirm({ title: "Confirme as datas", confirmLabel: "Salvar mesmo assim", message: <>{warns.map((w) => <div key={w}>• {w}</div>)}</> }))) return;
    const data = { empId: emp.id, aqInicio: p.aqInicio, inicio: v.inicio, retorno, dias, obs: v.obs };
    const removeIds = v.limparEscalas ? new Set(overl.filter((s) => s.data >= T).map((s) => s.id)) : new Set();
    update((db) => ({ ...db, schedules: db.schedules.filter((s) => !removeIds.has(s.id)),
      vacations: rec ? db.vacations.map((x) => (x.id === rec.id ? { ...x, ...data } : x)) : [...db.vacations, { ...data, id: uid("v"), criadoEm: T }],
      employees: db.employees.map((x) => x.id === emp.id ? { ...x, historico: [...(x.historico || []), { data: T, texto: `Férias ${rec ? "alteradas" : status === "Realizada" ? "realizadas registradas" : "programadas"}: ${fmtDate(v.inicio)} a ${fmtDate(fimGozo)}` }] } : x) }),
      ["ferias", `Férias de ${emp.nome} ${rec ? "atualizadas" : status === "Realizada" ? "registradas como realizadas" : "programadas"} (${fmtShort(v.inicio)} a ${fmtShort(fimGozo)})`]);
    toast(`Férias ${rec ? "atualizadas" : "registradas"}${removeIds.size ? ` · ${removeIds.size} escala(s) removida(s)` : ""}.`, "success");
    onClose();
  };
  return (
    <Modal size="lg" title={rec ? "Editar férias" : "Programar / registrar férias"} onClose={onClose} footer={<>
      <button className="btn btn-ghost" onClick={onClose}>Cancelar</button><button className="btn btn-primary" onClick={save}><Icon name="check" size={16} />Salvar</button></>}>
      <div className="form-grid">
        <Field label="Funcionário" req error={err.emp}>{cfg.period ? <div className="input" style={{ background: "var(--surface-2)" }}>{emp && emp.nome}</div> : <EmpSelect value={empId} onChange={setEmpId} />}</Field>
        <Field label="Data de admissão"><div className="input" style={{ background: "var(--surface-2)" }}>{emp ? fmtDate(emp.admissao) : "—"}</div></Field>
        <Field label="Período aquisitivo" req error={err.periodo} full>
          {cfg.period ? <div className="input" style={{ background: "var(--surface-2)" }}>{p ? `${fmtDate(p.aqInicio)} a ${fmtDate(p.aqFim)}` : "—"}</div>
            : <select className="select" value={aqInicio} onChange={(e) => setAq(e.target.value)} disabled={!emp}><option value="">Selecione</option>
              {periods.map((x) => <option key={x.aqInicio} value={x.aqInicio}>{fmtDate(x.aqInicio)} a {fmtDate(x.aqFim)} — {x.st.label}</option>)}</select>}</Field>
        {p && <div className="full calc-box" style={{ gridTemplateColumns: "repeat(3,1fr)" }}>
          <div><span>Fim do período aquisitivo</span><b>{fmtDate(p.aqFim)}</b></div>
          <div><span>Prazo concessivo até</span><b style={{ color: p.limite < T ? "var(--redt)" : undefined }}>{fmtDate(p.limite)}</b></div>
          <div><span>Situação atual</span><b>{p.st ? p.st.label : "—"}</b></div></div>}
        <div className="form-section">Férias programadas</div>
        <Field label="Início das férias" req error={err.inicio}><input type="date" className={`input ${err.inicio ? "err" : ""}`} value={v.inicio} onChange={set("inicio")} /></Field>
        <Field label="Quantidade de dias" req error={err.dias}><input type="number" min="5" max="30" className={`input ${err.dias ? "err" : ""}`} value={v.dias} onChange={set("dias")} /></Field>
        <Field label="Último dia de férias"><div className="input" style={{ background: "var(--surface-2)" }}>{fmtDate(fimGozo)}</div></Field>
        <Field label="Data de retorno" hint={status ? `Ficará como: ${status}` : null}><div className="input" style={{ background: "var(--surface-2)" }}>{fmtDate(retorno)}</div></Field>
        {overl.length > 0 && <div className="full conflict-box"><Icon name="warn" size={18} style={{ color: "var(--yellow)" }} /><div>
          {emp.nome} tem <b>{overl.length} escala(s)</b> no período de férias.
          <label className="flex" style={{ marginTop: 6, cursor: "pointer" }}><input type="checkbox" checked={v.limparEscalas} onChange={set("limparEscalas")} /> Remover as escalas futuras desse período ao salvar</label></div></div>}
        <Field label="Observações" full><textarea className="textarea" value={v.obs} onChange={set("obs")} placeholder="Ex.: fracionamento, abono pecuniário, acordos" /></Field>
      </div>
    </Modal>
  );
}

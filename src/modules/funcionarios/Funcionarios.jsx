import { useState, useEffect, useMemo } from "react";
import { Icon } from "../../lib/icons";
import { addDays, addYears, diffDays, fmtDate, fmtDur, fmtShort, maskCPF, maskPhone, monthStart, norm, onlyDigits, sortBy, todayISO, toneStyle, uid, validCPF, validEmail, wdName } from "../../lib/utils";
import { CARGOS } from "../../data/seed";
import { STATUS_TONE, asoState, calcRecord, cnvState, currentCnv, docState, fem, jornadaOf, pendencias, postoName, postoOf, recState, schedAbs, schedStatus, vacationOn, vacationPeriods } from "../../lib/rules";
import { Avatar, Empty, Field, Modal, PageHead, Pager, Pill, PostoSelect, SearchInput, Seg, SortTh, useApp, useForm, usePaged } from "../../components/ui";
import { ScheduleForm } from "../escalas/Escalas";
import { CnvForm } from "../cnv/Cnv";

/* =====================================================================
   FUNCIONÁRIOS — listagem, cadastro, ficha individual, arquivamento
   ===================================================================== */
export function EmployeesPage({ params }) {
  const { db, d, nav } = useApp();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState(params.status || "");
  const [sort, setSort] = useState({ k: "nome", dir: 1 });
  const [form, setForm] = useState(params.novo ? { novo: true } : null);
  const [view, setView] = useState(params.view || "cadastro");
  const [postoF, setPostoF] = useState(params.postoId || "");
  const [ccF, setCcF] = useState("");
  const [docF, setDocF] = useState(params.doc || "");
  const T0 = todayISO();
  const ccs = [...new Set(db.postos.map((p) => p.centroCusto).filter(Boolean))].sort((a, b) => Number(a) - Number(b));
  useEffect(() => { if (params.status !== undefined) setStatus(params.status); if (params.novo) setForm({ novo: true }); if (params.doc !== undefined) { setDocF(params.doc); setView("docs"); } }, [params]);
  const docMatch = (e) => {
    if (!docF) return true;
    const a = asoState(db, e, T0).key, r = recState(db, e, T0).key;
    const [kind, st] = docF.split("_");
    if (kind === "aso") return a === st;
    if (kind === "rec") return r === st;
    return a === st || r === st;
  };

  const ficha = params.empId && db.employees.find((e) => e.id === params.empId);
  const list = useMemo(() => {
    const nq = norm(q).trim(), dq = onlyDigits(q);
    let l = db.employees.filter((e) => {
      const st = d.statusById[e.id];
      if (status === "arquivados") { if (!e.arquivado) return false; }
      else if (e.arquivado) return false;
      else if (status && st !== status) return false;
      if (postoF && e.postoId !== postoF) return false;
      if (ccF && (postoOf(db, e.postoId) || {}).centroCusto !== ccF) return false;
      if (!docMatch(e)) return false;
      if (!nq) return true;
      return norm(e.nome).includes(nq) || norm(e.matricula).includes(nq) || String(e.cadastro).includes(nq) || (dq.length >= 3 && onlyDigits(e.cpf).includes(dq));
    });
    const key = { nome: (e) => norm(e.nome), matricula: (e) => norm(e.matricula), cadastro: (e) => e.cadastro, admissao: (e) => e.admissao, situacao: (e) => d.statusById[e.id], posto: (e) => norm(postoName(db, e.postoId)), asoVal: (e) => (e.aso && e.aso.validade) || "9999", recVal: (e) => (e.reciclagem && e.reciclagem.validade) || "9999" }[sort.k];
    return sortBy(l, key, sort.dir);
  }, [db, d, q, status, sort, postoF, ccF, docF]);
  const pg = usePaged(list, [q, status, sort.k, sort.dir, postoF, ccF, docF]);
  const count = (s) => db.employees.filter((e) => (s === "arquivados" ? e.arquivado : !e.arquivado && (!s || d.statusById[e.id] === s))).length;

  if (ficha) return <EmployeeFicha emp={ficha} tab={params.tab} onBack={() => nav("funcionarios")} />;
  return (<>
    <PageHead title="Funcionários" subtitle={`${d.kpi.total} cadastrados · ${d.kpi.ativos} ativos`}>
      <button className="btn btn-primary" onClick={() => setForm({ novo: true })}><Icon name="personAdd" size={17} />Cadastrar funcionário</button>
    </PageHead>
    <div className="card">
      <div className="toolbar">
        <SearchInput value={q} onChange={setQ} placeholder="Pesquisar por nome, matrícula, nº de cadastro ou CPF" />
        <select className="select" style={{ width: "auto" }} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Situação">
          <option value="">Todas as situações ({count("")})</option>
          {["Ativo", "Afastado", "Férias"].map((s) => <option key={s} value={s}>{s} ({count(s)})</option>)}
          <option value="arquivados">Desligados / arquivados ({count("arquivados")})</option>
        </select>
        <select className="select" style={{ width: "auto" }} value={`${sort.k}:${sort.dir}`} onChange={(e) => { const [k, dir] = e.target.value.split(":"); setSort({ k, dir: Number(dir) }); }} aria-label="Ordenar">
          <option value="nome:1">Nome (A–Z)</option><option value="nome:-1">Nome (Z–A)</option>
          <option value="matricula:1">Matrícula</option><option value="cadastro:1">Nº de cadastro</option>
          <option value="admissao:-1">Admissão (mais recente)</option><option value="admissao:1">Admissão (mais antiga)</option>
          <option value="situacao:1">Situação</option><option value="posto:1">Posto</option>
          <option value="asoVal:1">Validade do ASO</option><option value="recVal:1">Validade da reciclagem</option>
        </select>
      </div>
      <div className="toolbar">
        <Seg value={view} onChange={setView} options={[{ value: "cadastro", label: "Cadastro", icon: "users" }, { value: "docs", label: "Documentos e exames", icon: "doc" }]} />
        <div style={{ flex: "1 1 200px" }}><PostoSelect value={postoF} onChange={setPostoF} allLabel="Todos os postos" /></div>
        <select className="select" style={{ width: "auto" }} value={ccF} onChange={(e) => setCcF(e.target.value)} aria-label="Centro de custo"><option value="">Todos os centros de custo</option>{ccs.map((c) => <option key={c} value={c}>CC {c}</option>)}</select>
        <select className="select" style={{ width: "auto" }} value={docF} onChange={(e) => setDocF(e.target.value)} aria-label="Situação do documento">
          <option value="">Situação dos documentos: todas</option>
          <optgroup label="Qualquer documento"><option value="any_vencido">ASO ou reciclagem vencidos</option><option value="any_proximo">ASO ou reciclagem próximos do vencimento</option></optgroup>
          <optgroup label="ASO"><option value="aso_valido">ASO válido</option><option value="aso_proximo">ASO próximo do vencimento</option><option value="aso_vencido">ASO vencido</option><option value="aso_sem">ASO não informado</option></optgroup>
          <optgroup label="Reciclagem"><option value="rec_valido">Reciclagem válida</option><option value="rec_proximo">Reciclagem próxima do vencimento</option><option value="rec_vencido">Reciclagem vencida</option><option value="rec_sem">Reciclagem não informada</option></optgroup>
        </select>
        {(postoF || ccF || docF) && <button className="link-btn" onClick={() => { setPostoF(""); setCcF(""); setDocF(""); }}>Limpar filtros</button>}
      </div>
      {list.length === 0 ? <Empty icon="users" title="Nenhum funcionário encontrado" text="Ajuste a pesquisa ou os filtros." /> : (<>
        {view === "docs" ? <div className="d-table table-wrap"><table>
          <thead><tr><SortTh label="Funcionário" k="nome" sort={sort} setSort={setSort} /><SortTh label="Matrícula" k="matricula" sort={sort} setSort={setSort} /><SortTh label="Posto" k="posto" sort={sort} setSort={setSort} />
            <th>Nº do ASO</th><SortTh label="Validade do ASO" k="asoVal" sort={sort} setSort={setSort} /><th>Nº reciclagem</th><SortTh label="Validade da reciclagem" k="recVal" sort={sort} setSort={setSort} /></tr></thead>
          <tbody>{pg.rows.map((e) => { const a = asoState(db, e, T0), r = recState(db, e, T0); const po = postoOf(db, e.postoId); return (
            <tr key={e.id} onClick={() => nav("funcionarios", { empId: e.id, tab: "docs" })}>
              <td className="nowrap"><b style={{ fontWeight: 600 }}>{e.nome}</b><div className="muted small">{e.cargo}</div></td><td className="nowrap">{e.matricula}</td>
              <td>{po ? <><span className="nowrap">{po.codigo}</span><div className="muted small">CC {po.centroCusto || "—"}</div></> : "—"}</td>
              <td className="nowrap">{(e.aso && e.aso.numero) || "—"}</td>
              <td className="nowrap">{e.aso && e.aso.validade ? fmtDate(e.aso.validade) : "—"}<div><Pill tone={a.tone}>{a.short || a.label}</Pill></div></td>
              <td className="nowrap">{(e.reciclagem && e.reciclagem.numero) || "—"}</td>
              <td className="nowrap">{e.reciclagem && e.reciclagem.validade ? fmtDate(e.reciclagem.validade) : "—"}<div><Pill tone={r.tone}>{r.short || r.label}</Pill></div></td></tr>); })}</tbody>
        </table></div> : <>
        <div className="d-table table-wrap"><table>
          <thead><tr><SortTh label="Funcionário" k="nome" sort={sort} setSort={setSort} /><SortTh label="Matrícula" k="matricula" sort={sort} setSort={setSort} />
            <SortTh label="Cadastro" k="cadastro" sort={sort} setSort={setSort} /><SortTh label="Posto" k="posto" sort={sort} setSort={setSort} />
            <SortTh label="Admissão" k="admissao" sort={sort} setSort={setSort} /><SortTh label="Situação" k="situacao" sort={sort} setSort={setSort} /><th></th></tr></thead>
          <tbody>{pg.rows.map((e) => { const st = d.statusById[e.id]; const pend = pendencias(db, e, todayISO()); return (
            <tr key={e.id} onClick={() => nav("funcionarios", { empId: e.id })}>
              <td><div className="emp"><Avatar name={e.nome} /><div><b style={{ fontWeight: 600 }}>{e.nome}</b><div className="muted small">{e.cargo}</div></div></div></td>
              <td className="nowrap">{e.matricula}</td><td>{e.cadastro}</td><td className="muted">{postoName(db, e.postoId)}</td><td className="nowrap">{fmtDate(e.admissao)}</td>
              <td><div className="flex"><Pill tone={STATUS_TONE[st]}>{st}</Pill>{pend.length > 0 && !e.arquivado && <span title={pend.join(" · ")} style={{ color: "var(--yellow)", display: "flex" }}><Icon name="warn" size={16} /></span>}</div></td>
              <td onClick={(ev) => ev.stopPropagation()}><div className="row-actions">
                <button className="icon-btn" title="Ver ficha" onClick={() => nav("funcionarios", { empId: e.id })}><Icon name="eye" size={18} /></button>
                <button className="icon-btn" title="Editar" onClick={() => setForm({ emp: e })}><Icon name="edit" size={18} /></button>
              </div></td></tr>); })}</tbody>
        </table></div>
        </>}
        <div className="m-list">{pg.rows.map((e) => { const st = d.statusById[e.id]; return (
          <button key={e.id} className="m-item" onClick={() => nav("funcionarios", { empId: e.id })}>
            <Avatar name={e.nome} /><div className="grow"><b>{e.nome}</b><span>{e.matricula} · {e.cargo}</span>
              {view === "docs" ? <span>ASO {e.aso && e.aso.validade ? fmtDate(e.aso.validade) : "—"} · Recicl. {e.reciclagem && e.reciclagem.validade ? fmtDate(e.reciclagem.validade) : "—"}</span> : <span>{postoName(db, e.postoId)}</span>}</div>
            {view === "docs" ? (() => { const a = asoState(db, e, T0), r = recState(db, e, T0); const worst = [a, r].find((x) => x.tone === "red") || [a, r].find((x) => x.tone === "yellow") || a; return <Pill tone={worst.tone}>{worst.tone === "red" ? "Vencido" : worst.tone === "yellow" ? "A vencer" : worst.short || worst.label}</Pill>; })() : <Pill tone={STATUS_TONE[st]}>{st}</Pill>}</button>); })}</div>
        <Pager pg={pg} /></>)}
    </div>
    {form && <EmployeeForm emp={form.emp} onClose={() => setForm(null)} onSaved={(id, isNew) => { setForm(null); if (isNew) nav("funcionarios", { empId: id }); }} />}
  </>);
}

export const DocPill = ({ st }) => <Pill tone={st.tone}>{st.label}</Pill>;

export function EmployeeForm({ emp, onClose, onSaved }) {
  const { db, update, toast, T } = useApp();
  const isNew = !emp;
  const nextCad = Math.max(1000, ...db.employees.map((e) => Number(e.cadastro) || 0)) + 1;
  const docInit = (e) => ({ asoNumero: (e && e.aso && e.aso.numero) || "", asoEmissao: (e && e.aso && e.aso.emissao) || "", asoValidade: (e && e.aso && e.aso.validade) || "", recNumero: (e && e.reciclagem && e.reciclagem.numero) || "", recRealizacao: (e && e.reciclagem && e.reciclagem.realizacao) || "", recValidade: (e && e.reciclagem && e.reciclagem.validade) || "" });
  const f = useForm(emp ? { ...emp, ...docInit(emp), situacao: emp.arquivado ? "Desligado" : emp.situacao === "Férias" ? "Ativo" : emp.situacao } : { ...docInit(null),
    nome: "", cadastro: String(nextCad), matricula: "", cpf: "", telefone: "", email: "", cargo: "Vigilante", postoId: "", jornadaId: db.settings.jornadaPadrao || "",
    admissao: T, situacao: "Ativo", afastMotivo: "", afastInicio: "", afastFim: "", desligamento: "", obs: "",
  });
  const { v, err, set } = f;
  const save = () => {
    const e = {};
    const nome = v.nome.trim().replace(/\s+/g, " ");
    if (nome.split(" ").length < 2) e.nome = "Informe o nome completo.";
    if (!String(v.cadastro).trim()) e.cadastro = "Informe o número de cadastro.";
    else if (db.employees.some((x) => x.id !== (emp && emp.id) && String(x.cadastro) === String(v.cadastro).trim())) e.cadastro = "Número de cadastro já utilizado.";
    const mat = v.matricula.trim().toUpperCase();
    if (!mat) e.matricula = "Informe a matrícula.";
    else { const dup = db.employees.find((x) => x.id !== (emp && emp.id) && x.matricula.trim().toUpperCase() === mat); if (dup) e.matricula = `Matrícula já cadastrada para ${dup.nome}${dup.arquivado ? " (arquivado)" : ""}.`; }
    if (v.cpf && !validCPF(v.cpf)) e.cpf = "CPF inválido.";
    else if (v.cpf && db.employees.some((x) => x.id !== (emp && emp.id) && onlyDigits(x.cpf) === onlyDigits(v.cpf))) e.cpf = "CPF já cadastrado.";
    if (v.telefone && onlyDigits(v.telefone).length < 10) e.telefone = "Telefone incompleto.";
    if (v.email && !validEmail(v.email)) e.email = "E-mail inválido.";
    if (!v.cargo.trim()) e.cargo = "Informe o cargo.";
    if (!v.admissao) e.admissao = "Informe a data de admissão.";
    if (v.situacao === "Afastado" && !v.afastInicio) e.afastInicio = "Informe o início do afastamento.";
    if (v.situacao === "Afastado" && v.afastFim && v.afastFim < v.afastInicio) e.afastFim = "O retorno deve ser após o início.";
    if (v.situacao === "Desligado" && !v.desligamento) e.desligamento = "Informe a data de desligamento.";
    if (v.asoEmissao && v.asoValidade && v.asoValidade <= v.asoEmissao) e.asoValidade = "A validade deve ser posterior à emissão.";
    if ((v.asoNumero || v.asoEmissao) && !v.asoValidade) e.asoValidade = "Informe a validade do ASO.";
    if (v.recRealizacao && v.recValidade && v.recValidade <= v.recRealizacao) e.recValidade = "A validade deve ser posterior à realização.";
    if ((v.recNumero || v.recRealizacao) && !v.recValidade) e.recValidade = "Informe a validade do exame.";
    if (Object.keys(e).length) { f.setErr(e); toast("Verifique os campos destacados.", "error"); return; }
    const { asoNumero, asoEmissao, asoValidade, recNumero, recRealizacao, recValidade, ...rest } = v;
    const data = { ...rest, nome, matricula: mat, cadastro: Number(v.cadastro), arquivado: v.situacao === "Desligado",
      aso: { numero: asoNumero.trim(), emissao: asoEmissao, validade: asoValidade }, reciclagem: { numero: recNumero.trim(), realizacao: recRealizacao, validade: recValidade } };
    if (data.situacao !== "Afastado") Object.assign(data, { afastMotivo: "", afastInicio: "", afastFim: "" });
    if (data.situacao !== "Desligado") data.desligamento = "";
    let id = emp && emp.id;
    if (isNew) {
      id = uid("e");
      update((db) => ({ ...db, employees: [...db.employees, { ...data, id, turno: "", historico: [{ data: T, texto: `Cadastro criado (admissão em ${fmtDate(data.admissao)})` }] }] }), ["funcionario", `Funcionário ${nome} cadastrado`]);
      toast(`${nome} cadastrado com sucesso.`, "success");
    } else {
      const labels = { nome: "nome", cadastro: "nº de cadastro", matricula: "matrícula", cpf: "CPF", telefone: "telefone", email: "e-mail", cargo: "cargo", postoId: "posto", jornadaId: "jornada", admissao: "admissão", situacao: "situação", obs: "observações", afastInicio: "afastamento", afastFim: "retorno previsto", afastMotivo: "motivo do afastamento", desligamento: "desligamento" };
      const changed = Object.keys(labels).filter((k) => String(emp[k] || "") !== String(data[k] || ""));
      const hist = [];
      const ea = emp.aso || {}, er = emp.reciclagem || {};
      if (ea.numero !== data.aso.numero || ea.emissao !== data.aso.emissao || ea.validade !== data.aso.validade) { changed.push("aso"); labels.aso = "ASO"; hist.push({ data: T, texto: `ASO atualizado: nº ${data.aso.numero || "—"}, validade ${fmtDate(data.aso.validade)}` }); }
      if (er.numero !== data.reciclagem.numero || er.realizacao !== data.reciclagem.realizacao || er.validade !== data.reciclagem.validade) { changed.push("reciclagem"); labels.reciclagem = "exame de reciclagem"; hist.push({ data: T, texto: `Exame de reciclagem atualizado: ${data.reciclagem.numero || "—"}, validade ${fmtDate(data.reciclagem.validade)}` }); }
      if (changed.length) hist.push({ data: T, texto: `Cadastro atualizado: ${changed.map((k) => labels[k]).join(", ")}` });
      if (emp.situacao !== data.situacao || emp.arquivado !== data.arquivado) hist.push({ data: T, texto: `Situação alterada para ${data.situacao}${data.situacao === "Afastado" && data.afastMotivo ? ` (${data.afastMotivo})` : ""}` });
      update((db) => ({ ...db, employees: db.employees.map((x) => (x.id === id ? { ...x, ...data, historico: [...(x.historico || []), ...hist] } : x)) }), changed.length ? ["funcionario", `Cadastro de ${nome} atualizado`] : null);
      toast(changed.length ? "Alterações salvas." : "Nenhuma alteração realizada.", changed.length ? "success" : "info");
    }
    onSaved && onSaved(id, isNew);
  };
  return (
    <Modal size="lg" title={isNew ? "Cadastrar funcionário" : `Editar — ${emp.nome}`} onClose={onClose} footer={<>
      <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
      <button className="btn btn-primary" onClick={save}><Icon name="check" size={16} />{isNew ? "Cadastrar" : "Salvar alterações"}</button></>}>
      <div className="form-grid">
        <div className="form-section">Identificação</div>
        <Field label="Nome completo" req error={err.nome} full><input className={`input ${err.nome ? "err" : ""}`} value={v.nome} onChange={set("nome")} autoFocus placeholder="Ex.: Maria da Silva Santos" /></Field>
        <Field label="Número de cadastro" req error={err.cadastro} hint="Sugerido automaticamente"><input className={`input ${err.cadastro ? "err" : ""}`} inputMode="numeric" value={v.cadastro} onChange={(e) => set("cadastro")(onlyDigits(e.target.value))} /></Field>
        <Field label="Matrícula / registro" req error={err.matricula} hint="Não pode se repetir"><input className={`input ${err.matricula ? "err" : ""}`} value={v.matricula} onChange={set("matricula")} placeholder="Ex.: VG-2300" /></Field>
        <Field label="CPF" error={err.cpf}><input className={`input ${err.cpf ? "err" : ""}`} inputMode="numeric" value={v.cpf} onChange={(e) => set("cpf")(maskCPF(e.target.value))} placeholder="000.000.000-00" /></Field>
        <Field label="Data de admissão" req error={err.admissao}><input type="date" className={`input ${err.admissao ? "err" : ""}`} value={v.admissao} onChange={set("admissao")} /></Field>
        <div className="form-section">Contato</div>
        <Field label="Telefone" error={err.telefone}><input className={`input ${err.telefone ? "err" : ""}`} inputMode="tel" value={v.telefone} onChange={(e) => set("telefone")(maskPhone(e.target.value))} placeholder="(00) 00000-0000" /></Field>
        <Field label="E-mail" error={err.email}><input type="email" className={`input ${err.email ? "err" : ""}`} value={v.email} onChange={set("email")} placeholder="nome@email.com" /></Field>
        <div className="form-section">Função e lotação</div>
        <Field label="Cargo ou função" req error={err.cargo}><input className={`input ${err.cargo ? "err" : ""}`} list="cargos" value={v.cargo} onChange={set("cargo")} />
          <datalist id="cargos">{[...new Set([...CARGOS, ...db.employees.map((e) => e.cargo)])].map((c) => <option key={c} value={c} />)}</datalist></Field>
        <Field label="Posto de trabalho"><PostoSelect value={v.postoId} onChange={set("postoId")} allLabel="Não definido" /></Field>
        <Field label="Jornada de referência" hint="Usada no cálculo de horas extras"><select className="select" value={v.jornadaId} onChange={set("jornadaId")}>
          <option value="">Sem jornada de referência</option>{db.settings.jornadas.map((j) => <option key={j.id} value={j.id}>{j.nome}</option>)}</select></Field>
        <Field label="Situação" hint="“Férias” é definida automaticamente pelo módulo Férias"><select className="select" value={v.situacao} onChange={set("situacao")}>
          <option>Ativo</option><option>Afastado</option><option>Desligado</option></select></Field>
        {v.situacao === "Afastado" && (<>
          <Field label="Motivo do afastamento"><input className="input" list="motivos" value={v.afastMotivo} onChange={set("afastMotivo")} placeholder="Ex.: Licença médica" />
            <datalist id="motivos"><option value="Licença médica" /><option value="Licença-maternidade" /><option value="Licença-paternidade" /><option value="Acidente de trabalho" /><option value="Afastamento INSS" /></datalist></Field>
          <Field label="Início do afastamento" req error={err.afastInicio}><input type="date" className={`input ${err.afastInicio ? "err" : ""}`} value={v.afastInicio} onChange={set("afastInicio")} /></Field>
          <Field label="Previsão de retorno" error={err.afastFim} hint="Deixe em branco se indefinido"><input type="date" className={`input ${err.afastFim ? "err" : ""}`} value={v.afastFim} onChange={set("afastFim")} /></Field>
        </>)}
        {v.situacao === "Desligado" && <Field label="Data de desligamento" req error={err.desligamento} hint="O funcionário será arquivado e o histórico preservado"><input type="date" className={`input ${err.desligamento ? "err" : ""}`} value={v.desligamento} onChange={set("desligamento")} /></Field>}
        <div className="form-section">Documentação e exames</div>
        <div className="full small muted" style={{ marginTop: -6 }}>O número e a validade são campos separados. A situação é calculada automaticamente.</div>
        <Field label="Número do ASO"><input className="input" value={v.asoNumero} onChange={set("asoNumero")} placeholder="Ex.: ASO-5120" /></Field>
        <Field label="Situação do ASO"><div className="input" style={{ background: "var(--surface-2)" }}><DocPill st={docState(v.asoValidade, db.settings.asoAlertDays ?? 30, T)} /></div></Field>
        <Field label="Data de realização / emissão do ASO"><input type="date" className="input" value={v.asoEmissao} onChange={(e) => { const val = e.target.value; f.setV((p) => ({ ...p, asoEmissao: val, asoValidade: p.asoValidade || (val ? addYears(val, 1) : "") })); }} /></Field>
        <Field label="Validade do ASO" error={err.asoValidade}><input type="date" className={`input ${err.asoValidade ? "err" : ""}`} value={v.asoValidade} onChange={set("asoValidade")} /></Field>
        <Field label="Nº / identificação do exame de reciclagem"><input className="input" value={v.recNumero} onChange={set("recNumero")} placeholder="Ex.: REC-7400" /></Field>
        <Field label="Situação da reciclagem"><div className="input" style={{ background: "var(--surface-2)" }}><DocPill st={fem(docState(v.recValidade, db.settings.recAlertDays ?? 60, T))} /></div></Field>
        <Field label="Data de realização da reciclagem"><input type="date" className="input" value={v.recRealizacao} onChange={set("recRealizacao")} /></Field>
        <Field label="Validade da reciclagem" error={err.recValidade}><input type="date" className={`input ${err.recValidade ? "err" : ""}`} value={v.recValidade} onChange={set("recValidade")} /></Field>
        <Field label="Observações" full><textarea className="textarea" value={v.obs} onChange={set("obs")} /></Field>
      </div>
    </Modal>
  );
}

/* Ações de arquivamento/exclusão reutilizáveis */
export function useEmployeeActions() {
  const { db, update, toast, confirm, nav, T } = useApp();
  const archive = async (emp) => {
    const ok = await confirm({ title: "Arquivar funcionário", message: <>Arquivar <b>{emp.nome}</b>? A situação passará para <b>Desligado</b>, ele sairá dos indicadores e das listas de seleção, e todo o histórico será preservado.</>, confirmLabel: "Arquivar" });
    if (!ok) return;
    update((db) => ({ ...db, employees: db.employees.map((e) => e.id === emp.id ? { ...e, arquivado: true, situacao: "Desligado", desligamento: e.desligamento || T, historico: [...(e.historico || []), { data: T, texto: "Funcionário arquivado (desligado)" }] } : e) }), ["funcionario", `${emp.nome} arquivado`]);
    toast(`${emp.nome} foi arquivado.`, "success");
  };
  const restore = async (emp) => {
    update((db) => ({ ...db, employees: db.employees.map((e) => e.id === emp.id ? { ...e, arquivado: false, situacao: "Ativo", desligamento: "", historico: [...(e.historico || []), { data: T, texto: "Funcionário reativado" }] } : e) }), ["funcionario", `${emp.nome} reativado`]);
    toast(`${emp.nome} foi reativado.`, "success");
  };
  const remove = async (emp) => {
    const links = { escalas: db.schedules.filter((s) => s.empId === emp.id).length, registros: db.records.filter((s) => s.empId === emp.id).length, ferias: db.vacations.filter((s) => s.empId === emp.id).length, cnv: db.cnvs.filter((s) => s.empId === emp.id).length, nft: db.nft.filter((s) => s.empId === emp.id).length };
    const total = Object.values(links).reduce((a, b) => a + b, 0);
    const res = await confirm({
      title: "Excluir funcionário", danger: true, confirmLabel: "Excluir definitivamente", altLabel: !emp.arquivado && total ? "Arquivar em vez disso" : null, typeToConfirm: total ? "EXCLUIR" : null,
      message: <>Excluir <b>{emp.nome}</b> permanentemente?{total > 0 && <><br /><br />Existem registros vinculados que também serão apagados: {links.escalas} escala(s), {links.registros} registro(s) de ponto, {links.ferias} férias, {links.cnv} CNV e {links.nft} registro(s) {db.settings.nft.nome}. <b>Recomendamos arquivar</b> para preservar o histórico.</>}</>,
    });
    if (res === "alt") return archive(emp);
    if (res !== true) return;
    update((db) => ({ ...db, employees: db.employees.filter((e) => e.id !== emp.id), schedules: db.schedules.filter((s) => s.empId !== emp.id), records: db.records.filter((s) => s.empId !== emp.id), vacations: db.vacations.filter((s) => s.empId !== emp.id), cnvs: db.cnvs.filter((s) => s.empId !== emp.id), nft: db.nft.filter((s) => s.empId !== emp.id) }), ["funcionario", `Funcionário ${emp.nome} excluído`]);
    toast(`${emp.nome} foi excluído.`, "success"); nav("funcionarios");
  };
  return { archive, restore, remove };
}

export function EmployeeFicha({ emp, tab: initialTab, onBack }) {
  const { db, d, T, nowAbs, nav } = useApp();
  const [tab, setTab] = useState(initialTab || "dados");
  const [edit, setEdit] = useState(false);
  const [sched, setSched] = useState(null);
  const [cnvForm, setCnvForm] = useState(null);
  const acts = useEmployeeActions();
  const st = d.statusById[emp.id];
  const pend = emp.arquivado ? [] : pendencias(db, emp, T);
  const j = jornadaOf(db, emp);
  const cnv = currentCnv(db, emp.id); const cst = cnvState(db, cnv, T);
  const scheds = sortBy(db.schedules.filter((s) => s.empId === emp.id), (s) => schedAbs(s)[0]);
  const upcoming = scheds.filter((s) => schedAbs(s)[1] > nowAbs).slice(0, 15);
  const past = scheds.filter((s) => schedAbs(s)[1] <= nowAbs).reverse().slice(0, 10);
  const recs = sortBy(db.records.filter((r) => r.empId === emp.id), (r) => r.data + r.entrada, -1);
  const mRecs = recs.filter((r) => r.data >= monthStart(T));
  const mTot = mRecs.reduce((a, r) => { const c = calcRecord(db, r); if (!c.aberto) { a.t += c.trabalhado; a.e += c.extra; a.n++; } return a; }, { t: 0, e: 0, n: 0 });
  const periods = vacationPeriods(db, emp, T).reverse();
  const nfts = sortBy(db.nft.filter((n) => n.empId === emp.id), (n) => n.data + n.hora, -1);
  const history = sortBy([
    ...(emp.historico || []).map((h) => ({ ...h, ic: "person" })),
    ...(cnv ? (cnv.historico || []).map((h) => ({ ...h, ic: "badge" })) : []),
    ...db.vacations.filter((v) => v.empId === emp.id).map((v) => ({ data: v.criadoEm || v.inicio, texto: `Férias registradas: ${fmtDate(v.inicio)} a ${fmtDate(addDays(v.retorno, -1))} (${v.dias} dias)`, ic: "beach" })),
    ...nfts.map((n) => ({ data: n.data, texto: `${db.settings.nft.nome} ${n.numero} registrado`, ic: "doc" })),
  ], (h) => h.data, -1);
  const aSt = asoState(db, emp, T), rSt = recState(db, emp, T);
  const po = postoOf(db, emp.postoId);
  const tabs = [["dados", "Dados"], ["docs", "ASO e reciclagem"], ["escalas", `Escalas (${upcoming.length})`], ["horas", "Horas"], ["ferias", "Férias"], ["cnv", "CNV"], ["nft", db.settings.nft.nome], ["historico", "Histórico"]];
  return (<>
    <div><button className="link-btn flex" onClick={onBack}><Icon name="chevL" size={18} />Voltar para Funcionários</button></div>
    <div className="card">
      <div className="ficha-head">
        <Avatar name={emp.nome} />
        <div style={{ flex: 1, minWidth: 200 }}>
          <h2 style={{ fontSize: 20 }}>{emp.nome}</h2>
          <div className="muted small">{emp.cargo} · Matrícula {emp.matricula} · Cadastro nº {emp.cadastro}</div>
          <div className="flex" style={{ marginTop: 6, flexWrap: "wrap" }}><Pill tone={STATUS_TONE[st]}>{st}</Pill>{/vigilante/i.test(emp.cargo) && <Pill tone={cst.tone}>CNV: {cst.label}</Pill>}<Pill tone={aSt.tone}>ASO: {aSt.short || aSt.label}</Pill>{rSt.key !== "na" && <Pill tone={rSt.tone}>Reciclagem: {rSt.short || rSt.label}</Pill>}{emp.arquivado && <span className="tag">Arquivado</span>}</div>
        </div>
        <div className="page-actions">
          <button className="btn btn-ghost" onClick={() => setEdit(true)}><Icon name="edit" size={16} />Editar</button>
          {emp.arquivado ? <button className="btn btn-ghost" onClick={() => acts.restore(emp)}><Icon name="unarchive" size={16} />Reativar</button>
            : <button className="btn btn-ghost" onClick={() => acts.archive(emp)}><Icon name="archive" size={16} />Arquivar</button>}
          <button className="btn btn-danger" onClick={() => acts.remove(emp)}><Icon name="trash" size={16} />Excluir</button>
        </div>
      </div>
      {pend.length > 0 && <div style={{ padding: "0 18px 14px" }}><div className="conflict-box"><Icon name="warn" size={18} style={{ color: "var(--yellow)" }} /><div><b>Pendências de cadastro:</b> {pend.join(" · ")}</div></div></div>}
      <div className="ficha-tabs">{tabs.map(([k, l]) => <button key={k} className={`ftab ${tab === k ? "active" : ""}`} onClick={() => setTab(k)}>{l}</button>)}</div>
      <div className="card-body" style={{ paddingTop: 16 }}>
        {tab === "dados" && (<dl className="kv">
          <dt>Nome completo</dt><dd>{emp.nome}</dd><dt>Nº de cadastro</dt><dd>{emp.cadastro}</dd><dt>Matrícula</dt><dd>{emp.matricula}</dd>
          <dt>CPF</dt><dd>{emp.cpf || "—"}</dd><dt>Telefone</dt><dd>{emp.telefone || "—"}</dd><dt>E-mail</dt><dd>{emp.email || "—"}</dd>
          <dt>Cargo / função</dt><dd>{emp.cargo}</dd><dt>Posto de trabalho</dt><dd>{po ? <button className="link-btn" onClick={() => nav("postos", { postoId: po.id })}>{po.codigo} · {po.nome}</button> : "—"}{po && <div className="muted small">Centro de custo {po.centroCusto || "—"}</div>}</dd>
          <dt>Jornada de referência</dt><dd>{j ? j.nome : "Não definida (sem cálculo de extras)"}</dd>
          <dt>Admissão</dt><dd>{fmtDate(emp.admissao)} <span className="muted">({(() => { const dd = diffDays(emp.admissao, T); const a = Math.floor(dd / 365.25); if (dd < 0) return "admissão futura"; if (a < 1) { const m = Math.floor(dd / 30.4); return m < 1 ? "menos de 1 mês de empresa" : `${m} ${m === 1 ? "mês" : "meses"} de empresa`; } return `${a} ${a === 1 ? "ano" : "anos"} de empresa`; })()})</span></dd>
          <dt>Situação</dt><dd>{st}{st === "Afastado" && ` — ${emp.afastMotivo || "sem motivo informado"} desde ${fmtDate(emp.afastInicio)}${emp.afastFim ? `, retorno previsto ${fmtDate(emp.afastFim)}` : ""}`}{st === "Férias" && (() => { const v = vacationOn(db, emp.id, T); return v ? ` — retorno em ${fmtDate(v.retorno)}` : ""; })()}{emp.desligamento && ` — desligado em ${fmtDate(emp.desligamento)}`}</dd>
          <dt>Observações</dt><dd>{emp.obs || "—"}</dd>
        </dl>)}
        {tab === "docs" && (<>
          <div className="stat-row" style={{ gridTemplateColumns: "repeat(2,1fr)" }}>
            {[["ASO", emp.aso || {}, aSt, "emissao", "Realização / emissão", db.settings.asoAlertDays ?? 30], ["Exame de reciclagem", emp.reciclagem || {}, rSt, "realizacao", "Realização", db.settings.recAlertDays ?? 60]].map(([lbl, doc, st, dk, dl, ad]) => (
              <div key={lbl} className="hstat" style={{ borderLeft: `4px solid var(--${st.tone === "red" ? "redt" : st.tone === "yellow" ? "yellow" : st.tone === "green" ? "green" : "border"})` }}>
                <div className="flex" style={{ justifyContent: "space-between" }}><b style={{ fontSize: 15 }}>{lbl}</b><Pill tone={st.tone}>{st.label}</Pill></div>
                <dl className="kv mt" style={{ gridTemplateColumns: "130px 1fr" }}><dt>Número</dt><dd>{doc.numero || "—"}</dd><dt>{dl}</dt><dd>{fmtDate(doc[dk])}</dd><dt>Validade</dt><dd><b>{fmtDate(doc.validade)}</b></dd></dl>
                <div className="muted small mt">Alerta com {ad} dias de antecedência</div>
              </div>))}
          </div>
          <div className="mt"><button className="btn btn-ghost btn-sm" onClick={() => setEdit(true)}><Icon name="edit" size={15} />Atualizar documentos</button></div>
        </>)}
        {tab === "escalas" && (<>
          <div className="flex" style={{ justifyContent: "space-between", marginBottom: 10 }}><b>Próximas escalas</b>{!emp.arquivado && <button className="btn btn-primary btn-sm" onClick={() => setSched({ empId: emp.id, postoId: emp.postoId })}><Icon name="plus" size={15} />Nova escala</button>}</div>
          {upcoming.length === 0 ? <Empty icon="calendar" title="Sem escalas futuras" /> : upcoming.map((s) => { const ss = schedStatus(db, s, nowAbs, d.conflicts.ids); return (
            <button key={s.id} className="list-row" style={{ width: "100%", textAlign: "left" }} onClick={() => setSched(s)}>
              <div style={{ width: 70 }}><b>{fmtShort(s.data)}</b><div className="muted small">{wdName(s.data)}</div></div>
              <div style={{ flex: 1 }}>{s.entrada}–{s.saida}<div className="muted small">{postoName(db, s.postoId)}</div></div><Pill tone={ss.tone}>{ss.label}</Pill></button>); })}
          {past.length > 0 && <><b style={{ display: "block", marginTop: 16, marginBottom: 6 }}>Últimas realizadas</b>
            {past.map((s) => <div key={s.id} className="list-row small"><span style={{ width: 70 }}>{fmtShort(s.data)}</span><span style={{ flex: 1 }}>{s.entrada}–{s.saida} · {postoName(db, s.postoId)}</span></div>)}</>}
        </>)}
        {tab === "horas" && (<>
          <div className="hours-stats"><div className="hstat"><span>Trabalhadas no mês</span><b>{fmtDur(mTot.t)}</b></div><div className="hstat"><span>Extras no mês</span><b style={{ color: "var(--red)" }}>{fmtDur(mTot.e)}</b></div><div className="hstat"><span>Registros no mês</span><b>{mTot.n}</b></div></div>
          {recs.length === 0 ? <Empty icon="clock" title="Sem registros de ponto" /> : recs.slice(0, 12).map((r) => { const c = calcRecord(db, r); return (
            <div key={r.id} className="list-row small"><span style={{ width: 70 }}><b>{fmtShort(r.data)}</b></span><span style={{ flex: 1 }}>{r.entrada}–{r.saida || "em aberto"} · intervalo {fmtDur(c.intervalo)}</span>
              <span className="right"><b>{c.aberto ? "—" : fmtDur(c.trabalhado)}</b>{c.extra > 0 && <div style={{ color: "var(--red)" }}>+{fmtDur(c.extra)}</div>}</span></div>); })}
          <div className="mt right"><button className="link-btn" onClick={() => nav("horas", { empId: emp.id })}>Abrir no controle de jornada →</button></div>
        </>)}
        {tab === "ferias" && (<>
          {periods.length === 0 ? <Empty icon="beach" title="Nenhum período aquisitivo" text="Admissão recente ou anterior ao controle configurado." /> : periods.map((p) => (
            <div key={p.aqInicio} className="list-row small" style={{ flexWrap: "wrap" }}>
              <div style={{ flex: "1 1 220px" }}><b>Período aquisitivo {p.n}</b><div className="muted">{fmtDate(p.aqInicio)} a {fmtDate(p.aqFim)} · conceder até {fmtDate(p.limite)}</div></div>
              <div style={{ flex: "1 1 160px" }}>{p.rec ? <>Férias: {fmtDate(p.rec.inicio)} → retorno {fmtDate(p.rec.retorno)}</> : <span className="muted">Sem férias registradas</span>}</div>
              <Pill tone={p.st.tone}>{p.st.label}</Pill></div>))}
          <div className="mt right"><button className="link-btn" onClick={() => nav("ferias", { empId: emp.id })}>Gerenciar no Controle de Férias →</button></div>
        </>)}
        {tab === "cnv" && (<>
          {!cnv ? <Empty icon="badge" title="CNV não cadastrada" action={<button className="btn btn-primary btn-sm" onClick={() => setCnvForm({ empId: emp.id })}><Icon name="plus" size={15} />Cadastrar CNV</button>} /> : (<>
            <dl className="kv"><dt>Número</dt><dd>{cnv.numero}</dd><dt>Emissão</dt><dd>{fmtDate(cnv.emissao)}</dd><dt>Validade</dt><dd>{fmtDate(cnv.validade)} <Pill tone={cst.tone}>{cst.label}</Pill></dd><dt>Situação</dt><dd>{cnv.situacao}</dd><dt>Observações</dt><dd>{cnv.obs || "—"}</dd></dl>
            <div className="mt flex"><button className="btn btn-ghost btn-sm" onClick={() => setCnvForm(cnv)}><Icon name="edit" size={15} />Editar / atualizar validade</button></div>
            {cnv.historico && cnv.historico.length > 0 && <><b style={{ display: "block", marginTop: 16 }}>Histórico da CNV</b>{[...cnv.historico].reverse().map((h, i) => <div key={i} className="list-row small"><span style={{ width: 90 }}>{fmtDate(h.data)}</span><span>{h.texto}</span></div>)}</>}
          </>)}
        </>)}
        {tab === "nft" && (nfts.length === 0 ? <Empty icon="doc" title={`Nenhum registro ${db.settings.nft.nome}`} action={<button className="btn btn-ghost btn-sm" onClick={() => nav("nft")}>Abrir módulo</button>} /> : nfts.map((n) => (
          <div key={n.id} className="list-row small"><span style={{ width: 90 }}><b>{n.numero}</b></span><span style={{ flex: 1 }}>{fmtDate(n.data)} {n.hora} · {n.descricao}</span><span className="tag">{n.status}</span></div>)))}
        {tab === "historico" && (history.length === 0 ? <Empty title="Sem histórico" /> : <div className="timeline">{history.map((h, i) => (
          <div key={i} className="tl-item"><span className="alert-ico" style={{ ...toneStyle("blue"), width: 28, height: 28 }}><Icon name={h.ic} size={15} /></span><div><div>{h.texto}</div><div className="muted small">{fmtDate(h.data)}</div></div></div>))}</div>)}
      </div>
    </div>
    {edit && <EmployeeForm emp={emp} onClose={() => setEdit(false)} onSaved={() => setEdit(false)} />}
    {sched && <ScheduleForm initial={sched} onClose={() => setSched(null)} />}
    {cnvForm && <CnvForm initial={cnvForm} onClose={() => setCnvForm(null)} />}
  </>);
}

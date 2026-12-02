import { useState, useMemo } from "react";
import { Icon } from "../../lib/icons";
import { addYears, diffDays, fmtDate, norm, relDays, sortBy, uid } from "../../lib/utils";
import { cnvState, empName } from "../../lib/rules";
import { Avatar, EmpSelect, Empty, Field, Modal, PageHead, Pager, Pill, SearchInput, StatCard, useApp, useForm, usePaged } from "../../components/ui";

/* =====================================================================
   CONTROLE DE CNV (Carteira Nacional de Vigilante)
   ===================================================================== */
export function CnvPage() {
  const { db, T, confirm, update, toast } = useApp();
  const [q, setQ] = useState("");
  const [f, setF] = useState("");
  const [form, setForm] = useState(null);
  const [renew, setRenew] = useState(null);
  const [hist, setHist] = useState(null);
  const tiers = [...db.settings.cnvAlertDays].sort((a, b) => a - b);
  const rows = useMemo(() => {
    const withCnv = db.cnvs.map((c) => ({ c, emp: db.employees.find((e) => e.id === c.empId), st: cnvState(db, c, T) })).filter((x) => x.emp);
    const sem = db.employees.filter((e) => !e.arquivado && /vigilante/i.test(e.cargo) && !db.cnvs.some((c) => c.empId === e.id)).map((emp) => ({ c: null, emp, st: cnvState(db, null, T) }));
    return [...withCnv, ...sem];
  }, [db, T]);
  const activeRows = rows.filter((r) => !r.emp.arquivado);
  const c = (k, tier) => activeRows.filter((r) => r.st.key === k && (tier == null || r.st.dias <= tier)).length;
  const list = useMemo(() => {
    const nq = norm(q).trim();
    let l = rows.filter((r) => (!nq || norm(r.emp.nome).includes(nq) || norm(r.emp.matricula).includes(nq) || (r.c && norm(r.c.numero).includes(nq))));
    if (f === "arquivados") l = l.filter((r) => r.emp.arquivado); else l = l.filter((r) => !r.emp.arquivado);
    if (f.startsWith("ate")) { const t = Number(f.slice(3)); l = l.filter((r) => r.st.key === "proxima" && r.st.dias <= t); }
    else if (f && f !== "arquivados") l = l.filter((r) => r.st.key === f);
    return sortBy(l, (r) => (r.c ? r.c.validade : "0000"));
  }, [rows, q, f]);
  const pg = usePaged(list, [q, f]);
  const del = async (cnv) => {
    const ok = await confirm({ title: "Excluir CNV", danger: true, confirmLabel: "Excluir", message: <>Excluir a CNV nº <b>{cnv.numero}</b> de {empName(db, cnv.empId)}? O histórico deste documento será perdido.</> });
    if (!ok) return;
    update((db) => ({ ...db, cnvs: db.cnvs.filter((x) => x.id !== cnv.id) }), ["cnv", `CNV de ${empName(db, cnv.empId)} excluída`]);
    toast("CNV excluída.", "success");
  };
  return (<>
    <PageHead title="Controle de CNV" subtitle={`Carteira Nacional de Vigilante · alertas com ${tiers.join(", ")} dias de antecedência`}>
      <button className="btn btn-primary" onClick={() => setForm({})}><Icon name="plus" size={17} />Cadastrar CNV</button>
    </PageHead>
    <div className="mini-stats">
      <StatCard icon="check" tone="green" value={c("valida")} label="CNVs válidas" onClick={() => setF(f === "valida" ? "" : "valida")} selected={f === "valida"} />
      <StatCard icon="warn" tone="yellow" value={c("proxima")} label="Próximas do vencimento" sub={tiers.map((t) => `≤${t}d: ${c("proxima", t)}`).join(" · ")} onClick={() => setF(f === "proxima" ? "" : "proxima")} selected={f === "proxima"} />
      <StatCard icon="error" tone="red" value={c("vencida")} label="CNVs vencidas" onClick={() => setF(f === "vencida" ? "" : "vencida")} selected={f === "vencida"} />
      <StatCard icon="person" tone="gray" value={c("sem")} label="Vigilantes sem CNV" onClick={() => setF(f === "sem" ? "" : "sem")} selected={f === "sem"} />
    </div>
    <div className="card">
      <div className="toolbar">
        <SearchInput value={q} onChange={setQ} placeholder="Pesquisar por funcionário, matrícula ou nº da CNV" />
        <select className="select" style={{ width: "auto" }} value={f} onChange={(e) => setF(e.target.value)} aria-label="Filtrar por vencimento">
          <option value="">Todas as situações</option><option value="vencida">Vencidas</option>
          {tiers.map((t) => <option key={t} value={`ate${t}`}>Vencem em até {t} dias</option>)}
          <option value="valida">Válidas</option><option value="sem">Sem CNV cadastrada</option><option value="cancelada">Canceladas</option><option value="arquivados">De funcionários arquivados</option></select>
      </div>
      {list.length === 0 ? <Empty icon="badge" title="Nenhuma CNV encontrada" /> : (<>
        <div className="d-table table-wrap"><table>
          <thead><tr><th>Funcionário</th><th>Nº da CNV</th><th>Emissão</th><th>Validade</th><th>Situação</th><th>Alerta</th><th></th></tr></thead>
          <tbody>{pg.rows.map(({ c: cnv, emp, st }) => (
            <tr key={cnv ? cnv.id : "sem" + emp.id} onClick={() => setForm(cnv || { empId: emp.id })}>
              <td><b style={{ fontWeight: 600 }}>{emp.nome}</b><div className="muted small">{emp.matricula}</div></td>
              <td className="nowrap">{cnv ? cnv.numero : "—"}</td><td>{cnv ? fmtDate(cnv.emissao) : "—"}</td>
              <td className="nowrap">{cnv ? <><b>{fmtDate(cnv.validade)}</b><div className="muted small">{relDays(st.dias != null ? st.dias : diffDays(T, cnv.validade))}</div></> : "—"}</td>
              <td>{cnv ? cnv.situacao : "—"}</td><td><Pill tone={st.tone}>{st.label}</Pill></td>
              <td onClick={(e) => e.stopPropagation()}><div className="row-actions">
                {cnv ? <><button className="btn btn-ghost btn-sm" onClick={() => setRenew(cnv)}>Atualizar validade</button>
                  <button className="icon-btn" title="Histórico" onClick={() => setHist(cnv)}><Icon name="restore" size={17} /></button>
                  <button className="icon-btn" title="Editar" onClick={() => setForm(cnv)}><Icon name="edit" size={17} /></button>
                  <button className="icon-btn" title="Excluir" onClick={() => del(cnv)}><Icon name="trash" size={17} /></button></>
                  : <button className="btn btn-primary btn-sm" onClick={() => setForm({ empId: emp.id })}>Cadastrar</button>}
              </div></td></tr>))}</tbody>
        </table></div>
        <div className="m-list">{pg.rows.map(({ c: cnv, emp, st }) => (
          <button key={cnv ? cnv.id : "sem" + emp.id} className="m-item" onClick={() => (cnv ? setRenew(cnv) : setForm({ empId: emp.id }))}>
            <div className="grow"><b>{emp.nome}</b><span>{cnv ? `Nº ${cnv.numero} · validade ${fmtDate(cnv.validade)}` : "Toque para cadastrar a CNV"}</span></div><Pill tone={st.tone}>{st.label}</Pill></button>))}</div>
        <Pager pg={pg} /></>)}
    </div>
    {form && <CnvForm initial={form} onClose={() => setForm(null)} />}
    {renew && <CnvRenew cnv={renew} onClose={() => setRenew(null)} />}
    {hist && <Modal title={`Histórico — CNV ${hist.numero}`} onClose={() => setHist(null)} footer={<button className="btn btn-ghost" onClick={() => setHist(null)}>Fechar</button>}>
      <div className="muted small" style={{ marginBottom: 8 }}>{empName(db, hist.empId)}</div>
      <div className="timeline">
        {[...(hist.historico || [])].reverse().map((h, i) => <div key={i} className="tl-item"><span className="tl-dot" /><div><div>{h.texto}</div><div className="muted small">{fmtDate(h.data)}</div></div></div>)}
        <div className="tl-item"><span className="tl-dot" /><div><div>CNV emitida (nº {hist.numero})</div><div className="muted small">{fmtDate(hist.emissao)}</div></div></div>
      </div></Modal>}
  </>);
}

export function CnvForm({ initial, onClose }) {
  const { db, update, toast, T } = useApp();
  const existing = initial.id ? initial : null;
  const f = useForm(existing ? { ...existing } : { empId: initial.empId || "", numero: "", emissao: T, validade: addYears(T, 2), situacao: "Regular", obs: "" });
  const { v, err, set } = f;
  const save = () => {
    const e = {};
    if (!v.empId) e.empId = "Selecione o funcionário.";
    else if (!existing && db.cnvs.some((c) => c.empId === v.empId)) e.empId = "Este funcionário já possui CNV. Use “Atualizar validade”.";
    if (!v.numero.trim()) e.numero = "Informe o número da CNV.";
    else if (db.cnvs.some((c) => c.id !== (existing && existing.id) && norm(c.numero) === norm(v.numero.trim()))) e.numero = "Número já cadastrado.";
    if (!v.emissao) e.emissao = "Informe a emissão."; if (!v.validade) e.validade = "Informe a validade.";
    if (v.emissao && v.validade && v.validade <= v.emissao) e.validade = "A validade deve ser posterior à emissão.";
    if (Object.keys(e).length) { f.setErr(e); return; }
    const nome = empName(db, v.empId);
    if (existing) {
      const h = [...(existing.historico || [])];
      if (existing.validade !== v.validade) h.push({ data: T, texto: `Validade alterada de ${fmtDate(existing.validade)} para ${fmtDate(v.validade)}` });
      if (existing.numero !== v.numero.trim()) h.push({ data: T, texto: `Número alterado de ${existing.numero} para ${v.numero.trim()}` });
      if (existing.situacao !== v.situacao) h.push({ data: T, texto: `Situação alterada para ${v.situacao}` });
      update((db) => ({ ...db, cnvs: db.cnvs.map((c) => (c.id === existing.id ? { ...c, ...v, numero: v.numero.trim(), historico: h } : c)) }), ["cnv", `CNV de ${nome} atualizada`]);
      toast("CNV atualizada.", "success");
    } else {
      update((db) => ({ ...db, cnvs: [...db.cnvs, { ...v, numero: v.numero.trim(), id: uid("c"), historico: [{ data: T, texto: "CNV cadastrada no sistema" }] }] }), ["cnv", `CNV de ${nome} cadastrada`]);
      toast("CNV cadastrada.", "success");
    }
    onClose();
  };
  const preview = v.validade ? cnvState(db, { ...v }, T) : null;
  return (
    <Modal title={existing ? "Editar CNV" : "Cadastrar CNV"} onClose={onClose} footer={<>
      <button className="btn btn-ghost" onClick={onClose}>Cancelar</button><button className="btn btn-primary" onClick={save}><Icon name="check" size={16} />Salvar</button></>}>
      <div className="form-grid">
        <Field label="Funcionário" req error={err.empId} full>{existing ? <div className="input" style={{ background: "var(--surface-2)" }}>{empName(db, v.empId)}</div> : <EmpSelect value={v.empId} onChange={set("empId")} error={err.empId} />}</Field>
        <Field label="Número da CNV" req error={err.numero}><input className={`input ${err.numero ? "err" : ""}`} value={v.numero} onChange={set("numero")} /></Field>
        <Field label="Situação"><select className="select" value={v.situacao} onChange={set("situacao")}><option>Regular</option><option>Em renovação</option><option>Cancelada</option></select></Field>
        <Field label="Data de emissão" req error={err.emissao}><input type="date" className={`input ${err.emissao ? "err" : ""}`} value={v.emissao} onChange={set("emissao")} /></Field>
        <Field label="Data de validade" req error={err.validade} hint={preview ? `Alerta: ${preview.label}` : null}><input type="date" className={`input ${err.validade ? "err" : ""}`} value={v.validade} onChange={set("validade")} /></Field>
        <Field label="Observações" full><textarea className="textarea" value={v.obs} onChange={set("obs")} /></Field>
      </div>
    </Modal>
  );
}

export function CnvRenew({ cnv, onClose }) {
  const { db, update, toast, T } = useApp();
  const f = useForm({ numero: cnv.numero, emissao: T, validade: addYears(cnv.validade > T ? cnv.validade : T, 2), obs: "" });
  const { v, err, set } = f;
  const save = () => {
    const e = {};
    if (!v.validade || v.validade <= v.emissao) e.validade = "A nova validade deve ser posterior à emissão.";
    if (!v.numero.trim()) e.numero = "Informe o número.";
    else if (db.cnvs.some((c) => c.id !== cnv.id && norm(c.numero) === norm(v.numero.trim()))) e.numero = "Número já cadastrado.";
    if (Object.keys(e).length) { f.setErr(e); return; }
    const h = [...(cnv.historico || []), { data: T, texto: `Validade atualizada de ${fmtDate(cnv.validade)} para ${fmtDate(v.validade)}${v.numero.trim() !== cnv.numero ? ` · novo nº ${v.numero.trim()}` : ""}${v.obs ? ` · ${v.obs}` : ""}` }];
    update((db) => ({ ...db, cnvs: db.cnvs.map((c) => (c.id === cnv.id ? { ...c, numero: v.numero.trim(), emissao: v.emissao, validade: v.validade, situacao: "Regular", historico: h } : c)) }), ["cnv", `CNV de ${empName(db, cnv.empId)} atualizada (validade ${fmtDate(v.validade)})`]);
    toast("Validade da CNV atualizada.", "success"); onClose();
  };
  const st = cnvState(db, cnv, T);
  return (
    <Modal title="Atualizar validade da CNV" onClose={onClose} footer={<>
      <button className="btn btn-ghost" onClick={onClose}>Cancelar</button><button className="btn btn-primary" onClick={save}><Icon name="check" size={16} />Atualizar</button></>}>
      <div className="flex" style={{ marginBottom: 14 }}><Avatar name={empName(db, cnv.empId)} /><div><b>{empName(db, cnv.empId)}</b><div className="muted small">Validade atual {fmtDate(cnv.validade)} · <Pill tone={st.tone}>{st.label}</Pill></div></div></div>
      <div className="form-grid">
        <Field label="Número da CNV" req error={err.numero} full><input className={`input ${err.numero ? "err" : ""}`} value={v.numero} onChange={set("numero")} /></Field>
        <Field label="Nova emissão"><input type="date" className="input" value={v.emissao} onChange={set("emissao")} /></Field>
        <Field label="Nova validade" req error={err.validade}><input type="date" className={`input ${err.validade ? "err" : ""}`} value={v.validade} onChange={set("validade")} /></Field>
        <Field label="Observação" full><input className="input" value={v.obs} onChange={set("obs")} placeholder="Ex.: reciclagem concluída" /></Field>
      </div>
    </Modal>
  );
}

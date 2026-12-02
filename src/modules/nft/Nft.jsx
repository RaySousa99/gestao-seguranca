import { useState, useMemo } from "react";
import { Icon } from "../../lib/icons";
import { fmtDate, norm, nowHM, sortBy, uid } from "../../lib/utils";
import { empName } from "../../lib/rules";
import { EmpSelect, Empty, Field, Modal, PageHead, Pager, SearchInput, useApp, useForm, usePaged } from "../../components/ui";

/* =====================================================================
   CONTROLE DE NFT/NTF (estrutura configurável)
   ===================================================================== */
export function NftPage() {
  const { db, confirm, update, toast, nav } = useApp();
  const cfg = db.settings.nft;
  const [q, setQ] = useState(""); const [empId, setEmpId] = useState(""); const [st, setSt] = useState(""); const [tipo, setTipo] = useState("");
  const [range, setRange] = useState({ ini: "", fim: "" });
  const [form, setForm] = useState(null); const [view, setView] = useState(null);
  const list = useMemo(() => { const nq = norm(q).trim(); return sortBy(db.nft.filter((n) => (!empId || n.empId === empId) && (!st || n.status === st) && (!tipo || n.tipo === tipo) && (!range.ini || n.data >= range.ini) && (!range.fim || n.data <= range.fim) &&
    (!nq || norm(n.numero).includes(nq) || norm(n.descricao).includes(nq) || norm(empName(db, n.empId)).includes(nq))), (n) => n.data + n.hora, -1); }, [db, q, empId, st, tipo, range]);
  const pg = usePaged(list, [q, empId, st, tipo, range.ini, range.fim]);
  const del = async (n) => {
    const ok = await confirm({ title: `Excluir registro ${cfg.nome}`, danger: true, confirmLabel: "Excluir", message: <>Excluir o registro <b>{n.numero}</b> de {empName(db, n.empId)}?</> });
    if (!ok) return;
    update((db) => ({ ...db, nft: db.nft.filter((x) => x.id !== n.id) }), ["nft", `${cfg.nome} ${n.numero} excluído`]);
    toast("Registro excluído.", "success"); setView(null);
  };
  return (<>
    <PageHead title={`Controle de ${cfg.nome}`} subtitle={`${db.nft.length} registro(s)`}>
      <button className="btn btn-ghost" onClick={() => nav("config", { tab: "nft" })}><Icon name="settings" size={16} />Configurar estrutura</button>
      <button className="btn btn-primary" onClick={() => setForm({})}><Icon name="plus" size={17} />Novo registro</button>
    </PageHead>
    {cfg.descricao && <div className="conflict-box" style={{ borderColor: "var(--border)", background: "var(--surface)" }}><Icon name="info" size={18} style={{ color: "var(--chart)" }} /><div className="small">{cfg.descricao}</div></div>}
    <div className="card">
      <div className="toolbar">
        <SearchInput value={q} onChange={setQ} placeholder="Pesquisar número, funcionário ou descrição" />
        <div style={{ flex: "1 1 190px" }}><EmpSelect value={empId} onChange={setEmpId} allLabel="Todos os funcionários" includeArchived /></div>
        <select className="select" style={{ width: "auto" }} value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Tipo"><option value="">Todos os tipos</option>{cfg.tipos.map((t) => <option key={t}>{t}</option>)}</select>
        <select className="select" style={{ width: "auto" }} value={st} onChange={(e) => setSt(e.target.value)} aria-label="Situação"><option value="">Todas as situações</option>{cfg.situacoes.map((t) => <option key={t}>{t}</option>)}</select>
        <div className="period-bar"><input type="date" className="input" value={range.ini} onChange={(e) => setRange({ ...range, ini: e.target.value })} aria-label="De" /><span className="muted">até</span><input type="date" className="input" value={range.fim} onChange={(e) => setRange({ ...range, fim: e.target.value })} aria-label="Até" /></div>
      </div>
      {list.length === 0 ? <Empty icon="doc" title="Nenhum registro encontrado" action={<button className="btn btn-primary btn-sm" onClick={() => setForm({})}>Novo registro</button>} /> : (<>
        <div className="d-table table-wrap"><table>
          <thead><tr><th>Número</th><th>Data</th><th>Horário</th><th>Funcionário</th><th>Tipo</th><th>Situação</th><th>Descrição</th><th></th></tr></thead>
          <tbody>{pg.rows.map((n) => (<tr key={n.id} onClick={() => setView(n)}>
            <td className="nowrap"><b>{n.numero}</b></td><td>{fmtDate(n.data)}</td><td>{n.hora}</td><td className="nowrap">{empName(db, n.empId)}</td><td>{n.tipo}</td><td><span className="tag">{n.status}</span></td>
            <td className="muted" style={{ maxWidth: 260, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{n.descricao}</td>
            <td onClick={(e) => e.stopPropagation()}><div className="row-actions"><button className="icon-btn" title="Editar" onClick={() => setForm(n)}><Icon name="edit" size={17} /></button><button className="icon-btn" title="Excluir" onClick={() => del(n)}><Icon name="trash" size={17} /></button></div></td></tr>))}</tbody>
        </table></div>
        <div className="m-list">{pg.rows.map((n) => (<button key={n.id} className="m-item" onClick={() => setView(n)}><div className="grow"><b>{n.numero} · {empName(db, n.empId)}</b><span>{fmtDate(n.data)} {n.hora} · {n.tipo}</span><span>{n.descricao}</span></div><span className="tag">{n.status}</span></button>))}</div>
        <Pager pg={pg} /></>)}
    </div>
    {view && <Modal title={`${cfg.nome} ${view.numero}`} onClose={() => setView(null)} footer={<>
      <button className="btn btn-danger" style={{ marginRight: "auto" }} onClick={() => del(view)}><Icon name="trash" size={16} />Excluir</button>
      <button className="btn btn-ghost" onClick={() => setView(null)}>Fechar</button><button className="btn btn-navy" onClick={() => { setForm(view); setView(null); }}><Icon name="edit" size={16} />Editar</button></>}>
      <dl className="kv"><dt>Funcionário</dt><dd>{empName(db, view.empId)}</dd><dt>Data e horário</dt><dd>{fmtDate(view.data)} às {view.hora}</dd><dt>Tipo</dt><dd>{view.tipo}</dd><dt>Situação</dt><dd>{view.status}</dd><dt>Descrição</dt><dd>{view.descricao}</dd><dt>Observações</dt><dd>{view.obs || "—"}</dd>
        {view.historico && view.historico.length > 0 && <><dt>Histórico</dt><dd>{view.historico.map((h, i) => <div key={i} className="small">{fmtDate(h.data)} — {h.texto}</div>)}</dd></>}</dl>
    </Modal>}
    {form && <NftForm initial={form} onClose={() => setForm(null)} />}
  </>);
}

export function NftForm({ initial, onClose }) {
  const { db, update, toast, T } = useApp();
  const cfg = db.settings.nft; const ex = initial.id ? initial : null;
  const prefix = (cfg.nome.split("/")[0] || "REG").replace(/[^A-Za-z0-9]/g, "").toUpperCase() || "REG";
  const nextNum = () => { const nums = db.nft.map((n) => Number((n.numero.match(/(\d+)$/) || [])[1]) || 0); return `${prefix}-${String(Math.max(0, ...nums) + 1).padStart(4, "0")}`; };
  const f = useForm(ex ? { ...ex } : { empId: initial.empId || "", numero: nextNum(), data: T, hora: nowHM(), tipo: cfg.tipos[0] || "", status: cfg.situacoes[0] || "", descricao: "", obs: "" });
  const { v, err, set } = f;
  const save = () => {
    const e = {};
    if (!v.empId) e.empId = "Selecione o funcionário."; if (!v.numero.trim()) e.numero = "Informe o número.";
    else if (db.nft.some((n) => n.id !== (ex && ex.id) && norm(n.numero) === norm(v.numero.trim()))) e.numero = "Número já utilizado.";
    if (!v.data) e.data = "Informe a data."; if (!v.hora) e.hora = "Informe o horário."; if (!v.descricao.trim()) e.descricao = "Descreva o registro.";
    if (Object.keys(e).length) { f.setErr(e); return; }
    const data = { ...v, numero: v.numero.trim() };
    if (ex) {
      const h = [...(ex.historico || [])]; if (ex.status !== v.status) h.push({ data: T, texto: `Situação alterada de ${ex.status} para ${v.status}` }); else h.push({ data: T, texto: "Registro editado" });
      update((db) => ({ ...db, nft: db.nft.map((n) => (n.id === ex.id ? { ...data, historico: h } : n)) }), ["nft", `${cfg.nome} ${data.numero} atualizado`]); toast("Registro atualizado.", "success");
    } else { update((db) => ({ ...db, nft: [...db.nft, { ...data, id: uid("n"), historico: [] }] }), ["nft", `${cfg.nome} ${data.numero} registrado para ${empName(db, v.empId)}`]); toast("Registro criado.", "success"); }
    onClose();
  };
  return (
    <Modal size="lg" title={ex ? `Editar ${cfg.nome}` : `Novo registro ${cfg.nome}`} onClose={onClose} footer={<>
      <button className="btn btn-ghost" onClick={onClose}>Cancelar</button><button className="btn btn-primary" onClick={save}><Icon name="check" size={16} />Salvar</button></>}>
      <div className="form-grid">
        <Field label="Funcionário" req error={err.empId}><EmpSelect value={v.empId} onChange={set("empId")} error={err.empId} /></Field>
        <Field label="Número do registro" req error={err.numero}><input className={`input ${err.numero ? "err" : ""}`} value={v.numero} onChange={set("numero")} /></Field>
        <Field label="Data" req error={err.data}><input type="date" className={`input ${err.data ? "err" : ""}`} value={v.data} onChange={set("data")} /></Field>
        <Field label="Horário" req error={err.hora}><input type="time" className={`input ${err.hora ? "err" : ""}`} value={v.hora} onChange={set("hora")} /></Field>
        <Field label="Tipo" hint="Lista configurável"><select className="select" value={v.tipo} onChange={set("tipo")}>{cfg.tipos.map((t) => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Situação" hint="Lista configurável"><select className="select" value={v.status} onChange={set("status")}>{cfg.situacoes.map((t) => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Descrição" req error={err.descricao} full><textarea className={`textarea ${err.descricao ? "err" : ""}`} value={v.descricao} onChange={set("descricao")} /></Field>
        <Field label="Observações" full><textarea className="textarea" value={v.obs} onChange={set("obs")} /></Field>
      </div>
    </Modal>
  );
}

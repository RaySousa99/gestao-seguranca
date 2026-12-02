import { useState, useMemo } from "react";
import { Icon } from "../../lib/icons";
import { fmtDate, fmtShort, norm, onlyDigits, sortBy, toneStyle, uid, wdName } from "../../lib/utils";
import { STATUS_TONE, asoState, empName, recState, schedAbs, schedStatus } from "../../lib/rules";
import { Empty, Field, Modal, PageHead, Pager, Pill, SearchInput, SortTh, useApp, useForm, usePaged } from "../../components/ui";

/* =====================================================================
   POSTOS DE TRABALHO — código, centro de custo, ficha e uniformes
   ===================================================================== */
export const PECAS = ["Camisa", "Camisa manga longa", "Calça", "Jaqueta", "Gandola", "Coturno", "Sapato", "Boné", "Cinto", "Colete", "Gravata"];

export function PostosPage({ params }) {
  const { db, nav } = useApp();
  const [q, setQ] = useState("");
  const [sit, setSit] = useState("Ativo");
  const [cc, setCc] = useState("");
  const [sort, setSort] = useState({ k: "codigo", dir: 1 });
  const [form, setForm] = useState(null);
  const ficha = params.postoId && db.postos.find((p) => p.id === params.postoId);
  const ccs = [...new Set(db.postos.map((p) => p.centroCusto).filter(Boolean))].sort((a, b) => Number(a) - Number(b));
  const empCount = (id) => db.employees.filter((e) => e.postoId === id && !e.arquivado).length;
  const list = useMemo(() => {
    const nq = norm(q).trim();
    const l = db.postos.filter((p) => (!sit || p.situacao === sit) && (!cc || p.centroCusto === cc) &&
      (!nq || norm(p.nome).includes(nq) || norm(p.codigo).includes(nq) || String(p.centroCusto || "").includes(nq) || norm(p.cliente).includes(nq)));
    const key = { codigo: (p) => norm(p.codigo), nome: (p) => norm(p.nome), cc: (p) => Number(p.centroCusto) || 0, sit: (p) => p.situacao, func: (p) => empCount(p.id) }[sort.k];
    return sortBy(l, key, sort.dir);
  }, [db, q, sit, cc, sort]);
  const pg = usePaged(list, [q, sit, cc, sort.k, sort.dir]);
  if (ficha) return <PostoFicha posto={ficha} tab={params.tab} onBack={() => nav("postos")} />;
  const ativos = db.postos.filter((p) => p.situacao === "Ativo").length;
  return (<>
    <PageHead title="Postos de trabalho" subtitle={`${ativos} ativo(s) · ${db.postos.length - ativos} inativo(s)`}>
      <button className="btn btn-primary" onClick={() => setForm({})}><Icon name="plus" size={17} />Cadastrar posto</button>
    </PageHead>
    <div className="card">
      <div className="toolbar">
        <SearchInput value={q} onChange={setQ} placeholder="Pesquisar por nome, código, centro de custo ou cliente" />
        <select className="select" style={{ width: "auto" }} value={cc} onChange={(e) => setCc(e.target.value)} aria-label="Centro de custo"><option value="">Todos os centros de custo</option>{ccs.map((c) => <option key={c} value={c}>CC {c}</option>)}</select>
        <select className="select" style={{ width: "auto" }} value={sit} onChange={(e) => setSit(e.target.value)} aria-label="Situação"><option value="">Ativos e inativos</option><option value="Ativo">Somente ativos</option><option value="Inativo">Somente inativos</option></select>
      </div>
      {list.length === 0 ? <Empty icon="building" title="Nenhum posto encontrado" text="Ajuste a pesquisa ou os filtros." /> : (<>
        <div className="d-table table-wrap"><table>
          <thead><tr><SortTh label="Código" k="codigo" sort={sort} setSort={setSort} /><SortTh label="Nome do posto" k="nome" sort={sort} setSort={setSort} /><SortTh label="Centro de custo" k="cc" sort={sort} setSort={setSort} />
            <th>Cliente</th><SortTh label="Funcionários" k="func" sort={sort} setSort={setSort} /><SortTh label="Situação" k="sit" sort={sort} setSort={setSort} /><th></th></tr></thead>
          <tbody>{pg.rows.map((p) => (
            <tr key={p.id} onClick={() => nav("postos", { postoId: p.id })}>
              <td className="nowrap"><b>{p.codigo}</b></td><td><b style={{ fontWeight: 600 }}>{p.nome}</b><div className="muted small">{[p.endereco, p.cidade].filter(Boolean).join(" · ") || "—"}</div></td>
              <td className="nowrap">{p.centroCusto || "—"}</td><td className="muted">{p.cliente || "—"}</td><td>{empCount(p.id)}</td>
              <td><Pill tone={p.situacao === "Ativo" ? "green" : "gray"}>{p.situacao}</Pill></td>
              <td onClick={(e) => e.stopPropagation()}><div className="row-actions"><button className="icon-btn" title="Ver ficha" onClick={() => nav("postos", { postoId: p.id })}><Icon name="eye" size={18} /></button><button className="icon-btn" title="Editar" onClick={() => setForm(p)}><Icon name="edit" size={18} /></button></div></td></tr>))}</tbody>
        </table></div>
        <div className="m-list">{pg.rows.map((p) => (
          <button key={p.id} className="m-item" onClick={() => nav("postos", { postoId: p.id })}>
            <span className="alert-ico" style={toneStyle(p.situacao === "Ativo" ? "blue" : "gray")}><Icon name="building" size={16} /></span>
            <div className="grow"><b>{p.nome}</b><span>Código {p.codigo} · CC {p.centroCusto || "—"}</span><span>{empCount(p.id)} funcionário(s)</span></div>
            <Pill tone={p.situacao === "Ativo" ? "green" : "gray"}>{p.situacao}</Pill></button>))}</div>
        <Pager pg={pg} /></>)}
    </div>
    {form && <PostoForm initial={form} onClose={() => setForm(null)} onSaved={(id, isNew) => { setForm(null); if (isNew) nav("postos", { postoId: id }); }} />}
  </>);
}

export function PostoFicha({ posto, tab: initialTab, onBack }) {
  const { db, d, T, nowAbs, nav, update, toast, confirm } = useApp();
  const [tab, setTab] = useState(initialTab || "dados");
  const [edit, setEdit] = useState(false);
  const [uform, setUform] = useState(null);
  const emps = sortBy(db.employees.filter((e) => e.postoId === posto.id && !e.arquivado), (e) => norm(e.nome));
  const upcoming = sortBy(db.schedules.filter((s) => s.postoId === posto.id && schedAbs(s)[1] > nowAbs), (s) => schedAbs(s)[0]).slice(0, 15);
  const unif = sortBy(posto.uniformes || [], (u) => `${norm(u.peca)}-${String(u.tamanho).padStart(4, "0")}`);
  const byPeca = {}; unif.forEach((u) => { byPeca[u.peca] = (byPeca[u.peca] || 0) + (Number(u.qtd) || 0); });
  const docIssues = emps.filter((e) => ["vencido", "proximo"].includes(asoState(db, e, T).key) || ["vencido", "proximo"].includes(recState(db, e, T).key)).length;

  const toggle = async () => {
    const inativar = posto.situacao === "Ativo";
    if (inativar && !(await confirm({ title: "Inativar posto", confirmLabel: "Inativar", message: <>Inativar <b>{posto.nome}</b>? Ele deixará de aparecer nas listas de seleção de novas escalas e cadastros.{emps.length > 0 && <> Há <b>{emps.length}</b> funcionário(s) lotado(s) neste posto, que continuarão vinculados até serem transferidos.</>}</> }))) return;
    update((db) => ({ ...db, postos: db.postos.map((p) => (p.id === posto.id ? { ...p, situacao: inativar ? "Inativo" : "Ativo" } : p)) }), ["config", `Posto ${posto.codigo} ${inativar ? "inativado" : "reativado"}`]);
    toast(`Posto ${inativar ? "inativado" : "reativado"}.`, "success");
  };
  const del = async () => {
    const n = db.schedules.filter((s) => s.postoId === posto.id).length + db.employees.filter((e) => e.postoId === posto.id).length;
    if (n) return toast(`Este posto possui ${n} vínculo(s) com funcionários ou escalas. Use “Inativar” para preservar o histórico.`, "error");
    if (!(await confirm({ title: "Excluir posto", danger: true, confirmLabel: "Excluir", message: <>Excluir o posto <b>{posto.codigo} — {posto.nome}</b> e o seu controle de uniformes?</> }))) return;
    update((db) => ({ ...db, postos: db.postos.filter((x) => x.id !== posto.id) }), ["config", `Posto ${posto.codigo} excluído`]); toast("Posto excluído.", "success"); onBack();
  };
  const delU = async (u) => {
    if (!(await confirm({ title: "Remover item", danger: true, confirmLabel: "Remover", message: <>Remover <b>{u.peca} {u.tamanho}</b> do controle de uniformes deste posto?</> }))) return;
    update((db) => ({ ...db, postos: db.postos.map((p) => (p.id === posto.id ? { ...p, uniformes: (p.uniformes || []).filter((x) => x.id !== u.id) } : p)) }), ["config", `Uniforme ${u.peca} ${u.tamanho} removido de ${posto.codigo}`]);
    toast("Item removido.", "success");
  };
  const tabs = [["dados", "Dados"], ["funcionarios", `Funcionários (${emps.length})`], ["uniformes", `Uniformes (${unif.length})`], ["escalas", "Próximas escalas"]];
  return (<>
    <div><button className="link-btn flex" onClick={onBack}><Icon name="chevL" size={18} />Voltar para Postos</button></div>
    <div className="card">
      <div className="ficha-head">
        <span className="alert-ico" style={{ ...toneStyle(posto.situacao === "Ativo" ? "blue" : "gray"), width: 56, height: 56, borderRadius: 14 }}><Icon name="building" size={28} /></span>
        <div style={{ flex: 1, minWidth: 200 }}>
          <h2 style={{ fontSize: 20 }}>{posto.nome}</h2>
          <div className="muted small">Código <b style={{ color: "var(--text)" }}>{posto.codigo}</b> · Centro de custo <b style={{ color: "var(--text)" }}>{posto.centroCusto || "—"}</b> · {posto.cliente || "Sem cliente"}</div>
          <div className="flex" style={{ marginTop: 6 }}><Pill tone={posto.situacao === "Ativo" ? "green" : "gray"}>{posto.situacao}</Pill>{docIssues > 0 && <Pill tone="yellow">{docIssues} funcionário(s) com ASO/reciclagem a regularizar</Pill>}</div>
        </div>
        <div className="page-actions">
          <button className="btn btn-ghost" onClick={() => setEdit(true)}><Icon name="edit" size={16} />Editar</button>
          <button className="btn btn-ghost" onClick={toggle}><Icon name={posto.situacao === "Ativo" ? "pause" : "play"} size={16} />{posto.situacao === "Ativo" ? "Inativar" : "Reativar"}</button>
          <button className="btn btn-danger" onClick={del}><Icon name="trash" size={16} />Excluir</button>
        </div>
      </div>
      <div className="ficha-tabs">{tabs.map(([k, l]) => <button key={k} className={`ftab ${tab === k ? "active" : ""}`} onClick={() => setTab(k)}>{l}</button>)}</div>
      <div className="card-body" style={{ paddingTop: 16 }}>
        {tab === "dados" && (<dl className="kv">
          <dt>Código do posto</dt><dd><b>{posto.codigo}</b></dd><dt>Centro de custo</dt><dd>{posto.centroCusto || "—"} <span className="muted small">(identificação interna)</span></dd>
          <dt>Nome do posto</dt><dd>{posto.nome}</dd><dt>Cliente</dt><dd>{posto.cliente || "—"}</dd>
          <dt>Endereço</dt><dd>{posto.endereco || "—"}</dd><dt>Cidade/UF</dt><dd>{posto.cidade || "—"}</dd>
          <dt>Situação</dt><dd>{posto.situacao}</dd><dt>Observações</dt><dd>{posto.obs || "—"}</dd>
        </dl>)}
        {tab === "funcionarios" && (emps.length === 0 ? <Empty icon="users" title="Nenhum funcionário lotado neste posto" /> : (<>
          <div className="table-wrap"><table>
            <thead><tr><th>Funcionário</th><th>Matrícula</th><th>Situação</th><th>ASO</th><th>Reciclagem</th></tr></thead>
            <tbody>{emps.map((e) => { const a = asoState(db, e, T), r = recState(db, e, T); return (
              <tr key={e.id} onClick={() => nav("funcionarios", { empId: e.id, tab: "docs" })}>
                <td className="nowrap"><b style={{ fontWeight: 600 }}>{e.nome}</b><div className="muted small">{e.cargo}</div></td><td className="nowrap">{e.matricula}</td>
                <td><Pill tone={STATUS_TONE[d.statusById[e.id]]}>{d.statusById[e.id]}</Pill></td>
                <td className="nowrap"><Pill tone={a.tone}>{a.short || a.label}</Pill><div className="muted small">{e.aso && e.aso.validade ? fmtDate(e.aso.validade) : ""}</div></td>
                <td className="nowrap"><Pill tone={r.tone}>{r.short || r.label}</Pill><div className="muted small">{e.reciclagem && e.reciclagem.validade ? fmtDate(e.reciclagem.validade) : ""}</div></td></tr>); })}</tbody>
          </table></div></>))}
        {tab === "uniformes" && (<>
          <div className="flex" style={{ justifyContent: "space-between", marginBottom: 10, flexWrap: "wrap" }}>
            <div className="muted small">Numerações e tamanhos usados neste posto.</div>
            <button className="btn btn-primary btn-sm" onClick={() => setUform({})}><Icon name="plus" size={15} />Adicionar item</button></div>
          {Object.keys(byPeca).length > 0 && <div className="chips" style={{ marginBottom: 12 }}>{Object.entries(byPeca).map(([pc, q]) => <span key={pc} className="tag" style={{ fontSize: 12 }}>{pc}: {q} un.</span>)}</div>}
          {unif.length === 0 ? <Empty icon="list" title="Nenhum uniforme cadastrado" text="Registre as peças e numerações usadas neste posto." /> : (<div className="table-wrap"><table>
            <thead><tr><th>Peça</th><th>Numeração / tamanho</th><th className="right">Quantidade</th><th>Observações</th><th></th></tr></thead>
            <tbody>{unif.map((u) => (<tr key={u.id} onClick={() => setUform(u)}>
              <td><b style={{ fontWeight: 600 }}>{u.peca}</b></td><td>{u.tamanho}</td><td className="right">{u.qtd || "—"}</td><td className="muted small">{u.obs || "—"}</td>
              <td onClick={(e) => e.stopPropagation()}><div className="row-actions"><button className="icon-btn" title="Editar" onClick={() => setUform(u)}><Icon name="edit" size={17} /></button><button className="icon-btn" title="Remover" onClick={() => delU(u)}><Icon name="trash" size={17} /></button></div></td></tr>))}</tbody>
          </table></div>)}
        </>)}
        {tab === "escalas" && (upcoming.length === 0 ? <Empty icon="calendar" title="Sem escalas futuras neste posto" /> : <>{upcoming.map((s) => { const st = schedStatus(db, s, nowAbs, d.conflicts.ids); return (
          <div key={s.id} className="list-row small"><span style={{ width: 80 }}><b>{fmtShort(s.data)}</b> {wdName(s.data)}</span><span style={{ width: 100 }}>{s.entrada}–{s.saida}</span><span style={{ flex: 1, minWidth: 0 }}>{empName(db, s.empId)}</span><Pill tone={st.tone}>{st.label}</Pill></div>); })}
          <div className="mt right"><button className="link-btn" onClick={() => nav("escalas")}>Abrir módulo Escalas →</button></div></>)}
      </div>
    </div>
    {edit && <PostoForm initial={posto} onClose={() => setEdit(false)} onSaved={() => setEdit(false)} />}
    {uform && <UniformeForm posto={posto} initial={uform} onClose={() => setUform(null)} />}
  </>);
}

export function PostoForm({ initial, onClose, onSaved }) {
  const { db, update, toast } = useApp();
  const isNew = !initial.id;
  const nextCode = () => { let n = db.postos.length + 1, c; do { c = `PST-${String(n++).padStart(3, "0")}`; } while (db.postos.some((p) => norm(p.codigo) === norm(c))); return c; };
  const f = useForm(isNew ? { codigo: nextCode(), centroCusto: "", nome: "", cliente: "", endereco: "", cidade: "", situacao: "Ativo", obs: "" }
    : { codigo: initial.codigo || "", centroCusto: initial.centroCusto || "", nome: initial.nome, cliente: initial.cliente || "", endereco: initial.endereco || "", cidade: initial.cidade || "", situacao: initial.situacao || "Ativo", obs: initial.obs || "" });
  const { v, err, set } = f;
  const save = () => {
    const e = {};
    const codigo = v.codigo.trim().toUpperCase();
    if (!codigo) e.codigo = "Informe o código do posto.";
    else { const dup = db.postos.find((p) => p.id !== initial.id && norm(p.codigo) === norm(codigo)); if (dup) e.codigo = `Código já usado por “${dup.nome}”.`; }
    if (v.centroCusto && !/^\d+$/.test(v.centroCusto)) e.centroCusto = "Use apenas números.";
    if (!v.nome.trim()) e.nome = "Informe o nome do posto.";
    else if (db.postos.some((p) => p.id !== initial.id && norm(p.nome) === norm(v.nome.trim()))) e.nome = "Já existe um posto com este nome.";
    if (Object.keys(e).length) return f.setErr(e);
    const data = { ...v, codigo, nome: v.nome.trim(), cliente: v.cliente.trim(), endereco: v.endereco.trim(), cidade: v.cidade.trim() };
    const id = initial.id || uid("p");
    update((db) => ({ ...db, postos: isNew ? [...db.postos, { ...data, id, uniformes: [] }] : db.postos.map((x) => (x.id === id ? { ...x, ...data } : x)) }), ["config", `Posto ${codigo} — ${data.nome} ${isNew ? "cadastrado" : "alterado"}`]);
    toast(isNew ? "Posto cadastrado." : "Posto atualizado.", "success");
    onSaved ? onSaved(id, isNew) : onClose();
  };
  return (<Modal size="lg" title={isNew ? "Cadastrar posto de trabalho" : `Editar posto — ${initial.codigo}`} onClose={onClose} footer={<><button className="btn btn-ghost" onClick={onClose}>Cancelar</button><button className="btn btn-primary" onClick={save}><Icon name="check" size={16} />Salvar</button></>}>
    <div className="form-grid">
      <Field label="Código do posto" req error={err.codigo} hint="Identificação exclusiva deste posto"><input className={`input ${err.codigo ? "err" : ""}`} value={v.codigo} onChange={set("codigo")} placeholder="Ex.: PST-010" /></Field>
      <Field label="Centro de custo" error={err.centroCusto} hint="Número de identificação interna — não é valor financeiro"><input className={`input ${err.centroCusto ? "err" : ""}`} inputMode="numeric" value={v.centroCusto} onChange={(e) => set("centroCusto")(onlyDigits(e.target.value).slice(0, 12))} placeholder="Ex.: 1101" /></Field>
      <Field label="Nome do posto" req error={err.nome} full><input className={`input ${err.nome ? "err" : ""}`} value={v.nome} onChange={set("nome")} placeholder="Ex.: Condomínio Alfa – Portaria" /></Field>
      <Field label="Cliente"><input className="input" value={v.cliente} onChange={set("cliente")} /></Field>
      <Field label="Situação"><select className="select" value={v.situacao} onChange={set("situacao")}><option>Ativo</option><option>Inativo</option></select></Field>
      <Field label="Endereço / localização"><input className="input" value={v.endereco} onChange={set("endereco")} placeholder="Rua, número – bairro" /></Field>
      <Field label="Cidade/UF"><input className="input" value={v.cidade} onChange={set("cidade")} placeholder="Ex.: Campinas/SP" /></Field>
      <Field label="Observações" full><textarea className="textarea" value={v.obs} onChange={set("obs")} /></Field>
    </div></Modal>);
}

export function UniformeForm({ posto, initial, onClose }) {
  const { update, toast } = useApp();
  const isNew = !initial.id;
  const f = useForm({ peca: initial.peca || "Camisa", tamanho: initial.tamanho || "", qtd: initial.qtd != null ? String(initial.qtd) : "", obs: initial.obs || "" });
  const { v, err, set } = f;
  const save = (again) => {
    const e = {}; if (!v.peca.trim()) e.peca = "Informe a peça."; if (!String(v.tamanho).trim()) e.tamanho = "Informe a numeração ou tamanho.";
    if (v.qtd && !(Number(v.qtd) >= 0)) e.qtd = "Quantidade inválida.";
    if (Object.keys(e).length) return f.setErr(e);
    const dup = (posto.uniformes || []).find((u) => u.id !== initial.id && norm(u.peca) === norm(v.peca) && norm(u.tamanho) === norm(v.tamanho));
    if (dup) return f.setErr({ tamanho: `${v.peca} ${v.tamanho} já está cadastrado neste posto. Edite a quantidade do item existente.` });
    const item = { id: initial.id || uid("u"), peca: v.peca.trim(), tamanho: String(v.tamanho).trim().toUpperCase(), qtd: v.qtd === "" ? "" : Number(v.qtd), obs: v.obs.trim() };
    update((db) => ({ ...db, postos: db.postos.map((p) => (p.id === posto.id ? { ...p, uniformes: isNew ? [...(p.uniformes || []), item] : p.uniformes.map((u) => (u.id === item.id ? item : u)) } : p)) }), ["config", `Uniforme ${item.peca} ${item.tamanho} ${isNew ? "adicionado a" : "alterado em"} ${posto.codigo}`]);
    toast(isNew ? "Item adicionado." : "Item atualizado.", "success");
    if (again) f.setV({ peca: v.peca, tamanho: "", qtd: "", obs: "" }); else onClose();
  };
  return (<Modal title={`${isNew ? "Adicionar" : "Editar"} uniforme — ${posto.codigo}`} onClose={onClose} footer={<>
    <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
    {isNew && <button className="btn btn-ghost" onClick={() => save(true)}>Salvar e adicionar outro</button>}
    <button className="btn btn-primary" onClick={() => save(false)}><Icon name="check" size={16} />Salvar</button></>}>
    <div className="form-grid">
      <Field label="Tipo de uniforme / peça" req error={err.peca}><input className={`input ${err.peca ? "err" : ""}`} list="pecas" value={v.peca} onChange={set("peca")} /><datalist id="pecas">{PECAS.map((p) => <option key={p} value={p} />)}</datalist></Field>
      <Field label="Numeração ou tamanho" req error={err.tamanho}><input className={`input ${err.tamanho ? "err" : ""}`} value={v.tamanho} onChange={set("tamanho")} placeholder="Ex.: G, 42, 40" autoFocus /></Field>
      <Field label="Quantidade" error={err.qtd} hint="Opcional"><input type="number" min="0" className={`input ${err.qtd ? "err" : ""}`} value={v.qtd} onChange={set("qtd")} /></Field>
      <Field label="Observações" full><input className="input" value={v.obs} onChange={set("obs")} placeholder="Ex.: modelo com refletivo" /></Field>
    </div></Modal>);
}

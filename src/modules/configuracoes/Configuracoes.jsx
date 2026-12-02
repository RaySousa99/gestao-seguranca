import { useState, useEffect, useRef, useCallback } from "react";
import { Icon } from "../../lib/icons";
import { fmtDur, fromMin, nowHM, storage, toMin, uid, validEmail } from "../../lib/utils";
import { buildSeed, migrate } from "../../data/seed";
import { Avatar, Empty, Field, Modal, PageHead, Pill, Seg, Switch, copyText, saveFile, useApp, useForm } from "../../components/ui";
import { PostoForm } from "../postos/Postos";

/* =====================================================================
   CONFIGURAÇÕES
   ===================================================================== */
export function ChipEditor({ items, onChange, placeholder, numeric }) {
  const [val, setVal] = useState("");
  const add = () => { const v = numeric ? Number(val) : val.trim(); if (!v || (numeric && (v < 1 || v > 365)) || items.includes(v)) return; onChange(numeric ? [...items, v].sort((a, b) => b - a) : [...items, v]); setVal(""); };
  return (<div>
    <div className="chips">{items.map((it) => <span key={it} className="chip">{it}{numeric ? " dias" : ""}<button onClick={() => items.length > 1 && onChange(items.filter((x) => x !== it))} title={items.length > 1 ? "Remover" : "Mantenha ao menos um item"} aria-label={`Remover ${it}`}><Icon name="close" size={14} /></button></span>)}</div>
    <div className="flex mt"><input className="input" style={{ maxWidth: 220 }} type={numeric ? "number" : "text"} value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder={placeholder} /><button className="btn btn-ghost" onClick={add}><Icon name="plus" size={16} />Adicionar</button></div>
  </div>);
}

export function SettingsPage({ params }) {
  const { db, setDb, update, toast, confirm, T, d, nav, online } = useApp();
  const [tab, setTab] = useState(params.tab || "geral");
  useEffect(() => { if (params.tab) setTab(params.tab); }, [params]);
  const S = db.settings;
  const [draft, setDraft] = useState(S);
  useEffect(() => setDraft(db.settings), [db.settings]);
  const setS = (patch, msg, act) => { update((db) => ({ ...db, settings: { ...db.settings, ...patch } }), act ? ["config", act] : null); if (msg) toast(msg, "success"); };
  const [jForm, setJForm] = useState(null); const [pForm, setPForm] = useState(null);
  const fileRef = useRef(null);
  const tabs = [["geral", "Geral", "building"], ["perfil", "Perfil do usuário", "person"], ...(online ? [["usuarios", "Usuários e acesso", "users"]] : []), ["aparencia", "Aparência e exibição", "palette"], ["alertas", "Alertas", "bell"], ["jornada", "Jornada de referência", "clock"], ["postos", "Postos de trabalho", "pin"], ["nft", db.settings.nft.nome, "doc"], ["dados", online ? "Dados e backup" : "Dados do protótipo", "storage"]];
  const admin = !online || online.papel === "administrador";

  const exportBackup = async () => saveFile(`backup_gestao_seguranca_${T}.json`, JSON.stringify(db, null, 1), toast);
  const importBackup = (file) => {
    const rd = new FileReader();
    rd.onload = async () => {
      try { const data = migrate(JSON.parse(rd.result)); if (data.version !== 2 || !Array.isArray(data.employees) || !data.settings) throw new Error();
        if (await confirm({ title: "Importar backup", confirmLabel: "Substituir dados", danger: true, message: <>Substituir todos os dados atuais pelo backup com <b>{data.employees.length}</b> funcionário(s)?</> })) { setDb({ ...data, activities: [{ id: uid("a"), ts: `${T}T${nowHM()}`, tipo: "sistema", texto: "Backup importado" }, ...(data.activities || [])] }); toast("Backup importado com sucesso.", "success"); }
      } catch { toast("Arquivo inválido. Selecione um backup gerado por este sistema.", "error"); }
    };
    rd.readAsText(file);
  };
  const restore = async () => {
    if (!(await confirm({ title: "Restaurar dados fictícios", danger: true, confirmLabel: "Restaurar", typeToConfirm: "RESTAURAR", message: <>Todos os cadastros, escalas, registros e configurações atuais serão <b>substituídos</b> pelos dados fictícios iniciais. Deseja continuar?</> }))) return;
    const s = buildSeed(); s.activities = [{ id: uid("a"), ts: `${T}T${nowHM()}`, tipo: "sistema", texto: "Dados fictícios iniciais restaurados" }, ...s.activities];
    setDb(s); toast("Dados fictícios restaurados.", "success");
  };
  const clearAll = async () => {
    if (!(await confirm({ title: "Começar com dados vazios", danger: true, confirmLabel: "Apagar dados", typeToConfirm: "APAGAR", message: <>Apagar funcionários, escalas, registros, férias, CNVs e {S.nft.nome}? As configurações serão mantidas.</> }))) return;
    setDb({ ...db, employees: [], schedules: [], records: [], vacations: [], cnvs: [], nft: [], readNotifs: {}, activities: [{ id: uid("a"), ts: `${T}T${nowHM()}`, tipo: "sistema", texto: "Dados apagados — sistema iniciado vazio" }] });
    toast("Dados apagados.", "success");
  };
  const delJornada = async (j) => {
    const n = db.employees.filter((e) => e.jornadaId === j.id).length;
    if (!(await confirm({ title: "Excluir jornada", danger: true, confirmLabel: "Excluir", message: <>Excluir “{j.nome}”?{n > 0 && <> {n} funcionário(s) ficarão <b>sem jornada de referência</b> e sem cálculo de extras.</>}</> }))) return;
    update((db) => ({ ...db, settings: { ...db.settings, jornadas: db.settings.jornadas.filter((x) => x.id !== j.id), jornadaPadrao: db.settings.jornadaPadrao === j.id ? "" : db.settings.jornadaPadrao }, employees: db.employees.map((e) => (e.jornadaId === j.id ? { ...e, jornadaId: "" } : e)) }), ["config", `Jornada “${j.nome}” excluída`]);
    toast("Jornada excluída.", "success");
  };
  const delPostoUnused = async (p) => {
    const n = db.schedules.filter((s) => s.postoId === p.id).length + db.employees.filter((e) => e.postoId === p.id).length;
    if (n) return toast(`Este posto está em uso (${n} vínculo(s)). Altere os funcionários e escalas antes de excluí-lo.`, "error");
    if (!(await confirm({ title: "Excluir posto", danger: true, confirmLabel: "Excluir", message: <>Excluir o posto “{p.nome}”?</> }))) return;
    update((db) => ({ ...db, postos: db.postos.filter((x) => x.id !== p.id) }), ["config", `Posto “${p.nome}” excluído`]); toast("Posto excluído.", "success");
  };
  const size = (() => { try { return Math.round(JSON.stringify(db).length / 1024); } catch { return 0; } })();

  return (<>
    <PageHead title="Configurações" subtitle="Preferências do sistema e parâmetros dos alertas e cálculos" />
    <div className="settings-grid">
      <nav className="settings-nav">{tabs.map(([k, l, ic]) => <button key={k} className={`snav ${tab === k ? "active" : ""}`} onClick={() => setTab(k)}><Icon name={ic} size={17} />{l}</button>)}</nav>
      <div className="card"><div className="card-body" style={{ paddingTop: 18 }}>
        {tab === "geral" && (<div className="form-grid">
          <Field label="Nome do sistema" full><input className="input" value={draft.systemName} onChange={(e) => setDraft({ ...draft, systemName: e.target.value })} /></Field>
          <Field label="Nome da empresa" full><input className="input" value={draft.empresa} onChange={(e) => setDraft({ ...draft, empresa: e.target.value })} /></Field>
          <div className="full"><button className="btn btn-primary" onClick={() => { if (!draft.systemName.trim()) return toast("Informe o nome do sistema.", "error"); setS({ systemName: draft.systemName.trim(), empresa: draft.empresa.trim() }, "Configurações gerais salvas.", "Nome do sistema/empresa alterado"); }}>Salvar</button></div>
        </div>)}
        {tab === "perfil" && (<div className="form-grid">
          <div className="full flex"><Avatar name={draft.user.nome} size={52} /><div><b>{draft.user.nome}</b><div className="muted small">{draft.user.cargo}</div></div></div>
          <Field label="Nome"><input className="input" value={draft.user.nome} onChange={(e) => setDraft({ ...draft, user: { ...draft.user, nome: e.target.value } })} /></Field>
          <Field label="Cargo"><input className="input" value={draft.user.cargo} onChange={(e) => setDraft({ ...draft, user: { ...draft.user, cargo: e.target.value } })} /></Field>
          {online ? <Field label="E-mail de acesso" full hint="O e-mail é usado para entrar no sistema"><div className="input" style={{ background: "var(--surface-2)" }}>{online.email}</div></Field>
            : <Field label="E-mail" full><input className="input" type="email" value={draft.user.email} onChange={(e) => setDraft({ ...draft, user: { ...draft.user, email: e.target.value } })} /></Field>}
          <div className="full"><button className="btn btn-primary" onClick={() => { if (draft.user.nome.trim().length < 3) return toast("Informe o nome.", "error"); if (draft.user.email && !validEmail(draft.user.email)) return toast("E-mail inválido.", "error"); setS({ user: { ...draft.user, nome: draft.user.nome.trim() } }, "Perfil atualizado."); }}>Salvar perfil</button></div>
          {online ? <div className="full flex" style={{ flexWrap: "wrap" }}><button className="btn btn-ghost" onClick={async () => { try { await online.backend.auth.recuperarSenha(online.email); toast("Enviamos um link para o seu e-mail para trocar a senha.", "success"); } catch (e) { toast(e.message, "error"); } }}>Trocar senha</button><button className="btn btn-ghost" onClick={online.sair}><Icon name="logout" size={16} />Sair do sistema</button></div>
            : <div className="full muted small">Modo local: não há login. A versão online usa e-mail e senha.</div>}
        </div>)}
        {tab === "aparencia" && (<>
          <div className="set-row"><div className="lbl"><b>Tema</b><span>Preferência de aparência do sistema</span></div>
            <Seg value={S.appearance} onChange={(v) => setS({ appearance: v })} options={[{ value: "light", label: "Claro", icon: "sun" }, { value: "dark", label: "Escuro", icon: "moon" }, { value: "system", label: "Automático", icon: "monitor" }]} /></div>
          <div className="set-row"><div className="lbl"><b>Itens por página</b><span>Quantidade de linhas nas listagens</span></div>
            <select className="select" style={{ width: 110 }} value={S.display.pageSize} onChange={(e) => setS({ display: { ...S.display, pageSize: Number(e.target.value) } })}>{[10, 15, 25, 50].map((n) => <option key={n} value={n}>{n}</option>)}</select></div>
          <div className="set-row"><div className="lbl"><b>Tabelas compactas</b><span>Reduz o espaçamento das linhas</span></div><Switch on={S.display.density === "compact"} onChange={(v) => setS({ display: { ...S.display, density: v ? "compact" : "normal" } })} label="Tabelas compactas" /></div>
          <div className="set-row"><div className="lbl"><b>Gráfico de horas no painel</b><span>Exibe o resumo mensal de horas</span></div><Switch on={S.display.showHoursChart} onChange={(v) => setS({ display: { ...S.display, showHoursChart: v } })} label="Gráfico de horas" /></div>
          <div className="set-row"><div className="lbl"><b>Atividades recentes no painel</b><span>Exibe o histórico de ações</span></div><Switch on={S.display.showActivities} onChange={(v) => setS({ display: { ...S.display, showActivities: v } })} label="Atividades recentes" /></div>
        </>)}
        {tab === "alertas" && (<>
          <div className="set-row" style={{ alignItems: "flex-start", flexDirection: "column" }}><div className="lbl"><b>Antecedência dos alertas de CNV</b><span>Cada valor gera um alerta quando faltar essa quantidade de dias para o vencimento</span></div>
            <ChipEditor numeric items={S.cnvAlertDays} onChange={(v) => setS({ cnvAlertDays: v }, "Antecedência dos alertas de CNV atualizada.", `Alertas de CNV: ${v.join(", ")} dias`)} placeholder="Ex.: 45" /></div>
          <div className="set-row"><div className="lbl"><b>Antecedência do alerta de férias</b><span>Dias antes da data limite de concessão</span></div>
            <div className="flex"><input type="number" className="input" style={{ width: 90 }} min="1" max="365" value={draft.feriasAlertDays} onChange={(e) => setDraft({ ...draft, feriasAlertDays: e.target.value })} /><button className="btn btn-ghost" onClick={() => { const n = Number(draft.feriasAlertDays); if (!n || n < 1 || n > 365) return toast("Informe entre 1 e 365 dias.", "error"); setS({ feriasAlertDays: n }, "Alerta de férias atualizado.", `Alerta de férias: ${n} dias`); }}>Salvar</button></div></div>
          <div className="set-row"><div className="lbl"><b>Antecedência do alerta de ASO</b><span>Dias antes da validade para considerar o ASO próximo do vencimento</span></div>
            <div className="flex"><input type="number" className="input" style={{ width: 90 }} min="1" max="365" value={draft.asoAlertDays ?? 30} onChange={(e) => setDraft({ ...draft, asoAlertDays: e.target.value })} /><button className="btn btn-ghost" onClick={() => { const n = Number(draft.asoAlertDays); if (!n || n < 1 || n > 365) return toast("Informe entre 1 e 365 dias.", "error"); setS({ asoAlertDays: n }, "Alerta de ASO atualizado.", `Alerta de ASO: ${n} dias`); }}>Salvar</button></div></div>
          <div className="set-row"><div className="lbl"><b>Antecedência do alerta de reciclagem</b><span>Dias antes da validade do exame de reciclagem</span></div>
            <div className="flex"><input type="number" className="input" style={{ width: 90 }} min="1" max="365" value={draft.recAlertDays ?? 60} onChange={(e) => setDraft({ ...draft, recAlertDays: e.target.value })} /><button className="btn btn-ghost" onClick={() => { const n = Number(draft.recAlertDays); if (!n || n < 1 || n > 365) return toast("Informe entre 1 e 365 dias.", "error"); setS({ recAlertDays: n }, "Alerta de reciclagem atualizado.", `Alerta de reciclagem: ${n} dias`); }}>Salvar</button></div></div>
          <div className="set-row"><div className="lbl"><b>Controlar férias a partir de</b><span>Períodos aquisitivos encerrados antes desta data são desconsiderados (implantação do sistema)</span></div>
            <div className="flex"><input type="date" className="input" style={{ width: 160 }} value={draft.feriasControleDesde} onChange={(e) => setDraft({ ...draft, feriasControleDesde: e.target.value })} /><button className="btn btn-ghost" onClick={() => setS({ feriasControleDesde: draft.feriasControleDesde }, "Data de controle de férias atualizada.")}>Salvar</button></div></div>
        </>)}
        {tab === "jornada" && (<>
          <div className="set-row"><div className="lbl"><b>Calcular horas extras</b><span>Compara as horas trabalhadas com a jornada de referência de cada funcionário</span></div><Switch on={S.calcExtras} onChange={(v) => setS({ calcExtras: v }, v ? "Cálculo de extras ativado." : "Cálculo de extras desativado.")} label="Calcular horas extras" /></div>
          <div className="set-row"><div className="lbl"><b>Jornada padrão para novos cadastros</b><span>Opcional — não há jornada obrigatória</span></div>
            <select className="select" style={{ width: 260 }} value={S.jornadaPadrao} onChange={(e) => setS({ jornadaPadrao: e.target.value }, "Jornada padrão atualizada.")}><option value="">Nenhuma</option>{S.jornadas.map((j) => <option key={j.id} value={j.id}>{j.nome}</option>)}</select></div>
          <div className="flex" style={{ justifyContent: "space-between", margin: "16px 0 8px" }}><b>Jornadas de referência</b><button className="btn btn-primary btn-sm" onClick={() => setJForm({ nome: "", hm: "08:00" })}><Icon name="plus" size={15} />Nova jornada</button></div>
          {S.jornadas.length === 0 && <Empty icon="clock" title="Nenhuma jornada cadastrada" text="Sem jornada, as horas extras não são calculadas." />}
          {S.jornadas.map((j) => (<div key={j.id} className="list-row"><Icon name="clock" size={18} style={{ color: "var(--muted)" }} /><div style={{ flex: 1 }}><b>{j.nome}</b><div className="muted small">{fmtDur(j.refMin)} líquidas por dia trabalhado · {db.employees.filter((e) => e.jornadaId === j.id && !e.arquivado).length} funcionário(s)</div></div>
            <button className="icon-btn" title="Editar" onClick={() => setJForm({ ...j, hm: fromMin(j.refMin) })}><Icon name="edit" size={17} /></button><button className="icon-btn" title="Excluir" onClick={() => delJornada(j)}><Icon name="trash" size={17} /></button></div>))}
        </>)}
        {tab === "postos" && (<>
          <div className="set-row"><div className="lbl"><b>{db.postos.length} posto(s) cadastrado(s)</b><span>O cadastro de postos (código, centro de custo, endereço e controle de uniformes) fica no módulo Postos.</span></div>
            <button className="btn btn-primary" onClick={() => nav("postos")}><Icon name="building" size={16} />Abrir Postos</button></div>
        </>)}
        {tab === "nft" && (<div className="form-grid">
          <div className="full conflict-box"><Icon name="info" size={18} /><div className="small">Como o significado e o procedimento de {S.nft.nome} ainda serão confirmados, o módulo não aplica regras automáticas. Ajuste aqui o nome, a descrição e as listas de tipos e situações.</div></div>
          <Field label="Nome do controle" hint="Aparece no menu e nos relatórios"><input className="input" value={draft.nft.nome} onChange={(e) => setDraft({ ...draft, nft: { ...draft.nft, nome: e.target.value } })} /></Field>
          <Field label="Descrição / orientação" full><textarea className="textarea" value={draft.nft.descricao} onChange={(e) => setDraft({ ...draft, nft: { ...draft.nft, descricao: e.target.value } })} /></Field>
          <div className="full"><button className="btn btn-primary" onClick={() => { if (!draft.nft.nome.trim()) return toast("Informe o nome.", "error"); setS({ nft: { ...S.nft, nome: draft.nft.nome.trim(), descricao: draft.nft.descricao } }, "Configuração salva.", `Estrutura de ${draft.nft.nome.trim()} atualizada`); }}>Salvar nome e descrição</button></div>
          <Field label="Tipos de registro" full><ChipEditor items={S.nft.tipos} onChange={(v) => setS({ nft: { ...S.nft, tipos: v } }, "Tipos atualizados.")} placeholder="Novo tipo" /></Field>
          <Field label="Situações possíveis" full><ChipEditor items={S.nft.situacoes} onChange={(v) => setS({ nft: { ...S.nft, situacoes: v } }, "Situações atualizadas.")} placeholder="Nova situação" /></Field>
        </div>)}
        {tab === "usuarios" && online && <UsuariosAcesso />}
        {tab === "dados" && (<>
          {online && <div className="readonly-banner" style={{ marginBottom: 8 }}><Icon name="warn" size={16} style={{ color: "var(--yellow)" }} />No modo online, restaurar, importar ou apagar afeta os dados de <b>todos os usuários</b> da empresa.</div>}
          {online ? <div className="set-row"><div className="lbl"><b>Banco de dados online</b><span>Os dados ficam no Supabase e são compartilhados por todos os usuários da empresa. Você está como <b>{online.papel}</b>.</span></div><Pill tone="green">Conectado</Pill></div>
          : <div className="set-row"><div className="lbl"><b>Armazenamento local</b><span>{storage.ok ? `Os dados ficam salvos neste navegador (${size} KB). Não são sincronizados com outros dispositivos.` : "O armazenamento do navegador não está disponível: os dados serão perdidos ao fechar a página."}</span></div><Pill tone={storage.ok ? "green" : "red"}>{storage.ok ? "Ativo" : "Indisponível"}</Pill></div>}
          <div className="set-row"><div className="lbl"><b>Resumo</b><span>{db.employees.length} funcionários · {db.schedules.length} escalas · {db.records.length} registros de ponto · {db.vacations.length} férias · {db.cnvs.length} CNVs · {db.nft.length} {S.nft.nome}</span></div></div>
          <div className="set-row"><div className="lbl"><b>Exportar backup</b><span>Gera um arquivo JSON com todos os dados</span></div><button className="btn btn-ghost" onClick={exportBackup}><Icon name="download" size={16} />Exportar</button></div>
          <div className="set-row"><div className="lbl"><b>Importar backup</b><span>Substitui os dados atuais por um backup</span></div><button className="btn btn-ghost" disabled={!admin} title={admin ? "" : "Somente o administrador"} onClick={() => fileRef.current && fileRef.current.click()}><Icon name="upload" size={16} />Importar</button>
            <input ref={fileRef} type="file" accept=".json,application/json" style={{ display: "none" }} onChange={(e) => { const f = e.target.files[0]; if (f) importBackup(f); e.target.value = ""; }} /></div>
          <div className="set-row"><div className="lbl"><b>Restaurar dados fictícios iniciais</b><span>Recria os dados de demonstração com datas relativas a hoje</span></div><button className="btn btn-primary" disabled={!admin} title={admin ? "" : "Somente o administrador"} onClick={restore}><Icon name="restore" size={16} />Restaurar</button></div>
          <div className="set-row"><div className="lbl"><b>Começar com dados vazios</b><span>Remove todos os cadastros, mantendo as configurações</span></div><button className="btn btn-danger" disabled={!admin} title={admin ? "" : "Somente o administrador"} onClick={clearAll}><Icon name="trash" size={16} />Apagar dados</button></div>
        </>)}
      </div></div>
    </div>
    {jForm && <JornadaForm initial={jForm} onClose={() => setJForm(null)} />}
    {pForm && <PostoForm initial={pForm} onClose={() => setPForm(null)} />}
  </>);
}

export function JornadaForm({ initial, onClose }) {
  const { db, update, toast } = useApp();
  const f = useForm({ nome: initial.nome, hm: initial.hm }); const { v, err, set } = f;
  const save = () => {
    const e = {}; if (!v.nome.trim()) e.nome = "Informe um nome."; const m = toMin(v.hm); if (!m || m < 60 || m > 1200) e.hm = "Informe entre 01:00 e 20:00.";
    if (Object.keys(e).length) return f.setErr(e);
    const j = { id: initial.id || uid("j"), nome: v.nome.trim(), refMin: m };
    update((db) => ({ ...db, settings: { ...db.settings, jornadas: initial.id ? db.settings.jornadas.map((x) => (x.id === j.id ? j : x)) : [...db.settings.jornadas, j] } }), ["config", `Jornada “${j.nome}” ${initial.id ? "alterada" : "criada"}`]);
    toast("Jornada salva. Os cálculos foram atualizados.", "success"); onClose();
  };
  return (<Modal title={initial.id ? "Editar jornada" : "Nova jornada de referência"} onClose={onClose} footer={<><button className="btn btn-ghost" onClick={onClose}>Cancelar</button><button className="btn btn-primary" onClick={save}>Salvar</button></>}>
    <div className="form-grid">
      <Field label="Nome" req error={err.nome} full><input className={`input ${err.nome ? "err" : ""}`} value={v.nome} onChange={set("nome")} placeholder="Ex.: 12x36 diurno" /></Field>
      <Field label="Horas líquidas por dia trabalhado" req error={err.hm} hint="Acima deste valor, o excedente é contado como hora extra" full><input type="time" className={`input ${err.hm ? "err" : ""}`} value={v.hm} onChange={set("hm")} /></Field>
    </div></Modal>);
}

/* ---------- Usuários e acesso (modo online) ---------- */
const PAPEIS = { administrador: ["Administrador", "Acesso total, inclusive usuários e configurações"], supervisor: ["Supervisor", "Cadastros e configurações"], operador: ["Operador", "Cadastros do dia a dia, sem alterar configurações"], consulta: ["Consulta", "Somente visualização e relatórios"] };
function UsuariosAcesso() {
  const { online, toast, confirm } = useApp();
  const admin = online.papel === "administrador";
  const [usuarios, setUsuarios] = useState(online.usuarios || []);
  const [convites, setConvites] = useState([]);
  const [papelNovo, setPapelNovo] = useState("operador");
  const [gerado, setGerado] = useState(null);
  const carregar = useCallback(async () => {
    try {
      const p = await online.backend.selectAll("perfis"); setUsuarios(p.map((x) => ({ userId: x.user_id, nome: x.nome, cargo: x.cargo || "", papel: x.papel })));
      if (admin) setConvites((await online.backend.selectAll("convites")).filter((c) => !c.usado_por).sort((a, b) => (a.criado_em < b.criado_em ? 1 : -1)));
    } catch (e) { toast(e.message, "error"); }
  }, [online, admin, toast]);
  useEffect(() => { carregar(); }, [carregar]);
  const gerar = async () => { try { const c = await online.backend.rpc("gerar_convite", { p_papel: papelNovo }); setGerado({ codigo: c, papel: papelNovo }); carregar(); } catch (e) { toast(e.message, "error"); } };
  const mudarPapel = async (u, papel) => { try { await online.backend.update("perfis", "user_id", u.userId, { papel }); toast(`${u.nome} agora é ${PAPEIS[papel][0]}.`, "success"); carregar(); } catch (e) { toast(e.message, "error"); carregar(); } };
  const remover = async (u) => {
    if (!(await confirm({ title: "Remover usuário", danger: true, confirmLabel: "Remover", message: <>Remover o acesso de <b>{u.nome}</b> à empresa? A conta de e-mail continua existindo, mas não verá mais os dados.</> }))) return;
    try { await online.backend.remove("perfis", "user_id", [u.userId]); toast("Acesso removido.", "success"); carregar(); } catch (e) { toast(e.message, "error"); }
  };
  const cancelar = async (c) => { try { await online.backend.remove("convites", "codigo", [c.codigo]); carregar(); } catch (e) { toast(e.message, "error"); } };
  return (<>
    <div className="flex" style={{ justifyContent: "space-between", marginBottom: 8 }}><b>{usuarios.length} usuário(s) na empresa</b><button className="btn btn-ghost btn-sm" onClick={carregar}><Icon name="restore" size={15} />Atualizar</button></div>
    {usuarios.map((u) => (<div key={u.userId} className="list-row" style={{ flexWrap: "wrap" }}>
      <Avatar name={u.nome} size={34} />
      <div style={{ flex: "1 1 180px", minWidth: 0 }}><b>{u.nome}{u.userId === online.userId ? " (você)" : ""}</b><div className="muted small">{u.cargo || "—"}</div></div>
      {admin && u.userId !== online.userId ? <select className="select" style={{ width: 160 }} value={u.papel} onChange={(e) => mudarPapel(u, e.target.value)} aria-label="Papel">{Object.entries(PAPEIS).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select> : <Pill tone="blue">{PAPEIS[u.papel] ? PAPEIS[u.papel][0] : u.papel}</Pill>}
      {admin && u.userId !== online.userId && <button className="icon-btn" title="Remover acesso" onClick={() => remover(u)}><Icon name="trash" size={17} /></button>}
    </div>))}
    {admin ? (<>
      <div className="form-section" style={{ marginTop: 18, marginBottom: 10 }}>Convidar usuário</div>
      <p className="muted small" style={{ marginBottom: 10 }}>Gere um código e envie para a pessoa. Ela cria a conta em “Criar conta”, entra e escolhe “Tenho um convite”. O código vale por 7 dias e só pode ser usado uma vez.</p>
      <div className="flex" style={{ flexWrap: "wrap" }}>
        <select className="select" style={{ width: 200 }} value={papelNovo} onChange={(e) => setPapelNovo(e.target.value)} aria-label="Papel do convidado">{Object.entries(PAPEIS).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select>
        <button className="btn btn-primary" onClick={gerar}><Icon name="personAdd" size={16} />Gerar código de convite</button>
      </div>
      <div className="muted small mt">{PAPEIS[papelNovo][1]}.</div>
      {gerado && <div className="conflict-box mt" style={{ borderColor: "var(--green)", background: "var(--green-bg)" }}><Icon name="check" size={18} style={{ color: "var(--green)" }} />
        <div style={{ flex: 1 }}>Código gerado ({PAPEIS[gerado.papel][0]}): <b style={{ fontSize: 18, letterSpacing: 2 }}>{gerado.codigo}</b></div>
        <button className="btn btn-ghost btn-sm" onClick={() => copyText(gerado.codigo, toast)}><Icon name="copy" size={15} />Copiar</button></div>}
      {convites.length > 0 && <><div className="form-section" style={{ marginTop: 18, marginBottom: 6 }}>Convites ainda não usados</div>
        {convites.map((c) => <div key={c.codigo} className="list-row small"><b style={{ letterSpacing: 1.5, width: 100 }}>{c.codigo}</b><span style={{ flex: 1 }}>{PAPEIS[c.papel] ? PAPEIS[c.papel][0] : c.papel} · criado em {new Date(c.criado_em).toLocaleDateString("pt-BR")}</span><button className="link-btn" onClick={() => cancelar(c)}>Cancelar</button></div>)}</>}
    </>) : <div className="muted small mt">Somente o administrador pode convidar usuários e alterar papéis.</div>}
    <div className="form-section" style={{ marginTop: 18, marginBottom: 6 }}>O que cada papel pode fazer</div>
    {Object.entries(PAPEIS).map(([k, v]) => <div key={k} className="list-row small"><b style={{ width: 120 }}>{v[0]}</b><span className="muted">{v[1]}</span></div>)}
  </>);
}

/* =====================================================================
   ACESSO — login, criação de conta, recuperação de senha, cadastro da
   empresa / entrada por convite e escolha dos dados iniciais.
   ===================================================================== */
import { useState, useEffect, useRef, useCallback } from "react";
import { Icon } from "../lib/icons";
import { storage, validEmail, uuid, toISO, pad } from "../lib/utils";
import { buildSeed, loadDB, DB_KEY } from "../data/seed";
import { normalizarIds, paraTabelas } from "../services/mapeamento";
import { carregarEmpresa, criarSincronizador } from "../services/sincronizacao";
import { lerCache, gravarCache, limparCache, temPendencias, erroDeRede } from "../services/cache";
import { App } from "../App";

const PREFS_KEY = "gs-prefs";
export const lerPrefs = () => { try { return JSON.parse(storage.get(PREFS_KEY) || "{}"); } catch { return {}; } };
export const salvarPrefs = (p) => storage.set(PREFS_KEY, JSON.stringify(p));
const comPrefs = (db) => { const p = lerPrefs(); return { ...db, settings: { ...db.settings, ...(p.appearance ? { appearance: p.appearance } : {}), ...(p.display ? { display: { ...db.settings.display, ...p.display } } : {}) } }; };

function Tela({ children, largura = 420 }) {
  useEffect(() => { const t = storage.get("gs-theme"); if (t) document.documentElement.setAttribute("data-theme", t); }, []);
  return (<div className="auth-wrap"><div className="auth-card" style={{ maxWidth: largura }}>
    <div className="auth-brand"><div className="brand-logo"><Icon name="badge" size={22} /></div><div><b>Gestão de Segurança</b><span>Gestão administrativa de segurança privada</span></div></div>
    {children}</div></div>);
}
const Erro = ({ msg }) => (msg ? <div className="conflict-box red" style={{ marginBottom: 12 }}><Icon name="error" size={18} style={{ color: "var(--redt)" }} /><div className="small">{msg}</div></div> : null);
const Aviso = ({ msg }) => (msg ? <div className="conflict-box" style={{ marginBottom: 12, borderColor: "var(--green)", background: "var(--green-bg)" }}><Icon name="check" size={18} style={{ color: "var(--green)" }} /><div className="small">{msg}</div></div> : null);
function Carregando({ texto }) { return <Tela><div className="empty"><div className="spinner" /><span>{texto || "Carregando…"}</span></div></Tela>; }

/* ---------- Login / criar conta / esqueci a senha ---------- */
function Login({ backend }) {
  const [aba, setAba] = useState("entrar");
  const [email, setEmail] = useState(""), [senha, setSenha] = useState(""), [senha2, setSenha2] = useState("");
  const [erro, setErro] = useState(""), [ok, setOk] = useState(""), [busy, setBusy] = useState(false), [ver, setVer] = useState(false);
  const enviar = async (e) => {
    e.preventDefault(); setErro(""); setOk("");
    if (!validEmail(email)) return setErro("Informe um e-mail válido.");
    if (aba !== "recuperar" && senha.length < 6) return setErro("A senha precisa ter pelo menos 6 caracteres.");
    if (aba === "criar" && senha !== senha2) return setErro("As senhas não conferem.");
    setBusy(true);
    try {
      if (aba === "entrar") await backend.auth.entrar(email.trim(), senha);
      else if (aba === "criar") { const s = await backend.auth.cadastrar(email.trim(), senha); if (!s) { setOk("Conta criada! Enviamos um link de confirmação para o seu e-mail. Depois de confirmar, volte aqui e entre."); setAba("entrar"); } }
      else { await backend.auth.recuperarSenha(email.trim()); setOk("Se o e-mail estiver cadastrado, você receberá um link para criar uma nova senha."); }
    } catch (err) { setErro(err.message); }
    setBusy(false);
  };
  return (<Tela>
    {aba !== "recuperar" && <div className="seg" style={{ width: "100%", marginBottom: 16 }}>
      <button type="button" style={{ flex: 1, justifyContent: "center" }} className={aba === "entrar" ? "active" : ""} onClick={() => { setAba("entrar"); setErro(""); }}>Entrar</button>
      <button type="button" style={{ flex: 1, justifyContent: "center" }} className={aba === "criar" ? "active" : ""} onClick={() => { setAba("criar"); setErro(""); setOk(""); }}>Criar conta</button></div>}
    {aba === "recuperar" && <h3 style={{ marginBottom: 6 }}>Recuperar senha</h3>}
    <Erro msg={erro} /><Aviso msg={ok} />
    <form onSubmit={enviar} className="form-grid" style={{ gridTemplateColumns: "1fr" }}>
      <div className="field"><label>E-mail</label><input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus /></div>
      {aba !== "recuperar" && <div className="field"><label>Senha</label>
        <div style={{ position: "relative" }}><input className="input" type={ver ? "text" : "password"} autoComplete={aba === "criar" ? "new-password" : "current-password"} value={senha} onChange={(e) => setSenha(e.target.value)} />
          <button type="button" className="icon-btn" style={{ position: "absolute", right: 2, top: 1, width: 34, height: 34 }} onClick={() => setVer(!ver)} aria-label="Mostrar senha"><Icon name="eye" size={17} /></button></div></div>}
      {aba === "criar" && <div className="field"><label>Confirme a senha</label><input className="input" type={ver ? "text" : "password"} autoComplete="new-password" value={senha2} onChange={(e) => setSenha2(e.target.value)} /></div>}
      <button className="btn btn-primary" style={{ justifyContent: "center", padding: 11 }} disabled={busy}>{busy ? "Aguarde…" : aba === "entrar" ? "Entrar" : aba === "criar" ? "Criar conta" : "Enviar link"}</button>
    </form>
    <div style={{ textAlign: "center", marginTop: 14 }}>
      {aba === "entrar" && <button className="link-btn" onClick={() => { setAba("recuperar"); setErro(""); setOk(""); }}>Esqueci minha senha</button>}
      {aba === "recuperar" && <button className="link-btn" onClick={() => setAba("entrar")}>Voltar para o login</button>}
    </div>
  </Tela>);
}

function NovaSenha({ backend, aoConcluir }) {
  const [s1, setS1] = useState(""), [s2, setS2] = useState(""), [erro, setErro] = useState(""), [busy, setBusy] = useState(false);
  const enviar = async (e) => { e.preventDefault(); if (s1.length < 6) return setErro("A senha precisa ter pelo menos 6 caracteres."); if (s1 !== s2) return setErro("As senhas não conferem.");
    setBusy(true); try { await backend.auth.novaSenha(s1); aoConcluir(); } catch (err) { setErro(err.message); } setBusy(false); };
  return (<Tela><h3 style={{ marginBottom: 12 }}>Criar nova senha</h3><Erro msg={erro} />
    <form onSubmit={enviar} className="form-grid" style={{ gridTemplateColumns: "1fr" }}>
      <div className="field"><label>Nova senha</label><input className="input" type="password" value={s1} onChange={(e) => setS1(e.target.value)} autoFocus /></div>
      <div className="field"><label>Confirme a nova senha</label><input className="input" type="password" value={s2} onChange={(e) => setS2(e.target.value)} /></div>
      <button className="btn btn-primary" style={{ justifyContent: "center" }} disabled={busy}>Salvar nova senha</button></form></Tela>);
}

/* ---------- Primeira vez: criar empresa ou entrar com convite ---------- */
function Empresa({ backend, email, aoConcluir, sair }) {
  const [modo, setModo] = useState("criar");
  const [v, setV] = useState({ empresa: "", nome: "", cargo: "", codigo: "" });
  const [erro, setErro] = useState(""), [busy, setBusy] = useState(false);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const enviar = async (e) => {
    e.preventDefault(); setErro("");
    if (v.nome.trim().split(" ").length < 2) return setErro("Informe seu nome completo.");
    if (modo === "criar" && !v.empresa.trim()) return setErro("Informe o nome da empresa.");
    if (modo === "convite" && v.codigo.trim().length < 6) return setErro("Informe o código de convite recebido.");
    setBusy(true);
    try {
      if (modo === "criar") await backend.rpc("criar_empresa", { p_empresa: v.empresa.trim(), p_nome: v.nome.trim(), p_cargo: v.cargo.trim() || null });
      else await backend.rpc("aceitar_convite", { p_codigo: v.codigo.trim(), p_nome: v.nome.trim(), p_cargo: v.cargo.trim() || null });
      aoConcluir();
    } catch (err) { setErro(err.message); setBusy(false); }
  };
  return (<Tela largura={480}>
    <p className="muted small" style={{ marginBottom: 12 }}>Conectado como <b>{email}</b>. Para começar, cadastre sua empresa ou use o código de convite que recebeu do administrador.</p>
    <div className="seg" style={{ width: "100%", marginBottom: 16 }}>
      <button type="button" style={{ flex: 1, justifyContent: "center" }} className={modo === "criar" ? "active" : ""} onClick={() => setModo("criar")}><Icon name="building" size={16} />Cadastrar empresa</button>
      <button type="button" style={{ flex: 1, justifyContent: "center" }} className={modo === "convite" ? "active" : ""} onClick={() => setModo("convite")}><Icon name="personAdd" size={16} />Tenho um convite</button></div>
    <Erro msg={erro} />
    <form onSubmit={enviar} className="form-grid" style={{ gridTemplateColumns: "1fr" }}>
      {modo === "criar" ? <div className="field"><label>Nome da empresa <span className="req">*</span></label><input className="input" value={v.empresa} onChange={set("empresa")} placeholder="Ex.: Vigilância Guardião Ltda." autoFocus /></div>
        : <div className="field"><label>Código de convite <span className="req">*</span></label><input className="input" value={v.codigo} onChange={(e) => setV({ ...v, codigo: e.target.value.toUpperCase() })} placeholder="Ex.: 7F3A9C21" style={{ letterSpacing: 2, fontWeight: 700 }} autoFocus /></div>}
      <div className="field"><label>Seu nome completo <span className="req">*</span></label><input className="input" value={v.nome} onChange={set("nome")} /></div>
      <div className="field"><label>Seu cargo</label><input className="input" value={v.cargo} onChange={set("cargo")} placeholder="Ex.: Supervisor Administrativo" /></div>
      <button className="btn btn-primary" style={{ justifyContent: "center" }} disabled={busy}>{busy ? "Aguarde…" : modo === "criar" ? "Cadastrar empresa" : "Entrar na empresa"}</button>
    </form>
    <div style={{ textAlign: "center", marginTop: 12 }}><button className="link-btn" onClick={sair}>Sair e usar outra conta</button></div>
  </Tela>);
}

/* ---------- Empresa nova: de onde vêm os primeiros dados ---------- */
function DadosIniciais({ empresaNome, perfil, aoEscolher, erro }) {
  const local = (() => { try { const r = storage.get(DB_KEY); if (!r) return null; const d = loadDB(); return d.employees.length ? d : null; } catch { return null; } })();
  const [busy, setBusy] = useState("");
  const escolher = async (k) => {
    setBusy(k);
    const base = buildSeed();
    let db;
    if (k === "local") db = local;
    else if (k === "demo") db = base;
    else db = { ...base, postos: [], employees: [], schedules: [], records: [], vacations: [], cnvs: [], nft: [], activities: [], readNotifs: {} };
    db = normalizarIds({ ...db, settings: { ...db.settings, empresa: empresaNome, user: { ...db.settings.user, nome: perfil.nome, cargo: perfil.cargo || "" } } });
    await aoEscolher(db, k);
    setBusy("");
  };
  const Op = ({ k, icon, titulo, texto, disabled }) => (
    <button className="rep" style={{ width: "100%", opacity: disabled ? 0.5 : 1 }} disabled={disabled || !!busy} onClick={() => escolher(k)}>
      <span className="alert-ico" style={{ background: "var(--blue-bg)", color: "var(--chart)" }}><Icon name={icon} size={18} /></span>
      <div style={{ flex: 1 }}><b>{busy === k ? "Enviando dados… aguarde" : titulo}</b><span>{texto}</span></div><Icon name="chevR" size={18} /></button>);
  return (<Tela largura={520}>
    <h3 style={{ marginBottom: 4 }}>Empresa “{empresaNome}” criada</h3>
    <p className="muted small" style={{ marginBottom: 14 }}>Escolha com quais dados começar. Isso só é feito uma vez.</p>
    <Erro msg={erro} />
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <Op k="local" icon="upload" titulo="Importar os dados deste navegador" disabled={!local} texto={local ? `${local.employees.length} funcionários, ${local.postos.length} postos, ${local.schedules.length} escalas cadastrados no protótipo` : "Nenhum dado do protótipo encontrado neste navegador"} />
      <Op k="demo" icon="restore" titulo="Usar dados de demonstração" texto="Funcionários, postos e escalas fictícios para testar o sistema" />
      <Op k="vazio" icon="plus" titulo="Começar vazio" texto="Somente as jornadas de referência padrão; você cadastra o resto" />
    </div>
  </Tela>);
}

/* ---------- Raiz do modo online ---------- */
export function RaizOnline({ criarBackend }) {
  const backendRef = useRef(null);
  if (!backendRef.current) backendRef.current = criarBackend();
  const backend = backendRef.current;
  const [fase, setFase] = useState("carregando");
  const [sessao, setSessao] = useState(null);
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState("");
  const [status, setStatus] = useState({ estado: "ok" });
  const syncRef = useRef(null);
  const userId = sessao && sessao.user && sessao.user.id;

  const persistTimer = useRef(null);
  const novoSync = useCallback((empresaId, uid, meta) => {
    if (syncRef.current) syncRef.current.parar();
    const sync = criarSincronizador({ backend, empresaId, userId: uid, aoStatus: setStatus,
      aoPersistir: ({ db, base }) => { clearTimeout(persistTimer.current); persistTimer.current = setTimeout(() => gravarCache({ ...meta, userId: uid, empresaId, db, base }), 400); } });
    syncRef.current = sync;
    return sync;
  }, [backend]);

  /* Abre com a cópia guardada no aparelho (sem internet) */
  const abrirOffline = useCallback((c) => {
    const sync = novoSync(c.empresaId, c.userId, { perfil: c.perfil, empresa: c.empresa });
    sync.baseTabelas(c.base);
    if (temPendencias(c)) sync.agendar(c.db, 2000);
    setSessao((s) => s || { user: { id: c.userId, email: c.email || "" }, offline: true });
    setDados({ perfil: c.perfil, empresa: c.empresa, db: comPrefs(c.db), vazia: false, offline: true });
    setStatus({ estado: "offline", msg: "Sem conexão: usando a cópia salva neste aparelho." });
    setFase("app");
  }, [novoSync]);

  const carregar = useCallback(async (uid, email) => {
    setFase("carregando"); setErro("");
    const c = lerCache(); const meu = c && c.userId === uid ? c : null;
    let aviso = "";
    try {
      // 1) envia primeiro o que ficou pendente de quando estava sem internet
      if (meu && temPendencias(meu)) {
        const s = criarSincronizador({ backend, empresaId: meu.empresaId, userId: uid });
        s.baseTabelas(meu.base);
        try { await s.agora(meu.db); } catch (e) { if (erroDeRede(e)) throw e; aviso = `Algumas alterações feitas sem internet não puderam ser enviadas: ${e.message}`; }
        s.parar();
      }
      // 2) carrega a versão mais recente do servidor
      const r = await carregarEmpresa(backend, uid);
      if (!r.perfil) { setFase("empresa"); return; }
      const meta = { perfil: r.perfil, empresa: r.empresa, email: email || (meu && meu.email) || "" };
      const sync = novoSync(r.perfil.empresa_id, uid, meta);
      sync.base(r.db);
      gravarCache({ ...meta, userId: uid, empresaId: r.perfil.empresa_id, db: r.db, base: paraTabelas(r.db, r.perfil.empresa_id, uid) });
      setDados({ ...r, db: comPrefs(r.db), aviso });
      setFase(r.vazia && r.perfil.papel === "administrador" ? "iniciais" : "app");
    } catch (e) {
      if (meu && erroDeRede(e)) return abrirOffline(meu);
      setErro(e.message); setFase("erro");
    }
  }, [backend, novoSync, abrirOffline]);

  useEffect(() => {
    let ativo = true;
    const c = lerCache();
    backend.auth.sessao().then((s) => {
      if (!ativo) return;
      if (s) { setSessao(s); carregar(s.user.id, s.user.email); return; }
      if (c && c.userId && navigator.onLine === false) return abrirOffline(c);
      setFase("login");
    }).catch((e) => { if (!ativo) return; if (c && c.userId && erroDeRede(e)) return abrirOffline(c); setErro(e.message); setFase("erro"); });
    const off = backend.auth.aoMudar((ev, s) => {
      if (ev === "PASSWORD_RECOVERY") { setSessao(s); setFase("novaSenha"); return; }
      if (ev === "SIGNED_OUT") { setSessao(null); setDados(null); if (syncRef.current) syncRef.current.parar(); setFase("login"); return; }
      if (ev === "SIGNED_IN") setSessao((prev) => { if (!prev || prev.offline || prev.user.id !== s.user.id) carregar(s.user.id, s.user.email); return s; });
    });
    return () => { ativo = false; off && off(); };
  }, [backend, carregar]);

  useEffect(() => {
    const h = () => { const sy = syncRef.current; if (sy && sy.ocioso()) setStatus({ estado: "ok", msg: "" }); };
    window.addEventListener("online", h); return () => window.removeEventListener("online", h);
  }, []);

  const sair = useCallback(async () => {
    const sync = syncRef.current;
    if (sync && !sync.ocioso()) { try { await sync.agora(); } catch {} }
    if (!sync || sync.ocioso()) limparCache(); // mantém a cópia se ainda houver alterações não enviadas
    try { await backend.auth.sair(); } catch {}
    setSessao(null); setDados(null); setFase("login");
  }, [backend]);

  if (fase === "carregando") return <Carregando texto="Carregando dados da empresa…" />;
  if (fase === "login") return <Login backend={backend} />;
  if (fase === "novaSenha") return <NovaSenha backend={backend} aoConcluir={() => carregar(userId, sessao && sessao.user.email)} />;
  if (fase === "empresa") return <Empresa backend={backend} email={sessao && sessao.user.email} aoConcluir={() => carregar(userId, sessao && sessao.user.email)} sair={sair} />;
  if (fase === "erro") return (<Tela><Erro msg={`Não foi possível carregar os dados: ${erro}`} />
    <div className="flex" style={{ justifyContent: "center" }}><button className="btn btn-primary" onClick={() => (userId ? carregar(userId, sessao && sessao.user.email) : location.reload())}><Icon name="restore" size={16} />Tentar novamente</button><button className="btn btn-ghost" onClick={sair}>Sair</button></div></Tela>);
  if (fase === "iniciais") return <DadosIniciais empresaNome={dados.empresa.nome} perfil={dados.perfil} erro={erro} aoEscolher={async (db, k) => {
    setErro("");
    try {
      const comAtividade = { ...db, activities: [{ id: uuid(), ts: (() => { const n = new Date(); return `${toISO(n)}T${pad(n.getHours())}:${pad(n.getMinutes())}`; })(), tipo: "sistema", texto: k === "local" ? "Dados do protótipo importados para o banco online" : k === "demo" ? "Empresa iniciada com dados de demonstração" : "Empresa iniciada sem dados", autor: userId }, ...(db.activities || [])] };
      await syncRef.current.agora(comAtividade);
      await carregar(userId, sessao && sessao.user.email);
    } catch (e) { setErro(`Não foi possível enviar os dados: ${e.message}`); }
  }} />;

  const online = {
    backend, sync: syncRef.current, status, perfil: dados.perfil, papel: dados.perfil.papel, empresaId: dados.perfil.empresa_id, userId,
    email: sessao && sessao.user.email, usuarios: dados.db.usuarios || [], sair,
    recarregar: async () => { const r = await carregarEmpresa(backend, userId); syncRef.current.base(r.db); gravarCache({ db: r.db, base: paraTabelas(r.db, dados.perfil.empresa_id, userId) }); return comPrefs(r.db); },
    aviso: dados.aviso, offline: !!dados.offline,
  };
  return <App key={dados.perfil.empresa_id} inicial={dados.db} online={online} />;
}

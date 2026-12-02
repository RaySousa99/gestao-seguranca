/* =====================================================================
   BACKEND SIMULADO — usado somente nos testes automáticos do navegador
   (build "npm run build -- --mode simulado"). Imita o Supabase: contas,
   sessão, tabelas por empresa, papéis e as funções do 002_acesso.sql.
   Não faz parte da versão de produção.
   ===================================================================== */
import { traduzirErro } from "./supabase";
import { uuid } from "../../lib/utils";

const KEY = "gs-simulado";
const ler = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
const LEITURA_LIVRE = ["perfis", "empresas"];
const CONFIG = ["configuracoes", "jornadas"];

export function criarBackendSimulado() {
  let S = ler() || { users: [], sessao: null, t: {} };
  const salvar = () => localStorage.setItem(KEY, JSON.stringify(S));
  const ouvintes = new Set();
  const emitir = (ev) => ouvintes.forEach((cb) => cb(ev, S.sessao));
  const tab = (n) => (S.t[n] = S.t[n] || []);
  const eu = () => (S.sessao ? S.sessao.user.id : null);
  const perfil = () => tab("perfis").find((p) => p.user_id === eu());
  const empresa = () => (perfil() || {}).empresa_id;
  const papel = () => (perfil() || {}).papel;
  const erroRls = () => traduzirErro({ message: "new row violates row-level security policy", code: "42501" });
  const espera = () => new Promise((r, rej) => setTimeout(() => (navigator.onLine === false ? rej(traduzirErro({ message: "Failed to fetch" })) : r()), 30));
  const visivel = (n, r) => {
    if (n === "empresas") return r.id === empresa();
    if (n === "convites") return r.empresa_id === empresa() && papel() === "administrador";
    if (n === "notificacoes_lidas") return r.user_id === eu() && r.empresa_id === empresa();
    return r.empresa_id === empresa();
  };
  const podeEscrever = (n, r) => {
    if (!empresa() || r.empresa_id !== empresa()) return false;
    if (n === "notificacoes_lidas") return r.user_id === eu();
    if (CONFIG.includes(n)) return ["administrador", "supervisor"].includes(papel());
    return ["administrador", "supervisor", "operador"].includes(papel());
  };
  const filhos = { funcionarios: [["escalas", "funcionario_id"], ["registros_ponto", "funcionario_id"], ["ferias", "funcionario_id"], ["cnvs", "funcionario_id"], ["nft_registros", "funcionario_id"], ["funcionario_historico", "funcionario_id"]], postos: [["uniformes_posto", "posto_id"]], cnvs: [["cnv_historico", "cnv_id"]] };
  const cascata = (n, ids) => (filhos[n] || []).forEach(([f, col]) => { const rem = tab(f).filter((r) => ids.includes(r[col])); S.t[f] = tab(f).filter((r) => !ids.includes(r[col])); cascata(f, rem.map((r) => r.id)); });
  return {
    tipo: "simulado",
    auth: {
      async sessao() { S = ler() || S; return S.sessao; },
      aoMudar(cb) { ouvintes.add(cb); return () => ouvintes.delete(cb); },
      async entrar(email, senha) { await espera(); const u = S.users.find((x) => x.email === email.toLowerCase()); if (!u || u.senha !== senha) throw traduzirErro({ message: "Invalid login credentials" }); S.sessao = { user: { id: u.id, email: u.email } }; salvar(); emitir("SIGNED_IN"); return S.sessao; },
      async cadastrar(email, senha) { await espera(); if (S.users.some((x) => x.email === email.toLowerCase())) throw traduzirErro({ message: "User already registered" }); const u = { id: uuid(), email: email.toLowerCase(), senha }; S.users.push(u); S.sessao = { user: { id: u.id, email: u.email } }; salvar(); emitir("SIGNED_IN"); return S.sessao; },
      async sair() { S.sessao = null; salvar(); emitir("SIGNED_OUT"); },
      async recuperarSenha() { await espera(); },
      async novaSenha(s) { const u = S.users.find((x) => x.id === eu()); if (u) u.senha = s; salvar(); },
    },
    async selectAll(n, { eq, order, limite } = {}) {
      await espera();
      let rows = tab(n).filter((r) => visivel(n, r));
      if (eq) rows = rows.filter((r) => Object.entries(eq).every(([k, v]) => r[k] === v));
      if (order) rows = [...rows].sort((a, b) => (a[order.col] < b[order.col] ? -1 : 1) * (order.desc ? -1 : 1));
      if (limite) rows = rows.slice(0, limite);
      return JSON.parse(JSON.stringify(rows));
    },
    async upsert(n, rows, chave = "id") {
      await espera();
      const ks = chave.split(",");
      for (const r of rows) {
        if (!podeEscrever(n, r)) throw erroRls();
        const i = tab(n).findIndex((x) => ks.every((k) => x[k] === r[k]));
        if (i >= 0) tab(n)[i] = { ...tab(n)[i], ...r }; else tab(n).push({ ...r });
      }
      salvar();
    },
    async remove(n, chave, valores) {
      await espera();
      const alvo = tab(n).filter((r) => valores.includes(r[chave]) && visivel(n, r));
      if (n === "perfis") { if (papel() !== "administrador" || alvo.some((r) => r.user_id === eu())) throw erroRls(); }
      else if (n === "convites") { if (papel() !== "administrador") throw erroRls(); }
      else if (alvo.some((r) => !podeEscrever(n, r))) throw erroRls();
      S.t[n] = tab(n).filter((r) => !alvo.includes(r)); cascata(n, alvo.map((r) => r.id)); salvar();
    },
    async update(n, chave, valor, campos) {
      await espera();
      const r = tab(n).find((x) => x[chave] === valor && visivel(n, x));
      if (!r) return;
      if (n === "perfis" && "papel" in campos && papel() !== "administrador") throw traduzirErro({ message: "Somente o administrador pode alterar papéis." });
      if (n === "perfis" && r.user_id !== eu() && papel() !== "administrador") throw erroRls();
      if (n === "empresas" && papel() !== "administrador") throw erroRls();
      Object.assign(r, campos); salvar();
    },
    async rpc(fn, a) {
      await espera();
      if (!eu()) throw new Error("Faça login.");
      if (fn === "criar_empresa") {
        if (perfil()) throw new Error("Este usuário já pertence a uma empresa.");
        const id = uuid(); tab("empresas").push({ id, nome: a.p_empresa }); tab("perfis").push({ user_id: eu(), empresa_id: id, nome: a.p_nome, cargo: a.p_cargo, papel: "administrador" });
        tab("configuracoes").push({ empresa_id: id, nome_sistema: "Gestão de Segurança", cnv_alerta_dias: [90, 60, 30], ferias_alerta_dias: 60, aso_alerta_dias: 30, reciclagem_alerta_dias: 60, calcular_extras: true, nft_config: { nome: "NFT/NTF", descricao: "", tipos: ["A definir"], situacoes: ["Registrado", "Em análise", "Concluído"] } });
        salvar(); return id;
      }
      if (fn === "gerar_convite") {
        if (papel() !== "administrador") throw new Error("Somente o administrador pode convidar usuários.");
        const codigo = uuid().replace(/-/g, "").slice(0, 8).toUpperCase(); tab("convites").push({ codigo, empresa_id: empresa(), papel: a.p_papel, criado_por: eu(), criado_em: new Date().toISOString(), usado_por: null }); salvar(); return codigo;
      }
      if (fn === "aceitar_convite") {
        if (perfil()) throw new Error("Este usuário já pertence a uma empresa.");
        const c = tab("convites").find((x) => x.codigo === String(a.p_codigo).trim().toUpperCase());
        if (!c) throw new Error("Código de convite não encontrado."); if (c.usado_por) throw new Error("Este código de convite já foi utilizado.");
        tab("perfis").push({ user_id: eu(), empresa_id: c.empresa_id, nome: a.p_nome, cargo: a.p_cargo, papel: c.papel }); c.usado_por = eu(); salvar(); return c.empresa_id;
      }
      throw new Error(`Função ${fn} não simulada`);
    },
  };
}

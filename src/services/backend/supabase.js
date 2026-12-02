/* =====================================================================
   ADAPTADOR SUPABASE — único arquivo que conversa com o servidor.
   Todas as telas usam a mesma interface: auth, selectAll, upsert,
   remove, update e rpc.
   ===================================================================== */
import { createClient } from "@supabase/supabase-js";

const MENSAGENS = [
  [/invalid login credentials/i, "E-mail ou senha incorretos."],
  [/user already registered|already been registered/i, "Este e-mail já está cadastrado. Use a opção Entrar."],
  [/email not confirmed/i, "Seu e-mail ainda não foi confirmado. Abra o link enviado para a sua caixa de entrada."],
  [/password should be at least|password.*(short|weak)/i, "A senha precisa ter pelo menos 6 caracteres."],
  [/rate limit|too many requests|security purposes/i, "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente."],
  [/unable to validate email|invalid email|email address.*invalid/i, "E-mail inválido."],
  [/failed to fetch|network|load failed|fetch failed/i, "Sem conexão com o servidor. Verifique a internet."],
  [/row-level security|permission denied|42501/i, "Seu usuário não tem permissão para esta alteração."],
  [/duplicate key|23505/i, "Já existe um registro com estes dados (valor duplicado)."],
  [/violates foreign key|23503/i, "Este registro está vinculado a outros dados e não pode ser alterado assim."],
  [/jwt expired|invalid jwt/i, "Sua sessão expirou. Entre novamente."],
];
export function traduzirErro(err) {
  const msg = (err && (err.message || err.error_description || err.msg)) || String(err || "Erro desconhecido");
  const code = err && err.code ? String(err.code) : "";
  for (const [re, pt] of MENSAGENS) if (re.test(msg) || re.test(code)) { const e = new Error(pt); e.original = msg; e.code = code; return e; }
  const e = new Error(msg); e.code = code; return e;
}
const PAGINA = 1000, LOTE = 500;

export function criarBackendSupabase(url, key) {
  const sb = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "gs-auth" } });
  const redirect = () => (location.protocol.startsWith("http") ? location.origin + location.pathname : undefined);
  const ok = ({ data, error }) => { if (error) throw traduzirErro(error); return data; };
  return {
    tipo: "supabase",
    auth: {
      async sessao() { return ok(await sb.auth.getSession()).session; },
      aoMudar(cb) { const { data } = sb.auth.onAuthStateChange((ev, s) => cb(ev, s)); return () => data.subscription.unsubscribe(); },
      async entrar(email, senha) { return ok(await sb.auth.signInWithPassword({ email, password: senha })).session; },
      async cadastrar(email, senha) { return ok(await sb.auth.signUp({ email, password: senha, options: { emailRedirectTo: redirect() } })).session; },
      async sair() { await sb.auth.signOut(); },
      async recuperarSenha(email) { ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: redirect() })); },
      async novaSenha(senha) { ok(await sb.auth.updateUser({ password: senha })); },
    },
    async selectAll(tabela, { eq, order, limite } = {}) {
      const out = [];
      for (let ini = 0; ; ini += PAGINA) {
        let q = sb.from(tabela).select("*");
        if (eq) Object.entries(eq).forEach(([k, v]) => (q = q.eq(k, v)));
        if (order) q = q.order(order.col, { ascending: !order.desc });
        const fim = limite ? Math.min(ini + PAGINA, limite) - 1 : ini + PAGINA - 1;
        const rows = ok(await q.range(ini, fim));
        out.push(...rows);
        if (rows.length < PAGINA || (limite && out.length >= limite)) break;
      }
      return out;
    },
    async upsert(tabela, rows, chave = "id") {
      for (let i = 0; i < rows.length; i += LOTE) ok(await sb.from(tabela).upsert(rows.slice(i, i + LOTE), { onConflict: chave }));
    },
    async remove(tabela, chave, valores) {
      for (let i = 0; i < valores.length; i += 200) ok(await sb.from(tabela).delete().in(chave, valores.slice(i, i + 200)));
    },
    async update(tabela, chave, valor, campos) { ok(await sb.from(tabela).update(campos).eq(chave, valor)); },
    async rpc(fn, args) { return ok(await sb.rpc(fn, args)); },
  };
}

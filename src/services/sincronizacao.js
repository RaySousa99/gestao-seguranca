/* =====================================================================
   SINCRONIZAÇÃO — carrega os dados da empresa e envia as alterações.
   - Envia só o que mudou, em lotes, na ordem certa das tabelas.
   - Se a internet cair, guarda as alterações e tenta de novo sozinho.
   ===================================================================== */
import { ORDEM_TABELAS, paraTabelas, deTabelas, diferencas, tabelasVazias } from "./mapeamento";
import { buildSeed } from "../data/seed";

/* Carrega tudo o que o usuário logado pode ver */
export async function carregarEmpresa(backend, userId) {
  const perfis = await backend.selectAll("perfis");
  const perfil = perfis.find((p) => p.user_id === userId);
  if (!perfil) return { perfil: null };
  const [empresa] = await backend.selectAll("empresas");
  const T = {};
  for (const tab of ORDEM_TABELAS) {
    if (tab === "atividades") T[tab] = await backend.selectAll(tab, { order: { col: "momento", desc: true }, limite: 300 });
    else if (tab === "notificacoes_lidas") T[tab] = await backend.selectAll(tab, { eq: { user_id: userId } });
    else T[tab] = await backend.selectAll(tab);
  }
  const base = buildSeed();
  const usuarios = perfis.map((p) => ({ userId: p.user_id, nome: p.nome, cargo: p.cargo || "", papel: p.papel }));
  const db = deTabelas(T, { empresa, perfil, usuarios, base });
  const vazia = !T.funcionarios.length && !T.postos.length && !T.jornadas.length;
  return { perfil, empresa, db, vazia };
}

export function criarSincronizador({ backend, empresaId, userId, aoStatus, aoPersistir }) {
  let snapshot = tabelasVazias();
  let ultimo = null, rodando = false, timer = null, tentativas = 0, parado = false, conhecido = null;
  const persistir = () => { if (aoPersistir && conhecido) aoPersistir({ db: conhecido, base: snapshot }); };
  let status = { estado: "ok", msg: "" };
  const set = (estado, msg = "") => { status = { estado, msg, pendente: !!ultimo }; aoStatus && aoStatus(status); };

  async function enviar(ops) {
    // gravações na ordem direta, exclusões na ordem inversa
    for (const op of ops) if (op.upserts.length) await backend.upsert(op.tabela, op.upserts, op.conflito);
    for (const op of [...ops].reverse()) if (op.deletes.length) await backend.remove(op.tabela, op.chave, op.deletes);
  }
  async function ciclo() {
    if (rodando || parado || !ultimo) return;
    rodando = true;
    const alvo = ultimo; ultimo = null;
    const proximo = paraTabelas(alvo, empresaId, userId);
    const ops = diferencas(snapshot, proximo);
    try {
      if (ops.length) { set("salvando"); await enviar(ops); }
      snapshot = proximo; tentativas = 0; persistir();
      rodando = false;
      if (ultimo) return ciclo();
      set("ok");
    } catch (e) {
      rodando = false;
      if (!ultimo) ultimo = alvo; // mantém para reenviar
      const semRede = /conexão|fetch|network|offline/i.test(e.message) || (typeof navigator !== "undefined" && navigator.onLine === false);
      const semPermissao = /permissão/i.test(e.message);
      set(semRede ? "offline" : "erro", e.message);
      if (semPermissao) return; // não adianta repetir
      tentativas++;
      clearTimeout(timer); timer = setTimeout(ciclo, Math.min(60000, 3000 * 2 ** Math.min(tentativas, 4)));
    }
  }
  if (typeof window !== "undefined") window.addEventListener("online", () => { if (ultimo) ciclo(); });

  return {
    /* Define o estado conhecido do servidor (após carregar) */
    base(db) { snapshot = paraTabelas(db, empresaId, userId); conhecido = db; },
    /* Agenda o envio do estado atual */
    agendar(db, atraso = 700) { ultimo = db; conhecido = db; persistir(); clearTimeout(timer); timer = setTimeout(ciclo, atraso); },
    /* Define diretamente o estado do servidor (cópia local) */
    baseTabelas(T) { snapshot = T; },
    /* Envia imediatamente e espera terminar */
    async agora(db) { if (db) { ultimo = db; conhecido = db; } clearTimeout(timer); await ciclo(); while (rodando) await new Promise((r) => setTimeout(r, 50)); if (status.estado !== "ok") throw new Error(status.msg); },
    ocioso() { return !rodando && !ultimo; },
    status() { return status; },
    parar() { parado = true; clearTimeout(timer); },
  };
}

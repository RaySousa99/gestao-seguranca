/* =====================================================================
   REPOSITÓRIO DE DADOS
   Ponto único de leitura e gravação. Hoje usa o armazenamento local do
   navegador (localStorage). Na próxima fase, este arquivo passa a falar
   com o Supabase sem que as telas precisem mudar.
   ===================================================================== */
import { storage } from "../lib/utils";
import { DB_KEY, loadDB } from "../data/seed";

export const origemDados = storage.ok ? "local" : "memoria";

/** Carrega os dados salvos (com migração de versões antigas) ou cria os dados de demonstração. */
export function carregarDados() {
  return loadDB();
}

/** Grava o estado completo. Retorna false se o navegador recusar. */
export function salvarDados(db) {
  return storage.set(DB_KEY, JSON.stringify(db));
}

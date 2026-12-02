/* =====================================================================
   CÓPIA LOCAL (modo offline)
   Guarda no aparelho a última cópia dos dados da empresa e as alterações
   ainda não enviadas, para o sistema abrir e funcionar sem internet.
   ===================================================================== */
import { storage } from "../lib/utils";
import { paraTabelas, diferencas } from "./mapeamento";

const KEY = "gs-cache-online";
export function lerCache() { try { return JSON.parse(storage.get(KEY) || "null"); } catch { return null; } }
export function gravarCache(dados) {
  const atual = lerCache() || {};
  const novo = { ...atual, ...dados, salvoEm: new Date().toISOString() };
  if (!storage.set(KEY, JSON.stringify(novo))) {
    // pouco espaço: guarda pelo menos as alterações pendentes (sem histórico de atividades)
    storage.set(KEY, JSON.stringify({ ...novo, db: { ...novo.db, activities: (novo.db.activities || []).slice(0, 30) } }));
  }
}
export function limparCache() { storage.del(KEY); }
export function temPendencias(c) {
  if (!c || !c.db || !c.base) return false;
  return diferencas(c.base, paraTabelas(c.db, c.empresaId, c.userId)).length > 0;
}
export const erroDeRede = (e) => /conexão|fetch|network|offline/i.test((e && e.message) || "") || (typeof navigator !== "undefined" && navigator.onLine === false);

/* =====================================================================
   CONFIGURAÇÃO DO SISTEMA
   O endereço e a chave PÚBLICA (publishable) do Supabase vêm do arquivo
   .env (veja .env.example), que não vai para o GitHub. Sem .env, o sistema
   abre em modo de demonstração, com os dados só no navegador.
   A segurança dos dados é garantida pelas regras de acesso do banco (RLS).
   Nunca use a chave secreta (service_role) no aplicativo.
   ===================================================================== */
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY || "";

/* Modo de dados:
   "online"  → banco Supabase com login (padrão)
   "local"   → dados só neste navegador (protótipo/demonstração)
   Em visualizações que bloqueiam conexões externas, o sistema usa o modo local. */
export function modoDados() {
  if (import.meta.env.MODE === "simulado") return "simulado";
  if (import.meta.env.VITE_MODO === "local") return "local";
  if (typeof window !== "undefined" && window.claude) return "local";
  try { if (new URLSearchParams(location.search).get("modo") === "local") return "local"; } catch {}
  return SUPABASE_URL && SUPABASE_KEY ? "online" : "local";
}

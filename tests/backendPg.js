/* Adaptador de TESTE: mesma interface do Supabase, falando direto com um
   PostgreSQL local e simulando o usuário logado (RLS real). Uso: testes. */
import pg from "pg";
import { traduzirErro } from "../src/services/backend/supabase";
pg.types.setTypeParser(1082, (v) => v);   // date → texto
pg.types.setTypeParser(1184, (v) => v);   // timestamptz → texto

export function criarBackendPg(pool, getUser) {
  async function comoUsuario(fn) {
    const c = await pool.connect();
    try {
      await c.query("begin");
      const u = getUser();
      if (u) { await c.query("set local role authenticated"); await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: u, role: "authenticated" })]); }
      const r = await fn(c);
      await c.query("commit");
      return r;
    } catch (e) { await c.query("rollback").catch(() => {}); throw traduzirErro(e); } finally { c.release(); }
  }
  const id = (s) => `"${s.replace(/"/g, "")}"`;
  return {
    tipo: "pg",
    async selectAll(t, { eq, order, limite } = {}) {
      return comoUsuario(async (c) => {
        const where = eq ? Object.keys(eq).map((k, i) => `${id(k)} = $${i + 1}`).join(" and ") : "";
        const sql = `select * from ${id(t)}${where ? " where " + where : ""}${order ? ` order by ${id(order.col)} ${order.desc ? "desc" : "asc"}` : ""}${limite ? ` limit ${Number(limite)}` : ""}`;
        return (await c.query(sql, eq ? Object.values(eq) : [])).rows;
      });
    },
    async upsert(t, rows, chave = "id") {
      if (!rows.length) return;
      const cols = Object.keys(rows[0]);
      const ks = chave.split(",");
      const set = cols.filter((k) => !ks.includes(k)).map((k) => `${id(k)} = excluded.${id(k)}`).join(", ");
      await comoUsuario((c) => c.query(`insert into ${id(t)} (${cols.map(id).join(",")}) select ${cols.map(id).join(",")} from json_populate_recordset(null::${id(t)}, $1) on conflict (${ks.map(id).join(",")}) do ${set ? "update set " + set : "nothing"}`, [JSON.stringify(rows)]));
    },
    async remove(t, chave, valores) { await comoUsuario((c) => c.query(`delete from ${id(t)} where ${id(chave)}::text = any($1::text[])`, [valores])); },
    async update(t, chave, valor, campos) {
      const ks = Object.keys(campos);
      await comoUsuario((c) => c.query(`update ${id(t)} set ${ks.map((k, i) => `${id(k)} = $${i + 2}`).join(", ")} where ${id(chave)}::text = $1`, [valor, ...ks.map((k) => campos[k])]));
    },
    async rpc(fn, args) {
      const ks = Object.keys(args || {});
      return comoUsuario(async (c) => (await c.query(`select ${id(fn)}(${ks.map((k, i) => `${id(k)} => $${i + 1}`).join(", ")}) as r`, ks.map((k) => args[k]))).rows[0].r);
    },
  };
}

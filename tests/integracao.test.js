/* Teste de integração com PostgreSQL real (mesmo esquema e regras de segurança
   do Supabase). Só roda quando TEST_DATABASE_URL estiver definido. */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import pg from "pg";
import { criarBackendPg } from "./backendPg";
import { carregarEmpresa, criarSincronizador } from "../src/services/sincronizacao";
import { normalizarIds, paraTabelas } from "../src/services/mapeamento";
import { buildSeed } from "../src/data/seed";
import { computeAll } from "../src/lib/rules";
import { uuid, todayISO } from "../src/lib/utils";

const URL = process.env.TEST_DATABASE_URL;
const semVolateis = (T) => { const c = { ...T }; delete c.notificacoes_lidas; return c; };
const ordenar = (T) => Object.fromEntries(Object.entries(T).map(([k, v]) => [k, [...v].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))]));

describe.skipIf(!URL)("Banco online (PostgreSQL + RLS)", () => {
  let pool, atual = null;
  const U = { A: uuid(), B: uuid(), C: uuid(), D: uuid() };
  const be = () => criarBackendPg(pool, () => atual);
  const como = (u) => { atual = U[u]; return be(); };

  beforeAll(async () => {
    pool = new pg.Pool({ connectionString: URL });
    for (const [k, v] of Object.entries(U)) await pool.query("insert into auth.users (id, email) values ($1, $2)", [v, `${k}@teste.com`]);
  });
  afterAll(async () => { await pool.end(); });

  let empresaA, dbEnviado;
  it("cria a empresa e o administrador", async () => {
    const b = como("A");
    empresaA = await b.rpc("criar_empresa", { p_empresa: "Vigilância Teste", p_nome: "Ana Admin", p_cargo: "Gerente" });
    const r = await carregarEmpresa(b, U.A);
    expect(r.perfil.papel).toBe("administrador");
    expect(r.vazia).toBe(true);
    await expect(b.rpc("criar_empresa", { p_empresa: "Outra", p_nome: "Ana" })).rejects.toThrow(/já pertence/);
  });

  it("importa os dados de demonstração e lê de volta exatamente igual", async () => {
    const b = como("A");
    const r = await carregarEmpresa(b, U.A);
    const s = criarSincronizador({ backend: b, empresaId: empresaA, userId: U.A });
    s.base(r.db);
    dbEnviado = normalizarIds({ ...buildSeed(), settings: { ...buildSeed().settings, empresa: "Vigilância Teste" } });
    await s.agora(dbEnviado);
    const r2 = await carregarEmpresa(b, U.A);
    expect(r2.vazia).toBe(false);
    expect(ordenar(semVolateis(paraTabelas(r2.db, empresaA, U.A)))).toEqual(ordenar(semVolateis(paraTabelas(dbEnviado, empresaA, U.A))));
    const T = todayISO();
    expect(computeAll(r2.db, T, 0).kpi).toEqual(computeAll(dbEnviado, T, 0).kpi);
    expect(r2.db.employees.length).toBe(dbEnviado.employees.length);
    expect(r2.db.schedules.length).toBe(dbEnviado.schedules.length);
  });

  it("envia somente as alterações (inclusão, edição, exclusão, histórico)", async () => {
    const b = como("A");
    const r = await carregarEmpresa(b, U.A);
    const s = criarSincronizador({ backend: b, empresaId: empresaA, userId: U.A });
    s.base(r.db);
    const e0 = r.db.employees[0], c0 = r.db.cnvs[0];
    const novo = { ...e0, id: uuid(), matricula: "VG-NOVO", cadastro: 9999, nome: "Novo Funcionário Teste", cpf: "", historico: [{ data: todayISO(), texto: "Cadastro criado" }] };
    const db2 = {
      ...r.db,
      employees: [...r.db.employees.map((e) => (e.id === e0.id ? { ...e, telefone: "(11) 90000-0000", historico: [...e.historico, { data: todayISO(), texto: "Telefone alterado" }] } : e)), novo],
      schedules: r.db.schedules.slice(1),
      cnvs: r.db.cnvs.map((c) => (c.id === c0.id ? { ...c, validade: "2030-01-01", historico: [...(c.historico || []), { data: todayISO(), texto: "Renovada" }] } : c)),
      readNotifs: { "teste-1": true },
    };
    await s.agora(db2);
    const r2 = await carregarEmpresa(b, U.A);
    expect(r2.db.employees.find((e) => e.id === novo.id).nome).toBe("Novo Funcionário Teste");
    expect(r2.db.employees.find((e) => e.id === e0.id).historico.at(-1).texto).toBe("Telefone alterado");
    expect(r2.db.schedules.length).toBe(r.db.schedules.length - 1);
    expect(r2.db.cnvs.find((c) => c.id === c0.id).validade).toBe("2030-01-01");
    expect(r2.db.readNotifs["teste-1"]).toBe(true);
    // excluir funcionário apaga em cascata escalas e registros dele
    const alvo = r2.db.employees[1];
    const db3 = { ...r2.db, employees: r2.db.employees.filter((e) => e.id !== alvo.id), schedules: r2.db.schedules.filter((x) => x.empId !== alvo.id), records: r2.db.records.filter((x) => x.empId !== alvo.id), vacations: r2.db.vacations.filter((x) => x.empId !== alvo.id), cnvs: r2.db.cnvs.filter((x) => x.empId !== alvo.id), nft: r2.db.nft.filter((x) => x.empId !== alvo.id) };
    s.base(r2.db); await s.agora(db3);
    const r3 = await carregarEmpresa(b, U.A);
    expect(r3.db.employees.some((e) => e.id === alvo.id)).toBe(false);
    expect(r3.db.schedules.some((x) => x.empId === alvo.id)).toBe(false);
  });

  it("outra empresa não enxerga nada", async () => {
    const b = como("B");
    const emp = await b.rpc("criar_empresa", { p_empresa: "Concorrente", p_nome: "Beto" });
    const r = await carregarEmpresa(b, U.B);
    expect(r.vazia).toBe(true);
    expect(r.db.employees.length).toBe(0);
    // tentar gravar dado na empresa A é bloqueado
    const s = criarSincronizador({ backend: b, empresaId: empresaA, userId: U.B });
    s.base(r.db);
    await expect(s.agora({ ...r.db, postos: [{ id: uuid(), codigo: "X", nome: "Invasor", situacao: "Ativo", uniformes: [] }] })).rejects.toThrow();
    expect(emp).not.toBe(empresaA);
  });

  it("convite: usuário de consulta só lê; operador cadastra mas não altera configurações", async () => {
    const codC = await como("A").rpc("gerar_convite", { p_papel: "consulta" });
    const codD = await como("A").rpc("gerar_convite", { p_papel: "operador" });
    await como("C").rpc("aceitar_convite", { p_codigo: codC.toLowerCase(), p_nome: "Carla Consulta" });
    await expect(como("B").rpc("aceitar_convite", { p_codigo: codD, p_nome: "Beto" })).rejects.toThrow(/já pertence/);
    await como("D").rpc("aceitar_convite", { p_codigo: codD, p_nome: "Davi Operador" });
    await expect(como("D").rpc("aceitar_convite", { p_codigo: codC, p_nome: "x" })).rejects.toThrow();

    const bc = como("C"); const rc = await carregarEmpresa(bc, U.C);
    expect(rc.perfil.papel).toBe("consulta");
    expect(rc.db.employees.length).toBeGreaterThan(10);
    const sc = criarSincronizador({ backend: bc, empresaId: empresaA, userId: U.C }); sc.base(rc.db);
    await expect(sc.agora({ ...rc.db, employees: rc.db.employees.map((e, i) => (i === 0 ? { ...e, obs: "alterado" } : e)) })).rejects.toThrow(/permissão/);
    // consulta pode marcar notificação como lida
    const sc2 = criarSincronizador({ backend: bc, empresaId: empresaA, userId: U.C }); sc2.base(rc.db);
    await sc2.agora({ ...rc.db, readNotifs: { x: true } });

    const bd = como("D"); const rd = await carregarEmpresa(bd, U.D);
    const sd = criarSincronizador({ backend: bd, empresaId: empresaA, userId: U.D }); sd.base(rd.db);
    await sd.agora({ ...rd.db, employees: rd.db.employees.map((e, i) => (i === 0 ? { ...e, obs: "editado pelo operador" } : e)) });
    const sd2 = criarSincronizador({ backend: bd, empresaId: empresaA, userId: U.D }); sd2.base(rd.db);
    await expect(sd2.agora({ ...rd.db, settings: { ...rd.db.settings, feriasAlertDays: 10 } })).rejects.toThrow(/permissão/);
    // operador não pode se promover
    await expect(bd.update("perfis", "user_id", U.D, { papel: "administrador" })).rejects.toThrow(/administrador/);
    // administrador promove o operador
    await como("A").update("perfis", "user_id", U.D, { papel: "supervisor" });
    expect((await carregarEmpresa(como("D"), U.D)).perfil.papel).toBe("supervisor");
  });
});

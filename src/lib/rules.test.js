/* Testes automáticos das regras de negócio — rode com: npm test */
import { describe, it, expect } from "vitest";
import { addDays, addYears, spanMin, validCPF, maskCPF, cpfCheck } from "./utils";
import { calcRecord, findConflicts, cnvState, docState, vacationPeriods, effStatus, computeAll } from "./rules";
import { buildSeed, migrate } from "../data/seed";

const T = "2026-11-11";
const baseDb = () => ({
  settings: { jornadas: [{ id: "j1", nome: "12x36", refMin: 660 }], calcExtras: true, cnvAlertDays: [90, 60, 30], feriasAlertDays: 60, feriasControleDesde: "", asoAlertDays: 30, recAlertDays: 60 },
  employees: [{ id: "e1", nome: "Teste Um", cargo: "Vigilante", jornadaId: "j1", admissao: "2023-01-10", situacao: "Ativo", arquivado: false }],
  vacations: [], schedules: [], records: [], cnvs: [], nft: [], postos: [], readNotifs: {},
});

describe("Jornada e horas", () => {
  it("calcula plantão noturno que termina no dia seguinte", () => {
    expect(spanMin("19:00", "07:00")).toBe(720);
  });
  it("desconta intervalo e calcula horas extras pela jornada de referência", () => {
    const db = baseDb();
    const c = calcRecord(db, { empId: "e1", entrada: "07:00", saida: "20:00", intervalos: [{ inicio: "12:00", fim: "13:00" }] });
    expect(c.intervalo).toBe(60);
    expect(c.trabalhado).toBe(720);
    expect(c.extra).toBe(60);
  });
  it("não calcula extras sem jornada de referência", () => {
    const db = baseDb(); db.employees[0].jornadaId = "";
    expect(calcRecord(db, { empId: "e1", entrada: "07:00", saida: "20:00", intervalos: [] }).extra).toBe(0);
  });
  it("registro sem saída fica em aberto", () => {
    expect(calcRecord(baseDb(), { empId: "e1", entrada: "07:00", saida: "", intervalos: [] }).aberto).toBe(true);
  });
});

describe("Escalas", () => {
  it("detecta conflito de horário do mesmo funcionário, inclusive virando o dia", () => {
    const s = [
      { id: "a", empId: "e1", data: "2026-11-12", entrada: "19:00", saida: "07:00" },
      { id: "b", empId: "e1", data: "2026-11-13", entrada: "06:00", saida: "10:00" },
      { id: "c", empId: "e2", data: "2026-11-12", entrada: "19:00", saida: "07:00" },
    ];
    const { ids } = findConflicts(s);
    expect([...ids].sort()).toEqual(["a", "b"]);
  });
});

describe("Documentos com validade", () => {
  it("CNV: vencida, próxima (com faixa de alerta) e válida", () => {
    const db = baseDb();
    expect(cnvState(db, { validade: addDays(T, -1), situacao: "Regular" }, T).key).toBe("vencida");
    const p = cnvState(db, { validade: addDays(T, 25), situacao: "Regular" }, T);
    expect(p.key).toBe("proxima"); expect(p.tier).toBe(30);
    expect(cnvState(db, { validade: addDays(T, 200), situacao: "Regular" }, T).key).toBe("valida");
  });
  it("ASO/reciclagem: respeita a antecedência configurada", () => {
    expect(docState(addDays(T, 20), 30, T).key).toBe("proximo");
    expect(docState(addDays(T, 40), 30, T).key).toBe("valido");
    expect(docState(addDays(T, -3), 30, T).key).toBe("vencido");
    expect(docState("", 30, T).key).toBe("sem");
  });
});

describe("Férias", () => {
  it("separa período aquisitivo, prazo concessivo e situação", () => {
    const db = baseDb();
    const ps = vacationPeriods(db, db.employees[0], T);
    expect(ps[0].aqInicio).toBe("2023-01-10");
    expect(ps[0].aqFim).toBe("2024-01-09");
    expect(ps[0].limite).toBe("2025-01-09");
    expect(ps[0].st.key).toBe("vencida");
    expect(ps[ps.length - 1].st.key).toBe("aquisicao");
  });
  it("funcionário em gozo de férias aparece como Férias", () => {
    const db = baseDb();
    db.vacations.push({ id: "v", empId: "e1", aqInicio: "2024-01-10", inicio: addDays(T, -2), retorno: addDays(T, 10), dias: 12 });
    expect(effStatus(db, db.employees[0], T)).toBe("Férias");
  });
});

describe("Cadastro", () => {
  it("valida CPF", () => {
    const base = "123456789";
    expect(validCPF(maskCPF(base + cpfCheck(base)))).toBe(true);
    expect(validCPF("111.111.111-11")).toBe(false);
  });
});

describe("Dados de demonstração", () => {
  it("indicadores fecham: total = ativos + afastados + férias", () => {
    const db = buildSeed(); const { kpi } = computeAll(db, db.criadoEm, 0);
    expect(kpi.total).toBe(kpi.ativos + kpi.afastados + kpi.ferias);
  });
  it("códigos de posto são únicos e a migração preserva cadastros", () => {
    const db = buildSeed();
    expect(new Set(db.postos.map((p) => p.codigo)).size).toBe(db.postos.length);
    const antigo = { ...db, schemaRev: 2, postos: db.postos.map(({ codigo, centroCusto, uniformes, ...p }) => p), employees: db.employees.map(({ aso, reciclagem, ...e }) => e) };
    const m = migrate(antigo);
    expect(m.postos.every((p) => p.codigo)).toBe(true);
    expect(m.employees.length).toBe(db.employees.length);
  });
});

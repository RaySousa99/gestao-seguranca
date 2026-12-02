import { P } from "../lib/icons";
import { addDays, addMonths, addYears, cpfCheck, dayNum, fmtDate, fromMin, maskCPF, maskPhone, monthStart, norm, parseISO, spanMin, storage, toMin, todayISO } from "../lib/utils";

/* =====================================================================
   DADOS FICTÍCIOS INICIAIS (determinísticos, relativos à data de criação)
   ===================================================================== */
export const DB_KEY = "gs-data-v2";
export const THEME_KEY = "gs-theme";

export const CARGOS = ["Vigilante", "Vigilante Líder", "Supervisor Operacional", "Auxiliar Administrativo"];
export const SITUACOES = ["Ativo", "Afastado", "Férias", "Desligado"];

export function buildSeed() {
  const T = todayISO();
  const UNIF = (seed) => {
    const pecas = [["Camisa", ["P", "M", "G", "GG"]], ["Calça", ["38", "40", "42", "44", "46"]], ["Jaqueta", ["M", "G", "GG"]], ["Coturno", ["38", "39", "40", "41", "42", "43"]]];
    const out = []; let k = 0;
    pecas.forEach(([peca, tams], pi) => tams.forEach((t, ti) => { const q = (seed * 3 + pi * 5 + ti * 7) % 5; if (q > 0 || ti === 1) out.push({ id: `u${seed}_${k++}`, peca, tamanho: t, qtd: q || 1, obs: "" }); }));
    return out;
  };
  const postos = [
    { id: "p1", codigo: "PST-001", centroCusto: "1101", nome: "Shopping Vale Verde – Portaria A", cliente: "Vale Verde Empreendimentos", endereco: "Av. das Palmeiras, 1200 – Centro", cidade: "Campinas/SP", situacao: "Ativo", obs: "Acesso pela doca 3 no período noturno." },
    { id: "p2", codigo: "PST-002", centroCusto: "1102", nome: "Cond. Jardins do Sul – Guarita", cliente: "Condomínio Jardins do Sul", endereco: "Rua dos Ipês, 455 – Jardim Sul", cidade: "Campinas/SP", situacao: "Ativo", obs: "" },
    { id: "p3", codigo: "BCO-014", centroCusto: "2201", nome: "Banco Regional – Ag. Centro", cliente: "Banco Regional S.A.", endereco: "Rua XV de Novembro, 88 – Centro", cidade: "Campinas/SP", situacao: "Ativo", obs: "Posto armado. Expediente bancário." },
    { id: "p4", codigo: "HSL-RC1", centroCusto: "3301", nome: "Hospital São Lucas – Recepção", cliente: "Hospital São Lucas", endereco: "Av. Brasil, 2300 – Vila Nova", cidade: "Campinas/SP", situacao: "Ativo", obs: "" },
    { id: "p5", codigo: "MTS-G2", centroCusto: "4401", nome: "Indústria MetalSul – Guarita 2", cliente: "MetalSul Indústria", endereco: "Rod. SP-101, km 8 – Distrito Industrial", cidade: "Hortolândia/SP", situacao: "Ativo", obs: "Uso obrigatório de coturno com biqueira." },
    { id: "p6", codigo: "PST-006", centroCusto: "1103", nome: "Centro Empresarial Atlântico", cliente: "Atlântico Adm. Predial", endereco: "Av. Norte-Sul, 900 – Cambuí", cidade: "Campinas/SP", situacao: "Ativo", obs: "" },
    { id: "p7", codigo: "ADM-SEDE", centroCusto: "9000", nome: "Sede – Administrativo", cliente: "Interno", endereco: "Rua Barão de Jaguara, 410 – Centro", cidade: "Campinas/SP", situacao: "Ativo", obs: "" },
    { id: "p8", codigo: "GLN-01", centroCusto: "4402", nome: "Galpão Logístico Norte – Portaria", cliente: "Norte Logística", endereco: "Av. das Indústrias, 3100", cidade: "Sumaré/SP", situacao: "Inativo", obs: "Contrato encerrado. Mantido para histórico." },
  ].map((p, i) => ({ ...p, uniformes: p.id === "p7" ? [] : UNIF(i + 1) }));
  const jornadas = [
    { id: "j1", nome: "12x36 — 11h líquidas por plantão", refMin: 660 },
    { id: "j2", nome: "44h semanais — 8h48 por dia", refMin: 528 },
    { id: "j3", nome: "6x1 — 7h20 por dia", refMin: 440 },
  ];
  // [nome, cargo, posto, jornada, turno, admissão (anos atrás, dias extra), cenário]
  const E = [
    ["José Antônio Ribeiro", 0, "p1", "j1", "N", [6, 40]],
    ["Larissa Campos", 0, "p4", "j1", "N", [3, 120]],
    ["Fábio Monteiro", 0, "p2", "j1", "N", [4, 200]],
    ["Rafael Gonçalves", 0, "p5", "j1", "D", [2, 150]],
    ["Bruno Cardoso", 0, "p6", "j1", "D", [0, 21], "semCNV"],
    ["Vanessa Oliveira", 0, "p3", "j3", "M", [5, 300]],
    ["Leandro Freitas", 0, "p1", "j1", "D", [3, 10]],
    ["Cristiane Alves", 0, "p4", "j1", "D", [1, 250]],
    ["Ricardo Almeida", 0, "p3", "j3", "M", [7, 90]],
    ["Juliana Costa", 0, "p1", "j1", "N", [4, 60]],
    ["Marcos Vinícius Rocha", 1, "p5", "j1", "N", [8, 15]],
    ["Fernanda Lima", 0, "p4", "j1", "D", [2, 280]],
    ["André Souza", 0, "p2", "j1", "D", [5, 170]],
    ["Paulo Henrique Dias", 0, "p6", "j1", "N", null, "feriasProx23"],
    ["Carla Mendes", 0, "p1", "j1", "D", null, "feriasProx45"],
    ["Marcelo Antunes", 0, "p2", "j1", "N", null, "feriasVencida"],
    ["Ana Beatriz Prado", 0, "p4", "j1", "D", [3, 200], "emGozo"],
    ["Eduardo Pires", 0, "p5", "j1", "D", [2, 330], "emGozo2"],
    ["Gustavo Henrique Lopes", 0, "p3", "j3", "M", [4, 100], "programada"],
    ["Diego Martins", 2, "p7", "j2", "A", [9, 30]],
    ["Rogério Nunes", 0, "p6", "j1", "D", [6, 210], "afastado"],
    ["Thiago Barbosa", 0, "p2", "j1", "D", [1, 60], "incompleto"],
    ["Marina Souza", 3, "p7", "j2", "A", [3, 45]],
    ["Wellington Cruz", 0, "p5", "j1", "N", [5, 20], "desligado"],
    ["Mariana Teixeira", 0, "p1", "j1", "N", [2, 190], "programada2"],
    ["Patrícia Moura", 0, "p4", "j1", "D", [4, 140], "afastado2"],
  ];
  const admForLimite = (lim, k) => { const aqFim = addYears(addDays(T, lim), -1); return addYears(addDays(aqFim, 1), -k); };
  const employees = [], vacations = [], cnvs = [], schedules = [], records = [];
  const domains = ["gmail.com", "outlook.com", "hotmail.com"];

  E.forEach((e, i) => {
    const [nome, cargoIdx, posto, jornada, turno, admArr, cen] = e;
    let adm;
    if (cen === "feriasProx23") adm = admForLimite(23, 4);
    else if (cen === "feriasProx45") adm = admForLimite(45, 3);
    else if (cen === "feriasVencida") adm = admForLimite(-12, 3);
    else adm = addDays(addYears(T, -admArr[0]), -admArr[1]);
    const base = String(100000000 + ((i + 3) * 7919357) % 899999999).slice(0, 9);
    const first = norm(nome.split(" ")[0]), last = norm(nome.split(" ").slice(-1)[0]);
    const emp = {
      id: `e${i + 1}`, cadastro: 1001 + i, matricula: `VG-${String(2140 + i * 3)}`, nome,
      cpf: maskCPF(base + cpfCheck(base)), telefone: maskPhone(`119${String(80000000 + i * 1234567 % 19999999).slice(0, 8)}`),
      email: `${first}.${last}@${domains[i % 3]}`, cargo: CARGOS[cargoIdx], postoId: posto, jornadaId: jornada, turno,
      admissao: adm, situacao: "Ativo", afastInicio: "", afastFim: "", afastMotivo: "", arquivado: false, desligamento: "", obs: "",
      historico: [{ data: adm, texto: "Admissão registrada" }],
    };
    if (cen === "afastado") Object.assign(emp, { situacao: "Afastado", afastInicio: addDays(T, -18), afastFim: addDays(T, 12), afastMotivo: "Licença médica" });
    if (cen === "afastado2") Object.assign(emp, { situacao: "Afastado", afastInicio: addDays(T, -66), afastFim: addDays(T, 54), afastMotivo: "Licença-maternidade" });
    if (cen === "incompleto") Object.assign(emp, { telefone: "", email: "" });
    if (cen === "desligado") { Object.assign(emp, { situacao: "Desligado", arquivado: true, desligamento: addDays(T, -60) }); emp.historico.push({ data: addDays(T, -60), texto: "Funcionário desligado e arquivado" }); }
    if (cen && cen.startsWith("afastado")) emp.historico.push({ data: emp.afastInicio, texto: `Afastamento: ${emp.afastMotivo}` });
    /* ASO e exame de reciclagem */
    const asoOff = { "Thiago Barbosa": -13, "Vanessa Oliveira": 15, "Leandro Freitas": 25, "Cristiane Alves": -2 }[nome];
    const asoVal = addDays(T, asoOff != null ? asoOff : 55 + ((i * 41) % 300));
    emp.aso = { numero: `ASO-${String(4820 + i * 37)}`, emissao: addYears(asoVal, -1), validade: asoVal };
    if (cargoIdx <= 1) {
      const recOff = { "Juliana Costa": -5, "Ricardo Almeida": -20, "Marcos Vinícius Rocha": 18, "Fernanda Lima": 40 }[nome];
      const recVal = addDays(T, recOff != null ? recOff : 100 + ((i * 53) % 600));
      emp.reciclagem = { numero: `REC-${String(7310 + i * 29)}`, realizacao: addYears(recVal, -2), validade: recVal };
    } else emp.reciclagem = { numero: "", realizacao: "", validade: "" };
    if (cen === "semCNV") emp.reciclagem = { numero: "", realizacao: "", validade: "" };
    employees.push(emp);

    /* Férias: registra períodos anteriores como realizados */
    for (let k = 0; ; k++) {
      const aqIni = addYears(adm, k), aqFim = addDays(addYears(adm, k + 1), -1), limite = addYears(aqFim, 1);
      if (aqFim >= T) break;
      if (aqFim < addYears(T, -4)) continue;
      const isLast = addDays(aqFim, 365) >= T && addYears(aqFim, 1) >= T; // período ainda dentro do prazo concessivo
      if (limite < T && !(cen === "feriasVencida" && limite >= addDays(T, -30))) {
        const ini = addMonths(aqFim, 3 + (i % 6)); const ret = addDays(ini, 30);
        if (ret < T) vacations.push({ id: `v${vacations.length + 1}`, empId: emp.id, aqInicio: aqIni, inicio: ini, retorno: ret, dias: 30, obs: "", criadoEm: ini });
      } else if (isLast) {
        if (cen === "emGozo") vacations.push({ id: `v${vacations.length + 1}`, empId: emp.id, aqInicio: aqIni, inicio: addDays(T, -4), retorno: addDays(T, 26), dias: 30, obs: "", criadoEm: addDays(T, -40) });
        if (cen === "emGozo2") vacations.push({ id: `v${vacations.length + 1}`, empId: emp.id, aqInicio: aqIni, inicio: addDays(T, -2), retorno: addDays(T, 13), dias: 15, obs: "Primeira fração (15 dias)", criadoEm: addDays(T, -35) });
        if (cen === "programada") vacations.push({ id: `v${vacations.length + 1}`, empId: emp.id, aqInicio: aqIni, inicio: addDays(T, 20), retorno: addDays(T, 50), dias: 30, obs: "", criadoEm: addDays(T, -10) });
        if (cen === "programada2") vacations.push({ id: `v${vacations.length + 1}`, empId: emp.id, aqInicio: aqIni, inicio: addDays(T, 35), retorno: addDays(T, 65), dias: 30, obs: "", criadoEm: addDays(T, -6) });
      }
    }

    /* CNV */
    if (cargoIdx <= 1 && cen !== "semCNV") {
      const off = { "Ricardo Almeida": -10, "Juliana Costa": -5, "Marcos Vinícius Rocha": 12, "Fernanda Lima": 29, "André Souza": 55, "Leandro Freitas": 80 }[nome];
      const validade = addDays(T, off != null ? off : 140 + ((i * 97) % 520));
      const c = { id: `c${i + 1}`, empId: emp.id, numero: `${String(20190000 + i * 4111)}`.replace(/(\d{4})(\d{2})(\d+)/, "$1.$2.$3"), emissao: addYears(validade, -2), validade, situacao: "Regular", obs: "", historico: [] };
      if (nome === "Diego Martins") c.obs = "";
      if (nome === "Juliana Costa") { c.situacao = "Em renovação"; c.obs = "Aguardando curso de reciclagem."; }
      if (nome === "José Antônio Ribeiro") c.historico.push({ data: addDays(T, -2), texto: `Validade atualizada de ${fmtDate(addYears(validade, -2))} para ${fmtDate(validade)}` });
      if (emp.arquivado) c.situacao = "Cancelada";
      cnvs.push(c);
    }
  });

  /* Disponibilidade (para não escalar quem está de férias/afastado) */
  const unavailable = (emp, d) => {
    if (emp.arquivado) return true;
    if (emp.situacao === "Afastado" && emp.afastInicio <= d && (!emp.afastFim || d <= emp.afastFim)) return true;
    return vacations.some((v) => v.empId === emp.id && v.inicio <= d && d < v.retorno);
  };
  const TURNOS = { D: ["07:00", "19:00", "12:00"], N: ["19:00", "07:00", "00:00"], M: ["08:00", "16:20", "12:00"], A: ["08:00", "17:48", "12:00"] };
  const start = monthStart(addMonths(T, -1)), end = addDays(T, 14);
  const now = new Date(); const nowAbs = dayNum(T) * 1440 + now.getHours() * 60 + now.getMinutes();
  let sid = 1, rid = 1;
  employees.forEach((emp, i) => {
    for (let d = start; d <= end; d = addDays(d, 1)) {
      const dn = dayNum(d), wd = (parseISO(d).getDay() + 6) % 7;
      let works = false;
      if (emp.jornadaId === "j1") works = (dn + i) % 2 === 0;
      if (emp.jornadaId === "j3") works = (dn + i) % 7 !== 0;
      if (emp.jornadaId === "j2") works = wd < 5;
      if (!works) continue;
      if (unavailable(emp, d)) continue;
      const [ent, sai, intv] = TURNOS[emp.turno];
      const status = d > T && (dn + i) % 9 === 0 ? "Pendente" : "Confirmada";
      const s = { id: `s${sid++}`, empId: emp.id, postoId: emp.postoId, data: d, entrada: ent, saida: sai, intervalo: 60, status, obs: "" };
      schedules.push(s);
      /* Registros de ponto para jornadas já iniciadas */
      const sAbs = dn * 1440 + toMin(ent), eAbs = sAbs + spanMin(ent, sai);
      if (sAbs > nowAbs) continue;
      const v = (dn * 7 + i * 3) % 10;
      const entR = v === 3 ? fromMin(toMin(ent) + 10) : ent;
      const extra = v === 6 || v === 7 ? 30 : v === 8 ? 60 : v === 9 ? 90 : 0;
      const intIni = intv, intFim = fromMin(toMin(intv) + 60);
      const rec = { id: `r${rid++}`, empId: emp.id, data: d, entrada: entR, saida: "", intervalos: [], obs: "", origem: "Ponto" };
      if (eAbs + extra <= nowAbs) { rec.saida = fromMin(toMin(sai) + extra); rec.intervalos = [{ inicio: intIni, fim: intFim }]; if (extra >= 60) rec.obs = "Cobertura de rendição atrasada"; }
      else if (dn * 1440 + toMin(intFim) + (toMin(intv) < toMin(ent) ? 1440 : 0) <= nowAbs) rec.intervalos = [{ inicio: intIni, fim: intFim }];
      records.push(rec);
    }
  });
  /* Conflito intencional e escala sem cobertura (para demonstração) */
  const fabio = employees.find((e) => e.nome === "Fábio Monteiro");
  const fabioDay = schedules.find((s) => s.empId === fabio.id && s.data > addDays(T, 1)).data;
  schedules.push({ id: `s${sid++}`, empId: fabio.id, postoId: "p1", data: fabioDay, entrada: "22:00", saida: "06:00", intervalo: 60, status: "Pendente", obs: "Cobertura extra solicitada pelo cliente" });
  const ana = employees.find((e) => e.nome === "Ana Beatriz Prado");
  schedules.push({ id: `s${sid++}`, empId: ana.id, postoId: "p4", data: addDays(T, 3), entrada: "07:00", saida: "19:00", intervalo: 60, status: "Confirmada", obs: "Escala criada antes da programação de férias" });

  const nftRecords = [
    { id: "n1", empId: "e3", numero: "NFT-0001", data: addDays(T, -26), hora: "08:15", tipo: "A definir", status: "Concluído", descricao: "Registro de teste — substituir pela descrição do procedimento real.", obs: "" },
    { id: "n2", empId: "e9", numero: "NFT-0002", data: addDays(T, -19), hora: "14:40", tipo: "A definir", status: "Concluído", descricao: "Registro de teste — substituir pela descrição do procedimento real.", obs: "" },
    { id: "n3", empId: "e10", numero: "NFT-0003", data: addDays(T, -11), hora: "21:05", tipo: "A definir", status: "Em análise", descricao: "Registro de teste — substituir pela descrição do procedimento real.", obs: "Aguardando confirmação do procedimento." },
    { id: "n4", empId: "e1", numero: "NFT-0004", data: addDays(T, -6), hora: "06:50", tipo: "A definir", status: "Registrado", descricao: "Registro de teste — substituir pela descrição do procedimento real.", obs: "" },
    { id: "n5", empId: "e12", numero: "NFT-0005", data: addDays(T, -2), hora: "19:30", tipo: "A definir", status: "Registrado", descricao: "Registro de teste — substituir pela descrição do procedimento real.", obs: "" },
  ];
  const ts = (dOff, hm) => `${addDays(T, dOff)}T${hm}`;
  const activities = [
    { id: "a1", ts: ts(0, "09:12"), tipo: "funcionario", texto: "Cadastro de Thiago Barbosa atualizado" },
    { id: "a2", ts: ts(0, "08:05"), tipo: "escala", texto: "Escala extra de Fábio Monteiro criada (Shopping Vale Verde)" },
    { id: "a3", ts: ts(-1, "17:30"), tipo: "ferias", texto: "Férias de Mariana Teixeira programadas" },
    { id: "a4", ts: ts(-2, "16:10"), tipo: "cnv", texto: "CNV de José Antônio Ribeiro atualizada" },
    { id: "a5", ts: ts(-2, "11:15"), tipo: "ferias", texto: "Férias de Eduardo Pires registradas (15 dias)" },
    { id: "a6", ts: ts(-3, "10:00"), tipo: "horas", texto: "Fechamento parcial de horas conferido" },
    { id: "a7", ts: ts(-18, "09:40"), tipo: "funcionario", texto: "Afastamento de Rogério Nunes registrado" },
    { id: "a8", ts: ts(-21, "14:20"), tipo: "funcionario", texto: "Funcionário Bruno Cardoso cadastrado" },
  ];

  return {
    version: 2, schemaRev: 3, criadoEm: T,
    settings: {
      systemName: "Gestão de Segurança", empresa: "Vigilância Guardião Ltda.",
      user: { nome: "Carlos Eduardo Ramos", cargo: "Supervisor Administrativo", email: "carlos.ramos@guardiao.com.br" },
      appearance: "light", cnvAlertDays: [90, 60, 30], feriasAlertDays: 60, asoAlertDays: 30, recAlertDays: 60, feriasControleDesde: addYears(T, -2),
      jornadas, jornadaPadrao: "", calcExtras: true,
      display: { pageSize: 10, density: "normal", showActivities: true, showHoursChart: true },
      nft: { nome: "NFT/NTF", descricao: "Estrutura configurável: o significado e o procedimento ainda serão confirmados.", tipos: ["A definir"], situacoes: ["Registrado", "Em análise", "Concluído"] },
    },
    postos, employees, schedules, records, vacations, cnvs, nft: nftRecords, activities, readNotifs: {},
  };
}

/* Atualiza dados salvos de versões anteriores sem apagar o que o usuário cadastrou */
export const EMPTY_ASO = { numero: "", emissao: "", validade: "" };
export const EMPTY_REC = { numero: "", realizacao: "", validade: "" };
export function migrate(d) {
  if (!d || (d.schemaRev || 0) >= 3) return d;
  const s = buildSeed();
  let n = 1;
  const usedCodes = new Set((d.postos || []).map((p) => p.codigo).filter(Boolean));
  const postos = (d.postos || []).map((p) => {
    const sp = s.postos.find((x) => x.id === p.id && x.nome === p.nome);
    let codigo = p.codigo || (sp && sp.codigo);
    if (!codigo || (usedCodes.has(codigo) && !p.codigo)) { do { codigo = `PST-${String(100 + n++)}`; } while (usedCodes.has(codigo)); }
    usedCodes.add(codigo);
    return { codigo, centroCusto: sp ? sp.centroCusto : "", endereco: sp ? sp.endereco : "", cidade: sp ? sp.cidade : "", situacao: "Ativo", obs: sp ? sp.obs : "", uniformes: sp ? sp.uniformes : [], ...p, codigo };
  });
  const employees = (d.employees || []).map((e) => {
    const se = s.employees.find((x) => x.id === e.id && x.nome === e.nome);
    return { ...e, aso: e.aso || (se ? se.aso : { ...EMPTY_ASO }), reciclagem: e.reciclagem || (se ? se.reciclagem : { ...EMPTY_REC }) };
  });
  return { ...d, schemaRev: 3, postos, employees, settings: { asoAlertDays: 30, recAlertDays: 60, ...d.settings } };
}
export function loadDB() {
  const raw = storage.get(DB_KEY);
  if (raw) { try { const d = JSON.parse(raw); if (d && d.version === 2 && d.employees) return migrate(d); } catch {} }
  return buildSeed();
}

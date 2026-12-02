import { addDays, addYears, dayNum, diffDays, fmtDate, relDays, spanMin, toMin, validCPF } from "./utils";

/* =====================================================================
   CÁLCULOS E REGRAS
   ===================================================================== */
export const empName = (db, id) => (db.employees.find((e) => e.id === id) || {}).nome || "—";
export const postoName = (db, id) => (db.postos.find((p) => p.id === id) || {}).nome || "—";
export const postoOf = (db, id) => db.postos.find((p) => p.id === id);
export const needsRec = (emp) => /vigilante/i.test(emp.cargo || "");
/* Situação de documentos com validade (ASO, reciclagem) */
export function docState(validade, alertDays, T) {
  if (!validade) return { key: "sem", label: "Não informado", tone: "gray" };
  const d = diffDays(T, validade);
  if (d < 0) return { key: "vencido", label: `Vencido ${relDays(d)}`, short: "Vencido", tone: "red", dias: d };
  if (d <= alertDays) return { key: "proximo", label: `Vence ${relDays(d)}`, short: "Próximo do vencimento", tone: "yellow", dias: d };
  return { key: "valido", label: "Válido", short: "Válido", tone: "green", dias: d };
}
export const asoState = (db, emp, T) => docState(emp.aso && emp.aso.validade, db.settings.asoAlertDays ?? 30, T);
export const fem = (st) => ({ ...st, label: st.label.replace(/^Vencido/, "Vencida").replace(/^Válido/, "Válida").replace(/^Não informado/, "Não informada"), short: st.short && st.short.replace(/^Vencido/, "Vencida").replace(/^Válido/, "Válida") });
export const recState = (db, emp, T) => needsRec(emp) || (emp.reciclagem && emp.reciclagem.validade) ? fem(docState(emp.reciclagem && emp.reciclagem.validade, db.settings.recAlertDays ?? 60, T)) : { key: "na", label: "Não se aplica", tone: "gray" };
export const jornadaOf = (db, emp) => db.settings.jornadas.find((j) => j.id === (emp && emp.jornadaId));

export function vacationOn(db, empId, d) { return db.vacations.find((v) => v.empId === empId && v.inicio <= d && d < v.retorno); }
export function isAfastadoOn(emp, d) { return emp.situacao === "Afastado" && (!emp.afastInicio || emp.afastInicio <= d) && (!emp.afastFim || d <= emp.afastFim); }
export function effStatus(db, emp, T) {
  if (emp.arquivado || emp.situacao === "Desligado") return "Desligado";
  if (vacationOn(db, emp.id, T)) return "Férias";
  if (emp.situacao === "Afastado") return isAfastadoOn(emp, T) || !emp.afastFim ? "Afastado" : "Ativo";
  return emp.situacao;
}
export const STATUS_TONE = { Ativo: "green", Afastado: "red", "Férias": "yellow", Desligado: "gray" };
export function unavailableReason(db, emp, d) {
  if (!emp) return null;
  if (emp.arquivado || emp.situacao === "Desligado") return "desligado";
  if (vacationOn(db, emp.id, d)) return "de férias";
  if (isAfastadoOn(emp, d)) return "afastado";
  return null;
}

/* Registro de ponto */
export function calcRecord(db, r) {
  const emp = db.employees.find((e) => e.id === r.empId);
  const j = jornadaOf(db, emp);
  const intervalo = (r.intervalos || []).reduce((a, it) => a + (it.inicio && it.fim ? spanMin(it.inicio, it.fim) : 0), 0);
  if (!r.saida) return { aberto: true, intervalo, trabalhado: null, extra: 0, saldo: null, ref: j ? j.refMin : null };
  const span = spanMin(r.entrada, r.saida);
  const trabalhado = Math.max(0, span - intervalo);
  const ref = j ? j.refMin : null;
  const extra = db.settings.calcExtras && ref != null ? Math.max(0, trabalhado - ref) : 0;
  return { aberto: false, span, intervalo, trabalhado, extra, saldo: ref != null ? trabalhado - ref : null, ref };
}

/* Escalas: início/fim absolutos e conflitos */
export function schedAbs(s) { const st = dayNum(s.data) * 1440 + toMin(s.entrada); return [st, st + (spanMin(s.entrada, s.saida) || 0)]; }
export function findConflicts(list) {
  const by = {}; list.forEach((s) => (by[s.empId] = by[s.empId] || []).push(s));
  const ids = new Set(), pairs = [];
  Object.values(by).forEach((arr) => {
    const a = arr.map((s) => ({ s, r: schedAbs(s) })).sort((x, y) => x.r[0] - y.r[0]);
    for (let i = 0; i < a.length; i++) for (let k = i + 1; k < a.length && a[k].r[0] < a[i].r[1]; k++) { ids.add(a[i].s.id); ids.add(a[k].s.id); pairs.push([a[i].s, a[k].s]); }
  });
  return { ids, pairs };
}
export function conflictsFor(db, draft) {
  const [a0, a1] = schedAbs(draft);
  return db.schedules.filter((s) => s.id !== draft.id && s.empId === draft.empId).filter((s) => { const [b0, b1] = schedAbs(s); return a0 < b1 && b0 < a1; });
}
export function schedStatus(db, s, nowAbs, conflictIds) {
  const emp = db.employees.find((e) => e.id === s.empId);
  const [st, en] = schedAbs(s);
  if (en <= nowAbs) return { label: "Concluída", tone: "gray" };
  const r = unavailableReason(db, emp, s.data);
  if (r) return { label: "Sem cobertura", tone: "red", hint: `Funcionário ${r}` };
  if (conflictIds && conflictIds.has(s.id)) return { label: "Conflito", tone: "red", hint: "Horário sobreposto" };
  if (st <= nowAbs) return { label: "Em andamento", tone: "blue" };
  return s.status === "Pendente" ? { label: "Pendente", tone: "yellow" } : { label: "Confirmada", tone: "green" };
}

/* CNV */
export function cnvState(db, c, T) {
  if (!c) return { key: "sem", label: "Sem CNV", tone: "gray" };
  if (c.situacao === "Cancelada") return { key: "cancelada", label: "Cancelada", tone: "gray" };
  const d = diffDays(T, c.validade);
  const tiers = [...db.settings.cnvAlertDays].sort((a, b) => a - b);
  const max = tiers[tiers.length - 1] || 0;
  if (d < 0) return { key: "vencida", label: "Vencida", tone: "red", dias: d };
  if (d <= max) { const tier = tiers.find((t) => d <= t); return { key: "proxima", label: `Vence em ${d} dia${d === 1 ? "" : "s"}`, tone: "yellow", dias: d, tier }; }
  return { key: "valida", label: "Válida", tone: "green", dias: d };
}
export const currentCnv = (db, empId) => db.cnvs.filter((c) => c.empId === empId).sort((a, b) => (a.validade < b.validade ? 1 : -1))[0];

/* Férias: períodos aquisitivos e concessivos */
export function vacationPeriods(db, emp, T) {
  const out = []; if (!emp.admissao) return out;
  const desde = db.settings.feriasControleDesde || "";
  for (let k = 0; k < 60; k++) {
    const aqInicio = addYears(emp.admissao, k);
    if (aqInicio > T) break;
    const aqFim = addDays(addYears(emp.admissao, k + 1), -1);
    const limite = addYears(aqFim, 1);
    const rec = db.vacations.find((v) => v.empId === emp.id && v.aqInicio === aqInicio);
    if (!rec && desde && aqFim < desde) continue;
    let st;
    if (rec) {
      if (T < rec.inicio) st = rec.inicio > limite ? { key: "programada", label: "Programada após o prazo", tone: "red" } : { key: "programada", label: "Programada", tone: "blue" };
      else if (T < rec.retorno) st = { key: "gozo", label: "Em gozo", tone: "blue" };
      else st = { key: "realizada", label: "Realizada", tone: "green" };
    } else if (aqFim >= T) st = { key: "aquisicao", label: "Em aquisição", tone: "gray" };
    else {
      const d = diffDays(T, limite);
      if (d < 0) st = { key: "vencida", label: "Prazo ultrapassado", tone: "red", dias: d };
      else if (d <= db.settings.feriasAlertDays) st = { key: "proxima", label: `Prazo final ${relDays(d)}`, tone: "yellow", dias: d };
      else st = { key: "aprogramar", label: "A programar", tone: "green", dias: d };
    }
    out.push({ empId: emp.id, n: k + 1, aqInicio, aqFim, limite, rec, st });
  }
  return out;
}

/* Pendências de cadastro */
export function pendencias(db, emp, T) {
  const p = [];
  if (!emp.cpf) p.push("CPF não informado"); else if (!validCPF(emp.cpf)) p.push("CPF inválido");
  if (!emp.telefone) p.push("Telefone não informado");
  if (!emp.email) p.push("E-mail não informado");
  if (!emp.postoId) p.push("Posto de trabalho não definido");
  if (!emp.jornadaId) p.push("Jornada de referência não definida");
  if (/vigilante/i.test(emp.cargo) && !currentCnv(db, emp.id)) p.push("CNV não cadastrada");
  if (!emp.aso || !emp.aso.validade) p.push("ASO não informado");
  if (needsRec(emp) && (!emp.reciclagem || !emp.reciclagem.validade)) p.push("Exame de reciclagem não informado");
  return p;
}

/* Notificações (derivadas dos dados) */
export function buildNotifications(db, T, conflicts, nowAbs) {
  const n = [];
  const active = db.employees.filter((e) => !e.arquivado);
  active.forEach((e) => {
    const c = currentCnv(db, e.id); const st = cnvState(db, c, T);
    if (st.key === "vencida") n.push({ id: `cnvv-${c.id}-${c.validade}`, tipo: "cnv", urg: "urgente", titulo: `CNV vencida — ${e.nome}`, desc: `Venceu em ${fmtDate(c.validade)} (${relDays(st.dias)})`, data: c.validade, empId: e.id, go: { page: "cnv" } });
    if (st.key === "proxima") n.push({ id: `cnvp-${c.id}-${c.validade}-${st.tier}`, tipo: "cnv", urg: "atencao", titulo: `CNV próxima do vencimento — ${e.nome}`, desc: `Vence em ${fmtDate(c.validade)} (${relDays(st.dias)} · alerta de ${st.tier} dias)`, data: c.validade, empId: e.id, go: { page: "cnv" } });
    vacationPeriods(db, e, T).forEach((p) => {
      if (p.st.key === "vencida") n.push({ id: `ferv-${e.id}-${p.aqInicio}`, tipo: "ferias", urg: "urgente", titulo: `Férias com prazo ultrapassado — ${e.nome}`, desc: `Período ${fmtDate(p.aqInicio)} a ${fmtDate(p.aqFim)} · limite era ${fmtDate(p.limite)}`, data: p.limite, empId: e.id, go: { page: "ferias" } });
      if (p.st.key === "proxima") n.push({ id: `ferp-${e.id}-${p.aqInicio}`, tipo: "ferias", urg: "atencao", titulo: `Férias próximas do vencimento — ${e.nome}`, desc: `Conceder até ${fmtDate(p.limite)} (${relDays(p.st.dias)})`, data: p.limite, empId: e.id, go: { page: "ferias" } });
      if (p.rec && p.st.key === "programada") n.push({ id: `ferprog-${p.rec.id}`, tipo: "ferias", urg: p.st.tone === "red" ? "urgente" : "info", titulo: `Férias programadas — ${e.nome}`, desc: `${fmtDate(p.rec.inicio)} a ${fmtDate(addDays(p.rec.retorno, -1))}${p.st.tone === "red" ? " · após o prazo limite" : ""}`, data: p.rec.inicio, empId: e.id, go: { page: "ferias" } });
    });
    const as = asoState(db, e, T);
    if (as.key === "vencido") n.push({ id: `asov-${e.id}-${e.aso.validade}`, tipo: "aso", urg: "urgente", titulo: `ASO vencido — ${e.nome}`, desc: `ASO ${e.aso.numero || "sem número"} venceu em ${fmtDate(e.aso.validade)} (${relDays(as.dias)})`, data: e.aso.validade, empId: e.id, go: { page: "funcionarios", empId: e.id, tab: "docs" } });
    if (as.key === "proximo") n.push({ id: `asop-${e.id}-${e.aso.validade}`, tipo: "aso", urg: "atencao", titulo: `ASO próximo do vencimento — ${e.nome}`, desc: `ASO ${e.aso.numero || "sem número"} vence em ${fmtDate(e.aso.validade)} (${relDays(as.dias)})`, data: e.aso.validade, empId: e.id, go: { page: "funcionarios", empId: e.id, tab: "docs" } });
    const rs = recState(db, e, T);
    if (rs.key === "vencido") n.push({ id: `recv-${e.id}-${e.reciclagem.validade}`, tipo: "reciclagem", urg: "urgente", titulo: `Reciclagem vencida — ${e.nome}`, desc: `Exame ${e.reciclagem.numero || "sem identificação"} venceu em ${fmtDate(e.reciclagem.validade)} (${relDays(rs.dias)})`, data: e.reciclagem.validade, empId: e.id, go: { page: "funcionarios", empId: e.id, tab: "docs" } });
    if (rs.key === "proximo") n.push({ id: `recp-${e.id}-${e.reciclagem.validade}`, tipo: "reciclagem", urg: "atencao", titulo: `Reciclagem próxima do vencimento — ${e.nome}`, desc: `Exame ${e.reciclagem.numero || "sem identificação"} vence em ${fmtDate(e.reciclagem.validade)} (${relDays(rs.dias)})`, data: e.reciclagem.validade, empId: e.id, go: { page: "funcionarios", empId: e.id, tab: "docs" } });
    const pend = pendencias(db, e, T);
    if (pend.length) n.push({ id: `pend-${e.id}-${pend.join("|")}`, tipo: "cadastro", urg: "atencao", titulo: `Pendência de cadastro — ${e.nome}`, desc: pend.join(" · "), data: null, empId: e.id, go: { page: "funcionarios", empId: e.id } });
  });
  const seen = new Set();
  conflicts.pairs.forEach(([a, b]) => {
    if (schedAbs(b)[1] <= nowAbs) return; const key = [a.id, b.id].sort().join("-"); if (seen.has(key)) return; seen.add(key);
    n.push({ id: `conf-${key}`, tipo: "escala", urg: "urgente", titulo: `Conflito de escala — ${empName(db, a.empId)}`, desc: `${fmtDate(a.data)} ${a.entrada}–${a.saida} (${postoName(db, a.postoId)}) × ${fmtDate(b.data)} ${b.entrada}–${b.saida} (${postoName(db, b.postoId)})`, data: b.data, empId: a.empId, go: { page: "escalas", schedId: b.id } });
  });
  db.schedules.forEach((s) => {
    if (schedAbs(s)[1] <= nowAbs) return;
    const emp = db.employees.find((e) => e.id === s.empId); const r = unavailableReason(db, emp, s.data);
    if (r) n.push({ id: `cob-${s.id}-${r}`, tipo: "escala", urg: "urgente", titulo: `Escala sem cobertura — ${postoName(db, s.postoId)}`, desc: `${fmtDate(s.data)} ${s.entrada}–${s.saida}: ${emp ? emp.nome : "funcionário"} está ${r}`, data: s.data, empId: s.empId, go: { page: "escalas", schedId: s.id } });
  });
  const order = { urgente: 0, atencao: 1, info: 2 };
  return n.sort((a, b) => order[a.urg] - order[b.urg] || (a.data || "9") .localeCompare(b.data || "9"));
}
export const URG = { urgente: { label: "Urgente", tone: "red" }, atencao: { label: "Atenção", tone: "yellow" }, info: { label: "Informativo", tone: "green" } };
export const NTIPO = { cnv: { label: "CNV", icon: "badge" }, aso: { label: "ASO", icon: "doc" }, reciclagem: { label: "Reciclagem", icon: "check" }, ferias: { label: "Férias", icon: "beach" }, cadastro: { label: "Cadastro", icon: "person" }, escala: { label: "Escalas", icon: "calendar" } };

/* Agregado único usado por todas as telas */
export function computeAll(db, T, nowAbs) {
  const conflicts = findConflicts(db.schedules);
  const statusById = {}; db.employees.forEach((e) => (statusById[e.id] = effStatus(db, e, T)));
  const notArch = db.employees.filter((e) => !e.arquivado);
  const kpi = {
    total: notArch.length,
    ativos: notArch.filter((e) => statusById[e.id] === "Ativo").length,
    afastados: notArch.filter((e) => statusById[e.id] === "Afastado").length,
    ferias: notArch.filter((e) => statusById[e.id] === "Férias").length,
    desligados: db.employees.filter((e) => statusById[e.id] === "Desligado").length,
  };
  const notifications = buildNotifications(db, T, conflicts, nowAbs);
  const unread = notifications.filter((n) => !db.readNotifs[n.id]).length;
  return { conflicts, statusById, kpi, notifications, unread };
}

/* Exportação */
export function toCSV(cols, rows) {
  const esc = (v) => { const s = v == null ? "" : String(v); return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return "﻿" + [cols.map((c) => esc(c.label)).join(";"), ...rows.map((r) => cols.map((c) => esc(c.get(r))).join(";"))].join("\r\n");
}

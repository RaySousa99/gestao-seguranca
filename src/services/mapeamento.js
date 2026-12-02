/* =====================================================================
   MAPEAMENTO — converte os dados do aplicativo ⇄ tabelas do banco online
   e calcula somente o que mudou (para enviar o mínimo possível).
   ===================================================================== */
import { hashUUID, isUUID, uuid, toISO, pad } from "../lib/utils";

/* Ordem de gravação (respeita as chaves estrangeiras). Exclusões usam a ordem inversa. */
export const ORDEM_TABELAS = ["jornadas", "postos", "uniformes_posto", "funcionarios", "funcionario_historico", "escalas", "registros_ponto", "ferias", "cnvs", "cnv_historico", "nft_registros", "atividades", "notificacoes_lidas", "configuracoes"];
export const CHAVE = { notificacoes_lidas: "chave", configuracoes: "empresa_id" };
export const CONFLITO = { notificacoes_lidas: "user_id,chave", configuracoes: "empresa_id" };
export const TABELAS_CONFIG = ["configuracoes", "jornadas"];

const d = (v) => (v ? v : null);            // data vazia → null
const t = (v) => (v ? String(v).slice(0, 5) : ""); // "07:00:00" → "07:00"
const s = (v) => (v == null ? "" : String(v));
const tsParaISO = (ts) => { try { return new Date(ts).toISOString(); } catch { return new Date().toISOString(); } };
const isoParaTs = (iso) => { const x = new Date(iso); return `${toISO(x)}T${pad(x.getHours())}:${pad(x.getMinutes())}`; };

/* ---------- Aplicativo → tabelas ---------- */
export function paraTabelas(db, empresaId, userId) {
  const E = empresaId, S = db.settings;
  const T = Object.fromEntries(ORDEM_TABELAS.map((k) => [k, []]));
  S.jornadas.forEach((j) => T.jornadas.push({ id: j.id, empresa_id: E, nome: j.nome, ref_minutos: j.refMin }));
  db.postos.forEach((p) => {
    T.postos.push({ id: p.id, empresa_id: E, codigo: p.codigo, centro_custo: p.centroCusto || null, nome: p.nome, cliente: p.cliente || null, endereco: p.endereco || null, cidade: p.cidade || null, situacao: p.situacao || "Ativo", observacoes: p.obs || null });
    (p.uniformes || []).forEach((u) => T.uniformes_posto.push({ id: u.id, empresa_id: E, posto_id: p.id, peca: u.peca, tamanho: s(u.tamanho), quantidade: u.qtd === "" || u.qtd == null ? null : Number(u.qtd), observacoes: u.obs || null }));
  });
  db.employees.forEach((e) => {
    const a = e.aso || {}, r = e.reciclagem || {};
    T.funcionarios.push({ id: e.id, empresa_id: E, cadastro: Number(e.cadastro), matricula: e.matricula, nome: e.nome, cpf: e.cpf || null, telefone: e.telefone || null, email: e.email || null, cargo: e.cargo,
      posto_id: e.postoId || null, jornada_id: e.jornadaId || null, admissao: e.admissao, situacao: e.situacao === "Férias" ? "Ativo" : e.situacao, afast_motivo: e.afastMotivo || null, afast_inicio: d(e.afastInicio), afast_fim: d(e.afastFim),
      arquivado: !!e.arquivado, desligamento: d(e.desligamento), aso_numero: a.numero || null, aso_emissao: d(a.emissao), aso_validade: d(a.validade),
      reciclagem_numero: r.numero || null, reciclagem_realizacao: d(r.realizacao), reciclagem_validade: d(r.validade), observacoes: e.obs || null });
    (e.historico || []).forEach((h, i) => T.funcionario_historico.push({ id: hashUUID(`fh|${e.id}|${i}|${h.data}|${h.texto}`), empresa_id: E, funcionario_id: e.id, data: h.data, texto: h.texto }));
  });
  db.schedules.forEach((x) => T.escalas.push({ id: x.id, empresa_id: E, funcionario_id: x.empId, posto_id: x.postoId, data: x.data, entrada: x.entrada, saida: x.saida, intervalo_min: Number(x.intervalo) || 0, status: x.status || "Confirmada", observacoes: x.obs || null }));
  db.records.forEach((x) => T.registros_ponto.push({ id: x.id, empresa_id: E, funcionario_id: x.empId, data: x.data, entrada: x.entrada, saida: x.saida || null, intervalos: (x.intervalos || []).map((i) => ({ inicio: i.inicio || "", fim: i.fim || "" })), origem: x.origem || "Manual", observacoes: x.obs || null, editado_em: x.editado ? new Date(`${x.editado}T12:00`).toISOString() : null }));
  db.vacations.forEach((x) => T.ferias.push({ id: x.id, empresa_id: E, funcionario_id: x.empId, aquisitivo_inicio: x.aqInicio, inicio: x.inicio, retorno: x.retorno, dias: Number(x.dias), observacoes: x.obs || null, criado_em: x.criadoEm || x.inicio }));
  db.cnvs.forEach((c) => {
    T.cnvs.push({ id: c.id, empresa_id: E, funcionario_id: c.empId, numero: c.numero, emissao: c.emissao, validade: c.validade, situacao: c.situacao || "Regular", observacoes: c.obs || null });
    (c.historico || []).forEach((h, i) => T.cnv_historico.push({ id: hashUUID(`ch|${c.id}|${i}|${h.data}|${h.texto}`), empresa_id: E, cnv_id: c.id, data: h.data, texto: h.texto }));
  });
  db.nft.forEach((n) => T.nft_registros.push({ id: n.id, empresa_id: E, funcionario_id: n.empId, numero: n.numero, data: n.data, hora: n.hora, tipo: n.tipo || null, status: n.status || null, descricao: n.descricao, observacoes: n.obs || null, historico: n.historico || [] }));
  (db.activities || []).forEach((a) => T.atividades.push({ id: a.id, empresa_id: E, user_id: a.autor || null, momento: tsParaISO(a.ts), tipo: a.tipo, texto: a.texto }));
  Object.keys(db.readNotifs || {}).forEach((k) => T.notificacoes_lidas.push({ empresa_id: E, user_id: userId, chave: k }));
  T.configuracoes.push({ empresa_id: E, nome_sistema: S.systemName, cnv_alerta_dias: S.cnvAlertDays, ferias_alerta_dias: Number(S.feriasAlertDays), ferias_controle_desde: d(S.feriasControleDesde),
    aso_alerta_dias: Number(S.asoAlertDays ?? 30), reciclagem_alerta_dias: Number(S.recAlertDays ?? 60), calcular_extras: !!S.calcExtras, jornada_padrao_id: S.jornadaPadrao || null, nft_config: S.nft });
  return T;
}

/* ---------- Tabelas → aplicativo ---------- */
export function deTabelas(T, { empresa, perfil, usuarios, base }) {
  const by = (rows, k) => { const m = {}; (rows || []).forEach((r) => (m[r[k]] = m[r[k]] || []).push(r)); return m; };
  const unif = by(T.uniformes_posto, "posto_id"), fh = by(T.funcionario_historico, "funcionario_id"), chist = by(T.cnv_historico, "cnv_id");
  const cfg = (T.configuracoes || [])[0] || {};
  const S = base.settings;
  const settings = {
    ...S,
    systemName: cfg.nome_sistema || S.systemName, empresa: empresa ? empresa.nome : S.empresa,
    user: { nome: perfil ? perfil.nome : S.user.nome, cargo: (perfil && perfil.cargo) || "", email: (perfil && perfil.email) || "" },
    cnvAlertDays: cfg.cnv_alerta_dias || S.cnvAlertDays, feriasAlertDays: cfg.ferias_alerta_dias ?? S.feriasAlertDays, feriasControleDesde: cfg.ferias_controle_desde || "",
    asoAlertDays: cfg.aso_alerta_dias ?? 30, recAlertDays: cfg.reciclagem_alerta_dias ?? 60, calcExtras: cfg.calcular_extras ?? true, jornadaPadrao: cfg.jornada_padrao_id || "",
    nft: cfg.nft_config || S.nft,
    jornadas: (T.jornadas || []).map((j) => ({ id: j.id, nome: j.nome, refMin: j.ref_minutos })).sort((a, b) => a.nome.localeCompare(b.nome)),
  };
  const ordHist = (a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0);
  return {
    version: 2, schemaRev: 3, criadoEm: base.criadoEm, online: true,
    settings,
    postos: (T.postos || []).map((p) => ({ id: p.id, codigo: p.codigo, centroCusto: s(p.centro_custo), nome: p.nome, cliente: s(p.cliente), endereco: s(p.endereco), cidade: s(p.cidade), situacao: p.situacao, obs: s(p.observacoes),
      uniformes: (unif[p.id] || []).map((u) => ({ id: u.id, peca: u.peca, tamanho: u.tamanho, qtd: u.quantidade == null ? "" : u.quantidade, obs: s(u.observacoes) })) })),
    employees: (T.funcionarios || []).map((e) => ({ id: e.id, cadastro: e.cadastro, matricula: e.matricula, nome: e.nome, cpf: s(e.cpf), telefone: s(e.telefone), email: s(e.email), cargo: e.cargo,
      postoId: e.posto_id || "", jornadaId: e.jornada_id || "", turno: "", admissao: e.admissao, situacao: e.situacao, afastMotivo: s(e.afast_motivo), afastInicio: s(e.afast_inicio), afastFim: s(e.afast_fim),
      arquivado: !!e.arquivado, desligamento: s(e.desligamento), obs: s(e.observacoes),
      aso: { numero: s(e.aso_numero), emissao: s(e.aso_emissao), validade: s(e.aso_validade) }, reciclagem: { numero: s(e.reciclagem_numero), realizacao: s(e.reciclagem_realizacao), validade: s(e.reciclagem_validade) },
      historico: (fh[e.id] || []).sort(ordHist).map((h) => ({ data: h.data, texto: h.texto })) })),
    schedules: (T.escalas || []).map((x) => ({ id: x.id, empId: x.funcionario_id, postoId: x.posto_id, data: x.data, entrada: t(x.entrada), saida: t(x.saida), intervalo: x.intervalo_min, status: x.status, obs: s(x.observacoes) })),
    records: (T.registros_ponto || []).map((x) => ({ id: x.id, empId: x.funcionario_id, data: x.data, entrada: t(x.entrada), saida: t(x.saida), intervalos: (x.intervalos || []).map((i) => ({ inicio: i.inicio || "", fim: i.fim || "" })), obs: s(x.observacoes), origem: x.origem, ...(x.editado_em ? { editado: toISO(new Date(x.editado_em)) } : {}) })),
    vacations: (T.ferias || []).map((x) => ({ id: x.id, empId: x.funcionario_id, aqInicio: x.aquisitivo_inicio, inicio: x.inicio, retorno: x.retorno, dias: x.dias, obs: s(x.observacoes), criadoEm: x.criado_em })),
    cnvs: (T.cnvs || []).map((c) => ({ id: c.id, empId: c.funcionario_id, numero: c.numero, emissao: c.emissao, validade: c.validade, situacao: c.situacao, obs: s(c.observacoes), historico: (chist[c.id] || []).sort(ordHist).map((h) => ({ data: h.data, texto: h.texto })) })),
    nft: (T.nft_registros || []).map((n) => ({ id: n.id, empId: n.funcionario_id, numero: n.numero, data: n.data, hora: t(n.hora), tipo: s(n.tipo), status: s(n.status), descricao: n.descricao, obs: s(n.observacoes), historico: n.historico || [] })),
    activities: (T.atividades || []).slice().sort((a, b) => (a.momento < b.momento ? 1 : -1)).map((a) => ({ id: a.id, ts: isoParaTs(a.momento), tipo: a.tipo, texto: a.texto, autor: a.user_id || "" })),
    readNotifs: Object.fromEntries((T.notificacoes_lidas || []).map((n) => [n.chave, true])),
    usuarios: usuarios || [],
  };
}

/* ---------- Diferença entre dois estados ---------- */
const keyOf = (tabela, row) => row[CHAVE[tabela] || "id"];
export function diferencas(antes, depois) {
  const ops = [];
  ORDEM_TABELAS.forEach((tab) => {
    const a = new Map((antes[tab] || []).map((r) => [keyOf(tab, r), JSON.stringify(r)]));
    const b = depois[tab] || [];
    const up = b.filter((r) => a.get(keyOf(tab, r)) !== JSON.stringify(r));
    const bk = new Set(b.map((r) => keyOf(tab, r)));
    const del = [...a.keys()].filter((k) => !bk.has(k));
    if (up.length || del.length) ops.push({ tabela: tab, chave: CHAVE[tab] || "id", conflito: CONFLITO[tab] || "id", upserts: up, deletes: del });
  });
  return ops;
}
export const tabelasVazias = () => Object.fromEntries(ORDEM_TABELAS.map((k) => [k, []]));

/* ---------- IDs: converte identificadores antigos ("e1", "p3"…) para UUID ---------- */
export function normalizarIds(db) {
  const map = new Map();
  const fix = (id) => { if (!id) return id; if (isUUID(id)) return id; if (!map.has(id)) map.set(id, uuid()); return map.get(id); };
  const ns = (col) => (col || []).map((x) => ({ ...x, id: fix(x.id) }));
  const precisa = [db.employees, db.postos, db.schedules, db.records, db.vacations, db.cnvs, db.nft, db.activities, db.settings.jornadas].some((c) => (c || []).some((x) => !isUUID(x.id)))
    || (db.postos || []).some((p) => (p.uniformes || []).some((u) => !isUUID(u.id)));
  if (!precisa) return db;
  const jornadas = db.settings.jornadas.map((j) => ({ ...j, id: fix(j.id) }));
  const out = {
    ...db,
    settings: { ...db.settings, jornadas, jornadaPadrao: db.settings.jornadaPadrao ? fix(db.settings.jornadaPadrao) : "" },
    postos: db.postos.map((p) => ({ ...p, id: fix(p.id), uniformes: (p.uniformes || []).map((u) => ({ ...u, id: isUUID(u.id) ? u.id : fix(`u:${p.id}:${u.id}`) })) })),
    employees: db.employees.map((e) => ({ ...e, id: fix(e.id), postoId: fix(e.postoId) || "", jornadaId: fix(e.jornadaId) || "" })),
    schedules: db.schedules.map((x) => ({ ...x, id: fix(x.id), empId: fix(x.empId), postoId: fix(x.postoId) })),
    records: db.records.map((x) => ({ ...x, id: fix(x.id), empId: fix(x.empId) })),
    vacations: db.vacations.map((x) => ({ ...x, id: fix(x.id), empId: fix(x.empId) })),
    cnvs: db.cnvs.map((x) => ({ ...x, id: fix(x.id), empId: fix(x.empId) })),
    nft: db.nft.map((x) => ({ ...x, id: fix(x.id), empId: fix(x.empId) })),
    activities: ns(db.activities),
    readNotifs: {},
  };
  return out;
}

import { useState, useEffect, useMemo } from "react";
import { Icon } from "../../lib/icons";
import { fmtDate, fmtDur, monthEnd, monthStart, norm, nowHM, sortBy, toneStyle, wdName } from "../../lib/utils";
import { asoState, calcRecord, cnvState, effStatus, empName, jornadaOf, postoName, postoOf, recState, toCSV, vacationPeriods } from "../../lib/rules";
import { EmpSelect, Empty, PageHead, Pager, PostoSelect, copyText, getDownloads, saveFile, useApp, usePaged } from "../../components/ui";
import { plannedMin } from "../escalas/Escalas";

/* =====================================================================
   RELATÓRIOS — com exportação CSV, Excel e PDF
   ===================================================================== */
export function reportDefs(db, T) {
  const st = (e) => effStatus(db, e, T);
  const po = (e) => postoOf(db, e.postoId) || {};
  const empF = (F) => (e) => (!F.empId || e.id === F.empId) && (!F.postoId || e.postoId === F.postoId) && (!F.cc || po(e).centroCusto === F.cc);
  const DOC_OPTS = ["ASO ou reciclagem vencidos", "ASO ou reciclagem próximos do vencimento", "ASO válido", "ASO próximo do vencimento", "ASO vencido", "ASO não informado", "Reciclagem válida", "Reciclagem próxima do vencimento", "Reciclagem vencida", "Reciclagem não informada"];
  const docOk = (e, sit) => { if (!sit) return true; const a = asoState(db, e, T).key, r = recState(db, e, T).key;
    return { "ASO ou reciclagem vencidos": a === "vencido" || r === "vencido", "ASO ou reciclagem próximos do vencimento": a === "proximo" || r === "proximo", "ASO válido": a === "valido", "ASO próximo do vencimento": a === "proximo", "ASO vencido": a === "vencido", "ASO não informado": a === "sem",
      "Reciclagem válida": r === "valido", "Reciclagem próxima do vencimento": r === "proximo", "Reciclagem vencida": r === "vencido", "Reciclagem não informada": r === "sem" }[sit]; };
  return [
    { id: "funcionarios", label: "Relação de funcionários", icon: "users", desc: "Cadastro completo", filters: ["func", "posto", "cc", "sit"], sitOpts: ["Ativo", "Afastado", "Férias", "Desligado"],
      cols: [["Cadastro", (e) => e.cadastro], ["Matrícula", (e) => e.matricula], ["Nome", (e) => e.nome], ["CPF", (e) => e.cpf], ["Telefone", (e) => e.telefone], ["E-mail", (e) => e.email], ["Cargo", (e) => e.cargo], ["Cód. posto", (e) => po(e).codigo || ""], ["Posto", (e) => postoName(db, e.postoId)], ["Centro de custo", (e) => po(e).centroCusto || ""], ["Admissão", (e) => fmtDate(e.admissao)], ["Situação", st]],
      rows: (F) => sortBy(db.employees.filter((e) => empF(F)(e) && (!F.sit || st(e) === F.sit)), (e) => norm(e.nome)) },
    { id: "documentos", label: "ASO e reciclagem", icon: "doc", desc: "Documentos e exames por funcionário", filters: ["func", "posto", "cc", "sit"], sitOpts: DOC_OPTS,
      cols: [["Nome", (e) => e.nome], ["Matrícula", (e) => e.matricula], ["Cód. posto", (e) => po(e).codigo || ""], ["Posto", (e) => postoName(db, e.postoId)], ["Centro de custo", (e) => po(e).centroCusto || ""],
        ["Nº do ASO", (e) => (e.aso && e.aso.numero) || ""], ["Emissão ASO", (e) => (e.aso && e.aso.emissao ? fmtDate(e.aso.emissao) : "")], ["Validade ASO", (e) => (e.aso && e.aso.validade ? fmtDate(e.aso.validade) : "")], ["Situação ASO", (e) => { const x = asoState(db, e, T); return x.short || x.label; }],
        ["Nº reciclagem", (e) => (e.reciclagem && e.reciclagem.numero) || ""], ["Realização recicl.", (e) => (e.reciclagem && e.reciclagem.realizacao ? fmtDate(e.reciclagem.realizacao) : "")], ["Validade recicl.", (e) => (e.reciclagem && e.reciclagem.validade ? fmtDate(e.reciclagem.validade) : "")], ["Situação recicl.", (e) => { const x = recState(db, e, T); return x.short || x.label; }]],
      rows: (F) => sortBy(db.employees.filter((e) => !e.arquivado && empF(F)(e) && docOk(e, F.sit)), (e) => norm(e.nome)) },
    { id: "postos", label: "Postos de trabalho", icon: "building", desc: "Código, centro de custo e situação", filters: ["cc", "sit"], sitOpts: ["Ativo", "Inativo"],
      cols: [["Código", (p) => p.codigo], ["Nome do posto", (p) => p.nome], ["Centro de custo", (p) => p.centroCusto || ""], ["Cliente", (p) => p.cliente || ""], ["Endereço", (p) => p.endereco || ""], ["Cidade/UF", (p) => p.cidade || ""], ["Funcionários", (p) => db.employees.filter((e) => e.postoId === p.id && !e.arquivado).length], ["Situação", (p) => p.situacao], ["Observações", (p) => p.obs || ""]],
      rows: (F) => sortBy(db.postos.filter((p) => (!F.cc || p.centroCusto === F.cc) && (!F.sit || p.situacao === F.sit)), (p) => norm(p.codigo)) },
    { id: "uniformes", label: "Uniformes por posto", icon: "list", desc: "Peças e numerações", filters: ["posto", "cc"],
      cols: [["Cód. posto", (u) => u.p.codigo], ["Posto", (u) => u.p.nome], ["Centro de custo", (u) => u.p.centroCusto || ""], ["Peça", (u) => u.peca], ["Numeração / tamanho", (u) => u.tamanho], ["Quantidade", (u) => u.qtd], ["Observações", (u) => u.obs || ""]],
      rows: (F) => db.postos.filter((p) => (!F.postoId || p.id === F.postoId) && (!F.cc || p.centroCusto === F.cc)).sort((a, b) => norm(a.codigo).localeCompare(norm(b.codigo))).flatMap((p) => sortBy(p.uniformes || [], (u) => `${norm(u.peca)}-${String(u.tamanho).padStart(4, "0")}`).map((u) => ({ ...u, p }))),
      summary: (rows) => { const m = {}; rows.forEach((u) => (m[u.peca] = (m[u.peca] || 0) + (Number(u.qtd) || 0))); return "Totais por peça: " + Object.entries(m).map(([k, v]) => `${k} ${v}`).join(" · "); } },
    { id: "ativos", label: "Ativos e desligados", icon: "swap", desc: "Situação do quadro", filters: ["posto", "cc", "sit"], sitOpts: ["Ativos (inclui afastados e férias)", "Desligados"],
      cols: [["Matrícula", (e) => e.matricula], ["Nome", (e) => e.nome], ["Cargo", (e) => e.cargo], ["Situação", st], ["Admissão", (e) => fmtDate(e.admissao)], ["Desligamento", (e) => (e.desligamento ? fmtDate(e.desligamento) : "")]],
      rows: (F) => sortBy(db.employees.filter((e) => empF(F)(e) && (!F.sit || (F.sit === "Desligados" ? st(e) === "Desligado" : st(e) !== "Desligado"))), (e) => `${st(e) === "Desligado" ? 1 : 0}${norm(e.nome)}`) },
    { id: "escalas", label: "Escalas", icon: "calendar", desc: "Escalas do período", filters: ["periodo", "func", "posto", "cc"],
      cols: [["Data", (s) => fmtDate(s.data)], ["Dia", (s) => wdName(s.data)], ["Funcionário", (s) => empName(db, s.empId)], ["Posto", (s) => postoName(db, s.postoId)], ["Entrada", (s) => s.entrada], ["Saída", (s) => s.saida], ["Intervalo (min)", (s) => s.intervalo], ["Horas planejadas", (s) => fmtDur(plannedMin(s))], ["Situação", (s) => s.status], ["Observações", (s) => s.obs]],
      rows: (F) => sortBy(db.schedules.filter((s) => s.data >= F.ini && s.data <= F.fim && (!F.empId || s.empId === F.empId) && (!F.postoId || s.postoId === F.postoId) && (!F.cc || (postoOf(db, s.postoId) || {}).centroCusto === F.cc)), (s) => s.data + s.entrada + empName(db, s.empId)) },
    { id: "horas", label: "Horas trabalhadas", icon: "clock", desc: "Registros de jornada", filters: ["periodo", "func"], total: true,
      cols: [["Data", (r) => fmtDate(r.data)], ["Funcionário", (r) => empName(db, r.empId)], ["Entrada", (r) => r.entrada], ["Saída", (r) => r.saida || "em aberto"], ["Intervalo", (r) => fmtDur(calcRecord(db, r).intervalo)], ["Trabalhadas", (r) => { const c = calcRecord(db, r); return c.aberto ? "" : fmtDur(c.trabalhado); }], ["Referência", (r) => { const c = calcRecord(db, r); return c.ref != null ? fmtDur(c.ref) : ""; }], ["Extras", (r) => { const c = calcRecord(db, r); return c.extra ? fmtDur(c.extra) : ""; }]],
      rows: (F) => sortBy(db.records.filter((r) => r.data >= F.ini && r.data <= F.fim && (!F.empId || r.empId === F.empId)), (r) => r.data + r.entrada),
      summary: (rows) => { const t = rows.reduce((a, r) => { const c = calcRecord(db, r); if (!c.aberto) { a.t += c.trabalhado; a.e += c.extra; a.i += c.intervalo; } return a; }, { t: 0, e: 0, i: 0 }); return `Totais: ${fmtDur(t.t)} trabalhadas · ${fmtDur(t.i)} de intervalo · ${fmtDur(t.e)} extras`; } },
    { id: "extras", label: "Horas extras", icon: "plus", desc: "Consolidado por funcionário", filters: ["periodo", "func"],
      cols: [["Funcionário", (g) => g.nome], ["Matrícula", (g) => g.mat], ["Jornada de referência", (g) => g.jor], ["Registros", (g) => g.n], ["Dias com extras", (g) => g.dx], ["Horas trabalhadas", (g) => fmtDur(g.t)], ["Horas extras", (g) => fmtDur(g.e)]],
      rows: (F) => { const m = {}; db.records.filter((r) => r.data >= F.ini && r.data <= F.fim && (!F.empId || r.empId === F.empId)).forEach((r) => { const c = calcRecord(db, r); if (c.aberto) return; const e = db.employees.find((x) => x.id === r.empId); if (!e) return; const j = jornadaOf(db, e);
        m[e.id] = m[e.id] || { nome: e.nome, mat: e.matricula, jor: j ? j.nome : "Sem referência", n: 0, dx: 0, t: 0, e: 0 }; m[e.id].n++; m[e.id].t += c.trabalhado; m[e.id].e += c.extra; if (c.extra) m[e.id].dx++; }); return sortBy(Object.values(m), (g) => -g.e); },
      summary: (rows) => `Total de extras no período: ${fmtDur(rows.reduce((a, g) => a + g.e, 0))}` },
    { id: "ferias", label: "Férias", icon: "beach", desc: "Períodos e programação", filters: ["func", "sit"], sitOpts: ["Prazo ultrapassado", "Próximas do vencimento", "Programada", "Em gozo", "A programar", "Realizada", "Em aquisição"],
      cols: [["Funcionário", (p) => p.emp.nome], ["Admissão", (p) => fmtDate(p.emp.admissao)], ["Aquisitivo início", (p) => fmtDate(p.aqInicio)], ["Aquisitivo fim", (p) => fmtDate(p.aqFim)], ["Limite concessivo", (p) => fmtDate(p.limite)], ["Férias início", (p) => (p.rec ? fmtDate(p.rec.inicio) : "")], ["Retorno", (p) => (p.rec ? fmtDate(p.rec.retorno) : "")], ["Dias", (p) => (p.rec ? p.rec.dias : "")], ["Situação", (p) => p.st.label]],
      rows: (F) => { const map = { "Prazo ultrapassado": "vencida", "Próximas do vencimento": "proxima", Programada: "programada", "Em gozo": "gozo", "A programar": "aprogramar", Realizada: "realizada", "Em aquisição": "aquisicao" };
        return sortBy(db.employees.filter((e) => !e.arquivado && (!F.empId || e.id === F.empId)).flatMap((e) => vacationPeriods(db, e, T).map((p) => ({ ...p, emp: e }))).filter((p) => !F.sit || p.st.key === map[F.sit]), (p) => norm(p.emp.nome) + p.aqInicio); } },
    { id: "cnvprox", label: "CNVs próximas do vencimento", icon: "warn", desc: `Até ${Math.max(...db.settings.cnvAlertDays)} dias`, filters: ["func"],
      cols: [["Funcionário", (x) => x.emp.nome], ["Matrícula", (x) => x.emp.matricula], ["Nº CNV", (x) => x.c.numero], ["Emissão", (x) => fmtDate(x.c.emissao)], ["Validade", (x) => fmtDate(x.c.validade)], ["Dias restantes", (x) => x.st.dias], ["Situação", (x) => x.c.situacao]],
      rows: (F) => sortBy(db.cnvs.map((c) => ({ c, emp: db.employees.find((e) => e.id === c.empId), st: cnvState(db, c, T) })).filter((x) => x.emp && !x.emp.arquivado && x.st.key === "proxima" && (!F.empId || x.emp.id === F.empId)), (x) => x.c.validade) },
    { id: "cnvvenc", label: "CNVs vencidas", icon: "error", desc: "Validade expirada", filters: ["func"],
      cols: [["Funcionário", (x) => x.emp.nome], ["Matrícula", (x) => x.emp.matricula], ["Nº CNV", (x) => x.c.numero], ["Validade", (x) => fmtDate(x.c.validade)], ["Dias vencida", (x) => -x.st.dias], ["Situação", (x) => x.c.situacao], ["Observações", (x) => x.c.obs]],
      rows: (F) => sortBy(db.cnvs.map((c) => ({ c, emp: db.employees.find((e) => e.id === c.empId), st: cnvState(db, c, T) })).filter((x) => x.emp && !x.emp.arquivado && x.st.key === "vencida" && (!F.empId || x.emp.id === F.empId)), (x) => x.c.validade) },
    { id: "nft", label: `Registros ${db.settings.nft.nome}`, icon: "doc", desc: "Registros do período", filters: ["periodo", "func", "sit"], sitOpts: db.settings.nft.situacoes,
      cols: [["Número", (n) => n.numero], ["Data", (n) => fmtDate(n.data)], ["Horário", (n) => n.hora], ["Funcionário", (n) => empName(db, n.empId)], ["Tipo", (n) => n.tipo], ["Situação", (n) => n.status], ["Descrição", (n) => n.descricao], ["Observações", (n) => n.obs]],
      rows: (F) => sortBy(db.nft.filter((n) => n.data >= F.ini && n.data <= F.fim && (!F.empId || n.empId === F.empId) && (!F.sit || n.status === F.sit)), (n) => n.data + n.hora) },
  ];
}

export function ReportsPage() {
  const { db, T, toast } = useApp();
  const defs = useMemo(() => reportDefs(db, T), [db, T]);
  const [id, setId] = useState("funcionarios");
  const [F, setF] = useState({ ini: monthStart(T), fim: monthEnd(T), empId: "", postoId: "", cc: "", sit: "" });
  const ccs = [...new Set(db.postos.map((p) => p.centroCusto).filter(Boolean))].sort((a, b) => Number(a) - Number(b));
  const [busy, setBusy] = useState("");
  const [dlOk, setDlOk] = useState(null);
  useEffect(() => { getDownloads().then((d) => setDlOk(!!d || !window.claude)); }, []);
  const def = defs.find((x) => x.id === id);
  const rows = useMemo(() => def.rows(F), [def, F]);
  const pg = usePaged(rows, [id, F]);
  const cols = def.cols.map(([label, get]) => ({ label, get }));
  const fileBase = `${def.id}_${T}`;
  const filterText = [def.filters.includes("periodo") && `Período: ${fmtDate(F.ini)} a ${fmtDate(F.fim)}`, F.empId && def.filters.includes("func") && `Funcionário: ${empName(db, F.empId)}`, F.postoId && def.filters.includes("posto") && `Posto: ${postoName(db, F.postoId)}`, F.cc && def.filters.includes("cc") && `Centro de custo: ${F.cc}`, F.sit && def.filters.includes("sit") && `Situação: ${F.sit}`].filter(Boolean).join(" · ");
  const matrix = () => rows.map((r) => cols.map((c) => { const v = c.get(r); return v == null ? "" : v; }));
  const exportCSV = async () => { setBusy("csv"); await saveFile(`${fileBase}.csv`, toCSV(cols, rows), toast); setBusy(""); };
  const exportXLSX = async () => {
    setBusy("xlsx");
    try { const XLSX = await import("xlsx"); const ws = XLSX.utils.aoa_to_sheet([[def.label], [filterText || `Gerado em ${fmtDate(T)}`], [], cols.map((c) => c.label), ...matrix()]);
      ws["!cols"] = cols.map((c, i) => ({ wch: Math.min(40, Math.max(c.label.length, ...matrix().slice(0, 200).map((r) => String(r[i]).length)) + 2) }));
      const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, def.label.slice(0, 31).replace(/[\\/?*[\]:]/g, "")); const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" });
      await saveFile(`${fileBase}.xlsx`, buf, toast); } catch { toast("Não foi possível carregar o gerador de Excel.", "error"); }
    setBusy("");
  };
  const exportPDF = async () => {
    setBusy("pdf");
    try { const { jsPDF } = await import("jspdf"); const { autoTable } = await import("jspdf-autotable");
      const latin = (s) => String(s).replace(/[–—]/g, "-").replace(/[≤]/g, "<=").replace(/[^\x00-\xFF]/g, "");
      const doc = new jsPDF({ orientation: cols.length > 6 ? "landscape" : "portrait", unit: "pt", format: "a4" });
      doc.setFontSize(14); doc.text(latin(`${db.settings.systemName} — ${def.label}`), 40, 40);
      doc.setFontSize(9); doc.setTextColor(100); doc.text(latin(`${db.settings.empresa} · Gerado em ${fmtDate(T)} ${nowHM()}${filterText ? " · " + filterText : ""}`), 40, 56);
      autoTable(doc, { startY: 70, head: [cols.map((c) => latin(c.label))], body: matrix().map((r) => r.map(latin)), styles: { fontSize: 7.5, cellPadding: 3 }, headStyles: { fillColor: [15, 42, 79] }, alternateRowStyles: { fillColor: [245, 247, 250] }, margin: { left: 40, right: 40 } });
      if (def.summary) { doc.setFontSize(9); doc.setTextColor(20); doc.text(latin(def.summary(rows)), 40, doc.lastAutoTable.finalY + 18); }
      await saveFile(`${fileBase}.pdf`, doc.output("arraybuffer"), toast); } catch { toast("Não foi possível carregar o gerador de PDF.", "error"); }
    setBusy("");
  };
  return (<>
    <PageHead title="Relatórios" subtitle="Os relatórios usam os dados cadastrados no protótipo" />
    <select className="select rep-select" value={id} onChange={(e) => { setId(e.target.value); setF((p) => ({ ...p, sit: "" })); }} aria-label="Relatório">{defs.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select>
    <div className="report-grid">{defs.map((r) => (
      <button key={r.id} className={`rep ${r.id === id ? "sel" : ""}`} onClick={() => { setId(r.id); setF((p) => ({ ...p, sit: "" })); }}>
        <span className="alert-ico" style={toneStyle(r.id === id ? "red" : "blue")}><Icon name={r.icon} size={17} /></span><div><b>{r.label}</b><span>{r.desc}</span></div></button>))}</div>
    <div className="card">
      <div className="card-head"><h3><Icon name="table" size={18} style={{ color: "var(--chart)" }} />{def.label} <span className="tag">{rows.length} linha(s)</span></h3>
        <div className="page-actions">
          <button className="btn btn-ghost btn-sm" disabled={!rows.length || !!busy} onClick={exportCSV}><Icon name="download" size={15} />{busy === "csv" ? "Gerando…" : "CSV"}</button>
          <button className="btn btn-ghost btn-sm" disabled={!rows.length || !!busy} onClick={exportXLSX}><Icon name="download" size={15} />{busy === "xlsx" ? "Gerando…" : "Excel"}</button>
          <button className="btn btn-ghost btn-sm" disabled={!rows.length || !!busy} onClick={exportPDF}><Icon name="download" size={15} />{busy === "pdf" ? "Gerando…" : "PDF"}</button>
          <button className="btn btn-ghost btn-sm" disabled={!rows.length} onClick={() => copyText(toCSV(cols, rows).slice(1), toast)}><Icon name="copy" size={15} />Copiar CSV</button>
        </div></div>
      {dlOk === false && <div className="preview-note" style={{ borderTop: "none", paddingTop: 0 }}>Downloads não estão disponíveis nesta visualização; use “Copiar CSV” e cole em uma planilha.</div>}
      <div className="toolbar" style={{ borderTop: "1px solid var(--border)" }}>
        {def.filters.includes("periodo") && <div className="period-bar"><input type="date" className="input" value={F.ini} onChange={(e) => setF({ ...F, ini: e.target.value })} aria-label="De" /><span className="muted">até</span><input type="date" className="input" value={F.fim} onChange={(e) => setF({ ...F, fim: e.target.value })} aria-label="Até" /></div>}
        {def.filters.includes("func") && <div style={{ flex: "1 1 200px" }}><EmpSelect value={F.empId} onChange={(v) => setF({ ...F, empId: v })} allLabel="Todos os funcionários" includeArchived /></div>}
        {def.filters.includes("posto") && <div style={{ flex: "1 1 200px" }}><PostoSelect value={F.postoId} onChange={(v) => setF({ ...F, postoId: v })} allLabel="Todos os postos" includeInactive /></div>}
        {def.filters.includes("cc") && <select className="select" style={{ width: "auto" }} value={F.cc} onChange={(e) => setF({ ...F, cc: e.target.value })} aria-label="Centro de custo"><option value="">Todos os centros de custo</option>{ccs.map((c) => <option key={c} value={c}>CC {c}</option>)}</select>}
        {def.filters.includes("sit") && <select className="select" style={{ width: "auto" }} value={F.sit} onChange={(e) => setF({ ...F, sit: e.target.value })} aria-label="Situação"><option value="">Todas as situações</option>{def.sitOpts.map((o) => <option key={o}>{o}</option>)}</select>}
      </div>
      {rows.length === 0 ? <Empty icon="table" title="Nenhum dado para os filtros escolhidos" /> : (<>
        <div className="table-wrap"><table>
          <thead><tr>{cols.map((c) => <th key={c.label}>{c.label}</th>)}</tr></thead>
          <tbody>{pg.rows.map((r, i) => <tr key={i} style={{ cursor: "default" }}>{cols.map((c) => <td key={c.label} className={["Nome", "Funcionário", "Descrição", "Posto"].includes(c.label) ? "" : "nowrap"}>{String(c.get(r) ?? "")}</td>)}</tr>)}</tbody>
        </table></div>
        {def.summary && <div className="preview-note"><b>{def.summary(rows)}</b></div>}
        <Pager pg={pg} /></>)}
    </div>
  </>);
}

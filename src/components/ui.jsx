import { useState, useEffect, useContext, createContext } from "react";
import { Icon } from "../lib/icons";
import { initials, norm, sortBy, toneStyle } from "../lib/utils";

/* =====================================================================
   COMPONENTES DE INTERFACE REUTILIZÁVEIS
   ===================================================================== */
export const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);

export function useOutside(ref, onOut) {
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) onOut(); };
    document.addEventListener("mousedown", h); document.addEventListener("touchstart", h);
    return () => { document.removeEventListener("mousedown", h); document.removeEventListener("touchstart", h); };
  }, [ref, onOut]);
}

export function Modal({ title, onClose, children, footer, size, top }) {
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className={`overlay ${top ? "top" : ""}`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${size || ""}`} role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined}>
        <div className="modal-head"><h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Fechar"><Icon name="close" /></button></div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ cfg, onDone }) {
  const [txt, setTxt] = useState("");
  const blocked = cfg.typeToConfirm && norm(txt) !== norm(cfg.typeToConfirm);
  return (
    <Modal top title={cfg.title || "Confirmar"} onClose={() => onDone(false)} footer={<>
      <button className="btn btn-ghost" onClick={() => onDone(false)}>{cfg.cancelLabel || "Cancelar"}</button>
      {cfg.altLabel && <button className="btn btn-navy" onClick={() => onDone("alt")}>{cfg.altLabel}</button>}
      <button className={`btn ${cfg.danger ? "btn-primary" : "btn-navy"}`} disabled={blocked} onClick={() => onDone(true)}>{cfg.confirmLabel || "Confirmar"}</button></>}>
      <div style={{ display: "flex", gap: 12 }}>
        <span className="alert-ico" style={{ ...toneStyle(cfg.danger ? "red" : "yellow"), width: 38, height: 38 }}><Icon name={cfg.danger ? "trash" : "warn"} /></span>
        <div style={{ fontSize: 13.5, flex: 1 }}>{cfg.message}</div>
      </div>
      {cfg.typeToConfirm && (<div className="field mt"><label>Digite <b>{cfg.typeToConfirm}</b> para confirmar</label>
        <input className="input" value={txt} onChange={(e) => setTxt(e.target.value)} autoFocus /></div>)}
    </Modal>
  );
}

export const Pill = ({ tone, children, title }) => <span className={`pill ${tone || "gray"}`} title={title} style={tone === "gray" ? toneStyle("gray") : undefined}>{children}</span>;
export const Avatar = ({ name, size }) => <div className="avatar" style={size ? { width: size, height: size, fontSize: size * 0.38 } : undefined}>{initials(name)}</div>;

export function Field({ label, req, error, hint, children, full }) {
  return (
    <div className={`field ${full ? "full" : ""}`}>
      {label && <label>{label} {req && <span className="req">*</span>}</label>}
      {children}
      {error ? <div className="error">{error}</div> : hint ? <div className="hint">{hint}</div> : null}
    </div>
  );
}

export function Empty({ icon = "info", title, text, action }) {
  return (<div className="empty"><div className="big"><Icon name={icon} size={26} /></div><b style={{ color: "var(--text)" }}>{title}</b>{text && <span className="small">{text}</span>}{action}</div>);
}

export function Switch({ on, onChange, label }) {
  return <button className={`switch ${on ? "on" : ""}`} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />;
}

export function Seg({ value, onChange, options }) {
  return (<div className="seg">{options.map((o) => (
    <button key={o.value} className={value === o.value ? "active" : ""} onClick={() => onChange(o.value)}>{o.icon && <Icon name={o.icon} size={16} />}{o.label}</button>))}</div>);
}

export function Tabs({ value, onChange, options }) {
  return (<div className="tabs">{options.map((o) => (
    <button key={o.value} className={`tab ${value === o.value ? "active" : ""}`} onClick={() => onChange(o.value)}>
      {o.label}{o.count != null && o.count > 0 && <span className="count">{o.count}</span>}</button>))}</div>);
}

export function SearchInput({ value, onChange, placeholder }) {
  return (<div className="search grow"><Icon name="search" size={18} />
    <input className="input" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} /></div>);
}

export function usePaged(list, deps = []) {
  const { db } = useApp();
  const size = db.settings.display.pageSize || 10;
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), deps); // eslint-disable-line
  const pages = Math.max(1, Math.ceil(list.length / size));
  const p = Math.min(page, pages);
  return { rows: list.slice((p - 1) * size, p * size), page: p, pages, setPage, total: list.length, size };
}
export function Pager({ pg }) {
  if (pg.total <= pg.size) return pg.total ? <div className="pager"><span>{pg.total} registro{pg.total === 1 ? "" : "s"}</span></div> : null;
  const from = (pg.page - 1) * pg.size + 1, to = Math.min(pg.total, pg.page * pg.size);
  return (<div className="pager"><span>{from}–{to} de {pg.total}</span>
    <div className="btns">
      <button className="btn btn-ghost btn-sm" disabled={pg.page <= 1} onClick={() => pg.setPage(pg.page - 1)}><Icon name="chevL" size={16} />Anterior</button>
      <span style={{ alignSelf: "center" }}>{pg.page}/{pg.pages}</span>
      <button className="btn btn-ghost btn-sm" disabled={pg.page >= pg.pages} onClick={() => pg.setPage(pg.page + 1)}>Próxima<Icon name="chevR" size={16} /></button>
    </div></div>);
}

export function SortTh({ label, k, sort, setSort, className }) {
  const active = sort.k === k;
  return (<th className={`sortable ${className || ""}`} onClick={() => setSort({ k, dir: active ? -sort.dir : 1 })}>
    {label}{active && <Icon name={sort.dir > 0 ? "chevU" : "chevD"} size={14} style={{ verticalAlign: "-2px", marginLeft: 2 }} />}</th>);
}

export function EmpSelect({ value, onChange, includeArchived, allLabel, className, error, filter }) {
  const { db } = useApp();
  const list = sortBy(db.employees.filter((e) => (includeArchived || !e.arquivado || e.id === value) && (!filter || filter(e))), (e) => norm(e.nome));
  return (<select className={`select ${error ? "err" : ""} ${className || ""}`} value={value} onChange={(e) => onChange(e.target.value)} aria-label="Funcionário">
    <option value="">{allLabel || "Selecione o funcionário"}</option>
    {list.map((e) => <option key={e.id} value={e.id}>{e.nome} · {e.matricula}{e.arquivado ? " (arquivado)" : ""}</option>)}
  </select>);
}
export function PostoSelect({ value, onChange, allLabel, error, includeInactive }) {
  const { db } = useApp();
  const list = sortBy(db.postos.filter((p) => includeInactive || allLabel && allLabel.startsWith("Todos") || p.situacao !== "Inativo" || p.id === value), (p) => norm(p.codigo));
  return (<select className={`select ${error ? "err" : ""}`} value={value} onChange={(e) => onChange(e.target.value)} aria-label="Posto">
    <option value="">{allLabel || "Selecione o posto"}</option>
    {list.map((p) => <option key={p.id} value={p.id}>{p.codigo ? `${p.codigo} · ` : ""}{p.nome}{p.situacao === "Inativo" ? " (inativo)" : ""}</option>)}
  </select>);
}

export function PageHead({ title, subtitle, children }) {
  return (<div className="page-head"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{children && <div className="page-actions">{children}</div>}</div>);
}

export function StatCard({ icon, tone, value, label, sub, onClick, selected }) {
  const C = onClick ? "button" : "div";
  return (<C className={`mini ${selected ? "sel" : ""}`} onClick={onClick}>
    <div className="kpi-icon" style={toneStyle(tone)}><Icon name={icon} size={19} /></div>
    <div style={{ minWidth: 0 }}><b>{value}</b><span>{label}</span>{sub && <span style={{ display: "block", fontSize: 11 }}>{sub}</span>}</div></C>);
}

/* Formulário: estado + erros */
export function useForm(initial) {
  const [v, setV] = useState(initial);
  const [err, setErr] = useState({});
  const set = (k) => (e) => { const val = e && e.target ? (e.target.type === "checkbox" ? e.target.checked : e.target.value) : e; setV((p) => ({ ...p, [k]: val })); setErr((p) => ({ ...p, [k]: undefined })); };
  return { v, setV, err, setErr, set };
}

/* Exportação de arquivos via capability "downloads" */
export let __downloads = null, __downloadsTried = false;
export async function getDownloads() {
  if (__downloadsTried) return __downloads;
  __downloadsTried = true;
  try { if (window.claude && window.claude.use) __downloads = await window.claude.use("downloads"); } catch { __downloads = null; }
  return __downloads;
}
export async function saveFile(filename, data, toast) {
  /* Aplicativo Android: grava pela ponte nativa na pasta Downloads */
  if (window.AndroidBridge && window.AndroidBridge.salvarArquivo) {
    try {
      let bytes;
      if (typeof data === "string") bytes = new TextEncoder().encode(data);
      else if (data instanceof Blob) bytes = new Uint8Array(await data.arrayBuffer());
      else if (data instanceof ArrayBuffer) bytes = new Uint8Array(data);
      else bytes = new Uint8Array(data.buffer || data);
      let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      const r = window.AndroidBridge.salvarArquivo(filename, btoa(bin));
      if (r && r !== "ok") throw new Error(r);
      toast(`Arquivo salvo em Downloads: ${filename}`, "success"); return true;
    } catch (e) { toast(`Não foi possível salvar o arquivo: ${e.message}`, "error"); return false; }
  }
  const dl = await getDownloads();
  if (!dl) {
    if (window.claude) { toast("Download indisponível nesta visualização. Use “Copiar CSV”.", "error"); return false; }
    /* Arquivo aberto fora do Claude: download direto pelo navegador */
    try {
      const blob = data instanceof Blob ? data : new Blob([data]);
      const url = URL.createObjectURL(blob); const a = document.createElement("a");
      a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast(`Arquivo ${filename} gerado.`, "success"); return true;
    } catch { toast("Não foi possível gerar o arquivo.", "error"); return false; }
  }
  try { await dl.save({ filename, data }); toast(`Arquivo ${filename} gerado.`, "success"); return true; }
  catch (e) {
    const code = e && e.code;
    if (code === "declined") toast("Download cancelado.", "info");
    else if (code === "rate_limited") toast("Aguarde a confirmação anterior e tente novamente.", "error");
    else toast("Não foi possível gerar o arquivo neste ambiente.", "error");
    return false;
  }
}
export async function copyText(text, toast) {
  try { await navigator.clipboard.writeText(text); toast("Conteúdo copiado para a área de transferência.", "success"); }
  catch { toast("Não foi possível copiar neste navegador.", "error"); }
}

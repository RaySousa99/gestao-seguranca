import { Seg } from "../components/ui";

/* ---------------- Datas (sempre ISO local "AAAA-MM-DD") ---------------- */
export const pad = (n) => String(n).padStart(2, "0");
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseISO = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const todayISO = () => toISO(new Date());
export const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return toISO(d); };
export const addMonths = (s, n) => {
  const d = parseISO(s); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return toISO(d);
};
export const addYears = (s, n) => addMonths(s, n * 12);
export const diffDays = (a, b) => dayNum(b) - dayNum(a); // b - a
export const dayNum = (s) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
export const fmtDate = (s) => { if (!s) return "—"; const [y, m, d] = s.split("-"); return `${d}/${m}/${y}`; };
export const fmtShort = (s) => { if (!s) return "—"; const [, m, d] = s.split("-"); return `${d}/${m}`; };
export const weekStart = (s) => { const d = parseISO(s); const wd = (d.getDay() + 6) % 7; return addDays(s, -wd); };
export const monthStart = (s) => s.slice(0, 8) + "01";
export const monthEnd = (s) => addDays(addMonths(monthStart(s), 1), -1);
export const MONTHS = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
export const WD = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
export const monthLabel = (s) => `${MONTHS[Number(s.slice(5, 7)) - 1]} de ${s.slice(0, 4)}`;
export const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
export const wdName = (s) => ["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"][parseISO(s).getDay()];
export const nowHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const relDays = (n) => n === 0 ? "hoje" : n === 1 ? "amanhã" : n === -1 ? "ontem" : n > 0 ? `em ${n} dias` : `há ${-n} dias`;

/* ---------------- Tempo ---------------- */
export const toMin = (hm) => { if (!hm) return null; const [h, m] = hm.split(":").map(Number); return h * 60 + m; };
export const fromMin = (m) => `${pad(Math.floor(((m % 1440) + 1440) % 1440 / 60))}:${pad(((m % 60) + 60) % 60)}`;
export const spanMin = (a, b) => { const x = toMin(a), y = toMin(b); if (x == null || y == null) return null; let d = y - x; if (d <= 0) d += 1440; return d; };
export const fmtDur = (m) => { if (m == null || isNaN(m)) return "—"; const neg = m < 0; m = Math.abs(Math.round(m)); const h = Math.floor(m / 60), mm = m % 60; return `${neg ? "-" : ""}${h}h${mm ? pad(mm) : "00"}`; };
export const fmtHours = (m) => `${(m / 60).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h`;
export const fmtN = (n) => Number(n).toLocaleString("pt-BR");

/* ---------------- Diversos ---------------- */
/* Identificadores no formato UUID (compatível com o banco de dados online) */
export const uuid = () => {
  try { if (globalThis.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch {}
  const h = "0123456789abcdef"; let s = "";
  for (let i = 0; i < 36; i++) s += [8, 13, 18, 23].includes(i) ? "-" : i === 14 ? "4" : i === 19 ? h[8 + Math.floor(Math.random() * 4)] : h[Math.floor(Math.random() * 16)];
  return s;
};
export const uid = (_p) => uuid();
export const isUUID = (s) => typeof s === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
/* UUID determinístico a partir de um texto (para itens de histórico) */
export function hashUUID(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57, h3 = 0x12345678, h4 = 0x9e3779b9;
  for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); h3 = Math.imul(h3 ^ c, 2246822507); h4 = Math.imul(h4 ^ c, 3266489909); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h3 ^ (h3 >>> 13), 3266489909);
  h3 = Math.imul(h3 ^ (h3 >>> 16), 2246822507) ^ Math.imul(h4 ^ (h4 >>> 13), 3266489909);
  h4 = Math.imul(h4 ^ (h4 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const hex = [h1, h2, h3, h4].map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${"89ab"[parseInt(hex[16], 16) % 4]}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
export const initials = (n) => (n || "?").split(" ").filter((p) => p.length > 2 || /^[A-ZÁ-Ú]/.test(p)).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "?";
export const norm = (s) => (s || "").toString().normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const onlyDigits = (s) => (s || "").replace(/\D/g, "");
export const maskCPF = (v) => { const d = onlyDigits(v).slice(0, 11); return d.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2"); };
export const maskPhone = (v) => { const d = onlyDigits(v).slice(0, 11); if (d.length <= 10) return d.replace(/(\d{2})(\d)/, "($1) $2").replace(/(\d{4})(\d)/, "$1-$2"); return d.replace(/(\d{2})(\d)/, "($1) $2").replace(/(\d{5})(\d)/, "$1-$2"); };
export function cpfCheck(base) {
  const calc = (arr, f) => { let s = 0; arr.forEach((n, i) => (s += n * (f - i))); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  const a = base.split("").map(Number); const d1 = calc(a, 10); const d2 = calc([...a, d1], 11); return `${d1}${d2}`;
}
export const validCPF = (v) => { const d = onlyDigits(v); if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false; return cpfCheck(d.slice(0, 9)) === d.slice(9); };
export const validEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v || "");
export const storage = {
  ok: (() => { try { const k = "__gs_t"; localStorage.setItem(k, "1"); localStorage.removeItem(k); return true; } catch { return false; } })(),
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
export const toneStyle = (t) => ({
  green: { background: "var(--green-bg)", color: "var(--green)" },
  yellow: { background: "var(--yellow-bg)", color: "var(--yellow)" },
  red: { background: "var(--red-bg)", color: "var(--redt)" },
  blue: { background: "var(--blue-bg)", color: "var(--chart)" },
  navy: { background: "var(--blue-bg)", color: "var(--chart)" },
  gray: { background: "var(--surface-2)", color: "var(--muted)" },
}[t] || {});
export const sortBy = (arr, fn, dir = 1) => [...arr].sort((a, b) => { const x = fn(a), y = fn(b); return (x > y ? 1 : x < y ? -1 : 0) * dir; });

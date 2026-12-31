// أدوات مساعدة عامة (تنسيق، أمان HTML، إشعارات Toast، تصدير CSV)

export function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatNumber(num) {
  const n = Number(num) || 0;
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n);
}

export function formatCurrency(num) {
  const n = Number(num) || 0;
  return `${new Intl.NumberFormat("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n)} ر.س`;
}

export function toMillis(ts) {
  if (!ts) return Date.now();
  if (typeof ts === "number") return ts;
  if (typeof ts.toMillis === "function") return ts.toMillis();
  if (ts.seconds) return ts.seconds * 1000;
  const parsed = Date.parse(ts);
  return Number.isNaN(parsed) ? Date.now() : parsed;
}

export function formatDateTime(ts) {
  const ms = toMillis(ts);
  return new Intl.DateTimeFormat("ar-SA", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(ms));
}

export function formatRelativeTime(ts) {
  const ms = toMillis(ts);
  const diffSec = Math.floor((Date.now() - ms) / 1000);
  if (diffSec < 60) return "الآن";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `منذ ${diffMin} دقيقة`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `منذ ${diffHr} ساعة`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return "أمس";
  if (diffDay < 7) return `منذ ${diffDay} أيام`;
  return new Intl.DateTimeFormat("ar-SA", { month: "short", day: "numeric" }).format(new Date(ms));
}

export function debounce(fn, delay = 180) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

export function getStockState(item) {
  const stock = Number(item.stockQty ?? item.stock) || 0;
  const min = Number(item.minStock) || 0;
  if (stock <= 0) return { key: "out", label: "نفد المخزون", badgeClass: "badge-danger" };
  if (stock <= min) return { key: "low", label: "مخزون منخفض", badgeClass: "badge-warning" };
  return { key: "ok", label: "متوفر", badgeClass: "badge-success" };
}

export function getOrderStatusMeta(status) {
  switch (status) {
    case "pending":
      return { label: "جديدة", badgeClass: "badge-warning" };
    case "preparing":
      return { label: "قيد التجهيز", badgeClass: "badge-info" };
    case "ready_for_delivery":
      return { label: "تم التجهيز / للتسليم", badgeClass: "badge-success" };
    case "partial_backorder":
      return { label: "قيد التجهيز (ناقص)", badgeClass: "badge-warning" };
    case "dispatched":
      return { label: "تم الصرف", badgeClass: "badge-success" };
    case "cancelled":
      return { label: "ملغاة", badgeClass: "badge-muted" };
    default:
      return { label: status || "غير معروف", badgeClass: "badge-muted" };
  }
}

export function getMovementMeta(type) {
  switch (type) {
    case "IN":
      return { label: "استلام (IN)", badgeClass: "badge-success", sign: "+" };
    case "OUT":
      return { label: "صرف (OUT)", badgeClass: "badge-danger", sign: "-" };
    case "ADJUST":
      return { label: "تسوية جرد", badgeClass: "badge-info", sign: "" };
    default:
      return { label: type || "حركة", badgeClass: "badge-muted", sign: "" };
  }
}

export function showToast(message, type = "default", duration = 3200) {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.setAttribute("role", "status");
  toast.textContent = message;
  container.appendChild(toast);

  requestAnimationFrame(() => toast.classList.add("is-visible"));

  setTimeout(() => {
    toast.classList.remove("is-visible");
    setTimeout(() => toast.remove(), 260);
  }, duration);
}

export function exportToCsv(filename, headers, rows) {
  const escapeCell = (v) => {
    const s = String(v ?? "");
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const csvLines = [
    headers.map(escapeCell).join(","),
    ...rows.map((r) => r.map(escapeCell).join(","))
  ];
  // إضافة BOM لدعم اللغة العربية بشكل صحيح في Excel
  const blob = new Blob(["\uFEFF" + csvLines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function generateOrderNumber() {
  const rand = Math.floor(100 + Math.random() * 900);
  const stamp = String(Date.now()).slice(-3);
  return `ORD-${stamp}${rand}`.slice(0, 8);
}

export function normalizeArabic(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي");
}

// صورة بديلة أنيقة (SVG Data URI) تُعرض عند عدم توفر رابط صورة أو تعطل الرابط (onerror)
export const FALLBACK_IMAGE_URL =
  "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96" fill="none">
      <rect width="96" height="96" rx="18" fill="#F3F4F6"/>
      <path d="M48 26 28 36.5v23L48 70l20-10.5v-23L48 26Z" stroke="#9CA3AF" stroke-width="3" stroke-linejoin="round"/>
      <path d="m28 36.5 20 10.5 20-10.5M48 47v23" stroke="#9CA3AF" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="48" cy="47" r="3" fill="#E73841" opacity="0.25"/>
    </svg>`
  );

// محلل CSV متوافق مع RFC-4180 (يدعم علامات التنصيص والفواصل داخل الحقول والـ BOM)
export function parseCsv(text) {
  const clean = String(text || "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(field.trim());
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
      field = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      row.push(field.trim());
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell !== "")) rows.push(row);
  return rows;
}


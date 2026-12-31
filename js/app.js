// التطبيق الرئيسي — نظام إدارة المستودع المركزي لسلسلة مطاعم بيتزا
import {
  auth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "../firebase-config.js";
import { WarehouseStore } from "./store.js";
import { icon } from "./icons.js";
import {
  escapeHtml,
  formatNumber,
  formatCurrency,
  formatDateTime,
  formatRelativeTime,
  debounce,
  getStockState,
  getOrderStatusMeta,
  getMovementMeta,
  showToast,
  exportToCsv,
  normalizeArabic,
  toMillis,
  FALLBACK_IMAGE_URL,
  parseCsv
} from "./utils.js";

const GOOGLE_SHEETS_CSV_URL =
  "https://docs.google.com/spreadsheets/d/1SWNG097OGauyM_775PmX-0JGKY4vQEu4uiZUMWE6IqA/export?format=csv";

function renderItemThumb(item) {
  const raw = String(item?.imageUrl || "").trim();
  const src = raw ? raw : FALLBACK_IMAGE_URL;
  return `<img class="item-thumb" src="${escapeHtml(src)}" alt="${escapeHtml(item?.name || "صنف")}" loading="lazy" onerror="this.onerror=null;this.src='${FALLBACK_IMAGE_URL}';" />`;
}

const store = new WarehouseStore();

// حالة التطبيق المركزية
const state = {
  user: null, // { uid, email, displayName, role: 'warehouse'|'branch', branchId, branchName }
  activeView: "overview", // warehouse: overview|inventory|orders|movements|branches | branch: catalog|my-orders
  categories: [],
  items: [],
  branches: [],
  users: [],
  orders: [],
  movements: [],
  // فلاتر المخزون
  invSearch: "",
  invFilter: "all", // all | low | out | <categoryId>
  openCategories: new Set(["flour-dough"]),
  // فلاتر الطلبيات
  ordFilter: "all", // all | pending | preparing | dispatched | cancelled
  // فلاتر الحركات
  movFilter: "all", // all | IN | OUT | ADJUST
  movDateFilter: "all", // all | today | 7d | 30d
  movBranchFilter: "all", // all | <branchId>
  movSearch: "",
  // سلة الفرع
  cart: new Map(), // itemId -> qty
  branchSearch: "",
  branchFilter: "all",
  branchOpenCats: new Set(["flour-dough"]),
  cartPriority: "normal",
  cartNotes: "",
  // درج الطلبية المفتوح حالياً
  activeOrderDraft: null,
  activeOrderId: null
};

// عناصر DOM الأساسية
const els = {
  loader: document.getElementById("app-loader"),
  loginView: document.getElementById("login-view"),
  loginForm: document.getElementById("login-form"),
  loginEmail: document.getElementById("login-email"),
  loginPassword: document.getElementById("login-password"),
  loginError: document.getElementById("login-error"),
  loginSubmit: document.getElementById("login-submit"),
  loginSpinner: document.getElementById("login-spinner"),
  loginSubmitText: document.getElementById("login-submit-text"),
  shell: document.getElementById("app-shell"),
  topbarSubtitle: document.getElementById("topbar-subtitle"),
  userAvatar: document.getElementById("user-avatar"),
  userName: document.getElementById("user-name"),
  logoutBtn: document.getElementById("logout-btn"),
  mainNav: document.getElementById("main-nav"),
  mainContent: document.getElementById("main-content"),
  floatingCartBar: document.getElementById("floating-cart-bar"),
  openCartBtn: document.getElementById("open-cart-btn"),
  cartCountBadge: document.getElementById("cart-count-badge"),
  cartTotalUnits: document.getElementById("cart-total-units"),
  cartArrowIcon: document.getElementById("cart-arrow-icon"),
  // Overlays
  modalBackdrop: document.getElementById("modal-backdrop"),
  modalTitle: document.getElementById("modal-title"),
  modalBody: document.getElementById("modal-body"),
  modalFooter: document.getElementById("modal-footer"),
  drawerBackdrop: document.getElementById("drawer-backdrop"),
  drawerTitle: document.getElementById("drawer-title"),
  drawerSubtitle: document.getElementById("drawer-subtitle"),
  drawerBody: document.getElementById("drawer-body"),
  drawerFooter: document.getElementById("drawer-footer"),
  sheetBackdrop: document.getElementById("sheet-backdrop"),
  sheetTitle: document.getElementById("sheet-title"),
  sheetSubtitle: document.getElementById("sheet-subtitle"),
  sheetBody: document.getElementById("sheet-body"),
  sheetFooter: document.getElementById("sheet-footer")
};

// تهيئة الأيقونات الثابتة في الهيكل
els.logoutBtn.innerHTML = icon("logOut", 18);
els.cartArrowIcon.innerHTML = icon("chevronLeft", 16);
document.querySelectorAll("[data-close-modal]").forEach((b) => (b.innerHTML = icon("x", 18)));
document.querySelectorAll("[data-close-drawer]").forEach((b) => (b.innerHTML = icon("x", 18)));
document.querySelectorAll("[data-close-sheet]").forEach((b) => (b.innerHTML = icon("x", 18)));

// ---------- أدوات النوافذ المنبثقة والأدراج ----------
function openModal({ title, bodyHtml, footerHtml = "" }) {
  els.modalTitle.textContent = title;
  els.modalBody.innerHTML = bodyHtml;
  if (footerHtml) {
    els.modalFooter.innerHTML = footerHtml;
    els.modalFooter.classList.remove("hidden");
  } else {
    els.modalFooter.innerHTML = "";
    els.modalFooter.classList.add("hidden");
  }
  els.modalBackdrop.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function closeModal() {
  els.modalBackdrop.classList.add("hidden");
  syncBodyScroll();
}

function openDrawer({ title, subtitle = "", bodyHtml, footerHtml = "" }) {
  els.drawerTitle.textContent = title;
  els.drawerSubtitle.textContent = subtitle;
  els.drawerBody.innerHTML = bodyHtml;
  if (footerHtml) {
    els.drawerFooter.innerHTML = footerHtml;
    els.drawerFooter.classList.remove("hidden");
  } else {
    els.drawerFooter.innerHTML = "";
    els.drawerFooter.classList.add("hidden");
  }
  els.drawerBackdrop.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function closeDrawer() {
  els.drawerBackdrop.classList.add("hidden");
  state.activeOrderId = null;
  state.activeOrderDraft = null;
  syncBodyScroll();
}

function openSheet({ title, subtitle = "", bodyHtml, footerHtml = "" }) {
  els.sheetTitle.textContent = title;
  els.sheetSubtitle.textContent = subtitle;
  els.sheetBody.innerHTML = bodyHtml;
  els.sheetFooter.innerHTML = footerHtml;
  els.sheetBackdrop.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function closeSheet() {
  els.sheetBackdrop.classList.add("hidden");
  syncBodyScroll();
}

function syncBodyScroll() {
  const anyOpen =
    !els.modalBackdrop.classList.contains("hidden") ||
    !els.drawerBackdrop.classList.contains("hidden") ||
    !els.sheetBackdrop.classList.contains("hidden");
  document.body.style.overflow = anyOpen ? "hidden" : "";
}

// إغلاق النوافذ بالضغط على الخلفية أو زر Esc
els.modalBackdrop.addEventListener("click", (e) => {
  if (e.target === els.modalBackdrop || e.target.closest("[data-close-modal]")) closeModal();
});
els.drawerBackdrop.addEventListener("click", (e) => {
  if (e.target === els.drawerBackdrop || e.target.closest("[data-close-drawer]")) closeDrawer();
});
els.sheetBackdrop.addEventListener("click", (e) => {
  if (e.target === els.sheetBackdrop || e.target.closest("[data-close-sheet]")) closeSheet();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!els.modalBackdrop.classList.contains("hidden")) closeModal();
    else if (!els.drawerBackdrop.classList.contains("hidden")) closeDrawer();
    else if (!els.sheetBackdrop.classList.contains("hidden")) closeSheet();
  }
});

// ---------- تسجيل الدخول وإدارة الجلسة ----------
function showLogin() {
  els.loader.classList.add("hidden");
  els.shell.classList.add("hidden");
  els.floatingCartBar.classList.add("hidden");
  els.loginView.classList.remove("hidden");
}

function showAppShell() {
  els.loader.classList.add("hidden");
  els.loginView.classList.add("hidden");
  els.shell.classList.remove("hidden");

  const name = state.user?.displayName || (state.user?.role === "branch" ? state.user?.branchName : "مدير المستودع");
  els.userName.textContent = name;
  els.userAvatar.textContent = (name || "م").trim().charAt(0);
  els.topbarSubtitle.textContent = state.user?.role === "branch"
    ? `${state.user?.branchName || "بوابة الفرع"} — طلب مستلزمات`
    : "بوابة المستودع المركزي";

  renderNav();
  renderCurrentView();
  updateFloatingCartBar();
}

function startSubscriptions() {
  store.subscribeAll({
    onCategories: (cats) => {
      state.categories = cats;
      renderCurrentView();
    },
    onItems: (items) => {
      state.items = items;
      renderNav();
      renderCurrentView();
      updateFloatingCartBar();
    },
    onBranches: (branches) => {
      state.branches = branches;
      renderCurrentView();
    },
    onOrders: (orders) => {
      state.orders = orders;
      renderNav();
      renderCurrentView();
    },
    onMovements: (movements) => {
      state.movements = movements;
      renderCurrentView();
    },
    onError: (err, label) => {
      if (err?.code === "permission-denied") {
        showToast("تنبيه: صلاحيات الحساب غير مهيأة بعد، يرجى التواصل مع الإدارة.", "warning", 5000);
      } else {
        showToast(`تعذر تحميل بيانات ${label}`, "error");
      }
    }
  });

  if (state.user?.role === "warehouse") {
    store.subscribeUsers(
      (users) => {
        state.users = users;
        if (state.activeView === "branches") renderBranchesView();
      },
      (err) => {
        console.warn("Could not subscribe users:", err);
      }
    );
  } else if (state.user?.uid) {
    store.subscribeUserProfile(state.user.uid, (profile) => {
      const nextBranchId = profile.branchId || state.user.branchId;
      const nextBranchName = profile.branchName || state.user.branchName;
      const nextDisplayName = profile.displayName || nextBranchName || state.user.displayName;
      if (
        nextBranchId !== state.user.branchId ||
        nextBranchName !== state.user.branchName ||
        nextDisplayName !== state.user.displayName
      ) {
        state.user = {
          ...state.user,
          branchId: nextBranchId,
          branchName: nextBranchName,
          displayName: nextDisplayName
        };
        els.userName.textContent = nextDisplayName;
        els.userAvatar.textContent = (nextDisplayName || "م").trim().charAt(0);
        els.topbarSubtitle.textContent = `${nextBranchName || "بوابة الفرع"} — طلب مستلزمات`;
        renderNav();
        renderCurrentView();
      }
    });
  }
}

function setLoginLoading(loading) {
  els.loginSubmit.disabled = loading;
  if (els.loginSpinner) els.loginSpinner.classList.toggle("hidden", !loading);
  if (els.loginSubmitText) {
    els.loginSubmitText.textContent = loading ? "جاري تسجيل الدخول..." : "تسجيل الدخول";
  }
}

els.loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = els.loginEmail.value.trim();
  const password = els.loginPassword.value;
  els.loginError.classList.add("hidden");

  if (!email || !password) {
    els.loginError.textContent = "يرجى إدخال البريد الإلكتروني وكلمة المرور.";
    els.loginError.classList.remove("hidden");
    return;
  }

  setLoginLoading(true);
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    let msg = "تعذر تسجيل الدخول. تأكد من صحة البيانات.";
    if (err?.code === "auth/invalid-credential" || err?.code === "auth/wrong-password" || err?.code === "auth/user-not-found") {
      msg = "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
    } else if (err?.code === "auth/invalid-email") {
      msg = "صيغة البريد الإلكتروني غير صحيحة.";
    } else if (err?.code === "auth/too-many-requests") {
      msg = "محاولات كثيرة جداً، يرجى الانتظار قليلاً ثم المحاولة.";
    } else if (err?.code === "auth/network-request-failed") {
      msg = "لا يوجد اتصال بالإنترنت حالياً.";
    }
    els.loginError.textContent = msg;
    els.loginError.classList.remove("hidden");
  } finally {
    setLoginLoading(false);
  }
});

els.logoutBtn.addEventListener("click", async () => {
  store.cleanup();
  state.cart.clear();
  state.users = [];
  await signOut(auth);
});

const ADMIN_EMAILS = ["mhm021@warehouse.com"];
const KNOWN_BRANCH_EMAILS = {
  "osm022@warehouse.com": { branchId: "branch-osm022", branchName: "فرع osm022" },
  "sam01@warehouse.com": { branchId: "branch-sam01", branchName: "فرع sam01" }
};

function resolveRoleFromEmail(rawEmail) {
  const email = String(rawEmail || "").toLowerCase().trim();
  return ADMIN_EMAILS.includes(email) ? "warehouse" : "branch";
}

onAuthStateChanged(auth, async (fbUser) => {
  if (!fbUser) {
    state.user = null;
    state.users = [];
    store.cleanup();
    showLogin();
    return;
  }

  const normalizedEmail = String(fbUser.email || "").toLowerCase().trim();
  const role = resolveRoleFromEmail(normalizedEmail);
  const knownBranch = KNOWN_BRANCH_EMAILS[normalizedEmail] || null;

  // تأكد من وجود مستند المستخدم في collection users دون الكتابة فوق بيانات ربط الفرع
  try {
    await store.ensureUserDocument(fbUser.uid, { email: normalizedEmail, role });
  } catch (err) {
    console.warn("Could not ensure user document:", err);
  }

  let profile = null;
  try {
    profile = await store.getUserProfile(fbUser.uid);
  } catch (err) {
    console.warn("Could not read user profile:", err);
  }

  const branchId = role === "branch"
    ? (profile?.branchId || knownBranch?.branchId || normalizedEmail.split("@")[0] || "branch-default")
    : "";
  const branchName = role === "branch"
    ? (profile?.branchName || knownBranch?.branchName || `فرع ${normalizedEmail.split("@")[0]}`)
    : "";

  state.user = {
    uid: fbUser.uid,
    email: normalizedEmail,
    displayName: profile?.displayName || fbUser.displayName || (role === "warehouse" ? "مدير المستودع" : branchName),
    role,
    branchId,
    branchName
  };
  state.activeView = role === "branch" ? "catalog" : "overview";
  startSubscriptions();
  showAppShell();
});

// ---------- التنقل العلوي ----------
function renderNav() {
  if (!state.user) return;
  const pendingCount = state.orders.filter(
    (o) => o.status === "pending" || o.status === "preparing" || o.status === "partial_backorder"
  ).length;

  const tabs = state.user.role === "branch"
    ? [
        { id: "catalog", label: "طلب مستلزمات", icon: "shoppingCart" },
        { id: "my-orders", label: "طلباتي", icon: "clipboardList", count: state.orders.filter((o) => o.branchId === state.user.branchId && o.status !== "dispatched" && o.status !== "ready_for_delivery" && o.status !== "cancelled").length }
      ]
    : [
        { id: "overview", label: "نظرة عامة", icon: "layoutGrid" },
        { id: "inventory", label: "المخزون", icon: "package" },
        { id: "orders", label: "الطلبيات", icon: "clipboardList", count: pendingCount },
        { id: "movements", label: "الحركات", icon: "arrowLeftRight" },
        { id: "branches", label: "الأفرع", icon: "store" }
      ];

  els.mainNav.innerHTML = tabs
    .map(
      (t) => `
      <button type="button" class="nav-tab ${state.activeView === t.id ? "is-active" : ""}" data-nav="${t.id}">
        ${icon(t.icon, 16)}
        <span>${t.label}</span>
        ${t.count ? `<span class="nav-badge">${t.count}</span>` : ""}
      </button>
    `
    )
    .join("");

  els.mainNav.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeView = btn.dataset.nav;
      renderNav();
      renderCurrentView();
      updateFloatingCartBar();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });
}

function renderCurrentView() {
  if (!state.user) return;
  const isBranch = state.user.role === "branch";

  if (isBranch) {
    if (state.activeView === "my-orders") renderBranchOrders();
    else renderBranchCatalog();
    return;
  }

  switch (state.activeView) {
    case "inventory":
      renderWarehouseInventory();
      break;
    case "orders":
      renderWarehouseOrders();
      break;
    case "movements":
      renderWarehouseMovements();
      break;
    case "branches":
      renderBranchesView();
      break;
    default:
      renderWarehouseOverview();
      break;
  }
}

// ============================================================================
// بوابة المستودع المركزي — 1) نظرة عامة
// ============================================================================
function renderWarehouseOverview() {
  const totalItems = state.items.length;
  const outCount = state.items.filter((i) => getStockState(i).key === "out").length;
  const lowOnlyCount = state.items.filter((i) => getStockState(i).key === "low").length;
  const lowItems = state.items.filter((i) => {
    const s = getStockState(i).key;
    return s === "low" || s === "out";
  });
  const totalAlerts = lowItems.length;
  const hasAlerts = totalAlerts > 0;

  const pendingOrders = state.orders.filter(
    (o) => o.status === "pending" || o.status === "preparing" || o.status === "partial_backorder"
  );
  const newOrdersCount = state.orders.filter((o) => o.status === "pending").length;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayMovs = state.movements.filter((m) => toMillis(m.createdAt) >= todayStart.getTime()).length;

  const todayLabel = new Intl.DateTimeFormat("ar-SA", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric"
  }).format(new Date());

  const emptyCatalogBanner = totalItems === 0
    ? `
      <div class="surface-section">
        <div class="empty-state">
          <div class="empty-icon">${icon("refresh", 24)}</div>
          <h3>لا توجد أصناف في المخزون حالياً</h3>
          <p>اسحب قائمة الأصناف الحقيقية مباشرة من Google Sheets عبر زر "تحديث المنتجات" في تبويب المخزون.</p>
          <button type="button" class="btn btn-primary" data-jump="inventory">
            ${icon("package", 16)} الانتقال إلى المخزون
          </button>
        </div>
      </div>
    `
    : "";

  const alertSummaryText = hasAlerts
    ? `${formatNumber(outCount)} نفد بالكامل • ${formatNumber(lowOnlyCount)} مخزون منخفض`
    : "جميع الأصناف متوفرة ضمن الحد الآمن ولا توجد نواقص حالياً";

  els.mainContent.innerHTML = `
    <div class="overview-date-bar">
      <p class="overview-date-label">${escapeHtml(todayLabel)}</p>
    </div>

    ${emptyCatalogBanner}

    <section class="alert-hero-card ${hasAlerts ? "is-alert" : "is-ok"}" aria-label="تنبيهات المخزون">
      <div class="alert-hero-main">
        <span class="alert-hero-eyebrow">تنبيهات المخزون</span>
        <div class="alert-hero-value-row">
          <span class="alert-hero-value">${formatNumber(totalAlerts)}</span>
          <p class="alert-hero-desc">${alertSummaryText}</p>
        </div>
      </div>
      <div class="alert-hero-cta">
        <button type="button" class="btn ${hasAlerts ? "btn-primary" : "btn-outline"}" data-jump="inventory-out">
          عرض الكل
        </button>
      </div>
    </section>

    <div class="overview-kpi-row">
      <button type="button" class="mini-kpi-card" data-jump="orders-pending">
        <div>
          <div class="mini-kpi-label">طلبيات بانتظار الصرف</div>
          <div class="mini-kpi-meta">${formatNumber(newOrdersCount)} جديدة</div>
        </div>
        <div class="mini-kpi-value">${formatNumber(pendingOrders.length)}</div>
      </button>

      <button type="button" class="mini-kpi-card" data-jump="inventory">
        <div>
          <div class="mini-kpi-label">إجمالي الأصناف</div>
          <div class="mini-kpi-meta">${formatNumber(state.categories.length)} تصنيفات</div>
        </div>
        <div class="mini-kpi-value">${formatNumber(totalItems)}</div>
      </button>

      <button type="button" class="mini-kpi-card" data-jump="movements-today">
        <div>
          <div class="mini-kpi-label">حركات اليوم</div>
          <div class="mini-kpi-meta">إجمالي السجل: ${formatNumber(state.movements.length)}</div>
        </div>
        <div class="mini-kpi-value">${formatNumber(todayMovs)}</div>
      </button>
    </div>

    <div class="overview-split">
      <section class="surface-section">
        <div class="section-header">
          <h2 class="section-title">${icon("clock", 17)} الطلبيات النشطة</h2>
          <button type="button" class="section-link" data-jump="orders">عرض الكل</button>
        </div>
        <div class="list-rows">
          ${pendingOrders.length
            ? pendingOrders.slice(0, 5).map((ord) => renderOrderRowHtml(ord)).join("")
            : `<div class="empty-state" style="padding:32px 16px;"><h3>لا توجد طلبيات معلقة</h3><p style="margin:0;">كل طلبات الأفرع تم تجهيزها وصرفها.</p></div>`}
        </div>
      </section>

      <section class="surface-section">
        <div class="section-header">
          <h2 class="section-title">${icon("alertTriangle", 17)} أصناف تحتاج توريداً</h2>
          <button type="button" class="section-link" data-jump="inventory-out">عرض الكل</button>
        </div>
        <div class="list-rows">
          ${lowItems.length
            ? lowItems
                .sort((a, b) => (a.stock - a.minStock) - (b.stock - b.minStock))
                .slice(0, 5)
                .map((item) => {
                  const st = getStockState(item);
                  return `
                    <div class="item-row">
                      <div class="item-info">
                        <div class="item-name-line">
                          <span class="item-name">${escapeHtml(item.name)}</span>
                        </div>
                        <div class="item-sub">
                          <span class="badge ${st.badgeClass} badge-sm">${st.label}</span>
                          <span>الحد الأدنى: ${formatNumber(item.minStock)}</span>
                        </div>
                      </div>
                      <div class="item-actions">
                        <div class="stock-display">
                          <div class="stock-qty ${st.key === "out" ? "is-out" : "is-low"}">${formatNumber(item.stock)}</div>
                          <div class="stock-min">${escapeHtml(item.unit)}</div>
                        </div>
                        <button type="button" class="btn btn-subtle btn-sm" data-receive-item="${escapeHtml(item.id)}">
                          ${icon("arrowDownLeft", 14)} توريد
                        </button>
                      </div>
                    </div>
                  `;
                })
                .join("")
            : `<div class="empty-state" style="padding:32px 16px;"><h3>المخزون ممتاز</h3><p style="margin:0;">لا توجد أصناف دون الحد الأدنى حالياً.</p></div>`}
        </div>
      </section>
    </div>
  `;

  els.mainContent.querySelectorAll("[data-jump]").forEach((el) => {
    el.addEventListener("click", () => {
      const target = el.dataset.jump;
      if (target === "inventory-out") {
        state.activeView = "inventory";
        state.invFilter = "out";
      } else if (target === "inventory") {
        state.activeView = "inventory";
        state.invFilter = "all";
      } else if (target === "orders-pending") {
        state.activeView = "orders";
        state.ordFilter = "pending";
      } else if (target === "movements-today") {
        state.activeView = "movements";
        state.movDateFilter = "today";
        state.movFilter = "all";
        state.movBranchFilter = "all";
        state.movSearch = "";
      } else {
        state.activeView = target;
      }
      renderNav();
      renderCurrentView();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  bindOrderRowClicks();
  bindReceiveClicks();
}

// ============================================================================
// بوابة المستودع المركزي — 2) المخزون (Accordions + Search + Pills)
// ============================================================================
function renderWarehouseInventory() {
  const lowCount = state.items.filter((i) => getStockState(i).key === "low").length;
  const outCount = state.items.filter((i) => getStockState(i).key === "out").length;

  const qNorm = normalizeArabic(state.invSearch);
  const filteredItems = state.items.filter((item) => {
    if (qNorm) {
      const hay = normalizeArabic(`${item.name} ${item.sku} ${item.supplier || ""} ${item.unit || ""}`);
      if (!hay.includes(qNorm)) return false;
    }
    const st = getStockState(item).key;
    if (state.invFilter === "low") return st === "low" || st === "out";
    if (state.invFilter === "out") return st === "out";
    if (state.invFilter !== "all") return item.categoryId === state.invFilter;
    return true;
  });

  // تجميع حسب التصنيف
  const grouped = groupItemsByCategory(filteredItems);
  const expandAll = Boolean(qNorm) || state.invFilter !== "all";

  els.mainContent.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">المخزون المركزي</h1>
        <p class="page-desc">الأصناف مجمّعة حسب التصنيف لسهولة التصفح والوصول السريع</p>
      </div>
      <div class="header-actions">
        <button type="button" class="btn btn-outline" id="sync-products-btn">${icon("refresh", 16)} تحديث المنتجات</button>
        <button type="button" class="btn btn-outline btn-sm hide-mobile" id="export-inv-btn">${icon("download", 15)} تصدير CSV</button>
        <button type="button" class="btn btn-outline" id="add-item-btn">${icon("plus", 16)} صنف جديد</button>
        <button type="button" class="btn btn-primary" id="receive-btn">${icon("arrowDownLeft", 16)} استلام بضاعة</button>
      </div>
    </div>

    <div class="toolbar">
      <div class="search-row">
        <div class="search-box">
          <span class="search-icon">${icon("search", 18)}</span>
          <input id="inv-search-input" type="search" placeholder="ابحث باسم الصنف، الرمز SKU، أو المورد..." value="${escapeHtml(state.invSearch)}" />
          ${state.invSearch ? `<button type="button" class="search-clear" id="inv-search-clear" aria-label="مسح البحث">${icon("x", 14)}</button>` : ""}
        </div>
        <button type="button" class="btn btn-subtle btn-sm" id="toggle-all-cats-btn">
          ${state.openCategories.size >= state.categories.length ? "طي الكل" : "فتح الكل"}
        </button>
      </div>

      <div class="pills-row">
        <button type="button" class="pill ${state.invFilter === "all" ? "is-active" : ""}" data-inv-filter="all">
          الكل <span class="pill-count">${state.items.length}</span>
        </button>
        <button type="button" class="pill pill-accent ${state.invFilter === "low" ? "is-active" : ""}" data-inv-filter="low">
          <span class="dot dot-warning"></span> منخفض <span class="pill-count">${lowCount + outCount}</span>
        </button>
        <button type="button" class="pill pill-accent ${state.invFilter === "out" ? "is-active" : ""}" data-inv-filter="out">
          <span class="dot dot-danger"></span> نفد <span class="pill-count">${outCount}</span>
        </button>
        ${state.categories
          .map(
            (cat) => `
            <button type="button" class="pill ${state.invFilter === cat.id ? "is-active" : ""}" data-inv-filter="${escapeHtml(cat.id)}">
              ${escapeHtml(cat.name)}
            </button>
          `
          )
          .join("")}
      </div>
    </div>

    <div class="accordion-list" id="inv-accordions">
      ${grouped.length
        ? grouped
            .map(({ category, items }) => {
              const isOpen = expandAll || state.openCategories.has(category.id);
              const alertsInCat = items.filter((i) => getStockState(i).key !== "ok").length;
              return `
                <div class="accordion ${isOpen ? "is-open" : ""}" data-acc-cat="${escapeHtml(category.id)}">
                  <button type="button" class="accordion-summary" data-toggle-acc="${escapeHtml(category.id)}" aria-expanded="${isOpen}">
                    <div class="accordion-head-main">
                      <span class="category-icon-wrap">${icon(category.icon || "package", 18)}</span>
                      <div>
                        <div class="accordion-title">${escapeHtml(category.name)}</div>
                        <div class="accordion-meta">
                          <span>${items.length} أصناف</span>
                          ${alertsInCat ? `<span class="badge badge-warning badge-sm">${alertsInCat} تنبيه</span>` : ""}
                        </div>
                      </div>
                    </div>
                    <div class="accordion-head-end">
                      <span class="accordion-chevron">${icon("chevronDown", 18)}</span>
                    </div>
                  </button>
                  <div class="accordion-body">
                    ${items
                      .map((item) => {
                        const st = getStockState(item);
                        return `
                          <div class="item-row">
                            ${renderItemThumb(item)}
                            <div class="item-info">
                              <div class="item-name-line">
                                <span class="item-name">${escapeHtml(item.name)}</span>
                                <span class="badge ${st.badgeClass} badge-sm">${st.label}</span>
                              </div>
                              <div class="item-sub">
                                <span class="sku-tag">${escapeHtml(item.sku)}</span>
                                <span>${escapeHtml(item.unit)}</span>
                                ${item.supplier ? `<span>• ${escapeHtml(item.supplier)}</span>` : ""}
                              </div>
                            </div>
                            <div class="item-actions">
                              <div class="stock-display">
                                <div class="stock-qty ${st.key === "out" ? "is-out" : st.key === "low" ? "is-low" : ""}">${formatNumber(item.stock)}</div>
                                <div class="stock-min">الحد: ${formatNumber(item.minStock)}</div>
                              </div>
                              <button type="button" class="btn btn-subtle btn-sm" data-receive-item="${escapeHtml(item.id)}" title="استلام كمية جديدة (IN)">
                                ${icon("arrowDownLeft", 14)} استلام
                              </button>
                              <button type="button" class="icon-btn" data-edit-item="${escapeHtml(item.id)}" title="تعديل الصنف" aria-label="تعديل ${escapeHtml(item.name)}">
                                ${icon("edit", 16)}
                              </button>
                            </div>
                          </div>
                        `;
                      })
                      .join("")}
                  </div>
                </div>
              `;
            })
            .join("")
        : `<div class="surface-section"><div class="empty-state"><div class="empty-icon">${icon("search", 24)}</div><h3>لا توجد نتائج مطابقة</h3><p>جرّب تعديل كلمة البحث أو اختيار فلتر آخر.</p></div></div>`}
    </div>
  `;

  // ربط الأحداث
  const searchInput = document.getElementById("inv-search-input");
  const onSearch = debounce((val) => {
    state.invSearch = val;
    renderWarehouseInventory();
    const el = document.getElementById("inv-search-input");
    if (el) {
      el.focus();
      el.setSelectionRange(val.length, val.length);
    }
  }, 180);
  searchInput?.addEventListener("input", (e) => onSearch(e.target.value));
  document.getElementById("inv-search-clear")?.addEventListener("click", () => {
    state.invSearch = "";
    renderWarehouseInventory();
  });

  els.mainContent.querySelectorAll("[data-inv-filter]").forEach((pill) => {
    pill.addEventListener("click", () => {
      state.invFilter = pill.dataset.invFilter;
      renderWarehouseInventory();
    });
  });

  els.mainContent.querySelectorAll("[data-toggle-acc]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.toggleAcc;
      const wrapper = btn.closest(".accordion");
      const willOpen = !wrapper.classList.contains("is-open");
      wrapper.classList.toggle("is-open", willOpen);
      btn.setAttribute("aria-expanded", String(willOpen));
      if (willOpen) state.openCategories.add(id);
      else state.openCategories.delete(id);
    });
  });

  document.getElementById("toggle-all-cats-btn")?.addEventListener("click", () => {
    if (state.openCategories.size >= state.categories.length) {
      state.openCategories.clear();
    } else {
      state.categories.forEach((c) => state.openCategories.add(c.id));
    }
    renderWarehouseInventory();
  });

  document.getElementById("sync-products-btn")?.addEventListener("click", (e) => handleSyncProductsFromSheet(e.currentTarget));
  document.getElementById("add-item-btn")?.addEventListener("click", () => openItemModal(null));
  document.getElementById("receive-btn")?.addEventListener("click", () => openReceiveModal(null));
  document.getElementById("export-inv-btn")?.addEventListener("click", () => {
    const headers = ["SKU", "اسم الصنف", "التصنيف", "الوحدة", "الرصيد الحالي", "الحد الأدنى", "التكلفة", "المورد"];
    const rows = state.items.map((i) => {
      const catName = state.categories.find((c) => c.id === i.categoryId)?.name || i.categoryId;
      return [i.sku, i.name, catName, i.unit, i.stock, i.minStock, i.cost || 0, i.supplier || ""];
    });
    exportToCsv(`inventory-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
    showToast("تم تصدير ملف المخزون بنجاح", "success");
  });

  bindReceiveClicks();
  els.mainContent.querySelectorAll("[data-edit-item]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = state.items.find((i) => i.id === btn.dataset.editItem);
      if (item) openItemModal(item);
    });
  });
}

// ============================================================================
// بوابة المستودع المركزي — 3) الطلبيات
// ============================================================================
function renderWarehouseOrders() {
  const counts = {
    all: state.orders.length,
    pending: state.orders.filter((o) => o.status === "pending").length,
    preparing: state.orders.filter((o) => o.status === "preparing").length,
    partial_backorder: state.orders.filter((o) => o.status === "partial_backorder").length,
    ready_for_delivery: state.orders.filter((o) => o.status === "ready_for_delivery").length,
    dispatched: state.orders.filter((o) => o.status === "dispatched").length,
    cancelled: state.orders.filter((o) => o.status === "cancelled").length
  };

  const filtered = state.orders.filter((o) => state.ordFilter === "all" || o.status === state.ordFilter);

  els.mainContent.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">طلبيات الأفرع</h1>
        <p class="page-desc">اضغط على أي طلبية لفتح درج التجهيز والتحقق (Check) واعتماد الصرف</p>
      </div>
    </div>

    <div class="toolbar">
      <div class="pills-row">
        <button type="button" class="pill ${state.ordFilter === "all" ? "is-active" : ""}" data-ord-filter="all">الكل <span class="pill-count">${counts.all}</span></button>
        <button type="button" class="pill pill-accent ${state.ordFilter === "pending" ? "is-active" : ""}" data-ord-filter="pending">جديدة <span class="pill-count">${counts.pending}</span></button>
        <button type="button" class="pill ${state.ordFilter === "preparing" ? "is-active" : ""}" data-ord-filter="preparing">قيد التجهيز <span class="pill-count">${counts.preparing}</span></button>
        <button type="button" class="pill pill-accent ${state.ordFilter === "partial_backorder" ? "is-active" : ""}" data-ord-filter="partial_backorder">ناقص (متبقي) <span class="pill-count">${counts.partial_backorder}</span></button>
        <button type="button" class="pill ${state.ordFilter === "ready_for_delivery" ? "is-active" : ""}" data-ord-filter="ready_for_delivery">للتسليم <span class="pill-count">${counts.ready_for_delivery}</span></button>
        <button type="button" class="pill ${state.ordFilter === "dispatched" ? "is-active" : ""}" data-ord-filter="dispatched">تم الصرف <span class="pill-count">${counts.dispatched}</span></button>
        <button type="button" class="pill ${state.ordFilter === "cancelled" ? "is-active" : ""}" data-ord-filter="cancelled">ملغاة <span class="pill-count">${counts.cancelled}</span></button>
      </div>
    </div>

    <section class="surface-section">
      <div class="list-rows">
        ${filtered.length
          ? filtered.map((ord) => renderOrderRowHtml(ord)).join("")
          : `<div class="empty-state"><div class="empty-icon">${icon("clipboardList", 24)}</div><h3>لا توجد طلبيات في هذه الحالة</h3><p>عند إرسال أي فرع لطلبية جديدة ستظهر هنا لحظياً.</p></div>`}
      </div>
    </section>
  `;

  els.mainContent.querySelectorAll("[data-ord-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.ordFilter = btn.dataset.ordFilter;
      renderWarehouseOrders();
    });
  });

  bindOrderRowClicks();
}

function renderOrderRowHtml(ord) {
  const st = getOrderStatusMeta(ord.status);
  const items = ord.items || [];
  const checkedCount = items.filter((i) => i.checked).length;
  const totalQty = items.reduce((sum, i) => sum + (Number(i.approvedQty ?? i.requestedQty) || 0), 0);
  const isFinalized = ord.status === "dispatched" || ord.status === "ready_for_delivery" || ord.status === "cancelled";

  const fulfillmentBadge = ord.hasBackorder
    ? `<span class="badge badge-info badge-sm">مجهّز: ${formatNumber(ord.fulfilledQtyTotal || totalQty)} • متبقي: ${formatNumber(ord.remainingQtyTotal || 0)}</span>`
    : ord.parentOrderId
      ? `<span class="badge badge-warning badge-sm">ملحق للطلب #${escapeHtml(ord.parentOrderNumber || "")}</span>`
      : "";

  return `
    <button type="button" class="order-row" data-open-order="${escapeHtml(ord.id)}">
      <div class="order-row-main">
        <div class="order-row-top">
          <span class="order-branch">${escapeHtml(ord.branchName || "فرع")}</span>
          <span class="order-num">#${escapeHtml(ord.orderNumber || ord.id.slice(-5))}</span>
          <span class="badge ${st.badgeClass} badge-sm">${st.label}</span>
          ${fulfillmentBadge}
          ${ord.priority === "urgent" ? `<span class="badge badge-danger badge-sm">عاجلة</span>` : ""}
        </div>
        <div class="order-row-sub">
          <span>${items.length} أصناف (${formatNumber(totalQty)} وحدة)</span>
          ${!isFinalized ? `<span>• التحقق: ${checkedCount}/${items.length}</span>` : ""}
          <span>• ${formatRelativeTime(ord.createdAt)}</span>
        </div>
      </div>
      <div class="order-row-end">
        <span style="color:var(--ink-faint);display:flex;">${icon("chevronLeft", 18)}</span>
      </div>
    </button>
  `;
}

function bindOrderRowClicks() {
  els.mainContent.querySelectorAll("[data-open-order]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const ord = state.orders.find((o) => o.id === btn.dataset.openOrder);
      if (ord) openOrderDrawer(ord);
    });
  });
}

// ============================================================================
// درج تفاصيل الطلبية وتنفيذ الـ Check وتعديل الكميات (Slide-over Drawer)
// ============================================================================
function openOrderDrawer(ord) {
  state.activeOrderId = ord.id;
  state.activeOrderDraft = (ord.items || []).map((l) => ({
    ...l,
    approvedQty: l.approvedQty !== undefined ? Number(l.approvedQty) : Number(l.requestedQty),
    checked: Boolean(l.checked)
  }));
  renderOrderDrawerContent(ord);
}

function renderOrderDrawerContent(ord) {
  const isWarehouse = state.user?.role === "warehouse";
  const isLocked =
    ord.status === "dispatched" ||
    ord.status === "ready_for_delivery" ||
    ord.status === "cancelled" ||
    !isWarehouse;
  const st = getOrderStatusMeta(ord.status);
  const draft = state.activeOrderDraft || [];
  const checkedCount = draft.filter((i) => i.checked).length;
  const pct = draft.length ? Math.round((checkedCount / draft.length) * 100) : 0;

  // فحص ما إذا كان الطلب يحتوي على أي صنف بكمية غير متوفرة بالكامل في المخزون
  const hasShortage = !isLocked && draft.some((line) => {
    const invItem = state.items.find((i) => i.id === line.itemId);
    const avail = invItem ? Math.max(0, Number(invItem.stockQty ?? invItem.stock) || 0) : 0;
    const target = Math.max(0, Number(line.approvedQty ?? line.requestedQty) || 0);
    return target > avail;
  });

  const canPartialFulfill = hasShortage && draft.some((line) => {
    const invItem = state.items.find((i) => i.id === line.itemId);
    const avail = invItem ? Math.max(0, Number(invItem.stockQty ?? invItem.stock) || 0) : 0;
    const target = Math.max(0, Number(line.approvedQty ?? line.requestedQty) || 0);
    return target > 0 && avail > 0;
  });

  const fulfillmentNotice = ord.hasBackorder
    ? `<div class="note-box"><strong>صرف جزئي:</strong> تم تجهيز <strong>${formatNumber(ord.fulfilledQtyTotal || 0)}</strong> وحدة للتسليم، والمتبقي <strong>${formatNumber(ord.remainingQtyTotal || 0)}</strong> وحدة في الطلب الفرعي <strong>#${escapeHtml(ord.backorderOrderNumber || "")}</strong> (قيد التجهيز — ناقص).</div>`
    : ord.parentOrderId
      ? `<div class="note-box"><strong>طلب فرعي (ناقص):</strong> مرتبط بالطلب الأصلي <strong>#${escapeHtml(ord.parentOrderNumber || "")}</strong> ويُصرف فور توفر المخزون.</div>`
      : "";

  const bodyHtml = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:14px;flex-wrap:wrap;">
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <span class="badge ${st.badgeClass}">${st.label}</span>
        ${ord.hasBackorder ? `<span class="badge badge-info">متبقي: ${formatNumber(ord.remainingQtyTotal || 0)}</span>` : ""}
        ${ord.priority === "urgent" ? `<span class="badge badge-danger">أولوية عاجلة</span>` : ""}
      </div>
      <button type="button" class="btn btn-outline btn-sm no-print" id="print-order-btn">
        ${icon("printer", 15)} طباعة الإذن
      </button>
    </div>

    ${fulfillmentNotice}
    ${ord.notes ? `<div class="note-box"><strong>ملاحظة الفرع:</strong> ${escapeHtml(ord.notes)}</div>` : ""}

    ${!isLocked ? `
      <div style="display:flex;align-items:center;justify-content:space-between;font-size:0.82rem;color:var(--ink-muted);margin-bottom:6px;">
        <span>تقدم التحقق والتجهيز</span>
        <strong>${checkedCount} من ${draft.length} (${pct}%)</strong>
      </div>
      <div class="progress-bar-wrap">
        <div class="progress-bar-fill" style="width:${pct}%"></div>
      </div>
    ` : ""}

    <div class="pick-list">
      ${draft
        .map((line, idx) => {
          const invItem = state.items.find((i) => i.id === line.itemId);
          const avail = invItem ? Math.max(0, Number(invItem.stockQty ?? invItem.stock) || 0) : null;
          const shortWarn = !isLocked && avail !== null && line.approvedQty > avail;
          return `
            <div class="pick-line ${line.checked && !isLocked ? "is-checked" : ""}" data-line-idx="${idx}">
              ${!isLocked
                ? `<button type="button" class="pick-check ${line.checked ? "is-checked" : ""}" data-check-idx="${idx}" aria-label="تحديد ${escapeHtml(line.name)}">${icon("check", 16)}</button>`
                : `<span class="badge badge-muted badge-sm">${idx + 1}</span>`}
              <div class="pick-info">
                <div class="pick-name">${escapeHtml(line.name)}</div>
                <div class="pick-meta">
                  <span>المطلوب: ${formatNumber(line.requestedQty)} ${escapeHtml(line.unit)}</span>
                  ${!isLocked && avail !== null ? `<span class="${shortWarn ? "qty-out" : ""}">• المتاح: ${formatNumber(avail)}</span>` : ""}
                </div>
              </div>
              ${!isLocked
                ? `
                  <div class="stepper">
                    <button type="button" class="stepper-btn" data-qty-delta="-1" data-qty-idx="${idx}" aria-label="إنقاص">${icon("minus", 15)}</button>
                    <input type="number" class="stepper-input" data-qty-input="${idx}" value="${line.approvedQty}" min="0" />
                    <button type="button" class="stepper-btn is-plus" data-qty-delta="1" data-qty-idx="${idx}" aria-label="زيادة">${icon("plus", 15)}</button>
                  </div>
                `
                : `<div class="num" style="font-size:0.95rem;">${formatNumber(line.approvedQty)} <span style="font-size:0.75rem;color:var(--ink-muted);font-weight:400;">${escapeHtml(line.unit)}</span></div>`}
            </div>
          `;
        })
        .join("")}
    </div>
  `;

  let footerHtml = "";
  if (isWarehouse && !isLocked) {
    footerHtml = `
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-danger-soft btn-sm" id="cancel-order-btn">إلغاء</button>
        <button type="button" class="btn btn-outline btn-sm" id="save-draft-btn">حفظ التقدم</button>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        ${hasShortage
          ? `<button type="button" class="btn btn-secondary" id="partial-fulfill-btn" ${canPartialFulfill ? "" : "disabled"} title="صرف الكميات المتوفرة حالياً وترحيل المتبقي كطلب فرعي ناقص">
              ${icon("layers", 16)} صرف المتاح
            </button>`
          : ""}
        <button type="button" class="btn btn-primary" id="dispatch-order-btn">
          ${icon("truck", 16)} اعتماد وصرف الطلبية
        </button>
      </div>
    `;
  } else if (!isWarehouse) {
    footerHtml = `
      <span style="font-size:0.82rem;color:var(--ink-muted);">${formatDateTime(ord.createdAt)}</span>
      <button type="button" class="btn btn-secondary" id="reorder-btn">
        ${icon("refresh", 15)} إعادة الطلب للسلة
      </button>
    `;
  }

  openDrawer({
    title: `${ord.branchName || "طلبية"} — #${ord.orderNumber || ""}`,
    subtitle: `بواسطة ${ord.requestedBy || "مسؤول الفرع"} • ${formatDateTime(ord.createdAt)}`,
    bodyHtml,
    footerHtml
  });

  document.getElementById("print-order-btn")?.addEventListener("click", () => window.print());

  if (!isLocked) {
    els.drawerBody.querySelectorAll("[data-check-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.checkIdx);
        state.activeOrderDraft[idx].checked = !state.activeOrderDraft[idx].checked;
        renderOrderDrawerContent(ord);
      });
    });

    els.drawerBody.querySelectorAll("[data-qty-delta]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.qtyIdx);
        const delta = Number(btn.dataset.qtyDelta);
        const next = Math.max(0, (Number(state.activeOrderDraft[idx].approvedQty) || 0) + delta);
        state.activeOrderDraft[idx].approvedQty = next;
        renderOrderDrawerContent(ord);
      });
    });

    els.drawerBody.querySelectorAll("[data-qty-input]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const idx = Number(inp.dataset.qtyInput);
        state.activeOrderDraft[idx].approvedQty = Math.max(0, Number(inp.value) || 0);
        renderOrderDrawerContent(ord);
      });
    });

    document.getElementById("save-draft-btn")?.addEventListener("click", async () => {
      try {
        await store.updateOrderDraft(ord.id, {
          items: state.activeOrderDraft,
          status: "preparing"
        });
        showToast("تم حفظ حالة التحقق والتجهيز", "success");
        closeDrawer();
      } catch (err) {
        showToast(err.message || "تعذر حفظ التقدم", "error");
      }
    });

    document.getElementById("cancel-order-btn")?.addEventListener("click", async () => {
      if (!confirm("هل أنت متأكد من إلغاء هذه الطلبية؟")) return;
      try {
        await store.cancelOrder(ord.id);
        showToast("تم إلغاء الطلبية", "warning");
        closeDrawer();
      } catch (err) {
        showToast(err.message || "تعذر إلغاء الطلبية", "error");
      }
    });

    document.getElementById("partial-fulfill-btn")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = "جاري صرف المتاح...";
      try {
        const result = await store.partialFulfillOrder(ord.id, state.activeOrderDraft, state.user.displayName);
        if (result.hasBackorder) {
          showToast(
            `تم تجهيز ${formatNumber(result.fulfilledQtyTotal)} وحدة للتسليم وترحيل ${formatNumber(result.remainingQtyTotal)} وحدة في الطلب #${result.backorderOrderNumber}`,
            "success",
            5200
          );
        } else {
          showToast(`تم تجهيز الطلب بالكامل (${formatNumber(result.fulfilledQtyTotal)} وحدة) للتسليم`, "success");
        }
        closeDrawer();
      } catch (err) {
        showToast(err.message || "حدث خطأ أثناء صرف المتاح", "error");
        btn.disabled = false;
        btn.innerHTML = `${icon("layers", 16)} صرف المتاح`;
      }
    });

    document.getElementById("dispatch-order-btn")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = "جاري الصرف والخصم...";
      try {
        await store.dispatchOrder(ord.id, state.activeOrderDraft, state.user.displayName);
        showToast(`تم صرف طلبية ${ord.branchName} وخصم الكميات تلقائياً`, "success");
        closeDrawer();
      } catch (err) {
        showToast(err.message || "حدث خطأ أثناء الصرف", "error");
        btn.disabled = false;
        btn.innerHTML = `${icon("truck", 16)} اعتماد وصرف الطلبية`;
      }
    });
  }

  document.getElementById("reorder-btn")?.addEventListener("click", () => {
    (ord.items || []).forEach((line) => {
      const exists = state.items.find((i) => i.id === line.itemId);
      if (exists) {
        state.cart.set(line.itemId, (state.cart.get(line.itemId) || 0) + (Number(line.requestedQty) || 1));
      }
    });
    closeDrawer();
    state.activeView = "catalog";
    renderNav();
    renderCurrentView();
    updateFloatingCartBar();
    showToast("تمت إضافة أصناف الطلبية إلى السلة", "success");
  });
}

// ============================================================================
// بوابة المستودع المركزي — 4) سجل حركة المخزون (Timeline Cards + Filters)
// ============================================================================
function resolveMovementBranch(m) {
  if (m.branchId) {
    const matched = state.branches.find((b) => b.id === m.branchId);
    if (matched) return { branchId: matched.id, name: matched.name };
  }
  if (m.branchName) {
    const norm = normalizeArabic(m.branchName);
    const matched = state.branches.find((b) => normalizeArabic(b.name) === norm);
    if (matched) return { branchId: matched.id, name: matched.name };
    return { branchId: m.branchId || "", name: m.branchName };
  }
  return { branchId: m.branchId || "", name: m.supplier || m.reference || "—" };
}

function getMovementDayKey(ms) {
  const d = new Date(ms);
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const da = String(d.getDate()).padStart(2, "0");
  return `${y}-${mo}-${da}`;
}

function getMovementDayLabel(ms) {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterdayStart = todayStart - 86400000;
  const d = new Date(ms);
  const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

  if (dayStart === todayStart) return "اليوم";
  if (dayStart === yesterdayStart) return "أمس";
  return new Intl.DateTimeFormat("ar-SA", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric"
  }).format(d);
}

function formatMovementTime(ms) {
  return new Intl.DateTimeFormat("ar-SA", {
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(ms));
}

function renderWarehouseMovements() {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const daysAgoStart = (days) => todayStart - (days - 1) * 86400000;
  const qNorm = normalizeArabic(state.movSearch);

  const selectedBranchObj = state.movBranchFilter !== "all"
    ? state.branches.find((b) => b.id === state.movBranchFilter)
    : null;

  const filtered = state.movements.filter((m) => {
    if (state.movFilter !== "all" && m.type !== state.movFilter) return false;

    const ms = toMillis(m.createdAt);
    if (state.movDateFilter === "today" && ms < todayStart) return false;
    if (state.movDateFilter === "7d" && ms < daysAgoStart(7)) return false;
    if (state.movDateFilter === "30d" && ms < daysAgoStart(30)) return false;

    const br = resolveMovementBranch(m);
    if (state.movBranchFilter !== "all") {
      const idMatch = m.branchId && m.branchId === state.movBranchFilter;
      const resolvedMatch = br.branchId && br.branchId === state.movBranchFilter;
      const nameMatch = selectedBranchObj && normalizeArabic(m.branchName) === normalizeArabic(selectedBranchObj.name);
      if (!idMatch && !resolvedMatch && !nameMatch) return false;
    }

    if (qNorm) {
      const hay = normalizeArabic(`${m.itemName || ""} ${m.sku || ""} ${br.name || ""} ${m.supplier || ""} ${m.reference || ""} ${m.userName || ""} ${m.note || ""}`);
      if (!hay.includes(qNorm)) return false;
    }

    return true;
  });

  // تجميع الحركات حسب اليوم
  const dayGroups = [];
  const groupMap = new Map();
  filtered.forEach((m) => {
    const ms = toMillis(m.createdAt);
    const key = getMovementDayKey(ms);
    if (!groupMap.has(key)) {
      const grp = { key, label: getMovementDayLabel(ms), items: [] };
      groupMap.set(key, grp);
      dayGroups.push(grp);
    }
    groupMap.get(key).items.push({ m, ms, br: resolveMovementBranch(m) });
  });

  els.mainContent.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">سجل حركة المخزون</h1>
        <p class="page-desc">الخط الزمني لجميع عمليات الاستلام والصرف والتسويات (${formatNumber(filtered.length)} حركة)</p>
      </div>
      <div class="header-actions">
        <button type="button" class="btn btn-outline btn-sm" id="export-mov-btn">${icon("download", 15)} تصدير CSV</button>
      </div>
    </div>

    <div class="mov-filters-card">
      <div class="search-box">
        <span class="search-icon">${icon("search", 18)}</span>
        <input id="mov-search-input" type="search" placeholder="ابحث باسم الصنف، الرمز، الفرع، المورد أو المنفّذ..." value="${escapeHtml(state.movSearch)}" />
        ${state.movSearch ? `<button type="button" class="search-clear" id="mov-search-clear" aria-label="مسح البحث">${icon("x", 14)}</button>` : ""}
      </div>

      <div class="mov-filter-row">
        <span class="mov-filter-label">الفترة:</span>
        <div class="pills-row" style="padding-bottom:0;">
          <button type="button" class="pill ${state.movDateFilter === "today" ? "is-active" : ""}" data-mov-date="today">اليوم</button>
          <button type="button" class="pill ${state.movDateFilter === "7d" ? "is-active" : ""}" data-mov-date="7d">آخر 7 أيام</button>
          <button type="button" class="pill ${state.movDateFilter === "30d" ? "is-active" : ""}" data-mov-date="30d">آخر 30 يوماً</button>
          <button type="button" class="pill ${state.movDateFilter === "all" ? "is-active" : ""}" data-mov-date="all">الكل</button>
        </div>
      </div>

      <div class="mov-filter-row" style="justify-content:space-between;">
        <div class="mov-filter-row" style="flex:1;">
          <span class="mov-filter-label">النوع:</span>
          <div class="pills-row" style="padding-bottom:0;">
            <button type="button" class="pill ${state.movFilter === "all" ? "is-active" : ""}" data-mov-filter="all">الكل</button>
            <button type="button" class="pill ${state.movFilter === "IN" ? "is-active" : ""}" data-mov-filter="IN">استلام (IN)</button>
            <button type="button" class="pill ${state.movFilter === "OUT" ? "is-active" : ""}" data-mov-filter="OUT">صرف (OUT)</button>
            <button type="button" class="pill ${state.movFilter === "ADJUST" ? "is-active" : ""}" data-mov-filter="ADJUST">تسويات جرد</button>
          </div>
        </div>

        <div class="mov-filter-row">
          <label class="mov-filter-label" for="mov-branch-select">الفرع:</label>
          <select id="mov-branch-select" class="mov-branch-select">
            <option value="all" ${state.movBranchFilter === "all" ? "selected" : ""}>كل الأفرع</option>
            ${state.branches
              .map(
                (b) => `<option value="${escapeHtml(b.id)}" ${state.movBranchFilter === b.id ? "selected" : ""}>${escapeHtml(b.name)}</option>`
              )
              .join("")}
          </select>
        </div>
      </div>
    </div>

    ${dayGroups.length
      ? `
        <div class="mov-timeline">
          ${dayGroups
            .map(
              (grp) => `
              <section class="mov-day-group" aria-label="${escapeHtml(grp.label)}">
                <div class="mov-day-header">
                  <span>${escapeHtml(grp.label)}</span>
                  <span class="mov-day-count">${formatNumber(grp.items.length)} حركة</span>
                </div>
                <div class="mov-day-list">
                  ${grp.items
                    .map(({ m, ms, br }) => {
                      const isIn = m.type === "IN";
                      const isOut = m.type === "OUT";
                      const qtyVal = Number(m.qty) || 0;
                      const iconName = isIn ? "arrowUp" : isOut ? "arrowDown" : "sliders";
                      const iconCls = isIn ? "is-in" : isOut ? "is-out" : "is-adjust";
                      const qtyCls = isIn ? "qty-in" : isOut ? "qty-out" : "qty-adjust";
                      const sign = isIn ? "+" : isOut ? "-" : qtyVal > 0 ? "+" : qtyVal < 0 ? "-" : "";
                      const timeStr = formatMovementTime(ms);
                      const executorStr = m.userName ? `${m.userName} • ${timeStr}` : timeStr;

                      return `
                        <article class="mov-card">
                          <div class="mov-circle-icon ${iconCls}" aria-hidden="true">
                            ${icon(iconName, 18)}
                          </div>

                          <div class="mov-item-col">
                            <div class="mov-item-name">${escapeHtml(m.itemName || m.itemId)}</div>
                            <div class="mov-item-sub">
                              ${m.sku ? `<span class="sku-tag">${escapeHtml(m.sku)}</span>` : ""}
                              ${m.note ? `<span>${escapeHtml(m.note)}</span>` : ""}
                            </div>
                          </div>

                          <div class="mov-balance-col">
                            من <strong>${formatNumber(m.beforeQty)}</strong> إلى <strong>${formatNumber(m.afterQty)}</strong>
                          </div>

                          <div class="mov-meta-col">
                            <span class="mov-source">${escapeHtml(br.name)}</span>
                            <span class="mov-user-time">${escapeHtml(executorStr)}</span>
                          </div>

                          <div class="mov-qty-col">
                            <div class="mov-qty-value ${qtyCls}">${sign}${formatNumber(Math.abs(qtyVal))}</div>
                            <div class="mov-qty-unit">${escapeHtml(m.unit || "")}</div>
                          </div>
                        </article>
                      `;
                    })
                    .join("")}
                </div>
              </section>
            `
            )
            .join("")}
        </div>
      `
      : `
        <section class="surface-section">
          <div class="empty-state">
            <div class="empty-icon">${icon("history", 24)}</div>
            <h3>لا توجد حركات مطابقة للفلاتر الحالية</h3>
            <p>جرّب توسيع الفترة الزمنية أو اختيار "كل الأفرع" أو مسح كلمة البحث.</p>
          </div>
        </section>
      `}
  `;

  const searchInput = document.getElementById("mov-search-input");
  const onMovSearch = debounce((val) => {
    state.movSearch = val;
    renderWarehouseMovements();
    const el = document.getElementById("mov-search-input");
    if (el) {
      el.focus();
      el.setSelectionRange(val.length, val.length);
    }
  }, 180);
  searchInput?.addEventListener("input", (e) => onMovSearch(e.target.value));
  document.getElementById("mov-search-clear")?.addEventListener("click", () => {
    state.movSearch = "";
    renderWarehouseMovements();
  });

  els.mainContent.querySelectorAll("[data-mov-date]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.movDateFilter = btn.dataset.movDate;
      renderWarehouseMovements();
    });
  });

  els.mainContent.querySelectorAll("[data-mov-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.movFilter = btn.dataset.movFilter;
      renderWarehouseMovements();
    });
  });

  document.getElementById("mov-branch-select")?.addEventListener("change", (e) => {
    state.movBranchFilter = e.target.value;
    renderWarehouseMovements();
  });

  document.getElementById("export-mov-btn")?.addEventListener("click", () => {
    if (!filtered.length) {
      showToast("لا توجد نتائج مفلترة لتصديرها", "warning");
      return;
    }
    const headers = ["النوع", "الصنف", "SKU", "الكمية", "الوحدة", "الرصيد قبل", "الرصيد بعد", "الفرع / المصدر", "المنفّذ", "ملاحظة", "التاريخ"];
    const rows = filtered.map((m) => {
      const br = resolveMovementBranch(m);
      return [
        m.type,
        m.itemName || m.itemId,
        m.sku || "",
        m.qty,
        m.unit || "",
        m.beforeQty,
        m.afterQty,
        br.name,
        m.userName || "",
        m.note || "",
        formatDateTime(m.createdAt)
      ];
    });
    exportToCsv(`movements-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
    showToast(`تم تصدير ${filtered.length} حركة بنجاح`, "success");
  });
}

// ============================================================================
// بوابة المستودع المركزي — 5) الأفرع والإعدادات
// ============================================================================
function renderBranchesView() {
  const linkableUsers = state.users.filter((u) => {
    const email = String(u.email || "").toLowerCase().trim();
    return email && !ADMIN_EMAILS.includes(email);
  });

  els.mainContent.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">الأفرع والإعدادات</h1>
        <p class="page-desc">إدارة فروع سلسلة المطاعم وربط حسابات مسؤولي الأفرع</p>
      </div>
      <div class="header-actions">
        <button type="button" class="btn btn-primary" id="add-branch-btn">${icon("plus", 16)} فرع جديد</button>
      </div>
    </div>

    <div class="branches-grid" style="margin-bottom:22px;">
      ${state.branches
        .map(
          (br) => `
          <div class="branch-card">
            <div>
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
                <h3>${escapeHtml(br.name)}</h3>
                <span class="badge badge-muted badge-sm">${escapeHtml(br.code || "")}</span>
              </div>
              <div class="branch-meta">
                <span>${escapeHtml(br.city || "الرياض")} ${br.manager ? `• المسؤول: ${escapeHtml(br.manager)}` : ""}</span>
                ${br.phone ? `<span>الهاتف: ${escapeHtml(br.phone)}</span>` : ""}
              </div>
            </div>
            <button type="button" class="icon-btn" data-edit-branch="${escapeHtml(br.id)}" title="تعديل الفرع">${icon("edit", 16)}</button>
          </div>
        `
        )
        .join("")}
    </div>

    <section class="surface-section" aria-label="ربط حسابات الأفرع">
      <div class="section-header">
        <h2 class="section-title">${icon("user", 17)} ربط حسابات الأفرع</h2>
        <span class="badge badge-muted badge-sm">${linkableUsers.length} حساب</span>
      </div>
      <div class="list-rows">
        ${linkableUsers.length
          ? linkableUsers
              .map((u) => {
                const currentBranchId = u.branchId || "";
                const currentLabel = u.branchName || u.displayName || "غير مرتبط بعد";
                const branchOptions = state.branches
                  .map(
                    (b) =>
                      `<option value="${escapeHtml(b.id)}" data-branch-name="${escapeHtml(b.name)}" ${currentBranchId === b.id ? "selected" : ""}>${escapeHtml(b.name)}${b.code ? ` (${escapeHtml(b.code)})` : ""}</option>`
                  )
                  .join("");
                return `
                  <div class="user-link-row" data-user-row="${escapeHtml(u.id)}">
                    <div class="user-link-info">
                      <div class="user-link-email">${escapeHtml(u.email)}</div>
                      <div class="user-link-meta">
                        <span class="badge ${currentBranchId ? "badge-success" : "badge-warning"} badge-sm">${escapeHtml(currentLabel)}</span>
                      </div>
                    </div>
                    <div class="user-link-controls">
                      <select class="user-link-select" data-user-branch-select="${escapeHtml(u.id)}" aria-label="اختر الفرع لحساب ${escapeHtml(u.email)}">
                        <option value="">— اختر الفرع —</option>
                        ${branchOptions}
                      </select>
                      <button type="button" class="btn btn-primary btn-sm" data-save-user-link="${escapeHtml(u.id)}">
                        ${icon("check", 14)} حفظ الربط
                      </button>
                    </div>
                  </div>
                `;
              })
              .join("")
          : `<div class="empty-state" style="padding:32px 16px;"><h3>لا توجد حسابات أفرع مسجلة بعد</h3><p style="margin:0;">عند تسجيل دخول أي حساب فرع سيظهر هنا تلقائياً لربطه بالفرع المناسب.</p></div>`}
      </div>
    </section>
  `;

  document.getElementById("add-branch-btn")?.addEventListener("click", () => openBranchModal(null));
  els.mainContent.querySelectorAll("[data-edit-branch]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const br = state.branches.find((b) => b.id === btn.dataset.editBranch);
      if (br) openBranchModal(br);
    });
  });

  els.mainContent.querySelectorAll("[data-save-user-link]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const uid = btn.dataset.saveUserLink;
      const select = els.mainContent.querySelector(`[data-user-branch-select="${CSS.escape(uid)}"]`);
      const branchId = select?.value || "";
      if (!branchId) {
        showToast("يرجى اختيار الفرع أولاً", "warning");
        return;
      }
      const branch = state.branches.find((b) => b.id === branchId);
      const branchName = branch?.name || select?.options[select.selectedIndex]?.dataset?.branchName || branchId;

      btn.disabled = true;
      const origHtml = btn.innerHTML;
      btn.textContent = "جاري الحفظ...";
      try {
        await store.linkUserToBranch({
          uid,
          branchId,
          branchName,
          displayName: branchName
        });
        showToast(`تم ربط الحساب بـ "${branchName}" بنجاح`, "success");
      } catch (err) {
        console.error("Error linking user to branch:", err);
        showToast(err?.message || "تعذر حفظ ربط الحساب", "error");
      } finally {
        btn.disabled = false;
        btn.innerHTML = origHtml;
      }
    });
  });
}

async function handleSyncProductsFromSheet(btn) {
  if (!btn) return;
  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `${icon("refresh", 16)} جاري التحديث...`;

  try {
    const res = await fetch(GOOGLE_SHEETS_CSV_URL, { cache: "no-store" });
    if (!res.ok) {
      throw new Error(`تعذر جلب الملف (HTTP ${res.status})`);
    }
    const csvText = await res.text();
    const rows = parseCsv(csvText);
    const { added, updated, skipped } = await store.syncItemsFromCsv(
      rows,
      state.items,
      state.categories
    );

    const summary = [`${added} جديد`, `${updated} محدّث`];
    if (skipped > 0) summary.push(`${skipped} متجاهل`);
    showToast(`تم تحديث المنتجات بنجاح (${summary.join("، ")})`, "success", 4200);
  } catch (err) {
    console.error("Google Sheets CSV sync error:", err);
    showToast(
      err?.message || "تعذر تحديث المنتجات من Google Sheets. تأكد من مشاركة الملف للعرض.",
      "error",
      4500
    );
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
  }
}

// ============================================================================
// بوابة الفرع — 1) كتالوج طلب المستلزمات + أزرار +/- الكبيرة + Floating Cart Bar
// ============================================================================
function renderBranchCatalog() {
  const qNorm = normalizeArabic(state.branchSearch);
  const filtered = state.items.filter((item) => {
    if (qNorm) {
      const hay = normalizeArabic(`${item.name} ${item.sku} ${item.unit || ""}`);
      if (!hay.includes(qNorm)) return false;
    }
    if (state.branchFilter !== "all") return item.categoryId === state.branchFilter;
    return true;
  });

  const grouped = groupItemsByCategory(filtered);
  const expandAll = Boolean(qNorm) || state.branchFilter !== "all";

  els.mainContent.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">طلب مستلزمات</h1>
        <p class="page-desc">${escapeHtml(state.user.branchName || "الفرع")} — استخدم أزرار (+) و (-) لتحديد الكميات بسرعة</p>
      </div>
    </div>

    <div class="toolbar">
      <div class="search-row">
        <div class="search-box">
          <span class="search-icon">${icon("search", 18)}</span>
          <input id="br-search-input" type="search" placeholder="ابحث عن صنف (دقيق، موزاريلا، صناديق...)" value="${escapeHtml(state.branchSearch)}" />
          ${state.branchSearch ? `<button type="button" class="search-clear" id="br-search-clear">${icon("x", 14)}</button>` : ""}
        </div>
      </div>

      <div class="pills-row">
        <button type="button" class="pill ${state.branchFilter === "all" ? "is-active" : ""}" data-br-filter="all">الكل</button>
        ${state.categories
          .map(
            (cat) => `
            <button type="button" class="pill ${state.branchFilter === cat.id ? "is-active" : ""}" data-br-filter="${escapeHtml(cat.id)}">
              ${escapeHtml(cat.name)}
            </button>
          `
          )
          .join("")}
      </div>
    </div>

    <div class="accordion-list">
      ${grouped.length
        ? grouped
            .map(({ category, items }) => {
              const isOpen = expandAll || state.branchOpenCats.has(category.id);
              const selectedInCat = items.reduce((acc, i) => acc + (state.cart.get(i.id) || 0), 0);
              return `
                <div class="accordion ${isOpen ? "is-open" : ""}">
                  <button type="button" class="accordion-summary" data-br-toggle-acc="${escapeHtml(category.id)}" aria-expanded="${isOpen}">
                    <div class="accordion-head-main">
                      <span class="category-icon-wrap">${icon(category.icon || "package", 18)}</span>
                      <div>
                        <div class="accordion-title">${escapeHtml(category.name)}</div>
                        <div class="accordion-meta"><span>${items.length} أصناف</span></div>
                      </div>
                    </div>
                    <div class="accordion-head-end">
                      ${selectedInCat ? `<span class="badge badge-warning badge-sm">${formatNumber(selectedInCat)} بالسلة</span>` : ""}
                      <span class="accordion-chevron">${icon("chevronDown", 18)}</span>
                    </div>
                  </button>
                  <div class="accordion-body">
                    ${items
                      .map((item) => {
                        const qty = state.cart.get(item.id) || 0;
                        const st = getStockState(item);
                        return `
                          <div class="item-row ${qty > 0 ? "in-cart" : ""}" data-br-item="${escapeHtml(item.id)}">
                            ${renderItemThumb(item)}
                            <div class="item-info">
                              <div class="item-name-line">
                                <span class="item-name">${escapeHtml(item.name)}</span>
                                ${st.key === "out" ? `<span class="badge badge-danger badge-sm">غير متوفر</span>` : ""}
                              </div>
                              <div class="item-sub">
                                <span>${escapeHtml(item.unit)}</span>
                                <span class="sku-tag">${escapeHtml(item.sku)}</span>
                              </div>
                            </div>
                            <div class="item-actions" style="justify-content:flex-end;">
                              <div class="stepper">
                                <button type="button" class="stepper-btn" data-cart-dec="${escapeHtml(item.id)}" aria-label="إنقاص الكمية" ${qty === 0 ? "disabled" : ""}>
                                  ${icon("minus", 16)}
                                </button>
                                <span class="stepper-val" data-cart-val="${escapeHtml(item.id)}">${qty}</span>
                                <button type="button" class="stepper-btn is-plus" data-cart-inc="${escapeHtml(item.id)}" aria-label="زيادة الكمية">
                                  ${icon("plus", 16)}
                                </button>
                              </div>
                            </div>
                          </div>
                        `;
                      })
                      .join("")}
                  </div>
                </div>
              `;
            })
            .join("")
        : `<div class="surface-section"><div class="empty-state"><div class="empty-icon">${icon("search", 24)}</div><h3>لا توجد أصناف مطابقة</h3><p>جرّب البحث بكلمة أخرى.</p></div></div>`}
    </div>
  `;

  const input = document.getElementById("br-search-input");
  const onBrSearch = debounce((val) => {
    state.branchSearch = val;
    renderBranchCatalog();
    const el = document.getElementById("br-search-input");
    if (el) {
      el.focus();
      el.setSelectionRange(val.length, val.length);
    }
  }, 180);
  input?.addEventListener("input", (e) => onBrSearch(e.target.value));
  document.getElementById("br-search-clear")?.addEventListener("click", () => {
    state.branchSearch = "";
    renderBranchCatalog();
  });

  els.mainContent.querySelectorAll("[data-br-filter]").forEach((p) => {
    p.addEventListener("click", () => {
      state.branchFilter = p.dataset.brFilter;
      renderBranchCatalog();
    });
  });

  els.mainContent.querySelectorAll("[data-br-toggle-acc]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.brToggleAcc;
      const wrap = btn.closest(".accordion");
      const open = !wrap.classList.contains("is-open");
      wrap.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", String(open));
      if (open) state.branchOpenCats.add(id);
      else state.branchOpenCats.delete(id);
    });
  });

  els.mainContent.querySelectorAll("[data-cart-inc]").forEach((btn) => {
    btn.addEventListener("click", () => adjustCart(btn.dataset.cartInc, 1));
  });
  els.mainContent.querySelectorAll("[data-cart-dec]").forEach((btn) => {
    btn.addEventListener("click", () => adjustCart(btn.dataset.cartDec, -1));
  });
}

function adjustCart(itemId, delta) {
  const current = state.cart.get(itemId) || 0;
  const next = Math.max(0, current + delta);
  if (next === 0) state.cart.delete(itemId);
  else state.cart.set(itemId, next);

  // تحديث فوري خفيف بدون إعادة رسم كاملة لتجربة لمس سريعة
  const valEl = els.mainContent.querySelector(`[data-cart-val="${CSS.escape(itemId)}"]`);
  if (valEl) valEl.textContent = String(next);
  const decBtn = els.mainContent.querySelector(`[data-cart-dec="${CSS.escape(itemId)}"]`);
  if (decBtn) decBtn.disabled = next === 0;
  const rowEl = els.mainContent.querySelector(`[data-br-item="${CSS.escape(itemId)}"]`);
  if (rowEl) rowEl.classList.toggle("in-cart", next > 0);

  updateFloatingCartBar();
}

function updateFloatingCartBar() {
  const isBranchCatalog = state.user?.role === "branch" && state.activeView === "catalog";
  let totalItems = 0;
  let totalUnits = 0;
  state.cart.forEach((qty) => {
    if (qty > 0) {
      totalItems += 1;
      totalUnits += qty;
    }
  });

  if (isBranchCatalog && totalItems > 0) {
    els.cartCountBadge.textContent = String(totalItems);
    els.cartTotalUnits.textContent = `${formatNumber(totalUnits)} وحدة`;
    els.floatingCartBar.classList.remove("hidden");
  } else {
    els.floatingCartBar.classList.add("hidden");
  }
}

els.openCartBtn.addEventListener("click", openCartBottomSheet);

function openCartBottomSheet() {
  const entries = [];
  state.cart.forEach((qty, id) => {
    const item = state.items.find((i) => i.id === id);
    if (item && qty > 0) entries.push({ item, qty });
  });

  if (entries.length === 0) {
    closeSheet();
    updateFloatingCartBar();
    return;
  }

  const totalUnits = entries.reduce((s, e) => s + e.qty, 0);

  const bodyHtml = `
    <div style="margin-bottom:14px;">
      ${entries
        .map(
          ({ item, qty }) => `
          <div class="pick-line">
            <div class="pick-info">
              <div class="pick-name">${escapeHtml(item.name)}</div>
              <div class="pick-meta"><span>${escapeHtml(item.unit)}</span></div>
            </div>
            <div class="stepper">
              <button type="button" class="stepper-btn" data-sheet-dec="${escapeHtml(item.id)}">${icon("minus", 15)}</button>
              <span class="stepper-val">${qty}</span>
              <button type="button" class="stepper-btn is-plus" data-sheet-inc="${escapeHtml(item.id)}">${icon("plus", 15)}</button>
            </div>
          </div>
        `
        )
        .join("")}
    </div>

    <div class="field" style="margin-bottom:12px;">
      <label for="cart-priority">أولوية الطلبية</label>
      <select id="cart-priority">
        <option value="normal" ${state.cartPriority === "normal" ? "selected" : ""}>عادية (التوصيل المعتاد)</option>
        <option value="urgent" ${state.cartPriority === "urgent" ? "selected" : ""}>عاجلة (نقص تشغيلي)</option>
      </select>
    </div>

    <div class="field">
      <label for="cart-notes">ملاحظات للمستودع (اختياري)</label>
      <textarea id="cart-notes" placeholder="مثال: نرجو التسليم قبل بداية الشفت المسائي...">${escapeHtml(state.cartNotes)}</textarea>
    </div>
  `;

  const footerHtml = `
    <button type="button" class="btn btn-ghost btn-sm" id="clear-cart-btn">تفريغ السلة</button>
    <button type="button" class="btn btn-primary btn-lg" id="submit-order-btn" style="flex:1;">
      ${icon("send", 16)} إرسال الطلبية (${formatNumber(totalUnits)} وحدة)
    </button>
  `;

  openSheet({
    title: "مراجعة سلة الطلبية",
    subtitle: `${state.user.branchName || "الفرع"} • ${entries.length} أصناف`,
    bodyHtml,
    footerHtml
  });

  els.sheetBody.querySelectorAll("[data-sheet-inc]").forEach((btn) => {
    btn.addEventListener("click", () => {
      adjustCart(btn.dataset.sheetInc, 1);
      openCartBottomSheet();
    });
  });
  els.sheetBody.querySelectorAll("[data-sheet-dec]").forEach((btn) => {
    btn.addEventListener("click", () => {
      adjustCart(btn.dataset.sheetDec, -1);
      openCartBottomSheet();
    });
  });
  document.getElementById("cart-priority")?.addEventListener("change", (e) => {
    state.cartPriority = e.target.value;
  });
  document.getElementById("cart-notes")?.addEventListener("input", (e) => {
    state.cartNotes = e.target.value;
  });
  document.getElementById("clear-cart-btn")?.addEventListener("click", () => {
    state.cart.clear();
    state.cartNotes = "";
    state.cartPriority = "normal";
    closeSheet();
    renderBranchCatalog();
    updateFloatingCartBar();
  });

  document.getElementById("submit-order-btn")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = "جاري الإرسال...";
    try {
      await store.createOrder({
        branchId: state.user.branchId || "branch-olaya",
        branchName: state.user.branchName || "الفرع",
        requestedBy: state.user.displayName || "مسؤول الفرع",
        priority: state.cartPriority,
        notes: state.cartNotes,
        items: entries.map(({ item, qty }) => ({
          itemId: item.id,
          sku: item.sku,
          name: item.name,
          unit: item.unit,
          qty
        }))
      });
      state.cart.clear();
      state.cartNotes = "";
      state.cartPriority = "normal";
      closeSheet();
      updateFloatingCartBar();
      state.activeView = "my-orders";
      renderNav();
      renderCurrentView();
      showToast("تم إرسال الطلبية إلى المستودع المركزي بنجاح!", "success");
    } catch (err) {
      showToast(err.message || "تعذر إرسال الطلبية", "error");
      btn.disabled = false;
      btn.innerHTML = `${icon("send", 16)} إرسال الطلبية`;
    }
  });
}

// ============================================================================
// بوابة الفرع — 2) طلباتي
// ============================================================================
function renderBranchOrders() {
  const myOrders = state.orders.filter((o) => !state.user.branchId || o.branchId === state.user.branchId);

  els.mainContent.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">طلباتي</h1>
        <p class="page-desc">متابعة حالة طلبيات ${escapeHtml(state.user.branchName || "الفرع")} لحظياً</p>
      </div>
      <div class="header-actions">
        <button type="button" class="btn btn-primary" id="new-br-order-btn">${icon("plus", 16)} طلبية جديدة</button>
      </div>
    </div>

    <section class="surface-section">
      <div class="list-rows">
        ${myOrders.length
          ? myOrders.map((ord) => renderOrderRowHtml(ord)).join("")
          : `<div class="empty-state"><div class="empty-icon">${icon("clipboardList", 24)}</div><h3>لا توجد طلبيات سابقة</h3><p>ابدأ بإضافة الأصناف التي يحتاجها الفرع من تبويب "طلب مستلزمات".</p></div>`}
      </div>
    </section>
  `;

  document.getElementById("new-br-order-btn")?.addEventListener("click", () => {
    state.activeView = "catalog";
    renderNav();
    renderCurrentView();
    updateFloatingCartBar();
  });

  bindOrderRowClicks();
}

// ============================================================================
// النوافذ المنبثقة المركّزة (استلام بضاعة IN / إضافة وتعديل صنف / إضافة فرع)
// ============================================================================
function bindReceiveClicks() {
  els.mainContent.querySelectorAll("[data-receive-item]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = state.items.find((i) => i.id === btn.dataset.receiveItem);
      openReceiveModal(item || null);
    });
  });
}

function openReceiveModal(preselectedItem) {
  const optionsHtml = state.items
    .map(
      (i) =>
        `<option value="${escapeHtml(i.id)}" ${preselectedItem?.id === i.id ? "selected" : ""}>${escapeHtml(i.name)} (${formatNumber(i.stock)} ${escapeHtml(i.unit)})</option>`
    )
    .join("");

  openModal({
    title: "استلام بضاعة جديدة (IN)",
    bodyHtml: `
      <form id="receive-form" class="login-form">
        <div class="field">
          <label for="rec-item">الصنف</label>
          <select id="rec-item" required>
            ${optionsHtml || `<option value="">لا توجد أصناف بعد</option>`}
          </select>
        </div>

        <div class="form-grid">
          <div class="field">
            <label for="rec-qty">الكمية المستلمة</label>
            <input id="rec-qty" type="number" min="1" step="any" placeholder="مثال: 20" required />
          </div>
          <div class="field">
            <label for="rec-ref">رقم الفاتورة / المرجع</label>
            <input id="rec-ref" type="text" placeholder="INV-1024" />
          </div>
        </div>

        <div class="field">
          <label for="rec-supplier">المورد (اختياري)</label>
          <input id="rec-supplier" type="text" value="${escapeHtml(preselectedItem?.supplier || "")}" placeholder="اسم المورد" />
        </div>

        <div class="field">
          <label for="rec-note">ملاحظات الاستلام</label>
          <input id="rec-note" type="text" placeholder="مثال: مطابقة للمواصفات ودرجة التبريد" />
        </div>
      </form>
    `,
    footerHtml: `
      <button type="button" class="btn btn-ghost" data-close-modal>إلغاء</button>
      <button type="button" class="btn btn-primary" id="confirm-receive-btn">
        ${icon("check", 16)} تأكيد الاستلام
      </button>
    `
  });

  const qtyEl = document.getElementById("rec-qty");
  setTimeout(() => qtyEl?.focus(), 60);

  document.getElementById("confirm-receive-btn").addEventListener("click", async (e) => {
    const itemId = document.getElementById("rec-item").value;
    const qty = Number(document.getElementById("rec-qty").value);
    const reference = document.getElementById("rec-ref").value.trim();
    const supplier = document.getElementById("rec-supplier").value.trim();
    const note = document.getElementById("rec-note").value.trim();

    if (!itemId || !Number.isFinite(qty) || qty <= 0) {
      showToast("يرجى اختيار الصنف وإدخال كمية صالحة", "warning");
      return;
    }

    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const res = await store.receiveStock({
        itemId,
        qty,
        supplier,
        reference,
        note,
        userName: state.user.displayName
      });
      closeModal();
      showToast(`تم الاستلام بنجاح — الرصيد الجديد: ${formatNumber(res.afterQty)}`, "success");
    } catch (err) {
      showToast(err.message || "تعذر تسجيل الاستلام", "error");
      btn.disabled = false;
    }
  });
}

function openItemModal(item) {
  const isEdit = Boolean(item);
  openModal({
    title: isEdit ? "تعديل بيانات الصنف" : "إضافة صنف جديد",
    bodyHtml: `
      <form id="item-form" class="form-grid">
        <div class="field col-span-2">
          <label for="itm-name">اسم الصنف</label>
          <input id="itm-name" type="text" value="${escapeHtml(item?.name || "")}" placeholder="مثال: جبن موزاريلا مبشور" required />
        </div>
        <div class="field">
          <label for="itm-sku">الرمز (SKU)</label>
          <input id="itm-sku" type="text" value="${escapeHtml(item?.sku || "")}" placeholder="CHS-009" ${isEdit ? "readonly" : ""} />
        </div>
        <div class="field">
          <label for="itm-cat">التصنيف</label>
          <select id="itm-cat">
            ${state.categories.map((c) => `<option value="${escapeHtml(c.id)}" ${item?.categoryId === c.id ? "selected" : ""}>${escapeHtml(c.name)}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label for="itm-unit">الوحدة</label>
          <input id="itm-unit" type="text" value="${escapeHtml(item?.unit || "")}" placeholder="كيس 2.5 كجم" required />
        </div>
        <div class="field">
          <label for="itm-stock">الرصيد الحالي</label>
          <input id="itm-stock" type="number" min="0" step="any" value="${item ? item.stock : 0}" />
        </div>
        <div class="field">
          <label for="itm-min">حد التنبيه الأدنى</label>
          <input id="itm-min" type="number" min="0" step="any" value="${item ? item.minStock : 5}" />
        </div>
        <div class="field">
          <label for="itm-cost">تكلفة الوحدة (ر.س)</label>
          <input id="itm-cost" type="number" min="0" step="any" value="${item ? (item.cost || 0) : 0}" />
        </div>
        <div class="field col-span-2">
          <label for="itm-supplier">المورد الافتراضي</label>
          <input id="itm-supplier" type="text" value="${escapeHtml(item?.supplier || "")}" placeholder="اسم المورد" />
        </div>
      </form>
    `,
    footerHtml: `
      ${isEdit ? `<button type="button" class="btn btn-danger-soft btn-sm" id="delete-item-btn" style="margin-inline-end:auto;">${icon("trash", 15)} حذف</button>` : ""}
      <button type="button" class="btn btn-ghost" data-close-modal>إلغاء</button>
      <button type="button" class="btn btn-primary" id="save-item-btn">حفظ الصنف</button>
    `
  });

  document.getElementById("save-item-btn").addEventListener("click", async () => {
    const name = document.getElementById("itm-name").value.trim();
    const sku = document.getElementById("itm-sku").value.trim();
    const categoryId = document.getElementById("itm-cat").value;
    const unit = document.getElementById("itm-unit").value.trim();
    const stock = Number(document.getElementById("itm-stock").value) || 0;
    const minStock = Number(document.getElementById("itm-min").value) || 0;
    const cost = Number(document.getElementById("itm-cost").value) || 0;
    const supplier = document.getElementById("itm-supplier").value.trim();

    if (!name || !unit) {
      showToast("اسم الصنف والوحدة مطلوبان", "warning");
      return;
    }

    try {
      const stockChanged = isEdit && Number(item.stock) !== stock;
      await store.saveItem(
        { id: item?.id, sku, name, categoryId, unit, stock: stockChanged ? Number(item.stock) : stock, minStock, cost, supplier },
        isEdit
      );
      // إذا تغير الرصيد يدوياً أثناء التعديل نُسجل حركة جرد برصيد قبل/بعد دقيق
      if (stockChanged) {
        await store.adjustStock({
          itemId: item.id,
          newStock: stock,
          note: "تعديل رصيد من بطاقة الصنف",
          userName: state.user.displayName
        });
      }
      closeModal();
      showToast(isEdit ? "تم تحديث الصنف" : "تمت إضافة الصنف بنجاح", "success");
    } catch (err) {
      showToast(err.message || "تعذر حفظ الصنف", "error");
    }
  });

  document.getElementById("delete-item-btn")?.addEventListener("click", async () => {
    if (!confirm(`هل أنت متأكد من حذف "${item.name}"؟`)) return;
    try {
      await store.deleteItem(item.id);
      closeModal();
      showToast("تم حذف الصنف", "warning");
    } catch (err) {
      showToast(err.message || "تعذر حذف الصنف", "error");
    }
  });
}

function openBranchModal(branch) {
  const isEdit = Boolean(branch);
  openModal({
    title: isEdit ? "تعديل بيانات الفرع" : "إضافة فرع جديد",
    bodyHtml: `
      <form id="branch-form" class="form-grid">
        <div class="field col-span-2">
          <label for="br-name">اسم الفرع</label>
          <input id="br-name" type="text" value="${escapeHtml(branch?.name || "")}" placeholder="فرع الياسمين" required />
        </div>
        <div class="field">
          <label for="br-code">رمز الفرع</label>
          <input id="br-code" type="text" value="${escapeHtml(branch?.code || "")}" placeholder="BR-05" required />
        </div>
        <div class="field">
          <label for="br-city">المدينة</label>
          <input id="br-city" type="text" value="${escapeHtml(branch?.city || "الرياض")}" />
        </div>
        <div class="field">
          <label for="br-manager">مسؤول الفرع</label>
          <input id="br-manager" type="text" value="${escapeHtml(branch?.manager || "")}" />
        </div>
        <div class="field">
          <label for="br-phone">رقم التواصل</label>
          <input id="br-phone" type="tel" value="${escapeHtml(branch?.phone || "")}" placeholder="05xxxxxxxx" />
        </div>
      </form>
    `,
    footerHtml: `
      ${isEdit ? `<button type="button" class="btn btn-danger-soft btn-sm" id="delete-branch-btn" style="margin-inline-end:auto;">${icon("trash", 15)} حذف</button>` : ""}
      <button type="button" class="btn btn-ghost" data-close-modal>إلغاء</button>
      <button type="button" class="btn btn-primary" id="save-branch-btn">حفظ الفرع</button>
    `
  });

  document.getElementById("save-branch-btn").addEventListener("click", async () => {
    const name = document.getElementById("br-name").value.trim();
    const code = document.getElementById("br-code").value.trim();
    if (!name || !code) {
      showToast("اسم الفرع والرمز مطلوبان", "warning");
      return;
    }
    try {
      await store.saveBranch(
        {
          id: branch?.id,
          name,
          code,
          city: document.getElementById("br-city").value.trim(),
          manager: document.getElementById("br-manager").value.trim(),
          phone: document.getElementById("br-phone").value.trim()
        },
        isEdit
      );
      closeModal();
      showToast(isEdit ? "تم تحديث الفرع" : "تمت إضافة الفرع بنجاح", "success");
    } catch (err) {
      showToast(err.message || "تعذر حفظ الفرع", "error");
    }
  });

  document.getElementById("delete-branch-btn")?.addEventListener("click", async () => {
    if (!confirm(`هل أنت متأكد من حذف "${branch.name}"؟`)) return;
    try {
      await store.deleteBranch(branch.id);
      closeModal();
      showToast("تم حذف الفرع", "warning");
    } catch (err) {
      showToast(err.message || "تعذر حذف الفرع", "error");
    }
  });
}

// ---------- مساعد تجميع الأصناف حسب التصنيف ----------
function groupItemsByCategory(items) {
  const byCat = new Map();
  state.categories.forEach((c) => byCat.set(c.id, { category: c, items: [] }));
  items.forEach((it) => {
    if (!byCat.has(it.categoryId)) {
      byCat.set(it.categoryId, {
        category: { id: it.categoryId || "other", name: "أصناف أخرى", icon: "package", order: 99 },
        items: []
      });
    }
    byCat.get(it.categoryId).items.push(it);
  });
  return Array.from(byCat.values()).filter((g) => g.items.length > 0);
}

/* ==========================================================================
   مخطط الهندسة الصناعية — الجامعة الأردنية (165 ساعة معتمدة)
   Vanilla ES6+ RTL App | Zero dependencies | Offline-ready PWA
   ========================================================================== */

(function () {
  'use strict';

  // ---- Constants ----
  const STORAGE_KEY = 'ie_ju_planner_state_v1';
  const BACKUP_KEY = 'ie_ju_user_backup_v1';
  const THEME_KEY = 'ie_ju_theme';

  // Key special course IDs (canonical)
  const TRAINING_ID = '0956500';
  const PROJ1_ID = '0976598';
  const PROJ2_ID = '0976599';
  const TRAINING_TIMING_NOTE = 'يُنصح بتوقيت التدريب ليكون أقرب ما يمكن للتخرج لتسهيل الانتقال المباشر لسوق العمل.';

  // Smart balance rules for non-major support items (remedial + uni reqs + major electives)
  const SUPPORT_BALANCE_RULES = {
    maxSupportRegular: 2,           // حد أقصى 1–2 مادة مساندة (استدراكي/جامعة/اختياري) في الفصل العادي
    maxSupportSummer: 2,            // حد أقصى 2 في الفصل الصيفي
    maxLangAutoPerSem: 1,           // حد أقصى مادة لغة استدراكية واحدة تلقائياً في الفصل الواحد
    earlyYearsMaxCredits: 72,       // إعطاء أولوية للغات الاستدراكية في أول سنتين
    electiveStartCredits: 84,       // بدء اقتراح اختياري التخصص غالباً من السنة الرابعة
    lateStageMandatoryThreshold: 3  // إذا تبقى أقل من 3 مواد تخصص متاحة، يُسمح بتعبئة الساعات بالمتطلبات/الاختياري
  };

  const TERM_ORDER = ['Y1S1', 'Y1S2', 'Y2S1', 'Y2S2', 'Y3S1', 'Y3S2', 'Y4S1', 'Y4S2', 'Y4Su', 'Y5S1', 'Y5S2'];
  const TERM_LABELS = {
    Y1S1: 'سنة 1 · فصل 1',
    Y1S2: 'سنة 1 · فصل 2',
    Y2S1: 'سنة 2 · فصل 1',
    Y2S2: 'سنة 2 · فصل 2',
    Y3S1: 'سنة 3 · فصل 1',
    Y3S2: 'سنة 3 · فصل 2',
    Y4S1: 'سنة 4 · فصل 1',
    Y4S2: 'سنة 4 · فصل 2',
    Y4Su: 'سنة 4 · صيفي',
    Y5S1: 'سنة 5 · فصل 1',
    Y5S2: 'سنة 5 · فصل 2'
  };
  const YEAR_LABELS = {
    1: 'السنة الأولى',
    2: 'السنة الثانية',
    3: 'السنة الثالثة',
    4: 'السنة الرابعة (والتدريب)',
    5: 'السنة الخامسة (مشاريع التخرج)'
  };
  const CATEGORY_LABELS = {
    college: 'متطلب كلية',
    major_mandatory: 'تخصص إجباري',
    university: 'متطلب جامعة',
    major_elective: 'اختياري تخصص'
  };

  // Sample path university requirements & electives friendly labels (reference only for sample transcript display)
  const SAMPLE_EXTRA_LABELS = {
    '3201100': 'اللغة العربية (استدراكي/إضافي)',
    '3202100': 'اللغة الإنجليزية (استدراكي/إضافي)',
    '3400100': 'متطلب جامعة',
    '3410100': 'متطلب جامعة',
    '2220100': 'متطلب جامعة',
    '0310102': 'متطلب جامعة',
    '3410101': 'متطلب جامعة',
    '0400101': 'متطلب جامعة',
    '3400103': 'متطلب جامعة',
    '1600100': 'متطلب جامعة',
    '3410102': 'متطلب جامعة',
    '0936500': 'اختياري تخصص',
    '0906522': 'اختياري تخصص',
    '0906526': 'اختياري تخصص',
    '0936401': 'اختياري تخصص',
    '0936573': 'اختياري تخصص',
    '0946501': 'اختياري تخصص'
  };

  // ---- Globals ----
  let DATA = null;
  let SAMPLE = null;
  let COURSE_MAP = new Map();
  let ID_TO_CANONICAL = new Map();
  let DIRECT_DEPENDENTS = new Map(); // id -> Set(courseId)
  let ALL_UPSTREAM = new Map();      // id -> Set(courseId)
  let ALL_DOWNSTREAM = new Map();    // id -> Set(courseId)
  let CRITICAL_DEPTH = new Map();    // id -> longest chain length
  let DEFERRED_INSTALL_PROMPT = null;

  let STATE = null;
  let HAS_SAVED_STATE = false;
  let UI = {
    activeTab: 'setup',
    search: '',
    filterYear: 'all',
    filterCategory: 'all',
    filterStatus: 'all',
    sortBy: 'suggested',
    openYears: null,
    expandedCourseIds: new Set(),
    bankFilter: 'all_addable', // all_addable | available | support | deferrable | locked
    bankSearch: '',
    bankOpen: false,
    bankLockedOpen: false,
    summaryDetailsOpen: false,
    toolsOpen: false,
    setupExamsOpen: false,
    showRoadmap: false,
    treeCompact: false,
    treeSelectedId: null,
    treeSearch: '',
    sampleLoadBeforeTerm: 'Y3S1',
    pendingConfirm: null
  };

  // ---- Utility Helpers ----
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatCreditsWord(n) {
    if (n === 1) return 'ساعة واحدة';
    if (n === 2) return 'ساعتان';
    if (n >= 3 && n <= 10) return `${n} ساعات`;
    return `${n} ساعة`;
  }

  function formatCoursesWord(n) {
    if (n === 0) return 'لا يفتح مواد أخرى';
    if (n === 1) return 'يفتح مادة واحدة';
    if (n === 2) return 'يفتح مادتين';
    if (n >= 3 && n <= 10) return `يفتح ${n} مواد`;
    return `يفتح ${n} مادة`;
  }

  function isEngineeringDesignCourse(course) {
    if (!course) return false;
    const hay = `${course.name || ''} ${course.nameEn || ''}`;
    return /التصميم\s*الهندسي|engineering\s*design/i.test(hay);
  }

  function hasImplicitLab(course) {
    if (!course) return false;
    const id = course.canonicalId || course.id || '';
    if (id === '0936553') return true;
    const hay = `${course.name || ''} ${course.nameEn || ''}`;
    return /التصميم\s*الهندسي|engineering\s*design|محاكاة|simulation/i.test(hay);
  }

  function isExplicitLabCourse(course) {
    if (!course || hasImplicitLab(course)) return false;
    const hay = `${course.name || ''} ${course.nameEn || ''}`;
    return course.credits === 1 || /مختبر|عملي|\blab\b/i.test(hay);
  }

  function getLabCount(course) {
    if (hasImplicitLab(course) || isExplicitLabCourse(course)) return 1;
    return 0;
  }

  function getSuggestedYear(suggested) {
    const m = /^Y(\d)/.exec(suggested || '');
    return m ? Number(m[1]) : 1;
  }

  function getTermRank(suggested) {
    const idx = TERM_ORDER.indexOf(suggested);
    return idx >= 0 ? idx : 99;
  }

  function getDifficultyInfo(diff) {
    const threshold = DATA?.recommendationRules?.hardThreshold ?? 4;
    if (diff >= threshold) return { cls: 'hard', label: 'صعبة' };
    if (diff >= 3) return { cls: 'med', label: 'متوسطة' };
    return { cls: 'easy', label: 'مريحة' };
  }

  function getTermDisplayLabel(termType) {
    if (termType === 'summer') return 'الفصل الصيفي';
    if (termType === 'regular_2') return 'الفصل الثاني (عادي)';
    return 'الفصل الأول (عادي)';
  }

  function uid() {
    return 'it_' + Math.random().toString(36).slice(2, 9);
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 3400);
  }

  // ---- Data Loading ----
  async function loadData() {
    try {
      const [cRes, sRes] = await Promise.all([
        fetch('./data/courses.json', { cache: 'no-cache' }),
        fetch('./data/sample-path.json', { cache: 'no-cache' })
      ]);
      if (!cRes.ok || !sRes.ok) throw new Error('HTTP error loading JSON');
      DATA = await cRes.json();
      SAMPLE = await sRes.json();
    } catch (err) {
      if (window.__IE_FALLBACK_DATA__) {
        console.info('Using offline fallback data bundle (file:// or offline context).');
        DATA = window.__IE_FALLBACK_DATA__.courses;
        SAMPLE = window.__IE_FALLBACK_DATA__.samplePath;
      } else {
        throw err;
      }
    }
    buildCourseIndexes();
  }

  function buildCourseIndexes() {
    COURSE_MAP.clear();
    ID_TO_CANONICAL.clear();
    DIRECT_DEPENDENTS.clear();
    ALL_UPSTREAM.clear();
    ALL_DOWNSTREAM.clear();
    CRITICAL_DEPTH.clear();

    for (const c of DATA.courses) {
      // Pin "التصميم الهندسي" (Engineering Design) to Year 3 Semester 1 in index & ordering
      const normalized = isEngineeringDesignCourse(c) ? { ...c, suggested: 'Y3S1' } : c;
      COURSE_MAP.set(c.id, normalized);
      ID_TO_CANONICAL.set(c.id, c.id);
      if (Array.isArray(c.altIds)) {
        for (const alt of c.altIds) {
          ID_TO_CANONICAL.set(alt, c.id);
        }
      }
      DIRECT_DEPENDENTS.set(c.id, new Set());
    }

    // Register plan overrides altIds & displayIds
    for (const plan of Object.values(DATA.plans)) {
      if (!plan.overrides) continue;
      for (const [canonId, ov] of Object.entries(plan.overrides)) {
        if (ov.displayId) ID_TO_CANONICAL.set(ov.displayId, canonId);
        if (Array.isArray(ov.altIds)) {
          for (const alt of ov.altIds) ID_TO_CANONICAL.set(alt, canonId);
        }
      }
    }

    // Build dependency edges (prereqs + coreqsOrPrereqs)
    for (const c of DATA.courses) {
      const parents = [...(c.prereqs || []), ...(c.coreqsOrPrereqs || [])];
      for (const pRaw of parents) {
        const p = canonicalizeId(pRaw);
        if (DIRECT_DEPENDENTS.has(p)) {
          DIRECT_DEPENDENTS.get(p).add(c.id);
        }
      }
    }

    // Compute transitive upstream
    function getUp(id, seen = new Set()) {
      const c = COURSE_MAP.get(id);
      if (!c) return seen;
      const parents = [...(c.prereqs || []), ...(c.coreqsOrPrereqs || [])];
      for (const pRaw of parents) {
        const p = canonicalizeId(pRaw);
        if (COURSE_MAP.has(p) && !seen.has(p)) {
          seen.add(p);
          getUp(p, seen);
        }
      }
      return seen;
    }

    // Compute transitive downstream
    function getDown(id, seen = new Set()) {
      const deps = DIRECT_DEPENDENTS.get(id);
      if (!deps) return seen;
      for (const d of deps) {
        if (!seen.has(d)) {
          seen.add(d);
          getDown(d, seen);
        }
      }
      return seen;
    }

    // Longest chain depth
    const memoDepth = new Map();
    function getDepth(id, visiting = new Set()) {
      if (memoDepth.has(id)) return memoDepth.get(id);
      if (visiting.has(id)) return 0;
      visiting.add(id);
      let maxD = 0;
      for (const d of DIRECT_DEPENDENTS.get(id) || []) {
        maxD = Math.max(maxD, 1 + getDepth(d, visiting));
      }
      visiting.delete(id);
      memoDepth.set(id, maxD);
      return maxD;
    }

    for (const c of DATA.courses) {
      ALL_UPSTREAM.set(c.id, getUp(c.id));
      ALL_DOWNSTREAM.set(c.id, getDown(c.id));
      CRITICAL_DEPTH.set(c.id, getDepth(c.id));
    }
  }

  function canonicalizeId(rawId) {
    if (!rawId) return '';
    return ID_TO_CANONICAL.get(rawId) || rawId;
  }

  function getActivePlan(planId = STATE.planId) {
    return DATA.plans[planId] || DATA.plans['2024_2025'];
  }

  function getEffectiveCourse(canonicalId, planId = STATE.planId) {
    const base = COURSE_MAP.get(canonicalId);
    if (!base) return null;
    const plan = getActivePlan(planId);
    const ov = (plan.overrides && plan.overrides[canonicalId]) || {};
    const allIds = new Set([base.id, ...(base.altIds || [])]);
    if (ov.displayId) allIds.add(ov.displayId);
    if (Array.isArray(ov.altIds)) ov.altIds.forEach((a) => allIds.add(a));
    // Include other plans' displayIds for searchability
    for (const p of Object.values(DATA.plans)) {
      const otherOv = p.overrides && p.overrides[canonicalId];
      if (otherOv?.displayId) allIds.add(otherOv.displayId);
      if (Array.isArray(otherOv?.altIds)) otherOv.altIds.forEach((a) => allIds.add(a));
    }
    const displayId = ov.displayId || base.id;
    const suggested = isEngineeringDesignCourse(base) ? 'Y3S1' : base.suggested;
    return {
      ...base,
      suggested,
      canonicalId: base.id,
      displayId,
      credits: ov.credits ?? base.credits,
      minCredits: ov.minCredits ?? base.minCredits ?? 0,
      hasOverride: Object.keys(ov).length > 0,
      otherIds: [...allIds].filter((x) => x !== displayId),
      hasImplicitLab: hasImplicitLab(base),
      isExplicitLab: isExplicitLabCourse(base),
      labCount: getLabCount(base)
    };
  }

  function getRemainingDownstreamCount(canonicalId, completedSet) {
    const down = ALL_DOWNSTREAM.get(canonicalId);
    if (!down) return 0;
    let count = 0;
    for (const d of down) {
      if (!completedSet.has(d)) count++;
    }
    return count;
  }

  function isBottleneckCourse(canonicalId, completedSet) {
    const totalDown = ALL_DOWNSTREAM.get(canonicalId)?.size || 0;
    const remDown = completedSet ? getRemainingDownstreamCount(canonicalId, completedSet) : totalDown;
    return remDown >= 4 || (totalDown >= 6 && remDown >= 2);
  }

  // ---- Default State & Storage ----
  function createDefaultState(planId = '2024_2025') {
    const plan = DATA.plans[planId] || DATA.plans['2024_2025'];
    return {
      version: 1,
      planId: planId in DATA.plans ? planId : '2024_2025',
      placement: {
        english: plan.placementExams.english.options[0].key,
        arabic: plan.placementExams.arabic.options[0].key,
        computer: plan.placementExams.computer.options[0].key
      },
      remedialDone: {
        computer: 'none', // 'none' | 'in_progress' | 'completed'
        arabicDone: 0,
        englishDone: 0,
        arabicInProgress: 0,
        englishInProgress: 0
      },
      summerIntent: true,
      transferMode: false,
      targetTerm: 'regular_1', // 'regular_1' | 'regular_2' | 'summer'
      completedIds: [],
      inProgressIds: [],
      uniCompleted: 0,
      uniInProgress: 0,
      elecCompleted: 0,
      elecInProgress: 0,
      plannedItems: [],
      recommendedBaselineIds: [],
      hasCustomizedSchedule: false,
      testCaseMeta: null
    };
  }

  function normalizeState(raw) {
    const isPlainObj = raw && typeof raw === 'object' && !Array.isArray(raw);
    const src = isPlainObj ? raw : {};
    const safePlanId = typeof src.planId === 'string' && DATA.plans[src.planId] ? src.planId : '2024_2025';
    const base = createDefaultState(safePlanId);
    const plan = getActivePlan(base.planId);

    base.summerIntent = typeof src.summerIntent === 'boolean' ? src.summerIntent : true;
    base.transferMode = typeof src.transferMode === 'boolean' ? src.transferMode : false;
    base.targetTerm = ['regular_1', 'regular_2', 'summer'].includes(src.targetTerm) ? src.targetTerm : 'regular_1';

    // Validate placement keys
    const rawPlacement = src.placement && typeof src.placement === 'object' && !Array.isArray(src.placement) ? src.placement : {};
    for (const examKey of ['english', 'arabic', 'computer']) {
      const opts = plan.placementExams[examKey].options;
      const chosen = rawPlacement[examKey];
      base.placement[examKey] = opts.some((o) => o.key === chosen) ? chosen : opts[0].key;
    }

    // Remedial progress
    if (src.remedialDone && typeof src.remedialDone === 'object' && !Array.isArray(src.remedialDone)) {
      base.remedialDone.computer = ['none', 'in_progress', 'completed'].includes(src.remedialDone.computer)
        ? src.remedialDone.computer
        : 'none';
      base.remedialDone.arabicDone = clampInt(src.remedialDone.arabicDone, 0, 2);
      base.remedialDone.englishDone = clampInt(src.remedialDone.englishDone, 0, 3);
      base.remedialDone.arabicInProgress = clampInt(src.remedialDone.arabicInProgress, 0, Math.max(0, 2 - base.remedialDone.arabicDone));
      base.remedialDone.englishInProgress = clampInt(src.remedialDone.englishInProgress, 0, Math.max(0, 3 - base.remedialDone.englishDone));
    }

    // Canonicalize & deduplicate course IDs (altIds protection!)
    const compSet = new Set();
    const progSet = new Set();
    if (Array.isArray(src.completedIds)) {
      for (const id of src.completedIds) {
        if (typeof id !== 'string') continue;
        const canon = canonicalizeId(id);
        if (COURSE_MAP.has(canon)) compSet.add(canon);
      }
    }
    if (Array.isArray(src.inProgressIds)) {
      for (const id of src.inProgressIds) {
        if (typeof id !== 'string') continue;
        const canon = canonicalizeId(id);
        if (COURSE_MAP.has(canon) && !compSet.has(canon)) progSet.add(canon);
      }
    }
    base.completedIds = [...compSet];
    base.inProgressIds = [...progSet];

    const maxUni = DATA.genericSlots.universityRequirement.count;
    const maxElec = DATA.genericSlots.majorElective.count;
    base.uniCompleted = clampInt(src.uniCompleted, 0, maxUni);
    base.uniInProgress = clampInt(src.uniInProgress, 0, maxUni - base.uniCompleted);
    base.elecCompleted = clampInt(src.elecCompleted, 0, maxElec);
    base.elecInProgress = clampInt(src.elecInProgress, 0, maxElec - base.elecCompleted);

    const safeUid = (v) => (typeof v === 'string' && /^[a-zA-Z0-9_-]{1,40}$/.test(v) ? v : uid());
    const safeReason = (v) => (typeof v === 'string' ? v.slice(0, 300) : '');

    if (Array.isArray(src.plannedItems)) {
      const seenCourses = new Set();
      let seenRemComp = false;
      let seenRemAr = 0;
      let seenRemEn = 0;
      let seenUni = 0;
      let seenElec = 0;
      const pCheck = getPlacementStatus(base.planId, base.placement, base.remedialDone);
      const maxUniRem = Math.max(0, maxUni - base.uniCompleted - base.uniInProgress);
      const maxElecRem = Math.max(0, maxElec - base.elecCompleted - base.elecInProgress);

      base.plannedItems = src.plannedItems
        .map((it) => {
          if (!it || typeof it !== 'object') return null;
          if (it.type === 'course') {
            if (typeof it.id !== 'string') return null;
            const canon = canonicalizeId(it.id);
            if (!COURSE_MAP.has(canon) || compSet.has(canon) || progSet.has(canon) || seenCourses.has(canon)) {
              return null;
            }
            seenCourses.add(canon);
            return { type: 'course', id: canon, uid: safeUid(it.uid), reason: safeReason(it.reason) };
          }
          if (it.type === 'uni') {
            if (seenUni >= maxUniRem) return null;
            seenUni++;
            return { type: 'uni', uid: safeUid(it.uid), reason: safeReason(it.reason) };
          }
          if (it.type === 'elec') {
            if (seenElec >= maxElecRem) return null;
            seenElec++;
            return { type: 'elec', uid: safeUid(it.uid), reason: safeReason(it.reason) };
          }
          if (it.type === 'rem_comp') {
            if (seenRemComp || !pCheck.needsComputerRemedial || base.remedialDone.computer !== 'none') return null;
            seenRemComp = true;
            return { type: 'rem_comp', uid: safeUid(it.uid), reason: safeReason(it.reason) };
          }
          if (it.type === 'rem_ar') {
            if (seenRemAr >= pCheck.arRemaining) return null;
            seenRemAr++;
            return { type: 'rem_ar', uid: safeUid(it.uid), reason: safeReason(it.reason) };
          }
          if (it.type === 'rem_en') {
            if (seenRemEn >= pCheck.engRemaining) return null;
            seenRemEn++;
            return { type: 'rem_en', uid: safeUid(it.uid), reason: safeReason(it.reason) };
          }
          return null;
        })
        .filter(Boolean);
    }

    if (Array.isArray(src.recommendedBaselineIds)) {
      base.recommendedBaselineIds = [...new Set(src.recommendedBaselineIds.filter((id) => typeof id === 'string').map(canonicalizeId).filter((id) => COURSE_MAP.has(id)))];
    }
    base.hasCustomizedSchedule = Boolean(src.hasCustomizedSchedule);
    if (src.testCaseMeta && typeof src.testCaseMeta === 'object' && !Array.isArray(src.testCaseMeta) && typeof src.testCaseMeta.label === 'string') {
      base.testCaseMeta = {
        label: src.testCaseMeta.label.slice(0, 160),
        upToTerm: typeof src.testCaseMeta.upToTerm === 'string' ? src.testCaseMeta.upToTerm.slice(0, 20) : ''
      };
    } else {
      base.testCaseMeta = null;
    }
    return base;
  }

  function clampInt(val, min, max) {
    const n = Number.parseInt(val, 10);
    if (Number.isNaN(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          STATE = normalizeState(parsed);
          HAS_SAVED_STATE = true;
          return;
        }
        throw new Error('Invalid state structure in localStorage');
      }
    } catch (e) {
      console.warn('Could not read or validate localStorage; falling back to default state:', e);
    }
    HAS_SAVED_STATE = false;
    STATE = createDefaultState('2024_2025');
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(STATE));
    } catch (e) {
      console.warn('Could not save localStorage:', e);
    }
    updateHeader();
  }

  // ---- Placement Helpers ----
  function getPlacementStatus(planId = STATE.planId, placement = STATE.placement, remedialDone = STATE.remedialDone) {
    const plan = getActivePlan(planId);
    const engOpt = plan.placementExams.english.options.find((o) => o.key === placement.english) || plan.placementExams.english.options[0];
    const arOpt = plan.placementExams.arabic.options.find((o) => o.key === placement.arabic) || plan.placementExams.arabic.options[0];
    const compOpt = plan.placementExams.computer.options.find((o) => o.key === placement.computer) || plan.placementExams.computer.options[0];

    const needsComputerRemedial = Boolean(compOpt.needsRemedial);
    const computerCleared = !needsComputerRemedial || remedialDone.computer === 'completed';

    const engTotal = engOpt.remainingCourses || 0;
    const arTotal = arOpt.remainingCourses || 0;
    const arDone = Math.min(arTotal, remedialDone.arabicDone || 0);
    const engDone = Math.min(engTotal, remedialDone.englishDone || 0);
    const arInProg = Math.min(Math.max(0, arTotal - arDone), remedialDone.arabicInProgress || 0);
    const engInProg = Math.min(Math.max(0, engTotal - engDone), remedialDone.englishInProgress || 0);
    const engRemaining = Math.max(0, engTotal - engDone - engInProg);
    const arRemaining = Math.max(0, arTotal - arDone - arInProg);
    const computerNeedsSchedule = needsComputerRemedial && remedialDone.computer === 'none';

    return {
      engOpt, arOpt, compOpt,
      needsComputerRemedial,
      computerCleared,
      computerNeedsSchedule,
      engTotal, arTotal,
      arDone, engDone,
      arInProg, engInProg,
      engRemaining, arRemaining,
      totalExtraRemaining: engRemaining + arRemaining + (needsComputerRemedial && remedialDone.computer !== 'completed' ? 1 : 0)
    };
  }

  // ---- Credits Calculation ----
  function computeCreditStats(state = STATE) {
    const plan = getActivePlan(state.planId);
    const compSet = new Set(state.completedIds);
    const progSet = new Set(state.inProgressIds);

    let collegeComp = 0, collegeProg = 0;
    let majorComp = 0, majorProg = 0;

    for (const id of compSet) {
      const c = getEffectiveCourse(id, state.planId);
      if (!c) continue;
      if (c.category === 'college') collegeComp += c.credits;
      else majorComp += c.credits;
    }
    for (const id of progSet) {
      const c = getEffectiveCourse(id, state.planId);
      if (!c) continue;
      if (c.category === 'college') collegeProg += c.credits;
      else majorProg += c.credits;
    }

    const uniCreditsEach = DATA.genericSlots.universityRequirement.creditsEach;
    const elecCreditsEach = DATA.genericSlots.majorElective.creditsEach;
    const uniComp = state.uniCompleted * uniCreditsEach;
    const uniProg = state.uniInProgress * uniCreditsEach;
    const elecComp = state.elecCompleted * elecCreditsEach;
    const elecProg = state.elecInProgress * elecCreditsEach;

    const totalCompleted = collegeComp + majorComp + uniComp + elecComp;
    const totalInProgress = collegeProg + majorProg + uniProg + elecProg;
    const totalProjected = totalCompleted + totalInProgress;
    const totalPlan = DATA.meta.totalCredits; // 165

    return {
      totalPlan,
      totalCompleted,
      totalInProgress,
      totalProjected,
      remainingCredits: Math.max(0, totalPlan - totalProjected),
      split: plan.creditSplit,
      collegeComp, collegeProg,
      majorComp, majorProg,
      uniComp, uniProg,
      elecComp, elecProg,
      pctCompleted: Math.min(100, Math.round((totalCompleted / totalPlan) * 100)),
      pctProjected: Math.min(100, Math.round((totalProjected / totalPlan) * 100))
    };
  }

  // ---- Eligibility Evaluation ----
  function checkCourseEligibility(canonicalId, ctx) {
    // ctx: { planId, completedSet, inProgressSet, projectedCredits, computerCleared, termType, scheduledSet }
    const eff = getEffectiveCourse(canonicalId, ctx.planId);
    if (!eff) return { status: 'locked', reasons: ['مادة غير موجودة'] };

    if (ctx.completedSet.has(canonicalId)) return { status: 'completed', reasons: [] };
    if (ctx.inProgressSet.has(canonicalId)) return { status: 'in_progress', reasons: [] };

    const satisfied = new Set([...ctx.completedSet, ...ctx.inProgressSet]);
    const reasons = [];
    let summerBlocked = false;

    if (ctx.termType === 'summer' && eff.regularSemOnly && DATA.recommendationRules.disallowProjectsInSummer) {
      reasons.push(DATA.recommendationRules.warnings.projectSummerBlock);
      summerBlocked = true;
    }

    if (eff.requiresComputerClearance && !ctx.computerCleared) {
      reasons.push('مغلقة حتى إنهاء أساسيات الحاسوب (1932099) أو النجاح بامتحان التصنيف.');
    }

    if (eff.minCredits > 0 && ctx.projectedCredits < eff.minCredits) {
      reasons.push(`يتطلب إنهاء ${eff.minCredits} ساعة معتمدة (المتوفر حالياً ${ctx.projectedCredits} ساعة).`);
    }

    const missingPrereqs = (eff.prereqs || []).map(canonicalizeId).filter((p) => !satisfied.has(p));
    if (missingPrereqs.length) {
      const names = missingPrereqs.map((id) => {
        const pc = getEffectiveCourse(id, ctx.planId);
        return pc ? `${pc.name} (${pc.displayId})` : id;
      });
      reasons.push(`متطلب سابق غير منجز: ${names.join('، ')}`);
    }

    const coreqs = (eff.coreqsOrPrereqs || []).map(canonicalizeId);
    const missingCoreqs = coreqs.filter((p) => !satisfied.has(p) && !(ctx.scheduledSet && ctx.scheduledSet.has(p)));

    // For standalone tree/list availability: allow coreq-eligible if parent is already available/satisfied!
    let coreqHint = null;
    if (missingCoreqs.length) {
      const names = missingCoreqs.map((id) => {
        const pc = getEffectiveCourse(id, ctx.planId);
        return pc ? `${pc.name} (${pc.displayId})` : id;
      });
      if (ctx.allowCoreqWithEligible) {
        coreqHint = `متطلب متزامن/سابق: ${names.join('، ')}`;
      } else {
        reasons.push(`يتطلب متزامناً أو سابقاً: ${names.join('، ')}`);
      }
    }

    if (reasons.length > 0) {
      return {
        status: 'locked',
        summerBlocked,
        missingPrereqs,
        missingCoreqs,
        reasons
      };
    }
    return {
      status: 'available',
      summerBlocked: false,
      missingPrereqs: [],
      missingCoreqs,
      coreqHint,
      reasons: []
    };
  }

  function getCreditTargetRange(termType, summerIntent) {
    const rules = DATA.recommendationRules;
    if (termType === 'summer') return { ...rules.summerCredits, maxHard: rules.maxHardCoursesPerSummer };
    const base = summerIntent ? rules.regularCreditsWithSummer : rules.regularCreditsWithoutSummer;
    return { ...base, maxHard: rules.maxHardCoursesPerRegularSem };
  }

    // ---- Recommendation Engine ----
  // Integrates: major/college courses + remedial (1932099, Arabic, English) + university reqs + major electives
  function getSupportMeta(type) {
    if (type === 'uni') {
      return {
        code: 'UNI-SLOT',
        title: 'متطلب جامعة (إجباري / اختياري)',
        credits: DATA.genericSlots.universityRequirement.creditsEach,
        countsToward165: true,
        difficulty: DATA.genericSlots.universityRequirement.difficulty,
        note: 'خانة عامة لمتطلب جامعة إجباري أو اختياري (3 ساعات) لتوزيع العبء وموازنة الصعوبة.'
      };
    }
    if (type === 'elec') {
      return {
        code: 'ELEC-SLOT',
        title: 'اختياري تخصص',
        credits: DATA.genericSlots.majorElective.creditsEach,
        countsToward165: true,
        difficulty: DATA.genericSlots.majorElective.difficulty,
        note: 'خانة عامة لمادة اختياري تخصص (3 ساعات) دون فرض اسم مادة محددة — غالباً من السنة الرابعة.'
      };
    }
    if (type === 'rem_comp') {
      return {
        code: '1932099',
        title: 'أساسيات الحاسوب (استدراكي)',
        credits: 3,
        countsToward165: false,
        difficulty: 1.5,
        note: 'مادة استدراكية خارج الـ 165 ساعة — إنهاؤها ضروري لفك قفل المهارات الحاسوبية (0907101).'
      };
    }
    if (type === 'rem_ar') {
      return {
        code: 'AR-REM',
        title: 'لغة عربية استدراكية',
        credits: 3,
        countsToward165: false,
        difficulty: 1.5,
        note: 'مسار استدراكي خارج الـ 165 ساعة — يُنصح بإنهائها خلال أول سنتين.'
      };
    }
    if (type === 'rem_en') {
      return {
        code: 'EN-REM',
        title: 'لغة إنجليزية استدراكية',
        credits: 3,
        countsToward165: false,
        difficulty: 1.5,
        note: 'مسار استدراكي خارج الـ 165 ساعة — يُنصح بإنهائها خلال أول سنتين.'
      };
    }
    return null;
  }

  function countPlannedByType(items) {
    const counts = { uni: 0, elec: 0, rem_comp: 0, rem_ar: 0, rem_en: 0, course: 0 };
    for (const it of items) {
      if (it?.type in counts) counts[it.type]++;
    }
    return counts;
  }

  function generateRecommendation(opts = {}) {
    const planId = opts.planId ?? STATE.planId;
    const termType = opts.termType ?? STATE.targetTerm;
    const summerIntent = opts.summerIntent ?? STATE.summerIntent;
    const transferMode = opts.transferMode ?? STATE.transferMode;
    const completedSet = new Set(opts.completedIds ?? STATE.completedIds);
    const inProgressSet = new Set(opts.inProgressIds ?? STATE.inProgressIds);
    const satisfied = new Set([...completedSet, ...inProgressSet]);
    const placement = opts.placement ?? STATE.placement;
    const remedialDone = opts.remedialDone ?? STATE.remedialDone;
    const uniUsed = opts.uniUsed ?? (STATE.uniCompleted + STATE.uniInProgress);
    const elecUsed = opts.elecUsed ?? (STATE.elecCompleted + STATE.elecInProgress);
    const seedItems = Array.isArray(opts.existingItems) ? opts.existingItems : [];

    const pStatus = getPlacementStatus(planId, placement, remedialDone);
    const target = getCreditTargetRange(termType, summerIntent);
    const hardThreshold = DATA.recommendationRules.hardThreshold;
    const isSummer = termType === 'summer';

    // Projected credits toward 165
    let projectedCredits = uniUsed * 3 + elecUsed * 3;
    for (const id of satisfied) {
      const c = getEffectiveCourse(id, planId);
      if (c) projectedCredits += c.credits;
    }

    const uniAvailCount = Math.max(0, DATA.genericSlots.universityRequirement.count - uniUsed);
    const elecAvailCount = Math.max(0, DATA.genericSlots.majorElective.count - elecUsed);
    const arAvailCount = pStatus.arRemaining;
    const engAvailCount = pStatus.engRemaining;
    const compAvailCount = pStatus.computerNeedsSchedule ? 1 : 0;

    // Identify all remaining major/college courses not yet completed or in progress
    const remainingCourses = DATA.courses
      .map((c) => getEffectiveCourse(c.id, planId))
      .filter((c) => !satisfied.has(c.canonicalId));

    const scheduled = [];
    const scheduledIds = new Set();
    let currentCredits = 0; // credits within 165
    let remedialCredits = 0; // study load outside 165
    let hardCount = 0;
    let labCount = 0; // counts explicit labs + implicit 0-credit labs (Engineering Design & Simulation)
    const labCapThisSem = isSummer ? 1 : 2; // 1–2 labs max per regular semester
    let uniAdded = 0;
    let elecAdded = 0;
    let remCompAdded = 0;
    let remArAdded = 0;
    let remEnAdded = 0;

    // Respect manually kept items when "fill remaining automatically" is used
    for (const it of seedItems) {
      if (it.type === 'course') {
        const eff = getEffectiveCourse(it.id, planId);
        if (!eff || satisfied.has(eff.canonicalId) || scheduledIds.has(eff.canonicalId)) continue;
        scheduled.push({ type: 'course', id: eff.canonicalId, uid: it.uid || uid(), credits: eff.credits, difficulty: eff.difficulty, reason: it.reason || 'مضافة يدوياً.' });
        scheduledIds.add(eff.canonicalId);
        currentCredits += eff.credits;
        if (eff.difficulty >= hardThreshold) hardCount++;
        labCount += getLabCount(eff);
      } else {
        const sm = getSupportMeta(it.type);
        if (!sm) continue;
        if (it.type === 'uni') { if (uniAdded >= uniAvailCount) continue; uniAdded++; currentCredits += 3; }
        else if (it.type === 'elec') { if (elecAdded >= elecAvailCount) continue; elecAdded++; currentCredits += 3; }
        else if (it.type === 'rem_comp') { if (remCompAdded >= compAvailCount) continue; remCompAdded++; remedialCredits += 3; }
        else if (it.type === 'rem_ar') { if (remArAdded >= arAvailCount) continue; remArAdded++; remedialCredits += 3; }
        else if (it.type === 'rem_en') { if (remEnAdded >= engAvailCount) continue; remEnAdded++; remedialCredits += 3; }
        scheduled.push({ type: it.type, uid: it.uid || uid(), credits: sm.credits, difficulty: sm.difficulty, reason: it.reason || 'مضافة يدوياً.' });
      }
    }

    const totalSupportAdded = () => uniAdded + elecAdded + remCompAdded + remArAdded + remEnAdded;
    const langAdded = () => remArAdded + remEnAdded;
    const totalLoadCredits = () => currentCredits + remedialCredits;

    function canEnterWithCoreqs(eff) {
      const elig = checkCourseEligibility(eff.canonicalId, {
        planId,
        completedSet,
        inProgressSet,
        projectedCredits,
        computerCleared: pStatus.computerCleared,
        termType,
        scheduledSet: scheduledIds,
        allowCoreqWithEligible: true
      });
      if (elig.status !== 'available') return { ok: false };
      const neededCoreqs = (eff.coreqsOrPrereqs || [])
        .map(canonicalizeId)
        .filter((pid) => !satisfied.has(pid) && !scheduledIds.has(pid));
      if (neededCoreqs.length === 0) return { ok: true, bundle: [eff] };
      const bundle = [];
      for (const pid of neededCoreqs) {
        const peff = getEffectiveCourse(pid, planId);
        if (!peff) return { ok: false };
        const pel = checkCourseEligibility(pid, {
          planId,
          completedSet,
          inProgressSet,
          projectedCredits,
          computerCleared: pStatus.computerCleared,
          termType,
          scheduledSet: scheduledIds
        });
        if (pel.status !== 'available') return { ok: false };
        bundle.push(peff);
      }
      bundle.push(eff);
      return { ok: true, bundle };
    }

    function scoreCourse(eff) {
      if (eff.deferrable) {
        return -1000 + getRemainingDownstreamCount(eff.canonicalId, satisfied) * 2 - getTermRank(eff.suggested);
      }
      const remDown = getRemainingDownstreamCount(eff.canonicalId, satisfied);
      const depth = CRITICAL_DEPTH.get(eff.canonicalId) || 0;
      const rank = getTermRank(eff.suggested);
      let score = 0;
      // Emphasize long dependency chains so bottleneck courses (e.g. 0916555 -> 0936553) are not pushed to lone trailing terms
      score += remDown * (transferMode ? 24 : 16);
      score += depth * (transferMode ? 14 : 12);
      if (depth >= 2) score += 22;
      if (remDown >= 1 && eff.difficulty >= hardThreshold) score += 16;
      score += Math.max(0, 14 - rank) * 3.5;

      if (eff.canonicalId === PROJ1_ID || eff.canonicalId === PROJ2_ID) score += 85;
      if (eff.canonicalId === '0907101' && pStatus.computerCleared) score += 30;
      if (eff.canonicalId === '0936302') score += 28;
      if (eff.canonicalId === '0916555') score += 32; // unlocks 0936553 simulation
      if (isEngineeringDesignCourse(eff)) score += 65; // pinned to Year 3 Semester 1 priority
      else if (hasImplicitLab(eff)) score += 48; // place Simulation earlier instead of piling up at the end

      // Lab distribution priority rules: pull available labs into earlier semesters
      if (isExplicitLabCourse(eff)) {
        const coreqs = (eff.coreqsOrPrereqs || []).map(canonicalizeId);
        const prereqs = (eff.prereqs || []).map(canonicalizeId);
        if (coreqs.length > 0 && coreqs.some((p) => !satisfied.has(p))) {
          // Prefer deferring a coreq lab until the semester AFTER taking its theory course
          score -= 40;
        } else if (prereqs.length > 0 && prereqs.every((p) => satisfied.has(p))) {
          // Higher priority to take a prereq lab right in the next semester before forgetting the theory
          score += 36;
        } else {
          score += 24;
        }
      }
      return score;
    }

    function buildReason(eff, isBundledCoreq = false) {
      if (eff.deferrable) return 'مادة قابلة للتأجيل — أُدرجت كأولوية أخيرة لملء الجدول.';
      if (eff.canonicalId === PROJ1_ID || eff.canonicalId === PROJ2_ID) return 'مشروع تخرج (يُطرح في الفصول العادية فقط).';
      if (eff.canonicalId === TRAINING_ID) return `معزول حسب القاعدة (${eff.minCredits} ساعة للتدريب). ${TRAINING_TIMING_NOTE}`;
      const remDown = getRemainingDownstreamCount(eff.canonicalId, satisfied);
      if (remDown >= 5) return `عنق زجاجة — يفتح ${remDown} مادة لاحقة متبقية.`;
      if (remDown >= 2) return `أولوية مسار — ${formatCoursesWord(remDown)}.`;
      if (isBundledCoreq) return 'مُقترحة مع متطلبها المتزامن.';
      if (hasImplicitLab(eff)) return 'تتضمن لاب ضمني (0 ساعة) بنفس الفصل — تُحتسب كلاب واحد ضمن حد المختبرات.';
      if (eff.difficulty >= hardThreshold) return 'مادة عالية الصعوبة — تم حصر الجدول بها وحدها.';
      return `متاحة حسب خطة ${TERM_LABELS[eff.suggested] || ''}.`;
    }

    // ---- Field Training (0956500) strict isolation & near-graduation timing ----
    const trainingEff = getEffectiveCourse(TRAINING_ID, planId);
    const trainingInSeed = scheduledIds.has(TRAINING_ID);
    const trainingRemaining = Boolean(trainingEff && !satisfied.has(TRAINING_ID));
    const trainingEligible = trainingRemaining && checkCourseEligibility(TRAINING_ID, {
      planId,
      completedSet,
      inProgressSet,
      projectedCredits,
      computerCleared: pStatus.computerCleared,
      termType,
      scheduledSet: scheduledIds,
      allowCoreqWithEligible: true
    }).status === 'available';

    const nonTrainingCoursesLeft = remainingCourses.filter((c) => c.canonicalId !== TRAINING_ID);
    const nonTrainingCourseCredits = nonTrainingCoursesLeft.reduce((s, c) => s + c.credits, 0);
    const otherSupportCredits = (uniAvailCount + elecAvailCount + arAvailCount + engAvailCount + compAvailCount) * 3;
    const otherRemainingCredits = nonTrainingCourseCredits + otherSupportCredits;
    const regCapMax = summerIntent
      ? DATA.recommendationRules.regularCreditsWithSummer.max
      : DATA.recommendationRules.regularCreditsWithoutSummer.max;
    const onlyProj2AndTrainingLeft = (
      trainingEligible &&
      nonTrainingCoursesLeft.length === 1 &&
      nonTrainingCoursesLeft[0].canonicalId === PROJ2_ID &&
      uniAvailCount === 0 &&
      elecAvailCount === 0 &&
      arAvailCount === 0 &&
      engAvailCount === 0 &&
      compAvailCount === 0
    );

    // If user manually seeded 0956500, keep it isolated (no extra auto courses merged with it)
    if (trainingInSeed) {
      return {
        items: scheduled.map(({ type, id, uid: u, reason }) => (type === 'course' ? { type, id, uid: u, reason } : { type, uid: u, reason })),
        baselineIds: scheduled.filter((x) => x.type === 'course').map((x) => x.id),
        credits: currentCredits,
        remedialCredits,
        totalLoad: totalLoadCredits(),
        hardCount,
        target,
        projectedCredits
      };
    }

    // When auto-generating from empty (no manual seed items), apply exact training timing rules
    if (seedItems.length === 0 && trainingEligible) {
      // Rule 1: Only Training + Project 2 left -> pair them in Regular Sem (NOT summer)
      if (!isSummer && onlyProj2AndTrainingLeft) {
        const proj2Eff = getEffectiveCourse(PROJ2_ID, planId);
        const proj2Elig = checkCourseEligibility(PROJ2_ID, {
          planId,
          completedSet,
          inProgressSet,
          projectedCredits,
          computerCleared: pStatus.computerCleared,
          termType,
          scheduledSet: new Set([TRAINING_ID, PROJ2_ID]),
          allowCoreqWithEligible: true
        });
        if (proj2Eff && proj2Elig.status === 'available') {
          const items = [
            { type: 'course', id: TRAINING_ID, uid: uid(), reason: `فصل التخرج مع مشروع تخرج 2 فقط. ${TRAINING_TIMING_NOTE}` },
            { type: 'course', id: PROJ2_ID, uid: uid(), reason: 'مشروع تخرج 2 (يُطرح في فصل عادي فقط) — مقترن بالتدريب في فصل التخرج.' }
          ];
          return {
            items,
            baselineIds: [TRAINING_ID, PROJ2_ID],
            credits: trainingEff.credits + proj2Eff.credits,
            remedialCredits: 0,
            totalLoad: trainingEff.credits + proj2Eff.credits,
            hardCount: proj2Eff.difficulty >= hardThreshold ? 1 : 0,
            target,
            projectedCredits
          };
        }
      }

      // Rule 2: Only Training remains -> schedule alone in any semester
      if (otherRemainingCredits === 0) {
        const items = [
          { type: 'course', id: TRAINING_ID, uid: uid(), reason: `المادة الأخيرة المتبقية للتخرج. ${TRAINING_TIMING_NOTE}` }
        ];
        return {
          items,
          baselineIds: [TRAINING_ID],
          credits: trainingEff.credits,
          remedialCredits: 0,
          totalLoad: trainingEff.credits,
          hardCount: 0,
          target,
          projectedCredits
        };
      }

      // Rule 3: Summer semester -> take Training ALONE only if remaining courses fit comfortably in 2 regular semesters after it
      // Otherwise defer Training to Summer of Year 5 right before graduation
      const maxChainRemaining = nonTrainingCoursesLeft.reduce((m, c) => Math.max(m, CRITICAL_DEPTH.get(c.canonicalId) || 0), 0);
      if (isSummer && otherRemainingCredits <= regCapMax * 2 && maxChainRemaining <= 2) {
        const items = [
          { type: 'course', id: TRAINING_ID, uid: uid(), reason: `فصل صيفي مخصص للتدريب وحده (المواد المتبقية تتسع في فصلين عاديين بعده). ${TRAINING_TIMING_NOTE}` }
        ];
        return {
          items,
          baselineIds: [TRAINING_ID],
          credits: trainingEff.credits,
          remedialCredits: 0,
          totalLoad: trainingEff.credits,
          hardCount: 0,
          target,
          projectedCredits
        };
      }
    }

    // Never mix 0956500 with any other course in the normal auto-fill loops
    const sortedCandidates = [...remainingCourses]
      .filter((c) => c.canonicalId !== TRAINING_ID)
      .sort((a, b) => scoreCourse(b) - scoreCourse(a));
    const nonDeferrable = sortedCandidates.filter((c) => !c.deferrable);
    const deferrable = sortedCandidates.filter((c) => c.deferrable);

    const eligibleMajorPool = nonDeferrable.filter((c) => !scheduledIds.has(c.canonicalId) && canEnterWithCoreqs(c).ok);
    const isEarlyYears = projectedCredits < SUPPORT_BALANCE_RULES.earlyYearsMaxCredits;
    const mandatoryLeftOutside = remainingCourses.filter(
      (c) => !scheduledIds.has(c.canonicalId) && !c.deferrable && getSuggestedYear(c.suggested) <= 3
    ).length;
    const eligibleForElective = projectedCredits >= SUPPORT_BALANCE_RULES.electiveStartCredits || mandatoryLeftOutside <= 2;

    // Dynamic balance cap on support items (remedial + uni reqs + major electives)
    // Normal semester with plenty of major courses: max 1–2 support items so major stays central!
    const hasPlentyOfMajor = eligibleMajorPool.length >= SUPPORT_BALANCE_RULES.lateStageMandatoryThreshold;
    const maxSupportThisSem = hasPlentyOfMajor
      ? (isSummer ? SUPPORT_BALANCE_RULES.maxSupportSummer : SUPPORT_BALANCE_RULES.maxSupportRegular)
      : 4;

    // Step 1: High-priority Remedial Computer (1932099) — unlocks 0907101 bottleneck chain!
    if (remCompAdded < compAvailCount && totalSupportAdded() < maxSupportThisSem && totalLoadCredits() + 3 <= target.max) {
      scheduled.push({
        type: 'rem_comp',
        uid: uid(),
        credits: 3,
        difficulty: 1.5,
        reason: 'أولوية استدراكية مبكرة (خارج الـ 165) — إنهاؤها يفتح المهارات الحاسوبية 0907101 وسلسلة التخصص.'
      });
      remCompAdded++;
      remedialCredits += 3;
    }

    // Reserve gentle headroom for 1 support course when plenty of room exists (helps balance hard semesters)
    const reserveCreditsForSupport = (
      !isSummer &&
      hasPlentyOfMajor &&
      totalSupportAdded() === 0 &&
      (uniAvailCount > 0 || (eligibleForElective && elecAvailCount > 0) || (isEarlyYears && (arAvailCount + engAvailCount > 0)))
    ) ? 3 : 0;
    const majorCreditCeiling = Math.max(target.min - 3, target.max - reserveCreditsForSupport);

    // Step 2: Schedule highest-priority non-deferrable major/college courses
    let addedSomething = true;
    while (addedSomething) {
      addedSomething = false;
      for (const eff of nonDeferrable) {
        if (scheduledIds.has(eff.canonicalId)) continue;
        if (!isSummer && summerIntent && eff.canonicalId === '0956500' && nonDeferrable.filter((x) => !scheduledIds.has(x.canonicalId) && x.canonicalId !== '0956500').length >= 4) {
          continue;
        }
        const check = canEnterWithCoreqs(eff);
        if (!check.ok) continue;

        const bundleNew = check.bundle.filter((b) => !scheduledIds.has(b.canonicalId));
        const bundleCredits = bundleNew.reduce((s, b) => s + b.credits, 0);
        const bundleHard = bundleNew.filter((b) => b.difficulty >= hardThreshold).length;
        const bundleLabs = bundleNew.reduce((s, b) => s + getLabCount(b), 0);

        if (totalLoadCredits() + bundleCredits > majorCreditCeiling) continue;
        if (hardCount + bundleHard > target.maxHard) continue;
        if (bundleLabs > 0 && labCount + bundleLabs > labCapThisSem) continue;

        for (let i = 0; i < bundleNew.length; i++) {
          const b = bundleNew[i];
          scheduled.push({
            type: 'course',
            id: b.canonicalId,
            uid: uid(),
            credits: b.credits,
            difficulty: b.difficulty,
            reason: buildReason(b, bundleNew.length > 1 && i === 0)
          });
          scheduledIds.add(b.canonicalId);
          currentCredits += b.credits;
          if (b.difficulty >= hardThreshold) hardCount++;
          labCount += getLabCount(b);
        }
        addedSomething = true;
        break;
      }
    }

    // Step 3: Smart balanced mix of support items (remedial languages, university reqs, major electives)
    // 3a. Early-years Arabic / English remedial (max 1 auto-suggested per semester to avoid crowding major)
    if (isEarlyYears && langAdded() < SUPPORT_BALANCE_RULES.maxLangAutoPerSem && totalSupportAdded() < maxSupportThisSem && totalLoadCredits() + 3 <= target.max) {
      // Pick whichever language still has more remaining courses (Arabic first on tie)
      if (remArAdded < arAvailCount && (arAvailCount - remArAdded >= engAvailCount - remEnAdded)) {
        scheduled.push({
          type: 'rem_ar',
          uid: uid(),
          credits: 3,
          difficulty: 1.5,
          reason: 'مسار لغة عربية استدراكي (خارج الـ 165 ساعة) — يُقترح في أول سنتين دون ضغط على مواد التخصص.'
        });
        remArAdded++;
        remedialCredits += 3;
      } else if (remEnAdded < engAvailCount) {
        scheduled.push({
          type: 'rem_en',
          uid: uid(),
          credits: 3,
          difficulty: 1.5,
          reason: 'مسار لغة إنجليزية استدراكي (خارج الـ 165 ساعة) — يُقترح في أول سنتين دون ضغط على مواد التخصص.'
        });
        remEnAdded++;
        remedialCredits += 3;
      }
    }

    // 3b. University requirement (mandatory/elective) — balances hard course or fills up to 2 support max
    if (uniAdded < uniAvailCount && totalSupportAdded() < maxSupportThisSem && totalLoadCredits() + 3 <= target.max) {
      if (hardCount >= 1 || currentCredits < target.min || totalSupportAdded() === 0) {
        scheduled.push({
          type: 'uni',
          uid: uid(),
          credits: 3,
          difficulty: DATA.genericSlots.universityRequirement.difficulty,
          reason: 'متطلب جامعة (إجباري أو اختياري · 3 ساعات) لتخفيف صعوبة الفصل وموازنة العبء.'
        });
        uniAdded++;
        currentCredits += 3;
      }
    }

    // 3c. Major elective — auto-suggested starting around Year 4 (or when mandatory courses are nearly done)
    if (eligibleForElective && elecAdded < elecAvailCount && totalSupportAdded() < maxSupportThisSem && totalLoadCredits() + 3 <= target.max) {
      if (currentCredits < target.min || isSummer || !hasPlentyOfMajor) {
        scheduled.push({
          type: 'elec',
          uid: uid(),
          credits: 3,
          difficulty: DATA.genericSlots.majorElective.difficulty,
          reason: 'اختياري تخصص (3 ساعات) — خانة عامة تُقترح غالباً بدءاً من السنة الرابعة.'
        });
        elecAdded++;
        currentCredits += 3;
      }
    }

    // Step 4: Fill any remaining room up to target.max with eligible non-deferrable major courses (respecting hard cap)
    addedSomething = true;
    while (addedSomething) {
      addedSomething = false;
      for (const eff of nonDeferrable) {
        if (scheduledIds.has(eff.canonicalId)) continue;
        if (!isSummer && summerIntent && eff.canonicalId === '0956500' && nonDeferrable.filter((x) => !scheduledIds.has(x.canonicalId) && x.canonicalId !== '0956500').length >= 4) {
          continue;
        }
        const check = canEnterWithCoreqs(eff);
        if (!check.ok) continue;
        const bundleNew = check.bundle.filter((b) => !scheduledIds.has(b.canonicalId));
        const bundleCredits = bundleNew.reduce((s, b) => s + b.credits, 0);
        const bundleHard = bundleNew.filter((b) => b.difficulty >= hardThreshold).length;
        const bundleLabs = bundleNew.reduce((s, b) => s + getLabCount(b), 0);
        if (bundleLabs > 0 && labCount + bundleLabs > labCapThisSem) continue;
        if (totalLoadCredits() + bundleCredits <= target.max && hardCount + bundleHard <= target.maxHard) {
          for (const b of bundleNew) {
            scheduled.push({
              type: 'course',
              id: b.canonicalId,
              uid: uid(),
              credits: b.credits,
              difficulty: b.difficulty,
              reason: buildReason(b)
            });
            scheduledIds.add(b.canonicalId);
            currentCredits += b.credits;
            if (b.difficulty >= hardThreshold) hardCount++;
            labCount += getLabCount(b);
          }
          addedSomething = true;
          break;
        }
      }
    }

    // Step 5: Only consider deferrable courses LAST if still below target.min
    if (totalLoadCredits() < target.min) {
      for (const eff of deferrable) {
        if (scheduledIds.has(eff.canonicalId)) continue;
        const check = canEnterWithCoreqs(eff);
        if (!check.ok) continue;
        const bundleNew = check.bundle.filter((b) => !scheduledIds.has(b.canonicalId));
        const bundleCredits = bundleNew.reduce((s, b) => s + b.credits, 0);
        const bundleHard = bundleNew.filter((b) => b.difficulty >= hardThreshold).length;
        const bundleLabs = bundleNew.reduce((s, b) => s + getLabCount(b), 0);
        if (totalLoadCredits() + bundleCredits > target.max) continue;
        if (hardCount + bundleHard > target.maxHard) continue;
        if (bundleLabs > 0 && labCount + bundleLabs > labCapThisSem) continue;
        for (const b of bundleNew) {
          scheduled.push({
            type: 'course',
            id: b.canonicalId,
            uid: uid(),
            credits: b.credits,
            difficulty: b.difficulty,
            reason: buildReason(b)
          });
          scheduledIds.add(b.canonicalId);
          currentCredits += b.credits;
          if (b.difficulty >= hardThreshold) hardCount++;
          labCount += getLabCount(b);
        }
        if (totalLoadCredits() >= target.min) break;
      }
    }

    // Step 6: If still under target.min (e.g. late stage or locked chains), fill with remaining elec/uni/remedial
    while (totalLoadCredits() < target.min && elecAdded < elecAvailCount && eligibleForElective && totalLoadCredits() + 3 <= target.max && (!hasPlentyOfMajor || totalSupportAdded() < maxSupportThisSem)) {
      scheduled.push({ type: 'elec', uid: uid(), credits: 3, difficulty: DATA.genericSlots.majorElective.difficulty, reason: 'اختياري تخصص (3 ساعات) لإكمال الحد المستهدف من الساعات.' });
      elecAdded++;
      currentCredits += 3;
    }
    while (totalLoadCredits() < target.min && uniAdded < uniAvailCount && totalLoadCredits() + 3 <= target.max && (!hasPlentyOfMajor || totalSupportAdded() < maxSupportThisSem)) {
      scheduled.push({ type: 'uni', uid: uid(), credits: 3, difficulty: DATA.genericSlots.universityRequirement.difficulty, reason: 'متطلب جامعة (3 ساعات) لإكمال الحد المستهدف من الساعات.' });
      uniAdded++;
      currentCredits += 3;
    }
    while (totalLoadCredits() < target.min && totalLoadCredits() + 3 <= target.max && (!hasPlentyOfMajor || totalSupportAdded() < maxSupportThisSem)) {
      if (remArAdded < arAvailCount) {
        scheduled.push({ type: 'rem_ar', uid: uid(), credits: 3, difficulty: 1.5, reason: 'لغة عربية استدراكية (خارج الـ 165) لإكمال حمل الفصل.' });
        remArAdded++;
        remedialCredits += 3;
      } else if (remEnAdded < engAvailCount) {
        scheduled.push({ type: 'rem_en', uid: uid(), credits: 3, difficulty: 1.5, reason: 'لغة إنجليزية استدراكية (خارج الـ 165) لإكمال حمل الفصل.' });
        remEnAdded++;
        remedialCredits += 3;
      } else {
        break;
      }
    }

    // Safety deadlock guard: if nothing was scheduled at all and remaining eligible courses exist (e.g., only labs left)
    if (scheduled.length === 0 && nonDeferrable.length > 0) {
      for (const eff of nonDeferrable) {
        if (scheduledIds.has(eff.canonicalId)) continue;
        const check = canEnterWithCoreqs(eff);
        if (!check.ok) continue;
        const bundleNew = check.bundle.filter((b) => !scheduledIds.has(b.canonicalId));
        const bundleCredits = bundleNew.reduce((s, b) => s + b.credits, 0);
        if (totalLoadCredits() + bundleCredits > target.max) continue;
        for (const b of bundleNew) {
          scheduled.push({ type: 'course', id: b.canonicalId, uid: uid(), credits: b.credits, difficulty: b.difficulty, reason: buildReason(b) });
          scheduledIds.add(b.canonicalId);
          currentCredits += b.credits;
          if (b.difficulty >= hardThreshold) hardCount++;
          labCount += getLabCount(b);
        }
        if (labCount >= labCapThisSem || totalLoadCredits() >= target.min) break;
      }
    }

    const baselineIds = scheduled.filter((x) => x.type === 'course').map((x) => x.id);
    return {
      items: scheduled.map(({ type, id, uid: u, reason }) => (type === 'course' ? { type, id, uid: u, reason } : { type, uid: u, reason })),
      baselineIds,
      credits: currentCredits,
      remedialCredits,
      totalLoad: totalLoadCredits(),
      hardCount,
      labCount,
      target,
      projectedCredits
    };
  }

  function applyAutoRecommendation(silent = false) {
    const rec = generateRecommendation();
    STATE.plannedItems = rec.items;
    STATE.recommendedBaselineIds = rec.baselineIds;
    STATE.hasCustomizedSchedule = false;
    saveState();
    if (!silent) {
      const remNote = rec.remedialCredits > 0 ? ` + ${rec.remedialCredits} استدراكي` : '';
      showToast(`تم اقتراح جدول متوازن (${rec.credits} ساعة${remNote} · ${rec.items.length} مواد/خانات).`, 'success');
    }
  }

  function fillRemainingAutomatically() {
    const rec = generateRecommendation({ existingItems: STATE.plannedItems });
    const addedCount = rec.items.length - STATE.plannedItems.length;
    STATE.plannedItems = rec.items;
    // Merge new auto-recommended major course IDs into baseline
    STATE.recommendedBaselineIds = [...new Set([...STATE.recommendedBaselineIds, ...rec.baselineIds])];
    STATE.hasCustomizedSchedule = true;
    saveState();
    renderPlannerTab();
    if (addedCount > 0) {
      showToast(`تمت إضافة ${addedCount} مواد/خانات مكملة تلقائياً مع الحفاظ على اختياراتك اليدوية.`, 'success');
    } else {
      showToast('الجدول مكتمل ضمن الحدود المتوازنة حالياً.', 'info');
    }
  }

  // ---- Multi-Semester Roadmap Simulator ----
  function simulateRoadmap() {
    const simCompleted = new Set([...STATE.completedIds, ...STATE.inProgressIds]);
    let simUniUsed = STATE.uniCompleted + STATE.uniInProgress;
    let simElecUsed = STATE.elecCompleted + STATE.elecInProgress;
    const planId = STATE.planId;
    const summerIntent = STATE.summerIntent;
    const transferMode = STATE.transferMode;
    const simRemedial = { ...STATE.remedialDone };
    const hardThreshold = DATA.recommendationRules.hardThreshold;
    const regCapMax = summerIntent
      ? DATA.recommendationRules.regularCreditsWithSummer.max
      : DATA.recommendationRules.regularCreditsWithoutSummer.max;

    const terms = [];
    const termCycle = summerIntent ? ['regular_1', 'regular_2', 'summer'] : ['regular_1', 'regular_2'];
    let startIdx = termCycle.indexOf(STATE.targetTerm);
    if (startIdx < 0) startIdx = 0;

    // Safety cap of 16 semesters; calls the exact same generateRecommendation() engine on simCompleted
    for (let step = 0; step < 16; step++) {
      const remCourses = DATA.courses.filter((c) => !simCompleted.has(c.id));
      const remUni = DATA.genericSlots.universityRequirement.count - simUniUsed;
      const remElec = DATA.genericSlots.majorElective.count - simElecUsed;
      const remAr = Math.max(0, getPlacementStatus(planId, STATE.placement, simRemedial).arRemaining);
      const remEn = Math.max(0, getPlacementStatus(planId, STATE.placement, simRemedial).engRemaining);
      const remComp = getPlacementStatus(planId, STATE.placement, simRemedial).computerNeedsSchedule ? 1 : 0;
      if (remCourses.length === 0 && remUni <= 0 && remElec <= 0 && remAr <= 0 && remEn <= 0 && remComp <= 0) break;

      const tType = termCycle[(startIdx + step) % termCycle.length];
      let items;
      if (step === 0 && STATE.plannedItems.length > 0) {
        items = STATE.plannedItems;
      } else {
        const rec = generateRecommendation({
          planId,
          termType: tType,
          summerIntent,
          transferMode,
          completedIds: [...simCompleted],
          inProgressIds: [],
          uniUsed: simUniUsed,
          elecUsed: simElecUsed,
          placement: STATE.placement,
          remedialDone: simRemedial
        });
        items = rec.items;
      }

      if (items.length === 0) {
        // In summer, graduation projects are blocked so safely advance to the next regular semester
        if (tType === 'summer') continue;
        break;
      }

      let semCredits = 0;
      const rendered = [];
      for (const it of items) {
        if (it.type === 'course') {
          const eff = getEffectiveCourse(it.id, planId);
          if (!eff) continue;
          semCredits += eff.credits;
          simCompleted.add(eff.canonicalId);
          rendered.push({
            type: 'course',
            id: eff.canonicalId,
            label: eff.name,
            code: eff.displayId,
            credits: eff.credits,
            difficulty: eff.difficulty,
            category: eff.category || '',
            deferrable: Boolean(eff.deferrable),
            minCredits: Number(eff.minCredits) || 0,
            regularSemOnly: Boolean(eff.regularSemOnly),
            labCount: getLabCount(eff),
            hasImplicitLab: hasImplicitLab(eff),
            prereqs: (eff.prereqs || []).map(canonicalizeId),
            coreqs: (eff.coreqsOrPrereqs || []).map(canonicalizeId)
          });
        } else if (it.type === 'uni') {
          semCredits += 3;
          simUniUsed++;
          rendered.push({ type: 'uni', label: 'متطلب جامعة', code: 'UNI', credits: 3, difficulty: 1.5 });
        } else if (it.type === 'elec') {
          semCredits += 3;
          simElecUsed++;
          rendered.push({ type: 'elec', label: 'اختياري تخصص', code: 'ELEC', credits: 3, difficulty: 2.5 });
        } else if (it.type === 'rem_comp') {
          semCredits += 3;
          simRemedial.computer = 'completed';
          rendered.push({ type: 'rem_comp', label: 'أساسيات الحاسوب (استدراكي)', code: '1932099', credits: 3, difficulty: 1.5 });
        } else if (it.type === 'rem_ar') {
          semCredits += 3;
          simRemedial.arabicDone = (simRemedial.arabicDone || 0) + 1;
          rendered.push({ type: 'rem_ar', label: 'لغة عربية استدراكية', code: 'AR-REM', credits: 3, difficulty: 1.5 });
        } else if (it.type === 'rem_en') {
          semCredits += 3;
          simRemedial.englishDone = (simRemedial.englishDone || 0) + 1;
          rendered.push({ type: 'rem_en', label: 'لغة إنجليزية استدراكية', code: 'EN-REM', credits: 3, difficulty: 1.5 });
        }
      }

      terms.push({
        termType: tType,
        credits: semCredits,
        items: rendered,
        hasTraining: rendered.some((x) => x.id === TRAINING_ID),
        hasProject: rendered.some((x) => x.id === PROJ1_ID || x.id === PROJ2_ID)
      });
    }

    // ---- Unified Distribution & No-Tail Rebalancing Pass ----
    const REG_TARGET_MIN = 16;
    const REG_MAX = 18;
    const SUMMER_MAX = 9;
    const MAX_LABS = 2;
    const SHORT_TAIL_CREDITS = 6;

    const baseDoneIds = new Set([...STATE.completedIds, ...STATE.inProgressIds]);
    let baseCompletedCredits = (STATE.uniCompleted + STATE.uniInProgress) * 3 + (STATE.elecCompleted + STATE.elecInProgress) * 3;
    for (const id of baseDoneIds) {
      const eff = getEffectiveCourse(id, planId);
      if (eff) baseCompletedCredits += eff.credits;
    }

    function termMaxCredits(term) {
      return term.termType === 'summer' ? SUMMER_MAX : REG_MAX;
    }

    function termLabsCount(term) {
      return term.items.reduce((s, x) => s + (x.labCount || 0), 0);
    }

    function recalcTermMeta(term) {
      term.credits = term.items.reduce((s, x) => s + (x.credits || 0), 0);
      term.hasTraining = term.items.some((x) => x.id === TRAINING_ID);
      term.hasProject = term.items.some((x) => x.id === PROJ1_ID || x.id === PROJ2_ID);
    }

    function removeEmptyTerms() {
      for (let i = terms.length - 1; i >= 0; i--) {
        if (terms[i].items.length === 0) terms.splice(i, 1);
      }
    }

    function getLastNonTrainingIdx() {
      for (let i = terms.length - 1; i >= 0; i--) {
        if (!terms[i].hasTraining && terms[i].items.length > 0) return i;
      }
      return -1;
    }

    function isShortTailTerm(term) {
      if (!term || term.hasTraining || term.items.length === 0) return false;
      const labsOnly = term.items.length <= 2 && term.items.every((x) => (x.labCount || 0) > 0);
      return term.credits < SHORT_TAIL_CREDITS || labsOnly;
    }

    function findTermIdxOfCourse(courseId) {
      return terms.findIndex((t) => t.items.some((x) => x.type === 'course' && x.id === courseId));
    }

    function creditsCompletedBefore(destIdx) {
      let total = baseCompletedCredits;
      for (let k = 0; k < destIdx; k++) {
        for (const x of terms[k].items) {
          if (x.type === 'course' || x.type === 'uni' || x.type === 'elec') {
            total += x.credits || 0;
          }
        }
      }
      return total;
    }

    function prereqsSatisfiedBefore(item, destIdx) {
      if (item.type !== 'course') return true;
      const doneBefore = new Set(baseDoneIds);
      for (let k = 0; k < destIdx; k++) {
        for (const x of terms[k].items) {
          if (x.type === 'course') doneBefore.add(x.id);
        }
      }
      const inDest = new Set(terms[destIdx].items.filter((x) => x.type === 'course').map((x) => x.id));
      for (const p of item.prereqs || []) {
        if (!doneBefore.has(p)) return false;
      }
      for (const p of item.coreqs || []) {
        if (!doneBefore.has(p) && !inDest.has(p)) return false;
      }
      if ((item.minCredits || 0) > 0 && creditsCompletedBefore(destIdx) < item.minCredits) {
        return false;
      }
      return true;
    }

    function hasDownstreamInRange(item, fromExclusive, toInclusive) {
      if (item.type !== 'course') return false;
      for (let k = fromExclusive + 1; k <= toInclusive; k++) {
        if (!terms[k]) continue;
        if (terms[k].items.some((x) => x.type === 'course' && ((x.prereqs || []).includes(item.id) || (x.coreqs || []).includes(item.id)))) {
          return true;
        }
      }
      return false;
    }

    function isFlexibleItem(item, termIdx) {
      if (!item) return false;
      if (item.id === PROJ1_ID || item.id === PROJ2_ID || item.id === TRAINING_ID) return false;
      if (item.type === 'uni' || item.type === 'elec' || item.type === 'rem_ar' || item.type === 'rem_en' || item.type === 'rem_comp') return true;
      if (item.type !== 'course') return false;
      return !hasDownstreamInRange(item, termIdx, terms.length - 1);
    }

    // Priority: pull explicit labs and college support courses early before other items
    function getPullPriority(item) {
      if (item.id === PROJ1_ID || item.id === PROJ2_ID || item.id === TRAINING_ID) return 7;
      if ((item.labCount || 0) > 0 && !item.hasImplicitLab) return 0;
      if (item.type === 'course' && item.category === 'college') return 1;
      if (item.hasImplicitLab) return 2;
      if (item.type === 'rem_comp' || item.type === 'rem_ar' || item.type === 'rem_en') return 3;
      if (item.type === 'uni') return 4;
      if (item.type === 'elec') return 5;
      return 6;
    }

    function checkMoveBlockers(item, destIdx, srcIdx, opts = {}) {
      const reasons = [];
      const dest = terms[destIdx];
      if (!dest || destIdx === srcIdx) return ['invalid'];

      const maxCredits = opts.maxCredits ?? termMaxCredits(dest);
      const maxLabs = opts.maxLabs ?? MAX_LABS;
      const removedCredits = opts.removedCredits ?? 0;
      const removedLabs = opts.removedLabs ?? 0;

      // Field training isolation
      if (dest.hasTraining) {
        const allowProj2Pair = item.id === PROJ2_ID && dest.termType !== 'summer' && dest.items.length === 1 && dest.items[0].id === TRAINING_ID;
        if (!allowProj2Pair) reasons.push('training');
      }
      if (item.id === TRAINING_ID) {
        const allowProj2Pair = dest.termType !== 'summer' && dest.items.length === 1 && dest.items[0].id === PROJ2_ID;
        if (dest.items.length > 0 && !allowProj2Pair) reasons.push('training');
      }

      // Summer rules
      if (dest.termType === 'summer') {
        if (item.regularSemOnly || item.id === TRAINING_ID || (item.difficulty || 0) >= hardThreshold) {
          reasons.push('summer');
        }
      }

      // Graduation projects sequence (Project 1 -> Project 2 in following regular term)
      if (item.id === PROJ1_ID) {
        const p2Idx = findTermIdxOfCourse(PROJ2_ID);
        if (dest.termType === 'summer' || (p2Idx !== -1 && destIdx >= p2Idx)) {
          reasons.push('project_seq');
        }
      }
      if (item.id === PROJ2_ID) {
        const p1Idx = findTermIdxOfCourse(PROJ1_ID);
        if (dest.termType === 'summer' || (p1Idx !== -1 && destIdx <= p1Idx)) {
          reasons.push('project_seq');
        }
      }

      // Prerequisites / corequisites / minCredits when pulling earlier; downstream when pushing later
      if (destIdx < srcIdx && !prereqsSatisfiedBefore(item, destIdx)) {
        reasons.push('prereq');
      }
      if (destIdx > srcIdx && hasDownstreamInRange(item, srcIdx, destIdx)) {
        reasons.push('prereq');
      }

      // Credit cap (18 regular, 9 summer)
      if (!opts.ignoreCredits && dest.credits - removedCredits + (item.credits || 0) > maxCredits) {
        reasons.push('credits');
      }

      // Lab cap (max 2 labs including implicit lab)
      if ((item.labCount || 0) > 0 && termLabsCount(dest) - removedLabs + item.labCount > maxLabs) {
        reasons.push('labs');
      }

      return reasons;
    }

    function canPlaceItem(item, destIdx, srcIdx, opts = {}) {
      return checkMoveBlockers(item, destIdx, srcIdx, opts).length === 0;
    }

    function moveItem(srcIdx, itemIdx, destIdx) {
      const [item] = terms[srcIdx].items.splice(itemIdx, 1);
      terms[destIdx].items.push(item);
      recalcTermMeta(terms[srcIdx]);
      recalcTermMeta(terms[destIdx]);
      removeEmptyTerms();
    }

    // Single unified loop:
    // 1) Fill underfilled earlier regular terms (< 16 cr) & early-pull labs/college courses
    // 2) Rescue any remaining short trailing term (regular or summer) into eligible earlier terms
    // 3) Fallback swap when credit caps block direct rescue of a short trailing term
    for (let iter = 0; iter < 60; iter++) {
      removeEmptyTerms();
      let changed = false;
      const lastIdx = getLastNonTrainingIdx();
      const hasShortTail = lastIdx > 0 && isShortTailTerm(terms[lastIdx]);

      // Pass A: Direct fill of underfilled earlier regular terms (< REG_TARGET_MIN)
      // Prioritize items from a short trailing term, then explicit labs, then college support courses.
      for (let destIdx = 0; destIdx < terms.length - 1 && !changed; destIdx++) {
        const dest = terms[destIdx];
        if (dest.hasTraining || dest.termType === 'summer') continue;
        if (dest.credits >= REG_TARGET_MIN) continue;

        const candidates = [];
        for (let srcIdx = destIdx + 1; srcIdx < terms.length; srcIdx++) {
          const src = terms[srcIdx];
          if (src.hasTraining) continue;
          const fromShortTail = hasShortTail && srcIdx === lastIdx;
          src.items.forEach((item, itemIdx) => {
            if (item.id === TRAINING_ID) return;
            candidates.push({
              srcIdx,
              itemIdx,
              item,
              fromShortTail: fromShortTail ? 0 : 1,
              prio: getPullPriority(item)
            });
          });
        }

        candidates.sort((a, b) => {
          if (a.fromShortTail !== b.fromShortTail) return a.fromShortTail - b.fromShortTail;
          if (a.prio !== b.prio) return a.prio - b.prio;
          return b.srcIdx - a.srcIdx;
        });

        for (const cand of candidates) {
          if (canPlaceItem(cand.item, destIdx, cand.srcIdx, { maxCredits: REG_MAX, maxLabs: MAX_LABS })) {
            moveItem(cand.srcIdx, cand.itemIdx, destIdx);
            changed = true;
            break;
          }
        }
      }
      if (changed) continue;

      // Pass B: Early-pull remaining labs & college courses from later terms into ANY eligible earlier term
      // (regular up to 18 cr, summer up to 9 cr) whenever the trailing term is short or contains labs/college items
      if (hasShortTail) {
        const src = terms[lastIdx];
        const order = src.items
          .map((item, itemIdx) => ({ item, itemIdx, prio: getPullPriority(item) }))
          .sort((a, b) => a.prio - b.prio);

        for (const { item, itemIdx } of order) {
          for (let destIdx = 0; destIdx < lastIdx; destIdx++) {
            const dest = terms[destIdx];
            if (dest.hasTraining) continue;
            if (canPlaceItem(item, destIdx, lastIdx, { maxCredits: termMaxCredits(dest), maxLabs: MAX_LABS })) {
              moveItem(lastIdx, itemIdx, destIdx);
              changed = true;
              break;
            }
          }
          if (changed) break;
        }
      }
      if (changed) continue;

      // Pass C: Swap fallback — free space in an earlier regular term by shifting a flexible item
      // (prefer non-lab/non-college) into an intermediate eligible term so the short tail disappears
      if (hasShortTail) {
        const src = terms[lastIdx];
        for (let m = src.items.length - 1; m >= 0 && !changed; m--) {
          const item = src.items[m];
          for (let destIdx = 0; destIdx < lastIdx && !changed; destIdx++) {
            const dest = terms[destIdx];
            if (dest.hasTraining || dest.termType === 'summer') continue;
            if (!canPlaceItem(item, destIdx, lastIdx, { ignoreCredits: true, maxLabs: MAX_LABS })) continue;

            const flexList = dest.items
              .map((flex, fIdx) => ({ flex, fIdx, prio: getPullPriority(flex) }))
              .filter(({ flex }) => isFlexibleItem(flex, destIdx))
              .sort((a, b) => b.prio - a.prio);

            for (const { flex, fIdx } of flexList) {
              if (dest.credits - (flex.credits || 0) + (item.credits || 0) > REG_MAX) continue;
              if ((item.labCount || 0) > 0 && termLabsCount(dest) - (flex.labCount || 0) + item.labCount > MAX_LABS) continue;

              for (let midIdx = destIdx + 1; midIdx < terms.length; midIdx++) {
                if (midIdx === lastIdx) continue;
                const mid = terms[midIdx];
                if (mid.hasTraining) continue;
                if (canPlaceItem(flex, midIdx, destIdx, { maxCredits: termMaxCredits(mid), maxLabs: MAX_LABS })) {
                  mid.items.push(flex);
                  dest.items.splice(fIdx, 1);
                  dest.items.push(item);
                  src.items.splice(m, 1);
                  recalcTermMeta(mid);
                  recalcTermMeta(dest);
                  recalcTermMeta(src);
                  removeEmptyTerms();
                  changed = true;
                  break;
                }
              }
              if (changed) break;
            }
          }
        }
      }
      if (!changed) break;
    }

    removeEmptyTerms();

    // Evaluate whether an unavoidable short trailing term remains and build an explanatory warning
    let tailWarning = '';
    const finalLastIdx = getLastNonTrainingIdx();
    if (finalLastIdx > 0 && isShortTailTerm(terms[finalLastIdx])) {
      const tailTerm = terms[finalLastIdx];
      const reasonSet = new Set();
      for (const item of tailTerm.items) {
        let sawPrereq = false;
        let sawCredits = false;
        let sawLabs = false;
        let sawSummer = false;
        let sawProjSeq = false;
        let sawTraining = false;
        for (let d = 0; d < finalLastIdx; d++) {
          const blockers = checkMoveBlockers(item, d, finalLastIdx, {
            maxCredits: termMaxCredits(terms[d]),
            maxLabs: MAX_LABS
          });
          if (blockers.includes('prereq')) sawPrereq = true;
          if (blockers.includes('credits')) sawCredits = true;
          if (blockers.includes('labs')) sawLabs = true;
          if (blockers.includes('summer')) sawSummer = true;
          if (blockers.includes('project_seq')) sawProjSeq = true;
          if (blockers.includes('training')) sawTraining = true;
        }
        if (sawPrereq) reasonSet.add('متطلبات سابقة غير محققة في الفصول السابقة أو حد الساعات الأدنى');
        if (sawCredits) reasonSet.add(`الوصول للحد الأقصى للساعات (${REG_MAX} عادي / ${SUMMER_MAX} صيفي)`);
        if (sawLabs) reasonSet.add(`الوصول للحد الأقصى للمختبرات (${MAX_LABS} لاب شاملاً اللاب الضمني)`);
        if (sawProjSeq) reasonSet.add('تتابع مشروعي التخرج (1 ثم 2 في الفصل العادي التالي)');
        if (sawSummer) reasonSet.add('قيود الفصل الصيفي على بعض المواد');
        if (sawTraining) reasonSet.add('عزل التدريب الميداني');
      }
      const itemNames = tailTerm.items.map((x) => `${x.label} (${x.credits}س)`).join('، ');
      const reasonText = reasonSet.size > 0 ? [...reasonSet].join('، ') : 'قيود الجدول الزمني والمتطلبات';
      tailWarning = `بقي فصل أخير قصير (${tailTerm.credits} س: ${itemNames}) وتعذّر دمجه في الفصول السابقة بسبب: ${reasonText}.`;
    }

    // Re-number labels cleanly
    const result = terms.map((t, idx) => {
      const isGradPair = t.hasTraining && t.items.length === 2 && t.items.some((x) => x.id === PROJ2_ID);
      const isSoloTraining = t.hasTraining && t.items.length === 1;
      const suffix = isGradPair ? ' · فصل تخرج' : (isSoloTraining ? ' · تدريب ميداني' : '');
      return {
        ...t,
        index: idx + 1,
        label: `الفصل القادم #${idx + 1} · ${getTermDisplayLabel(t.termType)}${suffix}`
      };
    });
    result.tailWarning = tailWarning;

    // Render small explanatory warning below the roadmap note without touching other functions
    if (typeof document !== 'undefined' && typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        const oldEl = document.getElementById('roadmap-tail-warning');
        if (oldEl) oldEl.remove();
        if (!tailWarning) return;
        const section = document.querySelector('.roadmap-section');
        if (!section) return;
        const warnEl = document.createElement('p');
        warnEl.id = 'roadmap-tail-warning';
        warnEl.className = 'roadmap-note';
        warnEl.setAttribute('role', 'note');
        warnEl.style.marginTop = '8px';
        warnEl.style.padding = '8px 12px';
        warnEl.style.borderRadius = '8px';
        warnEl.style.border = '1px solid rgba(245, 158, 11, 0.35)';
        warnEl.style.background = 'rgba(245, 158, 11, 0.1)';
        warnEl.style.color = '#92400e';
        warnEl.style.fontSize = '0.84rem';
        warnEl.textContent = `⚠️ ${tailWarning}`;
        section.appendChild(warnEl);
      });
    }

    return result;
  }

  // ---- Smart Alerts Evaluator ----
  function evaluateScheduleAlerts() {
    const warnings = DATA.recommendationRules.warnings;
    const target = getCreditTargetRange(STATE.targetTerm, STATE.summerIntent);
    const hardThreshold = DATA.recommendationRules.hardThreshold;
    const isSummer = STATE.targetTerm === 'summer';

    const compSet = new Set(STATE.completedIds);
    const progSet = new Set(STATE.inProgressIds);
    const satisfied = new Set([...compSet, ...progSet]);
    const stats = computeCreditStats();
    const pStatus = getPlacementStatus();
    const scheduledCourseIds = new Set(STATE.plannedItems.filter((x) => x.type === 'course').map((x) => x.id));

    let totalCredits = 0; // credits counting toward 165
    let remedialCredits = 0; // remedial load outside 165
    let supportCount = 0;
    let diffWeighted = 0;
    const hardCourses = [];
    const deferrableCourses = [];
    const summerBlockedCourses = [];
    const prereqIssues = [];
    const plannedCounts = countPlannedByType(STATE.plannedItems);

    for (const it of STATE.plannedItems) {
      if (it.type === 'uni' || it.type === 'elec') {
        const sm = getSupportMeta(it.type);
        totalCredits += sm.credits;
        supportCount++;
        diffWeighted += sm.difficulty * sm.credits;
      } else if (it.type === 'rem_comp' || it.type === 'rem_ar' || it.type === 'rem_en') {
        const sm = getSupportMeta(it.type);
        remedialCredits += sm.credits;
        supportCount++;
        diffWeighted += sm.difficulty * sm.credits;
      } else if (it.type === 'course') {
        const eff = getEffectiveCourse(it.id);
        if (!eff) continue;
        totalCredits += eff.credits;
        diffWeighted += eff.difficulty * eff.credits;
        if (eff.difficulty >= hardThreshold) hardCourses.push(eff);
        if (eff.deferrable) deferrableCourses.push(eff);
        if (isSummer && eff.regularSemOnly) summerBlockedCourses.push(eff);

        const elig = checkCourseEligibility(eff.canonicalId, {
          planId: STATE.planId,
          completedSet: compSet,
          inProgressSet: progSet,
          projectedCredits: stats.totalProjected,
          computerCleared: pStatus.computerCleared,
          termType: STATE.targetTerm,
          scheduledSet: scheduledCourseIds
        });
        if (elig.status === 'locked' && !(isSummer && eff.regularSemOnly)) {
          prereqIssues.push({ eff, reasons: elig.reasons });
        }
      }
    }

    const totalLoad = totalCredits + remedialCredits;
    const avgDiff = totalLoad > 0 ? +(diffWeighted / totalLoad).toFixed(2) : 0;
    const alerts = [];

    // 1. Graduation projects in summer (hard rule)
    if (summerBlockedCourses.length > 0) {
      alerts.push({
        level: 'danger',
        icon: '⛔',
        title: 'حظر الفصل الصيفي',
        text: `${warnings.projectSummerBlock} (${summerBlockedCourses.map((c) => c.name).join('، ')})`
      });
    }

    // 1b. Field Training (0956500) isolation & near-graduation timing notice
    if (scheduledCourseIds.has(TRAINING_ID)) {
      const invalidWithTraining = STATE.plannedItems.filter(
        (it) => !(it.type === 'course' && (it.id === TRAINING_ID || it.id === PROJ2_ID))
      );
      if (invalidWithTraining.length > 0) {
        alerts.push({
          level: 'danger',
          icon: '🏭',
          title: 'تنبيه عزل التدريب الميداني (0956500)',
          text: 'يُمنع دمج الاستعداد الوظيفي والتدريب الميداني مع أي مادة أخرى غير مشروع تخرج 2 (0976599) في فصل عادي.'
        });
      }
      alerts.push({
        level: 'info',
        icon: '🎯',
        title: 'توقيت التدريب الميداني',
        text: TRAINING_TIMING_NOTE
      });
    }

    // 2. Hard courses limit
    if (isSummer && hardCourses.length >= 1) {
      alerts.push({
        level: 'danger',
        icon: '🔥',
        title: 'مادة صعبة في الفصل الصيفي',
        text: `الفصل الصيفي قصير ومكثف؛ لا يُنصح بأي مادة صعوبة 4–5 فيه (${hardCourses.map((c) => `${c.name} [${c.difficulty}]`).join('، ')}).`
      });
    } else if (!isSummer && hardCourses.length >= 2) {
      alerts.push({
        level: 'danger',
        icon: '⚠️',
        title: 'تحذير صعوبة عالية',
        text: `${warnings.twoHard} اخترت حالياً: ${hardCourses.map((c) => `${c.name} (${c.difficulty})`).join(' + ')}.`
      });
    }

    // 3. Extra load / Under load (based on total study load including remedial)
    if (totalLoad > target.max) {
      alerts.push({
        level: 'warn',
        icon: '📈',
        title: `عبء ساعات إضافي (${totalLoad} من ${target.max}${remedialCredits > 0 ? ` — يشمل ${remedialCredits} استدراكي` : ''})`,
        text: warnings.extraCourse
      });
    } else if (totalLoad > 0 && totalLoad < target.min) {
      alerts.push({
        level: 'info',
        icon: 'ℹ️',
        title: `أقل من النطاق المقترح (${totalLoad} / ${target.min}–${target.max})`,
        text: 'يمكنك الضغط على «إكمال المتبقي تلقائياً» أو إضافة مواد متاحة/متطلبات للوصول للعبء المتوازن.'
      });
    }

    // 3b. Support balance notice (prevent filling entire semester with non-major items)
    const maxSup = isSummer ? SUPPORT_BALANCE_RULES.maxSupportSummer : SUPPORT_BALANCE_RULES.maxSupportRegular;
    const majorLeftUnplanned = DATA.courses.filter((c) => !satisfied.has(c.id) && !scheduledCourseIds.has(c.id) && !c.deferrable).length;
    if (supportCount > maxSup && majorLeftUnplanned >= 3) {
      alerts.push({
        level: 'warn',
        icon: '⚖️',
        title: `تركّز مرتفع للمتطلبات/الاستدراكي (${supportCount} خانات)`,
        text: `يفضّل الاكتفاء بـ 1–2 مادة من (متطلبات الجامعة / اختياري التخصص / الاستدراكي) في الفصل الواحد حتى لا يتأخر مسار التخصص.`
      });
    }

    // 4. Dropped bottleneck alert
    const droppedBottlenecks = STATE.recommendedBaselineIds
      .filter((id) => !scheduledCourseIds.has(id) && !satisfied.has(id))
      .map((id) => {
        const eff = getEffectiveCourse(id);
        const remDown = getRemainingDownstreamCount(id, satisfied);
        return eff && remDown >= 3 ? { eff, remDown } : null;
      })
      .filter(Boolean);

    if (droppedBottlenecks.length > 0) {
      const list = droppedBottlenecks.map((d) => `${d.eff.name} (تفتح ${d.remDown} مواد)`).join('، ');
      alerts.push({
        level: 'warn',
        icon: '⛓️',
        title: 'تنبيه حذف مادة حرجة',
        text: `${warnings.droppedBottleneck} المواد المحذوفة: ${list}.`
      });
    }

    // 5. Deferrable courses notice
    if (deferrableCourses.length > 0) {
      alerts.push({
        level: 'info',
        icon: '⏳',
        title: 'ملاحظة مواد قابلة للتأجيل',
        text: `${warnings.deferrableNotice} (${deferrableCourses.map((c) => c.name).join('، ')}).`
      });
    }

    // 6. Prerequisite / corequisite / clearance issues
    for (const issue of prereqIssues) {
      alerts.push({
        level: 'danger',
        icon: '🔒',
        title: `تعارض متطلب في: ${issue.eff.name}`,
        text: issue.reasons.join(' | ')
      });
    }

    // 7. Unscheduled remedial languages / computer note (only if still not added to schedule)
    const unschedComp = pStatus.computerNeedsSchedule && plannedCounts.rem_comp === 0;
    const unschedAr = Math.max(0, pStatus.arRemaining - plannedCounts.rem_ar);
    const unschedEn = Math.max(0, pStatus.engRemaining - plannedCounts.rem_en);
    if (stats.totalProjected < 72 && (unschedComp || unschedAr > 0 || unschedEn > 0)) {
      const parts = [];
      if (unschedComp) parts.push('أساسيات الحاسوب 1932099 (لفك قفل 0907101)');
      if (unschedAr > 0) parts.push(`${unschedAr} مادة عربي`);
      if (unschedEn > 0) parts.push(`${unschedEn} مادة إنجليزي`);
      alerts.push({
        level: 'info',
        icon: '📚',
        title: 'مواد استدراكية متبقية (خارج الـ 165 ساعة)',
        text: `لم تُضف بعد لهذا الفصل: ${parts.join('، ')}. يمكنك إضافتها من تبويب «المتطلبات والاستدراكي» أو بالأزرار السريعة.`
      });
    }

    // 8. Positive balanced confirmation
    if (
      totalLoad >= target.min &&
      totalLoad <= target.max &&
      hardCourses.length <= target.maxHard &&
      summerBlockedCourses.length === 0 &&
      prereqIssues.length === 0 &&
      droppedBottlenecks.length === 0
    ) {
      alerts.push({
        level: 'success',
        icon: '✅',
        title: 'جدول متوازن ومناسب!',
        text: `العبء الكلي (${totalLoad} ساعة${remedialCredits > 0 ? `، منها ${totalCredits} ضمن الخطة و${remedialCredits} استدراكي` : ''}) ضمن النطاق (${target.min}–${target.max}) وعدد المواد الصعبة (${hardCourses.length}/${target.maxHard}) مثالي.`
      });
    }

    // Total unique downstream unlocked by this schedule
    const unlockedBySchedule = new Set();
    for (const id of scheduledCourseIds) {
      for (const d of ALL_DOWNSTREAM.get(id) || []) {
        if (!satisfied.has(d) && !scheduledCourseIds.has(d)) unlockedBySchedule.add(d);
      }
    }

    return {
      alerts,
      totalCredits,
      remedialCredits,
      totalLoad,
      avgDiff,
      hardCount: hardCourses.length,
      supportCount,
      target,
      unlockedCount: unlockedBySchedule.size
    };
  }

  function getPlanTotalCredits(plan = getActivePlan()) {
    if (!plan) return DATA?.meta?.totalCredits || 165;
    if (typeof plan.totalCredits === 'number' && plan.totalCredits > 0) return plan.totalCredits;
    const cs = plan.creditSplit;
    if (cs) {
      const sum = (cs.university || 0) + (cs.college || 0) + (cs.majorMandatory || 0) + (cs.majorElective || 0);
      if (sum > 0) return sum;
    }
    return DATA?.meta?.totalCredits || 165;
  }

  // ---- Navigation & Header ----
  function updateHeader() {
    const plan = getActivePlan();
    const stats = computeCreditStats();
    const planTotal = getPlanTotalCredits(plan);
    const planBadge = document.getElementById('header-plan-badge');
    const progBadge = document.getElementById('header-progress-badge');
    const transBadge = document.getElementById('header-transfer-badge');
    const totalEl = document.getElementById('header-total-credits');

    if (totalEl) totalEl.textContent = planTotal;
    if (planBadge) planBadge.textContent = STATE.planId === '2019' ? 'خطة 2019' : 'خطة 2024/2025';
    if (progBadge) progBadge.textContent = `${stats.totalCompleted} / ${planTotal} ساعة`;
    if (transBadge) transBadge.classList.toggle('hidden', !STATE.transferMode);

    // Context test-case banner
    const banner = document.getElementById('testcase-banner');
    const bannerText = document.getElementById('testcase-banner-text');
    if (banner && bannerText) {
      if (STATE.testCaseMeta) {
        banner.classList.remove('hidden');
        bannerText.textContent = `🧪 حالة اختبار نشطة: ${STATE.testCaseMeta.label}`;
      } else {
        banner.classList.add('hidden');
      }
    }
  }

  function switchTab(tabName) {
    // Only visible tabs are reachable from UI; sample-path logic stays active in background
    const valid = ['setup', 'courses', 'planner', 'tree'];
    if (!valid.includes(tabName)) tabName = 'setup';
    UI.activeTab = tabName;

    document.querySelectorAll('.nav-tab').forEach((btn) => {
      const isAct = btn.dataset.tab === tabName;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
    });
    document.querySelectorAll('.mobile-tab').forEach((btn) => {
      const isAct = btn.dataset.tab === tabName;
      btn.classList.toggle('active', isAct);
      if (isAct) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
    document.querySelectorAll('.tab-panel').forEach((sec) => {
      const isAct = sec.id === `panel-${tabName}`;
      sec.classList.toggle('active', isAct);
      sec.hidden = !isAct;
    });

    if (history.replaceState) {
      history.replaceState(null, '', `#${tabName}`);
    }

    renderActiveTab();
    if (tabName === 'courses' || tabName === 'planner') {
      requestAnimationFrame(updateStickyHeaderOffset);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderActiveTab() {
    updateHeader();
    switch (UI.activeTab) {
      case 'setup': renderSetupTab(); break;
      case 'courses': renderCoursesTab(); break;
      case 'planner': renderPlannerTab(); break;
      case 'tree':
        renderTreeTab();
        requestAnimationFrame(() => requestAnimationFrame(drawTreeEdges));
        break;
    }
  }

  // ---- TAB 1: SETUP ----
  function renderSetupTab() {
    const container = document.getElementById('panel-setup');
    const plan = getActivePlan();
    const stats = computeCreditStats();
    const planTotal = getPlanTotalCredits(plan);
    const remainingForPlan = Math.max(0, planTotal - stats.totalProjected);
    const pStatus = getPlacementStatus();
    const regularTarget = STATE.summerIntent
      ? DATA.recommendationRules.regularCreditsWithSummer
      : DATA.recommendationRules.regularCreditsWithoutSummer;
    const summerTarget = DATA.recommendationRules.summerCredits;
    const isReturning = HAS_SAVED_STATE;

    const overridesHtml = (() => {
      const ovs = Object.entries(plan.overrides || {});
      if (ovs.length === 0) {
        return `<div class="overrides-box"><strong>تعديلات خطة 2024/2025:</strong> تعتمد الأرقام والساعات الأساسية، وشرط ساعات التدريب الميداني هو <strong>${plan.trainingMinCredits} ساعة</strong> معتمدة.</div>`;
      }
      const items = ovs.map(([canonId, ov]) => {
        const base = COURSE_MAP.get(canonId);
        const bits = [];
        if (ov.displayId && ov.displayId !== canonId) bits.push(`الرقم البديل: <code>${escapeHtml(ov.displayId)}</code> بدلاً من <code>${escapeHtml(canonId)}</code>`);
        if (ov.credits !== undefined) bits.push(`الساعات: <strong>${ov.credits}</strong> (بدلاً من ${base.credits})`);
        if (ov.minCredits !== undefined) bits.push(`شرط الفتح: <strong>${ov.minCredits} ساعة</strong>`);
        return `<li><strong>${escapeHtml(base.name)}:</strong> ${bits.join(' · ')}</li>`;
      }).join('');
      return `
        <div class="overrides-box">
          <strong>التعديلات المطبّقة تلقائياً لخطة 2019 (overrides):</strong>
          <ul class="overrides-list">${items}</ul>
        </div>
      `;
    })();

    const planCardsHtml = Object.entries(DATA.plans).map(([pid, p]) => {
      const selected = STATE.planId === pid;
      const pTotal = getPlanTotalCredits(p);
      const admitCriteria = pid === '2019'
        ? 'للطلبة المقبولين قبل فصل 2024/2025'
        : 'للطلبة المقبولين من 2024/2025 فصاعداً';
      return `
        <button type="button" class="choice-card ${selected ? 'selected' : ''}" data-action="select-plan" data-plan-id="${escapeHtml(pid)}" aria-pressed="${selected}">
          <div class="choice-card-head">
            <span class="choice-card-title">${escapeHtml(p.label)}</span>
            <span class="choice-radio-dot" aria-hidden="true"></span>
          </div>
          <p class="muted-text plan-card-meta"><strong>${pTotal} ساعة</strong> · شرط التدريب الميداني: <strong>${p.trainingMinCredits} ساعة</strong></p>
          <p class="plan-admit-hint">${admitCriteria}</p>
          <div class="credit-split-mini">
            <div class="split-cell"><strong>${p.creditSplit.university}</strong><span>جامعة</span></div>
            <div class="split-cell"><strong>${p.creditSplit.college}</strong><span>كلية</span></div>
            <div class="split-cell"><strong>${p.creditSplit.majorMandatory}</strong><span>تخصص إجباري</span></div>
            <div class="split-cell"><strong>${p.creditSplit.majorElective}</strong><span>اختياري</span></div>
          </div>
        </button>
      `;
    }).join('');

    const placementHtml = ['arabic', 'english', 'computer'].map((examKey) => {
      const exam = plan.placementExams[examKey];
      const segButtonsHtml = exam.options.map((opt) => {
        const isAct = STATE.placement[examKey] === opt.key;
        return `<button type="button" class="exam-seg-btn ${isAct ? 'active' : ''}" data-action="placement-seg" data-exam="${examKey}" data-key="${escapeHtml(opt.key)}" aria-pressed="${isAct}">${escapeHtml(opt.label)}</button>`;
      }).join('');
      let statusLine = '';
      if (examKey === 'computer') {
        statusLine = pStatus.needsComputerRemedial
          ? (pStatus.computerCleared
            ? `<div class="exam-status-alert badge-done">تم إنهاء أساسيات الحاسوب 1932099 — مادة 0907101 مفتوحة.</div>`
            : `<div class="exam-status-alert badge-danger">تم قفل المهارات الحاسوبية (0907101) حتى إنهاء 1932099.</div>`)
          : `<div class="exam-status-alert badge-done">معفي من 1932099 — مادة 0907101 متاحة مباشرة.</div>`;
      } else if (examKey === 'english') {
        statusLine = pStatus.engTotal > 0
          ? `<div class="exam-status-alert badge-defer">مسار منفصل (خارج الـ ${planTotal}): ${pStatus.engTotal} مادة خلال أول سنتين.</div>`
          : `<div class="exam-status-alert badge-done">إعفاء كامل من مسار اللغة الإنجليزية.</div>`;
      } else {
        statusLine = pStatus.arTotal > 0
          ? `<div class="exam-status-alert badge-defer">مسار منفصل (خارج الـ ${planTotal}): ${pStatus.arTotal} مادة خلال أول سنتين.</div>`
          : `<div class="exam-status-alert badge-done">إعفاء كامل من مسار اللغة العربية.</div>`;
      }

      return `
        <div class="exam-box">
          <div class="exam-box-head">
            <h3 class="exam-box-title">${escapeHtml(exam.label)}</h3>
            <span class="exam-id">رقم الامتحان: <code>${escapeHtml(exam.examId)}</code></span>
          </div>
          <div class="exam-seg-group" role="group" aria-label="${escapeHtml(exam.label)}">
            ${segButtonsHtml}
          </div>
          ${statusLine}
          ${exam.note ? `<p class="exam-note">${escapeHtml(exam.note)}</p>` : ''}
        </div>
      `;
    }).join('');

    // Live single-sentence summary in student language
    const remParts = [];
    if (pStatus.arTotal > 0) remParts.push(`${pStatus.arTotal} عربي`);
    if (pStatus.engTotal > 0) remParts.push(`${pStatus.engTotal} إنجليزي`);
    if (pStatus.needsComputerRemedial && !pStatus.computerCleared) remParts.push('حاسوب 1932099');
    const examSummaryText = remParts.length === 0
      ? 'معفي من جميع امتحانات المستوى'
      : `متبقٍ من الاستدراكي: ${remParts.join(' و')}`;
    const termSummaryText = STATE.targetTerm === 'summer'
      ? 'الفصل الصيفي'
      : STATE.targetTerm === 'regular_2'
        ? 'الفصل الثاني'
        : 'الفصل الأول';
    const summerSummaryText = STATE.summerIntent ? 'مع نية التسجيل بالصيفي' : 'بدون فصل صيفي';
    const transferSummaryText = STATE.transferMode ? 'طالب محوّل (إبراز عنق الزجاجة)' : 'طالب غير محوّل';

    container.innerHTML = `
      <div class="setup-page-body">
        <!-- 1. Welcome Hero (full for new student, compact strip for returning student) -->
        <div class="setup-hero ${isReturning ? 'is-compact' : ''}">
          ${isReturning ? '' : `
          <div class="setup-hero-text">
            <h2>أهلاً بك في مخطط الهندسة الصناعية</h2>
            <p>أداة تفاعلية ذكية لمساعدتك على اختيار جدولك الدراسي القادم في الجامعة الأردنية بتوازن يحمي معدلك التراكمي ويمنع تأخير التخرج.</p>
          </div>`}
          <div class="setup-hero-stats">
            <div class="hero-stat">
              <strong class="ltr-num">${stats.totalCompleted}</strong>
              <span>ساعة منجزة</span>
            </div>
            <div class="hero-stat">
              <strong class="ltr-num">${remainingForPlan}</strong>
              <span>متبقية للتخرج</span>
              <small class="hero-stat-sub">بعد المسجّلة حالياً ${stats.totalInProgress} ساعة</small>
            </div>
            <div class="hero-stat">
              <strong class="ltr-num">${plan.trainingMinCredits}</strong>
              <span>ساعة للتدريب</span>
            </div>
          </div>
        </div>

        <!-- 2. The Three Questions -->
        <div class="setup-grid">
          <!-- Question 1: Study Plan -->
          <article class="card setup-card-full">
            <h2 class="card-title"><span class="step-badge">1</span> أي خطة دراسية؟</h2>
            <div class="plan-options">${planCardsHtml}</div>
            ${overridesHtml}
          </article>

          <!-- Question 2: Next Term & Summer -->
          <article class="card">
            <h2 class="card-title"><span class="step-badge">2</span> أي فصل قادم؟</h2>
            <div class="segmented-group" role="group" aria-label="نوع الفصل القادم">
              <button type="button" class="seg-btn ${STATE.targetTerm === 'regular_1' ? 'active' : ''}" data-action="set-target-term" data-term="regular_1">فصل أول</button>
              <button type="button" class="seg-btn ${STATE.targetTerm === 'regular_2' ? 'active' : ''}" data-action="set-target-term" data-term="regular_2">فصل ثانٍ</button>
              <button type="button" class="seg-btn ${STATE.targetTerm === 'summer' ? 'active' : ''}" data-action="set-target-term" data-term="summer">صيفي</button>
            </div>

            <label class="switch-row ${STATE.summerIntent ? 'active' : ''}" for="toggle-summer-intent" style="margin-top: 12px;">
              <div class="switch-text">
                <strong>هل تنوي التسجيل بالفصل الصيفي؟</strong>
                <span>${STATE.summerIntent
                  ? `نعم: اقتراح ${regularTarget.min}–${regularTarget.max} ساعة عادي و ${summerTarget.min}–${summerTarget.max} صيفي.`
                  : `لا: اقتراح ${regularTarget.min}–${regularTarget.max} ساعة بالفصل العادي.`
                }</span>
              </div>
              <span class="toggle-switch">
                <input type="checkbox" id="toggle-summer-intent" ${STATE.summerIntent ? 'checked' : ''} />
                <span class="toggle-slider"></span>
              </span>
            </label>
          </article>

          <!-- Question 3: Transfer Student -->
          <article class="card">
            <h2 class="card-title"><span class="step-badge">3</span> طالب محوّل؟</h2>
            <div class="segmented-group two-col" role="group" aria-label="حالة التحويل">
              <button type="button" class="seg-btn ${!STATE.transferMode ? 'active' : ''}" data-action="set-transfer-mode" data-mode="0" aria-pressed="${!STATE.transferMode}">لا</button>
              <button type="button" class="seg-btn ${STATE.transferMode ? 'active transfer-seg-active' : ''}" data-action="set-transfer-mode" data-mode="1" aria-pressed="${STATE.transferMode}">نعم</button>
            </div>
            <p class="muted-text" style="margin: 10px 0 0; font-size:0.83rem;">يُبرز مواد «عنق الزجاجة» التي تفتح أكبر عدد من المواد اللاحقة في القائمة والجدول والشجرة، ويرفع أولويتها بالمحرك لمراعاة المواد المعادلة.</p>

            <div class="overrides-box" style="margin-top: 12px;">
              <strong>أبرز مواد عنق الزجاجة حالياً في الخطة:</strong>
              <div class="inspector-chip-list" style="margin-top: 8px;">
                ${getTopBottlenecks(5).map(({ eff, remDown }) =>
                  `<span class="badge badge-bottleneck">${escapeHtml(eff.name)} · يفتح ${remDown}</span>`
                ).join('')}
              </div>
            </div>
          </article>

          <!-- 3. Collapsible Placement Exams Section (Collapsed by default) -->
          <article class="card setup-card-full setup-exams-accordion ${UI.setupExamsOpen ? 'is-open' : ''}">
            <button type="button" class="setup-exams-toggle" data-action="toggle-setup-exams" aria-expanded="${UI.setupExamsOpen ? 'true' : 'false'}">
              <div class="setup-exams-toggle-text">
                <strong>نتائج امتحانات المستوى — عدّلها إذا لم تكن معفى من الكل</strong>
                <span class="muted-text">${escapeHtml(examSummaryText)}</span>
              </div>
              <svg class="setup-exams-chevron" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
            </button>
            <div class="setup-exams-body" ${UI.setupExamsOpen ? '' : 'hidden'}>
              <p class="muted-text" style="margin: 0 0 12px;">تُطبّق القيود تلقائياً: عند عدم النجاح بالحاسوب تُقفل مادة <code>0907101</code>، وتُعرض مواد العربي والإنجليزي المتبقية بمسار منفصل خارج الـ ${planTotal} ساعة.</p>
              <div class="placement-grid">${placementHtml}</div>
            </div>
          </article>

          <!-- 4. Live Summary Card -->
          <article class="card setup-card-full setup-live-summary" aria-live="polite">
            <span class="setup-summary-label">إعدادك الحالي</span>
            <p class="setup-summary-sentence">
              أنت على <strong>${escapeHtml(plan.label)}</strong> (${planTotal} ساعة)، تخطط لـ <strong>${termSummaryText}</strong> ${summerSummaryText}، ${examSummaryText}، ووضعك: <strong>${transferSummaryText}</strong>.
            </p>
          </article>
        </div>
      </div>

      <!-- 5. Sticky Bottom CTA Bar (above mobile bottom nav) -->
      <div class="setup-sticky-cta">
        <p class="setup-privacy-note">يُحفظ إعدادك محلياً في متصفحك فقط</p>
        <button type="button" class="btn btn-primary setup-cta-btn" data-action="go-tab" data-tab="courses">حفظ ومتابعة لاختيار المواد ←</button>
      </div>
    `;
  }

  function getTopBottlenecks(limit = 5) {
    const satisfied = new Set([...STATE.completedIds, ...STATE.inProgressIds]);
    return DATA.courses
      .filter((c) => !satisfied.has(c.id))
      .map((c) => ({ eff: getEffectiveCourse(c.id), remDown: getRemainingDownstreamCount(c.id, satisfied) }))
      .sort((a, b) => b.remDown - a.remDown)
      .slice(0, limit);
  }

  // ---- TAB 2: COURSES CHECKLIST ----
  function updateStickyHeaderOffset() {
    const header = document.querySelector('.app-header');
    if (!header) return;
    const h = Math.round(header.getBoundingClientRect().height);
    if (h > 0) {
      document.documentElement.style.setProperty('--header-actual-height', `${h}px`);
    }
  }

  function getCurrentStudentYear(compSet) {
    for (let yr = 1; yr <= 5; yr++) {
      const yearCourses = DATA.courses.filter((c) => getSuggestedYear(c.suggested) === yr);
      if (yearCourses.length > 0 && yearCourses.some((c) => !compSet.has(c.id))) {
        return yr;
      }
    }
    return 5;
  }

  function buildCoursesListHtml(stats, pStatus, compSet, progSet, satisfied) {
    const q = UI.search.trim().toLowerCase();
    const isFiltering = Boolean(q || UI.filterStatus !== 'all');

    const enriched = DATA.courses
      .map((c) => {
        const eff = getEffectiveCourse(c.id);
        const elig = checkCourseEligibility(c.id, {
          planId: STATE.planId,
          completedSet: compSet,
          inProgressSet: progSet,
          projectedCredits: stats.totalProjected,
          computerCleared: pStatus.computerCleared,
          termType: 'regular_1',
          allowCoreqWithEligible: true
        });
        const remDown = getRemainingDownstreamCount(c.id, satisfied);
        return { eff, elig, remDown, year: getSuggestedYear(eff.suggested) };
      })
      .sort((a, b) => getTermRank(a.eff.suggested) - getTermRank(b.eff.suggested));

    const matchesFilter = ({ eff, elig }) => {
      if (UI.filterStatus === 'completed' && elig.status !== 'completed') return false;
      if (UI.filterStatus === 'remaining' && elig.status === 'completed') return false;
      if (UI.filterStatus === 'available' && elig.status !== 'available') return false;
      if (UI.filterStatus === 'hard' && eff.difficulty < 4) return false;
      if (q) {
        const hay = [eff.name, eff.displayId, eff.canonicalId, ...eff.otherIds].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    };

    const byYearAll = new Map();
    const byYearMatched = new Map();
    for (let yr = 1; yr <= 5; yr++) {
      byYearAll.set(yr, []);
      byYearMatched.set(yr, []);
    }
    for (const row of enriched) {
      const yr = row.year;
      if (!byYearAll.has(yr)) byYearAll.set(yr, []);
      if (!byYearMatched.has(yr)) byYearMatched.set(yr, []);
      byYearAll.get(yr).push(row);
      if (matchesFilter(row)) byYearMatched.get(yr).push(row);
    }

    let html = '';
    let visibleYears = 0;

    for (const yr of [...byYearAll.keys()].sort((a, b) => a - b)) {
      const allRows = byYearAll.get(yr) || [];
      if (allRows.length === 0) continue;
      const matchedRows = byYearMatched.get(yr) || [];
      if (isFiltering && matchedRows.length === 0) continue;

      visibleYears++;
      const totalYearCredits = allRows.reduce((s, r) => s + r.eff.credits, 0);
      const doneYearCredits = allRows
        .filter((r) => compSet.has(r.eff.canonicalId))
        .reduce((s, r) => s + r.eff.credits, 0);
      const yearPct = totalYearCredits > 0 ? Math.min(100, Math.round((doneYearCredits / totalYearCredits) * 100)) : 0;
      const allYearDone = allRows.every((r) => compSet.has(r.eff.canonicalId));
      const isOpen = isFiltering ? true : UI.openYears.has(yr);

      html += `
        <section class="year-accordion ${isOpen ? 'is-open' : ''} ${allYearDone ? 'is-complete' : ''}" data-year="${yr}">
          <div class="year-accordion-header" role="button" tabindex="0" aria-expanded="${isOpen ? 'true' : 'false'}" data-action="toggle-year-accordion" data-year="${yr}">
            <div class="year-acc-right">
              <span class="year-acc-chevron" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
              </span>
              <div class="year-acc-title-block">
                <div class="year-acc-title-line">
                  <h3 class="year-acc-title">${YEAR_LABELS[yr] || `السنة ${yr}`} — <span class="ltr-num">${doneYearCredits}/${totalYearCredits}</span> ساعة</h3>
                  ${isFiltering ? `<span class="badge badge-available year-match-badge">${matchedRows.length}</span>` : ''}
                </div>
                <div class="year-mini-progress" aria-label="نسبة إنجاز ${YEAR_LABELS[yr] || `السنة ${yr}`}: ${yearPct}%">
                  <div class="year-mini-fill ${allYearDone ? 'done' : ''}" style="width:${yearPct}%"></div>
                </div>
              </div>
            </div>
            <button type="button" class="year-done-btn ${allYearDone ? 'is-all-done' : ''}" data-action="toggle-year-done" data-year="${yr}" title="${allYearDone ? 'اضغط لإلغاء تحديد جميع مواد السنة' : 'تحديد جميع مواد السنة كمنجزة'}">
              ${allYearDone ? 'السنة منجزة ✓' : 'السنة منجزة'}
            </button>
          </div>
          <div class="year-accordion-body-wrap" aria-hidden="${isOpen ? 'false' : 'true'}">
            <div class="year-accordion-body-inner">
              <div class="courses-rows-list">
                ${matchedRows.map((row) => renderCourseCompactRow(row, compSet, progSet, satisfied)).join('')}
              </div>
            </div>
          </div>
        </section>
      `;
    }

    if (visibleYears === 0) {
      return `<div class="card empty-state"><strong>لا توجد مواد مطابقة للبحث أو الفلتر.</strong>جرّب مسح نص البحث أو اختيار «الكل».</div>`;
    }
    return html;
  }

  function renderCoursesTab() {
    const container = document.getElementById('panel-courses');
    if (!container) return;
    const stats = computeCreditStats();
    const pStatus = getPlacementStatus();
    const compSet = new Set(STATE.completedIds);
    const progSet = new Set(STATE.inProgressIds);
    const satisfied = new Set([...compSet, ...progSet]);

    if (!UI.openYears) {
      UI.openYears = new Set([getCurrentStudentYear(compSet)]);
    }

    // Remedial track card (if needed)
    let remedialHtml = '';
    if (pStatus.needsComputerRemedial || pStatus.arTotal > 0 || pStatus.engTotal > 0) {
      const items = [];
      if (pStatus.needsComputerRemedial) {
        const st = STATE.remedialDone.computer;
        items.push(`
          <button type="button" class="remedial-item ${st === 'completed' ? 'done' : st === 'in_progress' ? 'progress' : ''}" data-action="cycle-remedial-computer">
            <span>${st === 'completed' ? '✅' : st === 'in_progress' ? '🔄' : '🔒'}</span>
            <span>أساسيات الحاسوب (1932099) — ${st === 'completed' ? 'منجزة (تم فتح 0907101)' : st === 'in_progress' ? 'مسجلة حالياً' : 'غير منجزة (انقر للتحديث)'}</span>
          </button>
        `);
      }
      for (let i = 1; i <= pStatus.arTotal; i++) {
        const done = i <= (STATE.remedialDone.arabicDone || 0);
        items.push(`
          <button type="button" class="remedial-item ${done ? 'done' : ''}" data-action="toggle-remedial-lang" data-lang="arabic" data-idx="${i}">
            <span>${done ? '✅' : '⬜'}</span>
            <span>عربي استدراكي ${i} (خارج الـ 165)</span>
          </button>
        `);
      }
      for (let i = 1; i <= pStatus.engTotal; i++) {
        const done = i <= (STATE.remedialDone.englishDone || 0);
        items.push(`
          <button type="button" class="remedial-item ${done ? 'done' : ''}" data-action="toggle-remedial-lang" data-lang="english" data-idx="${i}">
            <span>${done ? '✅' : '⬜'}</span>
            <span>إنجليزي استدراكي ${i} (خارج الـ 165)</span>
          </button>
        `);
      }
      remedialHtml = `
        <article class="card remedial-card">
          <h3 class="card-title">📚 مسار امتحانات المستوى والاستدراكي (خارج الـ 165 ساعة)</h3>
          <p class="muted-text">تُنزل مواد العربي والإنجليزي خلال أول سنتين، ويُشترط إنهاء <code>1932099</code> لفك قفل <code>0907101</code>.</p>
          <div class="remedial-list">${items.join('')}</div>
        </article>
      `;
    }

    const coursesBodyHtml = buildCoursesListHtml(stats, pStatus, compSet, progSet, satisfied);
    const activeFilter = ['all', 'completed', 'remaining', 'available', 'hard'].includes(UI.filterStatus) ? UI.filterStatus : 'all';
    const filters = [
      { key: 'all', label: 'الكل' },
      { key: 'completed', label: 'منجزة' },
      { key: 'remaining', label: 'متبقية' },
      { key: 'available', label: 'متاحة الآن' },
      { key: 'hard', label: 'صعبة' }
    ];

    container.innerHTML = `
      <!-- Sticky Overall Progress + Search & Filters Dock -->
      <div class="courses-sticky-dock">
        <div class="courses-sticky-progress">
          <div class="sticky-progress-row">
            <div class="sticky-progress-label">
              <strong>منجز <span class="ltr-num">${stats.totalCompleted}</span> من <span class="ltr-num">${stats.totalPlan}</span> ساعة</strong>
              ${stats.totalInProgress > 0 ? `<span class="sticky-prog-chip">مسجّل حالياً: <span class="ltr-num">${stats.totalInProgress}</span></span>` : ''}
            </div>
            <span class="sticky-progress-pct ltr-num">${stats.pctCompleted}%</span>
          </div>
          <div class="progress-track sticky-progress-track">
            <div class="progress-fill done" style="width:${stats.pctCompleted}%"></div>
          </div>
        </div>

        <div class="courses-sticky-controls">
          <div class="search-wrap courses-search-wrap">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="search" id="courses-search" class="form-input courses-search-input" placeholder="ابحث باسم المادة أو الرقم أو altId..." value="${escapeHtml(UI.search)}" autocomplete="off" />
            <button type="button" id="courses-search-clear" class="search-clear-btn ${UI.search ? '' : 'hidden'}" data-action="clear-courses-search" aria-label="مسح البحث">×</button>
          </div>
          <div class="filter-chips" role="group" aria-label="تصفية المواد">
            ${filters.map((f) => `<button type="button" class="filter-chip ${activeFilter === f.key ? 'active' : ''}" data-action="set-courses-filter" data-filter="${f.key}" aria-pressed="${activeFilter === f.key ? 'true' : 'false'}">${f.label}</button>`).join('')}
          </div>
        </div>
      </div>

      <!-- Compact Support Steppers (University Req & Major Electives) -->
      <div class="steppers-row courses-steppers-compact">
        <div class="card stepper-card stepper-compact">
          <div class="stepper-info">
            <strong>متطلبات الجامعة <span class="stepper-count-tag ltr-num">${stats.uniComp + stats.uniProg}/${stats.split.university} س</span></strong>
            <span>9 مواد × 3 ساعات · المتبقي: ${9 - STATE.uniCompleted - STATE.uniInProgress}</span>
          </div>
          <div class="stepper-controls">
            <div class="stepper-pair">
              <span class="stepper-pair-label">منجزة</span>
              <div class="stepper-box">
                <button type="button" data-action="step-generic" data-kind="uni" data-field="completed" data-delta="-1" aria-label="إنقاص متطلبات الجامعة المنجزة" ${STATE.uniCompleted <= 0 ? 'disabled' : ''}>−</button>
                <output>${STATE.uniCompleted}</output>
                <button type="button" data-action="step-generic" data-kind="uni" data-field="completed" data-delta="1" aria-label="زيادة متطلبات الجامعة المنجزة" ${STATE.uniCompleted + STATE.uniInProgress >= 9 ? 'disabled' : ''}>+</button>
              </div>
            </div>
            <div class="stepper-pair">
              <span class="stepper-pair-label">مسجلة</span>
              <div class="stepper-box">
                <button type="button" data-action="step-generic" data-kind="uni" data-field="inProgress" data-delta="-1" aria-label="إنقاص متطلبات الجامعة المسجلة" ${STATE.uniInProgress <= 0 ? 'disabled' : ''}>−</button>
                <output>${STATE.uniInProgress}</output>
                <button type="button" data-action="step-generic" data-kind="uni" data-field="inProgress" data-delta="1" aria-label="زيادة متطلبات الجامعة المسجلة" ${STATE.uniCompleted + STATE.uniInProgress >= 9 ? 'disabled' : ''}>+</button>
              </div>
            </div>
          </div>
        </div>

        <div class="card stepper-card stepper-compact">
          <div class="stepper-info">
            <strong>اختياري التخصص <span class="stepper-count-tag ltr-num">${stats.elecComp + stats.elecProg}/${stats.split.majorElective} س</span></strong>
            <span>6 مواد × 3 ساعات · المتبقي: ${6 - STATE.elecCompleted - STATE.elecInProgress}</span>
          </div>
          <div class="stepper-controls">
            <div class="stepper-pair">
              <span class="stepper-pair-label">منجزة</span>
              <div class="stepper-box">
                <button type="button" data-action="step-generic" data-kind="elec" data-field="completed" data-delta="-1" aria-label="إنقاص اختياري التخصص المنجز" ${STATE.elecCompleted <= 0 ? 'disabled' : ''}>−</button>
                <output>${STATE.elecCompleted}</output>
                <button type="button" data-action="step-generic" data-kind="elec" data-field="completed" data-delta="1" aria-label="زيادة اختياري التخصص المنجز" ${STATE.elecCompleted + STATE.elecInProgress >= 6 ? 'disabled' : ''}>+</button>
              </div>
            </div>
            <div class="stepper-pair">
              <span class="stepper-pair-label">مسجلة</span>
              <div class="stepper-box">
                <button type="button" data-action="step-generic" data-kind="elec" data-field="inProgress" data-delta="-1" aria-label="إنقاص اختياري التخصص المسجل" ${STATE.elecInProgress <= 0 ? 'disabled' : ''}>−</button>
                <output>${STATE.elecInProgress}</output>
                <button type="button" data-action="step-generic" data-kind="elec" data-field="inProgress" data-delta="1" aria-label="زيادة اختياري التخصص المسجل" ${STATE.elecCompleted + STATE.elecInProgress >= 6 ? 'disabled' : ''}>+</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      ${remedialHtml}

      <!-- Year Accordions -->
      <div id="courses-list-wrap" class="courses-accordions-wrap">${coursesBodyHtml}</div>

      <!-- Secondary Actions Footer -->
      <div class="courses-footer-bar">
        <div class="bulk-actions" style="margin-bottom:0;">
          <button type="button" class="btn btn-sm btn-ghost" data-action="clear-in-progress">إلغاء المسجّل حالياً</button>
          <button type="button" class="btn btn-sm btn-danger-outline" data-action="clear-all-courses">مسح جميع المواد</button>
        </div>
        <button type="button" class="btn btn-primary btn-sm" data-action="go-tab" data-tab="planner">عرض الجدول المقترح ←</button>
      </div>
    `;

    updateStickyHeaderOffset();
  }

  function renderCourseCompactRow({ eff, elig, remDown }, compSet, progSet, satisfied) {
    const diff = getDifficultyInfo(eff.difficulty);
    const isComp = compSet.has(eff.canonicalId);
    const isProg = progSet.has(eff.canonicalId);
    const isExpanded = UI.expandedCourseIds.has(eff.canonicalId);
    const stateCls = isComp ? 'state-completed' : isProg ? 'state-in_progress' : elig.status === 'locked' ? 'state-locked' : 'state-available';
    const isBN = remDown >= 4 && !isComp;

    // Prerequisites & Corequisites HTML
    const prereqIds = (eff.prereqs || []).map(canonicalizeId);
    const coreqIds = (eff.coreqs || []).map(canonicalizeId);
    let reqsHtml = '';
    if (prereqIds.length > 0 || coreqIds.length > 0 || eff.minCredits > 0) {
      const chips = [];
      for (const pid of prereqIds) {
        const peff = getEffectiveCourse(pid);
        const ok = satisfied.has(pid);
        chips.push(`<span class="req-chip ${ok ? 'is-met' : 'is-missing'}">${ok ? '✓' : '○'} سابق: ${escapeHtml(peff ? peff.name : pid)} <span class="ltr-num">(${escapeHtml(peff ? peff.displayId : pid)})</span></span>`);
      }
      for (const cid of coreqIds) {
        const ceff = getEffectiveCourse(cid);
        const ok = satisfied.has(cid);
        chips.push(`<span class="req-chip ${ok ? 'is-met' : 'is-coreq'}">🔗 متزامن: ${escapeHtml(ceff ? ceff.name : cid)} <span class="ltr-num">(${escapeHtml(ceff ? ceff.displayId : cid)})</span></span>`);
      }
      if (eff.minCredits > 0) {
        const stats = computeCreditStats();
        const ok = stats.totalProjected >= eff.minCredits;
        chips.push(`<span class="req-chip ${ok ? 'is-met' : 'is-missing'}">${ok ? '✓' : '○'} يتطلب <span class="ltr-num">${eff.minCredits}</span> ساعة منجزة</span>`);
      }
      reqsHtml = `<div class="course-detail-reqs">${chips.join('')}</div>`;
    }

    const altNote = eff.otherIds.length
      ? `<span class="badge badge-neutral" title="أرقام بديلة مطابقة">بديل: <span class="ltr-num">${escapeHtml(eff.otherIds.join('/'))}</span></span>`
      : '';

    return `
      <div class="course-row-item ${stateCls} ${isExpanded ? 'is-expanded' : ''} ${eff.deferrable ? 'is-deferrable' : ''} ${STATE.transferMode && isBN ? 'transfer-highlight' : ''}" data-course-id="${eff.canonicalId}">
        <div class="course-row-main" role="button" tabindex="0" aria-expanded="${isExpanded ? 'true' : 'false'}" data-action="toggle-course-expand" data-id="${eff.canonicalId}">
          <label class="course-row-check-wrap" data-action="stop-prop">
            <input type="checkbox" class="course-row-check" data-action="toggle-course-done" data-id="${eff.canonicalId}" ${isComp ? 'checked' : ''} aria-label="تحديد ${escapeHtml(eff.name)} كمنجزة" />
          </label>
          <div class="course-row-title-wrap">
            <span class="course-row-name">${escapeHtml(eff.name)}</span>
            ${isProg ? '<span class="row-status-dot is-progress" title="مسجلة حالياً">مسجلة</span>' : ''}
            ${!isComp && !isProg && elig.status === 'locked' ? '<span class="row-status-dot is-locked" title="مغلقة">🔒</span>' : ''}
          </div>
          <div class="course-row-meta">
            <span class="course-row-code ltr-num">${escapeHtml(eff.displayId)}</span>
            <span class="course-row-credits">${formatCreditsWord(eff.credits)}</span>
          </div>
          <span class="course-row-chevron" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
          </span>
        </div>

        <div class="course-row-details-wrap" aria-hidden="${isExpanded ? 'false' : 'true'}">
          <div class="course-row-details-inner">
            <div class="course-row-details">
              <div class="course-detail-top">
                <div class="course-detail-badges">
                  <span class="diff-badge ${diff.cls}">صعوبة <span class="ltr-num">${eff.difficulty}/5</span></span>
                  ${isBN ? `<span class="badge badge-bottleneck">عنق زجاجة · يفتح ${remDown}</span>` : remDown > 0 && !isComp ? `<span class="badge badge-available">${formatCoursesWord(remDown)}</span>` : ''}
                  ${eff.hasImplicitLab ? `<span class="badge badge-neutral">لاب ضمني (0 ساعة) بنفس الفصل</span>` : ''}
        ${eff.deferrable ? `<span class="badge badge-defer">قابلة للتأجيل</span>` : ''}
                  ${eff.regularSemOnly ? `<span class="badge badge-danger">فصل عادي فقط</span>` : `<span class="badge badge-neutral">عادي / صيفي</span>`}
                  ${altNote}
                </div>
                <button type="button" class="inprog-toggle-btn ${isProg ? 'is-active' : ''}" data-action="toggle-course-inprogress" data-id="${eff.canonicalId}">
                  ${isProg ? '✓ مسجلة حالياً' : 'مسجلة حالياً'}
                </button>
              </div>
              ${reqsHtml}
              ${elig.status === 'locked' && elig.reasons.length ? `<p class="course-note">🔒 ${escapeHtml(elig.reasons[0])}</p>` : ''}
              ${elig.coreqHint && elig.status === 'available' ? `<p class="course-note">🔗 ${escapeHtml(elig.coreqHint)}</p>` : ''}
              ${eff.note ? `<p class="course-note">💡 ${escapeHtml(eff.note)}</p>` : ''}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ---- TAB 3: PLANNER ----
  function formatSupportDisplayCode(code) {
    return code === 'UNI-SLOT' ? 'خانة متطلب جامعة' : code;
  }

  function renderBankItemCard(item, isSupport) {
    if (isSupport) {
      const s = item;
      const isRem = !s.meta.countsToward165;
      const displayCode = formatSupportDisplayCode(s.meta.code);
      return `
        <div class="plan-item-card plan-item-compact ${isRem ? 'is-remedial-item' : 'is-generic'}" draggable="true" data-drag-kind="bank-support" data-support-type="${s.type}">
          <div class="plan-item-main">
            <h4 class="plan-item-title">${escapeHtml(s.meta.title)}</h4>
            <div class="plan-item-subline">
              <span class="course-code">${escapeHtml(displayCode)}</span>
              <span class="subline-dot">·</span>
              <span>${isRem ? 'خارج 165' : '3 ساعات'}</span>
              <span class="subline-dot">·</span>
              <span>متبقي ${s.remaining}</span>
            </div>
          </div>
          <div class="plan-item-actions">
            <button type="button" class="btn btn-xs btn-primary" data-action="add-generic-slot" data-kind="${s.type}">+ إضافة</button>
          </div>
        </div>
      `;
    }
    const { eff, elig, remDown } = item;
    const diff = getDifficultyInfo(eff.difficulty);
    const isLocked = elig.status === 'locked';
    const isBN = remDown >= 4;
    const singleBadge = isBN
      ? `<span class="badge badge-bottleneck">يفتح ${remDown} مواد</span>`
      : elig.summerBlocked
        ? `<span class="badge badge-danger">ممنوعة بالصيفي</span>`
        : eff.deferrable
          ? `<span class="badge badge-defer">قابلة للتأجيل</span>`
          : '';
    return `
      <div class="plan-item-card plan-item-compact ${isLocked ? 'is-locked-item' : ''} ${eff.deferrable ? 'is-deferrable' : ''} ${STATE.transferMode && isBN ? 'transfer-highlight' : ''}" draggable="${!isLocked}" data-drag-kind="bank" data-id="${eff.canonicalId}">
        <div class="plan-item-main">
          <h4 class="plan-item-title">${escapeHtml(eff.name)}</h4>
          <div class="plan-item-subline">
            <span class="course-code">${escapeHtml(eff.displayId)}</span>
            <span class="subline-dot">·</span>
            <span>${formatCreditsWord(eff.credits)}</span>
            <span class="subline-dot">·</span>
            <span class="diff-inline ${diff.cls}">صعوبة <span class="ltr-num">${eff.difficulty}/5</span></span>
            ${eff.hasImplicitLab ? `<span class="subline-dot">·</span><span class="badge badge-neutral">لاب ضمني (0 ساعة)</span>` : ''}
            ${singleBadge ? `<span class="bank-inline-badge">${singleBadge}</span>` : ''}
          </div>
          ${isLocked && elig.reasons[0] ? `<p class="plan-item-reason">🔒 ${escapeHtml(elig.reasons[0])}</p>` : ''}
        </div>
        <div class="plan-item-actions">
          <button type="button" class="btn btn-xs btn-primary" data-action="add-bank-course" data-id="${eff.canonicalId}" ${elig.summerBlocked ? 'data-summer-block="1"' : ''} ${isLocked && !elig.summerBlocked ? 'title="تجاوز المتطلب غير متاح — راجع السبب"' : ''}>
            ${isLocked ? (elig.summerBlocked ? 'محظورة' : 'مغلقة') : '+ إضافة'}
          </button>
        </div>
      </div>
    `;
  }

  function buildPlannerBankBodyHtml(bankAvailable, supportBankItems, bankDeferrable, bankLocked) {
    const bankQ = UI.bankSearch.trim().toLowerCase();
    const matchCourse = ({ eff }) => !bankQ || [eff.name, eff.displayId, eff.canonicalId, ...eff.otherIds].join(' ').toLowerCase().includes(bankQ);
    const matchSup = (s) => !bankQ || `${s.meta.title} ${s.meta.code} ${formatSupportDisplayCode(s.meta.code)} ${s.meta.note}`.toLowerCase().includes(bankQ);
    const sortCourses = (arr) => [...arr].sort((a, b) => b.remDown - a.remDown || getTermRank(a.eff.suggested) - getTermRank(b.eff.suggested));

    if (UI.bankFilter === 'support') {
      const shown = supportBankItems.filter(matchSup);
      return shown.length === 0
        ? `<div class="empty-state"><strong>لا توجد متطلبات أو مواد استدراكية متبقية.</strong>تمت جدولة أو إنجاز جميع الخانات المتاحة.</div>`
        : `<div class="bank-group-list">${shown.map((s) => renderBankItemCard(s, true)).join('')}</div>`;
    }

    if (UI.bankFilter === 'available') {
      const shown = sortCourses(bankAvailable.filter(matchCourse));
      return shown.length === 0
        ? `<div class="empty-state"><strong>لا توجد مواد متاحة مطابقة.</strong>جرّب تبديل الفلتر أو مسح البحث.</div>`
        : `<div class="bank-group-list">${shown.map((r) => renderBankItemCard(r, false)).join('')}</div>`;
    }

    if (UI.bankFilter === 'deferrable') {
      const shown = sortCourses(bankDeferrable.filter(matchCourse));
      return shown.length === 0
        ? `<div class="empty-state"><strong>لا توجد مواد قابلة للتأجيل مطابقة.</strong>جرّب تبديل الفلتر أو مسح البحث.</div>`
        : `<div class="bank-group-list">${shown.map((r) => renderBankItemCard(r, false)).join('')}</div>`;
    }

    if (UI.bankFilter === 'locked') {
      const shown = sortCourses(bankLocked.filter(matchCourse));
      return shown.length === 0
        ? `<div class="empty-state"><strong>لا توجد مواد مغلقة أو محظورة مطابقة.</strong></div>`
        : `<div class="bank-group-list">${shown.map((r) => renderBankItemCard(r, false)).join('')}</div>`;
    }

    // Default grouped view: all addable groups open, locked section collapsed by default
    const avail = sortCourses(bankAvailable.filter(matchCourse));
    const sup = supportBankItems.filter(matchSup);
    const def = sortCourses(bankDeferrable.filter(matchCourse));
    const lock = sortCourses(bankLocked.filter(matchCourse));
    const totalAddable = avail.length + sup.length + def.length;
    const parts = [];

    if (avail.length > 0) {
      parts.push(`
        <div class="bank-group">
          <div class="bank-group-head"><span>مواد التخصص المتاحة</span><span class="badge badge-available">${avail.length}</span></div>
          <div class="bank-group-list">${avail.map((r) => renderBankItemCard(r, false)).join('')}</div>
        </div>
      `);
    }
    if (sup.length > 0) {
      parts.push(`
        <div class="bank-group">
          <div class="bank-group-head"><span>المتطلبات والاستدراكي</span><span class="badge badge-neutral">${sup.length}</span></div>
          <div class="bank-group-list">${sup.map((s) => renderBankItemCard(s, true)).join('')}</div>
        </div>
      `);
    }
    if (def.length > 0) {
      parts.push(`
        <div class="bank-group">
          <div class="bank-group-head"><span>مواد قابلة للتأجيل</span><span class="badge badge-defer">${def.length}</span></div>
          <div class="bank-group-list">${def.map((r) => renderBankItemCard(r, false)).join('')}</div>
        </div>
      `);
    }

    if (totalAddable === 0 && !bankQ) {
      parts.push(`<div class="empty-state"><strong>لا توجد مواد قابلة للإضافة حالياً.</strong></div>`);
    } else if (totalAddable === 0 && lock.length === 0) {
      parts.push(`<div class="empty-state"><strong>لا توجد نتائج مطابقة للبحث.</strong></div>`);
    }

    if (lock.length > 0) {
      const lockedOpen = Boolean(bankQ) || UI.bankLockedOpen;
      parts.push(`
        <section class="bank-locked-accordion ${lockedOpen ? 'is-open' : ''}">
          <button type="button" class="bank-locked-toggle" data-action="toggle-bank-locked" aria-expanded="${lockedOpen ? 'true' : 'false'}">
            <span>مغلقة / محظورة (${lock.length})</span>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
          </button>
          <div class="bank-locked-body" ${lockedOpen ? '' : 'hidden'}>
            <div class="bank-group-list">${lock.map((r) => renderBankItemCard(r, false)).join('')}</div>
          </div>
        </section>
      `);
    }

    return parts.join('');
  }

  function getPlannerBankData() {
    const stats = computeCreditStats();
    const pStatus = getPlacementStatus();
    const compSet = new Set(STATE.completedIds);
    const progSet = new Set(STATE.inProgressIds);
    const satisfied = new Set([...compSet, ...progSet]);
    const scheduledIds = new Set(STATE.plannedItems.filter((x) => x.type === 'course').map((x) => x.id));
    const plannedCounts = countPlannedByType(STATE.plannedItems);

    const uniRemainingToAdd = Math.max(0, DATA.genericSlots.universityRequirement.count - STATE.uniCompleted - STATE.uniInProgress - plannedCounts.uni);
    const elecRemainingToAdd = Math.max(0, DATA.genericSlots.majorElective.count - STATE.elecCompleted - STATE.elecInProgress - plannedCounts.elec);
    const remCompAvail = (pStatus.computerNeedsSchedule && plannedCounts.rem_comp === 0) ? 1 : 0;
    const remArAvail = Math.max(0, pStatus.arRemaining - plannedCounts.rem_ar);
    const remEnAvail = Math.max(0, pStatus.engRemaining - plannedCounts.rem_en);

    const supportBankItems = [];
    if (remCompAvail > 0) supportBankItems.push({ type: 'rem_comp', remaining: remCompAvail, meta: getSupportMeta('rem_comp') });
    if (remArAvail > 0) supportBankItems.push({ type: 'rem_ar', remaining: remArAvail, meta: getSupportMeta('rem_ar') });
    if (remEnAvail > 0) supportBankItems.push({ type: 'rem_en', remaining: remEnAvail, meta: getSupportMeta('rem_en') });
    if (uniRemainingToAdd > 0) supportBankItems.push({ type: 'uni', remaining: uniRemainingToAdd, meta: getSupportMeta('uni') });
    if (elecRemainingToAdd > 0) supportBankItems.push({ type: 'elec', remaining: elecRemainingToAdd, meta: getSupportMeta('elec') });

    const allRemaining = DATA.courses
      .map((c) => {
        const eff = getEffectiveCourse(c.id);
        const elig = checkCourseEligibility(c.id, {
          planId: STATE.planId,
          completedSet: compSet,
          inProgressSet: progSet,
          projectedCredits: stats.totalProjected,
          computerCleared: pStatus.computerCleared,
          termType: STATE.targetTerm,
          scheduledSet: scheduledIds,
          allowCoreqWithEligible: true
        });
        const remDown = getRemainingDownstreamCount(c.id, satisfied);
        return { eff, elig, remDown };
      })
      .filter(({ eff }) => !satisfied.has(eff.canonicalId) && !scheduledIds.has(eff.canonicalId));

    const bankAvailable = allRemaining.filter((r) => r.elig.status === 'available' && !r.eff.deferrable);
    const bankDeferrable = allRemaining.filter((r) => r.elig.status === 'available' && r.eff.deferrable);
    const bankLocked = allRemaining.filter((r) => r.elig.status === 'locked');

    return {
      bankAvailable,
      supportBankItems,
      bankDeferrable,
      bankLocked,
      uniRemainingToAdd,
      elecRemainingToAdd,
      remCompAvail,
      remArAvail,
      remEnAvail,
      satisfied
    };
  }

  function renderPlannerTab() {
    const container = document.getElementById('panel-planner');
    // Auto-generate if empty OR if only generic/support slots remain while eligible major courses exist (when not customized)
    if (!STATE.hasCustomizedSchedule) {
      const hasPlannedCourse = STATE.plannedItems.some((x) => x.type === 'course');
      const needsInitial = STATE.plannedItems.length === 0;
      let needsMajorRefill = false;
      if (!needsInitial && !hasPlannedCourse) {
        const preCompSet = new Set(STATE.completedIds);
        const preProgSet = new Set(STATE.inProgressIds);
        const preStats = computeCreditStats();
        const prePStatus = getPlacementStatus();
        const targetNow = getCreditTargetRange(STATE.targetTerm, STATE.summerIntent);
        const hardThreshold = DATA.recommendationRules.hardThreshold;
        needsMajorRefill = DATA.courses.some((c) => {
          if (preCompSet.has(c.id) || preProgSet.has(c.id)) return false;
          const eff = getEffectiveCourse(c.id);
          if (!eff || eff.difficulty >= hardThreshold && targetNow.maxHard === 0) return false;
          const el = checkCourseEligibility(c.id, {
            planId: STATE.planId,
            completedSet: preCompSet,
            inProgressSet: preProgSet,
            projectedCredits: preStats.totalProjected,
            computerCleared: prePStatus.computerCleared,
            termType: STATE.targetTerm,
            allowCoreqWithEligible: true
          });
          return el.status === 'available';
        });
      }
      if (needsInitial || needsMajorRefill) {
        applyAutoRecommendation(true);
      }
    }

    const evalRes = evaluateScheduleAlerts();
    const {
      bankAvailable,
      supportBankItems,
      bankDeferrable,
      bankLocked,
      satisfied
    } = getPlannerBankData();

    // Alerts HTML (all original alerts preserved verbatim)
    const alertsHtml = evalRes.alerts.map((a) => `
      <div class="alert-item alert-${a.level}">
        <span class="alert-icon" aria-hidden="true">${a.icon}</span>
        <div><strong>${escapeHtml(a.title)}:</strong> ${escapeHtml(a.text)}</div>
      </div>
    `).join('');

    // Simplified Scheduled Course Cards
    const scheduledHtml = STATE.plannedItems.length === 0
      ? `<div class="empty-state"><strong>الجدول فارغ حالياً.</strong>اضغط «+ إضافة مادة» أو افتح «أدوات الجدول» لإعادة التوليد التلقائي.</div>`
      : STATE.plannedItems.map((it) => {
        if (it.type !== 'course') {
          const sm = getSupportMeta(it.type);
          if (!sm) return '';
          const isRem = !sm.countsToward165;
          const displayCode = formatSupportDisplayCode(sm.code);
          const singleBadge = isRem ? `<span class="badge badge-defer">خارج 165</span>` : '';
          return `
            <div class="plan-item-card plan-item-compact ${isRem ? 'is-remedial-item' : 'is-generic'}" draggable="true" data-drag-kind="planned" data-uid="${escapeHtml(it.uid)}">
              <div class="plan-item-main">
                <div class="plan-item-title-row">
                  <h4 class="plan-item-title">${escapeHtml(sm.title)}</h4>
                  ${singleBadge}
                </div>
                <div class="plan-item-subline">
                  <span class="course-code">${escapeHtml(displayCode)}</span>
                  <span class="subline-dot">·</span>
                  <span>${isRem ? '3 استدراكي' : '3 ساعات'}</span>
                  <span class="subline-dot">·</span>
                  <span class="diff-inline easy">صعوبة <span class="ltr-num">${sm.difficulty}/5</span></span>
                </div>
              </div>
              <div class="plan-item-actions">
                <button type="button" class="btn btn-xs btn-danger-outline" data-action="remove-plan-item" data-uid="${escapeHtml(it.uid)}" aria-label="إزالة ${escapeHtml(sm.title)}">× إزالة</button>
              </div>
            </div>
          `;
        }
        const eff = getEffectiveCourse(it.id);
        if (!eff) return '';
        const diff = getDifficultyInfo(eff.difficulty);
        const remDown = getRemainingDownstreamCount(eff.canonicalId, satisfied);
        const isHard = eff.difficulty >= DATA.recommendationRules.hardThreshold;
        const isBN = remDown >= 4;
        // At most ONE badge when needed (no duplicate reason line)
        const singleBadge = isBN
          ? `<span class="badge badge-bottleneck">يفتح ${remDown} مواد</span>`
          : eff.regularSemOnly
            ? `<span class="badge badge-danger">فصل عادي فقط</span>`
            : eff.deferrable
              ? `<span class="badge badge-defer">قابلة للتأجيل</span>`
              : '';
        return `
          <div class="plan-item-card plan-item-compact ${isHard ? 'is-hard' : ''} ${eff.deferrable ? 'is-deferrable' : ''} ${STATE.transferMode && isBN ? 'transfer-highlight' : ''}" draggable="true" data-drag-kind="planned" data-uid="${escapeHtml(it.uid)}" data-id="${escapeHtml(eff.canonicalId)}">
            <div class="plan-item-main">
              <div class="plan-item-title-row">
                <h4 class="plan-item-title">${escapeHtml(eff.name)}${eff.hasImplicitLab ? ` <small class="muted-text" style="font-weight:600; font-size:0.78em;">(لاب ضمني 0 س)</small>` : ''}</h4>
                ${singleBadge}
              </div>
              <div class="plan-item-subline">
                <span class="course-code">${escapeHtml(eff.displayId)}</span>
                <span class="subline-dot">·</span>
                <span>${formatCreditsWord(eff.credits)}</span>
                <span class="subline-dot">·</span>
                <span class="diff-inline ${diff.cls}">صعوبة <span class="ltr-num">${eff.difficulty}/5</span></span>
              </div>
            </div>
            <div class="plan-item-actions">
              <button type="button" class="btn btn-xs btn-ghost" data-action="inspect-course" data-id="${escapeHtml(eff.canonicalId)}" title="تفاصيل المادة">تفاصيل</button>
              <button type="button" class="btn btn-xs btn-danger-outline" data-action="remove-plan-item" data-uid="${escapeHtml(it.uid)}" aria-label="إزالة ${escapeHtml(eff.name)}">× إزالة</button>
            </div>
          </div>
        `;
      }).join('');

    // Single balance verdict color & label
    const hasDangerAlert = evalRes.alerts.some((a) => a.level === 'danger');
    const hasWarnAlert = evalRes.alerts.some((a) => a.level === 'warn');
    let verdictCls = 'verdict-neutral';
    let verdictText = 'قيد البناء';
    if (STATE.plannedItems.length === 0) {
      verdictCls = 'verdict-neutral';
      verdictText = 'فارغ';
    } else if (hasDangerAlert || evalRes.hardCount > evalRes.target.maxHard || evalRes.totalLoad > evalRes.target.max) {
      verdictCls = 'verdict-danger';
      verdictText = 'يحتاج تعديلاً';
    } else if (hasWarnAlert || evalRes.avgDiff >= 3.6) {
      verdictCls = 'verdict-warn';
      verdictText = 'تنبيه توازن';
    } else if (evalRes.totalLoad >= evalRes.target.min) {
      verdictCls = 'verdict-good';
      verdictText = 'متوازن';
    } else {
      verdictCls = 'verdict-neutral';
      verdictText = 'دون المستهدف';
    }

    const bankBodyHtml = buildPlannerBankBodyHtml(bankAvailable, supportBankItems, bankDeferrable, bankLocked);

    // Multi-semester roadmap
    let roadmapHtml = '';
    if (UI.showRoadmap) {
      const terms = simulateRoadmap();
      const regularCount = terms.filter((t) => t.termType !== 'summer').length;
      const summerCount = terms.filter((t) => t.termType === 'summer').length;
      roadmapHtml = `
        <div class="roadmap-grid">
          ${terms.map((t) => `
            <article class="roadmap-sem-card ${t.termType === 'summer' ? 'is-summer' : ''}">
              <div class="roadmap-sem-head">
                <strong style="font-size:0.88rem;">${escapeHtml(t.label)}</strong>
                <span class="badge badge-available">${t.credits} س</span>
              </div>
              <ul class="roadmap-sem-list">
                ${t.items.map((x) => `
                  <li>
                    <span>${escapeHtml(x.label)}${x.hasImplicitLab ? ` <small class="muted-text">(لاب ضمني 0 س)</small>` : ''}</span>
                    <span class="ltr-num muted-text">${x.credits}س</span>
                  </li>
                `).join('')}
              </ul>
            </article>
          `).join('')}
        </div>
        <p class="roadmap-note">
          📌 عدد الفصول المتوقعة للتخرج: <strong>${terms.length}</strong> فصول
          (${regularCount} عادي${summerCount > 0 ? ` + ${summerCount} صيفي` : ''}).
          هذه الخارطة تقريبية وقد تختلف فعلياً حسب توافر الشعب ومواعيد التسجيل.
        </p>
      `;
    }

    const totalAddableCount = bankAvailable.length + supportBankItems.length + bankDeferrable.length;

    container.innerHTML = `
      <!-- 1. Term Switcher (scrolls naturally, NOT sticky) -->
      <div class="planner-top-row">
        <div class="planner-term-tabs" role="group" aria-label="نوع الفصل للتخطيط">
          <button type="button" class="term-pill ${STATE.targetTerm === 'regular_1' ? 'active' : ''}" data-action="planner-set-term" data-term="regular_1">فصل أول (عادي)</button>
          <button type="button" class="term-pill ${STATE.targetTerm === 'regular_2' ? 'active' : ''}" data-action="planner-set-term" data-term="regular_2">فصل ثانٍ (عادي)</button>
          <button type="button" class="term-pill ${STATE.targetTerm === 'summer' ? 'active' : ''}" data-action="planner-set-term" data-term="summer">فصل صيفي</button>
        </div>

        <!-- 6. Tools dropdown / collapsible section -->
        <div class="planner-tools-wrap">
          <button type="button" class="btn btn-sm btn-secondary planner-tools-btn" data-action="toggle-planner-tools" aria-expanded="${UI.toolsOpen ? 'true' : 'false'}">
            أدوات الجدول
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
          </button>
          <div class="planner-tools-menu" ${UI.toolsOpen ? '' : 'hidden'}>
            <button type="button" class="planner-tool-item" data-action="fill-remaining-plan">
              <strong>+ إكمال المتبقي تلقائياً</strong>
              <span>يضيف مواد مقترحة لملء الساعات المتبقية مع الاحتفاظ بموادك الحالية وتعديلاتك اليدوية.</span>
            </button>
            <button type="button" class="planner-tool-item" data-action="regenerate-plan">
              <strong>↻ إعادة التوليد التلقائي</strong>
              <span>يعيد بناء الجدول كاملاً من الصفر حسب أولويات الخطة، مما يستبدل أي تعديلات يدوية.</span>
            </button>
          </div>
        </div>
      </div>

      <!-- 2. Single Compact Sticky Summary Bar -->
      <div class="planner-sticky-summary ${verdictCls}">
        <div class="summary-bar-main">
          <div class="summary-metrics">
            <div class="summary-metric">
              <span class="summary-metric-label">الساعات</span>
              <strong class="summary-metric-val ltr-num">${evalRes.totalCredits}${evalRes.remedialCredits > 0 ? `+${evalRes.remedialCredits}` : ''}<small>/${evalRes.target.min}–${evalRes.target.max}</small></strong>
            </div>
            <span class="summary-sep" aria-hidden="true"></span>
            <div class="summary-metric">
              <span class="summary-metric-label">الصعوبة</span>
              <strong class="summary-metric-val ltr-num">${evalRes.avgDiff}<small>/5</small></strong>
            </div>
            <span class="summary-sep" aria-hidden="true"></span>
            <div class="summary-metric">
              <span class="summary-metric-label">صعبة (4–5)</span>
              <strong class="summary-metric-val ltr-num">${evalRes.hardCount}<small>/${evalRes.target.maxHard}</small></strong>
            </div>
          </div>

          <div class="summary-bar-end">
            <span class="summary-verdict-pill ${verdictCls}">${verdictText}</span>
            <button type="button" class="summary-details-toggle" data-action="toggle-summary-details" aria-expanded="${UI.summaryDetailsOpen ? 'true' : 'false'}" aria-label="تفاصيل إضافية عن الجدول">
              <span>تفاصيل</span>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
            </button>
          </div>
        </div>

        <div class="summary-details-panel" ${UI.summaryDetailsOpen ? '' : 'hidden'}>
          <div class="summary-detail-item">
            <strong>المواد التي سيفتحها: <span class="ltr-num">${evalRes.unlockedCount}</span></strong>
            <span>عدد المواد اللاحقة في الخطة التي تعتمد (بشكل مباشر أو غير مباشر) على إنهاء المواد الموجودة في هذا الجدول.</span>
          </div>
          <div class="summary-detail-item-inline">
            <span>مساندة/استدراكي: <strong class="ltr-num">${evalRes.supportCount}</strong></span>
            <span>النطاق المستهدف: <strong class="ltr-num">${evalRes.target.min}–${evalRes.target.max}</strong> ساعة</span>
            <span>حد الصعوبة 4–5: <strong class="ltr-num">${evalRes.target.maxHard}</strong></span>
          </div>
        </div>
      </div>

      <!-- 3. Alerts directly below sticky summary -->
      ${alertsHtml ? `<div class="alerts-stack" aria-live="polite">${alertsHtml}</div>` : ''}

      <!-- 4. Main Full-Width Schedule Card -->
      <div class="card planner-main-card">
        <div class="planner-card-head">
          <div class="planner-card-head-title">
            <h3 class="card-title" style="margin:0;">📅 جدولك المقترح — ${getTermDisplayLabel(STATE.targetTerm)}</h3>
            <span class="badge badge-available">${STATE.plannedItems.length} مواد/خانات</span>
          </div>
          <button type="button" class="btn btn-sm btn-primary" data-action="open-bank-drawer">+ إضافة مادة <span class="bank-btn-count ltr-num">(${totalAddableCount})</span></button>
        </div>

        <div class="drop-zone planner-drop-zone" id="dropzone-planned" data-dropzone="planned">
          ${scheduledHtml}
        </div>

        <!-- 6. Neutral Commit Button at bottom of schedule -->
        <div class="planner-commit-bar">
          <button type="button" class="btn btn-secondary btn-commit-neutral" data-action="commit-plan-in-progress" ${STATE.plannedItems.length === 0 ? 'disabled' : ''}>اعتماد كمسجّل حالياً</button>
        </div>
      </div>

      <!-- Multi-semester Roadmap -->
      <div class="card roadmap-section">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;">
          <div>
            <h3 class="card-title" style="margin:0;">🧭 خارطة الفصول القادمة حتى التخرج</h3>
            <p class="muted-text">محاكاة تلقائية باستخدام نفس المحرك مع احترام الصيفي والحد الأقصى للصعوبة ومشاريع التخرج.</p>
          </div>
          <button type="button" class="btn btn-secondary" data-action="toggle-roadmap">
            ${UI.showRoadmap ? 'إخفاء الخارطة' : 'عرض خارطة الفصول حتى التخرج'}
          </button>
        </div>
        ${roadmapHtml}
      </div>

      <!-- 5. Course Bank Drawer / Modal -->
      <div class="bank-drawer-backdrop ${UI.bankOpen ? 'is-open' : ''}" id="bank-drawer-backdrop" ${UI.bankOpen ? '' : 'hidden'} data-action="close-bank-drawer"></div>
      <aside class="bank-drawer ${UI.bankOpen ? 'is-open' : ''}" id="bank-drawer" role="dialog" aria-modal="true" aria-label="بنك المواد" ${UI.bankOpen ? '' : 'hidden'}>
        <div class="bank-drawer-header">
          <div>
            <h3 class="bank-drawer-title">إضافة مادة من البنك</h3>
            <p class="muted-text" style="font-size:0.78rem; margin:2px 0 0;">المواد القابلة للإضافة مجمّعة أولاً، والمغلقة مطوية بالأسفل.</p>
          </div>
          <button type="button" class="bank-drawer-close" data-action="close-bank-drawer" aria-label="إغلاق بنك المواد">×</button>
        </div>

        <div class="bank-drawer-controls">
          <div class="bank-filter-tabs">
            <button type="button" class="mini-tab ${UI.bankFilter === 'all_addable' ? 'active' : ''}" data-action="set-bank-filter" data-filter="all_addable">الكل</button>
            <button type="button" class="mini-tab ${UI.bankFilter === 'available' ? 'active' : ''}" data-action="set-bank-filter" data-filter="available">متاحة (${bankAvailable.length})</button>
            <button type="button" class="mini-tab ${UI.bankFilter === 'support' ? 'active' : ''}" data-action="set-bank-filter" data-filter="support">المتطلبات والاستدراكي (${supportBankItems.length})</button>
            <button type="button" class="mini-tab ${UI.bankFilter === 'deferrable' ? 'active' : ''}" data-action="set-bank-filter" data-filter="deferrable">قابلة للتأجيل (${bankDeferrable.length})</button>
            <button type="button" class="mini-tab ${UI.bankFilter === 'locked' ? 'active' : ''}" data-action="set-bank-filter" data-filter="locked">مغلقة / محظورة (${bankLocked.length})</button>
          </div>
          <input type="search" id="bank-search" class="form-input" placeholder="ابحث باسم المادة أو الرقم أو altId..." value="${escapeHtml(UI.bankSearch)}" autocomplete="off" />
        </div>

        <div class="bank-drawer-body drop-zone" id="dropzone-bank" data-dropzone="bank">
          ${bankBodyHtml}
        </div>
      </aside>
    `;

    updateStickyHeaderOffset();
    bindDragAndDrop();
  }

  function bindDragAndDrop() {
    let draggedPayload = null;
    document.querySelectorAll('.plan-item-card[draggable="true"]').forEach((card) => {
      card.addEventListener('dragstart', (e) => {
        draggedPayload = {
          kind: card.dataset.dragKind,
          uid: card.dataset.uid || null,
          id: card.dataset.id || null,
          supportType: card.dataset.supportType || null
        };
        card.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', JSON.stringify(draggedPayload));
      });
      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        document.querySelectorAll('.drop-zone').forEach((z) => z.classList.remove('drag-over'));
      });
    });

    document.querySelectorAll('.drop-zone').forEach((zone) => {
      zone.addEventListener('dragover', (e) => {
        e.preventDefault();
        zone.classList.add('drag-over');
      });
      zone.addEventListener('dragleave', () => {
        zone.classList.remove('drag-over');
      });
      zone.addEventListener('drop', (e) => {
        e.preventDefault();
        zone.classList.remove('drag-over');
        let payload = draggedPayload;
        try {
          const parsed = JSON.parse(e.dataTransfer.getData('text/plain'));
          if (parsed && parsed.kind) payload = parsed;
        } catch (_) {}
        if (!payload) return;

        const targetZone = zone.dataset.dropzone;
        if (targetZone === 'planned' && payload.kind === 'bank' && payload.id) {
          addCourseToSchedule(payload.id);
        } else if (targetZone === 'planned' && payload.kind === 'bank-support' && payload.supportType) {
          addSupportItemToSchedule(payload.supportType);
        } else if (targetZone === 'bank' && payload.kind === 'planned' && payload.uid) {
          removeItemFromSchedule(payload.uid);
        }
      });
    });
  }

  function addCourseToSchedule(canonicalId) {
    const eff = getEffectiveCourse(canonicalId);
    if (!eff) return;

    if (STATE.targetTerm === 'summer' && eff.regularSemOnly) {
      showToast(DATA.recommendationRules.warnings.projectSummerBlock, 'error');
      return;
    }

    if (STATE.plannedItems.some((x) => x.type === 'course' && x.id === canonicalId)) return;

    const compSet = new Set(STATE.completedIds);
    const progSet = new Set(STATE.inProgressIds);
    const stats = computeCreditStats();
    const pStatus = getPlacementStatus();
    const scheduledIds = new Set(STATE.plannedItems.filter((x) => x.type === 'course').map((x) => x.id));
    scheduledIds.add(canonicalId);

    const elig = checkCourseEligibility(canonicalId, {
      planId: STATE.planId,
      completedSet: compSet,
      inProgressSet: progSet,
      projectedCredits: stats.totalProjected,
      computerCleared: pStatus.computerCleared,
      termType: STATE.targetTerm,
      scheduledSet: scheduledIds
    });

    if (elig.status === 'locked') {
      showToast(`لا يمكن إضافة ${eff.name}: ${elig.reasons[0]}`, 'warn');
      return;
    }

    STATE.plannedItems.push({
      type: 'course',
      id: canonicalId,
      uid: uid(),
      reason: eff.deferrable ? DATA.recommendationRules.warnings.deferrableNotice : 'أُضيفت يدوياً بواسطتك.'
    });
    STATE.hasCustomizedSchedule = true;
    saveState();
    renderPlannerTab();

    // Instant contextual toast
    const hardThreshold = DATA.recommendationRules.hardThreshold;
    const hardNow = STATE.plannedItems.filter((x) => x.type === 'course' && (getEffectiveCourse(x.id)?.difficulty || 0) >= hardThreshold).length;
    const hasTrainingNow = STATE.plannedItems.some((x) => x.type === 'course' && x.id === TRAINING_ID);
    const hasInvalidWithTraining = hasTrainingNow && STATE.plannedItems.some((x) => !(x.type === 'course' && (x.id === TRAINING_ID || x.id === PROJ2_ID)));
    if (hasInvalidWithTraining) {
      showToast('⚠️ تحذير: يُمنع دمج التدريب الميداني (0956500) مع أي مادة أخرى غير مشروع تخرج 2 (0976599).', 'warn');
    } else if (STATE.targetTerm === 'summer' && eff.difficulty >= hardThreshold) {
      showToast(`⚠️ تنبيه: ${eff.name} مادة صعبة في الفصل الصيفي!`, 'warn');
    } else if (STATE.targetTerm !== 'summer' && hardNow >= 2 && eff.difficulty >= hardThreshold) {
      showToast(`⚠️ تحذير: جمعت ${hardNow} مواد من تصنيف الصعوبة 4–5!`, 'warn');
    } else if (canonicalId === TRAINING_ID) {
      showToast(`ℹ️ ${TRAINING_TIMING_NOTE}`, 'info');
    } else if (eff.deferrable) {
      showToast(`ℹ️ ${eff.name} مادة قابلة للتأجيل.`, 'info');
    } else {
      showToast(`تمت إضافة «${eff.name}» للجدول.`, 'success');
    }
  }

  function addSupportItemToSchedule(kind) {
    const sm = getSupportMeta(kind);
    if (!sm) return;
    const pStatus = getPlacementStatus();
    const plannedCounts = countPlannedByType(STATE.plannedItems);

    if (kind === 'uni') {
      const rem = DATA.genericSlots.universityRequirement.count - STATE.uniCompleted - STATE.uniInProgress - plannedCounts.uni;
      if (rem <= 0) { showToast('تم استيفاء جميع متطلبات الجامعة المتبقية.', 'info'); return; }
    } else if (kind === 'elec') {
      const rem = DATA.genericSlots.majorElective.count - STATE.elecCompleted - STATE.elecInProgress - plannedCounts.elec;
      if (rem <= 0) { showToast('تم استيفاء جميع مواد اختياري التخصص المتبقية.', 'info'); return; }
    } else if (kind === 'rem_comp') {
      if (!pStatus.computerNeedsSchedule || plannedCounts.rem_comp > 0) {
        showToast('مادة أساسيات الحاسوب (1932099) منجزة أو مضافة بالفعل.', 'info');
        return;
      }
    } else if (kind === 'rem_ar') {
      if (pStatus.arRemaining - plannedCounts.rem_ar <= 0) {
        showToast('لا توجد مواد عربية استدراكية متبقية لإضافتها.', 'info');
        return;
      }
    } else if (kind === 'rem_en') {
      if (pStatus.engRemaining - plannedCounts.rem_en <= 0) {
        showToast('لا توجد مواد إنجليزية استدراكية متبقية لإضافتها.', 'info');
        return;
      }
    }

    STATE.plannedItems.push({
      type: kind,
      uid: uid(),
      reason: `${sm.note} (أُضيفت يدوياً)`
    });
    STATE.hasCustomizedSchedule = true;
    saveState();
    renderPlannerTab();
    showToast(`تمت إضافة «${sm.title}» للجدول.`, 'success');
  }

  function removeItemFromSchedule(itemUid) {
    const idx = STATE.plannedItems.findIndex((x) => x.uid === itemUid);
    if (idx === -1) return;
    const [removed] = STATE.plannedItems.splice(idx, 1);
    STATE.hasCustomizedSchedule = true;
    saveState();
    renderPlannerTab();

    if (removed.type === 'course') {
      const eff = getEffectiveCourse(removed.id);
      const satisfied = new Set([...STATE.completedIds, ...STATE.inProgressIds]);
      const remDown = getRemainingDownstreamCount(removed.id, satisfied);
      if (STATE.recommendedBaselineIds.includes(removed.id) && remDown >= 3) {
        showToast(`⚠️ حذف «${eff.name}» قد يؤخر فتح ${remDown} مواد لاحقة!`, 'warn');
      } else {
        showToast(`تمت إزالة «${eff.name}».`, 'info');
      }
    } else {
      const sm = getSupportMeta(removed.type);
      showToast(`تمت إزالة «${sm ? sm.title : 'الخانة'}».`, 'info');
    }
  }

  // ---- TAB 4: INTERACTIVE TREE ----
  function renderTreeTab() {
    const container = document.getElementById('panel-tree');
    const compSet = new Set(STATE.completedIds);
    const progSet = new Set(STATE.inProgressIds);
    const satisfied = new Set([...compSet, ...progSet]);
    const stats = computeCreditStats();
    const pStatus = getPlacementStatus();

    const selected = UI.treeSelectedId;
    const upSet = selected ? (ALL_UPSTREAM.get(selected) || new Set()) : new Set();
    const downSet = selected ? (ALL_DOWNSTREAM.get(selected) || new Set()) : new Set();
    const searchQ = UI.treeSearch.trim().toLowerCase();

    const colsHtml = TERM_ORDER.map((termKey) => {
      const coursesInTerm = DATA.courses.filter((c) => (getEffectiveCourse(c.id)?.suggested || c.suggested) === termKey);
      let extraNodeHtml = '';
      if (termKey === 'Y1S1' && pStatus.needsComputerRemedial && !pStatus.computerCleared) {
        const isRemSel = selected === '1932099';
        extraNodeHtml = `
          <button type="button" class="tree-node is-remedial ${isRemSel ? 'path-selected' : ''}" data-tree-id="1932099" data-action="select-tree-node">
            <div class="tree-node-code"><span>1932099</span><span>استدراكي</span></div>
            <div class="tree-node-name">أساسيات الحاسوب</div>
            <div class="tree-node-foot"><span>خارج 165</span><span>يفتح 0907101</span></div>
          </button>
        `;
      }

      const nodesHtml = coursesInTerm.map((c) => {
        const eff = getEffectiveCourse(c.id);
        const elig = checkCourseEligibility(c.id, {
          planId: STATE.planId,
          completedSet: compSet,
          inProgressSet: progSet,
          projectedCredits: stats.totalProjected,
          computerCleared: pStatus.computerCleared,
          termType: 'regular_1',
          allowCoreqWithEligible: true
        });
        const remDown = getRemainingDownstreamCount(c.id, satisfied);
        const isBN = remDown >= 4 && !compSet.has(c.id);

        let pathCls = '';
        if (selected) {
          if (selected === c.id) pathCls = 'path-selected';
          else if (upSet.has(c.id)) pathCls = 'path-upstream';
          else if (downSet.has(c.id) || (selected === '1932099' && c.id === '0907101')) pathCls = 'path-downstream';
          else pathCls = 'path-dimmed';
        } else if (searchQ) {
          const hay = [eff.name, eff.displayId, eff.canonicalId, ...eff.otherIds].join(' ').toLowerCase();
          if (!hay.includes(searchQ)) pathCls = 'path-dimmed';
          else pathCls = 'path-selected';
        }

        return `
          <button type="button" class="tree-node status-${elig.status} ${eff.deferrable ? 'is-deferrable' : ''} ${STATE.transferMode && isBN ? 'transfer-bottleneck' : ''} ${pathCls}" data-tree-id="${eff.canonicalId}" data-action="select-tree-node" aria-pressed="${selected === c.id}">
            <div class="tree-node-code">
              <span>${escapeHtml(eff.displayId)}</span>
              <span>${eff.credits}س</span>
            </div>
            <div class="tree-node-name">${escapeHtml(eff.name)}</div>
            <div class="tree-node-foot">
              <span>ص ${eff.difficulty}</span>
              ${eff.deferrable ? '<span>مؤجّلة</span>' : (isBN ? `<span style="color:var(--status-bottleneck);">يفتح ${remDown}</span>` : (remDown > 0 ? `<span>← ${remDown}</span>` : '<span>نهائية</span>'))}
            </div>
          </button>
        `;
      }).join('');

      return `
        <div class="tree-col">
          <div class="tree-col-header ${termKey === 'Y4Su' ? 'summer-col' : ''}">${TERM_LABELS[termKey]}</div>
          ${extraNodeHtml}
          ${nodesHtml}
        </div>
      `;
    }).join('');

    container.innerHTML = `
      <div class="section-head">
        <div>
          <h2 class="section-title">الخطة الشجرية التفاعلية</h2>
          <p class="section-sub">اضغط على أي مادة لتمييز مسارها الكامل (المتطلبات السابقة بالبرتقالي والمواد التي تفتحها بالبنفسجي).</p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <input type="search" id="tree-search" class="form-input" placeholder="ابحث بالشجرة..." value="${escapeHtml(UI.treeSearch)}" style="width:190px; min-height:36px;" />
          <button type="button" class="btn btn-sm btn-secondary" data-action="toggle-tree-compact">${UI.treeCompact ? 'عرض مريح' : 'عرض مضغوط'}</button>
          ${selected ? `<button type="button" class="btn btn-sm btn-ghost" data-action="clear-tree-selection">إلغاء التحديد</button>` : ''}
        </div>
      </div>

      <div class="tree-toolbar">
        <div class="tree-legend">
          <span class="legend-item"><span class="legend-dot done"></span> منجز</span>
          <span class="legend-item"><span class="legend-dot progress"></span> مسجل حالياً</span>
          <span class="legend-item"><span class="legend-dot available"></span> متاح الآن</span>
          <span class="legend-item"><span class="legend-dot locked"></span> مغلق</span>
          <span class="legend-item"><span class="legend-dot defer"></span> قابل للتأجيل</span>
          <span class="legend-item"><span class="legend-dot upstream"></span> متطلب سابق</span>
          <span class="legend-item"><span class="legend-dot downstream"></span> يفتح لاحقاً</span>
        </div>
      </div>

      <div class="tree-layout">
        <div class="tree-scroll-container" id="tree-scroll">
          <div class="tree-canvas ${UI.treeCompact ? 'compact' : ''}" id="tree-canvas">
            <svg class="tree-svg-layer" id="tree-svg" aria-hidden="true"></svg>
            ${colsHtml}
          </div>
        </div>

        <aside class="tree-inspector" id="tree-inspector">
          ${renderCourseInspectorHtml(selected)}
        </aside>
      </div>
    `;
  }

  function renderCourseInspectorHtml(canonicalId) {
    if (!canonicalId) {
      return `
        <h3 class="card-title">🔍 مستكشف المسار</h3>
        <p class="muted-text">اضغط على أي مادة في الشجرة لعرض تفاصيلها، متطلباتها السابقة والمتزامنة، وكل المواد التي تفتحها لاحقاً.</p>
        <hr class="divider" />
        <p class="muted-text"><strong>نصيحة:</strong> فعّل «وضع الطلاب المحوّلين» من الإعدادات لإبراز مواد عنق الزجاجة تلقائياً.</p>
      `;
    }
    if (canonicalId === '1932099') {
      const st = STATE.remedialDone.computer;
      return `
        <span class="course-code">1932099 · استدراكي</span>
        <h3 class="card-title" style="margin-top:4px;">أساسيات الحاسوب</h3>
        <p class="muted-text">مادة استدراكية خارج الـ 165 ساعة تُشترط لمن لم ينجح في امتحان تصنيف الحاسوب (1902098) لفك قفل <strong>المهارات الحاسوبية للمهندسين (0907101)</strong>.</p>
        <div style="margin-top:14px;">
          <button type="button" class="btn btn-primary btn-block" data-action="cycle-remedial-computer">
            ${st === 'completed' ? '✅ تم الإنهاء (تغيير الحالة)' : 'تحديد كمنجزة لفتح 0907101'}
          </button>
        </div>
      `;
    }

    const eff = getEffectiveCourse(canonicalId);
    if (!eff) return '';
    const compSet = new Set(STATE.completedIds);
    const progSet = new Set(STATE.inProgressIds);
    const satisfied = new Set([...compSet, ...progSet]);
    const stats = computeCreditStats();
    const pStatus = getPlacementStatus();
    const elig = checkCourseEligibility(canonicalId, {
      planId: STATE.planId,
      completedSet: compSet,
      inProgressSet: progSet,
      projectedCredits: stats.totalProjected,
      computerCleared: pStatus.computerCleared,
      termType: STATE.targetTerm,
      allowCoreqWithEligible: true
    });
    const diff = getDifficultyInfo(eff.difficulty);
    const isComp = compSet.has(canonicalId);
    const isProg = progSet.has(canonicalId);
    const isInPlan = STATE.plannedItems.some((x) => x.type === 'course' && x.id === canonicalId);
    const prereqs = [...(eff.prereqs || []), ...(eff.coreqsOrPrereqs || [])].map(canonicalizeId);
    const directs = [...(DIRECT_DEPENDENTS.get(canonicalId) || [])];
    const totalDown = ALL_DOWNSTREAM.get(canonicalId)?.size || 0;
    const remDown = getRemainingDownstreamCount(canonicalId, satisfied);

    return `
      <span class="course-code">${escapeHtml(eff.displayId)}${eff.otherIds.length ? ` (بديل: ${escapeHtml(eff.otherIds.join('/'))})` : ''}</span>
      <h3 class="card-title" style="margin-top:4px; margin-bottom:8px;">${escapeHtml(eff.name)}</h3>
      <div class="course-meta" style="margin-bottom:10px;">
        <span class="badge badge-neutral">${formatCreditsWord(eff.credits)}</span>
        <span class="diff-badge ${diff.cls}">صعوبة <span class="ltr-num">${eff.difficulty}/5</span></span>
        <span class="badge badge-neutral">${TERM_LABELS[eff.suggested] || ''}</span>
        ${eff.hasImplicitLab ? `<span class="badge badge-neutral">لاب ضمني (0 ساعة) بنفس الفصل</span>` : ''}
        ${eff.deferrable ? `<span class="badge badge-defer">قابلة للتأجيل</span>` : ''}
        ${eff.regularSemOnly ? `<span class="badge badge-danger">عادي فقط</span>` : ''}
      </div>

      ${eff.minCredits > 0 ? `<p class="course-note" style="margin-bottom:8px;">📌 يشترط إنهاء <strong>${eff.minCredits} ساعة</strong> معتمدة.</p>` : ''}
      ${eff.note ? `<p class="course-note" style="margin-bottom:8px;">💡 ${escapeHtml(eff.note)}</p>` : ''}
      ${elig.status === 'locked' ? `<p class="course-note" style="margin-bottom:8px; color:var(--status-danger);">🔒 ${escapeHtml(elig.reasons.join(' | '))}</p>` : ''}

      <hr class="divider" />
      <div>
        <strong style="font-size:0.82rem;">المتطلبات السابقة / المتزامنة (${prereqs.length}):</strong>
        <div class="inspector-chip-list">
          ${prereqs.length === 0 ? `<span class="muted-text" style="font-size:0.8rem;">لا يوجد</span>` : prereqs.map((pid) => {
            const pc = getEffectiveCourse(pid);
            return `<button type="button" class="chip-btn" data-action="select-tree-node" data-tree-id="${pid}">${escapeHtml(pc?.name || pid)}</button>`;
          }).join('')}
        </div>
      </div>

      <div style="margin-top:12px;">
        <strong style="font-size:0.82rem;">تفتح مباشرة (${directs.length}) · إجمالي المسار (${totalDown}، متبقية ${remDown}):</strong>
        <div class="inspector-chip-list">
          ${directs.length === 0 ? `<span class="muted-text" style="font-size:0.8rem;">مادة نهائية</span>` : directs.map((did) => {
            const dc = getEffectiveCourse(did);
            return `<button type="button" class="chip-btn" data-action="select-tree-node" data-tree-id="${did}">${escapeHtml(dc?.name || did)}</button>`;
          }).join('')}
        </div>
      </div>

      <hr class="divider" />
      <div class="course-state-bar" style="margin-bottom:10px;">
        <button type="button" class="state-btn ${!isComp && !isProg ? 'active-none' : ''}" data-action="set-course-state" data-id="${canonicalId}" data-state="none">لم تُنجز</button>
        <button type="button" class="state-btn ${isProg ? 'active-in_progress' : ''}" data-action="set-course-state" data-id="${canonicalId}" data-state="in_progress">مسجلة</button>
        <button type="button" class="state-btn ${isComp ? 'active-completed' : ''}" data-action="set-course-state" data-id="${canonicalId}" data-state="completed">منجزة ✓</button>
      </div>

      ${!isComp && !isProg ? `
        <button type="button" class="btn btn-sm ${isInPlan ? 'btn-danger-outline' : 'btn-primary'} btn-block" data-action="toggle-course-in-plan" data-id="${canonicalId}">
          ${isInPlan ? 'إزالة من الجدول المقترح' : '+ إضافة للجدول المقترح'}
        </button>
      ` : ''}
    `;
  }

  function drawTreeEdges() {
    const canvas = document.getElementById('tree-canvas');
    const svg = document.getElementById('tree-svg');
    if (!canvas || !svg || UI.activeTab !== 'tree') return;

    const cRect = canvas.getBoundingClientRect();
    const width = canvas.scrollWidth;
    const height = canvas.scrollHeight;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);

    const nodeRects = new Map();
    canvas.querySelectorAll('.tree-node[data-tree-id]').forEach((el) => {
      const r = el.getBoundingClientRect();
      nodeRects.set(el.dataset.treeId, {
        left: r.left - cRect.left,
        right: r.right - cRect.left,
        cy: r.top - cRect.top + r.height / 2
      });
    });

    const selected = UI.treeSelectedId;
    const upSet = selected ? (ALL_UPSTREAM.get(selected) || new Set()) : new Set();
    const downSet = selected ? (ALL_DOWNSTREAM.get(selected) || new Set()) : new Set();

    const paths = [];
    function addEdge(fromId, toId, isCoreq) {
      const a = nodeRects.get(fromId);
      const b = nodeRects.get(toId);
      if (!a || !b) return;
      // In RTL, earlier columns are on the RIGHT (higher x), later columns on the LEFT (lower x)
      const isSameCol = Math.abs(a.left - b.left) < 40;
      let d;
      if (isSameCol) {
        const x = a.left - 2;
        const midX = x - 18;
        d = `M ${x} ${a.cy} C ${midX} ${a.cy}, ${midX} ${b.cy}, ${b.left - 2} ${b.cy}`;
      } else {
        const startX = a.left > b.left ? a.left : a.right;
        const endX = a.left > b.left ? b.right : b.left;
        const dx = (endX - startX) * 0.48;
        d = `M ${startX} ${a.cy} C ${startX + dx} ${a.cy}, ${endX - dx} ${b.cy}, ${endX} ${b.cy}`;
      }

      let cls = 'tree-edge' + (isCoreq ? ' coreq' : '');
      if (selected) {
        const isUp = (toId === selected || upSet.has(toId)) && (upSet.has(fromId) || (fromId === '1932099' && toId === '0907101'));
        const isDown = (fromId === selected || downSet.has(fromId)) && (downSet.has(toId) || (selected === '1932099' && fromId === '1932099' && toId === '0907101'));
        if (isUp) cls += ' edge-upstream';
        else if (isDown) cls += ' edge-downstream';
        else cls += ' dimmed';
      }
      paths.push(`<path class="${cls}" d="${d}"/>`);
    }

    for (const c of DATA.courses) {
      for (const p of c.prereqs || []) addEdge(canonicalizeId(p), c.id, false);
      for (const p of c.coreqsOrPrereqs || []) addEdge(canonicalizeId(p), c.id, true);
    }
    if (nodeRects.has('1932099') && nodeRects.has('0907101')) {
      addEdge('1932099', '0907101', true);
    }
    svg.innerHTML = paths.join('');
  }

  // ---- TAB 5: SAMPLE PATH (2021-2026) ----
  function renderSampleTab() {
    const container = document.getElementById('panel-sample');
    const sems = SAMPLE.semesters;
    const overloadCount = sems.filter((s) => s.highlight === 'overload').length;
    const bestSem = sems.find((s) => s.highlight === 'best');

    // GPA Chart (SVG)
    const chartPoints = sems.map((s, idx) => ({ ...s, idx })).filter((s) => typeof s.semGPA === 'number');
    const W = 780, H = 224, padL = 56, padR = 26, padT = 24, padB = 48;
    const minG = 1.5, maxG = 4.0;
    const xStep = (W - padL - padR) / Math.max(1, chartPoints.length - 1);
    const yPos = (g) => padT + ((maxG - g) / (maxG - minG)) * (H - padT - padB);
    const ptsStr = chartPoints.map((p, i) => `${(padL + i * xStep).toFixed(1)},${yPos(p.semGPA).toFixed(1)}`).join(' ');
    const avgY = yPos(SAMPLE.finalGPA).toFixed(1);

    const gridLines = [1.5, 2.0, 2.5, 3.0, 3.5, 4.0].map((val) => {
      const y = yPos(val).toFixed(1);
      return `
        <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="currentColor" stroke-opacity="0.12" />
        <text x="${padL - 10}" y="${+y + 4}" text-anchor="end" font-size="11" fill="currentColor" opacity="0.7">${val.toFixed(1)}</text>
      `;
    }).join('');

    const dotsHtml = chartPoints.map((p, i) => {
      const x = (padL + i * xStep).toFixed(1);
      const y = yPos(p.semGPA).toFixed(1);
      const color = p.highlight === 'overload' ? '#E14D43' : (p.semGPA >= 3.25 ? '#10B981' : '#237E9B');
      return `
        <g>
          <circle cx="${x}" cy="${y}" r="6.5" fill="${color}" stroke="#FFFFFF" stroke-width="2">
            <title>${escapeHtml(p.label)} — المعدل الفصلي: ${p.semGPA.toFixed(2)}</title>
          </circle>
          <text x="${x}" y="${+y - 11}" text-anchor="middle" font-size="10.5" font-weight="800" fill="${color}">${p.semGPA.toFixed(2)}</text>
          <text x="${x}" y="${H - 22}" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor" opacity="0.82">${escapeHtml(p.term)}</text>
          <text x="${x}" y="${H - 8}" text-anchor="middle" font-size="9.5" fill="currentColor" opacity="0.6" direction="rtl">${p.credits} س</text>
        </g>
      `;
    }).join('');

    // Loader dropdown options
    const loadOptions = sems.map((s) =>
      `<option value="${escapeHtml(s.term)}" ${UI.sampleLoadBeforeTerm === s.term ? 'selected' : ''}>قبل ${escapeHtml(s.label)} (${escapeHtml(s.term)})</option>`
    ).join('') + `<option value="FULL" ${UI.sampleLoadBeforeTerm === 'FULL' ? 'selected' : ''}>كامل السجل المنجز (165 ساعة)</option>`;

    // Semester cards with automatic overload diagnosis
    const cardsHtml = sems.map((s) => {
      const hardInSem = s.courses
        .map((rawId) => getEffectiveCourse(canonicalizeId(rawId), '2019'))
        .filter((c) => c && c.difficulty >= DATA.recommendationRules.hardThreshold);

      let hlCls = '';
      let badgeHtml = `<span class="badge badge-neutral">فصل ناجح</span>`;
      if (s.highlight === 'best') {
        hlCls = 'hl-best';
        badgeHtml = `<span class="badge badge-done">★ أفضل فصل عادي</span>`;
      } else if (s.highlight === 'overload') {
        hlCls = 'hl-overload';
        badgeHtml = `<span class="badge badge-danger">⚠ هبوط معدل / ضغط</span>`;
      } else if (s.term.includes('Su') && (s.semGPA || 0) >= 3.0) {
        hlCls = 'hl-summer-good';
        badgeHtml = `<span class="badge badge-progress">☀ صيفي مرتفع</span>`;
      } else if (s.semGPA && s.semGPA >= 3.0) {
        hlCls = 'hl-best';
        badgeHtml = `<span class="badge badge-done">✓ أداء ممتاز</span>`;
      }

      const courseChips = s.courses.map((rawId) => {
        const canon = canonicalizeId(rawId);
        const eff = getEffectiveCourse(canon, '2019');
        const label = eff ? `${eff.name} (${rawId})` : `${SAMPLE_EXTRA_LABELS[rawId] || 'مادة'} (${rawId})`;
        const isHard = eff && eff.difficulty >= DATA.recommendationRules.hardThreshold;
        return `<span class="sc-chip ${isHard ? 'is-hard-chip' : ''}" title="${escapeHtml(eff ? `صعوبة ${eff.difficulty}/5 · ${eff.credits}س` : label)}">${escapeHtml(label)}</span>`;
      }).join('');

      const extraChips = (s.extraCourses || []).map((rawId) =>
        `<span class="sc-chip is-extra-chip" title="خارج الـ 165 ساعة">${escapeHtml(SAMPLE_EXTRA_LABELS[rawId] || 'مادة إضافية')} (${escapeHtml(rawId)})</span>`
      ).join('');

      const failedChips = (s.failed || []).map((rawId) => {
        const eff = getEffectiveCourse(canonicalizeId(rawId), '2019');
        return `<span class="sc-chip is-failed-chip">رسوب وأعيدت: ${escapeHtml(eff ? eff.name : rawId)} (${escapeHtml(rawId)})</span>`;
      }).join('');

      return `
        <article class="sample-sem-card ${hlCls}">
          <div class="sample-sem-head">
            <div>
              <h3>${escapeHtml(s.label)}</h3>
              <span class="muted-text" style="font-size:0.76rem;"><code>${escapeHtml(s.term)}</code> · ${s.credits} ساعة معتمدة</span>
            </div>
            <span class="gpa-pill">${typeof s.semGPA === 'number' ? `GPA ${s.semGPA.toFixed(2)}` : 'قيد الاحتساب'}</span>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
            ${badgeHtml}
            ${hardInSem.length >= 2 ? `<span class="badge badge-danger">${hardInSem.length} مواد صعبة معاً!</span>` : ''}
          </div>
          <div class="sample-courses-list">${courseChips}${extraChips}${failedChips}</div>
          ${hardInSem.length >= 2 ? `<p class="course-note" style="color:var(--status-danger);">🔍 التشخيص: تكديس ${hardInSem.map((c) => `${escapeHtml(c.name)} (${escapeHtml(c.difficulty)})`).join(' + ')} سبّب ضغطاً واضحاً.</p>` : ''}
          <div style="margin-top:auto; padding-top:4px;">
            <button type="button" class="btn btn-xs btn-secondary" data-action="load-sample-at" data-term="${escapeHtml(s.term)}">اختبار المحرك قبل هذا الفصل</button>
          </div>
        </article>
      `;
    }).join('');

    container.innerHTML = `
      <div class="sample-hero">
        <div class="sample-hero-top">
          <div>
            <h2>${escapeHtml(SAMPLE.studentLabel)}</h2>
            <p>سجل حقيقي لـ ${sems.length} فصلاً دراسياً يوضح كيف يرفع التوازن المعدل (مثل ${escapeHtml(bestSem?.label || '')} بمعدل ${escapeHtml(bestSem?.semGPA ?? '')})، وكيف يهبط المعدل عند تكديس المواد الصعبة في ${overloadCount} فصول.</p>
          </div>
          <div class="setup-hero-stats">
            <div class="hero-stat"><strong>${SAMPLE.finalGPA.toFixed(2)}</strong><span>المعدل التراكمي</span></div>
            <div class="hero-stat"><strong>${SAMPLE.totalCredits}</strong><span>ساعة منجزة</span></div>
            <div class="hero-stat"><strong>${overloadCount}</strong><span>فصول هبوط</span></div>
          </div>
        </div>

        <div class="sample-loader-bar">
          <label for="sample-load-select" style="font-size:0.86rem; font-weight:700;">نقطة التحميل لاختبار المحرك:</label>
          <select id="sample-load-select" class="form-select">${loadOptions}</select>
          <button type="button" class="btn btn-primary" data-action="load-sample-selected">تحميل كحالة اختبار وتشغيل المحرك</button>
        </div>
      </div>

      <article class="card gpa-chart-card">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
          <h3 class="card-title" style="margin:0;">📉 منحنى المعدل الفصلي (GPA) مقارنة بالضغط الدراسي</h3>
          <div style="display:flex; gap:10px; font-size:0.78rem; font-weight:700;">
            <span style="color:#10B981;">● مرتفع (≥ 3.25)</span>
            <span style="color:#237E9B;">● متوازن</span>
            <span style="color:#E14D43;">● هبوط/تكديس</span>
          </div>
        </div>
        <div class="gpa-chart-wrap" dir="ltr">
          <svg class="gpa-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="منحنى المعدل الفصلي لتجربة محمد الحاجبي">
            ${gridLines}
            <line x1="${padL}" y1="${avgY}" x2="${W - padR}" y2="${avgY}" stroke="var(--color-secondary)" stroke-width="1.8" stroke-dasharray="6 4"/>
            <text x="${W - padR - 4}" y="${+avgY + 14}" text-anchor="end" font-size="10" font-weight="700" fill="var(--chart-text)" direction="rtl">التراكمي ${SAMPLE.finalGPA.toFixed(2)}</text>
            <polyline points="${ptsStr}" fill="none" stroke="var(--color-primary)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
            ${dotsHtml}
          </svg>
        </div>
      </article>

      <div class="semesters-timeline">${cardsHtml}</div>
    `;
  }

  function loadSampleAsTestCase(targetTermKey) {
    // Save user's original state once so they can restore cleanly
    if (!STATE.testCaseMeta) {
      try {
        localStorage.setItem(BACKUP_KEY, JSON.stringify(STATE));
      } catch (_) {}
    }

    const sems = SAMPLE.semesters;
    const stopIdx = targetTermKey === 'FULL' ? sems.length : sems.findIndex((s) => s.term === targetTermKey);
    const slice = stopIdx >= 0 ? sems.slice(0, stopIdx) : sems;

    const compSet = new Set();
    let uniCount = 0;
    let elecCount = 0;
    const knownUniIds = new Set(['3400100', '3410100', '2220100', '0310102', '3410101', '0400101', '3400103', '1600100', '3410102']);
    const knownElecIds = new Set(['0936500', '0906522', '0906526', '0936401', '0936573', '0946501']);

    for (const sem of slice) {
      for (const rawId of sem.courses || []) {
        const canon = canonicalizeId(rawId);
        if (COURSE_MAP.has(canon)) {
          compSet.add(canon);
        } else if (knownUniIds.has(rawId)) {
          uniCount++;
        } else if (knownElecIds.has(rawId)) {
          elecCount++;
        }
      }
    }

    const chosenTermObj = targetTermKey !== 'FULL' ? sems[stopIdx] : null;
    const planTermType = chosenTermObj
      ? (chosenTermObj.term.includes('Su') ? 'summer' : chosenTermObj.term.includes('S2') ? 'regular_2' : 'regular_1')
      : 'regular_1';

    STATE = createDefaultState('2019');
    STATE.completedIds = [...compSet];
    STATE.uniCompleted = Math.min(9, uniCount);
    STATE.elecCompleted = Math.min(6, elecCount);
    STATE.summerIntent = true;
    STATE.targetTerm = planTermType;
    STATE.testCaseMeta = {
      label: targetTermKey === 'FULL'
        ? 'محمد الحاجبي (خطة 2019 — السجل الكامل 165 ساعة)'
        : `محمد الحاجبي (خطة 2019 — قبل ${chosenTermObj.label})`,
      upToTerm: targetTermKey
    };

    if (targetTermKey === 'FULL') {
      STATE.plannedItems = [];
      STATE.recommendedBaselineIds = [];
      STATE.hasCustomizedSchedule = true;
      saveState();
      showToast('تم تحميل السجل الكامل (165 ساعة) بنجاح!', 'success');
      switchTab('courses');
    } else {
      applyAutoRecommendation(true);
      showToast(`تم تحميل الحالة قبل ${chosenTermObj.label} وتشغيل المحرك!`, 'success');
      switchTab('planner');
    }
  }

  function restoreOriginalUserData() {
    try {
      const backup = localStorage.getItem(BACKUP_KEY);
      if (backup) {
        STATE = normalizeState(JSON.parse(backup));
        STATE.testCaseMeta = null;
        localStorage.removeItem(BACKUP_KEY);
        saveState();
        showToast('تمت استعادة بياناتك الأصلية بنجاح.', 'success');
        renderActiveTab();
        return;
      }
    } catch (_) {}
    STATE.testCaseMeta = null;
    saveState();
    renderActiveTab();
  }

  // ---- Course Detail Dialog (Mobile / Quick Inspect) ----
  function openCourseDialog(canonicalId) {
    const dlg = document.getElementById('course-dialog');
    const body = document.getElementById('course-dialog-body');
    const title = document.getElementById('course-dialog-title');
    if (!dlg || !body) return;
    const eff = getEffectiveCourse(canonicalId);
    if (title) title.textContent = eff ? eff.name : (canonicalId === '1932099' ? 'أساسيات الحاسوب' : 'تفاصيل المادة');
    body.innerHTML = renderCourseInspectorHtml(canonicalId);
    if (!dlg.open) dlg.showModal();
  }

  // ---- Data Dialog (Export / Import / Reset) ----
  function openDataDialog() {
    const dlg = document.getElementById('data-dialog');
    const summary = document.getElementById('dialog-save-summary');
    const stats = computeCreditStats();
    if (summary) {
      summary.innerHTML = `
        <strong>الحالة المحفوظة حالياً:</strong><br/>
        الخطة: <strong>${escapeHtml(getActivePlan().label)}</strong> · المنجز: <strong>${stats.totalCompleted} / 165 ساعة</strong><br/>
        المواد المنجزة: <strong>${STATE.completedIds.length}</strong> · المسجلة حالياً: <strong>${STATE.inProgressIds.length}</strong> · عناصر الجدول المقترح: <strong>${STATE.plannedItems.length}</strong>
      `;
    }
    dlg.showModal();
  }

  function exportUserPlan() {
    const payload = {
      app: 'ie-planner-ju',
      exportedAt: new Date().toISOString(),
      state: STATE
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ie-ju-plan-${STATE.planId}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('تم تصدير خطتك كملف JSON بنجاح!', 'success');
  }

  function importUserPlan(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => {
      showToast('تعذّرت قراءة الملف المحدد.', 'error');
    };
    reader.onload = () => {
      try {
        const text = String(reader.result || '').trim();
        if (!text) throw new Error('الملف فارغ');
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('صيغة الملف غير متوافقة');
        }
        const rawState = (parsed.state && typeof parsed.state === 'object' && !Array.isArray(parsed.state))
          ? parsed.state
          : parsed;
        if (!rawState.planId && !Array.isArray(rawState.completedIds) && !Array.isArray(rawState.plannedItems)) {
          throw new Error('بيانات الخطة غير مكتملة');
        }
        STATE = normalizeState(rawState);
        STATE.testCaseMeta = null;
        if (!STATE.hasCustomizedSchedule) {
          applyAutoRecommendation(true);
        } else {
          saveState();
        }
        document.getElementById('data-dialog')?.close();
        showToast('تم استيراد خطتك ومطابقة الأرقام البديلة بنجاح!', 'success');
        renderActiveTab();
      } catch (err) {
        console.warn('Import failed:', err);
        showToast('تعذّر استيراد ملف JSON. تأكد من أنه ملف خطة صالح وسليم.', 'error');
      }
    };
    reader.readAsText(file);
  }

  // ---- Global Event Delegation ----
  function setupEventListeners() {
    // Tabs
    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Theme Toggle
    document.getElementById('btn-theme-toggle')?.addEventListener('click', () => {
      const root = document.documentElement;
      const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem(THEME_KEY, next); } catch (_) {}
    });

    // PWA Install Button
    document.getElementById('btn-install-pwa')?.addEventListener('click', async () => {
      if (!DEFERRED_INSTALL_PROMPT) return;
      DEFERRED_INSTALL_PROMPT.prompt();
      const res = await DEFERRED_INSTALL_PROMPT.userChoice;
      if (res.outcome === 'accepted') showToast('تم تثبيت التطبيق بنجاح!', 'success');
      DEFERRED_INSTALL_PROMPT = null;
      document.getElementById('btn-install-pwa')?.classList.add('hidden');
    });

    // Data Dialog
    document.getElementById('btn-data-menu')?.addEventListener('click', openDataDialog);
    document.getElementById('btn-export-json')?.addEventListener('click', exportUserPlan);
    document.getElementById('input-import-json')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) importUserPlan(file);
      e.target.value = '';
    });
    document.getElementById('btn-open-reset-confirm')?.addEventListener('click', () => {
      document.getElementById('data-dialog')?.close();
      UI.pendingConfirm = () => {
        STATE = createDefaultState(STATE.planId);
        try { localStorage.removeItem(BACKUP_KEY); } catch (_) {}
        saveState();
        showToast('تم مسح جميع البيانات والبدء من جديد.', 'info');
        renderActiveTab();
      };
      document.getElementById('confirm-dialog-message').textContent = 'هل أنت متأكد من مسح جميع المواد المنجزة والإعدادات والجدول الحالي؟';
      document.getElementById('confirm-dialog')?.showModal();
    });
    document.getElementById('btn-confirm-action')?.addEventListener('click', () => {
      if (typeof UI.pendingConfirm === 'function') UI.pendingConfirm();
      UI.pendingConfirm = null;
      document.getElementById('confirm-dialog')?.close();
    });
    document.getElementById('btn-restore-user-data')?.addEventListener('click', restoreOriginalUserData);

    // Close dialogs
    document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
      btn.addEventListener('click', () => btn.closest('dialog')?.close());
    });
    document.querySelectorAll('dialog.app-dialog').forEach((dlg) => {
      dlg.addEventListener('click', (e) => {
        if (e.target === dlg) dlg.close();
      });
    });

    // Delegated clicks inside main & course dialog
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-action]');
      if (!el) return;
      const action = el.dataset.action;

      if (action === 'go-tab') {
        switchTab(el.dataset.tab);
      } else if (action === 'select-plan') {
        const nextPlanId = el.dataset.planId;
        if (nextPlanId !== STATE.planId) {
          const applyPlanSwitch = () => {
            // Keep placement remaining count when switching between 2019 & 2024/2025
            const prevStatus = getPlacementStatus();
            STATE.planId = nextPlanId;
            const nextPlan = getActivePlan(nextPlanId);
            // Match closest English option by remainingCourses
            const engMatch = nextPlan.placementExams.english.options.find((o) => o.remainingCourses === prevStatus.engTotal)
              || nextPlan.placementExams.english.options[nextPlan.placementExams.english.options.length - 1];
            STATE.placement.english = engMatch.key;
            if (!STATE.hasCustomizedSchedule) applyAutoRecommendation(true);
            else saveState();
            renderSetupTab();
            showToast(`تم التبديل إلى ${nextPlan.label} وتطبيق الأرقام والساعات تلقائياً.`, 'success');
          };

          const hasSelected = STATE.completedIds.length > 0
            || STATE.inProgressIds.length > 0
            || STATE.uniCompleted > 0
            || STATE.elecCompleted > 0
            || STATE.plannedItems.length > 0;
          if (hasSelected) {
            const nextPlan = getActivePlan(nextPlanId);
            const nextTotal = getPlanTotalCredits(nextPlan);
            UI.pendingConfirm = applyPlanSwitch;
            document.getElementById('confirm-dialog-message').textContent =
              `لديك مواد مختارة سابقاً. عند التبديل إلى «${nextPlan.label}» (${nextTotal} ساعة / شرط التدريب ${nextPlan.trainingMinCredits} ساعة)، ستبقى موادك محفوظة وتُطابَق أرقامها البديلة (altIds) وساعاتها تلقائياً مع الخطة الجديدة. هل تريد المتابعة؟`;
            document.getElementById('confirm-dialog')?.showModal();
          } else {
            applyPlanSwitch();
          }
        }
      } else if (action === 'set-transfer-mode') {
        const nextMode = el.dataset.mode === '1';
        if (STATE.transferMode !== nextMode) {
          STATE.transferMode = nextMode;
          if (!STATE.hasCustomizedSchedule) applyAutoRecommendation(true);
          else saveState();
          renderSetupTab();
          showToast(STATE.transferMode ? 'تم تفعيل وضع الطلاب المحوّلين وإبراز مواد عنق الزجاجة.' : 'تم إيقاف وضع الطلاب المحوّلين.', 'info');
        }
      } else if (action === 'toggle-setup-exams') {
        UI.setupExamsOpen = !UI.setupExamsOpen;
        const acc = el.closest('.setup-exams-accordion');
        const body = acc?.querySelector('.setup-exams-body');
        if (acc) acc.classList.toggle('is-open', UI.setupExamsOpen);
        if (body) body.hidden = !UI.setupExamsOpen;
        el.setAttribute('aria-expanded', UI.setupExamsOpen ? 'true' : 'false');
      } else if (action === 'placement-seg') {
        STATE.placement[el.dataset.exam] = el.dataset.key;
        if (!STATE.hasCustomizedSchedule) applyAutoRecommendation(true);
        else saveState();
        renderSetupTab();
      } else if (action === 'set-target-term' || action === 'planner-set-term') {
        STATE.targetTerm = el.dataset.term;
        if (!STATE.hasCustomizedSchedule) applyAutoRecommendation(true);
        else saveState();
        renderActiveTab();
      } else if (action === 'stop-prop') {
        e.stopPropagation();
      } else if (action === 'toggle-year-accordion') {
        const yr = Number(el.dataset.year);
        if (!UI.openYears) UI.openYears = new Set();
        const section = el.closest('.year-accordion');
        const nextOpen = !(section ? section.classList.contains('is-open') : UI.openYears.has(yr));
        if (nextOpen) UI.openYears.add(yr);
        else UI.openYears.delete(yr);
        if (section) {
          section.classList.toggle('is-open', nextOpen);
          el.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
          section.querySelector('.year-accordion-body-wrap')?.setAttribute('aria-hidden', nextOpen ? 'false' : 'true');
        }
      } else if (action === 'toggle-year-done') {
        e.stopPropagation();
        const yr = Number(el.dataset.year);
        const yearIds = DATA.courses.filter((c) => getSuggestedYear(c.suggested) === yr).map((c) => c.id);
        const yearSet = new Set(yearIds);
        const compSet = new Set(STATE.completedIds);
        const allDone = yearIds.length > 0 && yearIds.every((id) => compSet.has(id));
        if (!allDone) {
          for (const id of yearIds) compSet.add(id);
          STATE.completedIds = [...compSet];
          STATE.inProgressIds = STATE.inProgressIds.filter((x) => !yearSet.has(x));
          STATE.plannedItems = STATE.plannedItems.filter((x) => !(x.type === 'course' && yearSet.has(x.id)));
          showToast(`تم تحديد جميع مواد ${YEAR_LABELS[yr] || `السنة ${yr}`} كمنجزة.`, 'success');
        } else {
          STATE.completedIds = STATE.completedIds.filter((x) => !yearSet.has(x));
          showToast(`تم إلغاء تحديد مواد ${YEAR_LABELS[yr] || `السنة ${yr}`}.`, 'info');
        }
        if (!STATE.hasCustomizedSchedule) applyAutoRecommendation(true);
        else saveState();
        renderCoursesTab();
      } else if (action === 'toggle-course-expand') {
        if (e.target.closest('.course-row-check-wrap') || e.target.closest('.course-row-check')) return;
        const id = el.dataset.id;
        const item = el.closest('.course-row-item');
        const nextOpen = !UI.expandedCourseIds.has(id);
        if (nextOpen) UI.expandedCourseIds.add(id);
        else UI.expandedCourseIds.delete(id);
        if (item) {
          item.classList.toggle('is-expanded', nextOpen);
          el.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
          item.querySelector('.course-row-details-wrap')?.setAttribute('aria-hidden', nextOpen ? 'false' : 'true');
        }
      } else if (action === 'toggle-course-inprogress') {
        e.stopPropagation();
        const id = el.dataset.id;
        const wasProg = STATE.inProgressIds.includes(id);
        STATE.completedIds = STATE.completedIds.filter((x) => x !== id);
        STATE.inProgressIds = STATE.inProgressIds.filter((x) => x !== id);
        if (!wasProg) {
          STATE.inProgressIds.push(id);
          STATE.plannedItems = STATE.plannedItems.filter((x) => !(x.type === 'course' && x.id === id));
        }
        if (!STATE.hasCustomizedSchedule) applyAutoRecommendation(true);
        else saveState();
        renderCoursesTab();
      } else if (action === 'set-courses-filter') {
        UI.filterStatus = el.dataset.filter || 'all';
        renderCoursesTab();
      } else if (action === 'clear-courses-search') {
        UI.search = '';
        const input = document.getElementById('courses-search');
        if (input) input.value = '';
        const clearBtn = document.getElementById('courses-search-clear');
        if (clearBtn) clearBtn.classList.add('hidden');
        const listWrap = document.getElementById('courses-list-wrap');
        if (listWrap) {
          const stats = computeCreditStats();
          const pStatus = getPlacementStatus();
          const compSet = new Set(STATE.completedIds);
          const progSet = new Set(STATE.inProgressIds);
          const satisfied = new Set([...compSet, ...progSet]);
          if (!UI.openYears) UI.openYears = new Set([getCurrentStudentYear(compSet)]);
          listWrap.innerHTML = buildCoursesListHtml(stats, pStatus, compSet, progSet, satisfied);
        } else {
          renderCoursesTab();
        }
        document.getElementById('courses-search')?.focus();
      } else if (action === 'set-course-state') {
        const id = el.dataset.id;
        const st = el.dataset.state;
        STATE.completedIds = STATE.completedIds.filter((x) => x !== id);
        STATE.inProgressIds = STATE.inProgressIds.filter((x) => x !== id);
        if (st === 'completed') STATE.completedIds.push(id);
        else if (st === 'in_progress') STATE.inProgressIds.push(id);
        // Remove from planned schedule if now completed/in-progress
        if (st === 'completed' || st === 'in_progress') {
          STATE.plannedItems = STATE.plannedItems.filter((x) => !(x.type === 'course' && x.id === id));
        }
        if (!STATE.hasCustomizedSchedule) applyAutoRecommendation(true);
        else saveState();
        renderActiveTab();
        if (document.getElementById('course-dialog')?.open) {
          document.getElementById('course-dialog-body').innerHTML = renderCourseInspectorHtml(id);
        }
      } else if (action === 'step-generic') {
        const kind = el.dataset.kind;
        const field = el.dataset.field;
        const delta = Number(el.dataset.delta);
        if (kind === 'uni') {
          if (field === 'completed') STATE.uniCompleted = clampInt(STATE.uniCompleted + delta, 0, 9 - STATE.uniInProgress);
          else STATE.uniInProgress = clampInt(STATE.uniInProgress + delta, 0, 9 - STATE.uniCompleted);
        } else {
          if (field === 'completed') STATE.elecCompleted = clampInt(STATE.elecCompleted + delta, 0, 6 - STATE.elecInProgress);
          else STATE.elecInProgress = clampInt(STATE.elecInProgress + delta, 0, 6 - STATE.elecCompleted);
        }
        if (!STATE.hasCustomizedSchedule) applyAutoRecommendation(true);
        else saveState();
        renderCoursesTab();
      } else if (action === 'cycle-remedial-computer') {
        const order = ['none', 'in_progress', 'completed'];
        const next = order[(order.indexOf(STATE.remedialDone.computer) + 1) % order.length];
        STATE.remedialDone.computer = next;
        if (!STATE.hasCustomizedSchedule) applyAutoRecommendation(true);
        else saveState();
        renderActiveTab();
        if (document.getElementById('course-dialog')?.open) {
          document.getElementById('course-dialog-body').innerHTML = renderCourseInspectorHtml('1932099');
        }
        showToast(next === 'completed' ? '✅ تم إنهاء أساسيات الحاسوب — فُك قفل 0907101!' : 'تم تحديث حالة 1932099.', next === 'completed' ? 'success' : 'info');
      } else if (action === 'toggle-remedial-lang') {
        const lang = el.dataset.lang;
        const idx = Number(el.dataset.idx);
        const key = lang === 'arabic' ? 'arabicDone' : 'englishDone';
        STATE.remedialDone[key] = STATE.remedialDone[key] >= idx ? idx - 1 : idx;
        if (!STATE.hasCustomizedSchedule) applyAutoRecommendation(true);
        else saveState();
        renderCoursesTab();
      } else if (action === 'mark-year-done') {
        const maxY = Number(el.dataset.year);
        const set = new Set(STATE.completedIds);
        for (const c of DATA.courses) {
          if (getSuggestedYear(c.suggested) <= maxY) set.add(c.id);
        }
        STATE.completedIds = [...set];
        STATE.inProgressIds = STATE.inProgressIds.filter((x) => !set.has(x));
        STATE.plannedItems = STATE.plannedItems.filter((x) => !(x.type === 'course' && set.has(x.id)));
        if (!STATE.hasCustomizedSchedule) applyAutoRecommendation(true);
        else saveState();
        renderCoursesTab();
        showToast(`تم تحديد مواد حتى السنة ${maxY} كمنجزة.`, 'success');
      } else if (action === 'clear-in-progress') {
        STATE.inProgressIds = [];
        STATE.uniInProgress = 0;
        STATE.elecInProgress = 0;
        if (!STATE.hasCustomizedSchedule) applyAutoRecommendation(true);
        else saveState();
        renderCoursesTab();
        showToast('تم إلغاء تحديد المواد المسجلة حالياً.', 'info');
      } else if (action === 'clear-all-courses') {
        UI.pendingConfirm = () => {
          STATE.completedIds = [];
          STATE.inProgressIds = [];
          STATE.uniCompleted = 0;
          STATE.uniInProgress = 0;
          STATE.elecCompleted = 0;
          STATE.elecInProgress = 0;
          STATE.plannedItems = [];
          STATE.recommendedBaselineIds = [];
          STATE.hasCustomizedSchedule = false;
          saveState();
          renderCoursesTab();
          showToast('تم مسح جميع المواد المنجزة.', 'info');
        };
        document.getElementById('confirm-dialog-message').textContent = 'هل تريد مسح جميع المواد المنجزة والمسجلة حالياً؟';
        document.getElementById('confirm-dialog')?.showModal();
      } else if (action === 'regenerate-plan') {
        UI.toolsOpen = false;
        applyAutoRecommendation(false);
        renderPlannerTab();
      } else if (action === 'fill-remaining-plan') {
        UI.toolsOpen = false;
        fillRemainingAutomatically();
      } else if (action === 'toggle-planner-tools') {
        UI.toolsOpen = !UI.toolsOpen;
        const menu = el.nextElementSibling;
        if (menu) menu.hidden = !UI.toolsOpen;
        el.setAttribute('aria-expanded', UI.toolsOpen ? 'true' : 'false');
      } else if (action === 'toggle-summary-details') {
        UI.summaryDetailsOpen = !UI.summaryDetailsOpen;
        const panel = el.closest('.planner-sticky-summary')?.querySelector('.summary-details-panel');
        if (panel) panel.hidden = !UI.summaryDetailsOpen;
        el.setAttribute('aria-expanded', UI.summaryDetailsOpen ? 'true' : 'false');
      } else if (action === 'open-bank-drawer') {
        UI.bankOpen = true;
        UI.toolsOpen = false;
        renderPlannerTab();
      } else if (action === 'close-bank-drawer') {
        UI.bankOpen = false;
        document.getElementById('bank-drawer')?.classList.remove('is-open');
        document.getElementById('bank-drawer')?.setAttribute('hidden', '');
        document.getElementById('bank-drawer-backdrop')?.classList.remove('is-open');
        document.getElementById('bank-drawer-backdrop')?.setAttribute('hidden', '');
      } else if (action === 'toggle-bank-locked') {
        UI.bankLockedOpen = !UI.bankLockedOpen;
        const acc = el.closest('.bank-locked-accordion');
        const body = acc?.querySelector('.bank-locked-body');
        if (acc) acc.classList.toggle('is-open', UI.bankLockedOpen);
        if (body) body.hidden = !UI.bankLockedOpen;
        el.setAttribute('aria-expanded', UI.bankLockedOpen ? 'true' : 'false');
      } else if (action === 'commit-plan-in-progress') {
        if (STATE.plannedItems.length === 0) return;
        const count = STATE.plannedItems.length;
        UI.pendingConfirm = () => {
          const pStatus = getPlacementStatus();
          for (const it of STATE.plannedItems) {
            if (it.type === 'course' && !STATE.completedIds.includes(it.id) && !STATE.inProgressIds.includes(it.id)) {
              STATE.inProgressIds.push(it.id);
            } else if (it.type === 'uni' && STATE.uniCompleted + STATE.uniInProgress < 9) {
              STATE.uniInProgress++;
            } else if (it.type === 'elec' && STATE.elecCompleted + STATE.elecInProgress < 6) {
              STATE.elecInProgress++;
            } else if (it.type === 'rem_comp' && pStatus.needsComputerRemedial && STATE.remedialDone.computer === 'none') {
              STATE.remedialDone.computer = 'in_progress';
            } else if (it.type === 'rem_ar' && pStatus.arDone + pStatus.arInProg < pStatus.arTotal) {
              STATE.remedialDone.arabicInProgress = (STATE.remedialDone.arabicInProgress || 0) + 1;
            } else if (it.type === 'rem_en' && pStatus.engDone + pStatus.engInProg < pStatus.engTotal) {
              STATE.remedialDone.englishInProgress = (STATE.remedialDone.englishInProgress || 0) + 1;
            }
          }
          STATE.plannedItems = [];
          STATE.recommendedBaselineIds = [];
          STATE.hasCustomizedSchedule = false;
          saveState();
          showToast('تم اعتماد الجدول كـ «مسجّل حالياً»! يمكنك مراجعته في تبويب موادي.', 'success');
          switchTab('courses');
        };
        document.getElementById('confirm-dialog-message').textContent =
          `سيتم نقل ${count} مواد/خانات من الجدول المقترح إلى حالة «مسجّل حالياً» في تبويب «موادي» وتفريغ الجدول المقترح. يمكنك التراجع لاحقاً من تبويب «موادي» بإلغاء تحديدها أو الضغط على «إلغاء المسجّل حالياً».`;
        document.getElementById('confirm-dialog')?.showModal();
      } else if (action === 'remove-plan-item') {
        removeItemFromSchedule(el.dataset.uid);
      } else if (action === 'add-bank-course') {
        addCourseToSchedule(el.dataset.id);
      } else if (action === 'add-generic-slot') {
        addSupportItemToSchedule(el.dataset.kind);
      } else if (action === 'set-bank-filter') {
        UI.bankFilter = el.dataset.filter;
        renderPlannerTab();
      } else if (action === 'toggle-roadmap') {
        UI.showRoadmap = !UI.showRoadmap;
        renderPlannerTab();
      } else if (action === 'inspect-course') {
        openCourseDialog(el.dataset.id);
      } else if (action === 'select-tree-node') {
        const id = el.dataset.treeId;
        UI.treeSelectedId = UI.treeSelectedId === id ? null : id;
        renderTreeTab();
        requestAnimationFrame(() => requestAnimationFrame(drawTreeEdges));
        if (window.innerWidth <= 720 && UI.treeSelectedId) {
          openCourseDialog(UI.treeSelectedId);
        }
      } else if (action === 'clear-tree-selection') {
        UI.treeSelectedId = null;
        renderTreeTab();
        requestAnimationFrame(() => requestAnimationFrame(drawTreeEdges));
      } else if (action === 'toggle-tree-compact') {
        UI.treeCompact = !UI.treeCompact;
        renderTreeTab();
        requestAnimationFrame(() => requestAnimationFrame(drawTreeEdges));
      } else if (action === 'toggle-course-in-plan') {
        const id = el.dataset.id;
        const existing = STATE.plannedItems.find((x) => x.type === 'course' && x.id === id);
        if (existing) removeItemFromSchedule(existing.uid);
        else addCourseToSchedule(id);
        if (UI.activeTab === 'tree') {
          renderTreeTab();
          requestAnimationFrame(() => requestAnimationFrame(drawTreeEdges));
        }
        if (document.getElementById('course-dialog')?.open) {
          document.getElementById('course-dialog-body').innerHTML = renderCourseInspectorHtml(id);
        }
      } else if (action === 'load-sample-selected') {
        const sel = document.getElementById('sample-load-select');
        const val = sel ? sel.value : UI.sampleLoadBeforeTerm;
        loadSampleAsTestCase(val);
      } else if (action === 'load-sample-at') {
        loadSampleAsTestCase(el.dataset.term);
      }
    });

    // Delegated changes (selects, checkboxes)
    document.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.action === 'toggle-course-done') {
        e.stopPropagation();
        const id = t.dataset.id;
        const checked = t.checked;
        STATE.completedIds = STATE.completedIds.filter((x) => x !== id);
        STATE.inProgressIds = STATE.inProgressIds.filter((x) => x !== id);
        if (checked) {
          STATE.completedIds.push(id);
          STATE.plannedItems = STATE.plannedItems.filter((x) => !(x.type === 'course' && x.id === id));
        }
        if (!STATE.hasCustomizedSchedule) applyAutoRecommendation(true);
        else saveState();
        renderCoursesTab();
      } else if (t.dataset.action === 'toggle-year-courses') {
        const yr = Number(t.dataset.year);
        const yearIds = DATA.courses.filter((c) => getSuggestedYear(c.suggested) === yr).map((c) => c.id);
        const yearSet = new Set(yearIds);
        const compSet = new Set(STATE.completedIds);
        if (t.checked) {
          for (const id of yearIds) compSet.add(id);
          STATE.completedIds = [...compSet];
          STATE.inProgressIds = STATE.inProgressIds.filter((x) => !yearSet.has(x));
          STATE.plannedItems = STATE.plannedItems.filter((x) => !(x.type === 'course' && yearSet.has(x.id)));
          showToast(`تم تحديد جميع مواد ${YEAR_LABELS[yr] || `السنة ${yr}`} كمنجزة.`, 'success');
        } else {
          STATE.completedIds = STATE.completedIds.filter((x) => !yearSet.has(x));
          showToast(`تم إلغاء تحديد مواد ${YEAR_LABELS[yr] || `السنة ${yr}`}.`, 'info');
        }
        if (!STATE.hasCustomizedSchedule) applyAutoRecommendation(true);
        else saveState();
        renderCoursesTab();
      } else if (t.dataset.action === 'placement-change') {
        STATE.placement[t.dataset.exam] = t.value;
        if (!STATE.hasCustomizedSchedule) applyAutoRecommendation(true);
        else saveState();
        renderSetupTab();
      } else if (t.id === 'toggle-summer-intent') {
        STATE.summerIntent = t.checked;
        if (!STATE.hasCustomizedSchedule) applyAutoRecommendation(true);
        else saveState();
        renderSetupTab();
      } else if (t.id === 'toggle-transfer-mode') {
        STATE.transferMode = t.checked;
        if (!STATE.hasCustomizedSchedule) applyAutoRecommendation(true);
        else saveState();
        renderSetupTab();
        showToast(STATE.transferMode ? 'تم تفعيل وضع الطلاب المحوّلين وإبراز مواد عنق الزجاجة.' : 'تم إيقاف وضع الطلاب المحوّلين.', 'info');
      } else if (t.id === 'filter-year') {
        UI.filterYear = t.value; renderCoursesTab();
      } else if (t.id === 'filter-category') {
        UI.filterCategory = t.value; renderCoursesTab();
      } else if (t.id === 'filter-status') {
        UI.filterStatus = t.value; renderCoursesTab();
      } else if (t.id === 'sort-courses') {
        UI.sortBy = t.value; renderCoursesTab();
      } else if (t.id === 'sample-load-select') {
        UI.sampleLoadBeforeTerm = t.value;
      }
    });

    // Live search inputs (preserve focus/cursor!)
    document.addEventListener('input', (e) => {
      const t = e.target;
      if (t.id === 'courses-search') {
        UI.search = t.value;
        const clearBtn = document.getElementById('courses-search-clear');
        if (clearBtn) clearBtn.classList.toggle('hidden', !UI.search);
        const listWrap = document.getElementById('courses-list-wrap');
        if (listWrap) {
          const stats = computeCreditStats();
          const pStatus = getPlacementStatus();
          const compSet = new Set(STATE.completedIds);
          const progSet = new Set(STATE.inProgressIds);
          const satisfied = new Set([...compSet, ...progSet]);
          if (!UI.openYears) UI.openYears = new Set([getCurrentStudentYear(compSet)]);
          listWrap.innerHTML = buildCoursesListHtml(stats, pStatus, compSet, progSet, satisfied);
        } else {
          const pos = t.selectionStart;
          renderCoursesTab();
          const next = document.getElementById('courses-search');
          if (next) { next.focus(); try { next.setSelectionRange(pos, pos); } catch (_) {} }
        }
      } else if (t.id === 'bank-search') {
        UI.bankSearch = t.value;
        const body = document.getElementById('dropzone-bank');
        if (body) {
          const data = getPlannerBankData();
          body.innerHTML = buildPlannerBankBodyHtml(data.bankAvailable, data.supportBankItems, data.bankDeferrable, data.bankLocked);
          bindDragAndDrop();
        } else {
          const pos = t.selectionStart;
          renderPlannerTab();
          const next = document.getElementById('bank-search');
          if (next) { next.focus(); try { next.setSelectionRange(pos, pos); } catch (_) {} }
        }
      } else if (t.id === 'tree-search') {
        UI.treeSearch = t.value;
        const pos = t.selectionStart;
        renderTreeTab();
        requestAnimationFrame(() => requestAnimationFrame(drawTreeEdges));
        const next = document.getElementById('tree-search');
        if (next) { next.focus(); try { next.setSelectionRange(pos, pos); } catch (_) {} }
      }
    });

    // Keyboard accessibility for accordions, expandable course rows & bank drawer Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && UI.bankOpen) {
        UI.bankOpen = false;
        document.getElementById('bank-drawer')?.classList.remove('is-open');
        document.getElementById('bank-drawer')?.setAttribute('hidden', '');
        document.getElementById('bank-drawer-backdrop')?.classList.remove('is-open');
        document.getElementById('bank-drawer-backdrop')?.setAttribute('hidden', '');
        return;
      }
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const target = e.target;
      if (target.matches?.('.year-accordion-header, .course-row-main')) {
        e.preventDefault();
        target.click();
      }
    });

    // Close planner tools dropdown when clicking outside
    document.addEventListener('click', (e) => {
      if (!UI.toolsOpen) return;
      if (!e.target.closest?.('.planner-tools-wrap')) {
        UI.toolsOpen = false;
        const wrap = document.querySelector('.planner-tools-wrap');
        if (wrap) {
          wrap.querySelector('.planner-tools-menu')?.setAttribute('hidden', '');
          wrap.querySelector('.planner-tools-btn')?.setAttribute('aria-expanded', 'false');
        }
      }
    });

    // Redraw SVG edges & update sticky offset on resize
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (UI.activeTab === 'tree') drawTreeEdges();
        if (UI.activeTab === 'courses' || UI.activeTab === 'planner') updateStickyHeaderOffset();
      }, 120);
    });
  }

  // ---- PWA Service Worker Registration ----
  function registerServiceWorker() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      DEFERRED_INSTALL_PROMPT = e;
      document.getElementById('btn-install-pwa')?.classList.remove('hidden');
    });

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('Service worker registration skipped:', err);
      });
    }
  }

  // ---- Boot ----
  async function init() {
    try {
      await loadData();
      loadState();
      setupEventListeners();
      registerServiceWorker();

      // Open tab from URL hash if valid and visible (never land on hidden sample tab)
      const hash = (location.hash || '').replace('#', '');
      if (['setup', 'courses', 'planner', 'tree'].includes(hash)) {
        switchTab(hash);
      } else {
        switchTab('setup');
      }
    } catch (err) {
      console.error('Initialization failed:', err);
      const main = document.getElementById('main-content');
      if (main) {
        main.innerHTML = `<div class="card alert-danger" style="margin-top:24px;"><h2>تعذّر تحميل بيانات الخطة الدراسية</h2><p>تأكد من وجود الملفين <code>data/courses.json</code> و<code>data/sample-path.json</code> ثم أعد المحاولة.</p></div>`;
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

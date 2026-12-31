// بيانات تأسيسية واقعية لمستودع مركزي لسلسلة مطاعم بيتزا (50 صنفاً في 7 تصنيفات)

export const CATEGORIES = [
  { id: "flour-dough", name: "الدقيق والعجين", icon: "wheat", order: 1 },
  { id: "cheese", name: "الأجبان والألبان", icon: "layers", order: 2 },
  { id: "sauces-spices", name: "الصلصات والتوابل", icon: "flame", order: 3 },
  { id: "meats", name: "اللحوم والمشتقات", icon: "beef", order: 4 },
  { id: "produce", name: "الخضروات والطازج", icon: "leaf", order: 5 },
  { id: "packaging", name: "التغليف والصناديق", icon: "package", order: 6 },
  { id: "drinks-cleaning", name: "المشروبات والمنظفات", icon: "cup", order: 7 }
];

export const INITIAL_BRANCHES = [
  { id: "branch-olaya", name: "فرع العليا", code: "BR-01", city: "الرياض", phone: "0501234501", manager: "خالد العتيبي", active: true },
  { id: "branch-malqa", name: "فرع الملقا", code: "BR-02", city: "الرياض", phone: "0501234502", manager: "سارة الدوسري", active: true },
  { id: "branch-narjis", name: "فرع النرجس", code: "BR-03", city: "الرياض", phone: "0501234503", manager: "فهد الشمري", active: true },
  { id: "branch-hittin", name: "فرع حطين", code: "BR-04", city: "الرياض", phone: "0501234504", manager: "أحمد الحربي", active: true }
];

export const INITIAL_ITEMS = [
  // 1. الدقيق والعجين (7 أصناف)
  { sku: "FLR-001", name: "دقيق بيتزا إيطالي 00 (كابوتو)", categoryId: "flour-dough", unit: "كيس 25 كجم", stock: 42, minStock: 15, cost: 118, supplier: "المطاحن الحديثة", step: 1 },
  { sku: "FLR-002", name: "دقيق سمولينا ناعم للفرد", categoryId: "flour-dough", unit: "كيس 10 كجم", stock: 18, minStock: 8, cost: 52, supplier: "المطاحن الحديثة", step: 1 },
  { sku: "FLR-003", name: "خميرة فورية جافة", categoryId: "flour-dough", unit: "عبوة 500 جم", stock: 30, minStock: 10, cost: 18, supplier: "توريدات الخبز", step: 1 },
  { sku: "FLR-004", name: "محسّن عجين طبيعي", categoryId: "flour-dough", unit: "عبوة 1 كجم", stock: 6, minStock: 8, cost: 34, supplier: "توريدات الخبز", step: 1 },
  { sku: "FLR-005", name: "كرات عجين مخمرة جاهزة 250 جم", categoryId: "flour-dough", unit: "صندوق (20 كرة)", stock: 24, minStock: 12, cost: 48, supplier: "الإنتاج المركزي", step: 1 },
  { sku: "FLR-006", name: "كرات عجين مخمرة جاهزة 320 جم", categoryId: "flour-dough", unit: "صندوق (16 كرة)", stock: 9, minStock: 10, cost: 52, supplier: "الإنتاج المركزي", step: 1 },
  { sku: "FLR-007", name: "قواعد بيتزا خالية من الجلوتين", categoryId: "flour-dough", unit: "كرتون (12 قطعة)", stock: 7, minStock: 5, cost: 96, supplier: "أغذية الصحة", step: 1 },

  // 2. الأجبان والألبان (7 أصناف)
  { sku: "CHS-001", name: "جبن موزاريلا مبشور طبيعي 100%", categoryId: "cheese", unit: "كيس 2.5 كجم", stock: 55, minStock: 20, cost: 68, supplier: "ألبان النخبة", step: 1 },
  { sku: "CHS-002", name: "جبن موزاريلا بافلو طازج", categoryId: "cheese", unit: "علبة 1 كجم", stock: 8, minStock: 10, cost: 74, supplier: "واردات إيطاليا", step: 1 },
  { sku: "CHS-003", name: "جبن بارميزان مبشور فاخر", categoryId: "cheese", unit: "كيس 1 كجم", stock: 19, minStock: 6, cost: 89, supplier: "واردات إيطاليا", step: 1 },
  { sku: "CHS-004", name: "جبن شيدر أصفر مبشور", categoryId: "cheese", unit: "كيس 2 كجم", stock: 14, minStock: 8, cost: 58, supplier: "ألبان النخبة", step: 1 },
  { sku: "CHS-005", name: "جبن فيتا كريمي يوناني", categoryId: "cheese", unit: "سطل 2 كجم", stock: 11, minStock: 5, cost: 46, supplier: "ألبان النخبة", step: 1 },
  { sku: "CHS-006", name: "جبن كريمي لحواف البيتزا", categoryId: "cheese", unit: "كيس حلواني 1.5 كجم", stock: 4, minStock: 8, cost: 42, supplier: "ألبان النخبة", step: 1 },
  { sku: "CHS-007", name: "كريمة طبخ ثقيلة", categoryId: "cheese", unit: "كرتون (12 لتر)", stock: 13, minStock: 6, cost: 168, supplier: "ألبان النخبة", step: 1 },

  // 3. الصلصات والتوابل (8 أصناف)
  { sku: "SAU-001", name: "طماطم سان مارزانو مهروسة", categoryId: "sauces-spices", unit: "علبة 2.5 كجم", stock: 48, minStock: 18, cost: 29, supplier: "واردات إيطاليا", step: 1 },
  { sku: "SAU-002", name: "صلصة بيتزا كلاسيك جاهزة", categoryId: "sauces-spices", unit: "جالون 4 كجم", stock: 22, minStock: 12, cost: 54, supplier: "الإنتاج المركزي", step: 1 },
  { sku: "SAU-003", name: "صلصة رانش كريمية", categoryId: "sauces-spices", unit: "جالون 3.8 لتر", stock: 15, minStock: 8, cost: 64, supplier: "صناعات النكهة", step: 1 },
  { sku: "SAU-004", name: "صلصة باربيكيو مدخنة", categoryId: "sauces-spices", unit: "جالون 3.8 لتر", stock: 10, minStock: 6, cost: 58, supplier: "صناعات النكهة", step: 1 },
  { sku: "SAU-005", name: "صلصة ديناميت حارة", categoryId: "sauces-spices", unit: "زجاجة 1 لتر", stock: 5, minStock: 8, cost: 26, supplier: "صناعات النكهة", step: 1 },
  { sku: "SAU-006", name: "زيت زيتون بكر ممتاز", categoryId: "sauces-spices", unit: "تنك 5 لتر", stock: 16, minStock: 6, cost: 145, supplier: "الخير للزيوت", step: 1 },
  { sku: "SAU-007", name: "أوريغانو إيطالي مجفف", categoryId: "sauces-spices", unit: "عبوة 500 جم", stock: 21, minStock: 6, cost: 28, supplier: "بهارات الشام", step: 1 },
  { sku: "SAU-008", name: "رقائق فلفل أحمر حار + ثوم بودرة", categoryId: "sauces-spices", unit: "عبوة 500 جم", stock: 17, minStock: 6, cost: 24, supplier: "بهارات الشام", step: 1 },

  // 4. اللحوم والمشتقات (7 أصناف)
  { sku: "MET-001", name: "بيبروني بقري شرائح", categoryId: "meats", unit: "كيس 2 كجم", stock: 34, minStock: 14, cost: 86, supplier: "لحوم الجودة", step: 1 },
  { sku: "MET-002", name: "صدور دجاج مشوية متبلة (مكعبات)", categoryId: "meats", unit: "كيس 2.5 كجم", stock: 26, minStock: 12, cost: 78, supplier: "دواجن الوطن", step: 1 },
  { sku: "MET-003", name: "دجاج باربيكيو جاهز", categoryId: "meats", unit: "كيس 2 كجم", stock: 7, minStock: 8, cost: 72, supplier: "دواجن الوطن", step: 1 },
  { sku: "MET-004", name: "لحم بقري مفروم متبل", categoryId: "meats", unit: "كيس 2 كجم", stock: 15, minStock: 8, cost: 82, supplier: "لحوم الجودة", step: 1 },
  { sku: "MET-005", name: "سجق إيطالي شرائح", categoryId: "meats", unit: "كيس 1.5 كجم", stock: 12, minStock: 6, cost: 69, supplier: "لحوم الجودة", step: 1 },
  { sku: "MET-006", name: "ديك رومي مدخن شرائح", categoryId: "meats", unit: "كيس 1 كجم", stock: 9, minStock: 5, cost: 49, supplier: "لحوم الجودة", step: 1 },
  { sku: "MET-007", name: "أجنحة دجاج بافلو مجمدة", categoryId: "meats", unit: "كرتون 5 كجم", stock: 0, minStock: 6, cost: 112, supplier: "دواجن الوطن", step: 1 },

  // 5. الخضروات والطازج (7 أصناف)
  { sku: "PRD-001", name: "فطر طازج (شامبينون)", categoryId: "produce", unit: "صندوق 2 كجم", stock: 14, minStock: 8, cost: 32, supplier: "مزارع الخير", step: 1 },
  { sku: "PRD-002", name: "زيتون أسود شرائح (علبة)", categoryId: "produce", unit: "علبة 3 كجم", stock: 29, minStock: 10, cost: 28, supplier: "مزارع الخير", step: 1 },
  { sku: "PRD-003", name: "فلفل هالبينو مخلل شرائح", categoryId: "produce", unit: "علبة 3 كجم", stock: 18, minStock: 6, cost: 27, supplier: "مزارع الخير", step: 1 },
  { sku: "PRD-004", name: "فلفل رومي ملون طازج", categoryId: "produce", unit: "صندوق 5 كجم", stock: 11, minStock: 6, cost: 35, supplier: "سوق الخضار المركزي", step: 1 },
  { sku: "PRD-005", name: "بصل أحمر طازج", categoryId: "produce", unit: "كيس 5 كجم", stock: 16, minStock: 6, cost: 19, supplier: "سوق الخضار المركزي", step: 1 },
  { sku: "PRD-006", name: "ريحان طازج (حزم)", categoryId: "produce", unit: "ربطة (10 حزم)", stock: 6, minStock: 6, cost: 25, supplier: "مزارع الخير", step: 1 },
  { sku: "PRD-007", name: "طماطم كرزية طازجة", categoryId: "produce", unit: "صندوق 3 كجم", stock: 10, minStock: 5, cost: 29, supplier: "سوق الخضار المركزي", step: 1 },

  // 6. التغليف والصناديق (7 أصناف)
  { sku: "PKG-001", name: "صندوق بيتزا صغير (9 إنش) - باللوغو", categoryId: "packaging", unit: "ربطة (100 صندوق)", stock: 38, minStock: 15, cost: 95, supplier: "مطابع الخليج", step: 1 },
  { sku: "PKG-002", name: "صندوق بيتزا وسط (12 إنش) - باللوغو", categoryId: "packaging", unit: "ربطة (100 صندوق)", stock: 45, minStock: 20, cost: 125, supplier: "مطابع الخليج", step: 1 },
  { sku: "PKG-003", name: "صندوق بيتزا كبير (14 إنش) - باللوغو", categoryId: "packaging", unit: "ربطة (100 صندوق)", stock: 12, minStock: 15, cost: 148, supplier: "مطابع الخليج", step: 1 },
  { sku: "PKG-004", name: "ورق زبدة مقاوم للحرارة (دائري)", categoryId: "packaging", unit: "عبوة (500 ورقة)", stock: 22, minStock: 8, cost: 44, supplier: "ورقيات السرعة", step: 1 },
  { sku: "PKG-005", name: "أكياس كرافت توصيل مقاس كبير", categoryId: "packaging", unit: "ربطة (250 كيس)", stock: 19, minStock: 10, cost: 68, supplier: "مطابع الخليج", step: 1 },
  { sku: "PKG-006", name: "علب صوص صغيرة مع غطاء (2 أونصة)", categoryId: "packaging", unit: "كرتون (1000 علبة)", stock: 14, minStock: 6, cost: 72, supplier: "بلاستيك المستقبل", step: 1 },
  { sku: "PKG-007", name: "حوامل بلاستيك للبيتزا (ترايبود)", categoryId: "packaging", unit: "كيس (1000 قطعة)", stock: 25, minStock: 8, cost: 28, supplier: "بلاستيك المستقبل", step: 1 },

  // 7. المشروبات والمنظفات (7 أصناف)
  { sku: "DRK-001", name: "كولا عادي علب 330 مل", categoryId: "drinks-cleaning", unit: "كرتون (24 علبة)", stock: 40, minStock: 15, cost: 46, supplier: "شركة المرطبات", step: 1 },
  { sku: "DRK-002", name: "كولا دايت علب 330 مل", categoryId: "drinks-cleaning", unit: "كرتون (24 علبة)", stock: 28, minStock: 10, cost: 46, supplier: "شركة المرطبات", step: 1 },
  { sku: "DRK-003", name: "مياه معدنية 330 مل", categoryId: "drinks-cleaning", unit: "كرتون (40 عبوة)", stock: 35, minStock: 15, cost: 16, supplier: "مياه نقاء", step: 1 },
  { sku: "CLN-001", name: "معقم أسطح غذائية معتمد", categoryId: "drinks-cleaning", unit: "جالون 5 لتر", stock: 12, minStock: 6, cost: 48, supplier: "نظافة برو", step: 1 },
  { sku: "CLN-002", name: "منظف دهون أفران قوي", categoryId: "drinks-cleaning", unit: "جالون 5 لتر", stock: 5, minStock: 5, cost: 62, supplier: "نظافة برو", step: 1 },
  { sku: "CLN-003", name: "قفازات نيتريل سوداء (مقاس L)", categoryId: "drinks-cleaning", unit: "كرتون (10 علب)", stock: 17, minStock: 6, cost: 115, supplier: "نظافة برو", step: 1 },
  { sku: "CLN-004", name: "مناديل ورقية للمطبخ (رول جامبو)", categoryId: "drinks-cleaning", unit: "ربطة (6 رولات)", stock: 21, minStock: 8, cost: 54, supplier: "ورقيات السرعة", step: 1 }
];

export function buildDemoOrders() {
  const now = Date.now();
  return [
    {
      id: "ORD-2026-104",
      orderNumber: "ORD-104",
      branchId: "branch-olaya",
      branchName: "فرع العليا",
      requestedBy: "خالد العتيبي",
      status: "pending", // pending | preparing | dispatched | cancelled
      priority: "urgent", // normal | urgent
      notes: "نرجو التسليم قبل الساعة 2 ظهراً لاستعداد شفت المساء.",
      createdAt: now - 1000 * 60 * 38,
      updatedAt: now - 1000 * 60 * 38,
      items: [
        { itemId: "FLR-001", sku: "FLR-001", name: "دقيق بيتزا إيطالي 00 (كابوتو)", unit: "كيس 25 كجم", requestedQty: 6, approvedQty: 6, checked: false },
        { itemId: "CHS-001", sku: "CHS-001", name: "جبن موزاريلا مبشور طبيعي 100%", unit: "كيس 2.5 كجم", requestedQty: 10, approvedQty: 10, checked: false },
        { itemId: "MET-001", sku: "MET-001", name: "بيبروني بقري شرائح", unit: "كيس 2 كجم", requestedQty: 4, approvedQty: 4, checked: false },
        { itemId: "PKG-002", sku: "PKG-002", name: "صندوق بيتزا وسط (12 إنش) - باللوغو", unit: "ربطة (100 صندوق)", requestedQty: 5, approvedQty: 5, checked: false }
      ]
    },
    {
      id: "ORD-2026-103",
      orderNumber: "ORD-103",
      branchId: "branch-malqa",
      branchName: "فرع الملقا",
      requestedBy: "سارة الدوسري",
      status: "preparing",
      priority: "normal",
      notes: "الطلبية الأسبوعية المعتادة.",
      createdAt: now - 1000 * 60 * 60 * 3,
      updatedAt: now - 1000 * 60 * 50,
      items: [
        { itemId: "SAU-001", sku: "SAU-001", name: "طماطم سان مارزانو مهروسة", unit: "علبة 2.5 كجم", requestedQty: 8, approvedQty: 8, checked: true },
        { itemId: "CHS-003", sku: "CHS-003", name: "جبن بارميزان مبشور فاخر", unit: "كيس 1 كجم", requestedQty: 3, approvedQty: 3, checked: true },
        { itemId: "PRD-002", sku: "PRD-002", name: "زيتون أسود شرائح (علبة)", unit: "علبة 3 كجم", requestedQty: 4, approvedQty: 4, checked: false },
        { itemId: "PKG-003", sku: "PKG-003", name: "صندوق بيتزا كبير (14 إنش) - باللوغو", unit: "ربطة (100 صندوق)", requestedQty: 4, approvedQty: 3, checked: false }
      ]
    },
    {
      id: "ORD-2026-102",
      orderNumber: "ORD-102",
      branchId: "branch-narjis",
      branchName: "فرع النرجس",
      requestedBy: "فهد الشمري",
      status: "dispatched",
      priority: "normal",
      notes: "",
      createdAt: now - 1000 * 60 * 60 * 18,
      updatedAt: now - 1000 * 60 * 60 * 15,
      dispatchedAt: now - 1000 * 60 * 60 * 15,
      dispatchedBy: "مدير المستودع",
      items: [
        { itemId: "DRK-001", sku: "DRK-001", name: "كولا عادي علب 330 مل", unit: "كرتون (24 علبة)", requestedQty: 6, approvedQty: 6, checked: true },
        { itemId: "FLR-005", sku: "FLR-005", name: "كرات عجين مخمرة جاهزة 250 جم", unit: "صندوق (20 كرة)", requestedQty: 8, approvedQty: 8, checked: true },
        { itemId: "CLN-001", sku: "CLN-001", name: "معقم أسطح غذائية معتمد", unit: "جالون 5 لتر", requestedQty: 2, approvedQty: 2, checked: true }
      ]
    }
  ];
}

export function buildDemoMovements() {
  const now = Date.now();
  return [
    {
      id: "MOV-1001",
      type: "IN",
      itemId: "FLR-001",
      sku: "FLR-001",
      itemName: "دقيق بيتزا إيطالي 00 (كابوتو)",
      unit: "كيس 25 كجم",
      qty: 20,
      beforeQty: 22,
      afterQty: 42,
      reference: "INV-8841",
      supplier: "المطاحن الحديثة",
      note: "شحنة أسبوعية مطابقة للمواصفات",
      userName: "مدير المستودع",
      createdAt: now - 1000 * 60 * 60 * 5
    },
    {
      id: "MOV-1002",
      type: "IN",
      itemId: "CHS-001",
      sku: "CHS-001",
      itemName: "جبن موزاريلا مبشور طبيعي 100%",
      unit: "كيس 2.5 كجم",
      qty: 25,
      beforeQty: 30,
      afterQty: 55,
      reference: "INV-8842",
      supplier: "ألبان النخبة",
      note: "درجة التبريد ممتازة 3°C",
      userName: "مدير المستودع",
      createdAt: now - 1000 * 60 * 60 * 9
    },
    {
      id: "MOV-1003",
      type: "OUT",
      itemId: "DRK-001",
      sku: "DRK-001",
      itemName: "كولا عادي علب 330 مل",
      unit: "كرتون (24 علبة)",
      qty: 6,
      beforeQty: 46,
      afterQty: 40,
      reference: "ORD-102",
      branchName: "فرع النرجس",
      note: "صرف طلبية فرع النرجس",
      userName: "مدير المستودع",
      createdAt: now - 1000 * 60 * 60 * 15
    },
    {
      id: "MOV-1004",
      type: "OUT",
      itemId: "FLR-005",
      sku: "FLR-005",
      itemName: "كرات عجين مخمرة جاهزة 250 جم",
      unit: "صندوق (20 كرة)",
      qty: 8,
      beforeQty: 32,
      afterQty: 24,
      reference: "ORD-102",
      branchName: "فرع النرجس",
      note: "صرف طلبية فرع النرجس",
      userName: "مدير المستودع",
      createdAt: now - 1000 * 60 * 60 * 15
    }
  ];
}

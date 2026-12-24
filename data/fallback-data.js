window.__IE_FALLBACK_DATA__ = {
  courses: {
  "meta": {
    "university": "الجامعة الأردنية",
    "department": "الهندسة الصناعية",
    "totalCredits": 165,
    "lastVerified": "2024/2025 PDF + 2019 Tree + Sample Transcript"
  },
  "plans": {
    "2019": {
      "label": "خطة 2019 (الشجرية)",
      "creditSplit": {
        "university": 27,
        "college": 27,
        "majorMandatory": 93,
        "majorElective": 18
      },
      "trainingMinCredits": 115,
      "overrides": {
        "0921420": { "displayId": "0901420", "credits": 3 },
        "0936302": { "displayId": "0916302", "credits": 2 },
        "0956500": { "displayId": "0916500", "altIds": ["0946500"], "credits": 3, "minCredits": 115 }
      },
      "placementExams": {
        "english": {
          "label": "امتحان تصنيف اللغة الإنجليزية",
          "examId": "3202098",
          "maxCourses": 2,
          "options": [
            { "key": "exempt_all", "label": "علامة مرتفعة (إعفاء من مادتين)", "remainingCourses": 0 },
            { "key": "exempt_one", "label": "ناجح (إعفاء من مادة - تبقى مادة)", "remainingCourses": 1 },
            { "key": "fail", "label": "لم ينجح (تبقى مادتان)", "remainingCourses": 2 }
          ],
          "note": "مواد إضافية خارج الـ 165 ساعة تُنزل خلال أول سنتين."
        },
        "arabic": {
          "label": "امتحان تصنيف اللغة العربية",
          "examId": "3201098",
          "maxCourses": 2,
          "options": [
            { "key": "exempt_all", "label": "علامة عالية (إعفاء من مادتين)", "remainingCourses": 0 },
            { "key": "exempt_one", "label": "ناجح (إعفاء من مادة - تبقى مادة)", "remainingCourses": 1 },
            { "key": "fail", "label": "لم ينجح (تبقى مادتان)", "remainingCourses": 2 }
          ],
          "note": "مواد إضافية خارج الـ 165 ساعة تُنزل خلال أول سنتين."
        },
        "computer": {
          "label": "امتحان تصنيف مهارات الحاسوب",
          "examId": "1902098",
          "remedialCourseId": "1932099",
          "remedialCourseName": "أساسيات الحاسوب",
          "blocksCourseId": "0907101",
          "options": [
            { "key": "pass", "label": "ناجح (إعفاء من أساسيات الحاسوب)", "needsRemedial": false },
            { "key": "fail", "label": "لم ينجح (يجب تنزيل أساسيات الحاسوب 1932099)", "needsRemedial": true }
          ]
        }
      }
    },
    "2024_2025": {
      "label": "خطة 2024/2025 (المعتمدة)",
      "creditSplit": {
        "university": 27,
        "college": 26,
        "majorMandatory": 94,
        "majorElective": 18
      },
      "trainingMinCredits": 120,
      "overrides": {},
      "placementExams": {
        "english": {
          "label": "امتحان تصنيف اللغة الإنجليزية (مسار 3 مواد)",
          "examId": "3202098",
          "maxCourses": 3,
          "options": [
            { "key": "remaining_0", "label": "إعفاء كامل (0 مواد متبقية)", "remainingCourses": 0 },
            { "key": "remaining_1", "label": "تبقى مادة إنجليزية واحدة", "remainingCourses": 1 },
            { "key": "remaining_2", "label": "تبقى مادتان إنجليزيتان", "remainingCourses": 2 },
            { "key": "remaining_3", "label": "تبقى 3 مواد إنجليزية", "remainingCourses": 3 }
          ],
          "note": "مواد مسار الإنجليزي (حتى 3 مواد) خارج الـ 165 ساعة وتُنزل في أول سنتين."
        },
        "arabic": {
          "label": "امتحان تصنيف اللغة العربية (بعتبة علامة أعلى)",
          "examId": "3201098",
          "maxCourses": 2,
          "options": [
            { "key": "exempt_all", "label": "إعفاء من مادتين", "remainingCourses": 0 },
            { "key": "exempt_one", "label": "إعفاء من مادة (تبقى مادة)", "remainingCourses": 1 },
            { "key": "fail", "label": "لم ينجح (تبقى مادتان)", "remainingCourses": 2 }
          ],
          "note": "نفس مسار 2019 (مادتان) مع ارتفاع عتبة العلامة المطلوبة للإعفاء."
        },
        "computer": {
          "label": "امتحان تصنيف مهارات الحاسوب",
          "examId": "1902098",
          "remedialCourseId": "1932099",
          "remedialCourseName": "أساسيات الحاسوب",
          "blocksCourseId": "0907101",
          "options": [
            { "key": "pass", "label": "ناجح (إعفاء من أساسيات الحاسوب)", "needsRemedial": false },
            { "key": "fail", "label": "لم ينجح (يجب تنزيل أساسيات الحاسوب 1932099)", "needsRemedial": true }
          ]
        }
      }
    }
  },
  "genericSlots": {
    "universityRequirement": {
      "label": "متطلب جامعة",
      "count": 9,
      "creditsEach": 3,
      "totalCredits": 27,
      "difficulty": 1.5,
      "note": "سهلة وتُوزّع على جميع السنوات لتخفيف صعوبة الجدول."
    },
    "majorElective": {
      "label": "اختياري تخصص",
      "count": 6,
      "creditsEach": 3,
      "totalCredits": 18,
      "startYear": 4,
      "difficulty": 2.5,
      "note": "لا يُقترح اسم مادة اختياري معينة؛ يُكتفى بإدراج خانة (اختياري تخصص 3 ساعات) بدءاً من السنة الرابعة غالباً."
    }
  },
  "recommendationRules": {
    "difficultyScale": [1, 5],
    "hardThreshold": 4,
    "maxHardCoursesPerRegularSem": 1,
    "maxHardCoursesPerSummer": 0,
    "regularCreditsWithSummer": { "min": 14, "max": 16 },
    "regularCreditsWithoutSummer": { "min": 15, "max": 18 },
    "summerCredits": { "min": 6, "max": 9 },
    "disallowProjectsInSummer": true,
    "placementCoursesTargetYears": [1, 2],
    "warnings": {
      "twoHard": "لا يُنصح بجمع مادتين أو أكثر من تصنيف الصعوبة 4–5 في نفس الفصل.",
      "extraCourse": "إضافة هذه المادة ترفع العبء الدراسي وتتطلب ساعات دراسة يومية أعلى.",
      "droppedBottleneck": "حذف هذه المادة قد يؤخر فتح مواد لاحقة أو يؤخر التخرج.",
      "deferrableNotice": "هذه المادة لا تفتح سوى مختبرها ويمكن تأجيلها لسنوات لاحقة دون تأخير التخرج.",
      "projectSummerBlock": "مشروعا التخرج (1 و2) لا يُسجّلان إلا في فصلين عاديين متتاليين (أول وثانٍ)."
    }
  },
  "courses": [
    { "id": "0301101", "name": "تفاضل وتكامل 1", "credits": 3, "category": "college", "prereqs": [], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y1S1", "difficulty": 3, "difficultySource": "estimated" },
    { "id": "0302101", "name": "فيزياء عامة 1", "credits": 3, "category": "college", "prereqs": [], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y1S1", "difficulty": 3, "difficultySource": "estimated" },
    { "id": "0302111", "name": "فيزياء عملية 1", "credits": 1, "category": "college", "prereqs": [], "coreqsOrPrereqs": ["0302101"], "minCredits": 0, "suggested": "Y1S1", "difficulty": 2, "difficultySource": "estimated" },
    { "id": "0904131", "name": "الرسم الهندسي والهندسة الوصفية", "credits": 3, "category": "college", "prereqs": [], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y1S1", "difficulty": 3.5, "difficultySource": "notes", "note": "زخمة: محاضرتان كل واحدة 3 ساعات، وتحتاج متابعة يومية وواجبات." },
    { "id": "0303101", "name": "كيمياء عامة 1", "credits": 3, "category": "major_mandatory", "prereqs": [], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y1S1", "difficulty": 3, "difficultySource": "notes" },
    { "id": "0333109", "name": "الكيمياء العامة العملية لغير طلبة الكيمياء", "credits": 1, "category": "major_mandatory", "prereqs": [], "coreqsOrPrereqs": ["0303101"], "minCredits": 0, "suggested": "Y1S1", "difficulty": 2, "difficultySource": "estimated" },

    { "id": "0301102", "name": "تفاضل وتكامل 2", "credits": 3, "category": "college", "prereqs": ["0301101"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y1S2", "difficulty": 3.5, "difficultySource": "notes", "note": "مادة عنق زجاجة تفتح معظم مواد الرياضيات والإحصاء والميكانيكا." },
    { "id": "0302102", "name": "فيزياء عامة 2", "credits": 3, "category": "college", "prereqs": ["0302101"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y1S2", "difficulty": 3.5, "difficultySource": "notes" },
    { "id": "0302112", "altIds": ["0329112"], "name": "فيزياء عملية 2", "credits": 1, "category": "college", "prereqs": [], "coreqsOrPrereqs": ["0302102"], "minCredits": 0, "suggested": "Y1S2", "difficulty": 2, "difficultySource": "estimated", "deferrable": true },
    { "id": "0966111", "name": "المشاغل الهندسية", "credits": 1, "category": "college", "prereqs": [], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y1S2", "difficulty": 1.5, "difficultySource": "estimated" },
    { "id": "0907101", "name": "المهارات الحاسوبية للمهندسين", "credits": 3, "category": "college", "prereqs": [], "coreqsOrPrereqs": [], "requiresComputerClearance": true, "minCredits": 0, "suggested": "Y1S2", "difficulty": 2, "difficultySource": "notes", "note": "يتطلب النجاح في امتحان تصنيف الحاسوب أو إنهاء أساسيات الحاسوب 1932099." },
    { "id": "0906273", "name": "خواص المواد الهندسية", "credits": 3, "category": "major_mandatory", "prereqs": ["0303101"], "coreqsOrPrereqs": ["0966111"], "minCredits": 0, "suggested": "Y1S2", "difficulty": 3, "difficultySource": "estimated" },

    { "id": "0301201", "name": "تفاضل وتكامل 3", "credits": 3, "category": "college", "prereqs": ["0301102"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y2S1", "difficulty": 3, "difficultySource": "estimated" },
    { "id": "0936251", "name": "الإحصاء الهندسي 1", "credits": 3, "category": "major_mandatory", "prereqs": ["0301102"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y2S1", "difficulty": 4, "difficultySource": "notes", "note": "صعبة ومهمة جداً لأنها تفتح مسار الإحصاء والجودة وقياسات العمل." },
    { "id": "0906231", "name": "الميكانيكا الهندسية", "credits": 3, "category": "major_mandatory", "prereqs": ["0301102"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y2S1", "difficulty": 2.5, "difficultySource": "notes" },
    { "id": "0903203", "name": "الهندسة الكهربائية", "credits": 3, "category": "major_mandatory", "prereqs": ["0302102"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y2S1", "difficulty": 3, "difficultySource": "notes" },
    { "id": "0904248", "name": "علم الحراريات والموائع", "credits": 3, "category": "major_mandatory", "prereqs": ["0302102"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y2S1", "difficulty": 4.5, "difficultySource": "notes", "deferrable": true, "note": "صعبة وليست مهمة في السنوات الأولى لأنها لا تفتح سوى مختبرها." },

    { "id": "0301202", "name": "رياضيات هندسية 1", "credits": 3, "category": "major_mandatory", "prereqs": ["0301201"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y2S2", "difficulty": 3.5, "difficultySource": "estimated" },
    { "id": "0906333", "name": "التصميم الهندسي", "credits": 3, "category": "major_mandatory", "prereqs": ["0904131", "0906231"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y2S2", "difficulty": 4.5, "difficultySource": "notes", "note": "تتضمن نظرياً وعملياً (3 نظري + 2 عملي) وتفتح مسار التصنيع." },
    { "id": "0903204", "name": "مختبر الهندسة الكهربائية", "credits": 1, "category": "major_mandatory", "prereqs": ["0903203"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y2S2", "difficulty": 2.5, "difficultySource": "estimated" },
    { "id": "0906356", "name": "الإحصاء الهندسي 2", "credits": 3, "category": "major_mandatory", "prereqs": ["0936251"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y2S2", "difficulty": 3, "difficultySource": "estimated" },
    { "id": "0906384", "name": "هندسة العمليات وقياسات العمل", "credits": 3, "category": "major_mandatory", "prereqs": ["0936251"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y2S2", "difficulty": 3, "difficultySource": "estimated", "note": "تشمل مشروعاً ميدانياً؛ لا تكدّسها مع فصل ثقيل." },
    { "id": "0904249", "name": "مختبر علم الحراريات والموائع", "credits": 1, "category": "major_mandatory", "prereqs": ["0904248"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y2S2", "difficulty": 2, "difficultySource": "estimated", "deferrable": true },
    { "id": "0906274", "name": "مختبر خواص المواد الهندسية", "credits": 1, "category": "major_mandatory", "prereqs": ["0906273"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y2S2", "difficulty": 2, "difficultySource": "estimated" },

    { "id": "0906358", "name": "ضبط الجودة الإحصائي", "credits": 3, "category": "major_mandatory", "prereqs": ["0906356"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y3S1", "difficulty": 3.5, "difficultySource": "estimated" },
    { "id": "0906347", "name": "أنظمة التحكم الصناعي", "credits": 3, "category": "major_mandatory", "prereqs": ["0903204"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y3S1", "difficulty": 4, "difficultySource": "estimated", "note": "تجمع لابلاس وفورييه والاستقرار وتجارب برمجية." },
    { "id": "0906305", "name": "أساسيات الجبر الخطي", "credits": 3, "category": "major_mandatory", "prereqs": ["0301202", "0907101"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y3S1", "difficulty": 3, "difficultySource": "notes", "note": "مادة مفتاحية تفتح بحوث العمليات وتخطيط وضبط الإنتاج." },
    { "id": "0906315", "name": "عمليات تشكيل المعادن", "credits": 3, "category": "major_mandatory", "prereqs": ["0906333", "0906274"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y3S1", "difficulty": 3, "difficultySource": "notes" },
    { "id": "0906481", "name": "هندسة العوامل الإنسانية", "credits": 3, "category": "major_mandatory", "prereqs": ["0906384"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y3S1", "difficulty": 2.5, "difficultySource": "estimated" },

    { "id": "0936302", "altIds": ["0916302"], "name": "أساليب البحث العلمي الهندسي", "credits": 1, "category": "major_mandatory", "prereqs": ["0906356"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y3S2", "difficulty": 2, "difficultySource": "estimated", "note": "شرط أساسي لفتح مشروع التخرج 1." },
    { "id": "0936441", "name": "الميترولوجيا والقياسات الهندسية", "credits": 3, "category": "major_mandatory", "prereqs": ["0906315"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y3S2", "difficulty": 3, "difficultySource": "estimated" },
    { "id": "0906421", "name": "تخطيط وضبط الإنتاج", "credits": 3, "category": "major_mandatory", "prereqs": ["0906305"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y3S2", "difficulty": 3.5, "difficultySource": "estimated", "note": "تفتح تخطيط المنشآت ونظم المعلومات." },
    { "id": "0906357", "name": "بحوث العمليات القطعية", "credits": 3, "category": "major_mandatory", "prereqs": ["0906305"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y3S2", "difficulty": 4, "difficultySource": "estimated", "note": "تتطلب حل مسائل مكثف (البرمجة الخطية وسيمبلكس والنقل)." },
    { "id": "0936482", "name": "مختبر العوامل الإنسانية وقياسات العمل", "credits": 1, "category": "major_mandatory", "prereqs": ["0906481"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y3S2", "difficulty": 2, "difficultySource": "estimated" },
    { "id": "0906415", "name": "عمليات قطع المعادن", "credits": 3, "category": "major_mandatory", "prereqs": ["0906315"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y3S2", "difficulty": 3, "difficultySource": "notes" },

    { "id": "0946513", "name": "عمليات الميتالورجيا", "credits": 3, "category": "major_mandatory", "prereqs": ["0906415"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y4S1", "difficulty": 4, "difficultySource": "estimated", "note": "مخططات التسبيك والمعالجة الحرارية؛ لا تكدّسها مع فصل ثقيل." },
    { "id": "0936442", "name": "مختبر الميترولوجيا والقياسات الهندسية", "credits": 1, "category": "major_mandatory", "prereqs": ["0936441"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y4S1", "difficulty": 2, "difficultySource": "estimated" },
    { "id": "0921420", "altIds": ["0901420"], "name": "الاقتصاد الهندسي", "credits": 2, "category": "college", "prereqs": [], "coreqsOrPrereqs": [], "minCredits": 90, "suggested": "Y4S1", "difficulty": 2, "difficultySource": "estimated", "note": "يشترط إنهاء 90 ساعة معتمدة (بحسب جدول الكلية والشجرية وسجل الطالب)." },
    { "id": "0916542", "name": "الأتمتة الصناعية", "credits": 2, "category": "major_mandatory", "prereqs": ["0906347"], "coreqsOrPrereqs": ["0906415"], "minCredits": 0, "suggested": "Y4S1", "difficulty": 3, "difficultySource": "estimated" },
    { "id": "0906425", "name": "تخطيط المنشآت ومناولة المواد", "credits": 3, "category": "major_mandatory", "prereqs": ["0906421"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y4S1", "difficulty": 3, "difficultySource": "estimated" },

    { "id": "0916525", "name": "هندسة اللوجستية وإدارة سلاسل الإمداد", "credits": 3, "category": "major_mandatory", "prereqs": ["0906425"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y4S2", "difficulty": 3, "difficultySource": "estimated" },
    { "id": "0906505", "name": "نظم المعلومات للهندسة الصناعية", "credits": 3, "category": "major_mandatory", "prereqs": ["0906421"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y4S2", "difficulty": 3, "difficultySource": "estimated" },
    { "id": "0906544", "name": "مختبر الأتمتة والتحكم الآلي", "credits": 1, "category": "major_mandatory", "prereqs": ["0916542"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y4S2", "difficulty": 2, "difficultySource": "estimated" },
    { "id": "0916515", "name": "مختبر هندسة التصنيع", "credits": 1, "category": "major_mandatory", "prereqs": ["0946513"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y4S2", "difficulty": 2, "difficultySource": "estimated" },
    { "id": "0916555", "name": "بحوث العمليات الاحتمالية", "credits": 3, "category": "major_mandatory", "prereqs": ["0906356", "0906357"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y4S2", "difficulty": 4.5, "difficultySource": "estimated", "note": "من أصعب مواد التخصص (صفوف الانتظار وماركوف والبرمجة الديناميكية)." },

    { "id": "0956500", "altIds": ["0916500", "0946500"], "name": "الاستعداد الوظيفي والتدريب الميداني", "credits": 5, "category": "major_mandatory", "prereqs": [], "coreqsOrPrereqs": [], "minCredits": 120, "suggested": "Y4Su", "difficulty": 1.5, "difficultySource": "estimated" },

    { "id": "0976598", "name": "مشروع تخرج 1", "credits": 1, "category": "major_mandatory", "prereqs": ["0936302"], "coreqsOrPrereqs": [], "minCredits": 120, "suggested": "Y5S1", "regularSemOnly": true, "difficulty": 3, "difficultySource": "estimated" },
    { "id": "0936553", "name": "المحاكاة", "credits": 3, "category": "major_mandatory", "prereqs": ["0916555"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y5S1", "difficulty": 3.5, "difficultySource": "estimated", "note": "ساعتان نظري + 3 عملي مع مشروع برمجي." },
    { "id": "0976599", "name": "مشروع تخرج 2", "credits": 2, "category": "major_mandatory", "prereqs": ["0976598"], "coreqsOrPrereqs": [], "minCredits": 0, "suggested": "Y5S2", "regularSemOnly": true, "difficulty": 4, "difficultySource": "estimated", "note": "يُسجّل بعد مشروع 1 (نجاح أو غير مكتمل بموافقة القسم) بفصل عادي فقط." }
  ]
},
  samplePath: {
  "studentLabel": "نموذج واقعي: محمد الحاجبي (خطة 2019 — تخرج 2026)",
  "planId": "2019",
  "finalGPA": 2.73,
  "totalCredits": 165,
  "placementPassed": ["1902098", "3201098", "3202098"],
  "semesters": [
    { "term": "Y1S1", "label": "سنة 1 - فصل أول", "credits": 15, "semGPA": null, "courses": ["0301101", "0302101", "0303101", "3400100", "3410100"] },
    { "term": "Y1S2", "label": "سنة 1 - فصل ثانٍ", "credits": 12, "semGPA": 2.69, "courses": ["0301102", "0302102", "0904131", "2220100"], "extraCourses": ["3201100"] },
    { "term": "Y1Su", "label": "سنة 1 - صيفي", "credits": 3, "semGPA": 3.75, "courses": ["0301201"], "extraCourses": ["3202100"] },
    { "term": "Y2S1", "label": "سنة 2 - فصل أول", "credits": 16, "semGPA": 3.53, "courses": ["0301202", "0310102", "0906273", "0907101", "0936251", "0966111"], "highlight": "best" },
    { "term": "Y2S2", "label": "سنة 2 - فصل ثانٍ", "credits": 14, "semGPA": 2.07, "courses": ["0302111", "0903203", "0906274", "0906305", "0906384", "3410101"], "highlight": "overload" },
    { "term": "Y2Su", "label": "سنة 2 - صيفي", "credits": 9, "semGPA": 3.25, "courses": ["0400101", "0906231", "0906356"] },
    { "term": "Y3S1", "label": "سنة 3 - فصل أول", "credits": 15, "semGPA": 2.08, "courses": ["0903204", "0906333", "0906357", "0906421", "0916302", "3400103"], "highlight": "overload" },
    { "term": "Y3S2", "label": "سنة 3 - فصل ثانٍ", "credits": 13, "semGPA": 1.92, "courses": ["0333109", "0906315", "0906347", "0916555", "1600100"], "highlight": "overload" },
    { "term": "Y3Su", "label": "سنة 3 - صيفي", "credits": 9, "semGPA": 3.25, "courses": ["0901420", "0906415", "0936441"] },
    { "term": "Y4S1", "label": "سنة 4 - فصل أول", "credits": 15, "semGPA": 2.05, "courses": ["0906358", "0906425", "0906481", "0916542", "0936442", "3410102"], "highlight": "overload" },
    { "term": "Y4S2", "label": "سنة 4 - فصل ثانٍ", "credits": 11, "semGPA": 2.25, "courses": ["0904248", "0906505", "0906544", "0936482", "0936500"], "failed": ["0946513"], "highlight": "overload" },
    { "term": "Y4Su", "label": "سنة 4 - صيفي", "credits": 3, "semGPA": 3.75, "courses": ["0946500"] },
    { "term": "Y5S1", "label": "سنة 5 - فصل أول", "credits": 15, "semGPA": null, "courses": ["0329112", "0904249", "0906522", "0906526", "0936553", "0946513", "0976598"] },
    { "term": "Y5S2", "label": "سنة 5 - فصل ثانٍ", "credits": 15, "semGPA": 3.13, "courses": ["0916515", "0916525", "0936401", "0936573", "0946501", "0976599"] }
  ]
}
};

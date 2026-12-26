// js/i18n.js – Arabic / English translations

const LANG = {
  ar: {
    // Nav
    home: 'الرئيسية', settings: 'الإعدادات', contact: 'تواصل',
    students: 'الطلاب', records: 'السجلات', record: 'السجل',

    // Home
    appTitle: 'متتبع التحفيظ', appSub: 'نظام إدارة التحفيظ',
    classes: 'الحلقات', addNewClass: 'إضافة حلقة جديدة',
    noClassesYet: 'لا توجد حلقات بعد',
    noClassesHint: 'اضغط الزر أدناه لإضافة أول حلقة',
    teacher: 'المعلم', student: 'طالب', progressToday: 'تقدم اليوم',
    edit: 'تعديل',
    confirmDeleteClass: 'حذف حلقة "$1"؟\nسيتم حذف جميع الطلاب والسجلات نهائياً.',

    // Class page
    teacherLabel: 'المعلم:', studentCount: 'عدد الطلاب',
    weeklyReport: 'تقرير أسبوعي', monthlyReport: 'تقرير شهري',
    exportExcel: 'تصدير Excel',
    searchStudent: 'بحث عن طالب', searchPlaceholder: 'اكتب اسم الطالب...',
    noStudents: 'لا يوجد طلاب في هذه الحلقة', noResults: 'لا توجد نتائج',
    absences: 'غياب', late: 'تأخر',
    recordedToday: 'سُجِّل اليوم', notRecorded: 'لم يُسجَّل اليوم',
    absent: 'غائب', lateLabel: 'متأخر', present: 'حاضر',
    openRecord: 'سجل الطالب', noStudentsAlert: 'لا يوجد طلاب',
    confirmDeleteStudent: 'حذف الطالب "$1"؟\nسيتم حذف جميع سجلاته.',

    // Record page
    studentRecord: 'سجل الطالب', date: 'التاريخ',
    tahfidh: 'الحفظ', murajaah: 'المراجعة',
    fromSurah: 'من سورة', toSurah: 'إلى سورة',
    fromAyah: 'من آية', toAyah: 'إلى آية',
    errors: 'عدد الأخطاء', rating: 'التقييم',
    saveRecord: 'حفظ سجل اليوم', savedAlert: 'تم حفظ السجل',
    chooseSurah: '-- اختر السورة --',
    excellent: 'ممتاز', veryGood: 'جيد جدًا', good: 'جيد', weak: 'ضعيف',

    // Add class
    addClassTitle: 'إضافة حلقة جديدة', editClassTitle: 'تعديل الحلقة',
    className: 'اسم الحلقة', teacherName: 'اسم المعلم',
    teacherGender: 'جنس المعلم', teacherGenderMale: 'معلم', teacherGenderFemale: 'معلمة',
    classTime: 'وقت الحلقة', classTimeMorning: 'صباحي', classTimeEvening: 'مسائي',
    notes: 'ملاحظات (اختياري)', teacherNotes: 'ملاحظات المعلم',
    classNamePh: 'مثال: الصفوف الأولية', teacherPh: 'مثال: عبدالله',
    notesPh: 'أي معلومات إضافية...',
    saveClass: 'حفظ الحلقة', deleteClass: 'حذف الحلقة',
    enterClassName: 'يرجى إدخال اسم الحلقة',
    confirmDeleteClassFull: 'حذف حلقة "$1"؟\nسيتم حذف جميع الطلاب والسجلات.',

    // Add student
    addStudentTitle: 'إضافة طالب', editStudentTitle: 'تعديل بيانات الطالب',
    studentName: 'اسم الطالب', gender: 'الجنس',
    male: 'ذكر', female: 'أنثى',
    phone: 'رقم الهاتف (اختياري)', lastSurah: 'آخر سورة محفوظة',
    fullNamePh: 'الاسم الكامل', phonePh: '+966...',
    saveStudent: 'حفظ الطالب', deleteStudent: 'حذف الطالب',
    enterStudentName: 'يرجى إدخال اسم الطالب',
    confirmDeleteStudentFull: 'حذف الطالب "$1"؟\nسيتم حذف جميع سجلاته.',

    // Settings
    settingsTitle: 'الإعدادات',
    appearance: 'المظهر', darkMode: 'الوضع الليلي',
    darkModeDesc: 'خلفية داكنة تريح العيون',
    enable: 'تفعيل', disable: 'إيقاف',
    langSection: 'اللغة', langLabel: 'لغة التطبيق',
    langDesc: 'تغيير لغة الواجهة والتقارير',
    backup: 'النسخ الاحتياطي',
    exportData: 'تصدير البيانات (JSON)',
    importLabel: 'استيراد نسخة احتياطية',
    importData: 'استيراد البيانات',
    danger: 'خطر', clearAll: 'مسح جميع البيانات',
    clearWarning: 'سيتم حذف جميع الحلقات والطلاب والسجلات بشكل نهائي',
    contactSection: 'التواصل', contactBtn: 'تواصل مع برنامج الهدى الإسلامي',
    selectFile: 'يرجى اختيار ملف JSON',
    importSuccess: 'تم استيراد البيانات بنجاح',
    importFail: 'فشل الاستيراد. تأكد من أن الملف صحيح.',
    clearConfirm: 'هل أنت متأكد؟\nسيتم حذف جميع البيانات نهائياً ولا يمكن التراجع.',
    clearDone: 'تم مسح جميع البيانات.',

    // Contact
    contactTitle: 'التواصل مع برنامج الهدى الإسلامي',
    contactIntro: 'إذا كان لديك اقتراح، مشكلة تقنية، أو طلب خاص، يسعدنا تواصلك مع',
    contactHudaa: 'برنامج الهدى الإسلامي',
    contactNameLabel: 'اسم المعلم (اختياري)', contactNamePh: 'اكتب اسمك',
    contactSubject: 'الموضوع',
    subSuggestion: 'اقتراح تطوير', subBug: 'مشكلة تقنية',
    subData: 'استفسار عن البيانات', subSupport: 'طلب دعم', subOther: 'أخرى',
    contactMsg: 'الرسالة', contactMsgPh: 'اكتب رسالتك هنا...',
    sendMsg: 'إرسال الرسالة',
    emailNote: 'سيتم فتح تطبيق البريد الإلكتروني لإرسال الرسالة مباشرة',
    emptyMsg: 'يرجى كتابة الرسالة قبل الإرسال',
    emailTeacher: 'اسم المعلم', emailMessage: 'الرسالة',
    emailSent: 'تم الإرسال من تطبيق Tahfidh Tracker',
    notMentioned: 'غير مذكور',

    // Add class (extra keys for HTML data-i18n)
    teacherNameLabel: 'اسم المعلم', teacherNamePh: 'مثال: عبدالله',
    notesOptional: 'ملاحظات (اختياري)',

    // Add student (extra keys)
    addStudent: 'إضافة طالب', studentNameLabel: 'اسم الطالب *',
    studentNamePh: 'الاسم الكامل', phoneOptional: 'رقم الهاتف (اختياري)',
    courseLabel: 'المسار', courseHifdh: 'حفظ', courseTalqin: 'تلقين', courseMurajaah: 'مراجعة',

    // Record page (extra)
    noHifdhToday: 'لا يوجد حفظ اليوم', hifdhOff: 'الحفظ مُعطّل اليوم',

    // Settings (extra keys for HTML data-i18n)
    languageSection: 'اللغة', languageLabel: 'لغة التطبيق',
    languageDesc: 'عربي أو إنجليزي',
    appearanceSection: 'المظهر', darkModeLabel: 'الوضع الليلي',
    backupSection: 'النسخ الاحتياطي', importBackup: 'استيراد نسخة احتياطية',
    dangerSection: 'خطر', clearAllData: 'مسح جميع البيانات',
    contactAlHudaa: 'التواصل مع برنامج الهدى الإسلامي',
    v13notes: 'قارئ القرآن — اختبارات الطلاب — تقارير إسلامية محسّنة — أيقونات مخصصة',
    v12notes: 'دعم اللغة الإنجليزية — تقارير ثنائية اللغة للأولياء',
    v11notes: 'حفظ ومراجعة مع قائمة 114 سورة — تقارير أسبوعية وشهرية — الوضع الليلي — نسخ احتياطي — تسجيل الحضور',
    v10notes: 'الإصدار الأول: إدارة الحلقات والطلاب وتصدير Excel',

    // Contact (extra keys for HTML data-i18n)
    contactUsTitle: 'تواصل معنا',
    contactUsDesc: 'إذا كان لديك اقتراح، مشكلة تقنية، أو طلب خاص، يسعدنا تواصلك مع برنامج الهدى الإسلامي.',
    teacherNameOptional: 'اسم المعلم (اختياري)',
    teacherNameContactPh: 'اكتب اسمك',
    subject: 'الموضوع', message: 'الرسالة',
    subjectSuggestion: 'اقتراح تطوير', subjectBug: 'مشكلة تقنية',
    subjectDataInquiry: 'استفسار عن البيانات', subjectSupport: 'طلب دعم', subjectOther: 'أخرى',
    messagePh: 'اكتب رسالتك هنا...',
    sendMessage: 'إرسال الرسالة',
    pleaseWriteMessage: 'يرجى كتابة الرسالة قبل الإرسال',
    contactEmailLabel: 'البريد الإلكتروني للرد عليك',
    contactEmailPh: 'example@email.com',
    invalidEmail: 'يرجى إدخال بريد إلكتروني صحيح',
    contactSending: 'جاري الإرسال...',
    contactSentSuccess: 'تم إرسال رسالتك بنجاح! سنتواصل معك عبر البريد الإلكتروني قريباً إن شاء الله.',
    contactSendError: 'تعذر إرسال الرسالة حالياً. يرجى المحاولة لاحقاً أو مراسلتنا مباشرة عبر البريد.',
    contactDirectNote: 'سيتم إرسال رسالتك مباشرة إلى فريق التطبيق، وسنرد عليك عبر بريدك الإلكتروني.',
    teacherNameEmail: 'اسم المعلم', messageEmail: 'الرسالة',
    sentFromApp: 'تم الإرسال من تطبيق Tahfidh Tracker',

    // Dates
    hijriDate: 'التاريخ الهجري', gregorianDate: 'التاريخ الميلادي',

    // About
    aboutTitle: 'برنامج الهدى الإسلامي | Al Hudaa Islamic Program', aboutSub: 'Al Hudaa Islamic Program',
    aboutDesc: 'تطبيق إدارة التحفيظ لمساعدة معلمي القرآن في متابعة بيانات الطلاب وتسجيل الحفظ والمراجعة اليومية',
    aboutDescEn: 'Designed to help Quran teachers track student progress, record daily memorization & revision, and send reports to parents.',
    whatsNew: 'ما الجديد | What\'s New',
    footer: 'تطوير وتشغيل برنامج الهدى الإسلامي',

    // Reports
    rptWeekly: 'تقرير أسبوعي', rptMonthly: 'تقرير شهري',
    rptStudent: 'الطالب:', rptNoRecords: 'لا توجد سجلات هذا الأسبوع.',
    rptTahfidh: 'حفظ:', rptErrors: 'أخطاء الحفظ:',
    rptRating: 'تقييم:', rptMurajaah: 'مراجعة:', rptMurajaahErrors: 'أخطاء:',
    rptTotalErrors: 'إجمالي أخطاء الحفظ:', rptDays: 'أيام التسجيل:',
    rptAbsences: 'غياب:', rptLate: 'تأخر:',
    rptErrorsSuffix: 'أخطاء', rptSignature: '— متتبع التحفيظ | برنامج الهدى الإسلامي',

    noExportData: 'لا توجد بيانات للتصدير',

    // Exam fields
    examJuzCount: 'عدد أجزاء الاختبار',
    examPercentage: 'نسبة الاختبار %',
    examNotes: 'ملاحظات الاختبار',
    examJuzPh: 'مثال: 3',
    examPercentPh: 'مثال: 85',
    examNotesPh: 'ملاحظات عن أداء الطالب في الاختبار...',

    // Report format
    rptGreeting: 'السلام عليكم ورحمة الله وبركاته',
    rptIntro: 'يسرنا مشاركة التقرير الأسبوعي للطالب:',
    rptNewMemorization: 'الحفظ الجديد:',
    rptRevision: 'المراجعة:',
    rptFrom: 'من',
    rptTo: 'إلى',
    rptWeeklyRating: 'التقييم الأسبوعي:',
    rptClosing: 'نسأل الله أن يبارك في حفظه ويثبته ويجعله من أهل القرآن.',
    rptBarakallah: 'بارك الله فيكم.',
    rptClassName: '—',

    // Student Detail
    studentDetail: 'بيانات الطالب',
    studentInfo: 'معلومات الطالب',
    phoneLabel: 'الهاتف',
    lastSurahLabel: 'آخر سورة محفوظة',
    notesLabel: 'ملاحظات',
    noPhone: 'غير مسجل',
    noNotes: 'لا توجد ملاحظات',
    noLastSurah: 'غير محدد',
    attendanceSummary: 'ملخص الحضور',
    totalAbsences: 'إجمالي الغياب',
    totalLate: 'إجمالي التأخر',
    examInfo: 'بيانات الاختبار',
    examJuz: 'أجزاء الاختبار',
    examPercent: 'نسبة الاختبار',
    recentRecords: 'آخر السجلات',
    noRecordsYet: 'لا توجد سجلات بعد',
    sendWeeklyReport: 'إرسال تقرير أسبوعي لولي الأمر',
    sendMonthlyReport: 'إرسال تقرير شهري لولي الأمر',
    editStudent: 'تعديل بيانات الطالب',
    newMemorization: 'حفظ جديد',
    revision: 'مراجعة',

    // Theme Picker
    themeSection: 'لون السمة',
    themeNone: 'افتراضي', themeNavy: 'كحلي', themeSage: 'زمردي', themeSlate: 'رمادي', themeRose: 'وردي', themeGreen: 'زمردي', themePink: 'وردي', themePurple: 'رمادي', themeArabic: 'أنماط عربية',
    themeFlower: 'أزهار', themeBg: 'خلفية كاملة',

    // Share
    shareSection: 'شارك التطبيق',
    shareDesc: 'شارك Tahfidh Tracker مع المعلمين والزملاء',
    shareBtn: 'مشاركة التطبيق',
    shareCopied: 'تم نسخ الرابط!',

    // Quran Reader
    quran: 'القرآن', quranTitle: 'القرآن الكريم', quranSubtitle: 'تلاوة وقراءة',
    allJuz: 'كل الأجزاء', ayahs: 'آية', loadingQuran: 'جاري تحميل المصحف...',
    quranLoadError: 'فشل تحميل بيانات القرآن. يرجى المحاولة مرة أخرى.',
    quranIndex: 'الفهرس (سورة / جزء / صفحة)',
    quranBookmarks: 'الإشارات المرجعية',
    quranFontSize: 'حجم الخط',
    quranFontReset: 'عادي',
    quranReciter: 'القارئ',
    quranSpeed: 'السرعة',
    quranPrevPage: 'السابقة',
    quranNextPage: 'التالية',
    quranTapToPlay: 'اضغط للاستماع لتلاوة الصفحة',
    quranJumpTitle: 'الانتقال السريع',
    quranTabSurah: 'السورة',
    quranTabJuz: 'الجزء',
    quranTabPage: 'الصفحة',
    quranSearchSurah: 'ابحث عن سورة أو آية...',
    quranWakeLockLabel: 'إبقاء الشاشة مضاءة أثناء القراءة',
    quranEnterPage: 'أدخل رقم الصفحة (1 - 604)',
    quranGo: 'انتقال',

// Rate Us
rateSectionTitle: "قيّمنا",
rateCardTitle: "قيّم التطبيق",
rateCardSubtitle: "ساعدنا في تحسين Tahfidh Tracker",
rateModalTitle: "قيّم Tahfidh Tracker",
rateNamePh: "الاسم (اختياري)",
rateMsgPh: "اقتراحات / كيف يمكننا التحسين؟ (اختياري)",
send: "إرسال",
cancel: "إلغاء",
ok: "حسنًا",
selectRating: "اختر عدد النجوم أولاً",
thankTitle: "شكرًا لك!",
thankMsg: "شكرًا لتقييمك.",

    // Photo Upload
    teacherPhotoLabel: 'شعار الحلقة (اختياري)',
    studentPhotoLabel: 'صورة الطالب (اختياري)',
    uploadPhoto: 'رفع صورة',
    removePhoto: 'حذف الصورة',

    // Phone required
    phoneRequired: 'رقم هاتف ولي الأمر *',

    // Report Format Modal
    reportFmtTitle: 'اختر صيغة التقرير',
    reportFmtPdf: 'PDF – طباعة / حفظ',
    reportFmtImg: 'صورة (PNG)',
    reportFmtMsg: 'رسالة – WhatsApp',

    // New course
    courseQaida: 'القاعدة',

    // Attendance
    attendance: 'الحضور', excused: 'معذور',

    // Record toggles & fields
    tahfidhToggle: 'تفعيل الحفظ', murajaahToggle: 'تفعيل المراجعة',
    mistakes: 'الأخطاء', score: 'الدرجة', grade: 'التقييم',
    startedFrom: 'بدأ من', endedAt: 'انتهى إلى',
    bookName: 'اسم الكتاب', fromPage: 'من صفحة', toPage: 'إلى صفحة',
    acceptable: 'مقبول', needsImprovement: 'يحتاج تحسين',
    takeRecord: 'تسجيل يومي', selectDate: 'اختر التاريخ',

    // Student profile tabs
    tabOverview: 'نظرة عامة', tabRecords: 'السجلات', tabProgress: 'التقدم',

    // Class time picker
    salahTime: 'وقت الصلاة', customTime: 'وقت مخصص',
    fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر',
    maghrib: 'المغرب', isha: 'العشاء',

    // Class Settings, Holidays & Push Notifications
    classSettingsTitle: 'إعدادات الحلقة والجدول',
    holidayManagerTitle: 'إدارة الإجازات',
    holidayManagerDesc: 'أضف فترات الإجازة لإيقاف التنبيهات والغياب التلقائي وإظهارها كإجازة في التقارير الشهرية.',
    holidayStartDate: 'تاريخ البداية',
    holidayEndDate: 'تاريخ النهاية',
    holidayLabelOpt: 'اسم الإجازة (اختياري)',
    holidayLabelPh: 'مثال: إجازة منتصف الفصل',
    addHolidayBtn: 'إضافة إجازة',
    noHolidaysYet: 'لا توجد إجازات مسجلة بعد',
    scheduleNotifTitle: 'جدول الحلقة والتنبيهات الذكية',
    classReminderTime: 'وقت الحلقة (للتنبيه)',
    classTimezone: 'المنطقة الزمنية',
    weekendDaysLabel: 'أيام العطلة الأسبوعية (لا تنبيه ولا غياب تلقائي)',
    autoAbsentCutoffLabel: 'وقت اعتماد الغياب التلقائي للطلاب غير المسجلين',
    autoAbsentCutoffHint: 'يُعتمد الغياب تلقائياً بعد هذا الوقت في أيام الدراسة العادية فقط (لا يُطبّق في الإجازات أو العطلة الأسبوعية).',
    saveScheduleBtn: 'حفظ الجدول',
    enableRemindersTitle: 'تفعيل تنبيهات وقت الحلقة',
    enableRemindersDesc: 'إشعار يومي في وقت الحلقة (يتوقف تلقائياً في الإجازات والعطلة الأسبوعية)',
    testNotificationBtn: 'إرسال إشعار تجريبي',
    notificationsVerifiedBadge: 'تم التحقق من الإشعارات',
    notifTimingTriggeredLabel: 'وقت الإرسال',
    notifTimingDisplayedLabel: 'وقت الظهور',
    notifTimingDelayLabel: 'زمن التأخير',
    pinLockSection: 'قفل التطبيق (رمز PIN)',
    pinLockTitle: 'تفعيل قفل برمز PIN (4 أرقام)',
    pinLockDesc: 'حماية بيانات الحلقات والطلاب برمز سري مشفّر على هذا الجهاز',
    pinLockEnabledStatus: 'القفل مفعّل على هذا الجهاز',
    pinLockDisabledStatus: 'القفل غير مفعّل',
    changePinBtn: 'تغيير الرمز',
    lockNowBtn: 'قفل الآن',
    // Session Types, Exams & Multi-Format Export
    sessionDefaultLabel: 'نوع الجلسة الافتراضي للحلقة',
    sessionTypeLabel: 'نوع الجلسة لهذا الطالب',
    sessionTahfidh: 'تحفيظ (حفظ ومراجعة)',
    sessionExam: 'اختبار',
    sessionDars: 'درس / محاضرة',
    darsTopicLabel: 'موضوع الدرس / المحاضرة',
    darsTopicPh: 'عن ماذا كان الدرس أو المحاضرة؟',
    sessionNoteLabel: 'ملاحظات',
    tabExams: 'الاختبارات',
    examRecordTitle: 'سجل الاختبارات',
    noExamsYet: 'لا توجد اختبارات مسجلة بعد',
    shareExportRecord: 'مشاركة / تصدير السجل',
    startLiveExam: 'بدء الاختبار المباشر (دون إنترنت)',
    juzOrderSection: 'ترتيب ترقيم الأجزاء',
    juzOrderDesc: 'اختر نظام ترقيم الأجزاء المستخدم في حلقتك للاختبارات والتقارير',
    juzOrderStandardTitle: 'الترتيب العادي للمصحف',
    juzOrderStandardEx: 'الجزء 1 = الم (البقرة) ← الجزء 30 = عمّ',
    juzOrderReverseTitle: 'الترتيب العكسي للحفظ',
    juzOrderReverseEx: 'الجزء 1 = عمّ ← الجزء 30 = الم (البقرة)',
    classSessionTitle: 'نوع جلسة الحلقة',
    bulkDarsDate: 'التاريخ',
    bulkDarsStudents: 'الطلاب',
    selectAllStudents: 'تحديد الكل',
    saveToAllStudents: 'حفظ لجميع الطلاب',
    liveQuestionCount: 'عدد الأسئلة:',
    liveNewPassages: 'مواضع جديدة',
    liveSwapQuestion: 'تبديل السؤال',
    livePrevQuestion: 'السؤال السابق',
    liveShowMoreLines: 'إظهار أسطر إضافية',
    liveNextQuestion: 'السؤال التالي',
    liveUndoLast: 'تراجع',
    liveResetScore: 'تصفير',
    liveFinishSave: 'إنهاء وحفظ الاختبار',
    postExamSavedTitle: 'تم حفظ النتيجة — إرسال لولي الأمر؟',
    postExamSendMsg: 'إرسال رسالة واتساب',
    postExamCopyMsg: 'نسخ رسالة النتيجة',
    postExamSendPic: 'إرسال صورة',
    postExamSendPdf: 'إرسال PDF',
    postExamDone: 'تم — العودة للسجل',
    iosPushHint: 'لمستخدمي iPhone / iPad (Safari): لتفعيل إشعارات الويب، اضغط زر المشاركة (Share) ثم اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen) وافتح التطبيق من الشاشة الرئيسية.',
    editClassDetails: 'تعديل بيانات الحلقة والرسوم',
    deleteStudent: 'حذف الطالب',
    confirmDeleteStudentTitle: 'تأكيد حذف الطالب',
    studentDetailsSwipe: 'ملف الطالب',
    addStudentBtnLabel: 'إضافة طالب',
    privacyTermsTitle: 'الشروط وسياسة الخصوصية',
    privacyTermsSub: 'الملكية، التخزين المحلي، ومسؤولية النسخ الاحتياطي',
    ownedByAlhudaa: 'تطوير وتشغيل برنامج الهدى الإسلامي',
    backupBannerTitle: 'تذكير بالنسخ الاحتياطي',
    backupBannerDesc: 'بياناتك محفوظة على جهازك فقط. احفظ نسخة احتياطية الآن لحمايتها.',
    backupNowBtn: 'نسخ احتياطي الآن',
    backupLaterBtn: 'لاحقاً',
    cardThemeLabel: 'لون شريط بطاقة الحلقة',
    cardThemeNone: 'افتراضي',
    classDaysLabel: 'أيام الحلقة',
    classDaysHint: 'اتركها فارغة إذا كانت الحلقة يومية',
    daySat: 'السبت',
    daySun: 'الأحد',
    dayMon: 'الاثنين',
    dayTue: 'الثلاثاء',
    dayWed: 'الأربعاء',
    dayThu: 'الخميس',
    dayFri: 'الجمعة',
    feeSystemLabel: 'نظام الرسوم',
    enableLabel: 'تفعيل',
    feePeriodLabel: 'دورية الرسوم',
    feeMonthly: 'شهري',
    feeWeekly: 'أسبوعي',
    feeTerm: 'فصل دراسي',
    feeCustom: 'مخصص',
    feeCurrencyLabel: 'العملة',
    feeCurrencyPh: 'مثال: SAR، USD، KES، ريال',
    bankTransferOpt: 'التحويل البنكي (اختياري)',
    bankNamePh: 'اسم البنك',
    bankAccountPh: 'رقم الحساب / IBAN',
    eWalletOpt: 'رقم المحفظة (اختياري)',
    eWalletPh: 'رقم المحفظة أو الجوال',
    feeSettingsTitle: 'إعدادات الرسوم',
    feeStartMonthLabel: 'تاريخ بدء الرسوم',
    feeAmountStudentLabel: 'مبلغ الرسوم لهذا الطالب',
    feesRecordTitle: 'سجل الرسوم',
    recordNewPayment: 'تسجيل دفعة جديدة',
    amountReceived: 'المبلغ المستلم',
    coversLabel: 'يغطي',
    paymentMethodLabel: 'طريقة الدفع',
    bankTransfer: 'تحويل بنكي',
    walletLabel: 'المحفظة',
    cashLabel: 'نقداً',
    selectPaidPeriods: 'اختر الفترات المدفوعة',
    savePayment: 'حفظ الدفعة',
    teacherNamePhContact: 'اكتب اسمك',
    contactMessagePh: 'اكتب رسالتك هنا...',
    nameOptionalPh: 'الاسم (اختياري)',
    suggestionsOptionalPh: 'اقتراحات أو ملاحظات (اختياري)',
    ratePromptTitle: 'هل أعجبك التطبيق؟',
    ratePromptDesc: 'يسعدنا معرفة رأيك — تقييمك يساعدنا على التحسين المستمر',
    rateLater: 'لاحقاً',
    rateNow: 'تقييم',
    pinSetupTitle: 'إعداد رمز PIN',
    pinCurrentLabel: 'الرمز الحالي (4 أرقام)',
    pinNewLabel: 'رمز PIN الجديد (4 أرقام)',
    pinConfirmLabel: 'تأكيد رمز PIN',
    quranOfflineTitle: 'التلاوات بدون إنترنت',
    quranOfflineReady: 'جاهز بدون إنترنت',
    quranDownloadAll: 'تحميل المصحف كاملاً (114)',
    quranDownloadAllShort: 'تحميل الكل',
    quranDownloadedBadge: 'محمّل بالكامل',
    quranDownloadPage: 'تحميل الصفحة الحالية',
    quranDownloadSurah: 'تحميل السورة الحالية',
    quranDeleteAudio: 'حذف التلاوات المحمّلة',
    quranDeleteReciterAudio: 'حذف تلاوة هذا القارئ',
    quranTabBookmarks: 'العلامات',
    quranLongTapHint: 'اضغط مطولاً على أي آية لحفظ علامة مرجعية',
    bookmarkLabel: 'إشارة مرجعية',
    moreOptionsLabel: 'المزيد',
    back: 'رجوع',
    holidayClassOffTitle: 'إجازة — لا توجد حلقة اليوم',
    weekendClassOffTitle: 'عطلة أسبوعية — لا توجد حلقة',
    classesResumeOn: 'تستأنف الحلقة يوم $1',
    offDayPastDateHint: 'يمكنك اختيار يوم دراسي سابق من «اختر التاريخ» أعلاه لعرض أو تعديل سجل قديم.',
    goToLastClassDay: 'الانتقال لآخر يوم دراسي',
    recordAnyway: 'تسجيل رغم الإجازة',
    hifdhNotes: 'ملاحظات الحفظ',
    murajaahNotes: 'ملاحظات المراجعة',
    confirmDeleteClassTitle: 'تأكيد حذف الحلقة',
    classSettingsEditSwipe: 'إعدادات وتعديل الحلقة',
    classSettingsEditModalTitle: 'إعدادات وتعديل الحلقة',
    openScheduleHolidaysBtn: 'الجدول والإجازات والتنبيهات',
    openFullClassSettingsBtn: 'الإعدادات الكاملة والرسوم',
    classUpdatedMsg: 'تم حفظ تعديلات الحلقة',
    feesRecordBtn: 'سجل الرسوم',
    setupStudentFeeTitle: 'إعداد رسوم الطالب',
    setupStudentFeeDesc: 'حدد مبلغ الرسوم وتاريخ البدء لتسجيل المدفوعات فوراً.',
    saveFeeSetupBtn: 'حفظ إعداد الرسوم',
    feeSetupSavedMsg: 'تم حفظ إعدادات الرسوم',
    sessionLecture: 'درس',
    examModeTopic: 'اختبار موضوعي',
    examModeQuran: 'اختبار قرآن',
    topicExamTitle: 'اختبار القاعدة / الموضوعات',
    examinedTopicsLabel: 'موضوع الاختبار',
    examinedTopicsPh: 'مثال: الحروف الهجائية، حروف المد، صفحات 12–18...',
    examPercentageLabel: 'النسبة المئوية %',
    examTopicRequired: 'يرجى كتابة موضوع الاختبار قبل الحفظ',
    examPercentInvalid: 'يرجى إدخال نسبة مئوية صحيحة بين 0 و 100',
    examPassStatus: 'ناجح',
    examFailStatus: 'راسب',
    sessionDefaultTrack: 'الافتراضي (حسب مسار الطالب)',
    courseTilawah: 'تلاوة',
    trackOptionTahfidh: 'حفظ',
    trackOptionMurajaa: 'مراجعة',
    trackOptionQaida: 'قاعدة',
    trackOptionTilawah: 'تلاوة',
    trackOptionTalqin: 'تلقين',
    regularTracksGroup: 'المسارات اليومية',
    sessionOverridesGroup: 'خيارات إضافية',
    tilawahNotes: 'ملاحظات التلاوة',
    lectureTopicLabel: 'موضوع الدرس',
    lectureTopicPh: 'مثال: آداب طالب العلم، شرح حديث، سيرة...',
    lectureTopicRequired: 'يرجى كتابة موضوع الدرس قبل الحفظ',
    classTrackScopeLabel: 'مسار الحلقة',
    classTrackScopeMixed: 'عام / مختلط (حفظ، مراجعة وجميع المسارات)',
    classTrackScopeQaida: 'القاعدة فقط',
    classJuzOrderLabel: 'ترتيب الأجزاء',
    juzOrderOptStandard: 'الترتيب العادي (من البقرة ١ ← ٣٠)',
    juzOrderOptReverse: 'الترتيب العكسي (من جزء عمّ ٣٠ ← ١)',
    juzOrderOptBoth: 'كلاهما (تحديد لكل طالب)',
    studentJuzOrderLabel: 'ترتيب أجزاء الطالب',
    studentJuzOrderHint: 'يظهر هذا الخيار لأن الحلقة تدعم الترتيبين العادي والعكسي لطلاب الحفظ والمراجعة.',
    appLockSectionTitle: 'قفل التطبيق — قفل الهاتف',
    appLockToggleTitle: 'قفل التطبيق بقفل الهاتف',
    appLockToggleDesc: 'يستخدم رمز قفل الهاتف أو البصمة أو الوجه لفتح التطبيق (بدون كلمة مرور داخلية)',
    appLockActiveDesc: 'قفل الهاتف مفعّل لحماية بيانات الحلقات والطلاب',
    appLockUnavailableMsg: 'يرجى تفعيل رمز قفل الهاتف أو البصمة في إعدادات الجهاز أولاً',
    appLockEnabledToast: 'تم تفعيل قفل التطبيق بقفل الهاتف',
    appLockDisabledToast: 'تم إيقاف قفل التطبيق',
    appLockVerifyRetry: 'تعذّر التحقق — اضغط للمحاولة مجدداً بقفل الهاتف',
    appLockedTitle: 'التطبيق مقفل',
    appLockedDesc: 'استخدم رمز قفل الهاتف أو البصمة لفتح متتبع التحفيظ',
    unlockWithPhoneBtn: 'فتح بقفل الهاتف',
    contactRowSubtitle: 'اقتراح، مشكلة تقنية، أو استفسار لفريق برنامج الهدى الإسلامي',
    madrasaProfileSection: 'بيانات المدرسة / المركز',
    madrasaProfileDesc: 'تُستخدم تلقائياً في ترويسة إشعارات الإجازة الرسمية للطلاب وأولياء الأمور.',
    madrasaNameLabel: 'اسم المدرسة / المركز',
    madrasaNamePh: 'مثال: مركز الهدى لتحفيظ القرآن الكريم',
    madrasaLogoLabel: 'شعار المدرسة / المركز (اختياري)',
    saveMadrasaProfileBtn: 'حفظ بيانات المدرسة',
    madrasaProfileSavedMsg: 'تم حفظ بيانات المدرسة بنجاح',
    holidaySavedModalTitle: 'تم حفظ الإجازة',
    holidaySavedModalDesc: 'هل تود إنشاء وإرسال إشعار الإجازة الرسمي للطلاب وأولياء الأمور الآن؟',
    sendHolidayNoticeNow: 'إرسال إشعار الإجازة الآن',
    sendHolidayNoticeLater: 'إرسال لاحقاً',
    sendHolidayNoticeBtn: 'إرسال الإشعار',
    holidayNoticeComposerTitle: 'إشعار الإجازة الرسمي',
    noticeLanguageLabel: 'لغة الإشعار',
    noticeLangBilingual: 'عربي + إنجليزي',
    noticeOccasionLabel: 'المناسبة / عنوان الإجازة',
    noticeResumeDateLabel: 'تاريخ العودة للدراسة',
    noticeIncludeHijriLabel: 'إظهار التاريخ الهجري بجانب الميلادي',
    noticeFormalNoteLabel: 'ملاحظة رسمية (اختياري)',
    noticePreviewLabel: 'معاينة الإشعار',
    noticeFormatCard: 'بطاقة (صورة)',
    noticeFormatText: 'رسالة نصية',
    noticeSharePicture: 'مشاركة كصورة',
    noticeDownloadPng: 'تحميل PNG',
    noticeCopyImage: 'نسخ الصورة',
    noticeShareText: 'مشاركة النص',
    noticeCopyMessage: 'نسخ الرسالة',
    teacherAbsenceSectionTitle: 'إشعار اعتذار المعلم',
    teacherAbsenceSectionDesc: 'أرسل إشعار اعتذار رسمي للطلاب مع حماية سجل الحضور حتى لا يُحتسب الطلاب غائبين في الجلسات الملغاة.',
    createTeacherAbsenceBtn: 'إنشاء إشعار اعتذار',
    noTeacherAbsencesYet: 'لا توجد إشعارات اعتذار مسجلة بعد',
    teacherAbsenceComposerTitle: 'إشعار اعتذار المعلم',
    teacherAbsenceDateLabel: 'تاريخ الجلسة',
    teacherAbsenceModeLabel: 'حالة الجلسة',
    teacherAbsenceModeCancelled: 'إلغاء الجلسة',
    teacherAbsenceModeSelfStudy: 'مراجعة ذاتية',
    teacherAbsenceModeSubstitute: 'تعيين معلم بديل',
    teacherAbsenceSubLabel: 'اسم المعلم البديل',
    teacherAbsenceSubPh: 'اكتب اسم المعلم البديل',
    teacherAbsenceProtectToggle: 'عدم احتساب الطلاب غائبين (معذورون — إشعار اعتذار المعلم)',
    teacherAbsenceProtectHint: 'يحمي نسبة حضور الطلاب ويُظهر إشعار اعتذار المعلم بوضوح في التقرير الأسبوعي.',
    teacherAbsenceSubAttHint: 'سيبقى تسجيل الحضور المعتاد مفعّلاً ليتمكن المعلم البديل من تسجيل الطلاب بشكل طبيعي.',
    saveTeacherAbsenceBtn: 'حفظ الإشعار وتطبيق الحماية',
    undoTeacherAbsenceBtn: 'حذف وإلغاء الحماية',
    viewResendNoticeBtn: 'عرض / إعادة إرسال',
    teacherAbsenceDailyTitle: 'إشعار اعتذار المعلم',
    teacherAbsenceDailyDesc: 'لم تُعقد الحلقة في هذا التاريخ، ويُعدّ الطلاب معذورين دون احتساب غياب أو التأثير على نسبة الحضور.',
    teacherAbsenceOverrideBtn: 'فتح تسجيل الحضور (عُقدت الجلسة)',
    teacherAbsenceCellLabel: 'اعتذار المعلم',
    teacherAbsenceCompactLabel: 'ع.م',
    sendThisExamResult: 'إرسال نتيجة هذا الاختبار',
    sendAllExamsResultsFile: 'إرسال ملف جميع نتائج الاختبارات',
    teacherAbsenceFromDateLabel: 'من تاريخ (أول يوم غياب)',
    teacherAbsenceToDateLabel: 'إلى تاريخ (آخر يوم غياب)',
    teacherAbsenceResumeDateLabel: 'تاريخ عودة المعلم / استئناف الحلقة',
    recentAbsenceNoticesTitle: 'إشعارات الاعتذار الأخيرة',
    reportSentShortBadge: 'تم الإرسال',
    unmarkReportSentBtn: 'إلغاء التحديد',
    classHolidaysPageTitle: 'إجازات الفصل',
    classHolidaysRowSub: 'تسجيل وإدارة إجازات الحلقات وإرسال الإشعارات الرسمية',
    manageHolidaysBtn: 'إدارة إجازات الفصل',
    selectClassLabel: 'اختر الحلقة',
    teacherAbsenceRowSub: 'إنشاء وإرسال إشعارات اعتذار المعلم وحماية سجل الحضور',
    noClasses: 'لا توجد حلقات بعد',
    addClass: 'إضافة حلقة جديدة',
    imageQualityTip: 'للطباعة أو الإرسال بدون ضغط في واتساب/تيليجرام، حمّل صورة PNG وأرسلها كملف/مستند.',
    teacherGenderPrefLabel: 'صيغة الخطاب (جنس المعلم)',
    teacherGenderPrefHint: 'تُضبط تلقائياً صيغ التقارير والإشعارات الرسمية في العربية دون استخدام صيغ مزدوجة.',
    teacherGenderConfirmPrompt: 'يرجى تأكيد اختيار الصيغة المفضلة (ذكر / أنثى) لتخصيص الإشعارات والتقارير العربية تلقائياً.',
    genderMaleBtn: 'ذكر (المعلم)',
    genderFemaleBtn: 'أنثى (المعلمة)',
    classStudentGenderLabel: 'فئة طلاب الحلقة',
    classStudentGenderMale: 'الطلاب (ذكور)',
    classStudentGenderFemale: 'الطالبات (إناث)',
    classStudentGenderMixed: 'الطلاب والطالبات (مختلط)',
    substituteGenderLabel: 'جنس البديل',
    teacherGenderSavedMsg: 'تم تحديث صيغة الخطاب بنجاح',
},

  en: {
    // Nav
    home: 'Home', settings: 'Settings', contact: 'Contact',
    students: 'Students', records: 'Records', record: 'Record',

    // Home
    appTitle: 'Tahfidh Tracker', appSub: 'Tahfidh Management System',
    classes: 'Classes', addNewClass: 'Add New Class',
    noClassesYet: 'No classes yet',
    noClassesHint: 'Tap the button below to add your first class',
    teacher: 'Teacher', student: 'student', progressToday: 'Today\'s progress',
    edit: 'Edit',
    confirmDeleteClass: 'Delete class "$1"?\nAll students and records will be permanently deleted.',

    // Class page
    teacherLabel: 'Teacher:', studentCount: 'Students',
    weeklyReport: 'Weekly Report', monthlyReport: 'Monthly Report',
    exportExcel: 'Export Excel',
    searchStudent: 'Search student', searchPlaceholder: 'Type student name...',
    noStudents: 'No students in this class', noResults: 'No results found',
    absences: 'Absences', late: 'Late',
    recordedToday: 'Recorded today', notRecorded: 'Not recorded today',
    absent: 'Absent', lateLabel: 'Late', present: 'Present',
    openRecord: 'Open Record', noStudentsAlert: 'No students',
    confirmDeleteStudent: 'Delete student "$1"?\nAll records will be deleted.',

    // Record page
    studentRecord: 'Student Record', date: 'Date',
    tahfidh: 'Tahfidh (Memorization)', murajaah: 'Murājaʿah (Revision)',
    fromSurah: 'From Surah', toSurah: 'To Surah',
    fromAyah: 'From Ayah', toAyah: 'To Ayah',
    errors: 'Errors', rating: 'Rating',
    saveRecord: 'Save Today\'s Record', savedAlert: 'Record saved',
    chooseSurah: '-- Choose Surah --',
    excellent: 'Excellent', veryGood: 'Very Good', good: 'Good', weak: 'Weak',

    // Add class
    addClassTitle: 'Add New Class', editClassTitle: 'Edit Class',
    className: 'Class Name', teacherName: 'Teacher Name',
    teacherGender: 'Teacher Gender', teacherGenderMale: 'Male', teacherGenderFemale: 'Female',
    classTime: 'Class Time', classTimeMorning: 'Morning', classTimeEvening: 'Evening',
    notes: 'Notes (optional)', teacherNotes: 'Teacher Notes',
    classNamePh: 'e.g. Beginners Class', teacherPh: 'e.g. Abdullah',
    notesPh: 'Any additional info...',
    saveClass: 'Save Class', deleteClass: 'Delete Class',
    enterClassName: 'Please enter class name',
    confirmDeleteClassFull: 'Delete class "$1"?\nAll students and records will be deleted.',

    // Add student
    addStudentTitle: 'Add Student', editStudentTitle: 'Edit Student',
    studentName: 'Student Name', gender: 'Gender',
    male: 'Male', female: 'Female',
    phone: 'Phone (optional)', lastSurah: 'Last Memorized Surah',
    fullNamePh: 'Full name', phonePh: '+966...',
    saveStudent: 'Save Student', deleteStudent: 'Delete Student',
    enterStudentName: 'Please enter student name',
    confirmDeleteStudentFull: 'Delete student "$1"?\nAll records will be deleted.',

    // Settings
    settingsTitle: 'Settings',
    appearance: 'Appearance', darkMode: 'Dark Mode',
    darkModeDesc: 'Dark background easy on the eyes',
    enable: 'Enable', disable: 'Disable',
    langSection: 'Language', langLabel: 'App Language',
    langDesc: 'Change interface and report language',
    backup: 'Backup & Restore',
    exportData: 'Export Data (JSON)',
    importLabel: 'Import Backup',
    importData: 'Import Data',
    danger: 'Danger Zone', clearAll: 'Clear All Data',
    clearWarning: 'All classes, students and records will be permanently deleted',
    contactSection: 'Contact', contactBtn: 'Contact Al Hudaa Islamic Program',
    selectFile: 'Please select a JSON file',
    importSuccess: 'Data imported successfully',
    importFail: 'Import failed. Make sure the file is valid.',
    clearConfirm: 'Are you sure?\nAll data will be permanently deleted and cannot be undone.',
    clearDone: 'All data has been cleared.',

    // Contact
    contactTitle: 'Contact Al Hudaa Islamic Program',
    contactIntro: 'If you have a suggestion, technical issue, or special request, we\'d love to hear from',
    contactHudaa: 'Al Hudaa Islamic Program',
    contactNameLabel: 'Teacher name (optional)', contactNamePh: 'Enter your name',
    contactSubject: 'Subject',
    subSuggestion: 'Feature suggestion', subBug: 'Technical issue',
    subData: 'Data inquiry', subSupport: 'Support request', subOther: 'Other',
    contactMsg: 'Message', contactMsgPh: 'Write your message here...',
    sendMsg: 'Send Message',
    emailNote: 'This will open your email app to send the message',
    emptyMsg: 'Please write a message before sending',
    emailTeacher: 'Teacher', emailMessage: 'Message',
    emailSent: 'Sent from Tahfidh Tracker app',
    notMentioned: 'Not mentioned',

    // Add class (extra keys)
    teacherNameLabel: 'Teacher Name', teacherNamePh: 'e.g. Abdullah',
    notesOptional: 'Notes (optional)',

    // Add student (extra keys)
    addStudent: 'Add Student', studentNameLabel: 'Student Name *',
    studentNamePh: 'Full name', phoneOptional: 'Phone (optional)',
    courseLabel: 'Course', courseHifdh: 'Hifdh', courseTalqin: 'Talqin', courseMurajaah: 'Murajaah',

    // Record page (extra)
    noHifdhToday: 'No Hifdh Today', hifdhOff: 'Hifdh is off today',

    // Settings (extra keys)
    languageSection: 'Language', languageLabel: 'App Language',
    languageDesc: 'Arabic or English',
    appearanceSection: 'Appearance', darkModeLabel: 'Dark Mode',
    backupSection: 'Backup & Restore', importBackup: 'Import Backup',
    dangerSection: 'Danger Zone', clearAllData: 'Clear All Data',
    contactAlHudaa: 'Contact Al Hudaa Islamic Program',
    v13notes: 'Quran reader — Student exams — Enhanced Islamic reports — Custom icons',
    v12notes: 'English language support — Bilingual reports for parents',
    v11notes: 'Tahfidh & revision with 114 surahs — Weekly & monthly reports — Dark mode — Backup — Attendance',
    v10notes: 'First release: Class & student management, Excel export',

    // Contact (extra keys)
    contactUsTitle: 'Contact Us',
    contactUsDesc: 'If you have a suggestion, technical issue, or special request, we\'d love to hear from you.',
    teacherNameOptional: 'Teacher name (optional)',
    teacherNameContactPh: 'Enter your name',
    subject: 'Subject', message: 'Message',
    subjectSuggestion: 'Feature suggestion', subjectBug: 'Technical issue',
    subjectDataInquiry: 'Data inquiry', subjectSupport: 'Support request', subjectOther: 'Other',
    messagePh: 'Write your message here...',
    sendMessage: 'Send Message',
    pleaseWriteMessage: 'Please write a message before sending',
    contactEmailLabel: 'Your Email (for replies)',
    contactEmailPh: 'example@email.com',
    invalidEmail: 'Please enter a valid email address',
    contactSending: 'Sending...',
    contactSentSuccess: 'Your message was sent successfully! We will get back to you via email soon, inshaAllah.',
    contactSendError: 'Unable to send message right now. Please try again later or email us directly.',
    contactDirectNote: 'Your message is sent directly to our team, and we will reply to your email address.',
    teacherNameEmail: 'Teacher', messageEmail: 'Message',
    sentFromApp: 'Sent from Tahfidh Tracker app',

    // Dates
    hijriDate: 'Hijri Date', gregorianDate: 'Gregorian Date',

    // About
    aboutTitle: 'Al Hudaa Islamic Program | برنامج الهدى الإسلامي', aboutSub: 'برنامج الهدى الإسلامي',
    aboutDesc: 'Designed to help Quran teachers track student progress, record daily memorization & revision, and send reports to parents.',
    aboutDescEn: 'تطبيق إدارة حلقات التحفيظ مصمم لمساعدة المعلمين في متابعة بيانات الطلاب.',
    whatsNew: 'What\'s New',
    footer: 'Developed and operated by Al Hudaa Islamic Program',

    // Reports
    rptWeekly: 'Weekly Report', rptMonthly: 'Monthly Report',
    rptStudent: 'Student:', rptNoRecords: 'No records this week.',
    rptTahfidh: 'Tahfidh:', rptErrors: 'Tahfidh errors:',
    rptRating: 'Rating:', rptMurajaah: 'Revision:', rptMurajaahErrors: 'errors:',
    rptTotalErrors: 'Total tahfidh errors:', rptDays: 'Days recorded:',
    rptAbsences: 'Absences:', rptLate: 'Late:',
    rptErrorsSuffix: 'errors', rptSignature: '— Tahfidh Tracker | Al Hudaa Islamic Program',

    noExportData: 'No data to export',

    // Exam fields
    examJuzCount: 'Exam Juz Count',
    examPercentage: 'Exam Percentage %',
    examNotes: 'Exam Notes',
    examJuzPh: 'e.g. 3',
    examPercentPh: 'e.g. 85',
    examNotesPh: 'Notes about exam performance...',

    // Report format
    rptGreeting: 'Assalamu \'alaykum wa rahmatullahi wa barakatuh,',
    rptIntro: 'We are pleased to share the weekly progress report of the student:',
    rptNewMemorization: 'New Memorization (Tahfidh):',
    rptRevision: 'Revision (Muraja\'ah):',
    rptFrom: 'From',
    rptTo: 'to',
    rptWeeklyRating: 'Weekly Rating:',
    rptClosing: 'We ask Allah to bless the student\'s learning and grant them steadfastness.',
    rptBarakallah: 'Barakallahu feekum.',
    rptClassName: '—',

    // Student Detail
    studentDetail: 'Student Details',
    studentInfo: 'Student Information',
    phoneLabel: 'Phone',
    lastSurahLabel: 'Last Memorized Surah',
    notesLabel: 'Notes',
    noPhone: 'Not registered',
    noNotes: 'No notes',
    noLastSurah: 'Not specified',
    attendanceSummary: 'Attendance Summary',
    totalAbsences: 'Total Absences',
    totalLate: 'Total Late',
    examInfo: 'Exam Information',
    examJuz: 'Exam Juz',
    examPercent: 'Exam Percentage',
    recentRecords: 'Recent Records',
    noRecordsYet: 'No records yet',
    sendWeeklyReport: 'Send Weekly Report to Parent',
    sendMonthlyReport: 'Send Monthly Report to Parent',
    editStudent: 'Edit Student',
    newMemorization: 'New Memorization',
    revision: 'Revision',

    // Theme Picker
    themeSection: 'App Accent Theme',
    themeNone: 'Default', themeNavy: 'Navy', themeSage: 'Sage', themeSlate: 'Slate', themeRose: 'Rose', themeGreen: 'Sage', themePink: 'Rose', themePurple: 'Slate', themeArabic: 'Arabic Patterns',
    themeFlower: 'Flowers', themeBg: 'Full Background',

    // Share
    shareSection: 'Share the App',
    shareDesc: 'Share Tahfidh Tracker with teachers and colleagues',
    shareBtn: 'Share App',
    shareCopied: 'Link copied!',

    // Quran Reader
    quran: 'Quran', quranTitle: 'The Noble Quran', quranSubtitle: 'Quran Reader',
    allJuz: 'All Juz', ayahs: 'Ayahs', loadingQuran: 'Loading Quran...',
    quranLoadError: 'Failed to load Quran data. Please try again.',
    quranIndex: 'Index (Surah / Juz / Page)',
    quranBookmarks: 'Bookmarks',
    quranFontSize: 'Font Size',
    quranFontReset: 'Reset',
    quranReciter: 'Reciter',
    quranSpeed: 'Speed',
    quranPrevPage: 'Previous',
    quranNextPage: 'Next',
    quranTapToPlay: 'Tap to play page recitation',
    quranJumpTitle: 'Quick Jump',
    quranTabSurah: 'Surah',
    quranTabJuz: 'Juz',
    quranTabPage: 'Page',
    quranSearchSurah: 'Search Surah or Ayah...',
    quranWakeLockLabel: 'Keep screen awake while reading',
    quranEnterPage: 'Enter page number (1 - 604)',
    quranGo: 'Go',

// Rate Us
rateSectionTitle: "Rate Us",
rateCardTitle: "Rate the App",
rateCardSubtitle: "Help us improve Tahfidh Tracker",
rateModalTitle: "Rate Tahfidh Tracker",
rateNamePh: "Name (optional)",
rateMsgPh: "Recommendation / How can we improve? (optional)",
send: "Send",
cancel: "Cancel",
ok: "OK",
selectRating: "Please select a rating first",
thankTitle: "Thank You!",
thankMsg: "Thank you for your rating.",

    // Photo Upload
    teacherPhotoLabel: 'Class Logo (optional)',
    studentPhotoLabel: 'Student Photo (optional)',
    uploadPhoto: 'Upload Photo',
    removePhoto: 'Remove Photo',

    // Phone required
    phoneRequired: 'Parent Phone Number *',

    // Report Format Modal
    reportFmtTitle: 'Choose Report Format',
    reportFmtPdf: 'PDF – Print / Save',
    reportFmtImg: 'Image (PNG)',
    reportFmtMsg: 'Message – WhatsApp',

    // New course
    courseQaida: 'Qaida',

    // Attendance
    attendance: 'Attendance', excused: 'Excused',

    // Record toggles & fields
    tahfidhToggle: 'Tahfidh On', murajaahToggle: 'Murajaah On',
    mistakes: 'Mistakes', score: 'Score', grade: 'Grade',
    startedFrom: 'Started From', endedAt: 'Ended At',
    bookName: 'Book Name', fromPage: 'From Page', toPage: 'To Page',
    acceptable: 'Acceptable', needsImprovement: 'Needs Improvement',
    takeRecord: 'Take Daily Record', selectDate: 'Select Date',

    // Student profile tabs
    tabOverview: 'Overview', tabRecords: 'Records', tabProgress: 'Progress',

    // Class time picker
    salahTime: 'Salah Time', customTime: 'Custom Time',
    fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr',
    maghrib: 'Maghrib', isha: 'Isha',

    // Class Settings, Holidays & Push Notifications
    classSettingsTitle: 'Class Settings & Schedule',
    holidayManagerTitle: 'Holiday Manager',
    holidayManagerDesc: 'Add holiday date ranges to pause notifications & auto-absent and show collapsed holidays in monthly reports.',
    holidayStartDate: 'Start Date',
    holidayEndDate: 'End Date',
    holidayLabelOpt: 'Holiday Label (optional)',
    holidayLabelPh: 'e.g., Winter Break',
    addHolidayBtn: 'Add Holiday',
    noHolidaysYet: 'No holidays added yet',
    scheduleNotifTitle: 'Class Schedule & Smart Notifications',
    classReminderTime: 'Class Time (Reminder)',
    classTimezone: 'Timezone',
    weekendDaysLabel: 'Weekend Days (no reminders or auto-absent)',
    autoAbsentCutoffLabel: 'Auto-Absent Cutoff Time',
    autoAbsentCutoffHint: 'Unrecorded students are marked Absent after this time on regular class days only (never on weekends or holidays).',
    saveScheduleBtn: 'Save Schedule',
    enableRemindersTitle: 'Enable Class Reminders',
    enableRemindersDesc: 'Daily notification at class time (automatically suppressed on weekends & holidays)',
    testNotificationBtn: 'Send Test Notification',
    notificationsVerifiedBadge: 'Notifications Verified',
    notifTimingTriggeredLabel: 'Triggered At',
    notifTimingDisplayedLabel: 'Displayed At',
    notifTimingDelayLabel: 'Delay',
    pinLockSection: 'App Lock (4-Digit PIN)',
    pinLockTitle: 'Enable 4-Digit PIN Lock',
    pinLockDesc: 'Protect classes and student records with a salted SHA-256 PIN on this device',
    pinLockEnabledStatus: 'App lock is active on this device',
    pinLockDisabledStatus: 'App lock is off',
    changePinBtn: 'Change PIN',
    lockNowBtn: 'Lock Now',
    // Session Types, Exams & Multi-Format Export
    sessionDefaultLabel: 'Class Session Default',
    sessionTypeLabel: 'Student Session Type',
    sessionTahfidh: 'Tahfidh (Hifdh & Murajaa)',
    sessionExam: 'Exam',
    sessionDars: 'Custom Dars / Lecture',
    darsTopicLabel: 'Lesson / Lecture Topic',
    darsTopicPh: 'What was it about?',
    sessionNoteLabel: 'Note',
    tabExams: 'Exams',
    examRecordTitle: 'Exam Record',
    noExamsYet: 'No exams recorded yet',
    shareExportRecord: 'Share / Export Record',
    startLiveExam: 'Start Live Exam (Offline)',
    juzOrderSection: 'Juz Numbering Order',
    juzOrderDesc: 'Choose how Juz numbers are ordered for exams and student reports',
    juzOrderStandardTitle: 'Standard Mushaf Order',
    juzOrderStandardEx: "Juz 1 = Al-Baqarah (الم) → Juz 30 = Juz 'Amma (عمّ)",
    juzOrderReverseTitle: 'Reverse / Memorization Order',
    juzOrderReverseEx: "Juz 1 = Juz 'Amma (عمّ) → Juz 30 = Al-Baqarah (الم)",
    classSessionTitle: 'Class Session',
    bulkDarsDate: 'Date',
    bulkDarsStudents: 'Students',
    selectAllStudents: 'Select All',
    saveToAllStudents: 'Save to All Students',
    liveQuestionCount: 'Questions:',
    liveNewPassages: 'New Passages',
    liveSwapQuestion: 'Swap Question',
    livePrevQuestion: 'Previous Question',
    liveShowMoreLines: 'Show More Lines',
    liveNextQuestion: 'Next Question',
    liveUndoLast: 'Undo Last',
    liveResetScore: 'Reset',
    liveFinishSave: 'Finish & Save Exam',
    postExamSavedTitle: 'Result Saved — Send to Parent?',
    postExamSendMsg: 'Send WhatsApp Message',
    postExamCopyMsg: 'Copy Result Message',
    postExamSendPic: 'Send Picture',
    postExamSendPdf: 'Send PDF',
    postExamDone: 'Done — Back to Record',
    iosPushHint: 'iOS Safari tip: Tap Share → Add to Home Screen and open the installed app to enable Web Push notifications.',
    editClassDetails: 'Edit Class Info & Fees',
    deleteStudent: 'Delete Student',
    confirmDeleteStudentTitle: 'Confirm Delete Student',
    studentDetailsSwipe: 'Student Details',
    addStudentBtnLabel: 'Add Student',
    privacyTermsTitle: 'Terms of Use & Privacy Policy',
    privacyTermsSub: 'Ownership, local-only storage & backup responsibility',
    ownedByAlhudaa: 'تطوير وتشغيل برنامج الهدى الإسلامي',
    backupBannerTitle: 'Backup Reminder',
    backupBannerDesc: 'Your records are stored locally on this device. Export a backup to keep them safe.',
    backupNowBtn: 'Export Backup',
    backupLaterBtn: 'Later',
    cardThemeLabel: 'Class Card Accent',
    cardThemeNone: 'Default',
    classDaysLabel: 'Class Days',
    classDaysHint: 'Leave empty if the class meets daily',
    daySat: 'Saturday',
    daySun: 'Sunday',
    dayMon: 'Monday',
    dayTue: 'Tuesday',
    dayWed: 'Wednesday',
    dayThu: 'Thursday',
    dayFri: 'Friday',
    feeSystemLabel: 'Fee System',
    enableLabel: 'Enable',
    feePeriodLabel: 'Fee Period',
    feeMonthly: 'Monthly',
    feeWeekly: 'Weekly',
    feeTerm: 'Term',
    feeCustom: 'Custom',
    feeCurrencyLabel: 'Currency',
    feeCurrencyPh: 'e.g. SAR, USD, KES',
    bankTransferOpt: 'Bank Transfer (optional)',
    bankNamePh: 'Bank name',
    bankAccountPh: 'Account number / IBAN',
    eWalletOpt: 'Wallet Number (optional)',
    eWalletPh: 'Wallet number or ID',
    feeSettingsTitle: 'Fee Settings',
    feeStartMonthLabel: 'Fee Start Month',
    feeAmountStudentLabel: 'Fee Amount for This Student',
    feesRecordTitle: 'Fee Record',
    recordNewPayment: 'Record New Payment',
    amountReceived: 'Amount Received',
    coversLabel: 'Covers',
    paymentMethodLabel: 'Payment Method',
    bankTransfer: 'Bank Transfer',
    walletLabel: 'Wallet',
    cashLabel: 'Cash',
    selectPaidPeriods: 'Select Paid Periods',
    savePayment: 'Save Payment',
    teacherNamePhContact: 'Enter your name',
    contactMessagePh: 'Write your message here...',
    nameOptionalPh: 'Name (optional)',
    suggestionsOptionalPh: 'Suggestions or feedback (optional)',
    ratePromptTitle: 'Enjoying Tahfidh Tracker?',
    ratePromptDesc: 'Your feedback helps us keep improving the app for teachers.',
    rateLater: 'Later',
    rateNow: 'Rate',
    pinSetupTitle: 'Set Up PIN',
    pinCurrentLabel: 'Current PIN (4 digits)',
    pinNewLabel: 'New PIN (4 digits)',
    pinConfirmLabel: 'Confirm PIN',
    quranOfflineTitle: 'Offline Recitations',
    quranOfflineReady: 'Offline ready',
    quranDownloadAll: 'Download Full Quran (114)',
    quranDownloadAllShort: 'Download All',
    quranDownloadedBadge: 'Downloaded',
    quranDownloadPage: 'Download Current Page',
    quranDownloadSurah: 'Download Current Surah',
    quranDeleteAudio: 'Delete Downloaded Audio',
    quranDeleteReciterAudio: 'Delete Offline Audio',
    quranTabBookmarks: 'Bookmarks',
    quranLongTapHint: 'Long-press any Ayah to save a bookmark',
    bookmarkLabel: 'Bookmark',
    moreOptionsLabel: 'More options',
    back: 'Back',
    holidayClassOffTitle: 'Holiday — Class Off',
    weekendClassOffTitle: 'Weekend — Class Off',
    classesResumeOn: 'Classes resume on $1',
    offDayPastDateHint: 'You can pick a previous regular class day in the date picker above to view or edit an earlier record.',
    goToLastClassDay: 'Go to Last Class Day',
    recordAnyway: 'Record Anyway',
    hifdhNotes: 'Hifdh Notes',
    murajaahNotes: 'Murajaa Notes',
    confirmDeleteClassTitle: 'Confirm Delete Class',
    classSettingsEditSwipe: 'Class Settings & Edit',
    classSettingsEditModalTitle: 'Class Settings & Edit',
    openScheduleHolidaysBtn: 'Schedule, Holidays & Reminders',
    openFullClassSettingsBtn: 'Full Class & Fee Settings',
    classUpdatedMsg: 'Class updated',
    feesRecordBtn: 'Fees Record',
    setupStudentFeeTitle: 'Set Up Student Fee',
    setupStudentFeeDesc: 'Set the fee amount and start month to log payments immediately.',
    saveFeeSetupBtn: 'Save Fee Setup',
    feeSetupSavedMsg: 'Fee settings saved',
    sessionLecture: 'Lecture',
    examModeTopic: 'Topic Exam',
    examModeQuran: 'Quran Exam',
    topicExamTitle: 'Topic Exam',
    examinedTopicsLabel: 'Examined Topics',
    examinedTopicsPh: 'e.g., Arabic letters, Madd rules, pages 12–18...',
    examPercentageLabel: 'Percentage (%)',
    examTopicRequired: 'Please enter the examined topics before saving',
    examPercentInvalid: 'Please enter a valid percentage between 0 and 100',
    examPassStatus: 'Pass',
    examFailStatus: 'Fail',
    sessionDefaultTrack: 'Default (By Student Track)',
    courseTilawah: 'Tilawah',
    trackOptionTahfidh: 'Tahfidh',
    trackOptionMurajaa: 'Muraja\'ah',
    trackOptionQaida: 'Qaida',
    trackOptionTilawah: 'Tilawah',
    trackOptionTalqin: 'Talqin',
    regularTracksGroup: 'Regular Tracks',
    sessionOverridesGroup: 'Session Overrides',
    tilawahNotes: 'Tilawah Notes',
    lectureTopicLabel: 'Lecture Topic / Subject',
    lectureTopicPh: 'e.g., Etiquette of seeking knowledge, Hadith, Seerah...',
    lectureTopicRequired: 'Please enter the lecture topic before saving',
    classTrackScopeLabel: 'Class Track Scope',
    classTrackScopeMixed: 'General / Mixed (Tahfidh, Muraja\'ah & All Tracks)',
    classTrackScopeQaida: 'Qaida Only',
    classJuzOrderLabel: 'Juz Numbering Order',
    juzOrderOptStandard: 'Standard Order (1 → 30 / From Al-Baqarah)',
    juzOrderOptReverse: 'Reverse Order (30 → 1 / From Juz Amma)',
    juzOrderOptBoth: 'Both (Choose per student)',
    studentJuzOrderLabel: 'Student Juz Order',
    studentJuzOrderHint: 'Shown because this class supports both Juz orders for Tahfidh and Muraja\'ah students.',
    appLockSectionTitle: 'App Lock — Phone Passcode',
    appLockToggleTitle: 'Lock App with Phone Passcode',
    appLockToggleDesc: 'Uses your phone\'s screen lock, fingerprint, or Face ID (no separate in-app password)',
    appLockActiveDesc: 'Protected with your phone\'s screen lock or biometrics',
    appLockUnavailableMsg: 'Please enable a phone passcode or fingerprint in your device settings first',
    appLockEnabledToast: 'App lock enabled using phone passcode',
    appLockDisabledToast: 'App lock disabled',
    appLockVerifyRetry: 'Verification cancelled — tap to unlock with your phone passcode',
    appLockedTitle: 'App Locked',
    appLockedDesc: 'Use your phone passcode or biometrics to unlock Tahfidh Tracker',
    unlockWithPhoneBtn: 'Unlock with Phone Passcode',
    contactRowSubtitle: 'Suggestions, technical issues, or inquiries for Al Hudaa Islamic Program',
    madrasaProfileSection: 'Madrasa / Center Profile',
    madrasaProfileDesc: 'Automatically reused in the header of official holiday notices shared with students and parents.',
    madrasaNameLabel: 'Madrasa / Center Name',
    madrasaNamePh: 'e.g., Al-Hudaa Quran Center',
    madrasaLogoLabel: 'Madrasa / Center Logo (optional)',
    saveMadrasaProfileBtn: 'Save Madrasa Profile',
    madrasaProfileSavedMsg: 'Madrasa profile saved',
    holidaySavedModalTitle: 'Holiday Saved',
    holidaySavedModalDesc: 'Would you like to generate and send the official class holiday notice to students and parents now?',
    sendHolidayNoticeNow: 'Send Holiday Notice Now',
    sendHolidayNoticeLater: 'Send Later',
    sendHolidayNoticeBtn: 'Send Notice',
    holidayNoticeComposerTitle: 'Official Holiday Notice',
    noticeLanguageLabel: 'Notice Language',
    noticeLangBilingual: 'Bilingual',
    noticeOccasionLabel: 'Holiday Occasion / Title',
    noticeResumeDateLabel: 'Classes Resume Date',
    noticeIncludeHijriLabel: 'Include Hijri date alongside Gregorian',
    noticeFormalNoteLabel: 'Formal Note (optional)',
    noticePreviewLabel: 'Live Preview',
    noticeFormatCard: 'Official Card',
    noticeFormatText: 'Text Message',
    noticeSharePicture: 'Share as Picture',
    noticeDownloadPng: 'Download PNG',
    noticeCopyImage: 'Copy Image',
    noticeShareText: 'Share Text',
    noticeCopyMessage: 'Copy Message',
    teacherAbsenceSectionTitle: "Teacher's Absence Notice",
    teacherAbsenceSectionDesc: 'Send an official absence notice and protect student attendance so cancelled sessions never count as absences.',
    createTeacherAbsenceBtn: 'Create Absence Notice',
    noTeacherAbsencesYet: 'No teacher absence notices recorded yet',
    teacherAbsenceComposerTitle: "Teacher's Absence Notice",
    teacherAbsenceDateLabel: 'Session Date',
    teacherAbsenceModeLabel: 'Session Status',
    teacherAbsenceModeCancelled: 'Session Cancelled',
    teacherAbsenceModeSelfStudy: 'Self-Study / Revision',
    teacherAbsenceModeSubstitute: 'Substitute Teacher Assigned',
    teacherAbsenceSubLabel: 'Substitute Teacher Name',
    teacherAbsenceSubPh: 'Enter substitute teacher name',
    teacherAbsenceProtectToggle: "Do not mark students absent (excused — Teacher's Absence Notice)",
    teacherAbsenceProtectHint: "Protects students' attendance percentage and clearly labels the date in Weekly Reports.",
    teacherAbsenceSubAttHint: 'Normal attendance taking remains active so the substitute teacher can mark students normally.',
    saveTeacherAbsenceBtn: 'Save Notice & Apply Protection',
    undoTeacherAbsenceBtn: 'Delete & Undo Protection',
    viewResendNoticeBtn: 'View / Resend Notice',
    teacherAbsenceDailyTitle: "Teacher's Absence Notice",
    teacherAbsenceDailyDesc: 'Session was not held on this date. Students are excused and not marked absent.',
    teacherAbsenceOverrideBtn: 'Open Attendance (Session Held)',
    teacherAbsenceCellLabel: 'Teacher Absence',
    teacherAbsenceCompactLabel: 'T.A.',
    sendThisExamResult: 'Send This Exam Result',
    sendAllExamsResultsFile: 'Send All Exams Results File',
    teacherAbsenceFromDateLabel: 'From Date (First Day Missed)',
    teacherAbsenceToDateLabel: 'To Date (Last Day Missed)',
    teacherAbsenceResumeDateLabel: 'Classes Resume Date',
    recentAbsenceNoticesTitle: 'Recent Absence Notices',
    reportSentShortBadge: 'Sent',
    unmarkReportSentBtn: 'Unmark',
    classHolidaysPageTitle: 'Class Holidays',
    classHolidaysRowSub: 'Register and manage class holidays and send official notices',
    manageHolidaysBtn: 'Manage Class Holidays',
    selectClassLabel: 'Select Class',
    teacherAbsenceRowSub: 'Create and resend absence notices with student attendance protection',
    noClasses: 'No classes added yet',
    addClass: 'Add New Class',
    imageQualityTip: 'For print or zero compression on WhatsApp/Telegram, download the PNG and send it as a File/Document.',
    teacherGenderPrefLabel: 'Teacher Gender (Arabic Wording)',
    teacherGenderPrefHint: 'Automatically adjusts Arabic notices, reports, and labels without slash forms.',
    teacherGenderConfirmPrompt: 'Please confirm your preference (Male / Female) to personalize Arabic notices and reports.',
    genderMaleBtn: 'Male',
    genderFemaleBtn: 'Female',
    classStudentGenderLabel: 'Class Student Group',
    classStudentGenderMale: 'Male Students',
    classStudentGenderFemale: 'Female Students',
    classStudentGenderMixed: 'Mixed Group',
    substituteGenderLabel: 'Substitute Gender',
    teacherGenderSavedMsg: 'Gender wording preference saved',
}

};

const ARABIC_FEMALE_UI_OVERRIDES = {
  teacher: 'المعلمة',
  teacherLabel: 'المعلمة:',
  teacherName: 'اسم المعلمة',
  teacherNameLabel: 'اسم المعلمة',
  teacherNameOptional: 'اسم المعلمة (اختياري)',
  teacherNotes: 'ملاحظات المعلمة',
  teacherAbsenceSectionTitle: 'إشعار اعتذار المعلمة',
  teacherAbsenceSectionDesc: 'أرسلي إشعار اعتذار رسمي للحلقة مع حماية سجل الحضور حتى لا يُحتسب غياب في الجلسات الملغاة.',
  teacherAbsenceRowSub: 'إنشاء وإرسال إشعارات اعتذار المعلمة وحماية سجل الحضور',
  teacherAbsenceComposerTitle: 'إشعار اعتذار المعلمة',
  teacherAbsenceSubLabel: 'اسم المعلمة البديلة',
  teacherAbsenceSubPh: 'اكتب اسم المعلمة البديلة',
  teacherAbsenceModeSubstitute: 'تعيين معلمة بديلة',
  teacherAbsenceProtectToggle: 'عدم احتساب الطالبات غائبات (معذورات — إشعار اعتذار المعلمة)',
  teacherAbsenceProtectHint: 'يحمي نسبة الحضور ويُظهر إشعار اعتذار المعلمة بوضوح في التقرير الأسبوعي.',
  teacherAbsenceSubAttHint: 'سيبقى تسجيل الحضور المعتاد مفعّلاً لتتمكن المعلمة البديلة من تسجيل الحضور بشكل طبيعي.',
  teacherAbsenceDailyTitle: 'إشعار اعتذار المعلمة',
  teacherAbsenceCellLabel: 'اعتذار المعلمة',
  teacherAbsenceResumeDateLabel: 'تاريخ عودة المعلمة / استئناف الحلقة',
  teacherGenderPrefLabel: 'صيغة الخطاب (جنس المعلمة)'
};

function getLang() { return localStorage.getItem('appLang') || 'ar'; }
function t(key) {
  const lang = getLang();
  if (lang === 'ar' && ARABIC_FEMALE_UI_OVERRIDES[key]) {
    const g = (typeof TahfidhGenderTerms !== 'undefined' && TahfidhGenderTerms && typeof TahfidhGenderTerms.resolveTeacherGender === 'function')
      ? TahfidhGenderTerms.resolveTeacherGender()
      : (typeof getTeacherGenderPreference === 'function' ? getTeacherGenderPreference() : '');
    if (g === 'female') return ARABIC_FEMALE_UI_OVERRIDES[key];
  }
  return (LANG[lang] || LANG.ar)[key] || (LANG.ar)[key] || key;
}

// ── Deterministic Hijri (Islamic) Date Formatter ──────────────────────────
// Extracts numeric day/month/year via Intl islamic-umalqura (with islamic fallback)
// and maps month (1-12) directly to explicit Hijri month arrays so browsers/WebViews
// never fall back to Gregorian month names (e.g. "July" instead of "Rajab").
const HIJRI_MONTHS_EN = [
  'Muharram', 'Safar', "Rabi' al-Awwal", "Rabi' al-Thani",
  'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', "Sha'ban",
  'Ramadan', 'Shawwal', "Dhu al-Qi'dah", 'Dhu al-Hijjah'
];

const HIJRI_MONTHS_AR = [
  'محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر',
  'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان',
  'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'
];

const HIJRI_WEEKDAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const HIJRI_WEEKDAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

function _parseDateInput(dateInput) {
  if (dateInput instanceof Date) return new Date(dateInput.getTime());
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
    return new Date(dateInput.trim() + 'T00:00:00');
  }
  return new Date(dateInput == null ? Date.now() : dateInput);
}

function _gregorianToHijriTabular(d) {
  // Tabular Islamic calendar (Kuwaiti algorithm) fallback when Intl lacks Islamic calendar data
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const a = Math.floor((14 - m) / 12);
  const yAdj = y + 4800 - a;
  const mAdj = m + 12 * a - 3;
  const jd = day + Math.floor((153 * mAdj + 2) / 5) + 365 * yAdj + Math.floor(yAdj / 4) - Math.floor(yAdj / 100) + Math.floor(yAdj / 400) - 32045;
  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j = (Math.floor((10985 - l) / 5316)) * (Math.floor((50 * l) / 17719))
          + (Math.floor(l / 5670)) * (Math.floor((43 * l) / 15238));
  l = l - (Math.floor((30 - j) / 15)) * (Math.floor((17719 * j) / 50))
        - (Math.floor(j / 16)) * (Math.floor((15238 * j) / 43)) + 29;
  const hMonth = Math.floor((24 * l) / 709);
  const hDay   = l - Math.floor((709 * hMonth) / 24);
  const hYear  = 30 * n + j - 30;
  return {
    day: Math.max(1, Math.min(30, hDay)),
    month: Math.max(1, Math.min(12, hMonth)),
    year: hYear
  };
}

function getHijriDateParts(dateInput) {
  const d = _parseDateInput(dateInput);
  if (Number.isNaN(d.getTime())) return null;

  const locales = ['en-u-ca-islamic-umalqura', 'en-u-ca-islamic'];
  for (let i = 0; i < locales.length; i++) {
    try {
      const fmt = new Intl.DateTimeFormat(locales[i], {
        day: 'numeric',
        month: 'numeric',
        year: 'numeric'
      });
      const resolvedCal = fmt.resolvedOptions ? String(fmt.resolvedOptions().calendar || '') : '';
      if (resolvedCal && !resolvedCal.toLowerCase().includes('islamic')) {
        continue;
      }
      const parts = fmt.formatToParts(d);
      const dayPart   = parts.find(p => p.type === 'day');
      const monthPart = parts.find(p => p.type === 'month');
      const yearPart  = parts.find(p => p.type === 'year');
      const day   = parseInt(dayPart && dayPart.value, 10);
      const month = parseInt(monthPart && monthPart.value, 10);
      const year  = parseInt(yearPart && yearPart.value, 10);
      if (Number.isFinite(day) && Number.isFinite(month) && month >= 1 && month <= 12 && Number.isFinite(year) && year < 1900) {
        return { day, month, year };
      }
    } catch (_) {}
  }

  return _gregorianToHijriTabular(d);
}

function getHijriMonthName(monthNum, lang) {
  const m = Math.max(1, Math.min(12, parseInt(monthNum, 10) || 1));
  const useLang = lang || (typeof getLang === 'function' ? getLang() : 'ar');
  return useLang === 'en' ? HIJRI_MONTHS_EN[m - 1] : HIJRI_MONTHS_AR[m - 1];
}

function formatHijriDate(dateInput, options) {
  const opts = options || {};
  const d = _parseDateInput(dateInput);
  const parts = getHijriDateParts(d);
  if (!parts) return '';

  const lang = opts.lang || (typeof getLang === 'function' ? getLang() : 'ar');
  const isEn = lang === 'en';
  const monthName = getHijriMonthName(parts.month, lang);
  const includeEra = opts.includeEra !== false;
  const era = includeEra ? (isEn ? ' AH' : ' هـ') : '';

  if (opts.monthOnly) {
    return monthName + ' ' + parts.year + era;
  }

  const weekday = opts.includeWeekday
    ? (isEn ? (HIJRI_WEEKDAYS_EN[d.getDay()] + ', ') : (HIJRI_WEEKDAYS_AR[d.getDay()] + '، '))
    : '';

  if (isEn) {
    return weekday + parts.day + ' ' + monthName + ' ' + parts.year + era;
  }
  return weekday + parts.day + ' ' + monthName + ' ' + parts.year + era;
}

if (typeof window !== 'undefined') {
  window.TahfidhHijri = {
    HIJRI_MONTHS_EN,
    HIJRI_MONTHS_AR,
    getHijriDateParts,
    getHijriMonthName,
    formatHijriDate
  };
}

function setLang(lang) {
  localStorage.setItem('appLang', lang);
  applyLang();
}

function toggleLang() {
  setLang(getLang() === 'ar' ? 'en' : 'ar');
  // Re-render dynamic content if functions exist
  if (typeof initDates === 'function') initDates();
  if (typeof renderClasses === 'function') renderClasses();
  if (typeof syncRateUIText === 'function') syncRateUIText();
  if (typeof syncThankYouText === 'function') syncThankYouText();
  if (typeof renderQuranPage === 'function') renderQuranPage();
  if (typeof updateNavIndicator === 'function') {
    requestAnimationFrame(() => updateNavIndicator(false));
  }
}

function applyLang() {
  if (typeof document === 'undefined' || !document.documentElement) return;
  const lang = getLang();
  document.documentElement.lang = lang;
  document.documentElement.dir  = lang === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.setAttribute('translate', 'no');
  document.documentElement.classList.add('notranslate');
  if (document.body) {
    document.body.setAttribute('translate', 'no');
    document.body.classList.add('notranslate');
    document.body.style.direction = lang === 'ar' ? 'rtl' : 'ltr';
  }

  // Update all data-i18n elements
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    el.textContent = t(key);
  });

  // Update all data-i18n-ph and data-i18n-placeholder attributes
  document.querySelectorAll('[data-i18n-ph], [data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-ph') || el.getAttribute('data-i18n-placeholder');
    if (key) el.placeholder = t(key);
  });

  // Update all data-i18n-aria attributes
  document.querySelectorAll('[data-i18n-aria]').forEach(el => {
    const key = el.getAttribute('data-i18n-aria');
    if (key) el.setAttribute('aria-label', t(key));
  });

  // Update all data-i18n-title attributes
  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    const key = el.getAttribute('data-i18n-title');
    if (key) el.setAttribute('title', t(key));
  });

  // Update all data-i18n-html
  document.querySelectorAll('[data-i18n-html]').forEach(el => {
    el.innerHTML = t(el.getAttribute('data-i18n-html'));
  });

  // Update all lang toggle buttons across mounted tabs while keeping globe icon
  const globeSvg = typeof ttIcon === 'function' ? ttIcon('globe', { size: 16, style: 'margin-inline-end:4px;' }) : '';
  document.querySelectorAll('[data-lang-toggle], #langToggle').forEach(btn => {
    btn.innerHTML = `${globeSvg}<span>${lang === 'ar' ? 'EN' : 'ع'}</span>`;
  });
}

// Auto-apply on load
applyLang();

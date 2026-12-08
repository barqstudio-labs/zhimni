/* اختبارات ضماني — تُشغّل بـ node test.js */
var C = require('./core.js');
var pass = 0, fail = 0, fails = [];
function ok(v, m) { if (v) pass++; else { fail++; fails.push(m); } }
function eq(a, b, m) { if (a === b) pass++; else { fail++; fails.push(m + ' — متوقع ' + b + ' وجاء ' + a); } }

var TODAY = '2026-12-08';

// تواريخ
eq(C.parseISO('2026-12-08') !== null, true, 'تاريخ صحيح');
eq(C.parseISO('2026-02-30'), null, 'تاريخ مستحيل يترفض');
eq(C.parseISO('08/12/2026'), null, 'صيغة غلط تترفض');
eq(C.parseISO(''), null, 'فاضي يترفض');
eq(C.addDays('2026-12-31', 1), '2027-01-01', 'زيادة يوم عبر السنة');
eq(C.addDays('2026-03-01', -1), '2026-02-28', 'نقص يوم عبر الشهر');
eq(C.addMonths('2026-01-31', 1), '2026-02-28', 'نهاية الشهر بتتقص');
eq(C.addMonths('2026-01-15', 12), '2027-01-15', 'سنة كاملة');
eq(C.addMonths('2026-01-15', 0), '2026-01-15', 'صفر شهر');
eq(C.addMonths('bad', 3), null, 'شهر على تاريخ غلط');
eq(C.daysBetween('2026-12-01', '2026-12-08'), 7, 'فرق ٧ أيام');
eq(C.daysBetween('2026-12-08', '2026-12-01'), -7, 'فرق سالب');
eq(C.toInt('٥'), 5, 'رقم عربي');
eq(C.toInt('1٥'), 15, 'مختلط');
eq(isNaN(C.toInt('abc')), true, 'نص مش رقم');

// ضمان وصيانة
var washing = { id: 'a', name: 'غسالة', bought: '2025-06-10', warrantyMonths: 24, serviceEveryDays: 180, lastService: null };
eq(C.warrantyEnd(washing), '2027-06-10', 'نهاية الضمان');
eq(C.nextService(washing), '2025-12-07', 'الصيانة الجاية من تاريخ الشراء');
eq(C.status(washing, TODAY).service, 'due', 'الصيانة فاتت = مستحقة');
eq(C.status(washing, TODAY).warranty, 'active', 'الضمان ساري');
var soon = { id: 'b', name: 'فلتر', bought: '2026-01-01', warrantyMonths: 12, serviceEveryDays: 342 };
eq(C.status(soon, TODAY).warranty, 'ending', 'ضمان قرب يخلص');
eq(C.status(soon, TODAY).service, 'soon', 'صيانة قربت');
var old = { id: 'c', name: 'سخان', bought: '2019-01-01', warrantyMonths: 12, serviceEveryDays: 0 };
eq(C.status(old, TODAY).warranty, 'expired', 'ضمان منتهي');
eq(C.status(old, TODAY).service, 'none', 'مفيش صيانة دورية');
eq(C.status({ id: 'd', name: 'x', bought: '2026-01-01', warrantyMonths: 0 }, TODAY).warranty, 'none', 'مفيش ضمان');

// إضافة جهاز
var s0 = C.blankState();
var r1 = C.addItem(s0, { name: '  ', bought: '2026-01-01' }, TODAY);
eq(r1.ok, false, 'اسم فاضي يترفض');
var r2 = C.addItem(s0, { name: 'تكييف الصالة', bought: '2027-01-01' }, TODAY);
eq(r2.ok, false, 'شراء في المستقبل يترفض');
var r3 = C.addItem(s0, { name: 'تكييف الصالة', bought: '2026-01-01', warrantyMonths: '٦٠', serviceEveryDays: '٩٠', category: 'تكييف' }, TODAY);
eq(r3.ok, true, 'إضافة صحيحة');
eq(r3.state.items.length, 1, 'جهاز واحد');
eq(r3.item.warrantyMonths, 60, 'أرقام عربية في الشهور');
eq(r3.item.serviceEveryDays, 90, 'أرقام عربية في أيام الصيانة');
var r4 = C.addItem(r3.state, { name: 'غسالة', bought: '2026-02-01', warrantyMonths: '300' }, TODAY);
eq(r4.ok, false, 'ضمان أكبر من ٢٤٠ يترفض');
var r5 = C.addItem(r3.state, { name: 'حاجة', bought: '2026-02-01', category: 'مش موجودة' }, TODAY);
eq(r5.item.category, 'أخرى', 'فئة غريبة ترجع أخرى');

// صيانة
var st = r3.state;
var id = st.items[0].id;
var s1 = C.addService(st, id, { date: '2026-06-01', cost: '٢٥٠', note: 'تنظيف' }, TODAY);
eq(s1.ok, true, 'صيانة تتسجل');
eq(s1.state.items[0].lastService, '2026-06-01', 'آخر صيانة اتحدثت');
eq(C.spendFor(s1.state, id), 250, 'إجمالي المصاريف');
var s2 = C.addService(s1.state, id, { date: '2026-07-01', cost: '100' }, TODAY);
eq(s2.state.items[0].lastService, '2026-07-01', 'آخر صيانة الأحدث');
var s3 = C.addService(s2.state, id, { date: '2025-01-01', cost: '50' }, TODAY);
eq(s3.ok, false, 'صيانة قبل الشراء تترفض');
var s4 = C.addService(s2.state, id, { date: '2027-05-01', cost: '50' }, TODAY);
eq(s4.ok, false, 'صيانة في المستقبل تترفض');
var s5 = C.addService(s2.state, 'nope', { date: '2026-07-01' }, TODAY);
eq(s5.ok, false, 'جهاز مش موجود');
var s6 = C.addService(s2.state, id, { date: '2026-07-02', cost: '-5' }, TODAY);
eq(s6.ok, false, 'مبلغ سالب يترفض');
eq(C.nextService(s2.state.items[0]), '2026-09-29', 'الصيانة الجاية بعد آخر صيانة');

// حذف
var d1 = C.removeItem(s2.state, id);
eq(d1.state.items.length, 0, 'الجهاز اتشال');
eq(d1.state.log.length, 0, 'سجل الصيانة اتشال معاه');
eq(C.removeItem(s2.state, 'ghost').ok, false, 'حذف جهاز مش موجود');

// ملخص
var two = C.addItem(C.addItem(C.blankState(), { name: 'غسالة', bought: '2025-06-10', warrantyMonths: 24, serviceEveryDays: 180 }, TODAY).state, { name: 'فلتر', bought: '2026-01-01', warrantyMonths: 12, serviceEveryDays: 342 }, TODAY).state;
var sum = C.summarize(two, TODAY);
eq(sum.total, 2, 'عدد الأجهزة');
eq(sum.dueNow, 1, 'واحد مستحق');
eq(sum.dueSoon, 1, 'واحد قريب');
eq(sum.warrantyEnding, 1, 'ضمان قرب يخلص');
var sorted = C.itemsSorted(two, TODAY);
eq(sorted[0].name, 'غسالة', 'المستحق الأول');

// نسخة احتياطية
var back = C.exportJSON(two);
var imp = C.importJSON(back);
eq(imp.ok, true, 'استيراد نسخة صحيحة');
eq(imp.state.items.length, 2, 'نفس عدد الأجهزة بعد الاستيراد');
eq(C.importJSON('{}').ok, false, 'ملف غريب يترفض');
eq(C.importJSON('مش جيسون').ok, false, 'نص مش جيسون يترفض');
var mixed = C.importJSON(JSON.stringify({ app: 'zhimni', items: [{ name: 'صح', bought: '2026-01-01' }, { name: '', bought: '2026-01-01' }, { name: 'تاريخ غلط', bought: 'x' }], log: [{ itemId: 'it0', date: '2026-02-01', cost: 10 }] }));
eq(mixed.state.items.length, 1, 'العناصر الغلط اترفضت');
eq(mixed.state.log.length, 1, 'سطر الصيانة اللي ليه جهاز اتقبل');

// حالة الفلتر بالظبط: صيانة ١ ديسمبر ٢٠٢٦ وكل ٣٤٢ يوم
var filt = { id: 'f', name: 'فلتر مياه', bought: '2026-01-01', warrantyMonths: 12, serviceEveryDays: 342, lastService: '2026-12-01' };
eq(C.nextService(filt), '2027-11-08', '٣٤٢ يوم من ١ ديسمبر ٢٠٢٦ = ٨ نوفمبر ٢٠٢٧');
eq(C.daysBetween('2026-12-01', C.nextService(filt)), 342, 'الفرق بالظبط ٣٤٢ يوم');
eq(C.daysBetween(TODAY, C.nextService(filt)), 335, 'باقي ٣٣٥ يوم من ٨ ديسمبر');
eq(C.nextService({ id: 'g', name: 'x', bought: '2026-01-01', serviceEveryDays: 365 }), '2027-01-01', 'من ١ يناير ٢٠٢٦ + ٣٦٥ يوم = ١ يناير ٢٠٢٧');
eq(C.nextService({ id: 'h', name: 'x', bought: '2026-01-01', serviceEveryDays: 180 }), '2026-06-30', 'من ١ يناير ٢٠٢٦ + ١٨٠ يوم = ٣٠ يونيو ٢٠٢٦');
eq(C.addDays('2026-12-01', 365), '2027-12-01', 'من ١ ديسمبر ٢٠٢٦ + ٣٦٥ يوم = ١ ديسمبر ٢٠٢٧');
eq(C.addDays('2026-12-01', 180), '2027-05-30', 'من ١ ديسمبر ٢٠٢٦ + ١٨٠ يوم = ٣٠ مايو ٢٠٢٧');

console.log(pass + ' passed, ' + fail + ' failed');
if (fail) { console.log(fails.join('\n')); process.exit(1); }

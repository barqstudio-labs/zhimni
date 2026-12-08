/* ضماني — منطق التطبيق (نقي، بدون DOM) — رخصة MIT */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ZhimniCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var CATEGORIES = ['تكييف', 'فلتر مياه', 'سخان', 'غسالة', 'تلاجة', 'بوتاجاز', 'مكنسة', 'أخرى'];
  var VERSION = 1;

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function parseISO(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    var d = new Date(s + 'T00:00:00Z');
    if (isNaN(d.getTime())) return null;
    if (d.toISOString().slice(0, 10) !== s) return null;
    return d;
  }

  function isoOf(d) { return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }

  function addDays(iso, n) {
    var d = parseISO(iso);
    if (!d || typeof n !== 'number' || !isFinite(n)) return null;
    d.setUTCDate(d.getUTCDate() + Math.round(n));
    return isoOf(d);
  }

  function addMonths(iso, m) {
    var d = parseISO(iso);
    if (!d || typeof m !== 'number' || !isFinite(m) || m < 0) return null;
    var y = d.getUTCFullYear(), mo = d.getUTCMonth() + Math.round(m), day = d.getUTCDate();
    var last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
    var nd = new Date(Date.UTC(y, mo, Math.min(day, last)));
    return isoOf(nd);
  }

  function daysBetween(a, b) {
    var x = parseISO(a), y = parseISO(b);
    if (!x || !y) return null;
    return Math.round((y.getTime() - x.getTime()) / 86400000);
  }

  function toInt(v) {
    if (typeof v === 'number') return Number.isInteger(v) ? v : NaN;
    var s = String(v === null || v === undefined ? '' : v)
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); })
      .replace(/[\u066C\u060C\s,]/g, '');
    if (!/^[0-9]+$/.test(s)) return NaN;
    return parseInt(s, 10);
  }

  function warrantyEnd(item) {
    if (!item || !item.bought) return null;
    var m = toInt(item.warrantyMonths);
    if (!(m > 0)) return null;
    return addMonths(item.bought, m);
  }

  function nextService(item) {
    if (!item) return null;
    var every = toInt(item.serviceEveryDays);
    if (!(every > 0)) return null;
    var base = parseISO(item.lastService) ? item.lastService : item.bought;
    if (!base) return null;
    return addDays(base, every);
  }

  // الحالة: ضمان (none|active|ending|expired) + صيانة (none|ok|soon|due)
  function status(item, today) {
    var out = { warranty: 'none', warrantyDays: null, service: 'none', serviceDays: null };
    var we = warrantyEnd(item);
    if (we && parseISO(today)) {
      var wd = daysBetween(today, we);
      out.warrantyDays = wd;
      out.warranty = wd < 0 ? 'expired' : (wd <= 30 ? 'ending' : 'active');
    }
    var ns = nextService(item);
    if (ns && parseISO(today)) {
      var sd = daysBetween(today, ns);
      out.serviceDays = sd;
      out.service = sd < 0 ? 'due' : (sd <= 14 ? 'soon' : 'ok');
    }
    return out;
  }

  function blankState() { return { version: VERSION, items: [], log: [] }; }

  function cleanState(s) {
    if (!s || typeof s !== 'object') return blankState();
    var items = Array.isArray(s.items) ? s.items : [];
    var log = Array.isArray(s.log) ? s.log : [];
    return { version: VERSION, items: items, log: log };
  }

  function validName(v) {
    var t = String(v === null || v === undefined ? '' : v).trim();
    if (t.length < 1 || t.length > 40) return null;
    return t;
  }

  function addItem(state, input, today) {
    var s = cleanState(state);
    var name = validName(input && input.name);
    if (!name) return { ok: false, error: 'اكتب اسم الجهاز (من حرف لـ ٤٠ حرف).', state: s };
    var bought = input && input.bought;
    if (!parseISO(bought)) return { ok: false, error: 'تاريخ الشراء غير صحيح.', state: s };
    if (parseISO(today) && daysBetween(bought, today) < 0) return { ok: false, error: 'تاريخ الشراء مش ممكن يكون في المستقبل.', state: s };
    var wm = toInt(input.warrantyMonths === '' || input.warrantyMonths === undefined ? 0 : input.warrantyMonths);
    if (isNaN(wm) || wm < 0 || wm > 240) return { ok: false, error: 'مدة الضمان لازم تكون من ٠ لـ ٢٤٠ شهر.', state: s };
    var every = toInt(input.serviceEveryDays === '' || input.serviceEveryDays === undefined ? 0 : input.serviceEveryDays);
    if (isNaN(every) || every < 0 || every > 3650) return { ok: false, error: 'مدة الصيانة الدورية لازم تكون من ٠ لـ ٣٦٥٠ يوم.', state: s };
    var cat = CATEGORIES.indexOf(input && input.category) >= 0 ? input.category : 'أخرى';
    var item = {
      id: 'it' + (s.items.length + 1) + '-' + String(bought).replace(/-/g, ''),
      name: name,
      category: cat,
      bought: bought,
      warrantyMonths: wm,
      serviceEveryDays: every,
      lastService: null,
      note: String((input && input.note) || '').slice(0, 200)
    };
    s.items = s.items.concat([item]);
    return { ok: true, item: item, state: s };
  }

  function findItem(state, id) {
    var s = cleanState(state);
    for (var i = 0; i < s.items.length; i++) if (s.items[i].id === id) return s.items[i];
    return null;
  }

  function removeItem(state, id) {
    var s = cleanState(state);
    var before = s.items.length;
    s.items = s.items.filter(function (it) { return it.id !== id; });
    s.log = s.log.filter(function (e) { return e.itemId !== id; });
    return { ok: s.items.length < before, state: s };
  }

  function addService(state, id, input, today) {
    var s = cleanState(state);
    var item = findItem(s, id);
    if (!item) return { ok: false, error: 'الجهاز مش موجود.', state: s };
    var date = input && input.date;
    if (!parseISO(date)) return { ok: false, error: 'تاريخ الصيانة غير صحيح.', state: s };
    if (parseISO(today) && daysBetween(date, today) < 0) return { ok: false, error: 'تاريخ الصيانة مش ممكن يكون في المستقبل.', state: s };
    if (daysBetween(item.bought, date) < 0) return { ok: false, error: 'الصيانة قبل تاريخ الشراء؟ راجع التواريخ.', state: s };
    var cost = toInt(input.cost === '' || input.cost === undefined ? 0 : input.cost);
    if (isNaN(cost) || cost < 0 || cost > 1000000) return { ok: false, error: 'المبلغ غير صحيح.', state: s };
    var entry = {
      id: 'sv' + (s.log.length + 1) + '-' + String(date).replace(/-/g, ''),
      itemId: id,
      date: date,
      cost: cost,
      note: String((input && input.note) || '').slice(0, 200)
    };
    s.log = s.log.concat([entry]);
    s.items = s.items.map(function (it) {
      if (it.id !== id) return it;
      var last = it.lastService && daysBetween(it.lastService, date) < 0 ? it.lastService : date;
      var copy = {};
      for (var k in it) if (Object.prototype.hasOwnProperty.call(it, k)) copy[k] = it[k];
      copy.lastService = last;
      return copy;
    });
    return { ok: true, entry: entry, state: s };
  }

  function spendFor(state, id) {
    var s = cleanState(state);
    var total = 0;
    s.log.forEach(function (e) { if (e.itemId === id) total += toInt(e.cost) || 0; });
    return total;
  }

  function itemsSorted(state, today) {
    var s = cleanState(state);
    return s.items.slice().sort(function (a, b) {
      var sa = status(a, today), sb = status(b, today);
      var ra = sa.service === 'due' ? 0 : sa.service === 'soon' ? 1 : sa.warranty === 'ending' ? 2 : 3;
      var rb = sb.service === 'due' ? 0 : sb.service === 'soon' ? 1 : sb.warranty === 'ending' ? 2 : 3;
      if (ra !== rb) return ra - rb;
      var da = sa.serviceDays === null ? 99999 : sa.serviceDays;
      var db = sb.serviceDays === null ? 99999 : sb.serviceDays;
      if (da !== db) return da - db;
      return String(a.name).localeCompare(String(b.name), 'ar');
    });
  }

  function summarize(state, today) {
    var s = cleanState(state);
    var out = { total: s.items.length, activeWarranty: 0, warrantyEnding: 0, warrantyExpired: 0, dueNow: 0, dueSoon: 0, totalSpend: 0 };
    s.items.forEach(function (it) {
      var st = status(it, today);
      if (st.warranty === 'active') out.activeWarranty++;
      else if (st.warranty === 'ending') { out.activeWarranty++; out.warrantyEnding++; }
      else if (st.warranty === 'expired') out.warrantyExpired++;
      if (st.service === 'due') out.dueNow++;
      else if (st.service === 'soon') out.dueSoon++;
    });
    s.log.forEach(function (e) { out.totalSpend += toInt(e.cost) || 0; });
    return out;
  }

  function exportJSON(state) {
    var s = cleanState(state);
    return JSON.stringify({ app: 'zhimni', version: VERSION, items: s.items, log: s.log });
  }

  function importJSON(text) {
    var data;
    try { data = JSON.parse(String(text || '')); } catch (e) { return { ok: false, error: 'النص مش ملف نسخة احتياطية صحيح.', state: blankState() }; }
    if (!data || data.app !== 'zhimni' || !Array.isArray(data.items)) return { ok: false, error: 'الملف مش بتاع ضماني.', state: blankState() };
    var s = blankState();
    data.items.forEach(function (it) {
      if (!it || !validName(it.name) || !parseISO(it.bought)) return;
      s.items.push({
        id: String(it.id || ('it' + s.items.length)),
        name: validName(it.name),
        category: CATEGORIES.indexOf(it.category) >= 0 ? it.category : 'أخرى',
        bought: it.bought,
        warrantyMonths: Math.max(0, Math.min(240, toInt(it.warrantyMonths) || 0)),
        serviceEveryDays: Math.max(0, Math.min(3650, toInt(it.serviceEveryDays) || 0)),
        lastService: parseISO(it.lastService) ? it.lastService : null,
        note: String(it.note || '').slice(0, 200)
      });
    });
    (Array.isArray(data.log) ? data.log : []).forEach(function (e) {
      if (!e || !parseISO(e.date)) return;
      if (!findItem(s, e.itemId)) return;
      s.log.push({
        id: String(e.id || ('sv' + s.log.length)),
        itemId: e.itemId,
        date: e.date,
        cost: Math.max(0, Math.min(1000000, toInt(e.cost) || 0)),
        note: String(e.note || '').slice(0, 200)
      });
    });
    return { ok: true, state: s };
  }

  return {
    CATEGORIES: CATEGORIES,
    VERSION: VERSION,
    parseISO: parseISO,
    isoOf: isoOf,
    addDays: addDays,
    addMonths: addMonths,
    daysBetween: daysBetween,
    toInt: toInt,
    warrantyEnd: warrantyEnd,
    nextService: nextService,
    status: status,
    blankState: blankState,
    cleanState: cleanState,
    addItem: addItem,
    findItem: findItem,
    removeItem: removeItem,
    addService: addService,
    spendFor: spendFor,
    itemsSorted: itemsSorted,
    summarize: summarize,
    exportJSON: exportJSON,
    importJSON: importJSON
  };
});

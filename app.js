/* ضماني — الواجهة — رخصة MIT */
(function () {
  'use strict';

  var C = window.ZhimniCore;
  var KEY = 'zhimni-v1';
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  // ---------- أدوات ----------
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function arGroup(n) { return ar(String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '٬')); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function todayISO() { var d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function arabizeDigits(el) {
    el.addEventListener('input', function () {
      var v = el.value.replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; });
      if (v !== el.value) el.value = v;
    });
    return el;
  }
  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'text') el.textContent = v;
      else if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v);
    });
    (kids || []).forEach(function (c) { if (c) el.appendChild(c); });
    return el;
  }
  function fmtDate(iso) {
    var d = C.parseISO(iso);
    if (!d) return '—';
    return ar(d.getUTCDate()) + ' ' + MONTHS[d.getUTCMonth()] + ' ' + ar(d.getUTCFullYear());
  }
  function fmtDays(n) {
    if (n === null || n === undefined) return '';
    var a = Math.abs(n);
    if (a === 0) return 'النهاردة';
    if (a === 1) return 'يوم واحد';
    if (a === 2) return 'يومين';
    if (a <= 10) return ar(a) + ' أيام';
    return ar(a) + ' يومًا';
  }

  // ---------- التخزين ----------
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return C.blankState();
      var r = C.importJSON(raw);
      return r.ok ? r.state : C.blankState();
    } catch (e) { return C.blankState(); }
  }
  var state = load();
  function save() {
    try { localStorage.setItem(KEY, C.exportJSON(state)); } catch (e) { /* التخزين ممتلئ أو مقفول */ }
  }

  var view = { name: 'home', id: null };
  var flash = '';
  var app = document.getElementById('app');
  var bottom = document.getElementById('bottom');

  // ---------- حقل تاريخ (يوم / شهر / سنة) ----------
  function dateField(id, iso) {
    var d = C.parseISO(iso) ? new Date(iso + 'T00:00:00Z') : null;
    var day = arabizeDigits(h('input', { class: 'input', type: 'text', inputmode: 'numeric', maxlength: '2', id: id + 'D', value: ar(d ? d.getUTCDate() : 1), 'aria-label': 'اليوم' }));
    var month = h('select', { class: 'input', id: id + 'M', 'aria-label': 'الشهر' }, MONTHS.map(function (m, i) { return h('option', { value: String(i + 1), text: m }); }));
    month.value = String(d ? d.getUTCMonth() + 1 : 1);
    var year = arabizeDigits(h('input', { class: 'input', type: 'text', inputmode: 'numeric', maxlength: '4', id: id + 'Y', value: ar(d ? d.getUTCFullYear() : new Date().getFullYear()), 'aria-label': 'السنة' }));
    var el = h('div', { class: 'three' }, [day, month, year]);
    el.get = function () {
      var dd = C.toInt(day.value), mm = +month.value, yy = C.toInt(year.value);
      if (!(yy >= 1980 && yy <= 2100) || !(dd >= 1 && dd <= 31)) return null;
      var iso2 = yy + '-' + p2(mm) + '-' + p2(dd);
      return C.parseISO(iso2) ? iso2 : null;
    };
    return el;
  }

  // ---------- نصوص الحالة ----------
  function warrantyText(it, st) {
    if (st.warranty === 'none') return { text: 'مفيش ضمان مسجل', cls: 'off' };
    var end = C.warrantyEnd(it);
    if (st.warranty === 'expired') return { text: 'الضمان خلص من ' + fmtDays(st.warrantyDays), cls: 'off', sub: 'كان بينتهي ' + fmtDate(end) };
    if (st.warranty === 'ending') return { text: 'الضمان بيخلص بعد ' + fmtDays(st.warrantyDays), cls: 'soon', sub: 'بينتهي ' + fmtDate(end) };
    return { text: 'الضمان ساري — باقي ' + fmtDays(st.warrantyDays), cls: 'ok', sub: 'بينتهي ' + fmtDate(end) };
  }
  function serviceText(it, st) {
    if (st.service === 'none') return { text: 'مفيش صيانة دورية', cls: 'off' };
    var next = C.nextService(it);
    if (st.service === 'due') return { text: 'الصيانة مستحقة — فاتت ' + fmtDays(st.serviceDays), cls: 'due', sub: 'كانت مستحقة ' + fmtDate(next) };
    if (st.service === 'soon') return { text: 'الصيانة بعد ' + fmtDays(st.serviceDays), cls: 'soon', sub: 'ميعادها ' + fmtDate(next) };
    return { text: 'الصيانة بعد ' + fmtDays(st.serviceDays), cls: 'ok', sub: 'ميعادها ' + fmtDate(next) };
  }

  // ---------- الرئيسية ----------
  function viewHome() {
    var wrap = h('section', {});
    var sum = C.summarize(state, todayISO());
    wrap.appendChild(h('div', { class: 'stats' }, [
      stat('الأجهزة', ar(sum.total), 'مسجل عندك'),
      stat('ضمان ساري', ar(sum.activeWarranty), sum.warrantyEnding ? ar(sum.warrantyEnding) + ' قرب يخلص' : 'مفيش قريب'),
      stat('صيانة مستحقة', ar(sum.dueNow), sum.dueSoon ? ar(sum.dueSoon) + ' قربت' : 'مفيش قريب'),
      stat('مصاريف الصيانة', arGroup(sum.totalSpend), 'جنيه في السجل')
    ]));

    var items = C.itemsSorted(state, todayISO());
    if (!items.length) {
      wrap.appendChild(h('div', { class: 'empty' }, [
        h('p', { text: 'لسه مفيش أجهزة مسجلة.' }),
        h('p', { class: 'muted small', text: 'سجّل التكييف أو فلتر المياه أو أي جهاز، وقولّي مدة الضمان وموعد الصيانة الجاي، والتطبيق يفكّرك قبل ما يخلص.' }),
        h('button', { class: 'btn primary', id: 'btnEmptyAdd', text: 'أضف أول جهاز', onclick: function () { go('add'); } })
      ]));
    } else {
      var list = h('div', { class: 'list' });
      items.forEach(function (it) {
        var st = C.status(it, todayISO());
        var w = warrantyText(it, st), s = serviceText(it, st);
        list.appendChild(h('button', { class: 'card item', type: 'button', onclick: function () { go('detail', it.id); } }, [
          h('div', { class: 'item-top' }, [
            h('div', { class: 'grow' }, [
              h('div', { class: 'item-name', text: it.name }),
              h('div', { class: 'muted small', text: it.category + ' · اشتريته ' + fmtDate(it.bought) })
            ]),
            h('span', { class: 'chev', 'aria-hidden': 'true' })
          ]),
          h('div', { class: 'chips' }, [
            h('span', { class: 'chip ' + w.cls, text: w.text }),
            h('span', { class: 'chip ' + s.cls, text: s.text })
          ])
        ]));
      });
      wrap.appendChild(h('h2', { class: 'h2', text: 'الأجهزة' }));
      wrap.appendChild(list);
    }
    return wrap;
  }
  function stat(label, value, sub) {
    return h('div', { class: 'stat' }, [
      h('div', { class: 'stat-label', text: label }),
      h('div', { class: 'stat-value', text: value }),
      h('div', { class: 'muted small', text: sub })
    ]);
  }

  // ---------- تفاصيل جهاز ----------
  function viewDetail() {
    var it = C.findItem(state, view.id);
    if (!it) { go('home'); return h('div'); }
    var today = todayISO();
    var st = C.status(it, today);
    var w = warrantyText(it, st), s = serviceText(it, st);
    var wrap = h('section', {});
    wrap.appendChild(h('button', { class: 'back', type: 'button', text: 'رجوع للأجهزة', onclick: function () { go('home'); } }));

    wrap.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'item-name big', text: it.name }),
      h('div', { class: 'muted small', text: it.category }),
      h('div', { class: 'chips' }, [
        h('span', { class: 'chip ' + w.cls, text: w.text }),
        h('span', { class: 'chip ' + s.cls, text: s.text })
      ]),
      h('dl', { class: 'facts' }, [
        fact('تاريخ الشراء', fmtDate(it.bought)),
        fact('نهاية الضمان', C.warrantyEnd(it) ? fmtDate(C.warrantyEnd(it)) : 'مفيش ضمان'),
        fact('الصيانة الجاية', C.nextService(it) ? fmtDate(C.nextService(it)) : 'مفيش صيانة دورية'),
        fact('آخر صيانة', it.lastService ? fmtDate(it.lastService) : 'مفيش'),
        fact('إجمالي المصاريف', arGroup(C.spendFor(state, it.id)) + ' جنيه')
      ]),
      it.note ? h('p', { class: 'muted small', text: it.note }) : null
    ]));

    // تسجيل صيانة
    var svDate = dateField('sv', today);
    var svCost = arabizeDigits(h('input', { class: 'input', type: 'text', inputmode: 'numeric', id: 'svCost', placeholder: 'المبلغ بالجنيه (اختياري)' }));
    var svNote = h('input', { class: 'input', type: 'text', id: 'svNote', maxlength: '200', placeholder: 'ملاحظة (اختياري)' });
    var svErr = h('div', { class: 'err', id: 'svErr', text: '' });
    wrap.appendChild(h('div', { class: 'card' }, [
      h('h3', { class: 'h3', text: 'سجّل صيانة' }),
      h('label', { class: 'label', text: 'تاريخ الصيانة' }),
      svDate,
      h('p', { class: 'muted small', text: 'يوم / شهر / سنة.' }),
      h('label', { class: 'label', text: 'التكلفة' }),
      svCost,
      h('label', { class: 'label', text: 'ملاحظة' }),
      svNote,
      svErr,
      h('button', {
        class: 'btn primary', id: 'btnSaveService', text: 'سجّل الصيانة',
        onclick: function () {
          var date = svDate.get();
          if (!date) { svErr.textContent = 'راجع تاريخ الصيانة.'; return; }
          var r = C.addService(state, it.id, { date: date, cost: svCost.value, note: svNote.value }, today);
          if (!r.ok) { svErr.textContent = r.error; return; }
          state = r.state; save(); flash = 'تم تسجيل الصيانة.'; go('detail', it.id);
        }
      })
    ]));

    // السجل
    var log = state.log.filter(function (e) { return e.itemId === it.id; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    wrap.appendChild(h('h2', { class: 'h2', text: 'سجل الصيانة' }));
    if (!log.length) {
      wrap.appendChild(h('p', { class: 'muted small', text: 'مفيش صيانات مسجلة للجهاز ده.' }));
    } else {
      var ul = h('div', { class: 'list' });
      log.forEach(function (e) {
        ul.appendChild(h('div', { class: 'card row' }, [
          h('div', { class: 'grow' }, [
            h('div', { class: 'item-name', text: fmtDate(e.date) }),
            e.note ? h('div', { class: 'muted small', text: e.note }) : null
          ]),
          h('span', { class: 'amount', text: arGroup(e.cost) + ' جنيه' })
        ]));
      });
      wrap.appendChild(ul);
    }

    wrap.appendChild(h('button', {
      class: 'btn danger', id: 'btnDelete', text: 'احذف الجهاز',
      onclick: function () {
        if (!window.confirm('تحذف «' + it.name + '» وكل سجل الصيانة بتاعه؟')) return;
        var r = C.removeItem(state, it.id);
        if (r.ok) { state = r.state; save(); flash = 'اتشال الجهاز.'; go('home'); }
      }
    }));
    return wrap;
  }
  function fact(k, v) { return h('div', { class: 'fact' }, [h('dt', { text: k }), h('dd', { text: v })]); }

  // ---------- إضافة ----------
  function viewAdd() {
    var wrap = h('section', {});
    wrap.appendChild(h('button', { class: 'back', type: 'button', text: 'رجوع', onclick: function () { go('home'); } }));
    var name = h('input', { class: 'input', type: 'text', id: 'fName', maxlength: '40', placeholder: 'مثال: تكييف الصالة' });
    var cat = h('select', { class: 'input', id: 'fCat' }, C.CATEGORIES.map(function (c) { return h('option', { value: c, text: c }); }));
    cat.value = 'أخرى';
    var bought = dateField('b', todayISO());
    var warranty = arabizeDigits(h('input', { class: 'input', type: 'text', inputmode: 'numeric', maxlength: '3', id: 'fWarranty', value: ar(12) }));
    var every = arabizeDigits(h('input', { class: 'input', type: 'text', inputmode: 'numeric', maxlength: '4', id: 'fEvery', placeholder: 'مثال: ١٨٠' }));
    var note = h('input', { class: 'input', type: 'text', id: 'fNote', maxlength: '200', placeholder: 'اختياري' });
    var err = h('div', { class: 'err', id: 'formErr', text: '' });

    wrap.appendChild(h('div', { class: 'card' }, [
      h('h2', { class: 'h2', text: 'جهاز جديد' }),
      h('label', { class: 'label', text: 'اسم الجهاز' }), name,
      h('label', { class: 'label', text: 'النوع' }), cat,
      h('label', { class: 'label', text: 'تاريخ الشراء' }), bought,
      h('p', { class: 'muted small', text: 'يوم / شهر / سنة.' }),
      h('label', { class: 'label', text: 'مدة الضمان بالشهور' }), warranty,
      h('p', { class: 'muted small', text: 'لو مفيش ضمان سيبها ٠.' }),
      h('label', { class: 'label', text: 'الصيانة الدورية كل كام يوم' }), every,
      h('p', { class: 'muted small', text: 'مثال: فلتر المياه كل ١٨٠ يوم، التكييف كل سنة (٣٦٥). سيبها فاضية لو مفيش.' }),
      h('label', { class: 'label', text: 'ملاحظة' }), note,
      err,
      h('button', {
        class: 'btn primary', id: 'btnSave', text: 'احفظ الجهاز',
        onclick: function () {
          var b = bought.get();
          if (!b) { err.textContent = 'راجع تاريخ الشراء.'; return; }
          var r = C.addItem(state, {
            name: name.value, category: cat.value, bought: b,
            warrantyMonths: warranty.value === '' ? 0 : warranty.value,
            serviceEveryDays: every.value === '' ? 0 : every.value,
            note: note.value
          }, todayISO());
          if (!r.ok) { err.textContent = r.error; return; }
          state = r.state; save(); flash = 'تم حفظ «' + r.item.name + '».'; go('home');
        }
      })
    ]));
    return wrap;
  }

  // ---------- النسخة الاحتياطية ----------
  function viewBackup() {
    var wrap = h('section', {});
    wrap.appendChild(h('button', { class: 'back', type: 'button', text: 'رجوع', onclick: function () { go('home'); } }));
    var ta = h('textarea', { class: 'input mono', id: 'backupText', rows: '8' });
    ta.value = C.exportJSON(state);
    var msg = h('div', { class: 'muted small', id: 'backupMsg', text: '' });
    wrap.appendChild(h('div', { class: 'card' }, [
      h('h2', { class: 'h2', text: 'نسخة احتياطية' }),
      h('p', { class: 'muted small', text: 'انسخ النص واحفظه في أي مكان، أو الصق نسخة قديمة واضغط استرجاع. ده نص تقني بيتنقل زي ما هو.' }),
      ta,
      h('div', { class: 'row-btns' }, [
        h('button', {
          class: 'btn', id: 'btnCopy', text: 'انسخ النص',
          onclick: function () {
            ta.select();
            try { document.execCommand('copy'); msg.textContent = 'اتنسخ.'; }
            catch (e) { msg.textContent = 'انسخه بإيدك من الصندوق.'; }
          }
        }),
        h('button', {
          class: 'btn primary', id: 'btnRestore', text: 'استرجع',
          onclick: function () {
            var r = C.importJSON(ta.value);
            if (!r.ok) { msg.textContent = r.error; return; }
            state = r.state; save(); flash = 'تم الاسترجاع.'; go('home');
          }
        })
      ]),
      msg
    ]));
    return wrap;
  }

  // ---------- التنقل ----------
  function go(name, id) {
    view = { name: name, id: id || null };
    render();
    window.scrollTo(0, 0);
  }
  function navBtn(label, name, icon) {
    var on = view.name === name || (name === 'home' && view.name === 'detail');
    return h('button', {
      class: 'nav-btn' + (on ? ' on' : ''), type: 'button', onclick: function () { go(name); }
    }, [h('span', { class: 'nav-ico', text: icon }), h('span', { class: 'nav-lbl', text: label })]);
  }
  function render() {
    app.innerHTML = '';
    var v = view.name === 'detail' ? viewDetail() : view.name === 'add' ? viewAdd() : view.name === 'backup' ? viewBackup() : viewHome();
    app.appendChild(v);
    if (flash) {
      app.appendChild(h('div', { class: 'flash', text: flash }));
      flash = '';
    }
    bottom.innerHTML = '';
    bottom.appendChild(navBtn('الأجهزة', 'home', '▤'));
    bottom.appendChild(navBtn('إضافة', 'add', '＋'));
    bottom.appendChild(navBtn('نسخة احتياطية', 'backup', '⇄'));
  }

  render();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () { /* المتصفح مش داعم أو الملف مش متاح */ });
    });
  }
})();

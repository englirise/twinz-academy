/* Twinz Academy — views: المتأخرات وحسابات السنتر */
(function () {
  const ymOf = (iso) => String(iso || '').slice(0, 7);
  const shiftMonth = (key, n) => {
    const [y, m] = String(key).split('-').map(Number);
    const d = new Date(y, m - 1 + n, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  };
  const diffMonths = (a, b) => {
    const [ya, ma] = String(a).split('-').map(Number);
    const [yb, mb] = String(b).split('-').map(Number);
    return (yb - ya) * 12 + (mb - ma);
  };
  const monthEnd = (key) => {
    const [y, m] = String(key).split('-').map(Number);
    const d = new Date(y, m, 0);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  window.VIEWS.dues = async function (main) {
    const months = (S.settings.months && S.settings.months.length) ? S.settings.months : [monthKey()];
    const cur = months.includes(S.cache.duesMonth) ? S.cache.duesMonth : (months.includes(monthKey()) ? monthKey() : months[months.length - 1]);
    S.cache.duesMonth = cur;
    const tab = S.cache.duesTab || 'arrears';
    const groupId = S.cache.duesGroup || '';
    const today = todayISO();
    const bodyEl = () => $('#dBody');
    const statEl = () => $('#dStats');

    main.innerHTML = `
      <div class="page-head"><div class="grow"><h1>المتأخرات والحسابات</h1><p>مين عليه فلوس، ولكل مجموعة، وحساب الشهر</p></div></div>
      <div class="toolbar">
        <select class="input" id="dMonth" style="flex:1 1 44%;min-width:130px">${months.map(m => `<option value="${m}" ${m === cur ? 'selected' : ''}>${monthLabel(m)}</option>`).join('')}</select>
        <select class="input" id="dGroup" style="flex:1 1 44%;min-width:130px"><option value="">كل المجموعات</option>
          ${S.groups.map(g => `<option value="${g.id}" ${g.id === groupId ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>
        <div style="flex:1 1 100%;display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <button class="btn ${tab === 'arrears' ? '' : 'ghost'} sm" data-tab="arrears">المتأخرات</button>
          <button class="btn ${tab === 'accounts' ? '' : 'ghost'} sm" data-tab="accounts">حسابات الشهر</button>
          <button class="btn ${tab === 'followup' ? '' : 'ghost'} sm" data-tab="followup">متابعة</button>
          <div style="flex:1"></div>
          <button class="btn ghost sm" id="dPrint">طباعة</button>
        </div>
      </div>
      <div id="dStats" class="grid stats" style="margin-bottom:16px"></div>
      <div id="dBody"><div class="card"><div class="empty">جارٍ التحميل…</div></div></div>`;

    let studs = [], pays = [], exps = [], logs = [], pkgs = [];
    try {
      const sixAgo = shiftMonth(monthKey(), -5);
      const [a, b, c, d, e] = await Promise.all([
        q(sb.from('students').select('id,name,code,group_id,parent_phone,phone,created_at,active,paused_at').order('name')),
        q(sb.from('payments').select('student_id,month,gross,discount,paid,covers_until,voided,paid_at').eq('voided', false)),
        q(sb.from('expenses').select('title,amount,category,spent_on').gte('spent_on', sixAgo + '-01')),
        q(sb.from('student_status_log').select('student_id,status,changed_at').order('changed_at')).catch(() => []),
        q(sb.from('packages').select('student_id,kind,sessions_total,price,paid,purchased_on,voided')).catch(() => [])
      ]);
      studs = a; pays = b; exps = c || []; logs = d || []; pkgs = e || [];
    } catch (e) {
      if (bodyEl()) bodyEl().innerHTML =  `<div class="card"><div class="warn">تعذر تحميل البيانات: ${esc(e.message || e)}</div></div>`;
      return;
    }

    const signed = (n) => `<span dir="ltr" style="display:inline-block">${money(n)}</span>`;
    const gOf = (id) => S.groups.find(g => g.id === id) || null;
    const gname = (id) => (gOf(id) || {}).name || 'بدون مجموعة';
    const feeOf = (s) => Number((gOf(s.group_id) || {}).monthly_fee || 0);

    const cov = {};
    const paidOf = {};           // paidOf[studentId][month] = paid
    const monthTotals = {};      // monthTotals[month] = { paid, disc }
    pays.forEach(p => {
      if (p.covers_until && (!cov[p.student_id] || p.covers_until > cov[p.student_id])) cov[p.student_id] = p.covers_until;
      const m = p.month || ymOf(p.paid_at);
      if (!m) return;
      paidOf[p.student_id] = paidOf[p.student_id] || {};
      paidOf[p.student_id][m] = (paidOf[p.student_id][m] || 0) + Number(p.paid || 0);
      monthTotals[m] = monthTotals[m] || { paid: 0, disc: 0 };
      monthTotals[m].paid += Number(p.paid || 0);
      monthTotals[m].disc += Number(p.discount || 0);
    });

    // فترات النشاط: بتقف عند الإيقاف وتكمل عند التفعيل
    const logOf = {};
    logs.forEach(l => { (logOf[l.student_id] = logOf[l.student_id] || []).push(l); });

    function activeIntervals(s) {
      const evs = (logOf[s.id] || []).slice().sort((x, y) => String(x.changed_at).localeCompare(String(y.changed_at)));
      const start = String(s.created_at || '').slice(0, 10) || todayISO();
      let state = 'active', from = start;
      const out = [];
      evs.forEach(e => {
        const d = String(e.changed_at).slice(0, 10);
        if (e.status === 'paused' && state === 'active') { out.push([from, d]); state = 'paused'; }
        else if (e.status === 'active' && state === 'paused') { state = 'active'; from = d; }
      });
      if (state === 'active') out.push([from, null]);
      return out;
    }
    function monthActive(iv, m) {
      const a = m + '-01', b = monthEnd(m);
      return iv.some(([f, t]) => (f || '0000-01-01') <= b && (t || '9999-12-31') >= a);
    }

    function behind(s) {
      const iv = activeIntervals(s);
      const c = cov[s.id];
      const last = c || null;
      const startM = c ? shiftMonth(ymOf(c), 1) : (ymOf(s.created_at) || monthKey());
      const curM = monthKey();
      let months = 0;
      const gapMonths = [];
      for (let m = startM; m <= curM; m = shiftMonth(m, 1)) {
        if (monthActive(iv, m)) months++; else gapMonths.push(m);
      }
      return { months, from: months ? startM : null, last, intervals: iv, paused: s.active === false, gap: gapMonths.length };
    }

    const rows = studs
      .filter(s => !groupId || s.group_id === groupId)
      .map(s => {
        const b = behind(s);
        const fee = feeOf(s);
        return { s, fee, months: b.months, from: b.from, last: b.last, due: fee * b.months, intervals: b.intervals, paused: b.paused, gap: b.gap };
      })
      .filter(r => r.months > 0)
      .sort((a, b) => b.due - a.due);

    const returning = rows.filter(r => (r.intervals || []).length > 1);

    const totalDue = rows.reduce((a, r) => a + r.due, 0);
    const groupRows = studs.filter(s => !groupId || s.group_id === groupId);
    // المتوقع لشهر معيّن = الطلاب اللي كانوا نشطين في الشهر ده بس
    const expected = groupRows.reduce((a, s) => a + (monthActive(activeIntervals(s), cur) ? feeOf(s) : 0), 0);
    const collectedCur = groupRows.reduce((a, s) => a + ((paidOf[s.id] || {})[cur] || 0), 0);
    const oldest = rows.reduce((a, r) => Math.max(a, r.months), 0);

    if (tab === 'followup') {
      const retDue = returning.reduce((a, r) => a + r.due, 0);
      if (statEl()) statEl().innerHTML =  [
        statCard('students', 'i-gold', 'رجوع بعد غياب', String(returning.length), 'طالب رجع ومحتاج متابعة'),
        statCard('money', 'i-red', 'عليهم متأخرات', money(retDue) + ' <span class="small muted">ج.م</span>', 'من الشهور اللي كانوا نشطين فيها'),
        statCard('attendance', 'i-navy', 'المتوقفين حاليًا', String(studs.filter(x => x.active === false).length), 'في فلتر المتوقفين')
      ].join('');
    } else if (tab === 'arrears') {
      if (statEl()) statEl().innerHTML =  [
        statCard('money', 'i-red', 'إجمالي المتأخرات', money(totalDue) + ' <span class="small muted">ج.م</span>', `${rows.length} طالب من ${groupRows.length}`),
        statCard('money', 'i-gold', 'متأخر الشهر', money(Math.max(0, expected - collectedCur)) + ' <span class="small muted">ج.م</span>', `متوقع ${money(expected)} · محصّل ${money(collectedCur)}`),
        statCard('attendance', 'i-navy', 'أقدم تأخر', oldest ? oldest + ' شهر' : '—', oldest ? 'أقصى مدة متأخرة' : 'كله مسدد')
      ].join('');
    } else {
      const expsCur = exps.filter(x => ymOf(x.spent_on) === cur);
      const spent = expsCur.reduce((a, x) => a + Number(x.amount || 0), 0);
      const discCur = groupRows.reduce((a, s) => a + pays.filter(p => p.student_id === s.id && p.month === cur).reduce((x, p) => x + Number(p.discount || 0), 0), 0);
      const pkgCur = pkgs.filter(p => !p.voided && ymOf(p.purchased_on) === cur);
      const pkgSum = pkgCur.reduce((a, p) => a + Number(p.paid || 0), 0);
      if (statEl()) statEl().innerHTML =  [
        statCard('money', 'i-green', 'محصّل الاشتراكات', money(collectedCur) + ' <span class="small muted">ج.م</span>', `خصومات ${money(discCur)} · ${monthLabel(cur)}`),
        statCard('money', 'i-gold', 'باكدجات', money(pkgSum) + ' <span class="small muted">ج.م</span>', `${pkgCur.length} باكدج/حصة`),
        statCard('money', 'i-red', 'متأخر الشهر', money(Math.max(0, expected - collectedCur)) + ' <span class="small muted">ج.م</span>', `متوقع ${money(expected)} ج.م`),
        statCard('cash', 'i-blue', 'مصروفات الشهر', money(spent) + ' <span class="small muted">ج.م</span>', `${expsCur.length} مصروف`),
        statCard('report', 'i-navy', 'الصافي', signed(collectedCur + pkgSum - spent) + ' <span class="small muted">ج.م</span>', 'اشتراكات + باكدجات − مصروفات')
      ].join('');
    }

    if (tab === 'followup') {
      const ret = returning.slice().sort((a, b) => b.due - a.due);
      if (bodyEl()) bodyEl().innerHTML =  ret.length ? `<div class="card">
        <div class="card-head"><h2>رجوع بعد غياب</h2><div class="grow"></div><span class="chip gold">${ret.length} طالب</span></div>
        <div class="list">${ret.map(r => {
          const iv = r.intervals || [];
          const gaps = [];
          for (let i = 0; i < iv.length - 1; i++) {
            if (iv[i][1]) gaps.push(monthLabel(ymOf(iv[i][1])) + ' → ' + monthLabel(ymOf(iv[i + 1][0])));
          }
          const phone = String(r.s.parent_phone || r.s.phone || '').replace(/\D/g, '');
          return `<div class="li" style="flex-wrap:wrap;row-gap:6px">
            <div style="flex:1 1 100%;min-width:0">
              <div class="name">${esc(r.s.name)} <span class="code">${esc(r.s.code)}</span></div>
              <div class="meta">${esc(gname(r.s.group_id))} · وقف: ${esc(gaps.join(' · ') || '—')}${r.paused ? ' · متوقف حاليًا' : ''}</div>
            </div>
            <span class="chip red">${r.months} شهر</span>
            <b style="white-space:nowrap">${money(r.due)} <span class="small muted">ج.م</span></b>
            <div style="flex:1"></div>
            ${phone ? `<button class="btn ghost sm" data-wa="${r.s.id}">تذكير</button>` : ''}
            <button class="btn sm" data-collect="${r.s.id}">تحصيل</button>
          </div>`;
        }).join('')}</div></div>`
        : `<div class="card"><div class="empty">مفيش طالب رجع وعليه فلوس</div></div>`;
      wire();
      return;
    }

    if (!rows.length) {
      if (bodyEl()) bodyEl().innerHTML =  `<div class="card"><div class="empty">مفيش متأخرات — كل الطلاب مسددين 🎉</div></div>`;
      wire();
      return;
    }

    if (tab === 'arrears') {
      const listHtml = rows.map(r => {
        const s = r.s;
        const phone = String(s.parent_phone || s.phone || '').replace(/\D/g, '');
        return `<div class="li" style="flex-wrap:wrap;row-gap:6px">
          <div style="flex:1 1 100%;min-width:0">
            <div class="name">${esc(s.name)} <span class="code">${esc(s.code)}</span></div>
            <div class="meta">${esc(gname(s.group_id))} · ${r.last ? 'مدفوع لحد ' + esc(monthLabel(ymOf(r.last))) : 'ولا مرة دفع'}${r.paused ? ' · متوقف' : ''}${(r.intervals || []).length > 1 ? ' · رجع بعد غياب' : ''}</div>
          </div>
          <span class="chip red">${r.months} شهر</span>
          <b style="white-space:nowrap">${money(r.due)} <span class="small muted">ج.م</span></b>
          <div style="flex:1"></div>
          ${phone ? `<button class="btn ghost sm" data-wa="${s.id}">تذكير</button>` : ''}
          <button class="btn sm" data-collect="${s.id}">تحصيل</button>
        </div>`;
      }).join('');

      const byGroup = {};
      rows.forEach(r => {
        const k = r.s.group_id || 'none';
        byGroup[k] = byGroup[k] || { name: gname(r.s.group_id), n: 0, amount: 0, months: 0 };
        byGroup[k].n++; byGroup[k].amount += r.due; byGroup[k].months += r.months;
      });
      const gsum = Object.values(byGroup).sort((a, b) => b.amount - a.amount);

      if (bodyEl()) bodyEl().innerHTML =  `
        <div class="card" style="margin-bottom:16px">
          <div class="card-head"><h2>متأخرات المجموعات</h2><div class="grow"></div><span class="chip">${gsum.length} مجموعة</span></div>
          <div class="list">${gsum.map(g => `<div class="li">
            <div style="flex:1;min-width:0"><div class="name">${esc(g.name)}</div>
              <div class="meta">${g.n} طالب متأخر · ${g.months} شهر</div></div>
            <b style="white-space:nowrap">${money(g.amount)} <span class="small muted">ج.م</span></b>
          </div>`).join('')}
            <div class="li" style="background:#F9FAFC"><b style="flex:1">الإجمالي</b>
              <b style="white-space:nowrap">${money(totalDue)} <span class="small muted">ج.م</span></b></div>
          </div>
        </div>
        <div class="card">
          <div class="card-head"><h2>مين عليه فلوس</h2><div class="grow"></div><span class="chip red">${money(totalDue)} ج.م</span></div>
          <div class="list">${listHtml}</div>
        </div>`;
    } else {
      const expsCur = exps.filter(x => ymOf(x.spent_on) === cur);
      const spent = expsCur.reduce((a, x) => a + Number(x.amount || 0), 0);
      const gtable = S.groups.filter(g => !groupId || g.id === groupId).map(g => {
        const list = studs.filter(s => s.group_id === g.id);
        const exp = list.reduce((a, s) => a + (monthActive(activeIntervals(s), cur) ? Number(g.monthly_fee || 0) : 0), 0);
        const col = list.reduce((a, s) => a + ((paidOf[s.id] || {})[cur] || 0), 0);
        const pct = exp ? Math.round(col / exp * 100) : 0;
        return { g, n: list.length, exp, col, pct };
      }).filter(r => r.n);
      const monthKeys = [];
      for (let i = 5; i >= 0; i--) monthKeys.push(shiftMonth(cur, -i));
      const mrows = monthKeys.map(m => {
        const exp = groupRows.reduce((a, s) => a + (monthActive(activeIntervals(s), m) ? feeOf(s) : 0), 0);
        const col = monthTotals[m] ? monthTotals[m].paid : 0;
        const sp = exps.filter(x => ymOf(x.spent_on) === m).reduce((a, x) => a + Number(x.amount || 0), 0);
        const pk = pkgs.filter(p => !p.voided && ymOf(p.purchased_on) === m).reduce((a, p) => a + Number(p.paid || 0), 0);
        return { m, exp, col, sp, pk, due: Math.max(0, exp - col) };
      });

      if (bodyEl()) bodyEl().innerHTML =  `
        <div class="card" style="margin-bottom:16px">
          <div class="card-head"><h2>حساب المجموعات — ${monthLabel(cur)}</h2></div>
          <div class="list">${gtable.map(r => `<div class="li" style="flex-wrap:wrap;row-gap:4px">
            <div style="flex:1 1 100%;min-width:0"><div class="name">${esc(r.g.name)}</div>
              <div class="meta">${r.n} طالب · متوقع ${money(r.exp)} · متأخر ${money(Math.max(0, r.exp - r.col))}</div></div>
            <span class="chip ${r.pct >= 100 ? 'green' : r.pct >= 60 ? 'gold' : 'red'}">${r.pct}%</span>
            <div style="flex:1"></div>
            <b style="white-space:nowrap">${money(r.col)} <span class="small muted">ج.م</span></b>
          </div>`).join('')}</div>
        </div>
        <div class="card">
          <div class="card-head"><h2>آخر ٦ شهور</h2></div>
          <div class="list">${mrows.map(r => `<div class="li">
            <div style="flex:1;min-width:0"><div class="name">${monthLabel(r.m)}</div>
              <div class="meta">محصّل ${money(r.col)} · باكدجات ${money(r.pk)} · متأخر ${money(r.due)} · مصروفات ${money(r.sp)}</div></div>
            <b style="white-space:nowrap;color:${r.col + r.pk - r.sp >= 0 ? 'var(--green)' : 'var(--red)'}">${signed(r.col + r.pk - r.sp)} <span class="small muted">ج.م</span></b>
          </div>`).join('')}</div>
        </div>`;
    }

    function wire() {
      const mSel = $('#dMonth');
      if (mSel) mSel.onchange = () => { S.cache.duesMonth = mSel.value; route(); };
      const gSel = $('#dGroup');
      if (gSel) gSel.onchange = () => { S.cache.duesGroup = gSel.value; route(); };
      main.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { S.cache.duesTab = b.dataset.tab; route(); });
      main.querySelectorAll('[data-collect]').forEach(b => b.onclick = () => go('money'));
      main.querySelectorAll('[data-wa]').forEach(b => b.onclick = () => {
        const r = rows.find(x => x.s.id === b.dataset.wa);
        if (!r) return;
        const txt = `تذكير بخصوص اشتراك ${r.s.name}\n` +
          `المجموعة: ${gname(r.s.group_id)}\n` +
          `فاضل ${money(r.due)} ج.م عن ${r.months} شهر` +
          `${r.from ? ' (من ' + monthLabel(r.from) + ')' : ''}\n` +
          `— ${(S.center && S.center.name) || ''}`;
        const link = waLink(r.s.parent_phone || r.s.phone, txt);
        if (link) window.open(link, '_blank');
      });
      const p = $('#dPrint');
      if (p) p.onclick = () => printSheet(rows, totalDue, cur);
    }

    function printSheet(list, total, month) {
      const body = list.map(r => `<tr>
        <td>${esc(r.s.name)}</td><td>${esc(r.s.code)}</td><td>${esc(gname(r.s.group_id))}</td>
        <td>${r.last ? esc(monthLabel(ymOf(r.last))) : '—'}</td>
        <td>${r.months}</td><td><b>${money(r.due)}</b></td>
        <td>${esc(r.s.parent_phone || '')}</td></tr>`).join('');
      const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>المتأخرات — ${esc(monthLabel(month))}</title>
      <style>body{font-family:'Cairo',Arial,sans-serif;padding:26px;color:#0F1B2D}
      .brand{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0B1B33;padding-bottom:10px;margin-bottom:14px}
      .logo{font-weight:800;font-size:18px} .muted{color:#6B7A90;font-size:12px}
      table{width:100%;border-collapse:collapse;margin-top:12px;font-size:13px}
      th,td{border:1px solid #E4EAF3;padding:8px;text-align:right} th{background:#F4F6FA}
      tfoot td{font-weight:800;background:#F9FAFC}</style></head><body>
      <div class="brand"><div style="display:flex;align-items:center;gap:10px"><img src="${esc(logoURL())}" style="height:40px"><div class="logo">${esc((S.center && S.center.name) || '')}</div></div>
        <div class="muted">كشف المتأخرات — ${esc(monthLabel(month))} · ${esc(dateLabel(todayISO()))}</div></div>
      <table><thead><tr><th>الطالب</th><th>الكود</th><th>المجموعة</th><th>مدفوع لحد</th><th>شهور</th><th>المستحق</th><th>ولي الأمر</th></tr></thead>
      <tbody>${body || '<tr><td colspan="7">مفيش متأخرات</td></tr>'}</tbody>
      <tfoot><tr><td colspan="5">الإجمالي</td><td>${money(total)}</td><td></td></tr></tfoot></table>
      </body></html>`;
      const w = window.open('', '_blank');
      if (!w) return toast('المتصفح منع نافذة الطباعة', 'bad');
      w.document.write(html); w.document.close();
      setTimeout(() => { try { w.focus(); w.print(); } catch (e) {} }, 400);
    }

    wire();
  };
})();

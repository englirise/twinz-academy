/* Twinz Academy — views: التحصيل + الخزنة */

window.VIEWS.money = async function (main) {
  const isOwner = S.me.role === 'owner';
  const months = (S.settings.months && S.settings.months.length) ? S.settings.months : [monthKey()];
  const cur = S.cache.payMonth && months.includes(S.cache.payMonth) ? S.cache.payMonth : (months.includes(monthKey()) ? monthKey() : months[0]);
  S.cache.payMonth = cur;
  const groupId = S.cache.payGroup || '';

  main.innerHTML = `
    <div class="page-head"><div class="grow"><h1>التحصيل</h1><p>دفعات الشهر وإيصالاتها</p></div></div>
    <div class="toolbar">
      <select class="input" id="payMonth">${months.map(m => `<option value="${m}" ${m === cur ? 'selected' : ''}>${monthLabel(m)}</option>`).join('')}</select>
      <select class="input" id="payGroup"><option value="">كل المجموعات</option>
        ${S.groups.map(g => `<option value="${g.id}" ${g.id === groupId ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>
      <div class="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input class="input" id="paySearch" placeholder="ابحث باسم الطالب أو الكود"></div>
      <button class="btn ghost sm" id="pkgBtn">باكدج / حصة</button>
      <button class="btn ghost sm" id="newPay">تسجيل دفعة</button>
    </div>
    <div class="grid stats" id="payStats" style="margin-bottom:16px"></div>
    <div class="card" style="margin-bottom:14px"><div class="card-head"><h2>متأخرات المجموعات</h2></div>
      <div class="row" id="groupOverdue" style="padding:12px 16px;gap:8px"></div></div>
    <div class="card"><div class="card-head"><h2>طلاب الشهر</h2><div class="grow"></div><span class="chip" id="payCount"></span></div>
      <div id="payList"><div class="empty">جارٍ التحميل…</div></div></div>
    <div class="card" style="margin-top:18px"><div class="card-head"><h2>آخر الإيصالات</h2><div class="grow"></div>
      <button class="btn ghost sm" id="toggleVoided">${S.cache.showVoided ? 'إخفاء الملغية' : 'إظهار الملغية'}</button></div>
      <div id="receipts"><div class="empty">جارٍ التحميل…</div></div></div>`;

  let students = [], pays = {}, coverage = {};
  async function load() {
    const [studs, p, live] = await Promise.all([
      q(sb.from('students').select('id,name,code,group_id,active').eq('active', true).order('name')),
      q(sb.from('payments').select('*').eq('month', cur)),
      q(sb.from('payments').select('student_id,covers_until,paid,receipt_no').eq('voided', false))
    ]);
    students = studs;
    pays = {};
    p.forEach(x => { if (!x.voided) pays[x.student_id] = x; });
    coverage = {};
    live.forEach(x => {
      if (!x.covers_until) return;
      if (!coverage[x.student_id] || x.covers_until > coverage[x.student_id]) coverage[x.student_id] = x.covers_until;
    });
    render();
    renderReceipts();
  }
  const gname = (id) => (S.groups.find(g => g.id === id) || {}).name || '—';
  const feeOf = (s) => { const g = S.groups.find(x => x.id === s.group_id); return Number(g ? g.monthly_fee : 0); };

  function render() {
    const term = ($('#paySearch').value || '').trim();
    const list = students.filter(s => (!groupId || s.group_id === groupId) &&
      (!term || s.name.includes(term) || String(s.code).includes(term)));
    const paidList = list.filter(s => pays[s.id]);
    const collected = paidList.reduce((a, s) => a + Number(pays[s.id].paid || 0), 0);
    const expected = list.reduce((a, s) => a + feeOf(s), 0);
    const due = list.length - paidList.length;
    $('#payStats').innerHTML = [
      statCard('money', 'i-green', 'المحصّل', money(collected) + ' <span class="small muted">ج.م</span>', `${paidList.length} دفعة`),
      statCard('money', 'i-gold', 'المتأخر', money(expected - collected) + ' <span class="small muted">ج.م</span>', `${due} طالب`),
      statCard('students', 'i-navy', 'طلاب الشهر', String(list.length), `${list.length - due} دافع`)
    ].join('');
    $('#payCount').textContent = list.length + ' طالب';
    // متأخرات لكل مجموعة
    const today0 = todayISO();
    const byGroup = {};
    students.forEach(s => {
      const cov = coverage[s.id];
      if (cov && cov >= today0) return;
      const key = s.group_id || 'none';
      byGroup[key] = byGroup[key] || { name: gname(s.group_id), n: 0, amount: 0 };
      byGroup[key].n++;
      byGroup[key].amount += feeOf(s);
    });
    const gsum = Object.values(byGroup);
    const gEl = $('#groupOverdue');
    if (gEl) gEl.innerHTML = gsum.length
      ? gsum.map(g => `<span class="chip warn" style="padding:6px 10px">${esc(g.name)}: ${g.n} طالب · ${money(g.amount)} ج.م</span>`).join('')
      : '<span class="chip green">كل الاشتراكات سارية</span>';
    if (!list.length) { $('#payList').innerHTML = '<div class="empty">مفيش طلاب</div>'; return; }
    $('#payList').innerHTML = `<div class="scroll-x"><table class="table">
      <thead><tr><th>الطالب</th><th>المجموعة</th><th>الاشتراك</th><th>الاشتراك ساري لحد</th><th>دفعة الشهر</th><th></th></tr></thead>
      <tbody>${list.map(s => {
        const p = pays[s.id];
        const cov = coverage[s.id];
        const today = todayISO();
        const warnDate = new Date(Date.now() + (Number(S.settings.expiry_warning_days || 7)) * 864e5).toISOString().slice(0, 10);
        const covChip = !cov ? '<span class="chip warn">منتهي</span>'
          : cov < today ? `<span class="chip warn">منتهي ${esc(cov)}</span>`
          : cov <= warnDate ? `<span class="chip warn">هينتهي ${esc(cov)}</span>`
          : `<span class="chip green">ساري لحد ${esc(cov)}</span>`;
        return `<tr><td><b>${esc(s.name)}</b> <span class="code">${esc(s.code)}</span></td>
          <td>${esc(gname(s.group_id))}</td><td class="mono">${money(feeOf(s))}</td>
          <td>${covChip}</td>
          <td>${p ? `<span class="chip green">${money(p.paid)}</span> <span class="small muted">إيصال ${p.receipt_no}</span>` : '<span class="muted small">—</span>'}</td>
          <td class="right nowrap">${p
            ? `${isOwner ? `<button class="btn ghost sm" data-editpay="${p.id}">تعديل</button><button class="btn danger sm" data-void="${p.id}">إلغاء</button>` : ''}`
            : `<button class="btn sm gold" data-pay="${s.id}">تحصيل</button>`}</td></tr>`;
      }).join('')}</tbody></table></div>`;
  }

  async function renderReceipts() {
    let query = sb.from('payments').select('*, students(name,code)').order('receipt_no', { ascending: false }).limit(25);
    if (!S.cache.showVoided) query = query.eq('voided', false);
    try {
      const rows = await q(query);
      $('#receipts').innerHTML = rows.length ? `<div class="scroll-x"><table class="table">
        <thead><tr><th>الإيصال</th><th>الطالب</th><th>الشهر</th><th>المبلغ</th><th>استلمها</th><th>الوقت</th><th></th></tr></thead>
        <tbody>${rows.map(r => `<tr>
          <td class="mono"><b>${r.receipt_no}</b></td>
          <td>${esc((r.students && r.students.name) || '—')}</td>
          <td>${monthLabel(r.month)}</td>
          <td class="mono ${r.voided ? 'tag-void' : ''}">${money(r.paid)}${r.discount ? ` <span class="small muted">(خصم ${money(r.discount)})</span>` : ''}</td>
          <td>${esc(r.received_by_name || '—')}</td>
          <td class="small muted nowrap">${timeLabel(r.paid_at)}</td>
          <td>${r.voided ? '<span class="chip red">ملغية</span>' : ''}</td></tr>`).join('')}</tbody></table></div>`
        : '<div class="empty">مفيش إيصالات لسه</div>';
    } catch (e) { $('#receipts').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
  }

  main.onchange = (e) => {
    if (e.target.id === 'payMonth') { S.cache.payMonth = e.target.value; load(); }
    if (e.target.id === 'payGroup') { S.cache.payGroup = e.target.value; render(); }
  };
  main.oninput = (e) => { if (e.target.id === 'paySearch') render(); };
  main.onclick = (e) => {
    if (e.target.id === 'toggleVoided') { S.cache.showVoided = !S.cache.showVoided; route(); return; }
    if (e.target.id === 'pkgBtn') { if (window.openPackageForm) window.openPackageForm(null); else toast('جرّب تاني بعد التحميل', 'bad'); return; }
    if (e.target.id === 'newPay') { openPayForm(students, cur); return; }
    const p = e.target.closest('[data-pay]');
    if (p) { openPayForm(students, cur, students.find(s => s.id === p.dataset.pay)); return; }
    const v = e.target.closest('[data-void]');
    if (v) { voidPayment(v.dataset.void); return; }
    const ed = e.target.closest('[data-editpay]');
    if (ed) { editPayment(ed.dataset.editpay); return; }
  };
  await load();
};

function openPayForm(students, month, student) {
  const active = students.filter(s => s.active);
  openModal('تسجيل دفعة', `
    <div class="field"><label>الطالب *</label>
      <select class="input" id="p_student">
        <option value="">اختر الطالب</option>
        ${active.map(s => `<option value="${s.id}" ${student && student.id === s.id ? 'selected' : ''}>${esc(s.name)} — ${esc(s.code)}</option>`).join('')}
      </select></div>
    <div class="row" style="gap:12px">
      <div class="field" style="flex:1"><label>الشهر</label><input class="input" id="p_month" value="${month}" placeholder="2026-12"></div>
      <div class="field" style="flex:1"><label>عدد الشهور</label><select class="input" id="p_months">
        ${[1,2,3,4,6,12].map(n => `<option value="${n}">${n} شهر</option>`).join('')}</select></div>
    </div>
    <div class="row" style="gap:12px">
      <div class="field" style="flex:1"><label>المبلغ المطلوب</label><input class="input mono" id="p_gross" inputmode="numeric" value=""></div>
      <div class="field" style="flex:1"><label>الاشتراك هيبقى ساري لحد</label><input class="input mono" id="p_until" value="" readonly></div>
    </div>
    <div class="row" style="gap:12px">
      <div class="field" style="flex:1"><label>خصم (ج.م)</label><input class="input mono" id="p_disc" inputmode="numeric" value="" placeholder="0"></div>
      <div class="field" style="flex:1"><label>طريقة الدفع</label><select class="input" id="p_method">
        <option value="cash">كاش</option><option value="instapay">إنستاباي</option><option value="wallet">محفظة إلكترونية</option><option value="bank">تحويل بنكي</option></select></div>
    </div>
    <div class="field"><label>ملاحظة</label><input class="input" id="p_note" placeholder="اختياري"></div>
    <div class="info">الإيصال بيترقّم تلقائيًا وبيتسجل باسمك أنت. أي خصم بيوصل تنبيه للمالك.</div>
  `, `<button class="btn" id="savePay">تأكيد الدفع</button><button class="btn ghost" data-act="close-modal">إلغاء</button>`);

  const sel = $('#p_student');
  const untilOf = (monthStr, months) => {
    const [y, m] = String(monthStr).split('-').map(Number);
    if (!y || !m) return '';
    const d = new Date(y, m - 1 + Number(months), 0);
    return d.toISOString().slice(0, 10);
  };
  const refresh = () => {
    const s = active.find(x => x.id === sel.value);
    const g = s ? S.groups.find(x => x.id === s.group_id) : null;
    const months = Number($('#p_months').value || 1);
    if (g) $('#p_gross').value = Number(g.monthly_fee) * months;
    $('#p_until').value = untilOf($('#p_month').value.trim(), months);
  };
  sel.onchange = refresh;
  $('#p_months').onchange = refresh;
  $('#p_month').onchange = refresh;
  refresh();

  $('#savePay').onclick = async () => {
    const sid = sel.value;
    if (!sid) return toast('اختر الطالب', 'bad');
    const gross = Number($('#p_gross').value || 0);
    if (!gross) return toast('اكتب المبلغ', 'bad');
    try {
      const res = await callRpc('record_payment', {
        p_student: sid, p_month: $('#p_month').value.trim(), p_gross: gross,
        p_discount: Number($('#p_disc').value || 0), p_method: $('#p_method').value, p_note: $('#p_note').value || null,
        p_months: Number($('#p_months').value || 1)
      });
      closeModal();
      toast('تم التحصيل — إيصال رقم ' + res.receipt_no, 'ok');
      route();
      setTimeout(() => openReceipt(res), 400);
    } catch (e) { toast(e.message, 'bad'); }
  };
}

function openReceipt(res) {
  openModal('إيصال دفع', `
    <div style="text-align:center;padding:6px 0 14px">
      <div class="small muted">رقم الإيصال</div>
      <div style="font-size:34px;font-weight:800;letter-spacing:1px" class="mono">${esc(res.receipt_no)}</div>
      <div style="font-size:22px;font-weight:800;margin-top:6px">${money(res.paid)} <span class="small muted">ج.م</span></div>
    </div>
    <div class="info">اتسجلت باسم ${esc(S.me.full_name || '')} — ${dateLabel(todayISO())}</div>
  `, `<button class="btn" data-act="close-modal">تم</button>`);
}

function voidPayment(id) {
  openModal('إلغاء دفعة', `
    <p class="small muted" style="margin-top:0">الإيصال مش هيتمسح — هيتعلم ملغي ويفضل في السجل.</p>
    <div class="field"><label>سبب الإلغاء *</label><input class="input" id="void_reason" placeholder="مثال: اتدفعت بالغلط / اترجعت للطالب"></div>
  `, `<button class="btn danger" id="doVoid">تأكيد الإلغاء</button><button class="btn ghost" data-act="close-modal">رجوع</button>`);
  $('#doVoid').onclick = async () => {
    const reason = $('#void_reason').value.trim();
    if (!reason) return toast('اكتب سبب الإلغاء', 'bad');
    try { await callRpc('void_payment', { p_payment: id, p_reason: reason }); closeModal(); toast('تم إلغاء الدفعة', 'ok'); route(); }
    catch (e) { toast(e.message, 'bad'); }
  };
}

function editPayment(id) {
  openModal('تعديل مبلغ دفعة', `
    <div class="row" style="gap:12px">
      <div class="field" style="flex:1"><label>المبلغ</label><input class="input mono" id="e_gross" inputmode="numeric"></div>
      <div class="field" style="flex:1"><label>الخصم</label><input class="input mono" id="e_disc" inputmode="numeric" value="0"></div>
    </div>
    <div class="field"><label>سبب التعديل *</label><input class="input" id="e_reason" placeholder="مثال: المبلغ كان مسجل غلط"></div>
    <div class="info">التعديل بيتسجل في السجل وبيوصل تنبيه للمالك.</div>
  `, `<button class="btn" id="doEdit">حفظ التعديل</button><button class="btn ghost" data-act="close-modal">إلغاء</button>`);
  $('#doEdit').onclick = async () => {
    const reason = $('#e_reason').value.trim();
    if (!reason) return toast('اكتب سبب التعديل', 'bad');
    try {
      await callRpc('update_payment', { p_payment: id, p_gross: Number($('#e_gross').value || 0), p_discount: Number($('#e_disc').value || 0), p_reason: reason });
      closeModal(); toast('تم التعديل', 'ok'); route();
    } catch (e) { toast(e.message, 'bad'); }
  };
}

/* ================= الخزنة ================= */
window.VIEWS.cash = async function (main) {
  const isOwner = S.me.role === 'owner';
  const date = S.cache.cashDate || todayISO();
  S.cache.cashDate = date;

  const expected = await callRpc('cash_expected', { p_staff: S.me.id, p_date: date });
  let sessions = [];
  if (isOwner) sessions = await q(sb.from('cash_sessions').select('*').eq('session_date', date).order('created_at', { ascending: false }));

  const myToday = sessions.find(s => s.staff_id === S.me.id);

  main.innerHTML = `
    <div class="page-head"><div class="grow"><h1>الخزنة</h1><p>تقفيل الكاش اليومي ومطابقة المستلم</p></div>
      <input type="date" class="input" id="cashDate" value="${date}" style="width:auto"></div>

    <div class="grid" style="grid-template-columns:1fr 1fr;align-items:start">
      <div class="card pad">
        <h2 style="margin:0 0 4px;font-size:17px">تقفيل خزنتي</h2>
        <p class="small muted" style="margin:0 0 14px">المتوقع = الدفعات اللي استلمتها − المصروف اللي دفعته يوم ${dateLabel(date)}</p>
        <div class="kv" style="border-bottom:1px dashed var(--line)"><span>المتوقع</span><b class="mono">${money(expected)} ج.م</b></div>
        <div class="field" style="margin-top:12px"><label>الكاش الموجود معاك (المعدود)</label><input class="input mono" id="c_counted" inputmode="numeric" value="${myToday ? myToday.counted : ''}"></div>
        <div class="field"><label>اللي سلّمته للخزنة</label><input class="input mono" id="c_handed" inputmode="numeric" value="${myToday ? myToday.handed : ''}"></div>
        <div class="field"><label>ملاحظة</label><input class="input" id="c_note" value="${esc(myToday ? (myToday.note || '') : '')}"></div>
        <button class="btn block" id="closeCash">${myToday ? 'تحديث التقفيل' : 'تقفيل الخزنة'}</button>
        <div id="cashResult" style="margin-top:12px"></div>
      </div>

      <div class="card">
        <div class="card-head"><h2>${isOwner ? 'تقفيلات الفريق' : 'تقفيلاتي'}</h2><div class="grow"></div><span class="chip">${date}</span></div>
        ${isOwner ? (sessions.length ? `<div class="scroll-x"><table class="table">
          <thead><tr><th>الموظف</th><th>المتوقع</th><th>المعدود</th><th>المسلّم</th><th>الفرق</th></tr></thead>
          <tbody>${sessions.map(s => `<tr><td>${esc(s.staff_name || '')}</td><td class="mono">${money(s.expected)}</td>
            <td class="mono">${money(s.counted)}</td><td class="mono">${money(s.handed)}</td>
            <td class="mono">${Number(s.difference) === 0 ? '<span class="chip green">مطابق</span>' : `<span class="chip red">${money(s.difference)}</span>`}</td></tr>`).join('')}</tbody></table></div>`
          : '<div class="empty">محدش قفل الخزنة النهاردة</div>')
        : `<div class="list">${myToday ? `<div class="li"><div style="flex:1"><div class="name">${dateLabel(date)}</div><div class="meta">المتوقع ${money(myToday.expected)} · المعدود ${money(myToday.counted)}</div></div>
            <span class="chip ${Number(myToday.difference) === 0 ? 'green' : 'red'}">${Number(myToday.difference) === 0 ? 'مطابق' : money(myToday.difference)}</span></div>`
          : '<div class="empty">لسه مقفلتش النهاردة</div>'}</div>`}
        ${isOwner ? `<div class="card-head" style="border-top:1px solid var(--line)"><h2>المصروف</h2><div class="grow"></div><button class="btn ghost sm" id="addExpense">+ مصروف</button></div>
          <div id="expList"><div class="empty">جارٍ التحميل…</div></div>` : ''}
      </div>
    </div>`;

  main.onchange = (e) => { if (e.target.id === 'cashDate') { S.cache.cashDate = e.target.value; route(); } };
  main.onclick = async (e) => {
    if (e.target.id === 'closeCash') {
      const counted = Number($('#c_counted').value || 0);
      const handed = Number($('#c_handed').value || 0);
      try {
        const r = await callRpc('close_cash', { p_date: date, p_counted: counted, p_handed: handed, p_note: $('#c_note').value || null });
        $('#cashResult').innerHTML = Number(r.difference) === 0
          ? `<div class="info">تم التقفيل — مطابق تمامًا (${money(r.expected)} ج.م).</div>`
          : `<div class="warn">تم التقفيل بفرق <b>${money(r.difference)}</b> ج.م — اتسجل واتبلغ المالك.</div>`;
        setTimeout(() => route(), 700);
      } catch (err) { toast(err.message, 'bad'); }
    }
    if (e.target.id === 'addExpense') { openExpenseForm(date); }
  };

  if (isOwner) {
    try {
      const exp = await q(sb.from('expenses').select('*').eq('spent_on', date).order('created_at', { ascending: false }));
      $('#expList').innerHTML = exp.length ? `<div class="list">${exp.map(x => `<div class="li">
        <div style="flex:1"><div class="name">${esc(x.title)} ${x.voided ? '<span class="chip red">ملغي</span>' : ''}</div>
          <div class="meta">${esc(x.category)} · ${esc(x.paid_by_name || '')}</div></div>
        <b class="mono">${money(x.amount)}</b></div>`).join('')}</div>`
        : '<div class="empty">مفيش مصروفات النهاردة</div>';
    } catch (e) { $('#expList').innerHTML = '<div class="empty">تعذر التحميل</div>'; }
  }
};

function openExpenseForm(date) {
  openModal('تسجيل مصروف', `
    <div class="field"><label>البيان *</label><input class="input" id="x_title" placeholder="مثال: كهربا / أدوات"></div>
    <div class="row" style="gap:12px">
      <div class="field" style="flex:1"><label>المبلغ *</label><input class="input mono" id="x_amount" inputmode="numeric"></div>
      <div class="field" style="flex:1"><label>التصنيف</label><select class="input" id="x_cat">${(S.settings.expense_categories || ['إيجار','كهربا','مرتبات','مستلزمات','غيرها']).map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select></div>
    </div>
    <div class="field"><label>التاريخ</label><input type="date" class="input" id="x_date" value="${date}"></div>
    <div class="field"><label>ملاحظة</label><input class="input" id="x_note"></div>
  `, `<button class="btn" id="saveExp">حفظ</button><button class="btn ghost" data-act="close-modal">إلغاء</button>`);
  $('#saveExp').onclick = async () => {
    const title = $('#x_title').value.trim(), amount = Number($('#x_amount').value || 0);
    if (!title || !amount) return toast('اكتب البيان والمبلغ', 'bad');
    try {
      await callRpc('record_expense', { p_title: title, p_amount: amount, p_category: $('#x_cat').value || null, p_spent_on: $('#x_date').value, p_note: $('#x_note').value || null });
      closeModal(); toast('تم تسجيل المصروف', 'ok'); route();
    } catch (e) { toast(e.message, 'bad'); }
  };
}

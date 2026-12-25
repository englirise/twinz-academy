/* Twinz Academy — المرحلة السابعة: نسب المدرسين والتسوية الشهرية (للمالك) */

window.VIEWS.settle = async function (main) {
  if (S.me.role !== 'owner') {
    main.innerHTML = '<div class="card pad">الشاشة دي للمالك بس</div>';
    return;
  }

  const months = (S.settings.months && S.settings.months.length) ? S.settings.months.slice().sort() : [monthKey()];
  const cur = (S.cache.settleMonth && months.includes(S.cache.settleMonth)) ? S.cache.settleMonth
    : (months.includes(monthKey()) ? monthKey() : months[months.length - 1]);
  S.cache.settleMonth = cur;

  main.innerHTML = `
    <div class="page-head" style="flex-wrap:wrap"><div class="grow" style="min-width:220px"><h1>تسوية المدرسين</h1>
      <p>تحصيل كل مدرس في الشهر، نسبته، المستحق، اللي اتصرف، والباقي</p></div>
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <select class="input" id="setMonth" style="width:auto">${months.map(m => `<option value="${m}" ${m === cur ? 'selected' : ''}>${monthLabel(m)}</option>`).join('')}</select>
        <button class="btn ghost sm" id="setPrint">طباعة الكشف</button>
      </div></div>
    <div id="setBody"><div class="empty">جارٍ التحميل…</div></div>
    <div class="card" style="margin-top:16px">
      <div class="card-head"><h2>المصروف في ${monthLabel(cur)}</h2><div class="grow"></div><span class="chip" id="payoutCount"></span></div>
      <div id="payoutList"><div class="empty">جارٍ التحميل…</div></div>
    </div>`;

  main.onchange = (e) => { if (e.target.id === 'setMonth') { S.cache.settleMonth = e.target.value; route(); } };
  main.onclick = (e) => {
    if (e.target.id === 'setPrint') return printSettlement();
    const payBtn = e.target.closest('[data-pay]');
    if (payBtn) return openPayout(payBtn.dataset.pay);
    const voidBtn = e.target.closest('[data-voidpay]');
    if (voidBtn) return openVoid(voidBtn.dataset.voidpay);
  };

  let data = null, payouts = [];
  try {
    data = await callRpc('teachers_settlement', { p_month: cur });
  } catch (err) {
    $('#setBody').innerHTML = `<div class="card pad"><div class="warn">${esc(err.message)}</div></div>`;
    return;
  }
  payouts = await q(sb.from('expenses').select('*').eq('teacher_month', cur).order('created_at', { ascending: false }));
  render();

  const byId = (id) => (data.teachers || []).find(t => t.id === id) || {};

  function render() {
    const list = data.teachers || [];
    const tot = data.totals || {};
    const cards = list.map(t => {
      const pctTxt = t.pct_set ? `${money2(t.pct)}%` : 'النسبة لسه متحددتش';
      const rem = t.remaining;
      const remChip = rem == null
        ? '<span class="chip warn">محتاج نسبة</span>'
        : rem > 0 ? `<span class="chip warn">باقي ${money(rem)} ج.م</span>`
        : `<span class="chip green">${rem < 0 ? 'زيادة ' + money(Math.abs(rem)) + ' ج.م' : 'خلص'}</span>`;
      const canPay = t.pct_set && rem != null && rem > 0;
      return `<div class="card pad">
        <div class="row" style="justify-content:space-between;align-items:flex-start;gap:10px">
          <div style="min-width:0">
            <b style="font-size:16px">${esc(t.name)}</b>
            <div class="small muted">${t.groups} مجموعة · نسبة ${esc(pctTxt)}${t.pct_own ? '' : (t.pct_set ? ' (افتراضية)' : '')}</div>
          </div>
          ${remChip}
        </div>
        <div class="row" style="gap:14px;margin-top:12px;flex-wrap:wrap">
          <div><div class="small muted">تحصيل الشهر</div><b class="mono">${money(t.collected)}</b></div>
          <div><div class="small muted">المستحق</div><b class="mono">${t.due == null ? '—' : money(t.due)}</b></div>
          <div><div class="small muted">اتصرف</div><b class="mono">${money(t.paid)}</b></div>
          <div class="spacer"></div>
          ${canPay ? `<button class="btn sm" data-pay="${t.id}">تسوية</button>` : ''}
        </div>
      </div>`;
    }).join('');

    $('#setBody').innerHTML = `
      <div class="grid stats" style="margin-bottom:16px">
        ${statCard('money', 'i-green', 'تحصيل المدرسين', money(tot.collected) + ' <span class="small muted">ج.م</span>', `${list.length} مدرس`)}
        ${statCard('report', 'i-blue', 'إجمالي المستحق', money(tot.due) + ' <span class="small muted">ج.م</span>', 'نسب المدرسين')}
        ${statCard('cash', 'i-red', 'اتصرف', money(tot.paid) + ' <span class="small muted">ج.م</span>', `${payouts.filter(p => !p.voided).length} تسوية`)}
        ${statCard('money', 'i-gold', 'الباقي', money(tot.remaining) + ' <span class="small muted">ج.م</span>', tot.remaining > 0 ? 'محتاج تسوية' : 'متسوي')}
      </div>
      <div class="grid" style="gap:12px">${cards || '<div class="card pad"><div class="empty">مفيش مدرسين لسه — ضيفهم من «الإعدادات ← المدرسين»</div></div>'}</div>
      <div class="small muted" style="margin-top:12px">المستحق = تحصيل دفعات الشهر الفعلية × نسبة المدرس. المصروف بيتسجل في يوم الصرف، والحركة بتظهر في السجل والتنبيهات.</div>`;

    const live = payouts.filter(p => !p.voided);
    $('#payoutCount').textContent = `${live.length} تسوية · ${money(live.reduce((a, p) => a + Number(p.amount || 0), 0))} ج.م`;
    $('#payoutList').innerHTML = payouts.length ? `<div class="list">${payouts.map(p => {
      const t = byId(p.teacher_id);
      return `<div class="li">
        <div style="flex:1;min-width:0">
          <div class="name">${esc(t.name || p.title)}${p.voided ? ' <span class="chip red">ملغي</span>' : ''}</div>
          <div class="meta">${money(p.amount)} ج.م · ${esc(dateLabel(p.spent_on))}${p.paid_by_name ? ' · ' + esc(p.paid_by_name) : ''}${p.note ? ' · ' + esc(p.note) : ''}${p.void_reason ? ' · سبب الإلغاء: ' + esc(p.void_reason) : ''}</div>
        </div>
        ${p.voided ? '' : `<button class="btn ghost sm" data-voidpay="${p.id}">إلغاء</button>`}
      </div>`;
    }).join('')}</div>` : '<div class="empty">مفيش مصروف مستحقات في الشهر ده</div>';
  }

  function openPayout(teacherId) {
    const t = byId(teacherId);
    if (!t.id) return;
    const rem = Number(t.remaining || 0);
    openModal('تسوية — ' + t.name, `
      <div class="small muted" style="margin-bottom:10px">${monthLabel(cur)} · تحصيل ${money(t.collected)} ج.م × ${money2(t.pct)}% = <b>${money(t.due)} ج.م</b>${Number(t.paid) ? ` · اتصرف ${money(t.paid)} ج.م` : ''}</div>
      <div class="field"><label>المبلغ اللي هيتصرف (ج.م)</label>
        <input class="input mono" id="pAmount" inputmode="decimal" value="${rem}"></div>
      <div class="field"><label>ملاحظة (اختياري)</label>
        <input class="input" id="pNote" placeholder="مثال: كاش / تحويل / باقي الشهر"></div>
      <div class="small muted">المبلغ بيتسجل مصروف في الخزنة بتاريخ النهاردة، وبيظهر في السجل والتنبيهات.</div>`,
      `<button class="btn" id="payGo">صرف وتسجيل</button><button class="btn ghost" data-act="close-modal">إلغاء</button>`);
    $('#payGo').onclick = async () => {
      const amount = Number($('#pAmount').value);
      if (!amount || amount <= 0) return toast('اكتب مبلغ صحيح', 'bad');
      const note = $('#pNote').value.trim();
      const btn = $('#payGo');
      btn.disabled = true; btn.textContent = 'جارٍ الصرف…';
      try {
        await callRpc('pay_teacher', { p_teacher: teacherId, p_month: cur, p_amount: amount, p_note: note || null });
        closeModal(); toast('اتسجل الصرف', 'ok'); route();
      } catch (err) {
        btn.disabled = false; btn.textContent = 'صرف وتسجيل';
        toast(err.message, 'bad');
      }
    };
  }

  function openVoid(expenseId) {
    const p = payouts.find(x => x.id === expenseId);
    if (!p) return;
    openModal('إلغاء صرف', `
      <p style="margin:0 0 10px">${esc(p.title)} — ${money(p.amount)} ج.م</p>
      <div class="field"><label>سبب الإلغاء</label><input class="input" id="voidReason" placeholder="مثال: المبلغ غلط / اتصرف مرتين"></div>
      <div class="small muted">الإلغاء مش بيمسح السجل — الحركة بتفضل ظاهرة للمالك.</div>`,
      `<button class="btn danger" id="voidGo">إلغاء الصرف</button><button class="btn ghost" data-act="close-modal">رجوع</button>`);
    $('#voidGo').onclick = async () => {
      const reason = $('#voidReason').value.trim();
      if (!reason) return toast('اكتب سبب الإلغاء', 'bad');
      try {
        await callRpc('void_teacher_payout', { p_expense: expenseId, p_reason: reason });
        closeModal(); toast('اتلغى الصرف', 'ok'); route();
      } catch (err) { toast(err.message, 'bad'); }
    };
  }

  function printSettlement() {
    const pc = (S.settings && S.settings.primary_color) || '#0B1B33';
    const list = data.teachers || [];
    const tot = data.totals || {};
    const rows = list.map(t => `<tr>
      <td>${esc(t.name)}</td>
      <td>${t.pct_set ? money2(t.pct) + '%' : '—'}</td>
      <td>${t.groups}</td>
      <td>${money(t.collected)}</td>
      <td>${t.due == null ? '—' : money(t.due)}</td>
      <td>${money(t.paid)}</td>
      <td>${t.remaining == null ? '—' : money(t.remaining)}</td></tr>`).join('');
    const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>تسوية المدرسين — ${esc(monthLabel(cur))}</title>
    <style>body{font-family:'Cairo',Arial,sans-serif;padding:26px;color:#0F1B2D}
    .brand{display:flex;justify-content:space-between;border-bottom:2px solid ${pc};padding-bottom:10px;margin-bottom:14px}
    .logo{font-weight:800;font-size:18px;color:${pc}} .muted{color:#6B7A90;font-size:12px}
    table{width:100%;border-collapse:collapse;margin-top:12px;font-size:13px}
    th,td{border:1px solid #E4EAF3;padding:8px;text-align:right} th{background:#F4F6FA}
    tfoot td{font-weight:800;background:#F9FAFC}</style></head><body>
    <div class="brand"><div style="display:flex;align-items:center;gap:10px"><img src="${esc(logoURL())}" style="height:40px"><div class="logo">${esc(S.center.name)}</div></div><div class="muted">تسوية المدرسين — ${esc(monthLabel(cur))}</div></div>
    <table><thead><tr><th>المدرس</th><th>النسبة</th><th>مجموعات</th><th>تحصيل الشهر</th><th>المستحق</th><th>اتصرف</th><th>الباقي</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="7">مفيش مدرسين</td></tr>'}</tbody>
    <tfoot><tr><td colspan="3">الإجمالي</td><td>${money(tot.collected)}</td><td>${money(tot.due)}</td><td>${money(tot.paid)}</td><td>${money(tot.remaining)}</td></tr></tfoot>
    </table>
    <div class="muted" style="margin-top:14px">طُبع في ${esc(dateLabel(todayISO()))}</div>
    </body></html>`;
    const w = window.open('', '_blank');
    if (!w) return toast('المتصفح منع نافذة الطباعة', 'bad');
    w.document.write(html); w.document.close();
    setTimeout(() => { try { w.focus(); w.print(); } catch (e) {} }, 400);
  }
};

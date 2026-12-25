/* Twinz Academy — المرحلة الثامنة: بوابة الطالب */

window.VIEWS.portal = async function (main) {
  const months = (S.settings.months && S.settings.months.length) ? S.settings.months.slice().sort() : [monthKey()];
  const cur = (S.cache.portalMonth && months.includes(S.cache.portalMonth)) ? S.cache.portalMonth
    : (months.includes(monthKey()) ? monthKey() : months[months.length - 1]);
  S.cache.portalMonth = cur;
  const tab = S.cache.portalTab || 'summary';

  main.innerHTML = `
    <div class="page-head" style="flex-wrap:wrap"><div class="grow" style="min-width:220px">
      <h1>بوابة الطالب</h1><p>مجموعتك، حضورك، مدفوعاتك، ودرجاتك</p></div>
      <select class="input" id="portalMonth" style="width:auto">${months.map(m => `<option value="${m}" ${m === cur ? 'selected' : ''}>${monthLabel(m)}</option>`).join('')}</select>
    </div>
    <div id="portalBody"><div class="empty">جارٍ التحميل…</div></div>`;

  main.onchange = (e) => { if (e.target.id === 'portalMonth') { S.cache.portalMonth = e.target.value; route(); } };
  main.onclick = (e) => {
    const t = e.target.closest('[data-ptab]');
    if (t) { S.cache.portalTab = t.dataset.ptab; route(); }
  };

  let d;
  try { d = await callRpc('student_portal', { p_month: cur }); }
  catch (err) {
    $('#portalBody').innerHTML = `<div class="card pad"><div class="warn">${esc(err.message)}</div>
      <div class="small muted" style="margin-top:8px">لو حسابك لسه مش مربوط بملف طالب، كلم إدارة السنتر.</div></div>`;
    return;
  }

  const st = d.student || {};
  const g = d.group || {};
  const att = d.attendance || {};
  const dues = d.dues || {};
  const lvl = d.level || {};
  const attTotal = Number(att.total || 0);
  const attPct = attTotal ? Math.round(((Number(att.present || 0) + Number(att.late || 0)) / attTotal) * 100) : 0;

  const tabBtn = (id, label, extra = '') =>
    `<button class="btn ghost sm ${tab === id ? 'on' : ''}" data-ptab="${id}">${label}${extra}</button>`;

  const tabs = `
    <div class="row" style="gap:8px;flex-wrap:wrap;margin:14px 0">
      ${tabBtn('summary', 'الملخص')}
      ${tabBtn('att', 'الحضور', attTotal ? ` (${attTotal})` : '')}
      ${tabBtn('pay', 'المدفوعات', (d.payments || []).length ? ` (${(d.payments || []).length})` : '')}
      ${tabBtn('scores', 'الدرجات', (d.scores || []).length ? ` (${(d.scores || []).length})` : '')}
    </div>`;

  const head = `
    <div class="card pad" style="margin-bottom:14px">
      <div class="row" style="justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap">
        <div><b style="font-size:18px">${esc(st.name || '')}</b>
          <div class="small muted">كود ${esc(st.code || '')}${st.grade ? ' · ' + esc(st.grade) : ''}</div></div>
        <span class="chip">${esc(g.name || 'من غير مجموعة')}</span>
      </div>
      ${g.name ? `<div class="small muted" style="margin-top:8px">${(g.days || []).map(x => esc(DAYS.find(dd => dd[0] === x) ? DAYS.find(dd => dd[0] === x)[1] : x)).join(' · ')}${g.time ? ' · ' + esc(g.time) : ''}${g.teacher ? ' · ' + esc(g.teacher) : ''}</div>` : ''}
    </div>`;

  const stats = `
    <div class="grid stats" style="margin-bottom:14px">
      ${statCard('attendance', attPct >= 75 ? 'i-green' : 'i-gold', 'حضور الشهر', attPct + '%', `${Number(att.present || 0)} حاضر · ${Number(att.absent || 0)} غايب`)}
      ${statCard('money', Number(dues.remaining || 0) > 0 ? 'i-red' : 'i-green', 'متبقي الشهر', money(dues.remaining) + ' <span class="small muted">ج.م</span>', `من ${money(dues.expected)} ج.م`)}
      ${statCard('report', 'i-blue', 'متوسط الدرجات', lvl.avg_pct == null ? '—' : lvl.avg_pct + '%', `${lvl.exams || 0} امتحان`)}
    </div>`;

  let body = '';
  if (tab === 'summary') {
    body = `<div class="card"><div class="card-head"><h2>آخر حركة</h2></div><div class="list">
      ${(att.recent || []).slice(0, 3).map(a => `<div class="li"><div style="flex:1"><div class="name">${esc(dateLabel(a.date))}</div>
        <div class="meta">${esc(STATUS[a.status] || a.status)}${a.note ? ' · ' + esc(a.note) : ''}</div></div></div>`).join('')}
      ${(d.payments || []).slice(0, 2).map(p => `<div class="li"><div style="flex:1"><div class="name">دفعة ${money(p.paid)} ج.م — ${esc(monthLabel(p.month))}</div>
        <div class="meta">إيصال ${esc(String(p.receipt_no))} · ${esc(dateLabel(p.paid_at))}${p.voided ? ' · ملغية' : ''}</div></div></div>`).join('')}
      ${(!(att.recent || []).length && !(d.payments || []).length) ? '<div class="empty">لسه مفيش حركة مسجلة</div>' : ''}
    </div></div>`;
  }

  if (tab === 'att') {
    body = `<div class="card"><div class="card-head"><h2>حضور ${esc(monthLabel(cur))}</h2><div class="grow"></div>
        <span class="chip ${attPct >= 75 ? 'green' : 'gold'}">${attPct}%</span></div>
      <div class="list">${(att.recent || []).map(a => {
        const map = { present: ['green', 'حاضر'], absent: ['red', 'غايب'], late: ['gold', 'متأخر'], excused: ['blue', 'بعذر'] };
        const m = map[a.status] || ['', a.status];
        return `<div class="li"><div style="flex:1"><div class="name">${esc(dateLabel(a.date))}</div>
          ${a.note ? `<div class="meta">${esc(a.note)}</div>` : ''}</div>
          <span class="chip ${m[0]}">${m[1]}</span></div>`;
      }).join('') || '<div class="empty">مفيش تسجيل حضور للشهر ده</div>'}</div>
      <div class="small muted" style="padding:10px 16px;border-top:1px solid var(--line)">حاضر ${Number(att.present || 0)} · متأخر ${Number(att.late || 0)} · غايب ${Number(att.absent || 0)} · بعذر ${Number(att.excused || 0)}</div>
    </div>`;
  }

  if (tab === 'pay') {
    body = `<div class="card"><div class="card-head"><h2>مدفوعاتك</h2><div class="grow"></div>
        <span class="chip">${money(dues.paid_total)} ج.م إجمالي</span></div>
      <div class="list">${(d.payments || []).map(p => `<div class="li">
        <div style="flex:1;min-width:0"><div class="name">${money(p.paid)} ج.م — ${esc(monthLabel(p.month))}${p.voided ? ' <span class="chip red">ملغية</span>' : ''}</div>
          <div class="meta">إيصال ${esc(String(p.receipt_no))} · ${esc(dateLabel(p.paid_at))} · ${esc(p.method || 'كاش')}${p.discount ? ' · خصم ' + money(p.discount) : ''}</div></div>
      </div>`).join('') || '<div class="empty">مفيش مدفوعات مسجلة</div>'}</div>
      <div class="small muted" style="padding:10px 16px;border-top:1px solid var(--line)">مستحق ${esc(monthLabel(cur))}: ${money(dues.expected)} ج.م · اتدفع ${money(dues.paid_this_month)} ج.م · الباقي ${money(dues.remaining)} ج.م</div>
    </div>`;
  }

  if (tab === 'scores') {
    body = `<div class="card"><div class="card-head"><h2>درجاتك</h2><div class="grow"></div>
        <span class="chip">${lvl.avg_pct == null ? '—' : lvl.avg_pct + '%'} متوسط</span></div>
      <div class="scroll-x"><table class="table"><thead><tr><th>الامتحان</th><th>التاريخ</th><th>الدرجة</th><th>النسبة</th></tr></thead>
        <tbody>${(d.scores || []).map(x => `<tr><td><b>${esc(x.exam)}</b></td><td class="small muted">${esc(x.date || '')}</td>
          <td class="mono">${money(x.score)} / ${money(x.max)}</td>
          <td>${x.pct == null ? '—' : `<span class="chip ${x.pct >= 75 ? 'green' : x.pct >= 50 ? 'gold' : 'red'}">${x.pct}%</span>`}</td></tr>`).join('') ||
          '<tr><td colspan="4" class="empty">مفيش درجات لسه</td></tr>'}</tbody></table></div>
    </div>`;
  }

  $('#portalBody').innerHTML = head + stats + tabs + body;
};

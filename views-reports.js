/* Twinz Academy — views: التقارير الشهرية + تصدير Excel */

window.VIEWS.reports = async function (main) {
  const months = (S.settings.months && S.settings.months.length) ? S.settings.months : [monthKey()];
  const cur = (S.cache.repMonth && months.includes(S.cache.repMonth)) ? S.cache.repMonth
    : (months.includes(monthKey()) ? monthKey() : months[months.length - 1]);
  S.cache.repMonth = cur;

  main.innerHTML = `
    <div class="page-head"><div class="grow"><h1>التقارير الشهرية</h1><p>دخل ومصروف وحضور كل مجموعة</p></div>
      ${(S.branches || []).length ? `<select class="input" id="repBranch" style="width:auto"><option value="">كل الفروع</option>
        ${S.branches.map(b => `<option value="${b.id}" ${(S.cache.repBranch || '') === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select>` : ''}
      <select class="input" id="repMonth" style="width:auto">${months.map(m => `<option value="${m}" ${m === cur ? 'selected' : ''}>${monthLabel(m)}</option>`).join('')}</select>
      <button class="btn sm" id="expExcel">تصدير Excel</button>
      <button class="btn ghost sm" id="fullBackup">نسخة كاملة من البيانات</button></div>
    <div id="repBody"><div class="empty">جارٍ التحميل…</div></div>`;

  main.onchange = (e) => {
    if (e.target.id === 'repMonth') { S.cache.repMonth = e.target.value; route(); }
    if (e.target.id === 'repBranch') { S.cache.repBranch = e.target.value; route(); }
  };
  main.onclick = async (e) => {
    if (e.target.id === 'expExcel') exportMonthlyExcel(cur);
    if (e.target.id === 'fullBackup') fullDataExport();
    const wb = e.target.closest('[data-waabs]');
    if (wb) {
      const a = (abs.students || []).find(x => x.student_id === wb.dataset.waabs);
      if (!a) return;
      const txt = `غياب — ${(S.center && S.center.name) || ''}\nالطالب: ${a.student_name} (كود ${a.code})\nغاب ${a.absences} مرة في ${monthLabel(cur)}\nالتواريخ: ${(a.dates || []).join(' · ')}\nلو فيه عذر كلمنا.`;
      const link = waLink(a.parent_phone, txt);
      if (!link) return toast('مفيش رقم لولي الأمر', 'bad');
      window.open(link, '_blank');
    }
  };

  const branch = (S.branches || []).length ? (S.cache.repBranch || null) : null;
  const r = await callRpc('monthly_report', { p_month: cur, p_branch: branch });
  let series = [];
  try { series = await callRpc('month_series', { p_months: 6 }); } catch (e) { series = []; }
  let abs = { students: [] };
  try { abs = await callRpc('month_absences', { p_month: cur }); } catch (e) { abs = { students: [] }; }
  const net = Number(r.income || 0) - Number(r.expenses || 0);
  const groups = r.groups || [];

  $('#repBody').innerHTML = `
    <div class="grid stats" style="margin-bottom:16px">
      ${statCard('money', 'i-green', 'الدخل', money(r.income) + ' <span class="small muted">ج.م</span>', `${r.receipts || 0} إيصال`)}
      ${statCard('cash', 'i-red', 'المصروف', money(r.expenses) + ' <span class="small muted">ج.م</span>', '')}
      ${statCard('report', net >= 0 ? 'i-blue' : 'i-gold', 'الصافي', money(net) + ' <span class="small muted">ج.م</span>', net >= 0 ? 'ربح' : 'خسارة')}
      ${statCard('money', 'i-gold', 'خصومات', money(r.discounts) + ' <span class="small muted">ج.م</span>', `${r.voids || 0} إيصال ملغي`)}
      ${statCard('attendance', 'i-navy', 'حضور الشهر', money(r.attendance), 'كل التسجيلات')}
      ${statCard('students', 'i-navy', 'مجموعات', String(groups.length), '')}
    </div>

    <div class="card">
      <div class="card-head"><h2>حضور وتحصيل المجموعات — ${monthLabel(cur)}</h2></div>
      <div class="scroll-x"><table class="table">
        <thead><tr><th>المجموعة</th><th>طلاب</th><th>حضور</th><th>غياب</th><th>نسبة الحضور</th><th>محصّل</th></tr></thead>
        <tbody>${groups.map(g => {
          const rate = g.marked ? Math.round((g.present / g.marked) * 100) : 0;
          return `<tr>
            <td><b>${esc(g.name)}</b></td>
            <td>${g.students}</td>
            <td>${g.present}</td>
            <td>${g.absent}</td>
            <td>${g.marked ? `<span class="chip ${rate >= 75 ? 'green' : rate >= 50 ? 'gold' : 'red'}">${rate}%</span>` : '<span class="muted">—</span>'}</td>
            <td class="mono">${money(g.collected)}</td></tr>`;
        }).join('') || '<tr><td colspan="6" class="empty">مفيش مجموعات</td></tr>'}</tbody>
      </table></div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="card-head"><h2>غياب ${monthLabel(cur)} — رسالة لولي الأمر</h2><div class="grow"></div>
        <span class="chip ${abs.students.length ? 'red' : 'green'}">${abs.students.length} طالب</span></div>
      <div class="scroll-x"><table class="table">
        <thead><tr><th>الطالب</th><th>المجموعة</th><th>مرات الغياب</th><th>التواريخ</th><th>ولي الأمر</th><th></th></tr></thead>
        <tbody>${(abs.students || []).map(a => `<tr>
          <td><b>${esc(a.student_name)}</b> <span class="small muted">${esc(a.code)}</span></td>
          <td class="small">${esc(a.group_name || '—')}</td>
          <td><span class="chip red">${a.absences}</span></td>
          <td class="small muted">${esc((a.dates || []).join(' · '))}</td>
          <td class="mono small">${esc(a.parent_phone || '—')}</td>
          <td class="right"><button class="btn gold sm" data-waabs="${esc(a.student_id)}">واتساب</button></td></tr>`).join('')
          || '<tr><td colspan="6" class="empty">مفيش غياب الشهر ده 👌</td></tr>'}</tbody>
      </table></div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="card-head"><h2>ملخص سريع</h2></div>
      <div class="list">
        <div class="li"><div class="name">صافي الشهر</div><div class="spacer"></div><b class="mono">${money(net)} ج.م</b></div>
        <div class="li"><div class="name">متوسط الإيصال</div><div class="spacer"></div><b class="mono">${r.receipts ? money(Math.round(Number(r.income) / r.receipts)) : 0} ج.م</b></div>
        <div class="li"><div class="name">نسبة التحصيل من الإجمالي</div><div class="spacer"></div><b class="mono">${(() => {
          const total = groups.reduce((a, g) => a + Number(g.collected || 0), 0);
          return total ? Math.round((Number(r.income) / total) * 100) + '%' : '—';
        })()}</b></div>
      </div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="card-head"><h2>مقارنة آخر ٦ شهور</h2></div>
      <div class="scroll-x"><table class="table">
        <thead><tr><th>الشهر</th><th>الدخل</th><th>المصروف</th><th>الصافي</th><th>إيصالات</th><th>حضور</th><th>غياب</th></tr></thead>
        <tbody>${(series || []).map(x => {
          const net = Number(x.income) - Number(x.expenses);
          return `<tr>
            <td><b>${monthLabel(x.month)}</b></td>
            <td class="mono">${money(x.income)}</td>
            <td class="mono">${money(x.expenses)}</td>
            <td class="mono" style="color:${net >= 0 ? 'var(--green)' : 'var(--red)'}"><b>${money(net)}</b></td>
            <td>${x.receipts}</td>
            <td>${x.attendance}</td>
            <td>${x.absent}</td></tr>`;
        }).join('') || '<tr><td colspan="7" class="empty">مفيش بيانات</td></tr>'}</tbody>
      </table></div>
      <div id="seriesChart" style="padding:14px 16px"></div>
    </div>`;
  drawSeriesChart(series || []);
};

/* رسم بسيط بالـ SVG لمقارنة الشهور */
function drawSeriesChart(series) {
  const box = document.getElementById('seriesChart');
  if (!box || !series.length) return;
  const W = 640, H = 180, pad = 28;
  const max = Math.max(1, ...series.map(s => Math.max(Number(s.income), Number(s.expenses))));
  const bw = (W - pad * 2) / series.length;
  const bars = series.map((s, i) => {
    const x = pad + i * bw + bw * 0.15;
    const hi = Math.round((Number(s.income) / max) * (H - pad * 2));
    const he = Math.round((Number(s.expenses) / max) * (H - pad * 2));
    return `<rect x="${x}" y="${H - pad - hi}" width="${bw * 0.32}" height="${hi}" fill="#2E7D5B" rx="3"></rect>
      <rect x="${x + bw * 0.36}" y="${H - pad - he}" width="${bw * 0.32}" height="${he}" fill="#C0503A" rx="3"></rect>
      <text x="${x + bw * 0.34}" y="${H - 8}" font-size="10" fill="#6B7A90" text-anchor="middle">${monthLabel(s.month).split(' ')[0]}</text>`;
  }).join('');
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;max-width:680px;display:block;margin:auto">
    ${bars}
    <text x="${pad}" y="14" font-size="11" fill="#2E7D5B">■ دخل</text>
    <text x="${pad + 60}" y="14" font-size="11" fill="#C0503A">■ مصروف</text>
  </svg>`;
}

async function exportMonthlyExcel(month) {
  try {
    const [y, m] = month.split('-').map(Number);
    const start = new Date(y, m - 1, 1);
    const end = new Date(y, m, 1);
    const r = await callRpc('monthly_report', { p_month: month });
    const pays = await q(sb.from('payments').select('*, students(name,code)')
      .gte('paid_at', start.toISOString()).lt('paid_at', end.toISOString()).order('receipt_no'));
    const exps = await q(sb.from('expenses').select('*')
      .gte('spent_on', start.toISOString().slice(0, 10)).lt('spent_on', end.toISOString().slice(0, 10)).order('spent_on'));

    const wb = XLSX.utils.book_new();
    const net = Number(r.income || 0) - Number(r.expenses || 0);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([
      { 'البند': 'الشهر', 'القيمة': monthLabel(month) },
      { 'البند': 'الدخل', 'القيمة': Number(r.income || 0) },
      { 'البند': 'المصروف', 'القيمة': Number(r.expenses || 0) },
      { 'البند': 'الصافي', 'القيمة': net },
      { 'البند': 'عدد الإيصالات', 'القيمة': Number(r.receipts || 0) },
      { 'البند': 'خصومات', 'القيمة': Number(r.discounts || 0) },
      { 'البند': 'إيصالات ملغية', 'القيمة': Number(r.voids || 0) }
    ]), 'الملخص');

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet((r.groups || []).map(g => ({
      'المجموعة': g.name, 'طلاب': g.students, 'حضور': g.present, 'غياب': g.absent,
      'نسبة الحضور %': g.marked ? Math.round((g.present / g.marked) * 100) : 0, 'محصّل': Number(g.collected || 0)
    }))), 'المجموعات');

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(pays.map(p => ({
      'الإيصال': p.receipt_no, 'الطالب': (p.students && p.students.name) || '', 'الكود': (p.students && p.students.code) || '',
      'الشهر': p.month, 'عدد الشهور': p.months_count, 'حتى': p.covers_until || '',
      'المبلغ': Number(p.gross || 0), 'خصم': Number(p.discount || 0), 'المدفوع': Number(p.paid || 0),
      'استلمها': p.received_by_name || '', 'التاريخ': String(p.paid_at).slice(0, 10), 'ملغي': p.voided ? 'نعم' : 'لا'
    }))), 'الدفعات');

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(exps.map(x => ({
      'البيان': x.title, 'المبلغ': Number(x.amount || 0), 'التصنيف': x.category, 'التاريخ': x.spent_on, 'دفعها': x.paid_by_name || ''
    }))), 'المصروفات');

    XLSX.writeFile(wb, `twinz-report-${month}.xlsx`);
    toast('تم تصدير التقرير', 'ok');
  } catch (e) { toast('تعذر التصدير: ' + e.message, 'bad'); }
}


/* ---------- نسخة كاملة من البيانات (كل الجداول في ملف Excel) ---------- */
async function fullDataExport() {
  if (typeof XLSX === 'undefined') return toast('مكتبة Excel لسه بتحمّل — حاول تاني', 'bad');
  toast('جارٍ تجهيز الملف…', '');
  const tables = [
    ['students', sb.from('students').select('*').order('created_at')],
    ['groups', sb.from('groups').select('*')],
    ['teachers', sb.from('teachers').select('*')],
    ['subjects', sb.from('subjects').select('*')],
    ['payments', sb.from('payments').select('*').order('paid_at')],
    ['expenses', sb.from('expenses').select('*').order('spent_on')],
    ['attendance', sb.from('attendance').select('*').order('session_date')],
    ['scan_log', sb.from('scan_log').select('*').order('created_at')],
    ['cash_sessions', sb.from('cash_sessions').select('*').order('session_date')],
    ['branches', sb.from('branches').select('*')],
    ['alerts', sb.from('alerts').select('*').order('created_at')],
    ['audit_log', sb.from('audit_log').select('*').order('created_at')]
  ];
  const wb = XLSX.utils.book_new();
  for (const [name, pr] of tables) {
    try {
      const { data } = await pr;
      const rows = (data && data.length) ? data : [{ '—': 'لا توجد بيانات' }];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), name.slice(0, 31));
    } catch (e) { /* تجاهل الجدول لو مش متاح */ }
  }
  XLSX.writeFile(wb, `twinz-data-${new Date().toISOString().slice(0, 10)}.xlsx`);
  toast('تم تحميل نسخة البيانات', 'ok');
}

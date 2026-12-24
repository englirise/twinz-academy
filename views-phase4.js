/* Twinz Academy — المرحلة الرابعة: كروت المجموعات (A4/PDF) + بوابة المدرس */

/* ============================================================
   1) كروت المجموعة — فلتر + بحث + طباعة A4 + تحميل PDF
   ============================================================ */
window.VIEWS.cards = async function (main) {
  const isAdmin = S.me.role === 'owner' || S.me.role === 'secretary';
  if (!isAdmin) { main.innerHTML = '<div class="card pad">الشاشة دي للإدارة بس</div>'; return; }

  const branchFilter = S.cache.cardBranch || '';
  const groupFilter = S.cache.cardGroup || '';
  const search = S.cache.cardSearch || '';

  main.innerHTML = `
    <div class="page-head"><div class="grow"><h1>كروت الطلاب</h1><p>اختار المجموعة واطبع كروت كل الطلاب — A4 فيها ٨ كروت أو PDF</p></div>
      <button class="btn ghost sm" id="cardRefresh">تحديث</button></div>
    <div class="card pad" style="margin-bottom:14px">
      <div class="row" style="gap:10px;flex-wrap:wrap">
        <div class="field" style="flex:1;min-width:180px;margin:0"><label>المجموعة</label>
          <select class="input" id="cardGroup"><option value="">كل المجموعات</option>
            ${S.groups.map(g => `<option value="${g.id}" ${groupFilter === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></div>
        ${(S.branches || []).length ? `<div class="field" style="flex:1;min-width:150px;margin:0"><label>الفرع</label>
          <select class="input" id="cardBranch"><option value="">كل الفروع</option>
            ${S.branches.map(b => `<option value="${b.id}" ${branchFilter === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></div>` : ''}
        <div class="field" style="flex:1;min-width:180px;margin:0"><label>بحث</label>
          <input class="input" id="cardSearch" value="${esc(search)}" placeholder="اسم الطالب أو الكود"></div>
      </div>
      <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap">
        <button class="btn" id="cardPrintA4">طباعة A4 (٨ كروت/صفحة)</button>
        <button class="btn gold" id="cardPdf">تحميل PDF</button>
        <button class="btn ghost" id="cardPrintCr80">طباعة كارت واحد/صفحة</button>
        <div class="spacer"></div>
        <span class="chip" id="cardCount">…</span>
      </div>
    </div>
    <div class="card"><div id="cardList"><div class="empty">جارٍ التحميل…</div></div></div>`;

  let rows = [];

  async function load() {
    const q1 = sb.from('students').select('*, groups(name, branch_id)').eq('active', true).order('name');
    if (groupFilter) q1.eq('group_id', groupFilter);
    const { data, error } = await q1;
    if (error) { $('#cardList').innerHTML = `<div class="empty">${esc(error.message)}</div>`; return; }
    rows = (data || []).filter(s => {
      if (branchFilter && (!s.groups || s.groups.branch_id !== branchFilter)) return false;
      if (search) {
        const t = (s.name + ' ' + s.code).toLowerCase();
        if (!t.includes(search.toLowerCase())) return false;
      }
      return true;
    });
    render();
  }

  function render() {
    $('#cardCount').textContent = rows.length + ' طالب';
    $('#cardList').innerHTML = rows.length ? `<div class="scroll-x"><table class="table">
      <thead><tr><th style="width:40px"><input type="checkbox" id="cardAll" checked></th><th>الطالب</th><th>الكود</th><th>المجموعة</th><th></th></tr></thead>
      <tbody>${rows.map((s, i) => `<tr>
        <td><input type="checkbox" class="cardChk" data-i="${i}" checked></td>
        <td><b>${esc(s.name)}</b></td>
        <td><span class="code">${esc(s.code)}</span></td>
        <td class="small muted">${esc((s.groups && s.groups.name) || '—')}</td>
        <td class="right"><button class="btn ghost sm" data-onecard="${s.id}">كارت</button></td></tr>`).join('')}</tbody>
    </table></div>` : '<div class="empty">مفيش طلاب مطابقين للفلتر</div>';
  }

  function picked() {
    const ids = $$('.cardChk').filter(c => c.checked).map(c => Number(c.dataset.i));
    return ids.map(i => rows[i]);
  }

  main.onchange = (e) => {
    if (e.target.id === 'cardGroup') { S.cache.cardGroup = e.target.value; route(); }
    if (e.target.id === 'cardBranch') { S.cache.cardBranch = e.target.value; route(); }
    if (e.target.id === 'cardAll') { $$('.cardChk').forEach(c => c.checked = e.target.checked); }
  };
  main.oninput = (e) => {
    if (e.target.id === 'cardSearch') {
      S.cache.cardSearch = e.target.value;
      clearTimeout(window.__cT);
      window.__cT = setTimeout(load, 350);
    }
  };
  main.onclick = async (e) => {
    if (e.target.id === 'cardRefresh') { load(); return; }
    if (e.target.id === 'cardPrintA4') { const p = picked(); if (!p.length) return toast('اختار طلاب الأول', 'bad'); printCards(p, { mode: 'a4' }); return; }
    if (e.target.id === 'cardPrintCr80') { const p = picked(); if (!p.length) return toast('اختار طلاب الأول', 'bad'); printCards(p, { mode: 'cr80' }); return; }
    if (e.target.id === 'cardPdf') { const p = picked(); if (!p.length) return toast('اختار طلاب الأول', 'bad'); await downloadCardsPdf(p); return; }
    const one = e.target.closest('[data-onecard]');
    if (one) openStudentCard(one.dataset.onecard);
  };

  load();
};

/* ---------- تحميل PDF بكروت الطلاب (٨ كروت في صفحة A4) ---------- */
async function downloadCardsPdf(students) {
  const jsPDFCtor = window.jspdf && window.jspdf.jsPDF;
  if (!jsPDFCtor) return toast('مكتبة PDF لسه بتحمّل — حاول تاني', 'bad');
  toast('جارٍ تجهيز PDF…', '');
  const t = cardTheme();
  const pdf = new jsPDFCtor({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const CW = 85.6, CH = 54;
  const gapX = 8, gapY = 6;
  const left = (210 - (CW * 2 + gapX)) / 2;
  const top = (297 - (CH * 4 + gapY * 3)) / 2;

  let slot = 0;
  for (const s of students) {
    const img = await cardPngDataUrl(s, t);
    const col = slot % 2, row = Math.floor((slot % 8) / 2);
    if (slot > 0 && slot % 8 === 0) pdf.addPage();
    const x = left + col * (CW + gapX);
    const y = top + row * (CH + gapY);
    pdf.addImage(img, 'PNG', x, y, CW, CH);
    slot++;
  }
  pdf.save(`cards-${new Date().toISOString().slice(0, 10)}.pdf`);
  toast('تم تحميل PDF (' + students.length + ' كارت)', 'ok');
}

/* ============================================================
   2) بوابة المدرس — مجموعاته + حضور طلابه + مستحقاته
   ============================================================ */
window.VIEWS.mywork = async function (main) {
  const month = S.cache.myMonth || monthKey();
  S.cache.myMonth = month;
  const months = (S.settings.months && S.settings.months.length) ? S.settings.months.slice().reverse() : [monthKey()];

  main.innerHTML = `
    <div class="page-head"><div class="grow"><h1>شغلي</h1><p>مجموعاتك، حضور طلابك، ومستحقاتك</p></div>
      <select class="input" id="myMonth" style="width:auto">${months.map(m => `<option value="${m}" ${m === month ? 'selected' : ''}>${monthLabel(m)}</option>`).join('')}</select>
    </div>
    <div id="myBody"><div class="empty">جارٍ التحميل…</div></div>`;

  main.onchange = (e) => { if (e.target.id === 'myMonth') { S.cache.myMonth = e.target.value; route(); } };

  let dues = null;
  try { dues = await callRpc('teacher_dues', { p_month: month }); } catch (e) { dues = null; }

  const groups = S.groups.filter(g => g.teacher_id && S.me.teacher_id && g.teacher_id === S.me.teacher_id);
  const gids = groups.map(g => g.id);
  let studs = [];
  if (gids.length) {
    const r = await q(sb.from('students').select('id,name,code,group_id').in('group_id', gids).eq('active', true));
    studs = r || [];
  }
  const today = todayISO();
  let att = [];
  if (studs.length) {
    const r = await q(sb.from('attendance').select('student_id,status').eq('session_date', today).in('student_id', studs.map(s => s.id)));
    att = r || [];
  }
  const attMap = {};
  att.forEach(a => { attMap[a.student_id] = a.status; });
  const presentToday = att.filter(a => a.status === 'present' || a.status === 'late').length;
  const absentToday = att.filter(a => a.status === 'absent').length;

  const duesBox = dues && dues.pct_set
    ? `<div class="card pad"><div class="small muted">مستحقاتك في ${monthLabel(month)} (نسبة ${dues.pct}%)</div>
        <div style="font-size:26px;font-weight:800" class="mono">${money(dues.due)} <span class="small muted">ج.م</span></div>
        <div class="small muted">من إجمالي تحصيل ${money(dues.collected)} ج.م</div></div>`
    : `<div class="card pad"><div class="small muted">مستحقاتك في ${monthLabel(month)}</div>
        <div style="font-size:20px;font-weight:800">غير محدد</div>
        <div class="small muted">النسبة لسه متحددتش من الإدارة${dues && Number(dues.collected) ? ' — تحصيل مجموعاتك ' + money(dues.collected) + ' ج.م' : ''}</div></div>`;

  $('#myBody').innerHTML = `
    <div class="grid stats" style="margin-bottom:16px">
      <div class="card pad"><div class="small muted">مجموعاتك</div><b style="font-size:22px">${groups.length}</b></div>
      <div class="card pad"><div class="small muted">طلابك</div><b style="font-size:22px">${studs.length}</b></div>
      <div class="card pad"><div class="small muted">حضروا النهاردة</div><b style="font-size:22px;color:var(--green)">${presentToday}</b></div>
      <div class="card pad"><div class="small muted">غابوا النهاردة</div><b style="font-size:22px;color:var(--red)">${absentToday}</b></div>
    </div>
    ${duesBox}
    <div class="card" style="margin-top:16px">
      <div class="card-head"><h2>مجموعاتك</h2><div class="grow"></div><button class="btn ghost sm" id="goAtt">تسجيل الحضور</button></div>
      <div class="list">${groups.map(g => {
        const gs = studs.filter(s => s.group_id === g.id);
        const p = gs.filter(s => attMap[s.id] === 'present' || attMap[s.id] === 'late').length;
        const a = gs.filter(s => attMap[s.id] === 'absent').length;
        const collected = dues && (dues.groups || []).find(x => x.id === g.id);
        return `<div class="li">
          <div style="flex:1;min-width:0"><div class="name">${esc(g.name)}</div>
            <div class="meta">${gs.length} طالب · النهاردة: ${p} حاضر / ${a} غايب${collected ? ' · تحصيل الشهر ' + money(collected.collected) + ' ج.م' : ''}</div></div>
          <button class="btn ghost sm" data-gatt="${g.id}">الحضور</button></div>`;
      }).join('') || '<div class="empty">مفيش مجموعات مربوطة بيك — كلم الإدارة</div>'}</div>
    </div>
    <div class="card" style="margin-top:16px">
      <div class="card-head"><h2>طلابك النهاردة</h2></div>
      <div class="scroll-x"><table class="table">
        <thead><tr><th>الطالب</th><th>الكود</th><th>المجموعة</th><th>حالة النهاردة</th></tr></thead>
        <tbody>${studs.map(s => {
          const st = attMap[s.id];
          const map = { present: ['green', 'حاضر'], absent: ['red', 'غايب'], late: ['gold', 'متأخر'], excused: ['blue', 'بعذر'] };
          const m = map[st] || ['', 'لسه'];
          return `<tr><td><b>${esc(s.name)}</b></td><td><span class="code">${esc(s.code)}</span></td>
            <td class="small muted">${esc((groups.find(g => g.id === s.group_id) || {}).name || '—')}</td>
            <td><span class="chip ${m[0]}">${m[1]}</span></td></tr>`;
        }).join('') || '<tr><td colspan="4" class="empty">مفيش طلاب</td></tr>'}</tbody></table></div>
    </div>`;

  $('#goAtt').onclick = () => go('attendance');
  $$('[data-gatt]').forEach(b => b.onclick = () => { S.cache.attGroup = b.dataset.gatt; go('attendance'); });
};

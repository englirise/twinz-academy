/* Twinz Academy — المرحلة الخامسة: الامتحانات والدرجات + تقرير المستوى + مسودة بوابة ولي الأمر */

/* ============================================================
   1) شاشة الامتحانات
   ============================================================ */
window.VIEWS.exams = async function (main) {
  const isAdmin = S.me.role === 'owner' || S.me.role === 'secretary';
  const isTeacher = S.me.role === 'teacher';
  const gFilter = S.cache.exGroup || '';

  main.innerHTML = `
    <div class="page-head"><div class="grow"><h1>الامتحانات والدرجات</h1><p>امتحان لكل مجموعة — الدرجة من كام، ودرجات الطلاب، وكشف لكل طالب</p></div>
      <button class="btn sm" id="addExam">+ امتحان</button></div>
    <div class="card pad" style="margin-bottom:14px">
      <div class="row" style="gap:10px;flex-wrap:wrap;align-items:flex-end">
        <div class="field" style="flex:1;min-width:200px;margin:0"><label>المجموعة</label>
          <select class="input" id="exGroup"><option value="">كل المجموعات</option>
            ${S.groups.map(g => `<option value="${g.id}" ${gFilter === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></div>
      </div>
    </div>
    <div id="examList"><div class="empty">جارٍ التحميل…</div></div>`;

  main.onchange = (e) => { if (e.target.id === 'exGroup') { S.cache.exGroup = e.target.value; route(); } };
  main.onclick = async (e) => {
    if (e.target.id === 'addExam') { examForm(); return; }
    const g = e.target.closest('[data-grades]');
    if (g) { openGradeEntry(g.dataset.grades); return; }
    const d = e.target.closest('[data-delexam]');
    if (d) {
      confirmDlg('حذف امتحان', 'هيتحذف الامتحان وكل درجاته. متأكد؟', 'حذف', async () => {
        const r = await sb.from('exams').delete().eq('id', d.dataset.delexam);
        if (r.error) return toast(r.error.message, 'bad');
        toast('اتحذف', 'ok'); route();
      }, true);
    }
  };

  let q1 = sb.from('exams').select('*, groups(name), exam_scores(count)').order('exam_date', { ascending: false }).limit(100);
  if (gFilter) q1 = q1.eq('group_id', gFilter);
  const { data, error } = await q1;
  if (error) { $('#examList').innerHTML = `<div class="card pad"><div class="warn">${esc(error.message)}</div></div>`; return; }

  $('#examList').innerHTML = (data && data.length) ? `<div class="card"><div class="scroll-x"><table class="table">
    <thead><tr><th>الامتحان</th><th>المجموعة</th><th>التاريخ</th><th>من كام</th><th>الدرجات</th><th></th></tr></thead>
    <tbody>${data.map(x => `<tr>
      <td><b>${esc(x.name)}</b></td>
      <td class="small muted">${esc((x.groups && x.groups.name) || '—')}</td>
      <td class="small">${esc(x.exam_date)}</td>
      <td class="mono">${money(x.max_score)}</td>
      <td>${x.exam_scores && x.exam_scores[0] ? x.exam_scores[0].count : 0}</td>
      <td class="right nowrap">
        <button class="btn ghost sm" data-grades="${x.id}">تسجيل الدرجات</button>
        ${S.me.role === 'owner' ? `<button class="btn danger sm" data-delexam="${x.id}">حذف</button>` : ''}
      </td></tr>`).join('')}</tbody></table></div></div>`
    : `<div class="card pad empty">مفيش امتحانات لسه — اضغط «+ امتحان»</div>`;

  function examForm() {
    if (!S.groups.length) return toast('ضيف مجموعة الأول', 'bad');
    openModal('امتحان جديد', `
      <div class="field"><label>اسم الامتحان *</label><input class="input" id="e_name" placeholder="مثال: امتحان الشهر الأول"></div>
      <div class="field"><label>المجموعة *</label><select class="input" id="e_group">
        ${S.groups.map(g => `<option value="${g.id}" ${gFilter === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></div>
      <div class="row" style="gap:12px">
        <div class="field" style="flex:1"><label>التاريخ</label><input type="date" class="input" id="e_date" value="${todayISO()}"></div>
        <div class="field" style="flex:1"><label>الدرجة من كام *</label><input class="input mono" id="e_max" inputmode="numeric" value="100"></div>
      </div>
      <div class="field"><label>ملاحظة (اختياري)</label><input class="input" id="e_note"></div>
    `, `<button class="btn" id="saveExam">حفظ</button><button class="btn ghost" data-act="close-modal">إلغاء</button>`);
    $('#saveExam').onclick = async () => {
      const payload = {
        center_id: S.me.center_id, name: $('#e_name').value.trim(), group_id: $('#e_group').value,
        exam_date: $('#e_date').value || todayISO(), max_score: Number($('#e_max').value || 100),
        note: $('#e_note').value.trim() || null,
        created_by: S.me.id, created_by_name: S.me.full_name
      };
      if (!payload.name) return toast('اكتب اسم الامتحان', 'bad');
      if (!(payload.max_score > 0)) return toast('الدرجة من كام لازم تكون أكبر من صفر', 'bad');
      const r = await sb.from('exams').insert(payload).select();
      if (r.error) return toast(r.error.message, 'bad');
      closeModal(); toast('اتضاف الامتحان', 'ok'); route();
    };
  }
};

/* ---------- تسجيل درجات امتحان ---------- */
async function openGradeEntry(examId) {
  const ex = (await q(sb.from('exams').select('*, groups(name)').eq('id', examId).limit(1)))[0];
  if (!ex) return toast('الامتحان غير موجود', 'bad');
  const studs = await q(sb.from('students').select('id,name,code').eq('group_id', ex.group_id).eq('active', true).order('name'));
  const scores = await q(sb.from('exam_scores').select('*').eq('exam_id', examId));
  const map = {};
  scores.forEach(s => { map[s.student_id] = s; });

  openModal(`درجات — ${ex.name}`, `
    <div class="small muted" style="margin-bottom:10px">${esc((ex.groups && ex.groups.name) || '')} · ${esc(ex.exam_date)} · الدرجة من ${money(ex.max_score)}</div>
    <div class="scroll-x"><table class="table">
      <thead><tr><th>الطالب</th><th>الكود</th><th>الدرجة</th><th>ملاحظة</th></tr></thead>
      <tbody>${studs.map(s => `<tr>
        <td><b>${esc(s.name)}</b></td>
        <td><span class="code">${esc(s.code)}</span></td>
        <td style="width:110px"><input class="input mono" data-score="${s.id}" inputmode="decimal" value="${map[s.id] && map[s.id].score != null ? map[s.id].score : ''}" placeholder="—"></td>
        <td><input class="input" data-note="${s.id}" value="${esc(map[s.id] && map[s.id].note ? map[s.id].note : '')}" placeholder=""></td>
      </tr>`).join('') || '<tr><td colspan="4" class="empty">مفيش طلاب في المجموعة</td></tr>'}</tbody>
    </table></div>
    <div class="small muted" style="margin-top:8px">سيب الدرجة فاضية لو الطالب غايب أو لسه متصححش.</div>
  `, `<button class="btn" id="saveScores">حفظ الدرجات</button>
      <button class="btn ghost" id="sheetPdf">كشف درجات المجموعة</button>
      <button class="btn ghost" data-act="close-modal">إغلاق</button>`, { wide: true });

  $('#saveScores').onclick = async () => {
    const rows = [];
    $$('[data-score]').forEach(inp => {
      const sid = inp.dataset.score;
      const raw = inp.value.trim();
      const note = ($(`[data-note="${sid}"]`) || {}).value || null;
      if (raw === '') return;
      const val = Number(raw);
      if (isNaN(val) || val < 0 || val > Number(ex.max_score)) { rows.push({ bad: true, sid }); return; }
      rows.push({ sid, score: val, note });
    });
    if (rows.some(r => r.bad)) return toast('فيه درجة أكبر من الدرجة الكلية أو مش رقم', 'bad');
    const payload = rows.map(r => ({
      center_id: S.me.center_id, exam_id: examId, student_id: r.sid, score: r.score, note: r.note,
      recorded_by: S.me.id, recorded_by_name: S.me.full_name, updated_at: new Date().toISOString()
    }));
    if (!payload.length) return toast('مفيش درجات تتسجل', 'bad');
    const up = await sb.from('exam_scores').upsert(payload, { onConflict: 'exam_id,student_id' });
    if (up.error) return toast(up.error.message, 'bad');
    closeModal(); toast('الدرجات اتحفظت (' + payload.length + ')', 'ok'); route();
  };
  $('#sheetPdf').onclick = () => printGroupGrades(ex, studs, map);
}

/* ---------- كشف درجات المجموعة (طباعة) ---------- */
function printGroupGrades(ex, studs, map) {
  const pc = (S.settings && S.settings.primary_color) || '#0B1B33';
  const rows = studs.map(s => {
    const sc = map[s.id];
    const pct = sc && sc.score != null ? Math.round((sc.score / ex.max_score) * 100) : null;
    return `<tr><td>${esc(s.name)}</td><td>${esc(s.code)}</td>
      <td>${sc && sc.score != null ? money(sc.score) : '—'}</td>
      <td>${pct == null ? '—' : pct + '%'}</td></tr>`;
  }).join('');
  const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>درجات ${esc(ex.name)}</title>
  <style>body{font-family:'Cairo',Arial,sans-serif;padding:26px;color:#0F1B2D}
  .brand{display:flex;justify-content:space-between;border-bottom:2px solid ${pc};padding-bottom:10px;margin-bottom:14px}
  .logo{font-weight:800;font-size:18px;color:${pc}} .muted{color:#6B7A90;font-size:12px}
  table{width:100%;border-collapse:collapse;margin-top:12px;font-size:13px}
  th,td{border:1px solid #E4EAF3;padding:8px;text-align:right} th{background:#F4F6FA}</style></head><body>
  <div class="brand"><div style="display:flex;align-items:center;gap:10px"><img src="${esc(logoURL())}" style="height:40px"><div class="logo">${esc(S.center.name)}</div></div><div class="muted">كشف درجات — ${esc(ex.name)} · ${esc(ex.exam_date)}</div></div>
  <div class="muted">${esc((ex.groups && ex.groups.name) || '')} · الدرجة من ${money(ex.max_score)}</div>
  <table><thead><tr><th>الطالب</th><th>الكود</th><th>الدرجة</th><th>النسبة</th></tr></thead><tbody>${rows}</tbody></table>
  </body></html>`;
  const w = window.open('', '_blank');
  if (!w) return toast('المتصفح منع نافذة الطباعة', 'bad');
  w.document.write(html); w.document.close();
  setTimeout(() => { try { w.focus(); w.print(); } catch (e) {} }, 400);
}

/* ============================================================
   2) كشف درجات الطالب + تقرير المستوى
   ============================================================ */
async function openStudentGrades(studentId) {
  let g;
  try { g = await callRpc('student_grades', { p_student: studentId }); } catch (e) { return toast(e.message, 'bad'); }
  const s = g.student;
  const rows = (g.exams || []).map(x => `<tr>
    <td><b>${esc(x.name)}</b><div class="small muted">${esc(x.group || '')}</div></td>
    <td class="small">${esc(x.date)}</td>
    <td class="mono">${x.score == null ? '—' : money(x.score) + '/' + money(x.max_score)}</td>
    <td>${x.pct == null ? '—' : `<span class="chip ${x.pct >= 75 ? 'green' : x.pct >= 50 ? 'gold' : 'red'}">${x.pct}%</span>`}</td>
    <td class="small muted">${esc(x.note || '')}</td></tr>`).join('');

  openModal('كشف درجات — ' + s.name, `
    <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:10px">
      <div><b style="font-size:16px">${esc(s.name)}</b>
        <div class="small muted">كود ${esc(s.code)}</div></div>
      <div class="right"><div class="small muted">المتوسط</div>
        <b class="mono" style="font-size:18px">${g.average_pct == null ? '—' : g.average_pct + '%'}</b></div>
    </div>
    <div class="scroll-x" style="max-height:320px;overflow:auto"><table class="table">
      <thead><tr><th>الامتحان</th><th>التاريخ</th><th>الدرجة</th><th>النسبة</th><th>ملاحظة</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="5" class="empty">مفيش درجات مسجلة</td></tr>'}</tbody></table></div>
  `, `<button class="btn" id="printGrades">طباعة / PDF</button>
      <button class="btn gold" id="waGrades">إرسال واتساب</button>
      <button class="btn ghost" data-act="close-modal">إغلاق</button>`, { wide: true });

  $('#printGrades').onclick = () => printStudentGrades(g);
  $('#waGrades').onclick = () => {
    const txt = gradesText(g);
    const link = waLink(s.parent_phone || s.phone, txt);
    if (!link) return toast('مفيش رقم لولي الأمر', 'bad');
    window.open(link, '_blank');
  };
}

function gradesText(g) {
  const s = g.student;
  const lines = [`كشف درجات — ${(S.center && S.center.name) || ''}`, `الطالب: ${s.name} (كود ${s.code})`];
  (g.exams || []).filter(x => x.score != null).slice(0, 10).forEach(x => {
    lines.push(`• ${x.name}: ${money(x.score)} من ${money(x.max_score)} (${x.pct}%)`);
  });
  lines.push(`المتوسط: ${g.average_pct == null ? '—' : g.average_pct + '%'}`);
  return lines.join('\n');
}

function printStudentGrades(g) {
  const s = g.student;
  const pc = (S.settings && S.settings.primary_color) || '#0B1B33';
  const logo = `<img src="${esc(logoURL())}" style="height:40px">`;
  const rows = (g.exams || []).map(x => `<tr><td>${esc(x.name)}</td><td>${esc(x.date)}</td>
    <td>${x.score == null ? '—' : money(x.score)}</td><td>${money(x.max_score)}</td><td>${x.pct == null ? '—' : x.pct + '%'}</td></tr>`).join('');
  const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>درجات ${esc(s.name)}</title>
  <style>body{font-family:'Cairo',Arial,sans-serif;padding:26px;color:#0F1B2D}
  .brand{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid ${pc};padding-bottom:10px;margin-bottom:14px}
  .logo{font-weight:800;font-size:18px;color:${pc}} .muted{color:#6B7A90;font-size:12px}
  h1{font-size:20px;margin:6px 0 2px}
  table{width:100%;border-collapse:collapse;margin-top:12px;font-size:13px}
  th,td{border:1px solid #E4EAF3;padding:8px;text-align:right} th{background:#F4F6FA}
  .avg{margin-top:14px;background:#F4F6FA;border-radius:10px;padding:10px 14px;display:inline-block}</style></head><body>
  <div class="brand"><div style="display:flex;gap:10px;align-items:center">${logo}<div class="logo">${esc(S.center.name)}</div></div>
    <div class="muted">كشف درجات — ${new Date().toLocaleDateString('ar-EG')}</div></div>
  <h1>${esc(s.name)}</h1><div class="muted">كود ${esc(s.code)}</div>
  <table><thead><tr><th>الامتحان</th><th>التاريخ</th><th>الدرجة</th><th>من</th><th>النسبة</th></tr></thead><tbody>${rows || '<tr><td colspan="5">مفيش درجات</td></tr>'}</tbody></table>
  <div class="avg">المتوسط: <b>${g.average_pct == null ? '—' : g.average_pct + '%'}</b></div>
  </body></html>`;
  const w = window.open('', '_blank');
  if (!w) return toast('المتصفح منع نافذة الطباعة', 'bad');
  w.document.write(html); w.document.close();
  setTimeout(() => { try { w.focus(); w.print(); } catch (e) {} }, 400);
}

/* ---------- تقرير مستوى الطالب ---------- */
async function openStudentLevel(studentId, month) {
  let d;
  try { d = await callRpc('student_level', { p_student: studentId, p_month: month || monthKey() }); }
  catch (e) { return toast(e.message, 'bad'); }
  const s = d.student;
  const examRows = (d.exams || []).filter(x => x.score != null).map(x =>
    `<tr><td>${esc(x.name)}</td><td class="mono">${money(x.score)}/${money(x.max_score)}</td>
     <td>${x.pct == null ? '—' : x.pct + '%'}</td></tr>`).join('');

  openModal('مستوى الطالب — ' + s.name, `
    <div class="grid" style="grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px">
      <div class="card pad" style="box-shadow:none"><div class="small muted">متوسط الدرجات</div>
        <b class="mono" style="font-size:20px">${d.average_pct == null ? '—' : d.average_pct + '%'}</b></div>
      <div class="card pad" style="box-shadow:none"><div class="small muted">الحضور (${monthLabel(d.month)})</div>
        <b class="mono" style="font-size:20px;color:var(--green)">${d.pct}%</b></div>
      <div class="card pad" style="box-shadow:none"><div class="small muted">غياب</div>
        <b class="mono" style="font-size:20px;color:var(--red)">${d.absent}</b></div>
      <div class="card pad" style="box-shadow:none"><div class="small muted">تأخير</div>
        <b class="mono" style="font-size:20px;color:var(--gold)">${d.late}</b></div>
    </div>
    <div class="small muted" style="margin-bottom:6px">المجموعة: ${esc((d.group && d.group.name) || '—')} · حصص الشهر: ${d.attended} من ${d.sessions_expected}</div>
    <div class="scroll-x" style="max-height:260px;overflow:auto"><table class="table">
      <thead><tr><th>الامتحان</th><th>الدرجة</th><th>النسبة</th></tr></thead>
      <tbody>${examRows || '<tr><td colspan="3" class="empty">مفيش درجات مسجلة</td></tr>'}</tbody></table></div>
  `, `<button class="btn" id="printLevel">طباعة / PDF</button>
      <button class="btn gold" id="waLevel">إرسال واتساب</button>
      <button class="btn ghost" data-act="close-modal">إغلاق</button>`, { wide: true });

  $('#printLevel').onclick = () => printStudentLevel(d);
  $('#waLevel').onclick = () => {
    const link = waLink(s.parent_phone || s.phone, levelText(d));
    if (!link) return toast('مفيش رقم لولي الأمر', 'bad');
    window.open(link, '_blank');
  };
}

function levelText(d) {
  const s = d.student;
  return [
    `تقرير مستوى — ${(S.center && S.center.name) || ''}`,
    `الطالب: ${s.name} (كود ${s.code})`,
    `المجموعة: ${(d.group && d.group.name) || '—'}`,
    `متوسط الدرجات: ${d.average_pct == null ? 'لسه مفيش درجات' : d.average_pct + '%'} (${d.graded_count} امتحان)`,
    `الحضور في ${monthLabel(d.month)}: ${d.attended} من ${d.sessions_expected} حصة (${d.pct}%)`,
    `غياب: ${d.absent} · تأخير: ${d.late}`,
    `شكرًا — ${(S.center && S.center.name) || ''}`
  ].join('\n');
}

function printStudentLevel(d) {
  const s = d.student;
  const pc = (S.settings && S.settings.primary_color) || '#0B1B33';
  const logo = `<img src="${esc(logoURL())}" style="height:40px">`;
  const rows = (d.exams || []).filter(x => x.score != null).map(x =>
    `<tr><td>${esc(x.name)}</td><td>${esc(x.date)}</td><td>${money(x.score)}/${money(x.max_score)}</td><td>${x.pct == null ? '—' : x.pct + '%'}</td></tr>`).join('');
  const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>مستوى ${esc(s.name)}</title>
  <style>body{font-family:'Cairo',Arial,sans-serif;padding:26px;color:#0F1B2D}
  .brand{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid ${pc};padding-bottom:10px;margin-bottom:14px}
  .logo{font-weight:800;font-size:18px;color:${pc}} .muted{color:#6B7A90;font-size:12px}
  h1{font-size:20px;margin:6px 0 2px}
  .cards{display:flex;gap:10px;margin:14px 0}
  .c{flex:1;background:#F4F6FA;border-radius:10px;padding:10px 12px}
  .c b{display:block;font-size:18px;margin-top:4px}
  table{width:100%;border-collapse:collapse;margin-top:10px;font-size:13px}
  th,td{border:1px solid #E4EAF3;padding:8px;text-align:right} th{background:#F4F6FA}</style></head><body>
  <div class="brand"><div style="display:flex;gap:10px;align-items:center">${logo}<div class="logo">${esc(S.center.name)}</div></div>
    <div class="muted">تقرير مستوى — ${monthLabel(d.month)}</div></div>
  <h1>${esc(s.name)}</h1>
  <div class="muted">كود ${esc(s.code)} · ${esc((d.group && d.group.name) || '')} · ولي الأمر ${esc(s.parent_phone || '—')}</div>
  <div class="cards">
    <div class="c">متوسط الدرجات<b>${d.average_pct == null ? '—' : d.average_pct + '%'}</b></div>
    <div class="c">الحضور<b>${d.pct}%</b></div>
    <div class="c">غياب<b>${d.absent}</b></div>
    <div class="c">تأخير<b>${d.late}</b></div>
  </div>
  <table><thead><tr><th>الامتحان</th><th>التاريخ</th><th>الدرجة</th><th>النسبة</th></tr></thead><tbody>${rows || '<tr><td colspan="4">مفيش درجات مسجلة</td></tr>'}</tbody></table>
  </body></html>`;
  const w = window.open('', '_blank');
  if (!w) return toast('المتصفح منع نافذة الطباعة', 'bad');
  w.document.write(html); w.document.close();
  setTimeout(() => { try { w.focus(); w.print(); } catch (e) {} }, 400);
}

/* ============================================================
   3) بوابة ولي الأمر — مسودة (مش منشورة، ومفيش وصول لأي حد)
   ============================================================ */
async function openParentPortalDraft(studentId) {
  const s = (await q(sb.from('students').select('*, groups(name)').eq('id', studentId).limit(1)))[0];
  if (!s) return toast('الطالب غير موجود', 'bad');
  let att = null, gr = null;
  try { att = await callRpc('student_attendance_report', { p_student: studentId, p_month: monthKey() }); } catch (e) {}
  try { gr = await callRpc('student_grades', { p_student: studentId }); } catch (e) {}
  const links = await q(sb.from('parent_links').select('*').eq('student_id', studentId));

  openModal('بوابة ولي الأمر — مسودة', `
    <div class="warn" style="margin-bottom:12px">
      <b>مسودة غير منشورة.</b> الصفحة دي معاينة للمالك بس. مفيش أي رابط شغّال لولي الأمر، ومفيش أي وصول لبيانات الطالب من برّه، لحد ما كريم يوافق على فتح البوابة.
    </div>
    <div class="card pad" style="box-shadow:none;margin-bottom:12px">
      <div style="font-size:16px;font-weight:800">${esc(s.name)}</div>
      <div class="small muted">كود ${esc(s.code)} · ${esc((s.groups && s.groups.name) || 'بدون مجموعة')}</div>
      <div class="divider"></div>
      <div class="row" style="justify-content:space-between"><span class="small muted">الحضور الشهر ده</span><b>${att ? att.attended + ' من ' + att.sessions_expected + ' (' + att.pct + '%)' : '—'}</b></div>
      <div class="row" style="justify-content:space-between"><span class="small muted">الغياب / التأخير</span><b>${att ? att.absent + ' غياب · ' + att.late + ' تأخير' : '—'}</b></div>
      <div class="row" style="justify-content:space-between"><span class="small muted">متوسط الدرجات</span><b>${gr && gr.average_pct != null ? gr.average_pct + '%' : '—'}</b></div>
      <div class="row" style="justify-content:space-between"><span class="small muted">الاشتراك</span><b>${esc('—')}</b></div>
    </div>
    <div class="small muted">روابط ولي الأمر: ${links.length ? links.length + ' رابط (كلهم موقوفين)' : 'مفيش روابط — لسه ماتعملش أي رابط'}</div>
    <div class="small muted" style="margin-top:8px">لو كريم وافق: هيتعمل رابط لكل طالب بمفتاح طويل، ويتفعّل بإذنه، ويقدر يوقفه في أي وقت.</div>
  `, `<button class="btn ghost" data-act="close-modal">إغلاق</button>`, { wide: true });
}

/* Twinz Academy — views: الطلاب + الاستيراد */

window.VIEWS.students = async function (main) {
  const isAdmin = S.me.role === 'owner' || S.me.role === 'secretary';
  const isOwner = S.me.role === 'owner';
  main.innerHTML = `
    <div class="page-head"><div class="grow"><h1>الطلاب</h1><p>كل طلاب السنتر وأكوادهم</p></div>
      ${isAdmin ? `<button class="btn ghost sm" id="importBtn">استيراد Excel/CSV</button>
      <button class="btn sm" id="addStudent">+ إضافة طالب</button>` : ''}
    </div>
    <div class="toolbar">
      <div class="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input class="input" id="stuSearch" placeholder="ابحث بالاسم أو الكود أو الموبايل"></div>
      <select class="input" id="stuGroup"><option value="">كل المجموعات</option>
        ${S.groups.map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join('')}</select>
      <select class="input" id="stuStatus"><option value="active">النشطين</option><option value="paused">المتوقفين</option><option value="all">الكل</option></select>
      ${(S.branches || []).length ? `<select class="input" id="stuBranch"><option value="">كل الفروع</option>
        ${S.branches.map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join('')}</select>` : ''}
      <button class="btn ghost sm" id="exportBtn">تصدير</button>
    </div>
    <div class="card" id="stuWrap"><div class="empty">جارٍ التحميل…</div></div>`;

  let rows = [];
  async function load() {
    let query = sb.from('students').select('*').order('name');
    const st = $('#stuStatus').value;
    if (st === 'active') query = query.eq('active', true);
    if (st === 'paused') query = query.eq('active', false);
    rows = await q(query);
    render();
  }
  function filtered() {
    const term = ($('#stuSearch').value || '').trim().toLowerCase();
    const g = $('#stuGroup').value;
    const br = $('#stuBranch') ? $('#stuBranch').value : '';
    const branchOf = (groupId) => (S.groups.find(x => x.id === groupId) || {}).branch_id || null;
    return rows.filter(r => (!br || branchOf(r.group_id) === br) && (!g || r.group_id === g) &&
      (!term || String(r.name).toLowerCase().includes(term) || String(r.code).includes(term) || String(r.phone || '').includes(term) || String(r.parent_phone || '').includes(term)));
  }
  function gname(id) { const g = S.groups.find(x => x.id === id); return g ? g.name : '—'; }

  function render() {
    const list = filtered();
    if (!list.length) { $('#stuWrap').innerHTML = `<div class="empty">مفيش طلاب مطابقين</div>`; return; }
    const phoneRows = list.map(s => `<div class="li" style="flex-wrap:wrap;row-gap:6px">
        <div style="flex:1 1 100%;min-width:0">
          <div class="name">${esc(s.name)} <span class="code" style="white-space:nowrap">${esc(s.code)}</span>${s.active ? '' : ' <span class="chip warn">متوقف</span>'}</div>
          <div class="meta">${esc(gname(s.group_id))}${(S.branches || []).length && (S.groups.find(x => x.id === s.group_id) || {}).branch_id ? ' · ' + esc((S.branches.find(b => b.id === (S.groups.find(x => x.id === s.group_id) || {}).branch_id) || {}).name || '') : ''}${s.parent_phone ? ' · ' + esc(s.parent_phone) : ''}</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;flex:1 1 100%">
          <button class="btn ghost sm" data-stmt="${s.id}">كشف حساب</button>
          <button class="btn ghost sm" data-wa="${s.id}">واتساب</button>
          ${isAdmin ? `<button class="btn ghost sm" data-edit="${s.id}">تعديل</button>` : ''}
          ${isOwner && s.active ? `<button class="btn ghost sm" data-pause="${s.id}">إيقاف</button>` : ''}
          ${isOwner && !s.active ? `<button class="btn sm" data-resume="${s.id}">تفعيل</button>` : ''}
        </div>
      </div>`).join('');
    $('#stuWrap').innerHTML = `<div class="phone-only"><div class="list">${phoneRows}</div></div>
      <div class="scroll-x desk-only"><table class="table">
      <thead><tr><th>الطالب</th><th>الكود</th><th>المجموعة</th><th class="hide-mobile">موبايل الطالب</th><th class="hide-mobile">ولي الأمر</th><th></th></tr></thead>
      <tbody>${list.map(s => `<tr data-id="${s.id}">
        <td><b>${esc(s.name)}</b>${s.active ? '' : ' <span class="chip warn">متوقف</span>'}</td>
        <td><span class="code" style="white-space:nowrap">${esc(s.code)}</span></td>
        <td>${esc(gname(s.group_id))}${(S.branches || []).length && (S.groups.find(x => x.id === s.group_id) || {}).branch_id ? `<div class="small muted">${esc((S.branches.find(b => b.id === (S.groups.find(x => x.id === s.group_id) || {}).branch_id) || {}).name || '')}</div>` : ''}</td>
        <td class="hide-mobile mono">${esc(s.phone || '—')}</td>
        <td class="hide-mobile mono">${esc(s.parent_phone || '—')}</td>
        <td class="right" style="white-space:normal"><button class="btn ghost sm hide-mobile" style="margin:2px" data-card="${s.id}">كارت</button>
          <button class="btn ghost sm" style="margin:2px" data-stmt="${s.id}">كشف حساب</button>
          <button class="btn ghost sm hide-mobile" style="margin:2px" data-grep="${s.id}">تقرير ولي الأمر</button>
          <button class="btn ghost sm" style="margin:2px" data-wa="${s.id}">واتساب</button>
          ${isAdmin ? `<button class="btn ghost sm" style="margin:2px" data-login="${s.id}">${s.user_id ? 'باسورد' : 'حساب'}</button>` : ''}
          ${isAdmin ? `<button class="btn ghost sm" style="margin:2px" data-edit="${s.id}">تعديل</button>` : ''}
          ${isOwner && s.active ? `<button class="btn ghost sm" style="margin:2px" data-pause="${s.id}">إيقاف</button>` : ''}
          ${isOwner && !s.active ? `<button class="btn sm" style="margin:2px" data-resume="${s.id}">تفعيل</button>` : ''}</td>
      </tr>`).join('')}</tbody></table></div>
      <div class="row small muted" style="padding:10px 16px;border-top:1px solid var(--line)">${list.length} طالب</div>`;
  }

  main.oninput = (e) => { if (e.target.id === 'stuSearch') render(); };
  main.onchange = (e) => {
    if (e.target.id === 'stuGroup' || e.target.id === 'stuStatus') load();
    if (e.target.id === 'stuBranch') render();
  };
  main.onclick = (e) => {
    if (e.target.id === 'addStudent') { window.openStudentForm(); return; }
    if (e.target.id === 'importBtn') { window.openImport(); return; }
    if (e.target.id === 'exportBtn') { exportCsv(filtered()); return; }
    const cd = e.target.closest('[data-card]');
    if (cd) { openStudentCard(cd.dataset.card); return; }
    const stm = e.target.closest('[data-stmt]');
    if (stm) { openStatement(stm.dataset.stmt); return; }
    const wab = e.target.closest('[data-wa]');
    if (wab) { if (window.guardianWhatsApp) window.guardianWhatsApp(wab.dataset.wa); else toast('جرّب تاني بعد التحميل', 'bad'); return; }
    const grp = e.target.closest('[data-grep]');
    if (grp) { if (window.openGuardianReport) window.openGuardianReport(grp.dataset.grep); else toast('التقرير لسه بيحمّل، جرّب تاني', 'bad'); return; }
    const lg = e.target.closest('[data-login]');
    if (lg) { const s = rows.find(r => r.id === lg.dataset.login); if (s) studentLogin(s); return; }
    const ed = e.target.closest('[data-edit]');
    if (ed) { window.openStudentForm(rows.find(r => r.id === ed.dataset.edit)); return; }
    const ps = e.target.closest('[data-pause]');
    if (ps) {
      const s = rows.find(r => r.id === ps.dataset.pause);
      confirmDlg('إيقاف طالب', `إيقاف «${esc(s.name)}»؟ مش هيتم حذف أي بيانات — الحضور والمدفوعات والدرجات بتفضل، والطالب يظهر في «المتوقفين»، والمتأخرات بتقف عند الشهر اللي وقف فيه.`, 'إيقاف', async () => {
        const { error } = await sb.from('students').update({ active: false }).eq('id', s.id);
        if (error) return toast(error.message, 'bad');
        toast('الطالب اتوقف', 'ok'); await load();
      }, true);
    }
    const rs = e.target.closest('[data-resume]');
    if (rs) {
      const s = rows.find(r => r.id === rs.dataset.resume);
      confirmDlg('تفعيل طالب', `تفعيل «${esc(s.name)}» من جديد؟ كل تاريخه القديم هيفضل زي ما هو، والمتأخرات هتتحسب من الشهر اللي رجع فيه.`, 'تفعيل', async () => {
        const { error } = await sb.from('students').update({ active: true }).eq('id', s.id);
        if (error) return toast(error.message, 'bad');
        toast('الطالب رجع نشط', 'ok'); await load();
      });
    }
  };
  window.__studentsReload = load;
  await load();
};

function exportCsv(list) {
  const head = ['الاسم', 'الكود', 'المجموعة', 'موبايل الطالب', 'موبايل ولي الأمر', 'الصف', 'المدرسة'];
  const lines = [head.join(',')].concat(list.map(s => {
    const g = S.groups.find(x => x.id === s.group_id);
    return [s.name, s.code, g ? g.name : '', s.phone || '', s.parent_phone || '', s.grade || '', s.school || '']
      .map(v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(',');
  }));
  const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'students-' + todayISO() + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

function nextCode(existing) {
  const nums = existing.map(s => Number(String(s.code).replace(/\D/g, ''))).filter(n => !isNaN(n) && n > 0);
  return String((nums.length ? Math.max(...nums) : 1000) + 1);
}

window.openStudentForm = async function (student) {
  const s = student || null;
  const all = await q(sb.from('students').select('code'));
  const code = s ? s.code : nextCode(all);
  openModal(s ? 'تعديل طالب' : 'إضافة طالب جديد', `
    <div class="field"><label>اسم الطالب *</label><input class="input" id="f_name" value="${esc(s ? s.name : '')}" placeholder="الاسم بالكامل"></div>
    <div class="row" style="gap:12px">
      <div class="field" style="flex:1"><label>كود الطالب</label><input class="input mono" id="f_code" value="${esc(code)}"></div>
      <div class="field" style="flex:1"><label>المجموعة</label><select class="input" id="f_group">
        <option value="">بدون مجموعة</option>
        ${S.groups.map(g => `<option value="${g.id}" ${s && s.group_id === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}
      </select></div>
    </div>
    <div class="row" style="gap:12px">
      <div class="field" style="flex:1"><label>موبايل الطالب</label><input class="input mono" id="f_phone" inputmode="numeric" value="${esc(s ? s.phone : '')}"></div>
      <div class="field" style="flex:1"><label>موبايل ولي الأمر</label><input class="input mono" id="f_parent" inputmode="numeric" value="${esc(s ? s.parent_phone : '')}"></div>
    </div>
    <div class="row" style="gap:12px">
      <div class="field" style="flex:1"><label>الصف الدراسي</label><input class="input" id="f_grade" value="${esc(s ? s.grade : '')}" placeholder="مثال: تالتة ثانوي"></div>
      <div class="field" style="flex:1"><label>المدرسة</label><input class="input" id="f_school" value="${esc(s ? s.school : '')}"></div>
    </div>
    <div class="field"><label>ملاحظات</label><input class="input" id="f_notes" value="${esc(s ? s.notes : '')}"></div>
  `, `<button class="btn" id="saveStudent">حفظ</button><button class="btn ghost" data-act="close-modal">إلغاء</button>`);

  $('#saveStudent').onclick = async () => {
    const payload = {
      center_id: S.me.center_id,
      name: $('#f_name').value.trim(),
      code: $('#f_code').value.trim(),
      group_id: $('#f_group').value || null,
      phone: normPhone($('#f_phone').value) || null,
      parent_phone: normPhone($('#f_parent').value) || null,
      grade: $('#f_grade').value.trim() || null,
      school: $('#f_school').value.trim() || null,
      notes: $('#f_notes').value.trim() || null
    };
    if (!payload.name) return toast('اكتب اسم الطالب', 'bad');
    if (!payload.code) return toast('اكتب كود الطالب', 'bad');
    let res;
    if (s) res = await sb.from('students').update(payload).eq('id', s.id);
    else res = await sb.from('students').insert(payload);
    if (res.error) return toast(res.error.message.includes('duplicate') ? 'الكود مستخدم بالفعل' : res.error.message, 'bad');
    toast(s ? 'تم التعديل' : 'تمت إضافة الطالب', 'ok');
    closeModal();
    if (window.__studentsReload) window.__studentsReload();
    if (S.view !== 'students') go('students');
  };
};

/* ---------- استيراد Excel / CSV ---------- */
window.openImport = function () {
  openModal('استيراد طلاب', `
    <div class="info" style="margin-bottom:12px">الملف لازم يكون فيه عمود للاسم على الأقل. الأعمدة المتاحة: <b>الاسم</b>، <b>الكود</b>، <b>المجموعة</b>، <b>موبايل الطالب</b>، <b>موبايل ولي الأمر</b>، <b>الصف</b>، <b>المدرسة</b>.</div>
    <input type="file" id="impFile" class="input" accept=".csv,.xlsx,.xls">
    <div class="row" style="margin-top:10px"><button class="btn ghost sm" id="tmplBtn">تحميل قالب CSV</button>
      <span class="small muted">أو صدّر شيت Excel كـ CSV</span></div>
    <div id="impPreview" style="margin-top:14px"></div>
  `, `<button class="btn" id="impGo" disabled>استورد</button><button class="btn ghost" data-act="close-modal">إلغاء</button>`, { wide: true });

  let parsed = [];
  $('#tmplBtn').onclick = () => {
    const csv = '\ufeffالاسم,الكود,المجموعة,موبايل الطالب,موبايل ولي الأمر,الصف,المدرسة\nأحمد محمد,,تالتة ثانوي - السبت,01000000000,01100000000,تالتة ثانوي,مدرسة النور\n';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'students-template.csv'; a.click();
  };

  $('#impFile').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const buf = await f.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json(sheet, { defval: '' });
      parsed = json.map((r, i) => normalizeImportRow(r, i)).filter(r => r.name);
      renderPreview();
    } catch (err) {
      $('#impPreview').innerHTML = `<div class="warn">تعذر قراءة الملف: ${esc(err.message)}</div>`;
    }
  };

  function pick(obj, keys) {
    for (const k of Object.keys(obj)) {
      const kk = String(k).trim();
      if (keys.some(x => kk === x || kk.includes(x))) return obj[k];
    }
    return '';
  }
  function normalizeImportRow(r, i) {
    const name = String(pick(r, ['الاسم', 'اسم الطالب', 'name']) || '').trim();
    const groupName = String(pick(r, ['المجموعة', 'group']) || '').trim();
    const grp = S.groups.find(g => g.name === groupName);
    return {
      name,
      code: String(pick(r, ['الكود', 'code']) || '').trim(),
      group_id: grp ? grp.id : null,
      group_name: groupName,
      phone: normPhone(pick(r, ['موبايل الطالب', 'تليفون الطالب', 'phone'])),
      parent_phone: normPhone(pick(r, ['ولي الأمر', 'parent'])),
      grade: String(pick(r, ['الصف', 'grade']) || '').trim(),
      school: String(pick(r, ['المدرسة', 'school']) || '').trim()
    };
  }
  function renderPreview() {
    if (!parsed.length) { $('#impPreview').innerHTML = `<div class="warn">مفيش صفوف فيها اسم</div>`; return; }
    const unknown = parsed.filter(p => p.group_name && !p.group_id).length;
    $('#impPreview').innerHTML = `
      <div class="info" style="margin-bottom:10px">اتقرأ ${parsed.length} طالب.${unknown ? ` <b>${unknown}</b> منهم مجموعتهم مش موجودة وهيتضافوا بدون مجموعة.` : ''}</div>
      <div class="scroll-x" style="max-height:240px;overflow:auto"><table class="table">
        <thead><tr><th>#</th><th>الاسم</th><th>المجموعة</th><th>ولي الأمر</th></tr></thead>
        <tbody>${parsed.slice(0, 50).map((p, i) => `<tr><td>${i + 1}</td><td>${esc(p.name)}</td><td>${esc(p.group_name || '—')}</td><td class="mono">${esc(p.parent_phone || '—')}</td></tr>`).join('')}</tbody>
      </table></div>`;
    $('#impGo').disabled = false;
  }

  $('#impGo').onclick = async () => {
    const btn = $('#impGo'); btn.disabled = true; btn.textContent = 'جارٍ الاستيراد…';
    try {
      const existing = await q(sb.from('students').select('code'));
      let n = Number(nextCode(existing)) - 1;
      const used = new Set(existing.map(s => String(s.code)));
      const rows = parsed.map(p => {
        let code = p.code;
        if (!code || used.has(code)) { do { n++; } while (used.has(String(n))); code = String(n); }
        used.add(code);
        return { center_id: S.me.center_id, name: p.name, code, group_id: p.group_id, phone: p.phone || null, parent_phone: p.parent_phone || null, grade: p.grade || null, school: p.school || null };
      });
      for (let i = 0; i < rows.length; i += 200) {
        const chunk = rows.slice(i, i + 200);
        const { error } = await sb.from('students').insert(chunk);
        if (error) throw new Error(error.message);
      }
      toast(`تم استيراد ${rows.length} طالب`, 'ok');
      closeModal();
      if (window.__studentsReload) window.__studentsReload();
    } catch (err) {
      toast('فشل الاستيراد: ' + err.message, 'bad');
      btn.disabled = false; btn.textContent = 'استورد';
    }
  };
};


/* ---------- كشف حساب طالب ---------- */
async function openStatement(id) {
  let st, att = null;
  try { st = await callRpc('student_statement', { p_student: id }); }
  catch (e) { return toast(e.message, 'bad'); }
  try { att = await callRpc('student_attendance_report', { p_student: id, p_month: monthKey() }); } catch (e) { att = null; }
  const s = st.student, g = st.group;
  const rows = (st.payments || []).map(p => `
    <tr style="${p.voided ? 'opacity:.55' : ''}">
      <td>${p.receipt_no}</td>
      <td>${esc(p.month)}${Number(p.months_count) > 1 ? ` × ${p.months_count}` : ''}</td>
      <td>${esc(p.covers_until || '')}</td>
      <td>${money(p.gross)}${Number(p.discount) ? ` <span class="small muted">(−${money(p.discount)})</span>` : ''}</td>
      <td><b>${money(p.paid)}</b></td>
      <td class="small">${esc(p.received_by_name || '')}</td>
      <td class="small">${String(p.paid_at).slice(0, 10)}</td>
      <td>${p.voided ? `<span class="chip red">ملغي</span>` : ''}</td>
    </tr>`).join('');
  const status = !st.coverage_until ? 'منتهي' : st.coverage_until < st.today ? 'منتهي' : 'ساري';

  openModal('كشف حساب — ' + s.name, `
    <div id="stmtBox">
      <div class="row" style="justify-content:space-between;align-items:flex-start">
        <div>
          <div style="font-size:18px;font-weight:800">${esc(s.name)}</div>
          <div class="small muted">كود ${esc(s.code)} · ${esc(g ? g.name : 'بدون مجموعة')}</div>
          <div class="small muted">ولي الأمر: <span class="mono">${esc(s.parent_phone || '—')}</span></div>
        </div>
        <div class="right">
          <div class="chip ${status === 'ساري' ? 'green' : 'warn'}">${status}${st.coverage_until ? ' لحد ' + esc(st.coverage_until) : ''}</div>
        </div>
      </div>
      <div class="divider"></div>
      <div class="grid" style="grid-template-columns:repeat(3,1fr);gap:10px">
        <div class="card pad" style="box-shadow:none"><div class="small muted">إجمالي المدفوع</div><b class="mono" style="font-size:18px">${money(st.paid)}</b></div>
        <div class="card pad" style="box-shadow:none"><div class="small muted">المتوقع</div><b class="mono" style="font-size:18px">${money(st.expected)}</b></div>
        <div class="card pad" style="box-shadow:none"><div class="small muted">المتبقي</div><b class="mono" style="font-size:18px;color:${Number(st.remaining) ? 'var(--red)' : 'var(--green)'}">${money(st.remaining)}</b></div>
      </div>
      <div class="small muted" style="margin:8px 0 12px">الاشتراك الشهري ${money(g ? g.monthly_fee : 0)} ج.م · متوقع ${st.months_expected} شهر من تاريخ الاشتراك${Number(st.discounts) ? ' · إجمالي الخصومات ' + money(st.discounts) : ''}</div>
      <div id="pkgBox"></div>
      <div class="scroll-x" style="max-height:280px;overflow:auto"><table class="table">
        <thead><tr><th>إيصال</th><th>الشهر</th><th>ساري لحد</th><th>المبلغ</th><th>المدفوع</th><th>استلمها</th><th>التاريخ</th><th></th></tr></thead>
        <tbody>${rows || '<tr><td colspan="8" class="empty">مفيش دفعات</td></tr>'}</tbody>
      </table></div>
      ${att ? `<div class="divider"></div>
      <div class="row" style="justify-content:space-between;align-items:center">
        <b>حضور ${monthLabel(att.month)}</b>
        <span class="chip ${att.pct >= 75 ? 'green' : att.pct >= 50 ? 'gold' : 'red'}">${att.attended} من ${att.sessions_expected} حصة · ${att.pct}%</span>
      </div>
      <div class="small muted" style="margin-top:6px">حضر ${att.present}${att.late ? ' · متأخر ' + att.late : ''}${att.excused ? ' · بعذر ' + att.excused : ''} · غاب ${att.absent}${att.absent_dates && att.absent_dates.length ? ' (' + att.absent_dates.slice(0, 6).join(' · ') + ')' : ''}</div>` : ''}
    </div>
  `, `<button class="btn" id="printStmt">طباعة / PDF</button>
      ${att ? `<button class="btn ghost" id="attRep">تقرير الحضور</button>
      <button class="btn ghost" id="waAbsence">رسالة غياب</button>` : ''}
      <button class="btn ghost" id="grBtn">تقرير ولي الأمر</button>
      <button class="btn ghost" id="gradesBtn">كشف الدرجات</button>
      <button class="btn ghost" id="levelBtn">مستوى الطالب</button>
      ${S.me.role === 'owner' ? `<button class="btn ghost" id="portalBtn">بوابة ولي الأمر (مسودة)</button>` : ''}
      <button class="btn gold" id="waStmt">إرسال واتساب</button>
      <button class="btn ghost" data-act="close-modal">إغلاق</button>`, { wide: true });

  loadStudentPackages(id);
  $('#printStmt').onclick = () => printStatement(st);
  if (att && $('#attRep')) $('#attRep').onclick = () => openAttendanceReport(id, att);
  if ($('#grBtn')) $('#grBtn').onclick = () => { if (window.openGuardianReport) window.openGuardianReport(id); };
  if ($('#gradesBtn')) $('#gradesBtn').onclick = () => openStudentGrades(id);
  if ($('#levelBtn')) $('#levelBtn').onclick = () => openStudentLevel(id);
  if ($('#portalBtn')) $('#portalBtn').onclick = () => openParentPortalDraft(id);
  if (att && $('#waAbsence')) $('#waAbsence').onclick = () => sendAbsenceWhatsApp(s, att);
  $('#waStmt').onclick = () => {
    const phone = String(s.parent_phone || s.phone || '').replace(/\D/g, '');
    if (!phone) return toast('مفيش رقم لولي الأمر', 'bad');
    const intl = phone.startsWith('0') ? '20' + phone.slice(1) : phone;
    const txt = `كشف حساب — ${S.center.name}\n` +
      `الطالب: ${s.name} (كود ${s.code})\n` +
      `المجموعة: ${g ? g.name : '—'}\n` +
      `إجمالي المدفوع: ${money(st.paid)} ج.م\n` +
      `المتبقي: ${money(st.remaining)} ج.م\n` +
      `الاشتراك: ${status}${st.coverage_until ? ' لحد ' + st.coverage_until : ''}\n` +
      `شكرًا — ${S.center.name}`;
    window.open('https://wa.me/' + intl + '?text=' + encodeURIComponent(txt), '_blank');
  };
}

function printStatement(st) {
  const s = st.student, g = st.group;
  const rows = (st.payments || []).filter(p => !p.voided).map(p => `<tr>
      <td>${p.receipt_no}</td><td>${esc(p.month)}</td><td>${esc(p.covers_until || '')}</td>
      <td>${money(p.gross)}</td><td>${money(p.discount)}</td><td><b>${money(p.paid)}</b></td>
      <td>${esc(p.received_by_name || '')}</td><td>${String(p.paid_at).slice(0, 10)}</td></tr>`).join('');
  const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>كشف حساب - ${esc(s.name)}</title>
  <style>
    body{font-family:'Cairo',Arial,sans-serif;padding:28px;color:#0F1B2D}
    h1{font-size:22px;margin:0 0 4px} .muted{color:#6B7A90;font-size:12px}
    table{width:100%;border-collapse:collapse;margin-top:14px;font-size:13px}
    th,td{border:1px solid #E4EAF3;padding:8px;text-align:right}
    th{background:#F4F6FA}
    .sum{margin-top:16px;display:flex;gap:18px;font-size:14px}
    .sum div{background:#F4F6FA;border-radius:10px;padding:10px 14px}
    .brand{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0B1B33;padding-bottom:10px;margin-bottom:14px}
    .logo{font-weight:800;font-size:18px}
  </style></head><body>
  <div class="brand"><div style="display:flex;align-items:center;gap:10px"><img src="${esc(logoURL())}" style="height:40px"><div class="logo">${esc(S.center.name)}</div></div><div class="muted">كشف حساب طالب — ${new Date().toLocaleDateString('ar-EG')}</div></div>
  <h1>${esc(s.name)}</h1>
  <div class="muted">كود ${esc(s.code)} · ${esc(g ? g.name : 'بدون مجموعة')} · ولي الأمر ${esc(s.parent_phone || '—')}</div>
  <table><thead><tr><th>إيصال</th><th>الشهر</th><th>ساري لحد</th><th>المبلغ</th><th>خصم</th><th>المدفوع</th><th>استلمها</th><th>التاريخ</th></tr></thead>
  <tbody>${rows || '<tr><td colspan="8">لا توجد دفعات</td></tr>'}</tbody></table>
  <div class="sum"><div>إجمالي المدفوع: <b>${money(st.paid)} ج.م</b></div>
      <div>المتوقع: <b>${money(st.expected)} ج.م</b></div>
      <div>المتبقي: <b>${money(st.remaining)} ج.م</b></div></div>
  <p class="muted" style="margin-top:18px">الاشتراك ساري لحد: ${esc(st.coverage_until || '—')} · ${esc(S.center.phone || '')}</p>
  </body></html>`;
  const w = window.open('', '_blank');
  if (!w) return toast('المتصفح منع فتح نافذة الطباعة', 'bad');
  w.document.write(html);
  w.document.close();
  setTimeout(() => { try { w.focus(); w.print(); } catch (e) {} }, 400);
}

/* ---------- رسالة الغياب + تقرير الحضور الشهري ---------- */
function absenceText(att, extra) {
  const s = att.student, g = att.group;
  const tpl = (S.settings && S.settings.absence_message) || '';
  const dates = (att.absent_dates || []).join(' · ');
  const head = tpl
    ? tpl.replace(/{student}/g, s.name).replace(/{group}/g, (g && g.name) || '—')
         .replace(/{center}/g, (S.center && S.center.name) || '').replace(/{date}/g, dates || '')
    : `غياب — ${(S.center && S.center.name) || ''}\nالطالب: ${s.name} (كود ${s.code})\nالمجموعة: ${(g && g.name) || '—'}`;
  const lines = [head];
  if (!tpl) lines.push(`غياب ${att.absent} مرة في ${monthLabel(att.month)}${dates ? ' — التواريخ: ' + dates : ''}`);
  lines.push(`نسبة الحضور: ${att.pct}% (${att.attended} من ${att.sessions_expected} حصة)`);
  if (extra) lines.push(extra);
  return lines.join('\n');
}

/* ---------- الحصص والباكدجات ---------- */
async function loadStudentPackages(studentId) {
  const box = $('#pkgBox');
  if (!box) return;
  let list = [];
  try { list = await callRpc('student_packages', { p_student: studentId }); } catch (e) { list = []; }
  const live = (list || []).filter(p => !p.voided);
  const remaining = live.reduce((a, p) => a + Number(p.remaining || 0), 0);
  box.innerHTML = `
    <div class="divider"></div>
    <div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
      <b>الحصص والباكدجات</b>
      <span class="chip ${remaining > 0 ? 'green' : 'warn'}">${remaining} حصة متبقية</span>
      <div class="grow"></div>
      <button class="btn sm" id="pkgNew">باكدج / حصة جديدة</button>
    </div>
    ${live.length ? `<div class="list" style="margin-top:6px">${live.map(p => {
      const rem = Number(p.remaining || 0);
      const title = p.title || (p.kind === 'single' ? 'حصة مفردة' : `باكدج ${p.sessions_total} حصص`);
      return `<div class="li">
        <div style="flex:1;min-width:0">
          <div class="name">${esc(title)}</div>
          <div class="meta">${p.sessions_used} من ${p.sessions_total} مستخدمة${p.expires_on ? ' · لحد ' + esc(p.expires_on) : ''}${Number(p.price) ? ' · ' + money(p.price) + ' ج.م' : ''}${Number(p.paid) ? ' (مدفوع ' + money(p.paid) + ')' : ''}</div>
        </div>
        <span class="chip ${rem > 0 ? 'green' : 'red'}">${rem > 0 ? rem + ' متبقية' : 'خلص'}</span>
        ${rem > 0 ? `<button class="btn sm" data-pkguse="${p.id}">استخدام حصة</button>` : ''}
      </div>`;
    }).join('')}</div>` : '<div class="small muted" style="padding:8px 0">مفيش باكدجات للطالب ده — الباكدج بيسمح بعدد حصص محدد بدل الاشتراك الشهري.</div>'}`;
  const nb = $('#pkgNew');
  if (nb) nb.onclick = () => openPackageForm(studentId, () => loadStudentPackages(studentId));
  box.querySelectorAll('[data-pkguse]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    try {
      const r = await callRpc('package_use', { p_package: b.dataset.pkguse, p_note: null });
      toast('اتخصمت حصة — فاضل ' + r.remaining, 'ok');
      loadStudentPackages(studentId);
    } catch (e) { toast(e.message || 'تعذر خصم الحصة', 'bad'); b.disabled = false; }
  });
}

async function openPackageForm(studentId, onDone) {
  let students = [];
  if (!studentId) {
    try {
      students = await q(sb.from('students').select('id,name,code').eq('active', true).order('name'));
    } catch (e) { students = []; }
    if (!students.length) return toast('مفيش طلاب', 'bad');
  }
  openModal('باكدج / حصة جديدة', `
    ${studentId ? '' : `<div class="field"><label>الطالب</label><select class="input" id="pk_student">
      ${students.map(s => `<option value="${s.id}">${esc(s.name)} — ${esc(s.code)}</option>`).join('')}</select></div>`}
    <div class="field"><label>النوع</label><select class="input" id="pk_kind">
      <option value="package">باكدج حصص</option><option value="single">حصة مفردة</option></select></div>
    <div class="field"><label>عدد الحصص</label><input class="input" id="pk_sessions" type="number" min="1" value="8" inputmode="numeric"></div>
    <div class="field"><label>السعر (ج.م)</label><input class="input" id="pk_price" type="number" min="0" value="0" inputmode="numeric"></div>
    <div class="field"><label>المدفوع (ج.م)</label><input class="input" id="pk_paid" type="number" min="0" value="0" inputmode="numeric"></div>
    <div class="field"><label>ينتهي في (اختياري)</label><input class="input" id="pk_exp" type="date"></div>
    <div class="field"><label>ملاحظة</label><input class="input" id="pk_note" placeholder="مثال: باكدج 8 حصص رياضة"></div>
    <div class="small muted">الباكدج بيتخصم منه حصة كل ما تضغط «استخدام حصة» من كارت الطالب.</div>
  `, `<button class="btn" id="pkSave">حفظ</button><button class="btn ghost" data-act="close-modal">إلغاء</button>`);

  const kindSel = $('#pk_kind');
  kindSel.onchange = () => {
    if (kindSel.value === 'single') { $('#pk_sessions').value = 1; }
    $('#pk_sessions').disabled = kindSel.value === 'single';
  };
  $('#pkSave').onclick = async () => {
    const sid = studentId || ($('#pk_student') ? $('#pk_student').value : null);
    if (!sid) return toast('اختار الطالب', 'bad');
    const kind = kindSel.value;
    const total = kind === 'single' ? 1 : Math.max(1, Number($('#pk_sessions').value || 1));
    const payload = {
      center_id: S.me.center_id, student_id: sid, kind,
      title: $('#pk_note').value.trim() || null,
      sessions_total: total, sessions_used: 0,
      price: Number($('#pk_price').value || 0),
      paid: Number($('#pk_paid').value || 0),
      purchased_on: todayISO(),
      expires_on: $('#pk_exp').value || null,
      created_by: S.me.id
    };
    const btn = $('#pkSave'); btn.disabled = true;
    const r = await sb.from('packages').insert(payload);
    btn.disabled = false;
    if (r.error) return toast(r.error.message, 'bad');
    closeModal(); toast('تم حفظ الباكدج', 'ok');
    if (onDone) onDone();
  };
}
window.openPackageForm = openPackageForm;

function waLink(phone, text) {
  const p = String(phone || '').replace(/\D/g, '');
  if (!p) return null;
  const intl = p.startsWith('0') ? '20' + p.slice(1) : p;
  return 'https://wa.me/' + intl + '?text=' + encodeURIComponent(text);
}

function sendAbsenceWhatsApp(s, att) {
  const link = waLink(s.parent_phone || s.phone, absenceText(att, `شكرًا — ${(S.center && S.center.name) || ''}`));
  if (!link) return toast('مفيش رقم لولي الأمر', 'bad');
  window.open(link, '_blank');
}

function openAttendanceReport(id, pre) {
  const months = (S.settings.months && S.settings.months.length) ? S.settings.months.slice().reverse() : [monthKey()];
  const cur = (pre && pre.month) || monthKey();
  openModal('تقرير الحضور', `
    <div class="row" style="gap:10px;align-items:flex-end;margin-bottom:12px">
      <div class="field" style="flex:1;margin:0"><label>الشهر</label>
        <select class="input" id="attMonth">${months.map(m => `<option value="${m}" ${m === cur ? 'selected' : ''}>${monthLabel(m)}</option>`).join('')}
        ${months.includes(cur) ? '' : `<option value="${cur}" selected>${monthLabel(cur)}</option>`}</select></div>
    </div>
    <div id="attBody"><div class="empty">جارٍ التحميل…</div></div>
  `, `<button class="btn" id="printAtt">طباعة / PDF</button>
      <button class="btn gold" id="waAtt">إرسال واتساب</button>
      <button class="btn ghost" data-act="close-modal">إغلاق</button>`, { wide: true });

  let data = pre;
  const draw = () => {
    if (!data) return;
    const map = { present: ['green', 'حاضر'], absent: ['red', 'غائب'], late: ['gold', 'متأخر'], excused: ['blue', 'بعذر'] };
    const recs = (data.records || []).map(r => {
      const mm = map[r.status] || ['', r.status];
      return `<tr><td class="mono">${esc(r.date)}</td><td><span class="chip ${mm[0]}">${mm[1]}</span></td><td class="small muted">${esc(r.note || '')}</td><td class="small">${esc(r.recorded_by_name || '')}</td></tr>`;
    }).join('');
    $('#attBody').innerHTML = `
      <div class="row" style="justify-content:space-between;align-items:center">
        <div><b style="font-size:16px">${esc(data.student.name)}</b>
          <div class="small muted">كود ${esc(data.student.code)} · ${esc((data.group && data.group.name) || 'بدون مجموعة')}</div></div>
        <span class="chip ${data.pct >= 75 ? 'green' : data.pct >= 50 ? 'gold' : 'red'}">${data.pct}%</span>
      </div>
      <div class="grid" style="grid-template-columns:repeat(4,1fr);gap:10px;margin:12px 0">
        <div class="card pad" style="box-shadow:none"><div class="small muted">حصص متوقعة</div><b class="mono">${data.sessions_expected}</b></div>
        <div class="card pad" style="box-shadow:none"><div class="small muted">حضر</div><b class="mono" style="color:var(--green)">${data.attended}</b></div>
        <div class="card pad" style="box-shadow:none"><div class="small muted">غاب</div><b class="mono" style="color:var(--red)">${data.absent}</b></div>
        <div class="card pad" style="box-shadow:none"><div class="small muted">بعذر</div><b class="mono">${data.excused}</b></div>
      </div>
      <div class="scroll-x" style="max-height:300px;overflow:auto"><table class="table">
        <thead><tr><th>التاريخ</th><th>الحالة</th><th>ملاحظة</th><th>سجّلها</th></tr></thead>
        <tbody>${recs || '<tr><td colspan="4" class="empty">مفيش تسجيلات الشهر ده</td></tr>'}</tbody></table></div>`;
  };
  draw();

  $('#attMonth').onchange = async (e) => {
    $('#attBody').innerHTML = '<div class="empty">جارٍ التحميل…</div>';
    try { data = await callRpc('student_attendance_report', { p_student: id, p_month: e.target.value }); draw(); }
    catch (err) { $('#attBody').innerHTML = `<div class="empty">${esc(err.message)}</div>`; }
  };
  $('#printAtt').onclick = () => printAttendanceReport(data);
  $('#waAtt').onclick = () => {
    const s = data.student;
    const link = waLink(s.parent_phone || s.phone, absenceText(data, `تقرير حضور ${monthLabel(data.month)} — ${(S.center && S.center.name) || ''}`));
    if (!link) return toast('مفيش رقم لولي الأمر', 'bad');
    window.open(link, '_blank');
  };
}

function printAttendanceReport(data) {
  if (!data) return;
  const map = { present: 'حاضر', absent: 'غائب', late: 'متأخر', excused: 'بعذر' };
  const rows = (data.records || []).map(r => `<tr><td>${esc(r.date)}</td><td>${map[r.status] || r.status}</td><td>${esc(r.note || '')}</td><td>${esc(r.recorded_by_name || '')}</td></tr>`).join('');
  const logo = `<img src="${esc(logoURL())}" style="height:44px">`;
  const pc = (S.settings && S.settings.primary_color) || '#0B1B33';
  const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>حضور ${esc(data.student.name)}</title>
  <style>
    body{font-family:'Cairo',Arial,sans-serif;padding:26px;color:#0F1B2D}
    .brand{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid ${pc};padding-bottom:10px;margin-bottom:14px}
    .logo{font-weight:800;font-size:18px;color:${pc}}
    .muted{color:#6B7A90;font-size:12px}
    h1{font-size:20px;margin:6px 0 2px}
    table{width:100%;border-collapse:collapse;margin-top:14px;font-size:13px}
    th,td{border:1px solid #E4EAF3;padding:8px;text-align:right}
    th{background:#F4F6FA}
    .sum{margin-top:16px;display:flex;gap:14px;font-size:13px}
    .sum div{background:#F4F6FA;border-radius:10px;padding:10px 14px}
  </style></head><body>
  <div class="brand"><div style="display:flex;align-items:center;gap:10px">${logo}<div class="logo">${esc((S.center && S.center.name) || '')}</div></div>
    <div class="muted">تقرير حضور — ${monthLabel(data.month)}</div></div>
  <h1>${esc(data.student.name)}</h1>
  <div class="muted">كود ${esc(data.student.code)} · ${esc((data.group && data.group.name) || 'بدون مجموعة')} · ولي الأمر ${esc(data.student.parent_phone || '—')}</div>
  <div class="sum"><div>حصص متوقعة: <b>${data.sessions_expected}</b></div>
    <div>حضر: <b>${data.attended}</b></div><div>غاب: <b>${data.absent}</b></div>
    <div>بعذر: <b>${data.excused}</b></div><div>النسبة: <b>${data.pct}%</b></div></div>
  <table><thead><tr><th>التاريخ</th><th>الحالة</th><th>ملاحظة</th><th>سجّلها</th></tr></thead>
  <tbody>${rows || '<tr><td colspan="4">مفيش تسجيلات</td></tr>'}</tbody></table>
  <p class="muted" style="margin-top:18px">${esc((S.center && S.center.phone) || '')}</p>
  </body></html>`;
  const w = window.open('', '_blank');
  if (!w) return toast('المتصفح منع نافذة الطباعة', 'bad');
  w.document.write(html); w.document.close();
  setTimeout(() => { try { w.focus(); w.print(); } catch (e) {} }, 400);
}

/* ---------- حساب دخول الطالب (بوابة الطالب) ---------- */
async function studentLogin(s) {
  if (!s) return;
  if (!s.user_id) {
    if (!s.phone) return toast('ضيف رقم موبايل للطالب الأول', 'bad');
    openModal('حساب دخول للطالب', `
      <p style="margin:0 0 10px">هيتعمل حساب للطالب <b>${esc(s.name)}</b> يدخل بيه بوابة الطالب على نفس الموقع.</p>
      <div class="small muted">رقم الدخول: <b class="mono">${esc(s.phone)}</b> — والباسورد هيظهر مرة واحدة بعد الإنشاء.</div>`,
      `<button class="btn" id="mkLogin">إنشاء الحساب</button><button class="btn ghost" data-act="close-modal">إلغاء</button>`);
    $('#mkLogin').onclick = async () => {
      const b = $('#mkLogin'); b.disabled = true; b.textContent = 'جارٍ الإنشاء…';
      try {
        const r = await callRpc('admin_create_student_login', { p_student: s.id });
        showCreds(s.name, r.login_phone, r.password);
      } catch (err) { b.disabled = false; b.textContent = 'إنشاء الحساب'; toast(err.message, 'bad'); }
    };
    return;
  }
  confirmDlg('إعادة تعيين باسورد', `تعمل باسورد جديد للطالب «${esc(s.name)}»؟ القديم بيبقى مش صالح على طول.`, 'إعادة تعيين', async () => {
    try {
      const r = await callRpc('admin_student_password', { p_student: s.id });
      showCreds(s.name, r.login_phone, r.password);
    } catch (err) { toast(err.message, 'bad'); }
  });
}
function showCreds(name, phone, pw) {
  openModal('بيانات دخول الطالب', `
    <p style="margin:0 0 10px">سلّم البيانات دي للطالب — الباسورد مش هيظهر تاني.</p>
    <div class="card pad" style="margin:0">
      <div class="small muted">الاسم</div><b>${esc(name)}</b>
      <div class="small muted" style="margin-top:8px">رقم الدخول</div><b class="mono">${esc(phone)}</b>
      <div class="small muted" style="margin-top:8px">الباسورد</div><b class="mono" style="font-size:18px">${esc(pw)}</b>
    </div>
    <div class="small muted" style="margin-top:10px">يدخل من نفس لينك الموقع ويختار «الدخول للموظفين والإدارة» — عادي، بيدخل برقمه.</div>`,
    `<button class="btn" data-act="close-modal">تم</button>`);
  if (window.__studentsReload) window.__studentsReload();
}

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
      <select class="input" id="stuStatus"><option value="active">النشطين</option><option value="all">الكل</option><option value="archived">المؤرشفين</option></select>
      <button class="btn ghost sm" id="exportBtn">تصدير</button>
    </div>
    <div class="card" id="stuWrap"><div class="empty">جارٍ التحميل…</div></div>`;

  let rows = [];
  async function load() {
    let query = sb.from('students').select('*').order('name');
    const st = $('#stuStatus').value;
    if (st === 'active') query = query.eq('active', true);
    if (st === 'archived') query = query.eq('active', false);
    rows = await q(query);
    render();
  }
  function filtered() {
    const term = ($('#stuSearch').value || '').trim().toLowerCase();
    const g = $('#stuGroup').value;
    return rows.filter(r => (!g || r.group_id === g) &&
      (!term || String(r.name).toLowerCase().includes(term) || String(r.code).includes(term) || String(r.phone || '').includes(term) || String(r.parent_phone || '').includes(term)));
  }
  function gname(id) { const g = S.groups.find(x => x.id === id); return g ? g.name : '—'; }

  function render() {
    const list = filtered();
    if (!list.length) { $('#stuWrap').innerHTML = `<div class="empty">مفيش طلاب مطابقين</div>`; return; }
    $('#stuWrap').innerHTML = `<div class="scroll-x"><table class="table">
      <thead><tr><th>الطالب</th><th>الكود</th><th>المجموعة</th><th class="hide-mobile">موبايل الطالب</th><th class="hide-mobile">ولي الأمر</th><th></th></tr></thead>
      <tbody>${list.map(s => `<tr data-id="${s.id}">
        <td><b>${esc(s.name)}</b>${s.active ? '' : ' <span class="chip red">مؤرشف</span>'}</td>
        <td><span class="code">${esc(s.code)}</span></td>
        <td>${esc(gname(s.group_id))}</td>
        <td class="hide-mobile mono">${esc(s.phone || '—')}</td>
        <td class="hide-mobile mono">${esc(s.parent_phone || '—')}</td>
        <td class="right nowrap"><button class="btn ghost sm" data-card="${s.id}">كارت</button>
          <button class="btn ghost sm" data-stmt="${s.id}">كشف حساب</button>
          ${isAdmin ? `<button class="btn ghost sm" data-edit="${s.id}">تعديل</button>` : ''}
          ${isOwner && s.active ? `<button class="btn danger sm" data-arch="${s.id}">أرشفة</button>` : ''}</td>
      </tr>`).join('')}</tbody></table></div>
      <div class="row small muted" style="padding:10px 16px;border-top:1px solid var(--line)">${list.length} طالب</div>`;
  }

  main.oninput = (e) => { if (e.target.id === 'stuSearch') render(); };
  main.onchange = (e) => { if (e.target.id === 'stuGroup' || e.target.id === 'stuStatus') load(); };
  main.onclick = (e) => {
    if (e.target.id === 'addStudent') { window.openStudentForm(); return; }
    if (e.target.id === 'importBtn') { window.openImport(); return; }
    if (e.target.id === 'exportBtn') { exportCsv(filtered()); return; }
    const cd = e.target.closest('[data-card]');
    if (cd) { openStudentCard(cd.dataset.card); return; }
    const stm = e.target.closest('[data-stmt]');
    if (stm) { openStatement(stm.dataset.stmt); return; }
    const ed = e.target.closest('[data-edit]');
    if (ed) { window.openStudentForm(rows.find(r => r.id === ed.dataset.edit)); return; }
    const ar = e.target.closest('[data-arch]');
    if (ar) {
      const s = rows.find(r => r.id === ar.dataset.arch);
      confirmDlg('أرشفة طالب', `أرشفة «${esc(s.name)}»؟ مش هيتم حذف بياناته، وهيفضل في السجل.`, 'أرشفة', async () => {
        const { error } = await sb.from('students').update({ active: false }).eq('id', s.id);
        if (error) return toast(error.message, 'bad');
        toast('تمت الأرشفة', 'ok'); await load();
      }, true);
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
  let st;
  try { st = await callRpc('student_statement', { p_student: id }); }
  catch (e) { return toast(e.message, 'bad'); }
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
          <div class="chip ${status === 'ساري' ? 'green' : 'red'}">${status}${st.coverage_until ? ' لحد ' + esc(st.coverage_until) : ''}</div>
        </div>
      </div>
      <div class="divider"></div>
      <div class="grid" style="grid-template-columns:repeat(3,1fr);gap:10px">
        <div class="card pad" style="box-shadow:none"><div class="small muted">إجمالي المدفوع</div><b class="mono" style="font-size:18px">${money(st.paid)}</b></div>
        <div class="card pad" style="box-shadow:none"><div class="small muted">المتوقع</div><b class="mono" style="font-size:18px">${money(st.expected)}</b></div>
        <div class="card pad" style="box-shadow:none"><div class="small muted">المتبقي</div><b class="mono" style="font-size:18px;color:${Number(st.remaining) ? 'var(--red)' : 'var(--green)'}">${money(st.remaining)}</b></div>
      </div>
      <div class="small muted" style="margin:8px 0 12px">الاشتراك الشهري ${money(g ? g.monthly_fee : 0)} ج.م · متوقع ${st.months_expected} شهر من تاريخ الاشتراك${Number(st.discounts) ? ' · إجمالي الخصومات ' + money(st.discounts) : ''}</div>
      <div class="scroll-x" style="max-height:280px;overflow:auto"><table class="table">
        <thead><tr><th>إيصال</th><th>الشهر</th><th>ساري لحد</th><th>المبلغ</th><th>المدفوع</th><th>استلمها</th><th>التاريخ</th><th></th></tr></thead>
        <tbody>${rows || '<tr><td colspan="8" class="empty">مفيش دفعات</td></tr>'}</tbody>
      </table></div>
    </div>
  `, `<button class="btn" id="printStmt">طباعة / PDF</button>
      <button class="btn gold" id="waStmt">إرسال واتساب</button>
      <button class="btn ghost" data-act="close-modal">إغلاق</button>`, { wide: true });

  $('#printStmt').onclick = () => printStatement(st);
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
  <div class="brand"><div class="logo">${esc(S.center.name)}</div><div class="muted">كشف حساب طالب — ${new Date().toLocaleDateString('ar-EG')}</div></div>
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

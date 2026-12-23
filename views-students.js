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
        <td class="right nowrap">${isAdmin ? `<button class="btn ghost sm" data-edit="${s.id}">تعديل</button>` : ''}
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

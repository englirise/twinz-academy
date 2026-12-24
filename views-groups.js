/* Twinz Academy — views: المجموعات */

window.VIEWS.groups = async function (main) {
  const isAdmin = S.me.role === 'owner' || S.me.role === 'secretary';
  const isOwner = S.me.role === 'owner';
  const counts = {};
  const studs = await q(sb.from('students').select('group_id').eq('active', true));
  studs.forEach(s => { if (s.group_id) counts[s.group_id] = (counts[s.group_id] || 0) + 1; });

  const subj = (id) => S.subjects.find(x => x.id === id);
  const teacher = (id) => S.teachers.find(x => x.id === id);

  main.innerHTML = `
    <div class="page-head"><div class="grow"><h1>المجموعات</h1><p>${S.groups.filter(g => g.active).length} مجموعة نشطة</p></div>
      ${isAdmin ? `<button class="btn sm" id="addGroup">+ إضافة مجموعة</button>` : ''}</div>
    <div class="gcards">
      ${S.groups.map(g => {
        const sj = subj(g.subject_id), t = teacher(g.teacher_id);
        const dayLabels = (g.days || []).map(d => (DAYS.find(x => x[0] === d) || [d, d])[1]);
        return `<div class="card gcard" data-gid="${g.id}">
          <div class="top">
            <div style="flex:1;min-width:0">
              <h3>${esc(g.name)}</h3>
              <div class="row tight" style="margin-top:6px">
                ${sj ? `<span class="chip" style="background:${esc(sj.color)}18;color:${esc(sj.color)}">${esc(sj.name)}</span>` : ''}
                ${g.active ? '' : '<span class="chip red">موقوفة</span>'}
              </div>
            </div>
            <div class="right"><div class="fee">${money(g.monthly_fee)}<span> ج.م/شهر</span></div></div>
          </div>
          <div class="dots">${dayLabels.length ? dayLabels.map(d => `<span class="daydot">${esc(d)}</span>`).join('') : '<span class="muted small">مفيش مواعيد</span>'}
            ${g.time ? `<span class="daydot" style="background:var(--gold-soft);color:#8A6410">${esc(g.time)}</span>` : ''}</div>
          <div class="row small muted" style="justify-content:space-between;border-top:1px solid var(--line);padding-top:10px">
            <span>👨‍🏫 ${esc(t ? t.name : 'بدون مدرس')}</span>
            <span>👥 ${counts[g.id] || 0}${g.capacity ? ' / ' + g.capacity : ''} طالب</span>
          </div>
          ${isAdmin ? `<div class="row" style="gap:8px">
            <button class="btn ghost sm" data-editg="${g.id}">تعديل المجموعة</button>
            <button class="btn ghost sm" data-printcards="${g.id}">طباعة الكروت</button></div>` : ''}
        </div>`;
      }).join('') || '<div class="card pad empty">مفيش مجموعات لسه</div>'}
    </div>`;

  main.onclick = (e) => {
    if (e.target.id === 'addGroup') { openGroupForm(); return; }
    const ed = e.target.closest('[data-editg]');
    if (ed) openGroupForm(S.groups.find(g => g.id === ed.dataset.editg));
    const pc = e.target.closest('[data-printcards]');
    if (pc) printGroupCards(pc.dataset.printcards);
  };
};

function openGroupForm(group) {
  const g = group || null;
  const isOwner = S.me.role === 'owner';
  const days = new Set(g ? (g.days || []) : []);
  openModal(g ? 'تعديل مجموعة' : 'مجموعة جديدة', `
    <div class="field"><label>اسم المجموعة *</label><input class="input" id="g_name" value="${esc(g ? g.name : '')}" placeholder="مثال: تالتة ثانوي - السبت والثلاثاء"></div>
    <div class="row" style="gap:12px">
      <div class="field" style="flex:1"><label>المادة</label><select class="input" id="g_subject"><option value="">بدون مادة</option>
        ${S.subjects.map(s => `<option value="${s.id}" ${g && g.subject_id === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>
      <div class="field" style="flex:1"><label>المدرس (اختياري)</label>
        <input class="input" id="g_teacher" list="teachersList" autocomplete="off" placeholder="اكتب اسم المدرس أو اختار من القايمة"
          value="${esc(g && g.teacher_id ? ((S.teachers.find(t => t.id === g.teacher_id) || {}).name || '') : '')}">
        <datalist id="teachersList">${S.teachers.map(t => `<option value="${esc(t.name)}"></option>`).join('')}</datalist>
        <div class="small muted" style="margin-top:4px">لو الاسم مش موجود، هيتعمل مدرس جديد بنفس الاسم. سيبها فاضية لو مفيش مدرس لسه.</div>
      </div>
    </div>
    ${(S.branches || []).length ? `<div class="field"><label>الفرع</label><select class="input" id="g_branch"><option value="">بدون فرع</option>
      ${S.branches.map(b => `<option value="${b.id}" ${g && g.branch_id === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></div>` : ''}
    <div class="field"><label>أيام الحصة</label>
      <div class="row tight" id="g_days">${DAYS.map(([k, v]) => `<button type="button" class="chip ${days.has(k) ? 'gold' : ''}" data-day="${k}" style="cursor:pointer;padding:7px 12px">${v}</button>`).join('')}</div>
    </div>
    <div class="row" style="gap:12px">
      <div class="field" style="flex:1"><label>ميعاد الحصة</label><input class="input" id="g_time" value="${esc(g ? (g.time || '') : '')}" placeholder="4:00 م"></div>
      <div class="field" style="flex:1"><label>سعر الاشتراك الشهري (ج.م)</label>
        <input class="input" id="g_fee" inputmode="numeric" value="${g ? g.monthly_fee : (S.settings.default_fee || 0)}" ${isOwner ? '' : 'disabled title="تعديل السعر للمالك فقط"'}>
      </div>
    </div>
    <div class="row" style="gap:12px">
      <div class="field" style="flex:1"><label>السعة (اختياري)</label><input class="input" id="g_cap" inputmode="numeric" value="${g && g.capacity ? g.capacity : ''}"></div>
      <div class="field" style="flex:1"><label>الحالة</label><select class="input" id="g_active">
        <option value="1" ${!g || g.active ? 'selected' : ''}>نشطة</option><option value="0" ${g && !g.active ? 'selected' : ''}>موقوفة</option></select></div>
    </div>
    ${isOwner ? '' : '<div class="small muted">تعديل السعر متاح للمالك بس — أي محاولة تعديل بتترفض وبتتسجل.</div>'}
  `, `<button class="btn" id="saveGroup">حفظ</button><button class="btn ghost" data-act="close-modal">إلغاء</button>`);

  $('#g_days').onclick = (e) => {
    const b = e.target.closest('[data-day]');
    if (!b) return;
    const k = b.dataset.day;
    if (days.has(k)) { days.delete(k); b.classList.remove('gold'); } else { days.add(k); b.classList.add('gold'); }
  };

  $('#saveGroup').onclick = async () => {
    // المدرس: اسم موجود أو اسم جديد يتعمل على طول
    let teacherId = null;
    const tname = $('#g_teacher').value.trim();
    if (tname) {
      const found = S.teachers.find(t => t.name.trim() === tname) || S.teachers.find(t => t.id === tname);
      if (found) teacherId = found.id;
      else {
        const ins = await sb.from('teachers').insert({ center_id: S.me.center_id, name: tname });
        if (ins.error) return toast('تعذر إضافة المدرس: ' + ins.error.message, 'bad');
        await loadRefs();
        const made = S.teachers.find(t => t.name.trim() === tname);
        teacherId = made ? made.id : null;
        if (made) toast('اتضاف مدرس جديد: ' + made.name, 'ok');
      }
    }
    const payload = {
      center_id: S.me.center_id,
      name: $('#g_name').value.trim(),
      subject_id: $('#g_subject').value || null,
      teacher_id: teacherId,
      branch_id: ($('#g_branch') ? ($('#g_branch').value || null) : null),
      days: Array.from(days),
      time: $('#g_time').value.trim() || null,
      monthly_fee: Number($('#g_fee').value || 0),
      capacity: $('#g_cap').value ? Number($('#g_cap').value) : null,
      active: $('#g_active').value === '1'
    };
    if (!payload.name) return toast('اكتب اسم المجموعة', 'bad');
    let res;
    if (g) {
      if (!isOwner) delete payload.monthly_fee;
      res = await sb.from('groups').update(payload).eq('id', g.id);
    } else {
      res = await sb.from('groups').insert(payload);
    }
    if (res.error) return toast(res.error.message, 'bad');
    toast('تم الحفظ', 'ok');
    closeModal();
    await loadRefs();
    route();
  };
}

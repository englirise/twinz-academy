/* Twinz Academy — views: الرئيسية + الحضور */

function statCard(icon, cls, label, value, sub) {
  return `<div class="card stat">
    <div class="ico ${cls}">${ICONS[icon] || ''}</div>
    <div>
      <div class="lbl">${esc(label)}</div>
      <div class="val">${value}</div>
      ${sub ? `<div class="sub">${sub}</div>` : ''}
    </div>
  </div>`;
}

function todayGroups() {
  const idx = new Date().getDay();
  return S.groups.filter(g => g.active && (g.days || []).some(d => DAY_INDEX[d] === idx));
}

window.VIEWS.home = async function (main) {
  const d = await callRpc('owner_dashboard', { p_date: todayISO() });
  const isOwner = S.me.role === 'owner';
  const isTeacher = S.me.role === 'teacher';
  const tg = todayGroups();

  const stats = [];
  if (isOwner || S.me.role === 'secretary') {
    stats.push(statCard('money', 'i-green', 'دخل النهاردة', money(d.income_today) + ' <span class="small muted">ج.م</span>', `${d.receipts_today || 0} إيصال`));
    if (isOwner) stats.push(statCard('cash', 'i-red', 'مصروف النهاردة', money(d.expenses_today) + ' <span class="small muted">ج.م</span>', ''));
    stats.push(statCard('attendance', 'i-blue', 'حضور النهاردة', `${d.present_today || 0} <span class="small muted">من ${d.marked_today || 0}</span>`, `غياب ${d.absent_today || 0}`));
    stats.push(statCard('students', 'i-navy', 'إجمالي الطلاب', money(d.students), `${d.groups || 0} مجموعة`));
    stats.push(statCard('money', 'i-warn', 'متأخرات الشهر', money(d.overdue_amount) + ' <span class="small muted">ج.م</span>', `${d.overdue_count || 0} طالب`));
    stats.push(statCard('attendance', 'i-warn', 'اشتراكات هتنتهي', String(d.expiring_count || 0), `خلال ${d.warning_days || 7} يوم`));
    stats.push(statCard('attendance', 'i-warn', 'اشتراكات منتهية', String(d.expired_count || 0), 'محتاجة تجديد'));
    if (isOwner) stats.push(statCard('cash', 'i-gold', 'فرق الخزنة النهاردة', money(d.cash_diff_today) + ' <span class="small muted">ج.م</span>', `${d.cash_closed_today || 0} تقفيل`));
  } else {
    stats.push(statCard('students', 'i-navy', 'طلابي', money(d.students), `${d.groups || 0} مجموعة`));
    stats.push(statCard('attendance', 'i-blue', 'حضور النهاردة', `${d.present_today || 0} <span class="small muted">من ${d.marked_today || 0}</span>`, `غياب ${d.absent_today || 0}`));
  }

  main.innerHTML = `
    <div class="page-head">
      <div class="grow">
        <h1>أهلاً، ${esc((S.me.full_name || '').replace(/^(أ\.|د\.|م\.|أستاذ|دكتور|مهندس)\s*/,'') || S.me.full_name || '')}</h1>
        <p>${dateLabel(todayISO())}</p>
      </div>
      ${isOwner && S.alerts ? `<button class="btn ghost sm" data-goto="log">🔔 ${S.alerts} تنبيه جديد</button>` : ''}
    </div>

    <div class="grid stats" style="margin-bottom:18px">${stats.join('')}</div>

    <div class="grid" style="grid-template-columns:1.4fr 1fr;align-items:start">
      <div class="card">
        <div class="card-head"><h2>حصص النهاردة</h2><div class="grow"></div><span class="chip">${tg.length} مجموعة</span></div>
        ${tg.length ? `<div class="list">${tg.map(g => {
          const teacher = S.teachers.find(t => t.id === g.teacher_id);
          return `<div class="li">
            <div class="ico i-gold" style="width:36px;height:36px;border-radius:11px;display:grid;place-items:center">${ICONS.groups}</div>
            <div style="flex:1;min-width:0">
              <div class="name">${esc(g.name)}</div>
              <div class="meta">${esc((teacher && teacher.name) || 'بدون مدرس')} · ${esc(g.time || '')}</div>
            </div>
            <button class="btn sm gold" data-att="${g.id}">تسجيل الحضور</button>
          </div>`;
        }).join('')}</div>` : `<div class="empty">مفيش حصص النهاردة</div>`}
      </div>

      <div class="card">
        <div class="card-head"><h2>إجراءات سريعة</h2></div>
        <div class="list">
          <div class="li click" data-goto="attendance"><div class="name">تسجيل حضور بالكود</div><div class="spacer"></div><span class="muted">›</span></div>
          ${(isOwner || S.me.role === 'secretary') ? `<div class="li click" data-goto="money"><div class="name">تحصيل شهر</div><div class="spacer"></div><span class="muted">›</span></div>` : ''}
          <div class="li click" data-add-student><div class="name">إضافة طالب</div><div class="spacer"></div><span class="muted">›</span></div>
          ${(isOwner || S.me.role === 'secretary') ? `<div class="li click" data-goto="cash"><div class="name">تقفيل الخزنة</div><div class="spacer"></div><span class="muted">›</span></div>` : ''}
        </div>
      </div>
    </div>

    ${(isOwner || S.me.role === 'secretary') ? `<div class="card" style="margin-top:18px">
      <div class="card-head"><h2>اشتراكات محتاجة تجديد</h2><div class="grow"></div><button class="btn ghost sm" data-goto="money">التحصيل</button></div>
      <div id="expiringList"><div class="empty">جارٍ التحميل…</div></div>
    </div>` : ''}

    ${isOwner ? `<div class="card" style="margin-top:18px">
      <div class="card-head"><h2>آخر التنبيهات</h2><div class="grow"></div><button class="btn ghost sm" data-goto="log">كل السجل</button></div>
      <div id="homeAlerts"><div class="empty">جارٍ التحميل…</div></div>
    </div>` : ''}
  `;

  main.onclick = (e) => {
    const g = e.target.closest('[data-goto]');
    if (g) { go(g.dataset.goto); return; }
    const a = e.target.closest('[data-att]');
    if (a) { go('attendance', { id: a.dataset.att }); return; }
    const ps = e.target.closest('[data-paystudent]');
    if (ps) { go('money'); return; }
    if (e.target.closest('[data-add-student]')) { go('students'); setTimeout(() => window.openStudentForm && window.openStudentForm(), 300); }
  };

  if ((isOwner || S.me.role === 'secretary') && $('#expiringList')) {
    try {
      const [studs, live] = await Promise.all([
        q(sb.from('students').select('id,name,code,group_id,phone,parent_phone').eq('active', true).order('name')),
        q(sb.from('payments').select('student_id,covers_until').eq('voided', false))
      ]);
      const cov = {};
      live.forEach(x => { if (x.covers_until && (!cov[x.student_id] || x.covers_until > cov[x.student_id])) cov[x.student_id] = x.covers_until; });
      const warn = new Date(Date.now() + Number(d.warning_days || 7) * 864e5).toISOString().slice(0, 10);
      const today = todayISO();
      const due = studs.filter(s => !cov[s.id] || cov[s.id] <= warn)
        .sort((a, b) => String(cov[a.id] || '').localeCompare(String(cov[b.id] || '')));
      $('#expiringList').innerHTML = due.length ? `<div class="list">${due.slice(0, 8).map(s => {
        const c = cov[s.id];
        const expired = !c || c < today;
        return `<div class="li">
          <div style="flex:1;min-width:0"><div class="name">${esc(s.name)} <span class="code">${esc(s.code)}</span></div>
            <div class="meta">${esc((S.groups.find(g => g.id === s.group_id) || {}).name || 'بدون مجموعة')}</div></div>
          <span class="chip ${expired ? 'red' : 'gold'}">${expired ? 'منتهي' : 'لحد ' + esc(c)}</span>
          <button class="btn sm gold" data-paystudent="${s.id}">تحصيل</button>
        </div>`;
      }).join('')}</div>${due.length > 8 ? `<div class="small muted" style="padding:8px 16px">و${due.length - 8} غيرهم</div>` : ''}`
        : `<div class="empty">كل الاشتراكات سارية</div>`;
    } catch (e) { $('#expiringList').innerHTML = '<div class="empty">تعذر التحميل</div>'; }
  }

  if (isOwner) {
    try {
      const rows = await q(sb.from('alerts').select('*').order('created_at', { ascending: false }).limit(4));
      $('#homeAlerts').innerHTML = rows.length ? `<div class="list">${rows.map(a => `
        <div class="li"><div style="flex:1;min-width:0">
          <div class="name">${esc(a.title)}</div>
          <div class="meta">${esc(a.body || '')}</div>
        </div><div class="meta nowrap">${timeLabel(a.created_at)}</div></div>`).join('')}</div>`
        : `<div class="empty">مفيش تنبيهات — كل حاجة تمام</div>`;
    } catch (e) { $('#homeAlerts').innerHTML = '<div class="empty">تعذر تحميل التنبيهات</div>'; }
  }
};

/* ================= الحضور ================= */
window.VIEWS.attendance = async function (main, params) {
  const isTeacher = S.me.role === 'teacher';
  const date = S.cache.attDate || todayISO();
  const groupId = params.id || S.cache.attGroup || (isTeacher && S.groups[0] ? S.groups[0].id : '');
  S.cache.attDate = date; S.cache.attGroup = groupId;

  const groups = S.groups.filter(g => g.active);
  main.innerHTML = `
    <div class="page-head"><div class="grow"><h1>الحضور</h1><p>سجّل الحضور بالكود أو بالاسم</p></div>
      <button class="btn ghost sm" id="absReport">تقرير الغياب</button></div>
    <div class="card">
      <div class="att-toolbar">
        <div><label class="small muted" style="font-weight:700">التاريخ</label>
          <input type="date" class="input" id="attDate" value="${date}"></div>
        <div><label class="small muted" style="font-weight:700">المجموعة</label>
          <select class="input" id="attGroup">
            <option value="">كل المجموعات</option>
            ${groups.map(g => `<option value="${g.id}" ${g.id === groupId ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}
          </select></div>
      </div>
      <div class="codebox">
        <input class="input" id="codeInput" placeholder="اكتب كود الطالب ثم Enter" inputmode="numeric" autocomplete="off">
        <button class="btn" id="codeGo">حضور</button>
      </div>
      <div id="attSummary" class="row" style="padding:12px 18px;border-bottom:1px solid var(--line)"></div>
      <div id="attList"><div class="empty">جارٍ التحميل…</div></div>
    </div>`;

  let students = [], attMap = {};

  async function load() {
    const [studs, att] = await Promise.all([
      q(sb.from('students').select('id,name,code,group_id,phone,parent_phone,active').eq('active', true).order('name')),
      q(sb.from('attendance').select('*').eq('session_date', date))
    ]);
    students = studs.filter(s => !groupId || s.group_id === groupId);
    attMap = {};
    att.forEach(a => { attMap[a.student_id] = a; });
    render();
  }

  function render() {
    const marked = students.filter(s => attMap[s.id]);
    const present = marked.filter(s => ['present','late'].includes(attMap[s.id].status)).length;
    const absent = marked.filter(s => attMap[s.id].status === 'absent').length;
    $('#attSummary').innerHTML = `
      <span class="chip green">حاضر ${present}</span>
      <span class="chip red">غائب ${absent}</span>
      <span class="chip">لم يسجل ${students.length - marked.length}</span>
      <span class="spacer"></span><span class="small muted">${students.length} طالب</span>`;

    if (!students.length) {
      $('#attList').innerHTML = `<div class="empty">مفيش طلاب في المجموعة دي</div>`;
      return;
    }
    $('#attList').innerHTML = students.map(s => {
      const a = attMap[s.id];
      const st = a ? a.status : '';
      return `<div class="stu-att" data-sid="${s.id}">
        <div class="nm"><b>${esc(s.name)}</b><span>كود ${esc(s.code)}</span></div>
        <div class="seg">
          <button data-st="present" class="${st === 'present' ? 'on p' : ''}">حاضر</button>
          <button data-st="late" class="${st === 'late' ? 'on l' : ''}">متأخر</button>
          <button data-st="absent" class="${st === 'absent' ? 'on a' : ''}">غائب</button>
          <button data-st="excused" class="${st === 'excused' ? 'on e' : ''}">بعذر</button>
        </div>
      </div>`;
    }).join('');
  }

  async function mark(studentId, status) {
    const s = students.find(x => x.id === studentId);
    if (!s) return;
    const row = {
      center_id: S.me.center_id, student_id: s.id, group_id: s.group_id,
      session_date: date, status, recorded_by: S.me.id
    };
    const { error } = await sb.from('attendance').upsert(row, { onConflict: 'student_id,session_date' });
    if (error) { toast('تعذر الحفظ: ' + error.message, 'bad'); return; }
    attMap[s.id] = { ...(attMap[s.id] || {}), ...row };
    render();
  }

  main.onclick = async (e) => {
    const b = e.target.closest('[data-st]');
    if (b) { const host = b.closest('[data-sid]'); await mark(host.dataset.sid, b.dataset.st); return; }
    if (e.target.id === 'codeGo') { submitCode(); return; }
    if (e.target.id === 'absReport') { openAbsenceReport(groupId); return; }
  };
  main.onchange = async (e) => {
    if (e.target.id === 'attDate') { S.cache.attDate = e.target.value; go('attendance', { id: groupId }); }
    if (e.target.id === 'attGroup') { S.cache.attGroup = e.target.value; go('attendance', { id: e.target.value }); }
  };
  const codeEl = $('#codeInput');
  if (codeEl) {
    codeEl.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); submitCode(); } });
    if (!('ontouchstart' in window)) codeEl.focus();
  }
  function submitCode() {
    const input = $('#codeInput');
    const code = (input.value || '').trim();
    if (!code) return;
    const s = students.find(x => String(x.code) === code) || students.find(x => String(x.code).endsWith(code));
    if (!s) { toast('مفيش طالب بالكود ده في المجموعة', 'bad'); input.select(); return; }
    mark(s.id, 'present').then(() => { toast('تم حضور ' + s.name, 'ok'); input.value = ''; input.focus(); });
  }

  await load();
};

async function openAbsenceReport(groupId) {
  const from = new Date(Date.now() - 29 * 864e5);
  const fromISO = from.toISOString().slice(0, 10);
  openModal('تقرير الغياب — آخر ٣٠ يوم', `<div id="absBody"><div class="empty">جارٍ التحميل…</div></div>`, '', { wide: true });
  try {
    let studsQ = sb.from('students').select('id,name,code,group_id').eq('active', true).order('name');
    if (groupId) studsQ = studsQ.eq('group_id', groupId);
    const [studs, att] = await Promise.all([
      q(studsQ),
      q(sb.from('attendance').select('student_id,status,session_date').gte('session_date', fromISO).eq('status', 'absent'))
    ]);
    const counts = {};
    att.forEach(a => { counts[a.student_id] = (counts[a.student_id] || 0) + 1; });
    const rows = studs.map(s => ({ ...s, abs: counts[s.id] || 0 })).sort((a, b) => b.abs - a.abs);
    const total = rows.filter(r => r.abs > 0).length;
    $('#absBody').innerHTML = `
      <div class="info" style="margin-bottom:12px">${total} طالب غابوا مرة على الأقل من ${fromISO} لحد النهاردة.</div>
      <div class="scroll-x"><table class="table">
        <thead><tr><th>الطالب</th><th>الكود</th><th>عدد الغياب</th></tr></thead>
        <tbody>${rows.map(r => `<tr><td>${esc(r.name)}</td><td><span class="code">${esc(r.code)}</span></td>
          <td>${r.abs ? `<span class="chip red">${r.abs}</span>` : '<span class="chip green">0</span>'}</td></tr>`).join('')}</tbody>
      </table></div>`;
  } catch (e) {
    $('#absBody').innerHTML = `<div class="warn">تعذر تحميل التقرير: ${esc(e.message)}</div>`;
  }
}

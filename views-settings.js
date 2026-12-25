/* Twinz Academy — views: الإعدادات + السجل */

window.VIEWS.settings = async function (main) {
  const tab = S.cache.setTab || 'center';
  S.cache.setTab = tab;
  const tabs = [['center', 'السنتر'], ['subjects', 'المواد'], ['teachers', 'المدرسين'], ['staff', 'الإداريون'], ['months', 'الأشهر والأسعار'], ['ops', 'المصروفات والغياب'], ['branches', 'الفروع']];

  main.innerHTML = `
    <div class="page-head"><div class="grow"><h1>الإعدادات</h1><p>كل حاجة تتظبط من هنا — مدرسين، مواد، أسعار، حسابات</p></div></div>
    <div class="tabs" id="setTabs" style="margin-bottom:16px">${tabs.map(([k, v]) => `<button class="${k === tab ? 'on' : ''}" data-tab="${k}">${v}</button>`).join('')}</div>
    <div id="setBody"><div class="empty">جارٍ التحميل…</div></div>`;

  main.onclick = async (e) => {
    const t = e.target.closest('[data-tab]');
    if (t) { S.cache.setTab = t.dataset.tab; route(); return; }
    if (e.target.id === 'saveCenter') { await saveCenter(); return; }
    if (e.target.id === 'saveOps') { await saveOps(); return; }
    if (e.target.id === 'goSettle') { location.hash = '#/settle'; return; }
    if (e.target.id === 'addBranch') { branchForm(); return; }
    const eb = e.target.closest('[data-editbranch]');
    if (eb) { branchForm(S.branches.find(b => b.id === eb.dataset.editbranch)); return; }
    if (e.target.id === 'addCat') { addCategory(); return; }
    const dc = e.target.closest('[data-delcat]');
    if (dc) { await delCategory(Number(dc.dataset.delcat)); return; }
    if (e.target.id === 'logoPick') { $('#logoFile').click(); return; }
    if (e.target.id === 'iconPick') { $('#iconFile').click(); return; }
    if (e.target.id === 'iconClear') { await saveAppIcon(null); return; }
    if (e.target.id === 'iconDown') { downloadIcons(); return; }
    if (e.target.id === 'notifSave') { await notifSave(); return; }
    if (e.target.dataset.linkcode) { await genLinkCode(e.target.dataset.linkcode); return; }
    if (e.target.dataset.unlink) { await unlinkParent(e.target.dataset.unlink); return; }
    if (e.target.id === 'notifTest') { await notifTest(); return; }
    if (e.target.id === 'backupNow') { await backupNow(); return; }
    if (e.target.dataset.bkdl) { await backupDownload(e.target.dataset.bkdl); return; }
    if (e.target.id === 'logoClear') { S.cache.logoNew = ''; renderLogoBox(); return; }
    if (e.target.id === 'addSubject') { addSubject(); return; }
    if (e.target.id === 'addTeacher') { teacherForm(); return; }
    if (e.target.id === 'addStaff') { staffForm(); return; }
    if (e.target.id === 'saveFee') { await saveFee(); return; }
    if (e.target.id === 'addMonth') { await addMonth(); return; }
    const ds = e.target.closest('[data-delsubj]');
    if (ds) { await delSubject(ds.dataset.delsubj); return; }
    const et = e.target.closest('[data-editteacher]');
    if (et) { teacherForm(S.teachers.find(x => x.id === et.dataset.editteacher)); return; }
    const rp = e.target.closest('[data-resetpw]');
    if (rp) { changePassword(rp.dataset.resetpw, rp.dataset.name); return; }
    const dl = e.target.closest('[data-del-staff]');
    if (dl) { deleteStaff(dl.dataset.delStaff, dl.dataset.name); return; }
    const ag = e.target.closest('[data-groups]');
    if (ag) { const p = (await q(sb.from('profiles').select('*').eq('id', ag.dataset.groups)))[0]; if (p) assignGroups(p); return; }
    const lg = e.target.closest('[data-log]');
    if (lg) { staffLog(lg.dataset.log, lg.dataset.name); return; }
    const st = e.target.closest('[data-toggle-staff]');
    if (st) { await toggleStaff(st.dataset.toggleStaff, st.dataset.active === '1'); return; }
    const dm = e.target.closest('[data-delmonth]');
    if (dm) { await delMonth(dm.dataset.delmonth); return; }
  };

  const body = $('#setBody');

  if (tab === 'center') {
    const c = S.center || {};
    const st = S.settings || {};
    body.innerHTML = `<div class="card pad" style="max-width:680px">
      <div class="field"><label>اسم السنتر</label><input class="input" id="c_name" value="${esc(c.name || '')}"></div>
      <div class="row" style="gap:12px">
        <div class="field" style="flex:1"><label>تليفون السنتر</label><input class="input mono" id="c_phone" value="${esc(c.phone || '')}"></div>
        <div class="field" style="flex:1"><label>العنوان</label><input class="input" id="c_address" value="${esc(c.address || '')}"></div>
      </div>
      <div class="divider"></div>
      <b>شعار السنتر</b>
      <div class="small muted" style="margin:4px 0 8px">الشعار بيظهر في كارت الطالب والتقارير المطبوعة. صورة مربعة أفضل.</div>
      <div id="logoBox"></div>
      <input type="file" id="logoFile" accept="image/*" class="hidden">
      <div class="divider"></div>
      <b>أيقونة التطبيق</b>
      <div class="small muted" style="margin:4px 0 8px">أيقونة الموبايل اللي بتظهر على شاشة الجهاز. بنقصّها مربعة ونسيب هامش أمان، وبتتحدّث فورًا في المتصفح.</div>
      <div id="iconBox"></div>
      <input type="file" id="iconFile" accept="image/*" class="hidden">
      <div class="small muted" style="margin-top:8px">عشان الأيقونة تظهر على التطبيق المثبّت على الموبايل، نزّل المقاسات وابعتها ليا وأنشرها في الريبو.</div>
      <div class="divider"></div>
      <b>النسخ الاحتياطية</b>
      <div class="small muted" style="margin:4px 0 8px">نسخة كاملة من كل بيانات السنتر بتتعمل تلقائيًا كل يوم 3 الفجر، وبنحتفظ بآخر 30 يوم. تقدر تنزّل أي نسخة عندك.</div>
      <div id="backupBox"><div class="empty">جارٍ التحميل…</div></div>
      <div class="divider"></div>
      <b>الإشعارات</b>
      <div class="small muted" style="margin:4px 0 8px">النظام بيجهّز رسالة عربية لكل حدث، وبيبعتها لولي الأمر على تيليجرام لما يتربط. اختار اللي يهمك.</div>
      <div id="notifBox"><div class="empty">جارٍ التحميل…</div></div>
      <div class="divider"></div>
      <b>ألوان السنتر</b>
      <div class="row" style="gap:12px;margin-top:8px">
        <div class="field" style="flex:1"><label>اللون الأساسي</label><input type="color" class="input" id="c_primary" value="${esc(st.primary_color || '#0B1B33')}" style="height:44px;padding:4px"></div>
        <div class="field" style="flex:1"><label>لون التمييز</label><input type="color" class="input" id="c_accent" value="${esc(st.accent_color || '#D9A521')}" style="height:44px;padding:4px"></div>
      </div>
      <div class="field"><label>مقاس طباعة الكارت</label>
        <select class="input" id="c_cardsize">
          <option value="cr80" ${(st.card_size || 'cr80') === 'cr80' ? 'selected' : ''}>بطاقة CR80 (٨٥.٦ × ٥٤ مم) — كارت واحد في الصفحة</option>
          <option value="a4" ${st.card_size === 'a4' ? 'selected' : ''}>ورقة A4 — ٨ كروت في الصفحة</option>
        </select></div>
      <button class="btn" id="saveCenter">حفظ</button>
      <div class="divider"></div>
      <div class="small muted">الدخول للنظام برقم الموبايل + كلمة المرور. حسابات الموظفين بتتعمل من تاب «الحسابات».</div>
    </div>`;

    S.cache.logoNew = undefined;
    renderLogoBox();
    renderIconBox();
  loadBackups();
  loadNotifs();
  setTimeout(loadLinks, 250);
  setTimeout(loadLinks, 900);
  setTimeout(loadLinks, 2200);
  setTimeout(loadLinks, 4000);
    $('#iconFile').onchange = async (ev) => {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      try {
        const ic = await iconFromFile(f);
        const ok = await saveAppIcon(ic);
        if (ok) toast('الأيقونة اتحدّثت', 'ok');
      } catch (err) { toast('تعذر قراءة الصورة', 'bad'); }
    };
    $('#logoFile').onchange = async (ev) => {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      try { S.cache.logoNew = await shrinkImage(f, 320); renderLogoBox(); }
      catch (err) { toast('تعذر قراءة الصورة', 'bad'); }
    };
    $('#c_primary').oninput = (e) => { document.documentElement.style.setProperty('--navy', e.target.value); };
  }

  function currentLogo() {
    return S.cache.logoNew !== undefined ? S.cache.logoNew : ((S.settings && S.settings.logo) || '');
  }

  function currentIcon() { return (S.settings && S.settings.app_icon) || null; }



  const NOTIF_KINDS = { absent: 'غياب', late: 'تأخير', present: 'حضور', payment: 'دفعة', expiry: 'قرب انتهاء' };
  const NOTIF_STATUS = { queued: ['في الانتظار', ''], sent: ['اتبعت', 'green'], skipped: ['متخطى', 'gold'], failed: ['فشل', 'red'] };


  async function loadLinks() {
    const box = document.querySelectorAll('#linkBox');
    if (!box.length) return;
    return await loadLinksInner(box[box.length - 1]);
  }

  async function loadLinksInner(box) {
    let rows = [];
    try { rows = await callRpc('parent_links_list', {}); } catch (e) { rows = []; }
    if (!rows || !rows.length) {
      box.innerHTML = '<div class="empty">مفيش طلاب لسه</div>';
      return;
    }
    box.innerHTML = `<div class="scroll-x" style="max-height:240px;overflow:auto"><table class="table">
      <thead><tr><th>الطالب</th><th>ولي الأمر</th><th>الحالة</th><th>الكود</th><th></th></tr></thead>
      <tbody>${rows.map(r => `<tr>
        <td class="small"><b>${esc(r.name)}</b><div class="muted">${esc(r.code || '')}</div></td>
        <td class="small mono">${esc(r.parent_phone || '—')}</td>
        <td>${r.linked ? '<span class="chip green">مربوط</span>' : '<span class="chip">مش مربوط</span>'}</td>
        <td class="small mono">${r.link_code ? esc(r.link_code) : '—'}</td>
        <td class="right nowrap">
          <button class="btn ghost sm" data-linkcode="${r.student_id}">${r.link_code ? 'كود جديد' : 'كود'}</button>
          ${r.linked ? `<button class="btn danger sm" data-unlink="${r.student_id}">فك الربط</button>` : ''}
        </td></tr>`).join('')}</tbody></table></div>`;
  }

  async function genLinkCode(id) {
    try {
      const r = await callRpc('parent_link_code', { p_student: id });
      toast('الكود: ' + r.code, 'ok');
      try { if (navigator.clipboard) await navigator.clipboard.writeText(r.code); } catch (e) {}
    } catch (e) { toast(e.message, 'bad'); }
    await loadLinks();
  }

  async function unlinkParent(id) {
    try { await callRpc('parent_unlink', { p_student: id }); toast('اتفك', 'ok'); }
    catch (e) { toast(e.message, 'bad'); }
    await loadLinks();
  }

  async function loadNotifs() {
    const box = $('#notifBox');
    if (!box) return;
    let st = {}, rows = [];
    try { st = await callRpc('notif_settings_get', {}); } catch (e) { st = {}; }
    try { rows = await callRpc('notif_list', { p_limit: 30 }); } catch (e) { rows = []; }
    const chk = (id, label, on) => `<label class="row" style="gap:8px;align-items:center;padding:6px 0">
        <input type="checkbox" id="${id}" ${on ? 'checked' : ''} style="width:18px;height:18px">
        <span class="small">${label}</span></label>`;
    box.innerHTML = `
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:6px 18px">
        ${chk('n_absent', 'غياب الطالب', st.absent_on !== false)}
        ${chk('n_late', 'تأخير الطالب', st.late_on !== false)}
        ${chk('n_present', 'حضور الطالب', st.present_on === true)}
        ${chk('n_payment', 'استلام دفعة', st.payment_on !== false)}
        ${chk('n_expiry', 'اشتراك قرب ينتهي', st.expiry_on !== false)}
      </div>
      <div class="row" style="gap:10px;margin-top:10px;align-items:center;flex-wrap:wrap">
        <select class="input" id="n_channel" style="width:auto">
          <option value="telegram" ${st.channel !== 'whatsapp' ? 'selected' : ''}>تيليجرام</option>
          <option value="whatsapp" ${st.channel === 'whatsapp' ? 'selected' : ''}>واتساب (لسه مش مفعّل)</option>
        </select>
        <button class="btn sm" id="notifSave">حفظ</button>
        <button class="btn ghost sm" id="notifTest">تجربة إشعار</button>
      </div>
      <div class="small muted" style="margin-top:8px">محتاج توكن بوت تيليجرام من @BotFather، وكل ولي أمر يربط مرة واحدة بكود.</div>
      <div class="divider" style="margin-top:14px"></div>
      <div class="row" style="justify-content:space-between;align-items:center">
        <b>ربط أولياء الأمور</b>
        <a class="small" href="https://t.me/TwinzAcademyBot" target="_blank" rel="noopener">@TwinzAcademyBot</a>
      </div>
      <div class="small muted" style="margin:4px 0 8px">كل طالب له كود مرة واحدة. ولي الأمر يفتح البوت ويبعت الكود، وبكده يتربط ويستقبل الإشعارات.</div>
      <div id="linkBox"><div class="empty">جارٍ التحميل…</div></div>
      <div class="scroll-x" style="max-height:260px;overflow:auto;margin-top:12px">
        <table class="table"><thead><tr><th>الوقت</th><th>النوع</th><th>الطالب</th><th>الرسالة</th><th>الحالة</th></tr></thead>
        <tbody>${(rows || []).length ? rows.map(n => {
          const s2 = NOTIF_STATUS[n.status] || [n.status, ''];
          return `<tr>
            <td class="small nowrap">${esc(new Date(n.created_at).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))}</td>
            <td class="small">${esc(NOTIF_KINDS[n.kind] || n.kind)}</td>
            <td class="small">${esc(n.student || '—')}</td>
            <td class="small" style="max-width:280px">${esc(String(n.body || '').split('\n').slice(0, 2).join(' · '))}</td>
            <td>${s2[1] ? `<span class="chip ${s2[1]}">${s2[0]}</span>` : `<span class="chip">${s2[0]}</span>`}</td>
          </tr>`;
        }).join('') : '<tr><td colspan="5" class="empty">مفيش إشعارات لسه</td></tr>'}</tbody></table>
      </div>`;
  }

  async function notifSave() {
    const v = (id) => !!($('#' + id) && $('#' + id).checked);
    try {
      await callRpc('notif_settings_set', {
        p_absent: v('n_absent'), p_late: v('n_late'), p_present: v('n_present'),
        p_payment: v('n_payment'), p_expiry: v('n_expiry'),
        p_channel: ($('#n_channel') || {}).value || 'telegram'
      });
      toast('اتحفظت', 'ok');
    } catch (e) { toast(e.message, 'bad'); }
    await loadNotifs();
  }

  async function notifTest() {
    try { await callRpc('notif_test', {}); toast('اتجهّز إشعار تجربة', 'ok'); }
    catch (e) { toast(e.message, 'bad'); }
    await loadNotifs();
  }

  async function loadBackups() {
    const box = $('#backupBox');
    if (!box) return;
    let rows = [];
    try { rows = await callRpc('backup_list', {}); } catch (e) { rows = []; }
    if (!rows || !rows.length) {
      box.innerHTML = `<div class="empty">مفيش نسخ لسه — دوس «خد نسخة دلوقتي».</div>
        <button class="btn sm" id="backupNow" style="margin-top:8px">خد نسخة دلوقتي</button>`;
      return;
    }
    box.innerHTML = `<div class="scroll-x" style="max-height:240px;overflow:auto"><table class="table">
      <thead><tr><th>التاريخ</th><th>الحجم</th><th></th></tr></thead>
      <tbody>${rows.map(b => `<tr>
        <td class="small">${esc(new Date(b.created_at).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }))}</td>
        <td class="small mono">${(Number(b.bytes) / 1024).toFixed(0)} KB</td>
        <td class="right"><button class="btn ghost sm" data-bkdl="${b.id}">تنزيل</button></td>
      </tr>`).join('')}</tbody></table></div>
      <div class="row" style="margin-top:8px"><button class="btn sm" id="backupNow">خد نسخة دلوقتي</button>
      <span class="small muted">${rows.length} نسخة محفوظة</span></div>`;
  }

  async function backupNow() {
    const btn = $('#backupNow');
    if (btn) { btn.disabled = true; btn.textContent = 'بيتعمل…'; }
    try {
      const r = await callRpc('backup_run_now', {});
      toast('اتعملت نسخة ' + (r && r.bytes ? (Math.round(Number(r.bytes) / 1024) + ' KB') : ''), 'ok');
    } catch (e) { toast(e.message, 'bad'); }
    await loadBackups();
  }

  async function backupDownload(id) {
    try {
      const data = await callRpc('backup_get', { p_id: id });
      if (!data) return toast('النسخة مش موجودة', 'bad');
      const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'twinz-backup-' + String(id).slice(0, 8) + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast('بينزل…', 'ok');
    } catch (e) { toast(e.message, 'bad'); }
  }

  function renderIconBox() {
    const box = $('#iconBox');
    if (!box) return;
    const ic = currentIcon();
    box.innerHTML = `<div class="row" style="gap:12px;align-items:center">
      <img src="${esc(ic ? ic.i192 : 'icon-192.png')}" style="width:74px;height:74px;border-radius:18px;border:1px solid var(--line);background:#fff">
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <button class="btn sm" id="iconPick">اختيار أيقونة</button>
        ${ic ? `<button class="btn ghost sm" id="iconDown">تنزيل المقاسات</button><button class="btn ghost sm" id="iconClear">امسح الأيقونة</button>` : ''}
      </div>
    </div>`;
  }

  function iconFromFile(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => {
        const im = new Image();
        im.onload = () => {
          const side = Math.min(im.width, im.height);
          const sx = (im.width - side) / 2, sy = (im.height - side) / 2;
          const make = (px, pad) => {
            const cv = document.createElement('canvas');
            cv.width = px; cv.height = px;
            const cx = cv.getContext('2d');
            cx.fillStyle = '#0B1B33'; cx.fillRect(0, 0, px, px);
            const inner = Math.round(px * (1 - pad * 2));
            const off = Math.round((px - inner) / 2);
            cx.drawImage(im, sx, sy, side, side, off, off, inner, inner);
            return cv.toDataURL('image/png');
          };
          resolve({ i192: make(192, 0.03), i512: make(512, 0.03), m512: make(512, 0.14), at: new Date().toISOString() });
        };
        im.onerror = () => reject(new Error('image'));
        im.src = r.result;
      };
      r.onerror = () => reject(new Error('read'));
      r.readAsDataURL(file);
    });
  }

  async function saveAppIcon(ic) {
    const { error } = await sb.from('settings').upsert({ center_id: S.center.id, app_icon: ic }, { onConflict: 'center_id' });
    if (error) { toast(error.message, 'bad'); return false; }
    S.settings = { ...S.settings, app_icon: ic };
    if (typeof applyAppIcon === 'function') applyAppIcon();
    renderIconBox();
    return true;
  }

  function downloadIcons() {
    const ic = currentIcon();
    if (!ic) return;
    const save = (dataUrl, name) => {
      const a = document.createElement('a');
      a.href = dataUrl; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
    };
    save(ic.i192, 'icon-192.png');
    setTimeout(() => save(ic.i512, 'icon-512.png'), 400);
    setTimeout(() => save(ic.m512, 'icon-maskable-512.png'), 800);
    toast('نزّلنا المقاسات التلاتة', 'ok');
  }
  function renderLogoBox() {
    const box = $('#logoBox');
    if (!box) return;
    const logo = currentLogo();
    box.innerHTML = `<div class="row" style="gap:12px;align-items:center">
      <div style="width:74px;height:74px;border:1px dashed var(--line);border-radius:12px;display:grid;place-items:center;overflow:hidden;background:#fff">
        <img src="${esc(logo || 'logo.png')}" style="max-width:100%;max-height:100%">
      </div>
      <div class="row" style="gap:8px">
        <button class="btn sm" id="logoPick">اختيار صورة</button>
        ${logo ? `<button class="btn ghost sm" id="logoClear">شيل الشعار</button>` : '<span class="small muted">الشعار الافتراضي</span>'}
      </div>
    </div>`;
  }

  /* ضغط الصورة وتحويلها data URL */
  function shrinkImage(file, maxSide) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => {
        const im = new Image();
        im.onload = () => {
          const sc = Math.min(1, maxSide / Math.max(im.width, im.height));
          const w = Math.round(im.width * sc), h = Math.round(im.height * sc);
          const cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          const cx = cv.getContext('2d');
          cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h);
          cx.drawImage(im, 0, 0, w, h);
          resolve(cv.toDataURL('image/png'));
        };
        im.onerror = () => reject(new Error('image'));
        im.src = r.result;
      };
      r.onerror = () => reject(new Error('read'));
      r.readAsDataURL(file);
    });
  }

  if (tab === 'ops') {
    const st = S.settings || {};
    const cats = st.expense_categories || ['إيجار', 'كهربا', 'مرتبات', 'مستلزمات', 'غيرها'];
    body.innerHTML = `<div class="card pad" style="max-width:680px">
      <b>تصنيفات المصروف</b>
      <div class="small muted" style="margin:4px 0 10px">التصنيفات دي بتظهر في شاشة المصروف وفي تقرير الشهر.</div>
      <div class="row tight" id="catList" style="margin-bottom:10px">${cats.map((c, i) => `<span class="chip gold" style="padding:6px 10px">${esc(c)}
        <button data-delcat="${i}" style="border:none;background:none;cursor:pointer;color:#8A6410;font-weight:800">×</button></span>`).join('') || '<span class="muted small">مفيش تصنيفات</span>'}</div>
      <div class="row" style="gap:8px"><input class="input" id="newCat" placeholder="تصنيف جديد (مثال: مواصلات)" style="flex:1">
        <button class="btn sm" id="addCat">إضافة</button></div>
      <div class="divider"></div>
      <b>رسالة الغياب لولي الأمر</b>
      <div class="small muted" style="margin:4px 0 8px">دي الرسالة الجاهزة اللي بتتبعت واتساب من كشف حساب الطالب. لو سيبتها فاضية، النظام بيستخدم نص افتراضي.</div>
      <div class="field"><textarea class="input" id="absMsg" rows="4" placeholder="غيّبت النهاردة يا {student} — مجموعة {group}. كلمنا لو فيه عذر.">${esc(st.absence_message || '')}</textarea></div>
      <div class="small muted" style="margin-bottom:10px">المتغيرات: {student} اسم الطالب · {group} المجموعة · {center} اسم السنتر · {date} التاريخ</div>
      <div class="divider"></div>
      <b>نسبة المدرسين الافتراضية</b>
      <div class="small muted" style="margin:4px 0 8px">سيبها فاضية لو لسه محددتش. النسبة بتتظبط لكل مدرس على حدة من تاب «المدرسين».</div>
      <div class="field"><input class="input mono" id="tPct" inputmode="decimal" placeholder="فاضية" value="${st.teacher_commission_pct == null ? '' : st.teacher_commission_pct}"></div>
      <button class="btn" id="saveOps">حفظ</button>
    </div>`;
  }

  if (tab === 'subjects') {
    body.innerHTML = `<div class="card">
      <div class="card-head"><h2>المواد</h2><div class="grow"></div><button class="btn sm" id="addSubject">+ مادة</button></div>
      <div class="list">${S.subjects.map(s => `<div class="li">
        <span class="chip" style="background:${esc(s.color)}18;color:${esc(s.color)}">${esc(s.name)}</span>
        <div class="spacer"></div>
        <button class="btn danger sm" data-delsubj="${s.id}">حذف</button></div>`).join('') || '<div class="empty">مفيش مواد</div>'}</div>
    </div>`;
  }

  if (tab === 'teachers') {
    body.innerHTML = `<div class="card">
      <div class="card-head"><h2>المدرسين</h2><div class="grow"></div><button class="btn sm" id="addTeacher">+ مدرس</button></div>
      <div class="scroll-x"><table class="table"><thead><tr><th>المدرس</th><th>الموبايل</th><th>النسبة</th><th>المجموعات</th><th></th></tr></thead>
        <tbody>${S.teachers.map(t => `<tr>
          <td><b>${esc(t.name)}</b>${t.active ? '' : ' <span class="chip red">موقوف</span>'}</td>
          <td class="mono">${esc(t.phone || '—')}</td>
          <td>${Number(t.commission_pct || 0)}%</td>
          <td>${S.groups.filter(g => g.teacher_id === t.id).length}</td>
          <td class="right"><button class="btn ghost sm" data-editteacher="${t.id}">تعديل</button></td></tr>`).join('') || '<tr><td colspan="5" class="empty">مفيش مدرسين لسه</td></tr>'}</tbody></table></div>
      <div class="small muted" style="padding:10px 16px;border-top:1px solid var(--line);display:flex;gap:10px;align-items:center;flex-wrap:wrap">
        <span style="flex:1;min-width:180px">النسبة بتتحسب من الدفعات الفعلية — كشف النسب والتسوية الشهرية في شاشة «تسوية المدرسين».</span>
        <button class="btn ghost sm" id="goSettle">تسوية الشهر</button></div>
    </div>`;
  }

  if (tab === 'staff') {
    body.innerHTML = `<div class="card"><div class="card-head"><h2>الإداريون</h2><div class="grow"></div><button class="btn sm" id="addStaff">+ إداري</button></div>
      <div class="card pad" style="margin:0 16px 12px;background:#F6F8FC">
        <div class="small" style="line-height:1.9">
          <b>مدير</b> — كل حاجة: الطلاب، المجموعات، الأسعار، المصروفات، الإداريين، السجل.<br>
          <b>استقبال</b> — الطلاب والحضور والتحصيل بس. ممنوع عليه المجموعات والمصروفات والإعدادات وتغيير الإداريين.<br>
          <b>مدرس</b> — مجموعاته وطلابه وحضورهم ودرجاتهم بس، ومايشوفش بيانات مدرس تاني.
        </div>
        <div class="small muted" style="margin-top:8px">كل القيود دي متحققة في قاعدة البيانات (RLS) مش في الواجهة، وكل عملية بتتسجل باسم اللي عملها في السجل.</div>
      </div>
      <div id="staffList"><div class="empty">جارٍ التحميل…</div></div>
      <div class="small muted" style="padding:12px 16px;border-top:1px solid var(--line)">المالك بس هو اللي يغيّر باسورد أي حساب (يكتبه بنفسه أو يولّده)، والباسورد بيظهر له <b>مرة واحدة بس</b> بعد الحفظ — والتغيير متحقق في قاعدة البيانات، مش في الواجهة. السكرتير مايقدرش يحذف ولا يغيّر أسعار ولا يلغي دفعات، والمدرس بيشوف مجموعاته بس — كله متحقق في قاعدة البيانات.</div></div>`;
    const STAFF_ROLE = { owner: 'مدير', secretary: 'استقبال', teacher: 'مدرس', pending: 'بانتظار' };
    let staff = [];
    try { staff = await callRpc('staff_directory', {}); }
    catch (err) { staff = await q(sb.from('profiles').select('*').order('created_at')); }
    const myGroups = (p) => S.groups.filter(g => g.teacher_id && g.teacher_id === p.teacher_id);
    const roleChip = (p) => `<span class="chip ${p.role === 'owner' ? 'gold' : p.role === 'teacher' ? 'blue' : ''}">${STAFF_ROLE[p.role] || ROLE_LABEL[p.role] || p.role}</span>`;
    const lastSeen = (p) => p.last_action ? timeLabel(p.last_action) + ' · ' + (p.actions_30d || 0) + ' عملية' : '<span class="muted">مفيش نشاط</span>';
    const actBtns = (p) => `<button class="btn ghost sm" data-log="${p.id}" data-name="${esc(p.full_name)}">السجل</button>
          <button class="btn ghost sm" data-resetpw="${p.id}" data-name="${esc(p.full_name)}">تغيير الباسورد</button>
          ${p.role === 'teacher' ? `<button class="btn ghost sm" data-groups="${p.id}">المجموعات</button>` : ''}
          ${p.id === S.me.id ? '' : `<button class="btn ${p.active ? 'danger' : 'ghost'} sm" data-toggle-staff="${p.id}" data-active="${p.active ? 1 : 0}">${p.active ? 'إيقاف' : 'تفعيل'}</button>
          <button class="btn danger sm" data-del-staff="${p.id}" data-name="${esc(p.full_name)}">حذف</button>`}`;
    if (window.innerWidth < 760) {
      $('#staffList').innerHTML = `<div class="list" style="padding:8px 0">${staff.map(p => `
        <div class="card pad" style="margin:10px 12px">
          <div class="row" style="justify-content:space-between;align-items:flex-start">
            <div><b>${esc(p.full_name)}</b><div class="small muted mono">${esc(p.phone || '')}</div><div class="small muted">${lastSeen(p)}</div></div>
            <div style="text-align:left">${roleChip(p)}<div style="margin-top:6px">${p.active ? '<span class="chip green">نشط</span>' : '<span class="chip red">موقوف</span>'}</div></div>
          </div>
          ${p.role === 'teacher' ? `<div class="small muted" style="margin-top:8px">المجموعات: ${myGroups(p).length ? myGroups(p).map(g => esc(g.name)).join('، ') : 'مفيش'}</div>` : ''}
          <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px">${actBtns(p)}</div>
        </div>`).join('')}</div>`;
    } else {
      $('#staffList').innerHTML = `<div class="scroll-x"><table class="table">
      <thead><tr><th>الاسم</th><th>الموبايل</th><th>الدور</th><th>المجموعات</th><th>الحالة</th><th></th></tr></thead>
      <tbody>${staff.map(p => `<tr><td><b>${esc(p.full_name)}</b></td><td class="mono">${esc(p.phone || '')}<div class="small muted">${lastSeen(p)}</div></td>
        <td>${roleChip(p)}</td>
        <td class="small">${p.role === 'teacher' ? (myGroups(p).length ? myGroups(p).map(g => esc(g.name)).join('، ') : '<span class="muted">مفيش</span>') : '—'}</td>
        <td>${p.active ? '<span class="chip green">نشط</span>' : '<span class="chip red">موقوف</span>'}</td>
        <td class="right nowrap">${actBtns(p)}</td></tr>`).join('')}</tbody></table></div>`;
    }
  }

  if (tab === 'months') {
    const months = S.settings.months || [];
    body.innerHTML = `<div class="card pad" style="max-width:640px">
      <div class="field"><label>السعر الافتراضي للاشتراك الشهري (ج.م)</label>
        <input class="input mono" id="s_fee" inputmode="numeric" value="${S.settings.default_fee || 0}"></div>
      <div class="field"><label>التنبيه قبل انتهاء الاشتراك بكام يوم؟</label>
        <input class="input mono" id="s_warn" inputmode="numeric" value="${S.settings.expiry_warning_days == null ? 7 : S.settings.expiry_warning_days}"></div>
      <button class="btn sm" id="saveFee">حفظ</button>
      <div class="divider"></div>
      <div class="row" style="justify-content:space-between"><b>أشهر الاشتراك</b><button class="btn ghost sm" id="addMonth">+ شهر</button></div>
      <div class="row tight" style="margin-top:10px">${months.map(m => `<span class="chip gold" style="padding:6px 10px">${monthLabel(m)}
        <button data-delmonth="${m}" style="border:none;background:none;cursor:pointer;color:#8A6410;font-weight:800">×</button></span>`).join('') || '<span class="muted small">مفيش أشهر</span>'}</div>
    </div>`;
  }


  if (tab === 'branches') {
    const bs = S.branches || [];
    body.innerHTML = `<div class="card">
      <div class="card-head"><h2>الفروع</h2><div class="grow"></div><button class="btn sm" id="addBranch">+ فرع</button></div>
      <div class="list">${bs.map(b => `<div class="li">
        <div style="flex:1;min-width:0"><div class="name">${esc(b.name)} ${b.active ? '' : '<span class="chip red">موقوف</span>'}</div>
          <div class="meta">${esc(b.phone || 'بدون تليفون')}${b.address ? ' · ' + esc(b.address) : ''}</div></div>
        <button class="btn ghost sm" data-editbranch="${b.id}">تعديل</button></div>`).join('') || '<div class="empty">مفيش فروع — السنتر شغال على فرع واحد افتراضي</div>'}</div>
      <div class="small muted" style="padding:12px 16px;border-top:1px solid var(--line)">الفروع اختيارية: لو عندك فرع واحد سيبها فاضية وكل حاجة تفضل زي ما هي. لما تضيف فروع، اربط كل موظف ومجموعة بفرعه من شاشاتهم، وتقدر تفلتر التقارير بالفرع.</div>
    </div>`;
  }

  function branchForm(b) {
    openModal(b ? 'تعديل فرع' : 'فرع جديد', `
      <div class="field"><label>اسم الفرع *</label><input class="input" id="b_name" value="${esc(b ? b.name : '')}" placeholder="مثال: فرع المنصورة"></div>
      <div class="row" style="gap:12px">
        <div class="field" style="flex:1"><label>تليفون</label><input class="input mono" id="b_phone" value="${esc(b ? (b.phone || '') : '')}"></div>
        <div class="field" style="flex:1"><label>العنوان</label><input class="input" id="b_address" value="${esc(b ? (b.address || '') : '')}"></div>
      </div>
      ${b ? `<div class="field"><label>الحالة</label><select class="input" id="b_active">
        <option value="1" ${b.active ? 'selected' : ''}>نشط</option><option value="0" ${!b.active ? 'selected' : ''}>موقوف</option></select></div>` : ''}
    `, `<button class="btn" id="saveBranch">حفظ</button><button class="btn ghost" data-act="close-modal">إلغاء</button>`);
    $('#saveBranch').onclick = async () => {
      const payload = { center_id: S.me.center_id, name: $('#b_name').value.trim(), phone: $('#b_phone').value.trim() || null, address: $('#b_address').value.trim() || null };
      if (!payload.name) return toast('اكتب اسم الفرع', 'bad');
      if (b) payload.active = $('#b_active').value === '1';
      const res = b ? await sb.from('branches').update(payload).eq('id', b.id) : await sb.from('branches').insert(payload).select();
      if (res.error) return toast(res.error.message, 'bad');
      if (!b && res.data) S.branches = (S.branches || []).concat(res.data);
      else S.branches = (S.branches || []).map(x => x.id === b.id ? { ...x, ...payload } : x);
      closeModal(); toast('تم الحفظ', 'ok'); route();
    };
  }

  async function saveCenter() {
    const payload = { name: $('#c_name').value.trim(), phone: $('#c_phone').value.trim(), address: $('#c_address').value.trim() };
    if (!payload.name) return toast('اكتب اسم السنتر', 'bad');
    const { error } = await sb.from('centers').update(payload).eq('id', S.center.id);
    if (error) return toast(error.message, 'bad');
    S.center = { ...S.center, ...payload };
    const sp = {
      center_id: S.center.id,
      logo: currentLogo() || null,
      primary_color: $('#c_primary').value,
      accent_color: $('#c_accent').value,
      card_size: $('#c_cardsize').value
    };
    const r2 = await sb.from('settings').upsert(sp, { onConflict: 'center_id' });
    if (r2.error) return toast('السنتر اتحفظ بس الإعدادات لأ: ' + r2.error.message, 'bad');
    S.settings = { ...S.settings, ...sp };
    document.documentElement.style.setProperty('--navy', sp.primary_color);
    document.documentElement.style.setProperty('--gold', sp.accent_color);
    if (window.applyBrandLogo) applyBrandLogo();
    toast('تم الحفظ', 'ok'); renderShell();
  }

  async function saveOps() {
    const pct = $('#tPct').value.trim();
    const sp = {
      center_id: S.center.id,
      expense_categories: (S.settings.expense_categories || []).length ? S.settings.expense_categories : ['إيجار', 'كهربا', 'مرتبات', 'مستلزمات', 'غيرها'],
      absence_message: $('#absMsg').value.trim() || null,
      teacher_commission_pct: pct === '' ? null : Number(pct)
    };
    const r = await sb.from('settings').upsert(sp, { onConflict: 'center_id' });
    if (r.error) return toast(r.error.message, 'bad');
    S.settings = { ...S.settings, ...sp };
    toast('تم الحفظ', 'ok');
  }
  async function addCategory() {
    const v = ($('#newCat').value || '').trim();
    if (!v) return;
    const cats = (S.settings.expense_categories || ['إيجار', 'كهربا', 'مرتبات', 'مستلزمات', 'غيرها']).slice();
    if (cats.includes(v)) return toast('التصنيف موجود', 'bad');
    cats.push(v);
    const r = await sb.from('settings').upsert({ center_id: S.center.id, expense_categories: cats }, { onConflict: 'center_id' });
    if (r.error) return toast(r.error.message, 'bad');
    S.settings.expense_categories = cats; route();
  }
  async function delCategory(i) {
    const cats = (S.settings.expense_categories || []).slice();
    cats.splice(i, 1);
    const r = await sb.from('settings').upsert({ center_id: S.center.id, expense_categories: cats }, { onConflict: 'center_id' });
    if (r.error) return toast(r.error.message, 'bad');
    S.settings.expense_categories = cats; route();
  }
  function addSubject() {
    openModal('إضافة مادة', `<div class="field"><label>اسم المادة</label><input class="input" id="subj_name" placeholder="مثال: لغة فرنسية"></div>
      <div class="field"><label>اللون</label><input type="color" class="input" id="subj_color" value="#1D4ED8" style="height:44px;padding:4px"></div>`,
      `<button class="btn" id="saveSubj">حفظ</button><button class="btn ghost" data-act="close-modal">إلغاء</button>`);
    $('#saveSubj').onclick = async () => {
      const name = $('#subj_name').value.trim();
      if (!name) return toast('اكتب اسم المادة', 'bad');
      const { error } = await sb.from('subjects').insert({ center_id: S.me.center_id, name, color: $('#subj_color').value, sort_order: S.subjects.length + 1 });
      if (error) return toast(error.message, 'bad');
      closeModal(); await loadRefs(); route();
    };
  }
  async function delSubject(id) {
    confirmDlg('حذف مادة', 'حذف المادة؟ المجموعات المرتبطة بيها هتفضل موجودة بدون مادة.', 'حذف', async () => {
      const { error } = await sb.from('subjects').delete().eq('id', id);
      if (error) return toast(error.message, 'bad');
      await loadRefs(); route();
    }, true);
  }
  function teacherForm(t) {
    openModal(t ? 'تعديل مدرس' : 'إضافة مدرس', `
      <div class="field"><label>اسم المدرس *</label><input class="input" id="t_name" value="${esc(t ? t.name : '')}"></div>
      <div class="row" style="gap:12px">
        <div class="field" style="flex:1"><label>الموبايل</label><input class="input mono" id="t_phone" value="${esc(t ? t.phone : '')}"></div>
        <div class="field" style="flex:1"><label>نسبته %</label><input class="input mono" id="t_comm" inputmode="numeric" value="${t ? t.commission_pct : 0}"></div>
      </div>
      ${t ? `<div class="field"><label>الحالة</label><select class="input" id="t_active"><option value="1" ${t.active ? 'selected' : ''}>نشط</option><option value="0" ${!t.active ? 'selected' : ''}>موقوف</option></select></div>` : ''}
    `, `<button class="btn" id="saveTeacher">حفظ</button><button class="btn ghost" data-act="close-modal">إلغاء</button>`);
    $('#saveTeacher').onclick = async () => {
      const payload = { center_id: S.me.center_id, name: $('#t_name').value.trim(), phone: normPhone($('#t_phone').value) || null, commission_pct: Number($('#t_comm').value || 0) };
      if (!payload.name) return toast('اكتب اسم المدرس', 'bad');
      if (t) payload.active = $('#t_active').value === '1';
      const res = t ? await sb.from('teachers').update(payload).eq('id', t.id) : await sb.from('teachers').insert(payload);
      if (res.error) return toast(res.error.message, 'bad');
      closeModal(); await loadRefs(); route();
    };
  }
  async function staffLog(userId, name) {
    openModal('سجل ' + (name || 'الإداري'), '<div id="logBox"><div class="empty">جارٍ التحميل…</div></div>',
      '<button class="btn ghost" data-act="close-modal">إغلاق</button>');
    let rows = [];
    try { rows = await callRpc('staff_activity', { p_user: userId, p_limit: 60 }); }
    catch (e) { $('#logBox').innerHTML = `<div class="warn">${esc(e.message)}</div>`; return; }
    if (!rows.length) { $('#logBox').innerHTML = '<div class="empty">مفيش عمليات مسجّلة للحساب ده</div>'; return; }
    $('#logBox').innerHTML = `<div class="list">${rows.map(r => `
      <div class="li" style="align-items:flex-start">
        <div style="flex:1;min-width:0">
          <div style="font-weight:600">${esc(r.summary || r.action || '')}</div>
          <div class="small muted">${esc(r.action || '')}${r.table_name ? ' · ' + esc(r.table_name) : ''}</div>
        </div>
        <div class="small muted nowrap">${timeLabel(r.created_at)}<br>${dateLabel(String(r.created_at).slice(0,10))}</div>
      </div>`).join('')}</div>`;
  }

  function staffForm() {
    openModal('إضافة حساب موظف', `
      <div class="field"><label>الاسم *</label><input class="input" id="st_name"></div>
      <div class="row" style="gap:12px">
        <div class="field" style="flex:1"><label>الموبايل (للدخول) *</label><input class="input mono" id="st_phone" inputmode="numeric" placeholder="01xxxxxxxxx"></div>
        <div class="field" style="flex:1"><label>الدور</label><select class="input" id="st_role">
          <option value="secretary">استقبال</option><option value="teacher">مدرس</option><option value="owner">مدير</option></select></div>
      </div>
      ${(S.branches || []).length ? `<div class="field"><label>الفرع</label><select class="input" id="st_branch"><option value="">بدون فرع</option>
        ${S.branches.map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join('')}</select></div>` : ''}
      <div class="field" id="st_teacherWrap" style="display:none"><label>ربط بمدرس موجود (اختياري)</label><select class="input" id="st_teacher">
        <option value="">— إنشاء مدرس جديد بنفس الاسم —</option>${S.teachers.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select></div>
      <div class="field"><label>الباسورد (اختياري)</label><input class="input mono" id="st_pass" placeholder="سيبه فاضي والنظام هيولّد واحد" autocomplete="new-password"></div>
      <div class="info">لو سيبت الباسورد فاضي، النظام هيولّد واحد ويظهر لك مرة واحدة بعد الإنشاء — سلّمه للموظف وقتها.</div>
    `, `<button class="btn" id="saveStaff">إنشاء الحساب</button><button class="btn ghost" data-act="close-modal">إلغاء</button>`);
    $('#st_role').onchange = (e) => { $('#st_teacherWrap').style.display = e.target.value === 'teacher' ? '' : 'none'; };
    $('#saveStaff').onclick = async () => {
      const name = $('#st_name').value.trim(), phone = normPhone($('#st_phone').value);
      if (!name || !phone) return toast('كمّل البيانات', 'bad');
      try {
        const typedPw = ($('#st_pass') && $('#st_pass').value || '').trim();
        if (typedPw && typedPw.length < 6) return toast('الباسورد لازم 6 حروف على الأقل', 'bad');
        const r = await callRpc('admin_create_staff', {
          p_phone: phone, p_password: typedPw || null, p_full_name: name, p_role: $('#st_role').value,
          p_teacher_id: $('#st_teacher').value || null
        });
        if ($('#st_branch') && $('#st_branch').value && r.user_id) {
          await sb.from('profiles').update({ branch_id: $('#st_branch').value }).eq('id', r.user_id);
        }
        await loadRefs();
        if (typeof loadStaff === 'function') { try { await loadStaff(); } catch (e) {} }
        showPasswordOnce(name, phone, typedPw || r.password, 'تم إنشاء الحساب');
      } catch (e) { toast(e.message, 'bad'); }
    };
  }

  function showPasswordOnce(name, phone, pw, title) {
    openModal(title || 'بيانات الدخول', `
      <div class="info" style="margin-bottom:12px">سلّم البيانات دي للموظف دلوقتي — <b>الباسورد مش هيظهر تاني</b>.</div>
      <div class="kv" style="border-bottom:1px dashed var(--line)"><span>الاسم</span><b>${esc(name)}</b></div>
      <div class="kv" style="border-bottom:1px dashed var(--line)"><span>الموبايل</span><b class="mono">${esc(phone || '')}</b></div>
      <div class="kv"><span>الباسورد</span><b class="mono" style="font-size:20px;letter-spacing:1px">${esc(pw)}</b></div>
    `, `<button class="btn" id="copyPw">نسخ البيانات</button><button class="btn ghost" id="donePw">تم</button>`);
    $('#copyPw').onclick = () => {
      const txt = `توينز أكاديمي\nالموبايل: ${phone}\nالباسورد: ${pw}`;
      if (navigator.clipboard) navigator.clipboard.writeText(txt);
      toast('تم النسخ', 'ok');
    };
    $('#donePw').onclick = () => { closeModal(); route(); };
  }

  function changePassword(id, name) {
    openModal('تغيير الباسورد — ' + name, `
      <div class="info" style="margin-bottom:12px">اكتب الباسورد الجديد بإيدك، أو اضغط «توليد». الباسورد القديم هيبقى مش صالح على طول.</div>
      <div class="field"><label>الباسورد الجديد *</label>
        <div class="row" style="gap:8px;align-items:center">
          <input class="input mono" id="pw_new" type="password" autocomplete="new-password" style="flex:1" placeholder="8 حروف أو أرقام على الأقل">
          <button class="btn ghost sm" id="pw_eye" type="button">إظهار</button>
          <button class="btn ghost sm" id="pw_gen" type="button">توليد</button>
        </div>
      </div>
      <div class="field"><label>تأكيد الباسورد *</label><input class="input mono" id="pw_confirm" type="password" autocomplete="new-password"></div>
      <div class="small muted" id="pw_hint">الباسورد بيظهر للموظف مرة واحدة بعد الحفظ — انسخه وسلّمه له.</div>
    `, `<button class="btn" id="pw_save">حفظ الباسورد</button><button class="btn ghost" data-act="close-modal">إلغاء</button>`);
    const genPw = () => {
      const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
      let out = '';
      const arr = new Uint32Array(10);
      (window.crypto || {}).getRandomValues && window.crypto.getRandomValues(arr);
      for (let i = 0; i < 10; i++) out += chars[(arr[i] || Math.floor(Math.random() * 1e9)) % chars.length];
      return out;
    };
    $('#pw_eye').onclick = () => {
      const i = $('#pw_new');
      i.type = i.type === 'password' ? 'text' : 'password';
      $('#pw_eye').textContent = i.type === 'password' ? 'إظهار' : 'إخفاء';
    };
    $('#pw_gen').onclick = () => {
      const v = genPw();
      $('#pw_new').value = v; $('#pw_confirm').value = v;
      $('#pw_new').type = 'text'; $('#pw_eye').textContent = 'إخفاء';
      $('#pw_hint').textContent = 'الباسورد ده اتولّد دلوقتي — انسخه وسلّمه للموظف.';
    };
    $('#pw_save').onclick = async () => {
      const pw = $('#pw_new').value, cf = $('#pw_confirm').value;
      if (!pw || pw.length < 8) return toast('الباسورد لازم يكون 8 حروف أو أرقام على الأقل', 'bad');
      if (pw !== cf) return toast('التأكيد مش مطابق للباسورد', 'bad');
      const btn = $('#pw_save'); btn.disabled = true; btn.textContent = 'جارٍ الحفظ…';
      try {
        const r = await callRpc('admin_set_password', { p_user_id: id, p_password: pw });
        const p = (await q(sb.from('profiles').select('phone').eq('id', id)))[0] || {};
        showPasswordOnce(name, p.phone, r.password, 'تم تغيير الباسورد');
      } catch (e) {
        btn.disabled = false; btn.textContent = 'حفظ الباسورد';
        toast(e.message, 'bad');
      }
    };
  }

  async function deleteStaff(id, name) {
    confirmDlg('حذف حساب', `حذف حساب «${esc(name)}» نهائيًا؟ لو عليه سجلات مالية النظام هيرفض — أوقفه بدل كده.`, 'حذف', async () => {
      try { await callRpc('admin_delete_staff', { p_user_id: id }); toast('تم حذف الحساب', 'ok'); route(); }
      catch (e) { toast(e.message, 'bad'); }
    }, true);
  }

  function assignGroups(profile) {
    const tid = profile.teacher_id;
    openModal('مجموعات ' + profile.full_name, `
      <div class="info" style="margin-bottom:12px">علّم على المجموعات اللي بيشتغل عليها. لو المجموعة لمدرس تاني هتتنقل له.</div>
      ${S.groups.length ? S.groups.map(g => {
        const t = S.teachers.find(x => x.id === g.teacher_id);
        const mine = tid && g.teacher_id === tid;
        return `<label class="li click" style="cursor:pointer">
          <input type="checkbox" data-g="${g.id}" ${mine ? 'checked' : ''} style="width:18px;height:18px">
          <div style="flex:1"><div class="name">${esc(g.name)}</div>
          <div class="meta">${t ? 'المدرس الحالي: ' + esc(t.name) : 'بدون مدرس'}</div></div></label>`;
      }).join('') : '<div class="empty">مفيش مجموعات</div>'}
    `, `<button class="btn" id="saveGroups">حفظ</button><button class="btn ghost" data-act="close-modal">إلغاء</button>`);
    $('#saveGroups').onclick = async () => {
      if (!tid) return toast('الحساب ده مش مربوط بمدرس', 'bad');
      const boxes = $$('[data-g]');
      let changed = 0;
      for (const b of boxes) {
        const g = S.groups.find(x => x.id === b.dataset.g);
        const mine = g.teacher_id === tid;
        if (b.checked && !mine) { await sb.from('groups').update({ teacher_id: tid }).eq('id', g.id); changed++; }
        if (!b.checked && mine) { await sb.from('groups').update({ teacher_id: null }).eq('id', g.id); changed++; }
      }
      await loadRefs(); closeModal(); toast(changed ? 'تم تحديث المجموعات' : 'مفيش تغيير', 'ok'); route();
    };
  }

  async function toggleStaff(id, isActive) {
    const { error } = await sb.from('profiles').update({ active: !isActive }).eq('id', id);
    if (error) return toast(error.message, 'bad');
    toast(isActive ? 'تم إيقاف الحساب' : 'تم تفعيل الحساب', 'ok'); route();
  }
  async function saveFee() {
    const fee = Number($('#s_fee').value || 0);
    const warn = Math.max(0, Number($('#s_warn').value || 0));
    const { error } = await sb.from('settings').update({ default_fee: fee, expiry_warning_days: warn, updated_at: new Date().toISOString() }).eq('center_id', S.me.center_id);
    if (error) return toast(error.message, 'bad');
    S.settings.default_fee = fee; S.settings.expiry_warning_days = warn; toast('تم الحفظ', 'ok');
  }
  async function addMonth() {
    const v = prompt('اكتب الشهر بالصيغة YYYY-MM (مثال: 2027-01)');
    if (!v) return;
    if (!/^\d{4}-\d{2}$/.test(v.trim())) return toast('صيغة الشهر غلط', 'bad');
    const months = Array.from(new Set([...(S.settings.months || []), v.trim()])).sort();
    const { error } = await sb.from('settings').update({ months, updated_at: new Date().toISOString() }).eq('center_id', S.me.center_id);
    if (error) return toast(error.message, 'bad');
    S.settings.months = months; route();
  }
  async function delMonth(m) {
    const months = (S.settings.months || []).filter(x => x !== m);
    const { error } = await sb.from('settings').update({ months, updated_at: new Date().toISOString() }).eq('center_id', S.me.center_id);
    if (error) return toast(error.message, 'bad');
    S.settings.months = months; route();
  }
};

/* ================= السجل والتنبيهات ================= */
window.VIEWS.log = async function (main) {
  const tab = S.cache.logTab || 'alerts';
  S.cache.logTab = tab;
  main.innerHTML = `
    <div class="page-head"><div class="grow"><h1>السجل والتنبيهات</h1><p>مين عمل إيه وامتى — مفيش حاجة بتتمسح</p></div>
      ${tab === 'alerts' ? '<button class="btn ghost sm" id="readAll">تعليم الكل كمقروء</button>' : ''}</div>
    <div class="tabs" style="margin-bottom:16px">
      <button class="${tab === 'alerts' ? 'on' : ''}" data-logtab="alerts">التنبيهات ${S.alerts ? `<span class="chip red" style="margin-inline-start:6px">${S.alerts}</span>` : ''}</button>
      <button class="${tab === 'audit' ? 'on' : ''}" data-logtab="audit">سجل التدقيق</button>
    </div>
    <div id="logBody"><div class="empty">جارٍ التحميل…</div></div>`;

  main.onclick = async (e) => {
    const t = e.target.closest('[data-logtab]');
    if (t) { S.cache.logTab = t.dataset.logtab; route(); return; }
    if (e.target.id === 'readAll') { await callRpc('mark_alerts_read'); await refreshAlerts(); route(); }
  };

  const body = $('#logBody');
  if (tab === 'alerts') {
    const rows = await q(sb.from('alerts').select('*').order('created_at', { ascending: false }).limit(80));
    body.innerHTML = rows.length ? `<div class="card"><div class="list">${rows.map(a => `<div class="li">
      <div class="ico ${a.read_at ? 'i-navy' : 'i-gold'}" style="width:34px;height:34px;border-radius:11px;display:grid;place-items:center">${ICONS.log}</div>
      <div style="flex:1;min-width:0"><div class="name">${esc(a.title)} ${a.read_at ? '' : '<span class="chip gold">جديد</span>'}</div>
        <div class="meta">${esc(a.body || '')}</div></div>
      <div class="meta nowrap">${timeLabel(a.created_at)}</div></div>`).join('')}</div></div>`
      : '<div class="card"><div class="empty">مفيش تنبيهات</div></div>';
  } else {
    const rows = await q(sb.from('audit_log').select('*').order('created_at', { ascending: false }).limit(120));
    const tbl = { students: 'طالب', groups: 'مجموعة', payments: 'دفعة', attendance: 'حضور', teachers: 'مدرس', subjects: 'مادة', profiles: 'حساب', settings: 'إعدادات', expenses: 'مصروف', cash_sessions: 'خزنة', centers: 'السنتر' };
    const act = { insert: 'إضافة', update: 'تعديل', delete: 'حذف' };
    body.innerHTML = rows.length ? `<div class="card"><div class="scroll-x"><table class="table">
      <thead><tr><th>الوقت</th><th>الموظف</th><th>العملية</th><th>الجدول</th><th class="hide-mobile">التفاصيل</th></tr></thead>
      <tbody>${rows.map(r => {
        const after = r.after || {}, before = r.before || {};
        let detail = '';
        if (r.table_name === 'payments') detail = `إيصال ${after.receipt_no || ''} · ${money(after.paid)} ج.م`;
        else if (r.table_name === 'attendance') detail = `${after.status ? STATUS[after.status] || after.status : ''} · ${after.session_date || ''}`;
        else if (r.table_name === 'students') detail = after.name ? `${after.name}` : '';
        else if (r.table_name === 'groups') detail = `${after.name || ''}${before.monthly_fee != null && after.monthly_fee !== before.monthly_fee ? ` · سعر ${before.monthly_fee}→${after.monthly_fee}` : ''}`;
        else if (r.table_name === 'profiles') detail = after.full_name || '';
        else if (r.table_name === 'expenses') detail = `${after.title || ''} · ${money(after.amount)}`;
        else if (r.table_name === 'cash_sessions') detail = `فرق ${money(after.difference)}`;
        return `<tr><td class="small muted nowrap">${timeLabel(r.created_at)}<br>${new Date(r.created_at).toLocaleDateString('en-CA')}</td>
          <td><b>${esc(r.actor_name || 'النظام')}</b></td>
          <td><span class="chip ${r.action === 'delete' ? 'red' : r.action === 'insert' ? 'green' : ''}">${act[r.action] || r.action}</span></td>
          <td>${esc(tbl[r.table_name] || r.table_name)}</td>
          <td class="hide-mobile small">${esc(detail)}</td></tr>`;
      }).join('')}</tbody></table></div></div>`
      : '<div class="card"><div class="empty">السجل فاضي</div></div>';
  }
};

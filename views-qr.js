/* Twinz Academy — كروت QR + شاشة المسح */

function qrDataUrl(text, size = 240) {
  return new Promise((resolve) => {
    try {
      if (!window.qrcode) return resolve(null);
      const qr = window.qrcode(0, 'M');
      qr.addData(String(text));
      qr.make();
      const cells = Math.max(3, Math.round(size / (qr.getModuleCount() + 8)));
      resolve(qr.createDataURL(cells, cells * 4));
    } catch (e) { resolve(null); }
  });
}

async function openStudentCard(id) {
  const st = await q(sb.from('students').select('*, groups(name)').eq('id', id).limit(1));
  if (!st.length) return toast('الطالب غير موجود', 'bad');
  const s = st[0];
  const img = await qrDataUrl(s.code, 260);
  openModal('كارت الطالب — ' + s.name, `
    <div id="cardBox" style="background:#fff;border:1px solid var(--line);border-radius:18px;padding:20px;text-align:center">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid var(--navy);padding-bottom:10px;margin-bottom:14px">
        <b style="font-size:15px">${esc(S.center.name)}</b>
        <span class="small muted">${esc(S.center.phone || '')}</span>
      </div>
      <div style="font-size:20px;font-weight:800">${esc(s.name)}</div>
      <div class="small muted" style="margin-bottom:10px">${esc((s.groups && s.groups.name) || 'بدون مجموعة')}</div>
      ${img ? `<img src="${img}" width="200" height="200" alt="QR" style="border-radius:12px">` : '<div class="warn">تعذر توليد الـ QR</div>'}
      <div style="font-size:26px;font-weight:800;letter-spacing:3px;margin-top:8px" class="mono">${esc(s.code)}</div>
      <div class="small muted">امسح الكارت عند الدخول</div>
    </div>
  `, `<button class="btn" id="printCard">طباعة الكارت</button>
      <button class="btn ghost" id="dlCard">تحميل صورة</button>
      <button class="btn gold" id="waCard">إرسال واتساب</button>
      ${S.me.role === 'owner' ? `<button class="btn danger sm" id="newCode">كود جديد</button>` : ''}
      <button class="btn ghost" data-act="close-modal">إغلاق</button>`, { wide: true });

  $('#dlCard').onclick = () => {
    if (!img) return toast('مفيش صورة', 'bad');
    const a = document.createElement('a');
    a.href = img; a.download = `card-${s.code}.png`; a.click();
  };
  $('#printCard').onclick = () => {
    const w = window.open('', '_blank');
    if (!w) return toast('المتصفح منع نافذة الطباعة', 'bad');
    w.document.write(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>كارت ${esc(s.name)}</title>
      <style>body{font-family:Arial,sans-serif;display:flex;justify-content:center;padding:40px}
      .c{width:320px;border:2px solid #0B1B33;border-radius:18px;padding:22px;text-align:center}
      .h{display:flex;justify-content:space-between;border-bottom:2px solid #0B1B33;padding-bottom:8px;margin-bottom:14px;font-size:13px}
      .n{font-size:20px;font-weight:bold}.g{color:#6B7A90;font-size:12px;margin-bottom:10px}
      .k{font-size:26px;font-weight:bold;letter-spacing:4px;margin-top:8px}
      img{width:200px;height:200px}</style></head><body>
      <div class="c"><div class="h"><b>${esc(S.center.name)}</b><span>${esc(S.center.phone || '')}</span></div>
      <div class="n">${esc(s.name)}</div><div class="g">${esc((s.groups && s.groups.name) || '')}</div>
      ${img ? `<img src="${img}">` : ''}<div class="k">${esc(s.code)}</div></div>
      </body></html>`);
    w.document.close();
    setTimeout(() => { try { w.focus(); w.print(); } catch (e) {} }, 400);
  };
  $('#waCard').onclick = () => {
    const phone = String(s.parent_phone || s.phone || '').replace(/\D/g, '');
    const intl = phone.startsWith('0') ? '20' + phone.slice(1) : phone;
    const txt = `كارت ${S.center.name}\nالطالب: ${s.name}\nالكود: ${s.code}\nامسح الكارت عند الدخول — أو اكتب الكود عند الاستقبال.`;
    if (!phone) return toast('مفيش رقم لولي الأمر', 'bad');
    window.open('https://wa.me/' + intl + '?text=' + encodeURIComponent(txt), '_blank');
  };
  if ($('#newCode')) {
    $('#newCode').onclick = () => {
      confirmDlg('كود جديد', 'لو الكارت ضاع، نعمل كود جديد للطالب؟ الكارت القديم هيبقى مش صالح.', 'تغيير الكود', async () => {
        try {
          const r = await callRpc('admin_regenerate_code', { p_student: id });
          toast('الكود الجديد: ' + r.code, 'ok');
          closeModal();
          if (window.__studentsReload) window.__studentsReload();
        } catch (e) { toast(e.message, 'bad'); }
      }, true);
    };
  }
}

/* ================= شاشة المسح ================= */
window.VIEWS.scan = async function (main) {
  const isAdmin = S.me.role === 'owner' || S.me.role === 'secretary';
  main.innerHTML = `
    <div class="page-head"><div class="grow"><h1>مسح الحضور</h1><p>امسح كارت الطالب بالكاميرا أو اكتب الكود</p></div></div>
    <div class="grid" style="grid-template-columns:1fr 1fr;align-items:start">
      <div class="card">
        <div class="card-head"><h2>الكاميرا</h2><div class="grow"></div>
          <button class="btn sm" id="startCam">فتح الكاميرا</button>
          <button class="btn ghost sm hidden" id="stopCam">إيقاف</button></div>
        <div style="position:relative;background:#0B1B33;border-radius:0 0 18px 18px;overflow:hidden;min-height:260px;display:grid;place-items:center">
          <video id="cam" playsinline muted style="width:100%;display:none"></video>
          <div id="camHint" class="small" style="color:#9FB3D1;padding:24px;text-align:center">اضغط «فتح الكاميرا» ووجّه الموبايل على كارت الطالب</div>
        </div>
        <div class="codebox" style="border-top:1px solid var(--line);border-radius:0 0 18px 18px">
          <input class="input" id="scanCode" placeholder="أو اكتب الكود ثم Enter" inputmode="numeric" autocomplete="off">
          <button class="btn" id="scanGo">تسجيل</button>
        </div>
      </div>
      <div class="card">
        <div class="card-head"><h2>آخر العمليات</h2><div class="grow"></div><span class="chip" id="scanCount"></span></div>
        <div id="scanFeed"><div class="empty">مفيش عمليات لسه</div></div>
        ${isAdmin ? `<div class="card-head" style="border-top:1px solid var(--line)"><h2>سجل المسح النهاردة</h2><div class="grow"></div>
          <button class="btn ghost sm" id="reloadLog">تحديث</button></div>
          <div id="scanLog"><div class="empty">جارٍ التحميل…</div></div>` : ''}
      </div>
    </div>`;

  const feed = [];
  let stream = null, rafId = null, canvas = null, ctx = null, detector = null;

  function deviceLabel() {
    const ua = navigator.userAgent || '';
    const os = /Android/i.test(ua) ? 'أندرويد' : /iPhone|iPad/i.test(ua) ? 'آيفون' : /Windows/i.test(ua) ? 'ويندوز' : /Mac/i.test(ua) ? 'ماك' : 'جهاز';
    const br = /Chrome/i.test(ua) ? 'كروم' : /Safari/i.test(ua) ? 'سفاري' : /Firefox/i.test(ua) ? 'فايرفوكس' : '';
    return (os + ' ' + br).trim();
  }

  async function doScan(code) {
    const c = String(code || '').trim();
    if (!c) return;
    try {
      const r = await callRpc('scan_attendance', { p_code: c, p_device: deviceLabel(), p_group: S.cache.attGroup || null });
      pushResult(r);
      loadLog();
    } catch (e) { toast(e.message, 'bad'); }
  }

  function pushResult(r) {
    feed.unshift(r);
    const box = $('#scanFeed');
    const map = {
      ok: ['green', 'تم تسجيل الحضور'],
      duplicate: ['gold', 'مسح متكرر — مسجل قبل كده'],
      wrong_group: ['red', 'طالب من مجموعة تانية'],
      not_found: ['red', 'كود غير معروف'],
      inactive: ['red', 'طالب غير نشط']
    };
    const [cls, label] = map[r.status] || ['', r.status];
    const name = r.student ? r.student.name : ('كود ' + (r.code || ''));
    box.innerHTML = feed.slice(0, 20).map(x => {
      const [c2, l2] = map[x.status] || ['', x.status];
      return `<div class="li">
        <div style="flex:1;min-width:0"><div class="name">${esc(x.student ? x.student.name : 'كود ' + (x.code || ''))}</div>
          <div class="meta">${esc(l2)}${x.student ? ' · كود ' + esc(x.student.code) : ''}</div></div>
        <span class="chip ${c2}">${esc(x.time || '')}</span></div>`;
    }).join('');
    $('#scanCount').textContent = feed.length + ' عملية';
    if (r.status === 'ok') toast('حضور: ' + name, 'ok');
    else if (r.status === 'duplicate') toast('مسح متكرر: ' + name, '');
    else toast(label + ': ' + name, 'bad');
  }

  async function loadLog() {
    if (!isAdmin) return;
    try {
      const rows = await q(sb.from('scan_log').select('*, students(name,code)').order('created_at', { ascending: false }).limit(25));
      const map = { ok: ['green', 'حضور'], duplicate: ['gold', 'متكرر'], wrong_group: ['red', 'مجموعة غلط'], not_found: ['red', 'كود غير معروف'], inactive: ['red', 'غير نشط'] };
      $('#scanLog').innerHTML = rows.length ? `<div class="scroll-x"><table class="table">
        <thead><tr><th>الوقت</th><th>الطالب</th><th>الكود</th><th>الحالة</th><th>الجهاز</th><th>الموظف</th></tr></thead>
        <tbody>${rows.map(r => {
          const [c, l] = map[r.status] || ['', r.status];
          return `<tr><td class="small nowrap">${timeLabel(r.created_at)}</td>
            <td>${esc((r.students && r.students.name) || '—')}</td>
            <td><span class="code">${esc(r.code || '')}</span></td>
            <td><span class="chip ${c}">${l}</span></td>
            <td class="small muted">${esc(r.device || '')}</td>
            <td class="small">${esc(r.scanned_by_name || '')}</td></tr>`;
        }).join('')}</tbody></table></div>` : '<div class="empty">مفيش عمليات مسح النهاردة</div>';
    } catch (e) { $('#scanLog').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
  }

  async function startCamera() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      const v = $('#cam');
      v.srcObject = stream; v.style.display = 'block';
      await v.play();
      $('#camHint').style.display = 'none';
      $('#startCam').classList.add('hidden');
      $('#stopCam').classList.remove('hidden');
      canvas = document.createElement('canvas');
      ctx = canvas.getContext('2d', { willReadFrequently: true });
      if ('BarcodeDetector' in window) {
        try { detector = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { detector = null; }
      }
      loop();
    } catch (e) {
      $('#camHint').textContent = 'تعذر فتح الكاميرا (' + (e.name || e.message) + ') — استخدم كتابة الكود تحت.';
      toast('الكاميرا مش متاحة', 'bad');
    }
  }
  function stopCamera() {
    if (rafId) cancelAnimationFrame(rafId);
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = null;
    $('#cam').style.display = 'none';
    $('#camHint').style.display = 'block';
    $('#camHint').textContent = 'الكاميرا مقفولة';
    $('#startCam').classList.remove('hidden');
    $('#stopCam').classList.add('hidden');
  }
  let lastCode = '', lastAt = 0;
  async function loop() {
    const v = $('#cam');
    if (!stream || !v.videoWidth) { rafId = requestAnimationFrame(loop); return; }
    canvas.width = v.videoWidth; canvas.height = v.videoHeight;
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    let code = null;
    try {
      if (detector) {
        const codes = await detector.detect(canvas);
        if (codes && codes.length) code = codes[0].rawValue;
      } else if (window.jsQR) {
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const res = jsQR(img.data, img.width, img.height);
        if (res) code = res.data;
      }
    } catch (e) { /* ignore frame errors */ }
    if (code) {
      const now = Date.now();
      if (code !== lastCode || now - lastAt > 4000) {
        lastCode = code; lastAt = now;
        doScan(code);
        if (navigator.vibrate) navigator.vibrate(60);
      }
    }
    rafId = requestAnimationFrame(loop);
  }

  main.onclick = (e) => {
    if (e.target.id === 'startCam') { startCamera(); return; }
    if (e.target.id === 'stopCam') { stopCamera(); return; }
    if (e.target.id === 'scanGo') { doScan($('#scanCode').value); $('#scanCode').value = ''; return; }
    if (e.target.id === 'reloadLog') { loadLog(); return; }
  };
  const inp = $('#scanCode');
  if (inp) inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); doScan(inp.value); inp.value = ''; } });

  window.addEventListener('hashchange', () => stopCamera(), { once: true });
  loadLog();
};

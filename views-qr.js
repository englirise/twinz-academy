/* Twinz Academy — كروت الطلاب (QR + باركود Code128) + شاشة المسح */

/* ============================================================
   1) مولّد Code128-B (باركود خطي) — من غير أي مكتبة خارجية
   ============================================================ */
const CODE128_PATTERNS = [
"11011001100","11001101100","11001100110","10010011000","10010001100","10001001100","10011001000","10011000100","10001100100","11001001000",
"11001000100","11000100100","10110011100","10011011100","10011001110","10111001100","10011101100","10011100110","11001110010","11001011100",
"11001001110","11011100100","11001110100","11101101110","11101001100","11100101100","11100100110","11101100100","11100110100","11100110010",
"11011011000","11011000110","11000110110","10100011000","10001011000","10001000110","10110001000","10001101000","10001100010","11010001000",
"11000101000","11000100010","10110111000","10110001110","10001101110","10111011000","10111000110","10001110110","11101110110","11010001110",
"11000101110","11011101000","11011100010","11011101110","11101011000","11101000110","11100010110","11101101000","11101100010","11100011010",
"11101111010","11001000010","11110001010","10100110000","10100001100","10010110000","10010000110","10000101100","10000100110","10110010000",
"10110000100","10011010000","10011000010","10000110100","10000110010","11000010010","11001010000","11110111010","11000010100","10001111010",
"10100111100","10010111100","10010011110","10111100100","10011110100","10011110010","11110100100","11110010100","11110010010","11011011110",
"11011110110","11110110110","10101111000","10100011110","10001011110","10111101000","10111100010","11110101000","11110100010","10111011110",
"10111101110","11101011110","11110101110","11010000100","11010010000","11010011100","1100011101011"
];

/* بيرجّع سلسلة بتات '1'/'0' لكود Code128-B */
function code128Bits(text) {
  const t = String(text || '').replace(/[^\x20-\x7E]/g, '');
  if (!t) return '';
  const START_B = 104, STOP = 106;
  const codes = [START_B];
  for (const ch of t) codes.push(ch.charCodeAt(0) - 32);
  let sum = START_B;
  for (let i = 1; i < codes.length; i++) sum += codes[i] * i;
  codes.push(sum % 103);
  codes.push(STOP);
  return codes.map(c => CODE128_PATTERNS[c] || '').join('');
}

/* بيرسم الباركود على canvas */
function barcodeCanvas(text, opts = {}) {
  // JsBarcode هي المكتبة المعتمدة (بتطلع Code128 قياسي مقروء بكل الماسحات)
  if (window.JsBarcode) {
    try {
      const cv = document.createElement('canvas');
      window.JsBarcode(cv, String(text), {
        format: 'CODE128', displayValue: false, margin: 6,
        width: 2, height: (opts.height || 90)
      });
      return cv;
    } catch (e) { /* fallback */ }
  }
  const bits = code128Bits(text);
  const h = opts.height || 90;
  const quiet = 10;
  const moduleW = Math.max(1, Math.round((opts.width || 420) / (bits.length + quiet * 2)));
  const w = (bits.length + quiet * 2) * moduleW;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#000';
  let px = quiet * moduleW;
  for (const b of bits) {
    if (b === '1') x.fillRect(px, 0, moduleW, h);
    px += moduleW;
  }
  return c;
}
function barcodeDataUrl(text, opts = {}) {
  try { return barcodeCanvas(text, opts).toDataURL('image/png'); } catch (e) { return null; }
}

/* ============================================================
   2) QR
   ============================================================ */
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

/* ============================================================
   3) بيانات الكارت (لون/شعار/اسم السنتر من الإعدادات)
   ============================================================ */
function cardTheme() {
  const st = S.settings || {};
  return {
    primary: st.primary_color || '#0B1B33',
    accent: st.accent_color || '#D9A521',
    logo: st.logo || (window.logoURL ? window.logoURL() : null),
    name: (S.center && S.center.name) || 'السنتر',
    phone: (S.center && S.center.phone) || '',
    size: st.card_size || 'cr80'
  };
}

function cardBody(s, theme) {
  const t = theme || cardTheme();
  const group = (s.groups && s.groups.name) || s.group_name || 'بدون مجموعة';
  return `
  <div class="tcard" style="--pc:${esc(t.primary)};--ac:${esc(t.accent)}">
    <div class="tcard-top">
      ${t.logo ? `<img class="tcard-logo" src="${esc(t.logo)}" alt="">` : `<div class="tcard-mark">${esc(initials(t.name))}</div>`}
      <div class="tcard-cname">${esc(t.name)}</div>
    </div>
    <div class="tcard-mid">
      <div class="tcard-who">
        <div class="tcard-student">${esc(s.name)}</div>
        <div class="tcard-group">${esc(group)}</div>
        <div class="tcard-code mono">${esc(s.code)}</div>
      </div>
      <div class="tcard-qr" id="cardQr"></div>
    </div>
    <div class="tcard-bar" id="cardBar"></div>
  </div>`;
}

/* ============================================================
   4) كارت الطالب — عرض + طباعة + صورة
   ============================================================ */
async function openStudentCard(id) {
  const st = await q(sb.from('students').select('*, groups(name)').eq('id', id).limit(1));
  if (!st.length) return toast('الطالب غير موجود', 'bad');
  const s = st[0];
  const t = cardTheme();
  const img = await qrDataUrl(s.code, 420);
  const bar = barcodeDataUrl(s.code, { width: 520, height: 110 });

  openModal('كارت الطالب — ' + s.name, `
    <div class="card-stage">${cardBody(s, t)}</div>
    <div class="small muted" style="margin-top:12px">كارت بمقاس ${t.size === 'a4' ? 'A4 — 8 كروت في الصفحة' : 'CR80 (بطاقة ٨٥.٦ × ٥٤ مم)'} · QR + باركود Code128 بنفس الكود.</div>
  `, `<button class="btn" id="printCard">طباعة</button>
      <button class="btn gold" id="dlCard">تحميل صورة</button>
      <button class="btn ghost" id="waCard">إرسال واتساب</button>
      ${S.me.role === 'owner' ? `<button class="btn danger sm" id="newCode">كود جديد</button>` : ''}
      <button class="btn ghost" data-act="close-modal">إغلاق</button>`, { wide: true });

  // حط الصور جوه الكارت
  const qrBox = $('#cardQr'), barBox = $('#cardBar');
  if (qrBox) qrBox.innerHTML = img ? `<img src="${img}" alt="QR">` : '<div class="warn small">تعذر توليد QR</div>';
  if (barBox) barBox.innerHTML = bar ? `<img src="${bar}" alt="barcode">` : '';

  $('#dlCard').onclick = async () => {
    try {
      const url = await cardPngDataUrl(s, t);
      const a = document.createElement('a');
      a.href = url; a.download = `card-${s.code}.png`; a.click();
      toast('تم تحميل صورة الكارت', 'ok');
    } catch (e) { toast('تعذر توليد الصورة', 'bad'); }
  };
  $('#printCard').onclick = () => printCards([s]);
  $('#waCard').onclick = async () => {
    const phone = String(s.parent_phone || s.phone || '').replace(/\D/g, '');
    if (!phone) return toast('مفيش رقم لولي الأمر', 'bad');
    const intl = phone.startsWith('0') ? '20' + phone.slice(1) : phone;
    try {
      const url = await cardPngDataUrl(s, t);
      const blob = await (await fetch(url)).blob();
      const file = new File([blob], `card-${s.code}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text: `كارت ${s.name} — ${t.name}` });
        return;
      }
    } catch (e) { /* fallback */ }
    const txt = `كارت ${t.name}\nالطالب: ${s.name}\nالكود: ${s.code}\nامسح الكارت عند الدخول — أو اكتب الكود عند الاستقبال.`;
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

/* ---------- رسم الكارت كصورة PNG (٣٠٠ dpi) ---------- */
async function cardPngDataUrl(s, theme) {
  const t = theme || cardTheme();
  const W = 1011, H = 638;                      // CR80 @300dpi
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  try { await document.fonts.load('700 24px Cairo'); await document.fonts.load('400 20px Cairo'); } catch (e) {}

  const group = (s.groups && s.groups.name) || s.group_name || 'بدون مجموعة';
  x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, W, H);
  x.strokeStyle = t.primary; x.lineWidth = 8;
  x.strokeRect(4, 4, W - 8, H - 8);

  // شريط علوي
  const topH = 96;
  x.fillStyle = t.primary; x.fillRect(8, 8, W - 16, topH);
  let tx = W - 40;
  if (t.logo) {
    await new Promise((res) => {
      const im = new Image();
      im.onload = () => { try { const lh = 62, lw = im.width * (lh / im.height); x.drawImage(im, W - 36 - lw, 8 + (topH - lh) / 2, lw, lh); tx = W - 36 - lw - 18; } catch (e) {} res(); };
      im.onerror = () => res();
      im.src = t.logo;
    });
  }
  x.fillStyle = '#FFFFFF';
  x.textAlign = 'right'; x.textBaseline = 'middle';
  x.font = '700 40px Cairo, Arial';
  x.fillText(t.name, tx, 8 + topH / 2 + 2);

  // اسم الطالب + المجموعة + الكود
  const rightX = W - 40;
  x.fillStyle = '#0F1B2D'; x.textAlign = 'right';
  x.font = '700 54px Cairo, Arial';
  x.fillText(s.name, rightX, 190);
  x.fillStyle = '#6B7A90'; x.font = '400 32px Cairo, Arial';
  x.fillText(group, rightX, 248);

  // QR على الشمال
  const qrImg = await qrDataUrl(s.code, 600);
  const qrSize = 240;
  if (qrImg) {
    await new Promise((res) => {
      const im = new Image();
      im.onload = () => { try { x.drawImage(im, 40, 150, qrSize, qrSize); } catch (e) {} res(); };
      im.onerror = () => res();
      im.src = qrImg;
    });
  }

  // الكود بأرقام كبيرة
  x.fillStyle = t.primary; x.textAlign = 'right';
  x.font = '700 66px Cairo, monospace';
  x.fillText(String(s.code).split('').join(' '), rightX, 340);

  // الباركود تحت
  const barImg = barcodeDataUrl(s.code, { width: 700, height: 110 });
  if (barImg) {
    await new Promise((res) => {
      const im = new Image();
      im.onload = () => { try { x.drawImage(im, 60, H - 190, W - 120, 130); } catch (e) {} res(); };
      im.onerror = () => res();
      im.src = barImg;
    });
  }
  return c.toDataURL('image/png');
}

/* ---------- طباعة: CR80 مفردة أو A4 بـ 8 كروت ---------- */
async function printCards(students, opts = {}) {
  const t = cardTheme();
  const mode = opts.mode || t.size || 'cr80';
  const perPage = mode === 'a4' ? 8 : 1;
  const pages = [];
  for (let i = 0; i < students.length; i += perPage) pages.push(students.slice(i, i + perPage));

  const data = [];
  for (const s of students) {
    data.push({ s, qr: await qrDataUrl(s.code, 420), bar: barcodeDataUrl(s.code, { width: 520, height: 110 }) });
  }

  const cardHtml = (d) => {
    const s = d.s;
    const group = (s.groups && s.groups.name) || s.group_name || 'بدون مجموعة';
    return `<div class="tcard">
      <div class="tcard-top">${t.logo ? `<img class="tcard-logo" src="${esc(t.logo)}">` : ''}<div class="tcard-cname">${esc(t.name)}</div></div>
      <div class="tcard-mid">
        <div class="tcard-who"><div class="tcard-student">${esc(s.name)}</div><div class="tcard-group">${esc(group)}</div>
          <div class="tcard-code mono">${esc(String(s.code).split('').join(' '))}</div></div>
        <div class="tcard-qr">${d.qr ? `<img src="${d.qr}">` : ''}</div>
      </div>
      <div class="tcard-bar">${d.bar ? `<img src="${d.bar}">` : ''}</div>
    </div>`;
  };

  const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>كروت ${esc(t.name)}</title>
  <style>
    @page { size: ${mode === 'a4' ? 'A4' : '85.6mm 54mm'}; margin: ${mode === 'a4' ? '8mm' : '0'}; }
    *{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    body{font-family:'Cairo',Arial,sans-serif;margin:0;background:#fff}
    .sheet{display:grid;grid-template-columns:${mode === 'a4' ? 'repeat(2, 85.6mm)' : '85.6mm'};
      gap:${mode === 'a4' ? '5mm 5mm' : '0'};justify-content:center;page-break-after:always;padding:${mode === 'a4' ? '0' : '0'}}
    .sheet:last-child{page-break-after:auto}
    .tcard{width:85.6mm;height:54mm;border:0.5mm solid ${t.primary};border-radius:2.5mm;background:#fff;
      display:flex;flex-direction:column;overflow:hidden;color:#0F1B2D}
    .tcard-top{height:9mm;background:${t.primary};color:#fff;display:flex;align-items:center;gap:2mm;padding:0 3mm;flex:0 0 auto}
    .tcard-top img{height:7mm;max-width:18mm;object-fit:contain;background:#fff;border-radius:1.5mm;padding:.6mm}
    .tcard-cname{font-size:3.6mm;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .tcard-mid{flex:1 1 auto;display:flex;align-items:center;gap:2mm;padding:1.6mm 3mm 0}
    .tcard-who{flex:1 1 auto;min-width:0}
    .tcard-student{font-size:4.6mm;font-weight:700;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .tcard-group{font-size:3mm;color:#6B7A90;margin-top:0.6mm;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .tcard-code{font-size:6.4mm;font-weight:800;letter-spacing:0.5mm;color:${t.primary};margin-top:1.2mm;direction:ltr;text-align:right}
    .tcard-qr{flex:0 0 auto}
    .tcard-qr img{width:20mm;height:20mm;display:block}
    .tcard-bar{padding:0 3mm 1.8mm}
    .tcard-bar img{width:100%;height:9mm;object-fit:fill;display:block}
  </style></head><body>
  ${pages.map(pg => `<div class="sheet">${pg.map(s => cardHtml(data.find(d => d.s === s))).join('')}</div>`).join('')}
  </body></html>`;

  const w = window.open('', '_blank');
  if (!w) return toast('المتصفح منع نافذة الطباعة', 'bad');
  w.document.write(html);
  w.document.close();
  setTimeout(() => { try { w.focus(); w.print(); } catch (e) {} }, 500);
}

/* طباعة كروت مجموعة كاملة */
async function printGroupCards(groupId) {
  const g = S.groups.find(x => x.id === groupId);
  const studs = await q(sb.from('students').select('*, groups(name)').eq('group_id', groupId).eq('active', true).order('name'));
  if (!studs.length) return toast('مفيش طلاب في المجموعة دي', 'bad');
  printCards(studs);
  toast(`جاري تجهيز ${studs.length} كارت${g ? ' — ' + g.name : ''}`, 'ok');
}

/* ============================================================
   5) شاشة المسح — QR + باركود (كاميرا) + ماسح ليزر
   ============================================================ */
window.VIEWS.scan = async function (main) {
  const isAdmin = S.me.role === 'owner' || S.me.role === 'secretary';
  main.innerHTML = `
    <div class="page-head"><div class="grow"><h1>مسح الحضور</h1><p>امسح QR أو الباركود بالكاميرا، أو بالماسح الضوئي، أو اكتب الكود</p></div></div>
    <div class="grid" style="grid-template-columns:1fr 1fr;align-items:start">
      <div class="card">
        <div class="card-head"><h2>الكاميرا</h2><div class="grow"></div>
          <button class="btn sm" id="startCam">فتح الكاميرا</button>
          <button class="btn ghost sm hidden" id="stopCam">إيقاف</button></div>
        <div style="position:relative;background:#0B1B33;border-radius:0;overflow:hidden;min-height:260px;display:grid;place-items:center">
          <video id="cam" playsinline muted style="width:100%;display:none"></video>
          <div id="camHint" class="small" style="color:#9FB3D1;padding:24px;text-align:center">اضغط «فتح الكاميرا» ووجّه الموبايل على كارت الطالب (QR أو الباركود)</div>
        </div>
        <div class="codebox" style="border-top:1px solid var(--line);border-radius:0 0 18px 18px">
          <input class="input" id="scanCode" placeholder="اكتب الكود أو استخدم الماسح الضوئي ثم Enter" autocomplete="off">
          <button class="btn" id="scanGo">تسجيل</button>
        </div>
        <div class="small muted" style="padding:10px 16px;border-top:1px solid var(--line)">الماسح الضوئي (USB/بلوتوث) بيشتغل من غير أي إعداد — بيقرأ الكود ويكتبه هنا ويكمّل لوحده.</div>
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
  let stream = null, rafId = null, canvas = null, ctx = null, detector = null, zxReader = null, zxFormats = null;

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
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } });
      const v = $('#cam');
      v.srcObject = stream; v.style.display = 'block';
      await v.play();
      $('#camHint').style.display = 'none';
      $('#startCam').classList.add('hidden');
      $('#stopCam').classList.remove('hidden');
      canvas = document.createElement('canvas');
      ctx = canvas.getContext('2d', { willReadFrequently: true });

      // 1) ZXing — بيقرأ QR + Code128 + أنواع تانية
      if (window.ZXing && window.ZXing.MultiFormatReader) {
        try {
          const hints = new Map();
          hints.set(window.ZXing.DecodeHintType.POSSIBLE_FORMATS, [
            window.ZXing.BarcodeFormat.QR_CODE, window.ZXing.BarcodeFormat.CODE_128,
            window.ZXing.BarcodeFormat.CODE_39, window.ZXing.BarcodeFormat.EAN_13
          ]);
          hints.set(window.ZXing.DecodeHintType.TRY_HARDER, true);
          zxReader = new window.ZXing.MultiFormatReader();
          zxReader.setHints(hints);
          zxFormats = window.ZXing;
        } catch (e) { zxReader = null; }
      }
      // 2) BarcodeDetector (لو المتصفح بيدعمه)
      if (!zxReader && 'BarcodeDetector' in window) {
        try { detector = new window.BarcodeDetector({ formats: ['qr_code', 'code_128'] }); } catch (e) { detector = null; }
      }
      loop();
    } catch (e) {
      $('#camHint').textContent = 'تعذر فتح الكاميرا (' + (e.name || e.message) + ') — استخدم الماسح الضوئي أو اكتب الكود تحت.';
      toast('الكاميرا مش متاحة', 'bad');
    }
  }
  function stopCamera() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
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
    // نستخدم نسخة مصغّرة للقراءة الأسرع
    const dw = Math.min(900, v.videoWidth);
    const dh = Math.round(v.videoHeight * (dw / v.videoWidth));
    canvas.width = dw; canvas.height = dh;
    ctx.drawImage(v, 0, 0, dw, dh);
    let code = null;
    try {
      if (zxReader && zxFormats) {
        const img = ctx.getImageData(0, 0, dw, dh);
        const src = new zxFormats.RGBLuminanceSource(img.data, dw, dh);
        const bmp = new zxFormats.BinaryBitmap(new zxFormats.HybridBinarizer(src));
        try {
          const res = zxReader.decode(bmp);
          if (res) code = res.getText();
        } catch (e) { /* NotFound */ }
      } else if (detector) {
        const codes = await detector.detect(canvas);
        if (codes && codes.length) code = codes[0].rawValue;
      } else if (window.jsQR) {
        const img = ctx.getImageData(0, 0, dw, dh);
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

  /* ---- الماسح الضوئي الليزر: بيكتب الكود كأنه كيبورد + Enter ---- */
  let wedge = '', wedgeAt = 0;
  function onWedge(e) {
    const tag = (e.target && e.target.tagName) || '';
    if (e.target && e.target.id === 'scanCode') return;          // الحقل بيتعامل لوحده
    if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;                // مش بنسرق الكتابة من حقل تاني
    if (e.key === 'Enter') {
      if (wedge.length >= 2) { doScan(wedge); wedge = ''; }
      return;
    }
    if (e.key && e.key.length === 1 && /[0-9A-Za-z\-_]/.test(e.key)) {
      const now = Date.now();
      if (now - wedgeAt > 700) wedge = '';                        // كتابة بشرية بطيئة = مش ماسح
      wedgeAt = now;
      wedge += e.key;
    }
  }
  document.addEventListener('keydown', onWedge);

  main.onclick = (e) => {
    if (e.target.id === 'startCam') { startCamera(); return; }
    if (e.target.id === 'stopCam') { stopCamera(); return; }
    if (e.target.id === 'scanGo') { doScan($('#scanCode').value); $('#scanCode').value = ''; return; }
    if (e.target.id === 'reloadLog') { loadLog(); return; }
  };
  const inp = $('#scanCode');
  if (inp) inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); doScan(inp.value); inp.value = ''; } });

  const cleanup = () => { stopCamera(); document.removeEventListener('keydown', onWedge); };
  window.addEventListener('hashchange', cleanup, { once: true });
  loadLog();
};

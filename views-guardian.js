/* Twinz Academy — تقرير ولي الأمر الشهري (حضور + درجات + حساب في صفحة واحدة) */

(function () {
  const AR_M = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  const mLabel = (m) => { const [y, mm] = String(m).split('-'); return `${AR_M[Number(mm) - 1] || m} ${y}`; };
  const dLabel = (d) => { if (!d) return ''; const p = String(d).slice(0, 10).split('-'); return p.length === 3 ? `${p[2]}/${p[1]}` : String(d); };

  function monthsList() {
    const m = (S.settings && S.settings.months && S.settings.months.length) ? S.settings.months.slice().sort() : [monthKey()];
    if (!m.includes(monthKey())) m.push(monthKey());
    return m;
  }

  async function loadReport(studentId, month) {
    const out = { att: null, gr: null, st: null, err: null };
    const [a, g, s] = await Promise.all([
      callRpc('student_attendance_report', { p_student: studentId, p_month: month }).catch(e => ({ __err: e.message })),
      callRpc('student_grades', { p_student: studentId }).catch(e => ({ __err: e.message })),
      callRpc('student_statement', { p_student: studentId }).catch(e => ({ __err: e.message }))
    ]);
    out.att = a && !a.__err ? a : null;
    out.gr = g && !g.__err ? g : null;
    out.st = s && !s.__err ? s : null;
    out.err = (a && a.__err) || (s && s.__err) || null;
    return out;
  }

  function monthExams(gr, month) {
    const rows = (gr && (gr.exams || gr.scores)) || [];
    const inMonth = rows.filter(r => String(r.date || '').slice(0, 7) === month);
    return { list: inMonth, fallback: inMonth.length === 0, rows: inMonth.length ? inMonth : rows.slice(0, 3) };
  }

  function attStats(att) {
    if (!att || att.attended == null) return { big: '—', sub: 'مفيش حصص مسجلة', pct: null };
    const exp = Number(att.sessions_expected || 0);
    const got = Number(att.attended || 0);
    if (exp > 0 && got <= exp) return { big: got + ' / ' + exp, sub: (att.pct != null ? att.pct + '% من الحصص' : 'من الحصص'), pct: att.pct };
    return { big: got + ' حصة', sub: 'المجموعة من غير جدول حصص', pct: null };
  }

  function pctChip(pct) {
    const n = Number(pct || 0);
    const cls = n >= 85 ? 'green' : n >= 70 ? 'gold' : n >= 50 ? 'gold' : 'red';
    return `<span class="chip ${cls}">${n}%</span>`;
  }

  function subStatus(st) {
    if (!st) return { label: '—', ok: false };
    const until = st.coverage_until || null;
    const ok = !!until && until >= (st.today || new Date().toISOString().slice(0, 10));
    return { label: ok ? 'ساري' : 'منتهي', ok, until };
  }

  window.openGuardianReport = async function (studentId, month) {
    const months = monthsList();
    const cur = (month && months.includes(month)) ? month
      : (months.includes(monthKey()) ? monthKey() : months[months.length - 1]);

    openModal('تقرير ولي الأمر', `<div class="empty">جارٍ التحميل…</div>`, ``, { wide: true });
    const d = await loadReport(studentId, cur);
    if (!d.st) { closeModal(); return toast(d.err || 'تعذر تحميل بيانات الطالب', 'bad'); }

    const s = d.st.student || {};
    const g = d.st.group || {};
    const att = d.att || {};
    const stt = subStatus(d.st);
    const ex = monthExams(d.gr, cur);
    const examRows = (ex.rows || []).map(r => `<tr>
        <td>${esc(r.name || '')}</td>
        <td class="small muted">${esc(dLabel(r.date))}</td>
        <td class="mono">${r.score == null ? '<span class="muted">—</span>' : esc(r.score) + ' / ' + esc(r.max_score)}</td>
        <td>${r.pct == null ? '<span class="muted">—</span>' : pctChip(r.pct)}</td>
      </tr>`).join('');

    openModal('تقرير ولي الأمر', `
      <div id="grBox">
        <div class="row" style="justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap">
          <div>
            <div style="font-size:18px;font-weight:800">${esc(s.name || '')}</div>
            <div class="small muted">كود ${esc(s.code || '')} · ${esc(g.name || 'بدون مجموعة')}${g.teacher ? ' · ' + esc(g.teacher) : ''}</div>
            <div class="small muted">ولي الأمر: <span class="mono">${esc(s.parent_phone || '—')}</span></div>
          </div>
          <div class="right">
            <select class="input" id="grMonth" style="width:auto">${months.map(m => `<option value="${m}" ${m === cur ? 'selected' : ''}>${mLabel(m)}</option>`).join('')}</select>
          </div>
        </div>

        <div class="divider"></div>
        <div class="grid" style="grid-template-columns:repeat(3,1fr);gap:10px">
          <div class="card pad" style="box-shadow:none">
            <div class="small muted">الحضور</div>
            <b class="mono" style="font-size:18px">${attStats(att).big}</b>
            <div class="small muted">${attStats(att).sub}</div>
          </div>
          <div class="card pad" style="box-shadow:none">
            <div class="small muted">متوسط الدرجات</div>
            <b class="mono" style="font-size:18px">${d.gr && d.gr.average_pct != null ? d.gr.average_pct + '%' : '—'}</b>
            <div class="small muted">${d.gr && d.gr.graded_count ? 'من ' + d.gr.graded_count + ' امتحان' : 'مفيش درجات'}</div>
          </div>
          <div class="card pad" style="box-shadow:none">
            <div class="small muted">المتبقي عليه</div>
            <b class="mono" style="font-size:18px;color:${Number(d.st.remaining) ? 'var(--red)' : 'var(--green)'}">${money(d.st.remaining)}</b>
            <div class="small muted">الاشتراك ${stt.label}${stt.until ? ' لحد ' + esc(stt.until) : ''}</div>
          </div>
        </div>

        <div class="divider"></div>
        <div class="row" style="justify-content:space-between;align-items:center">
          <b>الحضور — ${mLabel(cur)}</b>
          ${attStats(att).pct != null ? pctChip(attStats(att).pct) : ''}
        </div>
        <div class="small muted" style="margin-top:6px">
          حضر ${att.present || 0}${att.late ? ' · متأخر ' + att.late : ''}${att.excused ? ' · بعذر ' + att.excused : ''} · غاب ${att.absent || 0}
          ${(att.absent_dates && att.absent_dates.length) ? ' (' + att.absent_dates.slice(0, 8).map(dLabel).join(' · ') + ')' : ''}
        </div>

        <div class="divider"></div>
        <div class="row" style="justify-content:space-between;align-items:center">
          <b>الدرجات${ex.fallback ? ' — آخر الامتحانات' : ' — ' + mLabel(cur)}</b>
          ${d.gr && d.gr.average_pct != null ? `<span class="chip">متوسط ${d.gr.average_pct}%</span>` : ''}
        </div>
        <div class="scroll-x" style="max-height:220px;overflow:auto;margin-top:6px">
          <table class="table">
            <thead><tr><th>الامتحان</th><th>التاريخ</th><th>الدرجة</th><th>النسبة</th></tr></thead>
            <tbody>${examRows || '<tr><td colspan="4" class="empty">مفيش امتحانات مسجلة</td></tr>'}</tbody>
          </table>
        </div>

        <div class="divider"></div>
        <div class="row" style="justify-content:space-between"><span class="small muted">الاشتراك الشهري</span><b class="mono">${money(g.monthly_fee)} ج.م</b></div>
        <div class="row" style="justify-content:space-between"><span class="small muted">إجمالي المدفوع</span><b class="mono">${money(d.st.paid)} ج.م</b></div>
        <div class="row" style="justify-content:space-between"><span class="small muted">المتبقي</span><b class="mono">${money(d.st.remaining)} ج.م</b></div>

        <div class="divider"></div>
        <label class="small muted">ملاحظة المعلم (اختياري — بتظهر في التقرير والرسالة)</label>
        <textarea class="input" id="grNote" rows="2" placeholder="مثال: مستواه اتحسن الشهر ده، محتاج يركز في الواجب." style="margin-top:6px"></textarea>
      </div>
    `, `<button class="btn gold" id="grWa">إرسال واتساب</button>
        <button class="btn" id="grPrint">طباعة / PDF</button>
        <button class="btn ghost" data-act="close-modal">إغلاق</button>`, { wide: true });

    const monthSel = document.getElementById('grMonth');
    if (monthSel) monthSel.onchange = () => openGuardianReport(studentId, monthSel.value);

    document.getElementById('grPrint').onclick = () => {
      const note = (document.getElementById('grNote') || {}).value || '';
      printGuardianReport({ s, g, att, st: d.st, gr: d.gr, cur, note, ex });
    };
    document.getElementById('grWa').onclick = () => {
      const note = (document.getElementById('grNote') || {}).value || '';
      const phone = String(s.parent_phone || s.phone || '').replace(/\D/g, '');
      if (!phone) return toast('مفيش رقم لولي الأمر', 'bad');
      const intl = phone.startsWith('0') ? '20' + phone.slice(1) : (phone.startsWith('20') ? phone : '20' + phone);
      const txt = guardianText({ s, g, att, st: d.st, gr: d.gr, cur, note });
      window.open('https://wa.me/' + intl + '?text=' + encodeURIComponent(txt), '_blank');
    };
  };


  // One press: build the summary and open WhatsApp, without opening the report
  window.guardianWhatsApp = async function (studentId, month) {
    const months = monthsList();
    const cur = (month && months.includes(month)) ? month
      : (months.includes(monthKey()) ? monthKey() : months[months.length - 1]);
    let d;
    try { d = await loadReport(studentId, cur); } catch (e) { return toast('تعذر تحميل بيانات الطالب', 'bad'); }
    if (!d.st) return toast(d.err || 'تعذر تحميل بيانات الطالب', 'bad');
    const s = d.st.student || {};
    const g = d.st.group || {};
    const phone = String(s.parent_phone || s.phone || '').replace(/\D/g, '');
    if (!phone) return toast('مفيش رقم لولي الأمر', 'bad');
    const intl = phone.startsWith('0') ? '20' + phone.slice(1) : (phone.startsWith('20') ? phone : '20' + phone);
    const txt = guardianText({ s, g, att: d.att || {}, st: d.st, gr: d.gr, cur, note: '' });
    window.open('https://wa.me/' + intl + '?text=' + encodeURIComponent(txt), '_blank');
  };

  function guardianText({ s, g, att, st, gr, cur, note }) {
    const center = (S.center && S.center.name) || '';
    const phone = (S.center && S.center.phone) || '';
    const stt = subStatus(st);
    const ex = monthExams(gr, cur);
    const last = (ex.rows || []).find(r => r.score != null);
    const L = [];
    L.push(`تقرير شهري — ${center}`);
    L.push(`الطالب: ${s.name} (كود ${s.code})`);
    L.push(`المجموعة: ${g.name || '—'} · ${mLabel(cur)}`);
    if (att && att.attended != null) {
      const a = attStats(att);
      L.push(`الحضور: ${a.pct != null ? a.big + ' (' + a.pct + '%)' : 'حضر ' + a.big}${Number(att.absent) ? ' — غاب ' + att.absent : ''}`);
    }
    if (gr && gr.average_pct != null) L.push(`الدرجات: متوسط ${gr.average_pct}%${last ? ' — ' + last.name + ': ' + last.score + '/' + last.max_score : ''}`);
    L.push(`الحساب: ${stt.label}${stt.until ? ' لحد ' + stt.until : ''} — المتبقي ${money(st.remaining)} ج.م`);
    if (note) L.push(`ملاحظة: ${note}`);
    if (phone) L.push(`للاستفسار: ${phone}`);
    L.push(`شكرًا — ${center}`);
    return L.join('\n');
  }

  function printGuardianReport({ s, g, att, st, gr, cur, note, ex }) {
    const center = (S.center && S.center.name) || '';
    const phone = (S.center && S.center.phone) || '';
    const stt = subStatus(st);
    const rows = (ex.rows || []).map(r => `<tr>
        <td>${esc(r.name || '')}</td><td>${esc(dLabel(r.date))}</td>
        <td>${r.score == null ? '—' : esc(r.score) + ' / ' + esc(r.max_score)}</td>
        <td>${r.pct == null ? '—' : esc(r.pct) + '%'}</td></tr>`).join('');
    const abs = (att.absent_dates || []).map(dLabel).join(' · ');
    const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>تقرير ولي الأمر - ${esc(s.name)}</title>
    <style>
      @page { size: A4; margin: 14mm; }
      body{font-family:'Cairo',Arial,sans-serif;color:#0F1B2D;padding:0;margin:0}
      .brand{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2.5px solid #0B1B33;padding-bottom:8px;margin-bottom:14px}
      .logo{font-weight:800;font-size:20px} .logo span{color:#D9A521}
      .muted{color:#6B7A90;font-size:12px}
      h1{font-size:20px;margin:10px 0 2px}
      .stats{display:flex;gap:10px;margin:14px 0}
      .stats div{flex:1;background:#F4F6FA;border-radius:10px;padding:10px 12px;font-size:13px}
      .stats b{display:block;font-size:17px;margin-top:3px}
      h2{font-size:14px;margin:16px 0 6px;padding-bottom:4px;border-bottom:1px solid #E4EAF3}
      table{width:100%;border-collapse:collapse;font-size:13px}
      th,td{border:1px solid #E4EAF3;padding:7px;text-align:right}
      th{background:#F4F6FA}
      .note{margin-top:14px;background:#FFF8E5;border:1px solid #F2DFA8;border-radius:10px;padding:10px 12px;font-size:13px}
      .foot{margin-top:18px;border-top:1px solid #E4EAF3;padding-top:8px;display:flex;justify-content:space-between}
    </style></head><body>
    <div class="brand"><div style="display:flex;align-items:center;gap:10px"><img src="${esc(logoURL())}" style="height:44px"><div class="logo">${esc(center)}<span>.</span></div></div>
      <div class="muted">تقرير ولي الأمر — ${mLabel(cur)} · ${new Date().toLocaleDateString('ar-EG')}</div></div>
    <h1>${esc(s.name)}</h1>
    <div class="muted">كود ${esc(s.code)} · ${esc(g.name || 'بدون مجموعة')}${g.teacher ? ' · ' + esc(g.teacher) : ''}${s.grade ? ' · ' + esc(s.grade) : ''}
      · ولي الأمر ${esc(s.parent_phone || '—')}</div>

    <div class="stats">
      <div>الحضور<b>${attStats(att).pct != null ? attStats(att).big + ' (' + attStats(att).pct + '%)' : attStats(att).big}</b></div>
      <div>متوسط الدرجات<b>${gr && gr.average_pct != null ? gr.average_pct + '%' : '—'}</b></div>
      <div>المتبقي<b>${money(st.remaining)} ج.م</b></div>
    </div>

    <h2>الحضور والغياب</h2>
    <div style="font-size:13px">حضر ${att.present || 0}${att.late ? ' · متأخر ' + att.late : ''}${att.excused ? ' · بعذر ' + att.excused : ''} · غاب ${att.absent || 0}
      ${abs ? '<div class="muted" style="margin-top:4px">أيام الغياب: ' + esc(abs) + '</div>' : ''}</div>

    <h2>الدرجات${ex.fallback ? ' (آخر الامتحانات)' : ' — ' + mLabel(cur)}</h2>
    <table><thead><tr><th>الامتحان</th><th>التاريخ</th><th>الدرجة</th><th>النسبة</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="4">مفيش امتحانات مسجلة</td></tr>'}</tbody></table>

    <h2>الحساب</h2>
    <table><tbody>
      <tr><th style="width:40%">الاشتراك الشهري</th><td>${money(g.monthly_fee)} ج.م</td></tr>
      <tr><th>إجمالي المدفوع</th><td>${money(st.paid)} ج.م</td></tr>
      <tr><th>المتبقي</th><td><b>${money(st.remaining)} ج.م</b></td></tr>
      <tr><th>حالة الاشتراك</th><td>${stt.label}${stt.until ? ' لحد ' + esc(stt.until) : ''}</td></tr>
    </tbody></table>

    ${note ? `<div class="note"><b>ملاحظة المعلم:</b> ${esc(note)}</div>` : ''}

    <div class="foot"><div class="muted">${esc(center)}${phone ? ' · ' + esc(phone) : ''}</div><div class="muted">التوقيع: ....................</div></div>
    </body></html>`;
    const w = window.open('', '_blank');
    if (!w) return toast('المتصفح منع فتح نافذة الطباعة', 'bad');
    w.document.write(html);
    w.document.close();
    setTimeout(() => { try { w.focus(); w.print(); } catch (e) {} }, 400);
  }
})();

/* Twinz Academy — views: المساعد (أسئلة بالعربي من بيانات السنتر) */
(function () {
  const norm = (t) => String(t || '')
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[؟?،,.!:؛;'"()\[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const ym = (iso) => String(iso || '').slice(0, 7);
  const shiftMonth = (key, n) => {
    const [y, m] = String(key).split('-').map(Number);
    const d = new Date(y, m - 1 + n, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  };
  const monthEnd = (key) => {
    const [y, m] = String(key).split('-').map(Number);
    const d = new Date(y, m, 0);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const diffMonths = (a, b) => {
    const [ya, ma] = String(a).split('-').map(Number);
    const [yb, mb] = String(b).split('-').map(Number);
    return (yb - ya) * 12 + (mb - ma);
  };

  async function loadCore() {
    const [students, groups, pays, exps] = await Promise.all([
      q(sb.from('students').select('id,name,code,group_id,parent_phone,phone,created_at,active').order('name')),
      q(sb.from('groups').select('id,name,monthly_fee')),
      q(sb.from('payments').select('student_id,month,paid,discount,covers_until,voided').eq('voided', false)),
      q(sb.from('expenses').select('title,amount,category,spent_on').gte('spent_on', shiftMonth(monthKey(), -1) + '-01')).catch(() => [])
    ]);
    const logs = await q(sb.from('student_status_log').select('student_id,status,changed_at').order('changed_at')).catch(() => []);
    const pkgs = await q(sb.from('packages').select('student_id,kind,sessions_total,sessions_used,paid,purchased_on,voided')).catch(() => []);
    return { students, groups, pays, exps: exps || [], logs: logs || [], pkgs: pkgs || [] };
  }

  function intervalsOf(s, logOf) {
    const evs = (logOf[s.id] || []).slice().sort((x, y) => String(x.changed_at).localeCompare(String(y.changed_at)));
    const start = String(s.created_at || '').slice(0, 10) || todayISO();
    let state = 'active', from = start;
    const out = [];
    evs.forEach(e => {
      const d = String(e.changed_at).slice(0, 10);
      if (e.status === 'paused' && state === 'active') { out.push([from, d]); state = 'paused'; }
      else if (e.status === 'active' && state === 'paused') { state = 'active'; from = d; }
    });
    if (state === 'active') out.push([from, null]);
    return out;
  }
  const monthActive = (iv, m) => {
    const a = m + '-01', b = monthEnd(m);
    return iv.some(([f, t]) => (f || '0000-01-01') <= b && (t || '9999-12-31') >= a);
  };

  function arrearsOf(d) {
    const gOf = (id) => d.groups.find(g => g.id === id) || null;
    const feeOf = (s) => Number((gOf(s.group_id) || {}).monthly_fee || 0);
    const cov = {};
    d.pays.forEach(p => { if (p.covers_until && (!cov[p.student_id] || p.covers_until > cov[p.student_id])) cov[p.student_id] = p.covers_until; });
    const logOf = {};
    d.logs.forEach(l => { (logOf[l.student_id] = logOf[l.student_id] || []).push(l); });
    const cur = monthKey();
    return d.students.map(s => {
      const iv = intervalsOf(s, logOf);
      const start = cov[s.id] ? shiftMonth(ym(cov[s.id]), 1) : (ym(s.created_at) || cur);
      let months = 0;
      for (let m = start; m <= cur; m = shiftMonth(m, 1)) if (monthActive(iv, m)) months++;
      return { s, fee: feeOf(s), months, due: feeOf(s) * months, g: gOf(s.group_id) };
    }).filter(r => r.months > 0 && r.due > 0).sort((a, b) => b.due - a.due);
  }

  async function answer(raw, d) {
    const t = norm(raw);
    const cur = monthKey();
    const money = (n) => (Number(n || 0)).toLocaleString('en-US', { maximumFractionDigits: 0 });

    // المتأخرات
    if (/متاخر|متأخر|فلوس|مديون|عليه|متبقي|باقي/.test(t) && !/باكدج|حصص/.test(t)) {
      const rows = arrearsOf(d);
      const total = rows.reduce((a, r) => a + r.due, 0);
      if (!rows.length) return { text: 'مفيش حد متأخر دلوقتي — كل الطلاب مسددين.', list: [] };
      return {
        text: rows.length === 1
          ? `فيه **طالب واحد** عليه متأخرات بإجمالي **${money(total)} ج.م**.`
          : `فيه **${rows.length} طالب** عليهم متأخرات بإجمالي **${money(total)} ج.م**.`,
        list: rows.slice(0, 6).map(r => `${r.s.name} — ${r.months} شهر · ${money(r.due)} ج.م`),
        more: rows.length > 6 ? `وفيه ${rows.length - 6} غيرهم — شوف شاشة المتأخرات.` : ''
      };
    }

    // تحصيل الشهر
    if (/تحصيل|محصل|دخل|ايراد|إيراد/.test(t)) {
      const paid = d.pays.filter(p => p.month === cur).reduce((a, p) => a + Number(p.paid || 0), 0);
      const fees = d.students.filter(s => s.active !== false).reduce((a, s) => a + Number(((d.groups.find(g => g.id === s.group_id) || {}).monthly_fee) || 0), 0);
      const pk = d.pkgs.filter(p => !p.voided && ym(p.purchased_on) === cur).reduce((a, p) => a + Number(p.paid || 0), 0);
      return {
        text: `شهر ${monthLabel(cur)}: محصّل **${money(paid)} ج.م** اشتراكات${pk ? ` + **${money(pk)} ج.م** باكدجات` : ''}، والمتوقع **${money(fees)} ج.م**.`,
        list: [`فاضل من الاشتراكات: ${money(Math.max(0, fees - paid))} ج.م`]
      };
    }

    // مصروفات
    if (/مصروف|مصاريف/.test(t)) {
      const ex = d.exps.filter(x => ym(x.spent_on) === cur);
      const total = ex.reduce((a, x) => a + Number(x.amount || 0), 0);
      return {
        text: `مصروفات ${monthLabel(cur)}: **${money(total)} ج.م** في ${ex.length} مصروف.`,
        list: ex.slice(0, 5).map(x => `${x.title || 'مصروف'} — ${money(x.amount)} ج.م`)
      };
    }

    // غياب النهاردة
    if (/غاب|غياب|مش حاضر/.test(t)) {
      const today = todayISO();
      const rows = await q(sb.from('attendance').select('student_id,status').eq('session_date', today)).catch(() => []);
      const absent = rows.filter(r => r.status === 'absent');
      const names = absent.map(r => (d.students.find(s => s.id === r.student_id) || {}).name).filter(Boolean);
      return {
        text: absent.length ? `النهاردة ${absent.length} طالب غابوا.` : 'النهاردة مفيش غياب مسجّل لحد دلوقتي.',
        list: names.slice(0, 8)
      };
    }

    // حضور
    if (/حضر|حضور|حاضر/.test(t)) {
      const today = todayISO();
      const rows = await q(sb.from('attendance').select('status').eq('session_date', today)).catch(() => []);
      const present = rows.filter(r => r.status === 'present').length;
      return { text: `النهاردة حضروا **${present}** طالب${rows.length ? ` من ${rows.length} مسجّلين` : ''}.` };
    }

    // باكدجات
    if (/باكدج|باقه|باقة|حصص|حصة/.test(t)) {
      const live = d.pkgs.filter(p => !p.voided);
      const rem = live.reduce((a, p) => a + Math.max(0, Number(p.sessions_total || 0) - Number(p.sessions_used || 0)), 0);
      return {
        text: `عندك **${live.length}** باكدج/حصة، فاضل منها **${rem} حصة**.`,
        list: live.slice(0, 5).map(p => `${(d.students.find(s => s.id === p.student_id) || {}).name || '—'} — فاضل ${Math.max(0, p.sessions_total - p.sessions_used)} من ${p.sessions_total}`)
      };
    }

    // متوقفين
    if (/متوقف|موقف|وقف/.test(t)) {
      const paused = d.students.filter(s => s.active === false);
      return {
        text: paused.length ? `فيه **${paused.length}** طالب متوقفين — بياناتهم كلها محفوظة.` : 'مفيش طلاب متوقفين دلوقتي.',
        list: paused.slice(0, 8).map(s => `${s.name} — ${(d.groups.find(g => g.id === s.group_id) || {}).name || 'بدون مجموعة'}`)
      };
    }

    // مدرسين
    if (/مدرس|مدرسين/.test(t)) {
      return {
        text: `عندك **${(S.teachers || []).length}** مدرس مسجّل.`,
        list: (S.teachers || []).slice(0, 8).map(x => x.name)
      };
    }

    // عدد الطلاب
    if (/طالب|طلاب|عدد/.test(t)) {
      const act = d.students.filter(s => s.active !== false);
      const byGroup = {};
      act.forEach(s => {
        const g = d.groups.find(x => x.id === s.group_id);
        const k = g ? g.name : 'بدون مجموعة';
        byGroup[k] = (byGroup[k] || 0) + 1;
      });
      return {
        text: `عندك **${act.length}** طالب نشط${d.students.length - act.length ? ` و${d.students.length - act.length} متوقف` : ''} في ${Object.keys(byGroup).length} مجموعة.`,
        list: Object.entries(byGroup).map(([k, v]) => `${k}: ${v} طالب`)
      };
    }

    return {
      text: 'مش فاهم السؤال ده. أقولك أسألني إيه؟',
      list: ['كام طالب عندي؟', 'مين متأخر؟', 'تحصيل الشهر كام؟', 'مصروفات الشهر', 'مين غاب النهاردة؟', 'الباكدجات الفاضلة', 'مين متوقف؟']
    };
  }

  window.VIEWS.assistant = async function (main) {
    const chips = ['كام طالب عندي؟', 'مين متأخر؟', 'تحصيل الشهر كام؟', 'مصروفات الشهر', 'مين غاب النهاردة؟', 'الباكدجات الفاضلة', 'مين متوقف؟'];
    main.innerHTML = `
      <div class="page-head"><div class="grow"><h1>المساعد</h1><p>اسألني عن سنترك بالعربي — بأرقام من بياناتك</p></div></div>
      <div class="card pad" style="margin-bottom:14px">
        <div class="row" style="gap:8px">
          <input class="input" id="askInput" placeholder="اكتب سؤالك… مثال: مين متأخر؟" autocomplete="off">
          <button class="btn" id="askBtn">اسأل</button>
        </div>
        <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:10px">
          ${chips.map(c => `<button class="chip" data-chip="${esc(c)}" style="cursor:pointer">${esc(c)}</button>`).join('')}
        </div>
      </div>
      <div id="askOut"></div>`;

    let cache = null;
    const out = $('#askOut');
    const show = (a) => {
      out.innerHTML = `<div class="card pad">
        <div style="font-size:15px;line-height:1.8">${a.text.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</div>
        ${a.list && a.list.length ? `<div class="list" style="margin-top:10px">${a.list.map(x => `<div class="li"><div class="name" style="font-weight:600">${esc(x)}</div></div>`).join('')}</div>` : ''}
        ${a.more ? `<div class="small muted" style="margin-top:8px">${esc(a.more)}</div>` : ''}
      </div>`;
    };

    async function ask(qText) {
      if (!qText) return;
      out.innerHTML = `<div class="card"><div class="empty">بفكر…</div></div>`;
      try {
        if (!cache) cache = await loadCore();
        show(await answer(qText, cache));
      } catch (e) {
        out.innerHTML = `<div class="card"><div class="warn">تعذر الإجابة: ${esc(e.message || e)}</div></div>`;
      }
    }

    $('#askBtn').onclick = () => ask(($('#askInput').value || '').trim());
    $('#askInput').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); ask(($('#askInput').value || '').trim()); } };
    main.querySelectorAll('[data-chip]').forEach(b => b.onclick = () => { $('#askInput').value = b.dataset.chip; ask(b.dataset.chip); });

    await ask('كام طالب عندي؟');
  };
})();

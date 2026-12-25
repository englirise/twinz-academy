/* Twinz Academy — core: config, auth, state, helpers, navigation */
const SUPABASE_URL = 'https://mmgivmvxubocsxoppwza.supabase.co';
const SUPABASE_KEY = 'sb_publishable_HdgAEt3xrt0489kmGZZy0w_6ICFNT42';

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'twinz-auth' }
});

const S = {
  me: null,          // profile
  center: null,
  teacher: null,
  settings: null,
  groups: [],
  subjects: [],
  teachers: [],
  branches: [],
  alerts: 0,
  view: 'home',
  params: {},
  cache: {}
};

const ROLE_LABEL = { owner: 'المالك', secretary: 'سكرتير', teacher: 'مدرس', student: 'طالب' };
const DAYS = [['sat','السبت'],['sun','الأحد'],['mon','الاثنين'],['tue','الثلاثاء'],['wed','الأربعاء'],['thu','الخميس'],['fri','الجمعة']];
const DAY_INDEX = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
const STATUS = { present: 'حاضر', absent: 'غائب', late: 'متأخر', excused: 'بعذر' };

/* ---------------- helpers ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const money = (n) => (Number(n || 0)).toLocaleString('en-US', { maximumFractionDigits: 0 });
const money2 = (n) => (Number(n || 0)).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
const AR_MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const monthLabel = (m) => { const [y, mm] = String(m).split('-'); return `${AR_MONTHS[Number(mm)-1] || m} ${y}`; };
const dateLabel = (iso) => {
  if (!iso) return '';
  const d = new Date(String(iso).length <= 10 ? iso + 'T00:00:00' : iso);
  return d.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
};
const timeLabel = (ts) => ts ? new Date(ts).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) : '';
const normPhone = (p) => {
  let v = String(p || '').replace(/\D/g, '');
  if (v.length === 12 && v.startsWith('20')) v = '0' + v.slice(2);
  if (v.length === 10 && v.startsWith('1')) v = '0' + v;
  return v;
};
const initials = (name) => (String(name || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join(''));

function toast(msg, kind = '') {
  const box = $('#toasts');
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

function openModal(title, bodyHtml, footHtml = '', opts = {}) {
  closeModal();
  const wrap = document.createElement('div');
  wrap.className = 'overlay';
  wrap.innerHTML = `<div class="modal ${opts.wide ? 'wide' : ''}" role="dialog">
      <div class="modal-head"><h3>${esc(title)}</h3><button class="x" data-act="close-modal">✕</button></div>
      <div class="modal-body">${bodyHtml}</div>
      ${footHtml ? `<div class="modal-foot">${footHtml}</div>` : ''}
    </div>`;
  wrap.addEventListener('click', (e) => { if (e.target === wrap) closeModal(); });
  $('#modalRoot').appendChild(wrap);
  return wrap;
}
function closeModal() { $('#modalRoot').innerHTML = ''; }
function confirmDlg(title, msg, okLabel, onOk, danger = false) {
  openModal(title, `<p style="margin:0 0 4px">${msg}</p>`,
    `<button class="btn ${danger ? 'danger' : ''}" data-ok>${esc(okLabel || 'تأكيد')}</button>
     <button class="btn ghost" data-act="close-modal">إلغاء</button>`);
  $('[data-ok]').addEventListener('click', async () => { await onOk(); closeModal(); });
}

async function callRpc(fn, args) {
  const { data, error } = await sb.rpc(fn, args || {});
  if (error) throw new Error(error.message || 'خطأ');
  return data;
}
async function q(promise) {
  const { data, error } = await promise;
  if (error) throw new Error(error.message || 'خطأ في تحميل البيانات');
  return data || [];
}

/* ---------------- auth ---------------- */
function applyAppIcon() {
  const ic = (S.settings && S.settings.app_icon) || null;
  if (!ic || !ic.i192) return;
  const set = (rel, href) => {
    let l = document.querySelector('link[rel="' + rel + '"]');
    if (!l) { l = document.createElement('link'); l.rel = rel; document.head.appendChild(l); }
    l.href = href;
  };
  set('icon', ic.i192);
  set('apple-touch-icon', ic.i192);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && !meta.dataset.userSet) meta.content = '#0B1B33';
}
window.applyAppIcon = applyAppIcon;

/* ---------------- شعار التطبيق داخل الواجهة ---------------- */
const DEFAULT_LOGO = 'logo.png';
function logoURL() {
  const l = (S.settings && S.settings.logo) || '';
  if (l) return l;
  try { return new URL(DEFAULT_LOGO, location.href).href; } catch (e) { return DEFAULT_LOGO; }
}
function applyBrandLogo() {
  const src = logoURL();
  document.querySelectorAll('img.brand-mark').forEach((i) => { if (i.getAttribute('src') !== src) i.src = src; });
}
window.logoURL = logoURL;
window.applyBrandLogo = applyBrandLogo;

async function boot() {
  const { data } = await sb.auth.getSession();
  if (data && data.session) {
    for (let i = 0; i < 2; i++) {
      try { await loadMe(); showApp(); return; }
      catch (e) {
        console.warn(e);
        if (i === 0) await new Promise(r => setTimeout(r, 1200));
        else await sb.auth.signOut();
      }
    }
  }
  showLogin();
  applyBrandLogo();
}
function showLogin() {
  $('#app').classList.add('hidden');
  $('#login').classList.remove('hidden');
  setTimeout(() => $('#phone') && $('#phone').focus(), 60);
}
function showApp() {
  $('#login').classList.add('hidden');
  $('#app').classList.remove('hidden');
  renderShell();
  route();
}

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('#loginBtn'), errBox = $('#loginErr');
  const phone = normPhone($('#phone').value), password = $('#password').value;
  errBox.classList.add('hidden');
  if (!phone || phone.length < 8) { errBox.textContent = 'اكتب رقم موبايل صحيح'; errBox.classList.remove('hidden'); return; }
  btn.disabled = true; btn.textContent = 'جارٍ الدخول…';
  const { error } = await sb.auth.signInWithPassword({ email: phone + '@twinz.local', password });
  btn.disabled = false; btn.textContent = 'دخول';
  if (error) {
    errBox.textContent = /Invalid login/i.test(error.message) ? 'الرقم أو كلمة المرور غير صحيحة' : (error.message || 'تعذر الدخول');
    errBox.classList.remove('hidden');
    return;
  }
  try { await loadMe(); showApp(); toast('أهلاً ' + (S.me.full_name || ''), 'ok'); }
  catch (err) { await sb.auth.signOut(); errBox.textContent = 'الحساب مش مفعّل. كلّم الإدارة.'; errBox.classList.remove('hidden'); }
});

async function loadMe() {
  const w = await callRpc('whoami');
  if (!w || !w.profile || !w.profile.active) throw new Error('no profile');
  S.me = w.profile; S.center = w.center; S.teacher = w.teacher; S.settings = w.settings || {};
  applyAppIcon(); applyBrandLogo();
  S.branches = w.branches || [];
  await loadRefs();
}
async function loadRefs() {
  const [groups, subjects, teachers] = await Promise.all([
    q(sb.from('groups').select('*').order('created_at', { ascending: true })),
    q(sb.from('subjects').select('*').order('sort_order')),
    q(sb.from('teachers').select('*').order('name'))
  ]);
  S.groups = groups; S.subjects = subjects; S.teachers = teachers;
  if (S.me.role === 'owner') refreshAlerts();
}
async function refreshAlerts() {
  try {
    const { count } = await sb.from('alerts').select('id', { count: 'exact', head: true }).is('read_at', null);
    S.alerts = count || 0;
    const dot = $('#bellDot');
    if (dot) dot.classList.toggle('hidden', !S.alerts);
  } catch (e) { /* ignore */ }
}

async function logout() {
  await sb.auth.signOut();
  S.me = null; S.center = null; S.settings = null; S.groups = []; S.subjects = []; S.teachers = []; S.branches = [];
  showLogin();
  applyBrandLogo();
}

/* ---------------- navigation ---------------- */
const ICONS = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg>',
  attendance: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4M16 2v4M3 10h18"/><path d="m9 15 2 2 4-4"/></svg>',
  students: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="9" cy="8" r="3.2"/><path d="M2.5 20c.6-3.5 3.3-5.5 6.5-5.5s5.9 2 6.5 5.5"/><path d="M17 11a3 3 0 1 0 0-6"/><path d="M18 20c-.2-2-.9-3.6-2-4.7"/></svg>',
  groups: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M8 3v4M16 3v4"/><path d="M3 11h18"/></svg>',
  money: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2.5" y="6" width="19" height="12" rx="3"/><circle cx="12" cy="12" r="2.6"/><path d="M6 10v4M18 10v4"/></svg>',
  cash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 8h18v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 8V6a2 2 0 0 1 2-2h11l4 4"/><path d="M9 13h6"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.5-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4.6a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 11a2 2 0 1 1 0 4z"/></svg>',
  exams: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h5M9 8h3"/></svg>',
  cards: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><circle cx="8" cy="11" r="2"/><path d="M4.5 16c.5-1.6 1.9-2.4 3.5-2.4s3 .8 3.5 2.4"/><path d="M15 9.5h4M15 13h4"/></svg>',
  mywork: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7h16v13H4z"/><path d="M9 7V4h6v3"/><path d="M4 12h16"/></svg>',
  scan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 8V5a1 1 0 0 1 1-1h3M20 8V5a1 1 0 0 0-1-1h-3M4 16v3a1 1 0 0 0 1 1h3M20 16v3a1 1 0 0 1-1 1h-3"/><path d="M7 12h10"/></svg>',
  report: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  log: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 4h13l3 3v13H4z"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>',
  dues: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/><path d="M3.5 3.5 6 6"/></svg>',
  assistant: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 9.5h7M8.5 12.5h4"/></svg>'
};

function navItems() {
  const r = S.me.role;
  if (r === 'student') return [{ id: 'portal', label: 'بوابتي', icon: 'mywork' }];
  const items = [{ id: 'home', label: 'الرئيسية', icon: 'home' }];
  if (r === 'owner' || r === 'secretary' || r === 'teacher') items.push({ id: 'attendance', label: 'الحضور', icon: 'attendance' });
  items.push({ id: 'scan', label: 'المسح', icon: 'scan' });
  items.push({ id: 'students', label: 'الطلاب', icon: 'students' });
  items.push({ id: 'groups', label: 'المجموعات', icon: 'groups' });
  if (r === 'owner' || r === 'secretary') items.push({ id: 'cards', label: 'الكروت', icon: 'cards' });
  if (r === 'teacher') items.push({ id: 'mywork', label: 'شغلي', icon: 'mywork' });
  if (r === 'owner' || r === 'secretary' || r === 'teacher') items.push({ id: 'exams', label: 'الامتحانات', icon: 'exams' });
  if (r === 'owner' || r === 'secretary') {
    items.push({ id: 'money', label: 'التحصيل', icon: 'money' });
    items.push({ id: 'dues', label: 'المتأخرات', icon: 'dues' });
    items.push({ id: 'assistant', label: 'المساعد', icon: 'assistant' });
    items.push({ id: 'cash', label: 'الخزنة', icon: 'cash' });
  }
  if (r === 'owner') items.push({ id: 'settle', label: 'تسوية المدرسين', icon: 'report' });
  if (r === 'owner') items.push({ id: 'reports', label: 'التقارير', icon: 'report' });
  if (r === 'owner') {
    items.push({ id: 'log', label: 'السجل', icon: 'log' });
    items.push({ id: 'settings', label: 'الإعدادات', icon: 'settings' });
  }
  return items;
}

function skeleton() {
  const bar = (w) => `<div class="sk" style="width:${w}"></div>`;
  return `<div class="card pad sk-card">
    ${bar('38%')}<div class="sk sk-lg"></div>
    <div class="sk-grid"><div class="sk sk-box"></div><div class="sk sk-box"></div></div>
    ${bar('62%')}<div class="sk"></div><div class="sk" style="width:80%"></div>
  </div>
  <div class="card pad sk-card">${bar('30%')}<div class="sk"></div><div class="sk" style="width:70%"></div></div>`;
}

function initNetBar() {
  if (document.getElementById('netbar')) return;
  const b = document.createElement('div');
  b.id = 'netbar';
  b.className = 'netbar hidden';
  b.textContent = 'مفيش إنترنت — البيانات هتحدّث لما الاتصال يرجع';
  document.body.appendChild(b);
  const upd = () => {
    b.classList.toggle('hidden', navigator.onLine);
    document.body.classList.toggle('offline', !navigator.onLine);
  };
  window.addEventListener('online', upd);
  window.addEventListener('offline', upd);
  upd();
}

function renderShell() {
  const items = navItems();
  $('#sideNav').innerHTML = items.map(i =>
    `<button class="nav-item ${S.view === i.id ? 'active' : ''}" data-nav="${i.id}">${ICONS[i.icon]}<span>${i.label}</span></button>`).join('');
  const bottom = items.filter(i => ['home','attendance','students','money','groups'].includes(i.id)).slice(0, 5);
  $('#bottomNav').innerHTML = bottom.map(i =>
    `<button class="bnav ${S.view === i.id ? 'active' : ''}" data-nav="${i.id}">${ICONS[i.icon]}<span>${i.label}</span></button>`).join('') +
    `<button class="bnav" data-act="more"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg><span>المزيد</span></button>`;
  const name = S.me.full_name || '';
  $('#sideName').textContent = name;
  $('#sideRole').textContent = (ROLE_LABEL[S.me.role] || '') + (S.center ? ' · ' + S.center.name : '');
  $('#sideAvatar').textContent = initials(name);
}

/* موبايل: ننقل عناوين الجدول لكل خلية عشان تتحول كروت بعناوين */
function labelTables(root) {
  (root || document).querySelectorAll('table.table').forEach((t) => {
    const heads = [...t.querySelectorAll('thead th')].map((th) => (th.textContent || '').trim());
    if (!heads.length) return;
    t.querySelectorAll('tbody tr, tfoot tr').forEach((tr) => {
      [...tr.children].forEach((td, i) => {
        if (td.tagName !== 'TD') return;
        if (!td.hasAttribute('data-label')) td.setAttribute('data-label', heads[i] || '');
      });
    });
  });
}
window.labelTables = labelTables;

/* لو شاشة اتغيرت وطلب قديم لسه بيرجع، منكتبش في عنصر مش موجود */
window.addEventListener('unhandledrejection', (e) => {
  const msg = String((e.reason && e.reason.message) || e.reason || '');
  if (/Cannot (set|read) properties of null/.test(msg)) {
    console.warn('stale render skipped:', msg);
    if (e.preventDefault) e.preventDefault();
  }
});

function watchTables() {
  const main = document.getElementById('main');
  if (!main || main.dataset.lw) return;
  main.dataset.lw = '1';
  let t = null;
  new MutationObserver(() => {
    clearTimeout(t);
    t = setTimeout(() => labelTables(main), 120);
  }).observe(main, { childList: true, subtree: true });
}

function go(view, params = {}) {
  location.hash = '#/' + view + (params.id ? '/' + params.id : '');
}
function route() {
  closeModal();
  const h = (location.hash || '#/home').replace(/^#\/?/, '');
  const [view, id] = h.split('/');
  const allowed = navItems().map(i => i.id);
  S.view = allowed.includes(view) ? view : allowed[0];
  S.params = { id };
  renderShell();
  const fn = (window.VIEWS || {})[S.view] || window.VIEWS.home;
  const main = $('#main');
  main.classList.remove('view-in');
  main.innerHTML = skeleton();
  Promise.resolve(fn(main, S.params)).then(() => {
    main.classList.add('view-in');
    labelTables(main);
    watchTables();
  }).catch(err => {
    console.error(err);
    main.innerHTML = `<div class="card pad"><div class="warn">حصل خطأ في تحميل الشاشة: ${esc(err.message || err)}</div></div>`;
    main.classList.add('view-in');
  });
  window.scrollTo({ top: 0 });
}

window.addEventListener('hashchange', () => { if (S.me) route(); });

document.addEventListener('click', async (e) => {
  const nav = e.target.closest('[data-nav]');
  if (nav) { closeModal(); go(nav.dataset.nav); return; }
  const act = e.target.closest('[data-act]');
  if (!act) return;
  const a = act.dataset.act;
  if (a === 'logout') { await logout(); }
  else if (a === 'close-modal') { closeModal(); }
  else if (a === 'more') { openMoreSheet(); }
  else if (a === 'bell') { go('log'); }
});

$('#bellBtn').addEventListener('click', () => { if (S.me && S.me.role === 'owner') go('log'); });

function openMoreSheet() {
  const items = navItems().filter(i => !['home','attendance','students','money','groups'].includes(i.id));
  openModal('المزيد', `<div class="list">${items.map(i =>
    `<div class="li click" data-nav="${i.id}"><div class="ico i-navy" style="width:34px;height:34px;border-radius:10px;display:grid;place-items:center">${ICONS[i.icon]}</div><div class="name">${i.label}</div></div>`).join('')}
    <div class="li click" data-act="logout"><div class="name" style="color:var(--red)">خروج</div></div></div>`);
}

window.VIEWS = window.VIEWS || {};
initNetBar();
boot();

/* ---------------- PWA: تسجيل السيرفس ووركر + تثبيت التطبيق ---------------- */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW', e));
  });
}
let __installPrompt = null;
const __installBtn = () => document.getElementById('installBtn');
const __standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  __installPrompt = e;
  const b = __installBtn();
  if (b && !__standalone()) b.classList.remove('hidden');
});
if (__standalone()) { const b = __installBtn(); if (b) b.classList.add('hidden'); }
window.addEventListener('appinstalled', () => {
  __installPrompt = null;
  const b = __installBtn();
  if (b) b.classList.add('hidden');
  toast('اتثبت على الشاشة', 'ok');
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest && e.target.closest('#installBtn');
  if (!b) return;
  if (!__installPrompt) { b.classList.add('hidden'); return; }
  __installPrompt.prompt();
  try { await __installPrompt.userChoice; } catch (err) {}
  __installPrompt = null;
  b.classList.add('hidden');
});

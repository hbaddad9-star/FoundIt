// Presentation layer.
const view = document.getElementById('view');
const topBar = document.getElementById('top');
const nav = document.getElementById('nav');
const sheet = document.getElementById('sheet');
const message = document.getElementById('message');
const STATUS = { Reported: 'بانتظار التسليم للأمن', InCustody: 'محفوظ لدى الأمن', Returned: 'أُعيد لصاحبه',
  Closed: 'مغلق', Pending: 'قيد المراجعة', Approved: 'مقبول', Rejected: 'مرفوض', Cancelled: 'ملغى' };
let page = 'search';
let filters = {};
let authMode = 'login';
let openItemId = null;

const PATHS = {
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  mine: 'M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z',
  plus: 'M12 5v14M5 12h14',
  bell: 'M6 9a6 6 0 0 1 12 0c0 7 2 8 2 8H4s2-1 2-8M10 21h4',
  claims: 'M9 4h6v3H9zM7 6H5v15h14V6h-2M8.5 14l2.5 2.5 4.5-5',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  pin: 'M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
  date: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  close: 'M6 6l12 12M18 6L6 18',
  exit: 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 17h.01',
  hand: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12l3 3 5-6',
  c1: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2',
  c2: 'M3 6h18v12H3zM7 10a2 2 0 1 0 4 0 2 2 0 0 0-4 0M6 15h6M14 10h4M14 13h3',
  c3: 'M8 15a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 12l8 8M17 17l2-2',
  c4: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11',
  c5: 'M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9'
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[name]}"/></svg>`;
const esc = text => String(text ?? '').replace(/[&<>"']/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const categories = () => DataStore.load().categories;
const today = () => new Date().toLocaleDateString('en-CA');
const prettyDate = value => new Date(value + 'T00:00').toLocaleDateString('ar-JO-u-nu-latn', { day: 'numeric', month: 'long' });

function statusOf(item) {
  if (item.type === 'lost' && item.status === 'Reported') return ['wait', 'قيد البحث'];
  const tone = { Reported: 'wait', InCustody: 'held', Returned: 'ok', Closed: 'ok' }[item.status];
  return [tone, STATUS[item.status]];
}
const badge = ([tone, label]) => `<span class="badge ${tone}">${label}</span>`;
const claimBadge = status => badge([{ Pending: 'wait', Approved: 'ok' }[status] || 'off', STATUS[status]]);
const photoOf = (item, cls) => item.photo.startsWith('data:image/')
  ? `<img class="${cls}" src="${esc(item.photo)}" alt="صورة ${esc(item.title)}">`
  : `<span class="${cls} ${item.type}">${icon('c' + item.categoryId)}</span>`;

function show(text, isError) {
  message.textContent = text || '';
  message.className = isError ? 'error' : '';
  clearTimeout(show.timer);
  if (text) show.timer = setTimeout(() => (message.textContent = ''), 3500);
}

function go(next) { page = next; openItemId = null; closeSheet(); show(''); view.scrollTop = 0; render(); }
function closeSheet() { openItemId = null; sheet.innerHTML = ''; }
function openSheet(title, body) {
  sheet.innerHTML = `<div class="backdrop" data-action="dismiss"></div>
    <section class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-head"><h2>${esc(title)}</h2><button class="round" data-action="dismiss" aria-label="إغلاق">${icon('close')}</button></div>
      ${body}</section>`;
}

function render() {
  const user = AuthService.current();
  document.body.classList.toggle('guest', !user);
  if (!user) { closeSheet(); return renderLogin(); }
  const staff = user.role === 'security';
  const unread = NotificationService.forUser(user.id).filter(n => !n.isRead).length;
  const pending = ClaimService.all().filter(c => c.status === 'Pending').length;
  const tab = (id, iconName, label, count) => `<button data-page="${id}" class="${page === id ? 'active' : ''}">
    ${icon(iconName)}<span>${label}</span>${count ? `<b>${count}</b>` : ''}</button>`;
  const add = `<button class="add" data-action="add">${icon('plus')}<span>${staff ? 'إضافة غرض' : 'بلاغ جديد'}</span></button>`;
  nav.innerHTML = staff
    ? tab('search', 'home', 'البلاغات') + add + tab('claims', 'claims', 'الطلبات', pending)
    : tab('search', 'home', 'الرئيسية') + tab('mine', 'mine', 'بلاغاتي') + add + tab('notes', 'bell', 'الإشعارات', unread);
  topBar.innerHTML = `<div class="brand"><img src="icons/icon-192.png" alt=""><div><strong>FoundIt</strong>
    <small>${staff ? 'أمن الجامعة' : 'أهلاً ' + esc(user.name)}</small></div></div>
    <button class="round" data-action="logout" aria-label="تسجيل الخروج">${icon('exit')}</button>`;
  if (page === 'mine') return renderMine(user);
  if (page === 'notes') return renderNotes(user);
  if (page === 'claims') return renderClaims();
  renderSearch(user);
}

function renderLogin() {
  const field = (label, name, attrs = '') => `<label>${label}<input name="${name}" ${attrs} required></label>`;
  const email = field('البريد الجامعي', 'email', `type="email" dir="ltr" autocomplete="username" placeholder="id${EMAIL_DOMAIN}"`);
  const form = authMode === 'login'
    ? `<form data-form="login" novalidate>${email.replace(' required', '')}
        <label>كلمة المرور<input name="password" type="password" autocomplete="current-password"></label>
        <button class="btn">تسجيل الدخول</button></form>
       <button class="link" data-auth="register">طالب جديد؟ أنشئ حساباً</button>
       <div class="divider"><span>دخول تجريبي</span></div>
       <div class="row"><button class="btn ghost" data-demo="student">كطالب</button>
         <button class="btn ghost" data-demo="security">كموظف أمن</button></div>`
    : `<form data-form="register">${field('الاسم', 'name')}${field('الرقم الجامعي', 'universityId', 'inputmode="numeric"')}${email}
        ${field('كلمة المرور', 'password', 'type="password" minlength="8" autocomplete="new-password"')}
        <button class="btn">إنشاء الحساب</button></form>
       <button class="link" data-auth="login">عندك حساب؟ سجّل الدخول</button>`;
  view.innerHTML = `<div class="hero"><img src="icons/icon-192.png" alt=""><h1>FoundIt</h1>
      <p>مفقودات جامعة الشرق الأوسط في مكان واحد</p></div>
    <div class="panel">${form}<p class="note">مشروع طلابي (نموذج أولي) وليس موقعاً رسمياً. لا تُدخل كلمة مرورك الحقيقية؛ اضغط «تسجيل الدخول» بحقول فارغة للتجربة.</p></div>`;
}

function itemRow(item) {
  return `<button class="item" data-item="${item.id}">${photoOf(item, 'thumb')}
    <span class="info"><strong>${esc(item.title)}</strong>
      <span class="sub">${icon('pin')}${esc(item.location)} · ${prettyDate(item.date)}</span>
      <span>${badge([item.type, item.type === 'lost' ? 'مفقود' : 'موجود'])}${badge(statusOf(item))}</span></span></button>`;
}

const empty = (iconName, text) => `<div class="empty">${icon(iconName)}<p>${text}</p></div>`;
const listOf = items => items.map(itemRow).join('') || empty('search', 'لا توجد نتائج');

function filtered() {
  return ItemService.search(filters).filter(item => !filters.type || item.type === filters.type);
}

function renderSearch() {
  const chip = (key, value, label) => `<button type="button" class="${String(filters[key] || '') === String(value) ? 'active' : ''}"
    data-filter="${key}" data-value="${value}">${label}</button>`;
  const items = filtered();
  view.innerHTML = `
    <div class="search">${icon('search')}<input id="keyword" type="search" value="${esc(filters.keyword)}" placeholder="ابحث بالاسم أو المكان" aria-label="بحث"></div>
    <div class="segment">${chip('type', '', 'الكل')}${chip('type', 'found', 'موجودات')}${chip('type', 'lost', 'مفقودات')}</div>
    <div class="chips">${chip('categoryId', '', 'كل الفئات')}${categories().map(c => chip('categoryId', c.id, esc(c.name))).join('')}</div>
    <div id="results">${listOf(items)}</div>`;
}

function renderMine(user) {
  const all = ItemService.search();
  const reports = all.filter(i => i.reporterId === user.id);
  const claims = ClaimService.all().filter(c => c.studentId === user.id).reverse();
  view.innerHTML = `<h3>طلبات الاستلام</h3>${claims.map(c => {
      const item = all.find(i => i.id === c.itemId);
      return `<button class="item" data-item="${item.id}">${photoOf(item, 'thumb')}<span class="info"><strong>${esc(item.title)}</strong>
        <span>${claimBadge(c.status)}</span></span></button>`;
    }).join('') || empty('claims', 'ما قدّمت أي طلب استلام')}
    <h3>بلاغاتي وإعلاناتي</h3>${reports.map(itemRow).join('') || empty('mine', 'ما عندك بلاغات بعد')}`;
}

function renderClaims() {
  const data = DataStore.load();
  view.innerHTML = '<h3>طلبات الاستلام</h3>' + (ClaimService.all().reverse().map(claim => {
    const item = data.items.find(i => i.id === claim.itemId);
    const student = data.users.find(u => u.id === claim.studentId);
    return `<article class="card"><button class="plain" data-item="${item.id}">${photoOf(item, 'thumb')}
        <span class="info"><strong>${esc(item.title)}</strong><span class="sub">${esc(student.name)} · ${esc(student.universityId)}</span></span></button>
      <p class="quote">${esc(claim.details)}</p>${claimBadge(claim.status)}
      ${claim.status === 'Pending' ? `<div class="row"><button class="btn" data-action="approve" data-id="${claim.id}">قبول</button>
        <button class="btn ghost" data-action="reject" data-id="${claim.id}">رفض</button></div>` : ''}</article>`;
  }).join('') || empty('claims', 'لا توجد طلبات'));
}

function renderNotes(user) {
  view.innerHTML = '<h3>الإشعارات</h3>' + (NotificationService.forUser(user.id).map(n =>
    `<div class="note-card ${n.isRead ? '' : 'new'}">${icon('bell')}<p>${esc(n.message)}<small>${prettyDate(n.createdAt.slice(0, 10))}</small></p></div>`).join('')
    || empty('bell', 'لا توجد إشعارات'));
  NotificationService.markAllRead(user.id);
}

function openItem(id) {
  const user = AuthService.current();
  const item = ItemService.search().find(i => i.id === id);
  if (!item) return closeSheet();
  openItemId = id;
  const claims = ClaimService.all().filter(c => c.itemId === id);
  const approved = claims.find(c => c.status === 'Approved');
  const own = claims.filter(c => c.studentId === user.id).pop();
  const reserved = approved && item.status === 'InCustody';
  const action = (name, label, cls = '', target = id) => `<button class="btn ${cls}" data-action="${name}" data-id="${target}">${label}</button>`;
  let actions = '';
  if (user.role === 'student') {
    if (item.type === 'found' && item.status === 'InCustody') {
      if (own && (own.status === 'Pending' || own.status === 'Approved')) actions = `<p class="hint">حالة طلبك: ${claimBadge(own.status)}</p>`;
      else if (reserved) actions = '<p class="hint">محجوز: يوجد طلب مقبول بانتظار الاستلام</p>';
      else actions = `<form data-form="claim" data-id="${id}"><label>هذا الغرض لك؟ اكتب ما يثبت ملكيتك (يراه الأمن فقط)
        <textarea name="details" required placeholder="مثال: بداخلها هويتي وبطاقة الجامعة"></textarea></label><button class="btn">إرسال طلب الاستلام</button></form>`;
    } else if (item.type === 'found' && item.status === 'Reported') {
      actions = '<p class="hint">يمكن طلبه بعد أن يستلمه أمن الجامعة.</p>';
    } else if (item.status === 'Reported' && item.reporterId === user.id) {
      actions = action('close', 'وجدتُه، إغلاق البلاغ');
    }
  } else {
    if (item.type === 'found' && item.status === 'Reported') actions = action('receive', 'تأكيد الاستلام');
    if (reserved) actions = action('handover', 'تسجيل التسليم') + action('cancel', 'إلغاء القبول', 'ghost', approved.id);
    actions += `<div class="row">${action('edit', 'تعديل', 'ghost')}${action('remove', 'حذف', 'danger')}</div>`;
  }
  openSheet(item.title, `${photoOf(item, 'cover')}
    <p>${badge([item.type, item.type === 'lost' ? 'مفقود' : 'موجود'])}${badge(statusOf(item))}</p>
    <p>${esc(item.description)}</p>
    <dl><dt>${icon('pin')}المكان</dt><dd>${esc(item.location)}</dd><dt>${icon('date')}التاريخ</dt><dd>${prettyDate(item.date)}</dd>
      <dt>${icon('c' + item.categoryId)}الفئة</dt><dd>${esc(categories().find(c => c.id === item.categoryId)?.name)}</dd></dl>
    ${actions}`);
}

function openChooser() {
  const choice = (type, iconName, title, text) => `<button class="choice" data-report="${type}">${icon(iconName)}
    <span><strong>${title}</strong><small>${text}</small></span></button>`;
  openSheet('بلاغ جديد', choice('lost', 'help', 'فقدتُ غرضاً', 'سجّل بلاغ فقدان ليراه الجميع')
    + choice('found', 'hand', 'وجدتُ غرضاً', 'أعلن عنه ثم سلّمه لأمن الجامعة'));
}

function openReport(type) {
  const staff = AuthService.current().role === 'security';
  const title = staff ? 'تسجيل غرض لدى الأمن' : type === 'lost' ? 'بلاغ فقدان' : 'إعلان عثور';
  openSheet(title, `<form data-form="report" data-type="${type}">
    <label class="upload">${icon('camera')}<span id="upload-text">أضف صورة (اختياري)</span><input name="photo" type="file" accept="image/*"></label>
    <label>اسم الغرض<input name="title" required maxlength="60" placeholder="مثال: محفظة سوداء"></label>
    <label>الفئة<select name="categoryId">${categories().map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
    <label>المكان<input name="location" required maxlength="60" placeholder="مثال: المكتبة"></label>
    <label>التاريخ<input name="date" type="date" value="${today()}" max="${today()}" required></label>
    <label>الوصف<textarea name="description" required maxlength="300"></textarea></label>
    <button class="btn">${type === 'lost' ? 'إرسال البلاغ' : 'نشر الإعلان'}</button></form>`);
}

function openEdit(id) {
  const item = ItemService.search().find(i => i.id === id);
  openSheet('تعديل البلاغ', `<form data-form="edit" data-id="${id}">
    <label>اسم الغرض<input name="title" value="${esc(item.title)}" required></label>
    <label>المكان<input name="location" value="${esc(item.location)}" required></label>
    <label>الوصف<textarea name="description" required>${esc(item.description)}</textarea></label>
    <button class="btn">حفظ</button></form>`);
}

// Phone photos are large, so shrink them before saving in the browser.
async function readPhoto(file) {
  if (!file || !file.size) return '';
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 800 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.7);
  } catch {
    throw new Error('تعذرت قراءة الصورة');
  } finally {
    URL.revokeObjectURL(url);
  }
}

document.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.target;
  const values = Object.fromEntries(new FormData(form));
  const user = AuthService.current();
  const submit = form.querySelector('button.btn');
  submit.disabled = true;
  try {
    const kind = form.dataset.form;
    if (kind === 'login') {
      // Prototype shortcut: an empty field signs in with a demo account.
      const demo = values.email.trim().toLowerCase().startsWith('security') ? DEMO.security : DEMO.student;
      const [email, password] = values.email.trim() && values.password ? [values.email, values.password] : demo;
      await AuthService.login(email, password);
      return go('search');
    }
    if (kind === 'register') { await AuthService.register(values); return go('search'); }
    if (kind === 'claim') {
      user.submitClaim(ClaimService, Number(form.dataset.id), values.details);
      render(); openItem(Number(form.dataset.id));
      return show('تم إرسال طلبك إلى الأمن');
    }
    if (kind === 'edit') {
      ItemService.edit(Number(form.dataset.id), values);
      render(); openItem(Number(form.dataset.id));
      return show('تم الحفظ');
    }
    values.photo = await readPhoto(values.photo);
    if (user.role === 'security') ItemService.create(user, 'found', values);
    else if (form.dataset.type === 'lost') user.reportLost(ItemService, values);
    else user.reportFound(ItemService, values);
    filters = {};
    go('search');
    show(user.role === 'student' && form.dataset.type === 'found' ? 'تم النشر. سلّم الغرض لمكتب أمن الجامعة' : 'تم الحفظ');
  } catch (error) {
    // The browser raises this when its storage is full.
    show(error.name === 'QuotaExceededError' ? 'ذاكرة المتصفح ممتلئة، جرّب بدون صورة' : error.message, true);
  } finally {
    submit.disabled = false;
  }
});

document.addEventListener('input', event => {
  if (event.target.id !== 'keyword') return;
  filters.keyword = event.target.value;
  document.getElementById('results').innerHTML = listOf(filtered());
});

document.addEventListener('change', event => {
  if (event.target.name === 'photo') {
    document.getElementById('upload-text').textContent = event.target.files.length ? 'تم اختيار الصورة' : 'أضف صورة (اختياري)';
  }
});

document.addEventListener('click', async event => {
  const target = event.target.closest('[data-page],[data-action],[data-auth],[data-demo],[data-filter],[data-item],[data-report]');
  if (!target) return;
  const data = target.dataset;
  if (data.page) return go(data.page);
  if (data.auth) { authMode = data.auth; return render(); }
  if (data.demo) { await AuthService.login(...DEMO[data.demo]); return go('search'); }
  if ('filter' in data) { filters[data.filter] = data.value; return render(); }
  if (data.item) return openItem(Number(data.item));
  if (data.report) return openReport(data.report);
  const user = AuthService.current();
  const id = Number(data.id);
  const reopen = openItemId;
  try {
    switch (data.action) {
      case 'dismiss': return closeSheet();
      case 'add': return user.role === 'security' ? openReport('found') : openChooser();
      case 'edit': return openEdit(id);
      case 'logout': user.logout(); authMode = 'login'; filters = {}; return go('search');
      case 'receive': user.receiveItem(ItemService, id); break;
      case 'approve': user.reviewClaim(ClaimService, id, true); break;
      case 'reject': user.reviewClaim(ClaimService, id, false); break;
      case 'handover': user.recordHandover(ClaimService, id); break;
      case 'close': user.closeReport(ItemService, id); break;
      case 'cancel': user.cancelApproval(ClaimService, id); break;
      case 'remove':
        if (!confirm('حذف البلاغ نهائياً؟')) return;
        user.removeReport(ItemService, id);
        closeSheet(); render(); return show('تم الحذف');
    }
    render();
    if (reopen) openItem(reopen);
    show('تم');
  } catch (error) {
    show(error.message, true);
  }
});

AuthService.seed().then(() => AuthService.seedDemo()).then(render);

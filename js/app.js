// Presentation layer.
const view = document.getElementById('view');
const nav = document.getElementById('nav');
const message = document.getElementById('message');
const top_ = document.getElementById('top');
const STATUS = { Reported: 'تم التبليغ', InCustody: 'بعهدة الأمن', Returned: 'تم التسليم',
  Pending: 'قيد المراجعة', Approved: 'مقبول', Rejected: 'مرفوض' };
let page = 'search';
let filters = {};
let authMode = 'login';

const icon = path => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const ICONS = {
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  lost: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 17h.01',
  found: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v8M8 12h8',
  notes: 'M6 9a6 6 0 0 1 12 0c0 7 2 8 2 8H4s2-1 2-8M10 21h4',
  claims: 'M9 4h6v3H9zM7 6H5v15h14V6h-2M8.5 14l2.5 2.5 4.5-5',
  box: 'M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9'
};
const tone = status => (status === 'Returned' || status === 'Approved' ? 'ok'
  : status === 'Reported' || status === 'Pending' ? 'wait' : '');
const tag = status => `<span class="tag ${tone(status)}">${STATUS[status]}</span>`;

const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const categories = () => DataStore.load().categories;
const options = selected => categories().map(c =>
  `<option value="${c.id}" ${String(c.id) === String(selected) ? 'selected' : ''}>${esc(c.name)}</option>`).join('');

function show(text, isError = false) {
  message.textContent = text;
  message.className = isError ? 'error' : '';
  clearTimeout(show.timer);
  if (text) show.timer = setTimeout(() => (message.textContent = ''), 3500);
}

function go(next) { page = next; show(''); render(); }

function header(title, subtitle, logout) {
  top_.hidden = false;
  top_.innerHTML = `<div><h1>${title}</h1><small>${subtitle}</small></div>
    ${logout ? '<button class="icon-btn" data-action="logout">خروج</button>' : ''}`;
}

function render() {
  const user = AuthService.current();
  if (!user) { nav.hidden = true; top_.hidden = true; return renderLogin(); }
  const unread = NotificationService.forUser(user.id).filter(n => !n.isRead).length;
  const pending = ClaimService.all().filter(c => c.status === 'Pending').length;
  const links = user.role === 'student'
    ? [['search', 'الرئيسية'], ['lost', 'أضعت غرضاً'], ['found', 'وجدت غرضاً'], ['notes', 'الإشعارات', unread]]
    : [['search', 'البلاغات'], ['found', 'إضافة غرض'], ['claims', 'الطلبات', pending]];
  nav.hidden = false;
  nav.innerHTML = links.map(([id, label, count]) =>
    `<button data-page="${id}" class="${page === id ? 'active' : ''}">${icon(ICONS[id])}${label}
      ${count ? `<span class="badge">${count}</span>` : ''}</button>`).join('');
  header('FoundIt', user.role === 'student' ? `أهلاً ${esc(user.name)}` : 'أمن الجامعة', true);
  view.scrollTop = 0;
  if (page === 'lost' || page === 'found') return renderReport(user, page);
  if (page === 'notes') return renderNotes(user);
  if (page === 'claims') return renderClaims();
  renderSearch(user);
}

function renderLogin() {
  const hero = '<div class="hero"><div class="logo">F</div><h1>FoundIt</h1><p class="muted">مفقودات جامعة الشرق الأوسط</p></div>';
  view.innerHTML = authMode === 'login'
    ? `${hero}<form class="card" data-form="login">
        <label>البريد الجامعي<input name="email" type="email" placeholder="id${EMAIL_DOMAIN}" required></label>
        <label>كلمة المرور<input name="password" type="password" required></label>
        <button class="btn">تسجيل الدخول</button></form>
        <button class="link" data-auth="register">طالب جديد؟ أنشئ حساباً</button>`
    : `${hero}<form class="card" data-form="register">
        <label>الاسم<input name="name" required></label>
        <label>الرقم الجامعي<input name="universityId" required></label>
        <label>البريد الجامعي<input name="email" type="email" placeholder="id${EMAIL_DOMAIN}" required></label>
        <label>كلمة المرور<input name="password" type="password" minlength="8" required></label>
        <button class="btn">إنشاء الحساب</button></form>
        <button class="link" data-auth="login">عندك حساب؟ سجّل الدخول</button>`;
}

function renderReport(user, type) {
  const title = user.role === 'security' ? 'إضافة غرض بعهدة الأمن' : type === 'lost' ? 'بلاغ عن غرض مفقود' : 'بلاغ عن غرض ملقى';
  view.innerHTML = `
    <form class="card" data-form="report" data-type="${type}"><h2>${title}</h2>
      <label>اسم الغرض<input name="title" required></label>
      <label>الفئة<select name="categoryId">${options()}</select></label>
      <label>الوصف العام<textarea name="description" required></textarea></label>
      <label>المكان<input name="location" required></label>
      <label>التاريخ<input name="date" type="date" required></label>
      <label>صورة (اختياري)<input name="photo" type="file" accept="image/*"></label>
      <button class="btn">حفظ البلاغ</button></form>`;
}

function itemCard(item, user, claims) {
  const category = categories().find(c => c.id === item.categoryId);
  const mine = claims.find(c => c.itemId === item.id && c.studentId === user.id);
  let actions = '';
  if (user.role === 'student' && item.type === 'found' && item.status === 'InCustody') {
    actions = mine && mine.status !== 'Rejected'
      ? `<p>طلبك: ${tag(mine.status)}</p>`
      : `<form data-form="claim" data-id="${item.id}"><label>تفاصيل تثبت ملكيتك (يراها الأمن فقط)
           <textarea name="details" required></textarea></label><button class="btn">هذا غرضي، طلب استلام</button></form>`;
  }
  if (user.role === 'security') {
    const main = [];
    if (item.type === 'found' && item.status === 'Reported') main.push(`<button class="btn" data-action="receive" data-id="${item.id}">تأكيد الاستلام</button>`);
    if (claims.some(c => c.itemId === item.id && c.status === 'Approved') && item.status === 'InCustody') {
      main.push(`<button class="btn" data-action="handover" data-id="${item.id}">تسجيل التسليم</button>`);
    }
    actions = `${main.length ? `<div class="row">${main.join('')}</div>` : ''}
      <div class="row"><button class="btn light" data-action="edit" data-id="${item.id}">تعديل</button>
      <button class="btn light" data-action="remove" data-id="${item.id}">حذف</button></div>`;
  }
  const picture = item.photo.startsWith('data:image/')
    ? `<img class="thumb" src="${esc(item.photo)}" alt="صورة الغرض">` : `<span class="thumb">${icon(ICONS.box)}</span>`;
  return `<article class="card">
    <div class="item-head">${picture}<div><h2>${esc(item.title)}</h2>
      <span class="tag">${item.type === 'lost' ? 'مفقود' : 'ملقى'}</span> ${tag(item.status)}</div></div>
    <p>${esc(item.description)}</p>
    <p class="muted">${esc(category?.name)} · ${esc(item.location)} · ${esc(item.date)}</p>
    ${actions}</article>`;
}

function renderSearch(user) {
  const claims = ClaimService.all();
  const items = ItemService.search(filters);
  view.innerHTML = `
    <form data-form="search">
      <div class="search"><input name="keyword" value="${esc(filters.keyword)}" placeholder="ابحث عن غرض..." aria-label="كلمة البحث"><button class="btn">بحث</button></div>
      <div class="filters">
        <label><select name="categoryId" aria-label="الفئة"><option value="">كل الفئات</option>${options(filters.categoryId)}</select></label>
        <label><input name="date" type="date" value="${esc(filters.date)}" aria-label="التاريخ"></label>
      </div>
    </form>
    ${items.map(item => itemCard(item, user, claims)).join('') || '<p class="card muted">لا توجد نتائج</p>'}`;
}

function renderClaims() {
  const data = DataStore.load();
  view.innerHTML = '<h2>طلبات الاستلام</h2>' + (ClaimService.all().reverse().map(claim => {
    const item = data.items.find(i => i.id === claim.itemId);
    const student = data.users.find(u => u.id === claim.studentId);
    return `<article class="card">
      <div class="item-head"><span class="thumb">${icon(ICONS.claims)}</span><div><h2>${esc(item.title)}</h2>${tag(claim.status)}</div></div>
      <p class="muted">${esc(student.name)} · ${esc(student.universityId)}</p><p>${esc(claim.details)}</p>
      ${claim.status === 'Pending' ? `<div class="row"><button class="btn" data-action="approve" data-id="${claim.id}">قبول</button>
        <button class="btn light" data-action="reject" data-id="${claim.id}">رفض</button></div>` : ''}</article>`;
  }).join('') || '<p class="card muted">لا توجد طلبات</p>');
}

function renderNotes(user) {
  view.innerHTML = '<h2>الإشعارات</h2>' + (NotificationService.forUser(user.id).map(n =>
    `<div class="card item-head"><span class="thumb">${icon(ICONS.notes)}</span><div>${n.isRead ? '' : '<span class="tag">جديد</span>'}<p>${esc(n.message)}</p></div></div>`).join('') ||
    '<p class="card muted">لا توجد إشعارات</p>');
  NotificationService.markAllRead(user.id);
}

const readPhoto = file => new Promise((resolve, reject) => {
  if (!file || !file.size) return resolve('');
  if (file.size > 500 * 1024) return reject(new Error('حجم الصورة أكبر من 500KB'));
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(new Error('تعذرت قراءة الصورة'));
  reader.readAsDataURL(file);
});

document.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.target;
  const values = Object.fromEntries(new FormData(form));
  const user = AuthService.current();
  try {
    if (form.dataset.form === 'login') { await AuthService.login(values.email, values.password); return go('search'); }
    if (form.dataset.form === 'register') { await AuthService.register(values); return go('search'); }
    if (form.dataset.form === 'search') { filters = values; return render(); }
    if (form.dataset.form === 'claim') {
      user.submitClaim(ClaimService, Number(form.dataset.id), values.details);
      render();
      return show('تم إرسال طلبك إلى الأمن');
    }
    values.photo = await readPhoto(values.photo);
    if (user.role === 'security') ItemService.create(user, 'found', values);
    else if (form.dataset.type === 'lost') user.reportLost(ItemService, values);
    else user.reportFound(ItemService, values);
    filters = {};
    go('search');
    show(user.role === 'student' && form.dataset.type === 'found' ? 'تم الحفظ. سلّم الغرض إلى مكتب أمن الجامعة' : 'تم حفظ البلاغ');
  } catch (error) {
    show(error.message, true);
  }
});

document.addEventListener('click', event => {
  const button = event.target.closest('button[data-page], button[data-action], button[data-auth]');
  if (!button) return;
  if (button.dataset.page) return go(button.dataset.page);
  if (button.dataset.auth) { authMode = button.dataset.auth; return render(); }
  const user = AuthService.current();
  const id = Number(button.dataset.id);
  try {
    switch (button.dataset.action) {
      case 'logout': user.logout(); authMode = 'login'; filters = {}; return go('search');
      case 'receive': user.receiveItem(ItemService, id); break;
      case 'approve': user.reviewClaim(ClaimService, id, true); break;
      case 'reject': user.reviewClaim(ClaimService, id, false); break;
      case 'handover': user.recordHandover(ClaimService, id); break;
      case 'remove':
        if (!confirm('حذف البلاغ نهائياً؟')) return;
        user.removeReport(ItemService, id); break;
      case 'edit': {
        const item = ItemService.search().find(i => i.id === id);
        const title = prompt('اسم الغرض', item.title);
        if (title === null) return;
        const description = prompt('الوصف', item.description);
        if (description === null) return;
        const location = prompt('المكان', item.location);
        if (location === null) return;
        ItemService.edit(id, { title, description, location }); break;
      }
    }
    render();
    show('تم');
  } catch (error) {
    show(error.message, true);
  }
});

AuthService.seed().then(render);

// Presentation layer.
const view = document.getElementById('view');
const nav = document.getElementById('nav');
const message = document.getElementById('message');
const top_ = document.getElementById('top');
const STATUS = { Reported: 'بانتظار التسليم للأمن', InCustody: 'محفوظ لدى الأمن', Returned: 'أُعيد لصاحبه',
  Closed: 'مغلق', Pending: 'قيد المراجعة', Approved: 'مقبول', Rejected: 'مرفوض', Cancelled: 'ملغى' };
const CATEGORY_ICONS = {
  1: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2',
  2: 'M3 6h18v12H3zM7 10a2 2 0 1 0 4 0 2 2 0 0 0-4 0M6 15h6M14 10h4M14 13h3',
  3: 'M8 15a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 12l8 8M17 17l2-2',
  4: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11'
};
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
const tone = status => (status === 'Returned' || status === 'Approved' || status === 'Closed' ? 'ok'
  : status === 'Reported' || status === 'Pending' ? 'wait' : '');
const tag = (status, label = STATUS[status]) => `<span class="tag ${tone(status)}">${label}</span>`;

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
    ? [['search', 'الرئيسية'], ['lost', 'بلاغ فقدان'], ['found', 'إعلان عثور'], ['notes', 'الإشعارات', unread]]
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
  const title = user.role === 'security' ? 'تسجيل غرض محفوظ لدى الأمن' : type === 'lost' ? 'بلاغ عن فقدان غرض' : 'إعلان عن العثور على مفقود';
  view.innerHTML = `
    <form class="card" data-form="report" data-type="${type}"><h2>${title}</h2>
      <label>اسم الغرض<input name="title" required></label>
      <label>الفئة<select name="categoryId">${options()}</select></label>
      <label>الوصف العام<textarea name="description" required></textarea></label>
      <label>المكان<input name="location" required></label>
      <label>التاريخ<input name="date" type="date" required></label>
      <label>صورة (اختياري)<input name="photo" type="file" accept="image/*"></label>
      <button class="btn">${type === 'lost' ? 'إرسال البلاغ' : 'نشر الإعلان'}</button></form>`;
}

function itemCard(item, user, claims) {
  const category = categories().find(c => c.id === item.categoryId);
  const own = claims.filter(c => c.itemId === item.id && c.studentId === user.id).pop();
  const approved = claims.find(c => c.itemId === item.id && c.status === 'Approved');
  const reserved = approved && item.status === 'InCustody';
  let actions = '';
  if (user.role === 'student') {
    if (item.type === 'found' && item.status === 'InCustody') {
      if (own && (own.status === 'Pending' || own.status === 'Approved')) actions = `<p>طلبك: ${tag(own.status)}</p>`;
      else if (reserved) actions = '<p class="muted">محجوز: يوجد طلب مقبول بانتظار الاستلام</p>';
      else actions = `<details><summary class="btn">هذا الغرض لي</summary>
        <form data-form="claim" data-id="${item.id}"><label>تفاصيل تثبت ملكيتك (يراها الأمن فقط)
        <textarea name="details" required></textarea></label><button class="btn">إرسال طلب الاستلام</button></form></details>`;
    }
    if (item.type === 'lost' && item.status === 'Reported' && item.reporterId === user.id) {
      actions = `<button class="btn light" data-action="close" data-id="${item.id}">وجدتُه، إغلاق البلاغ</button>`;
    }
  }
  if (user.role === 'security') {
    const main = [];
    if (item.type === 'found' && item.status === 'Reported') main.push(`<button class="btn" data-action="receive" data-id="${item.id}">تأكيد الاستلام</button>`);
    if (reserved) {
      main.push(`<button class="btn" data-action="handover" data-id="${item.id}">تسجيل التسليم</button>`,
        `<button class="btn light" data-action="cancel" data-id="${approved.id}">إلغاء القبول</button>`);
    }
    actions = `${main.length ? `<div class="row">${main.join('')}</div>` : ''}
      <div class="row small"><button class="link" data-action="edit" data-id="${item.id}">تعديل</button>
      <button class="link" data-action="remove" data-id="${item.id}">حذف</button></div>`;
  }
  const picture = item.photo.startsWith('data:image/')
    ? `<img class="thumb" src="${esc(item.photo)}" alt="صورة الغرض">`
    : `<span class="thumb">${icon(CATEGORY_ICONS[item.categoryId] || ICONS.box)}</span>`;
  const state = item.type === 'lost' && item.status === 'Reported' ? tag('Reported', 'قيد البحث') : tag(item.status);
  return `<article class="card item ${item.type}">
    <div class="item-head">${picture}<div class="grow"><span class="kind">${item.type === 'lost' ? 'مفقود' : 'تم العثور عليه'}</span>
      <h2>${esc(item.title)}</h2><p class="muted">${esc(category?.name)}</p></div></div>
    <p>${esc(item.description)}</p>
    <p class="muted meta"><span>${icon('M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4')}${esc(item.location)}</span><span>${esc(item.date)}</span></p>
    ${state}
    ${actions}</article>`;
}

function renderSearch(user) {
  const claims = ClaimService.all();
  const items = ItemService.search(filters);
  const chips = [{ id: '', name: 'الكل' }, ...categories()].map(c =>
    `<button type="button" class="chip ${String(filters.categoryId || '') === String(c.id) ? 'active' : ''}" data-category="${c.id}">${esc(c.name)}</button>`).join('');
  view.innerHTML = `
    <form class="search" data-form="search">${icon(ICONS.search)}
      <input name="keyword" value="${esc(filters.keyword)}" placeholder="ابحث بالاسم أو المكان" aria-label="كلمة البحث"></form>
    <div class="chips">${chips}</div>
    <p class="muted count">عدد النتائج: ${items.length}</p>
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
    if (form.dataset.form === 'search') { filters = { ...filters, ...values }; return render(); }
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
    show(user.role === 'student' && form.dataset.type === 'found' ? 'تم نشر الإعلان. يرجى تسليم الغرض إلى مكتب أمن الجامعة' : 'تم الحفظ');
  } catch (error) {
    show(error.message, true);
  }
});

document.addEventListener('click', event => {
  const button = event.target.closest('button[data-page], button[data-action], button[data-auth], button[data-category]');
  if (!button) return;
  if (button.dataset.page) return go(button.dataset.page);
  if (button.dataset.auth) { authMode = button.dataset.auth; return render(); }
  if ('category' in button.dataset) { filters.categoryId = button.dataset.category; return render(); }
  const user = AuthService.current();
  const id = Number(button.dataset.id);
  try {
    switch (button.dataset.action) {
      case 'logout': user.logout(); authMode = 'login'; filters = {}; return go('search');
      case 'receive': user.receiveItem(ItemService, id); break;
      case 'approve': user.reviewClaim(ClaimService, id, true); break;
      case 'reject': user.reviewClaim(ClaimService, id, false); break;
      case 'handover': user.recordHandover(ClaimService, id); break;
      case 'close': user.closeReport(ItemService, id); break;
      case 'cancel': user.cancelApproval(ClaimService, id); break;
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

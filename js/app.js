// Presentation layer.
const view = document.getElementById('view');
const nav = document.getElementById('nav');
const message = document.getElementById('message');
const STATUS = { Reported: 'تم التبليغ', InCustody: 'بعهدة الأمن', Returned: 'تم التسليم',
  Pending: 'قيد المراجعة', Approved: 'مقبول', Rejected: 'مرفوض' };
let page = 'search';
let filters = {};

const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const categories = () => DataStore.load().categories;
const options = selected => categories().map(c =>
  `<option value="${c.id}" ${String(c.id) === String(selected) ? 'selected' : ''}>${esc(c.name)}</option>`).join('');

function show(text, isError = false) {
  message.textContent = text;
  message.className = isError ? 'error' : '';
}

function go(next) { page = next; show(''); render(); }

function render() {
  const user = AuthService.current();
  if (!user) { nav.innerHTML = ''; return renderLogin(); }
  const unread = NotificationService.forUser(user.id).filter(n => !n.isRead).length;
  const links = user.role === 'student'
    ? [['search', 'البحث'], ['lost', 'بلاغ مفقود'], ['found', 'بلاغ ملقى'], ['notes', `الإشعارات (${unread})`]]
    : [['search', 'البلاغات'], ['found', 'إضافة غرض'], ['claims', 'طلبات الاستلام']];
  nav.innerHTML = links.map(([id, label]) => `<button data-page="${id}">${label}</button>`).join('') +
    '<button data-action="logout">خروج</button>';
  if (page === 'lost' || page === 'found') return renderReport(user, page);
  if (page === 'notes') return renderNotes(user);
  if (page === 'claims') return renderClaims();
  renderSearch(user);
}

function renderLogin() {
  view.innerHTML = `
    <form class="card" data-form="login"><h2>تسجيل الدخول</h2>
      <label>البريد الجامعي<input name="email" type="email" required></label>
      <label>كلمة المرور<input name="password" type="password" required></label>
      <button>دخول</button></form>
    <form class="card" data-form="register"><h2>حساب طالب جديد</h2>
      <label>الاسم<input name="name" required></label>
      <label>الرقم الجامعي<input name="universityId" required></label>
      <label>البريد الجامعي<input name="email" type="email" placeholder="id${EMAIL_DOMAIN}" required></label>
      <label>كلمة المرور<input name="password" type="password" minlength="8" required></label>
      <button>إنشاء الحساب</button></form>`;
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
      <button>حفظ البلاغ</button></form>`;
}

function itemCard(item, user, claims) {
  const category = categories().find(c => c.id === item.categoryId);
  const mine = claims.find(c => c.itemId === item.id && c.studentId === user.id);
  let actions = '';
  if (user.role === 'student' && item.type === 'found' && item.status === 'InCustody') {
    actions = mine && mine.status !== 'Rejected'
      ? `<p>طلبك: <span class="tag">${STATUS[mine.status]}</span></p>`
      : `<form data-form="claim" data-id="${item.id}"><label>تفاصيل تثبت أن الغرض لك (يراها الأمن فقط)
           <textarea name="details" required></textarea></label><button>طلب استلام</button></form>`;
  }
  if (user.role === 'security') {
    if (item.type === 'found' && item.status === 'Reported') actions += `<button data-action="receive" data-id="${item.id}">تأكيد الاستلام</button> `;
    if (claims.some(c => c.itemId === item.id && c.status === 'Approved') && item.status === 'InCustody') {
      actions += `<button data-action="handover" data-id="${item.id}">تسجيل التسليم</button> `;
    }
    actions += `<button data-action="edit" data-id="${item.id}">تعديل</button>
      <button class="danger" data-action="remove" data-id="${item.id}">حذف</button>`;
  }
  return `<article class="card">
    <h2>${esc(item.title)}</h2>
    <span class="tag">${item.type === 'lost' ? 'مفقود' : 'ملقى'}</span> <span class="tag">${STATUS[item.status]}</span>
    <p>${esc(item.description)}</p>
    <p>${esc(category?.name)} · ${esc(item.location)} · ${esc(item.date)}</p>
    ${item.photo.startsWith('data:image/') ? `<img class="photo" src="${esc(item.photo)}" alt="صورة الغرض">` : ''}
    ${actions}</article>`;
}

function renderSearch(user) {
  const claims = ClaimService.all();
  const items = ItemService.search(filters);
  view.innerHTML = `
    <form class="card" data-form="search"><div class="filters">
      <label>كلمة البحث<input name="keyword" value="${esc(filters.keyword)}"></label>
      <label>الفئة<select name="categoryId"><option value="">الكل</option>${options(filters.categoryId)}</select></label>
      <label>التاريخ<input name="date" type="date" value="${esc(filters.date)}"></label>
    </div><button>بحث</button></form>
    ${items.map(item => itemCard(item, user, claims)).join('') || '<p class="card">لا توجد نتائج</p>'}`;
}

function renderClaims() {
  const data = DataStore.load();
  view.innerHTML = '<h2>طلبات الاستلام</h2>' + (ClaimService.all().reverse().map(claim => {
    const item = data.items.find(i => i.id === claim.itemId);
    const student = data.users.find(u => u.id === claim.studentId);
    return `<article class="card"><h2>${esc(item.title)}</h2>
      <p>${esc(student.name)} · ${esc(student.universityId)}</p><p>${esc(claim.details)}</p>
      <span class="tag">${STATUS[claim.status]}</span><br>
      ${claim.status === 'Pending' ? `<button data-action="approve" data-id="${claim.id}">قبول</button>
        <button class="danger" data-action="reject" data-id="${claim.id}">رفض</button>` : ''}</article>`;
  }).join('') || '<p class="card">لا توجد طلبات</p>');
}

function renderNotes(user) {
  view.innerHTML = '<h2>الإشعارات</h2>' + (NotificationService.forUser(user.id).map(n =>
    `<p class="card">${n.isRead ? '' : '<span class="tag">جديد</span> '}${esc(n.message)}</p>`).join('') ||
    '<p class="card">لا توجد إشعارات</p>');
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
  const button = event.target.closest('button[data-page], button[data-action]');
  if (!button) return;
  if (button.dataset.page) return go(button.dataset.page);
  const user = AuthService.current();
  const id = Number(button.dataset.id);
  try {
    switch (button.dataset.action) {
      case 'logout': user.logout(); return go('search');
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

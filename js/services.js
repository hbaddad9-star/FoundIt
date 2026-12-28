// Business logic layer.
const EMAIL_DOMAIN = '@meu.edu.jo';

async function hashPassword(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// Public demo accounts of the prototype.
const DEMO = { student: ['demo@meu.edu.jo', 'Student123'], security: ['security@meu.edu.jo', 'Security123'] };

const toUser = row => (row.role === 'security' ? new SecurityStaff(row) : new Student(row));

const AuthService = {
  // Demo Security account for the prototype only.
  async seed() {
    const data = DataStore.load();
    if (data.users.some(u => u.role === 'security')) return;
    data.users.push({ id: DataStore.nextId(data.users), name: 'أمن الجامعة', email: 'security' + EMAIL_DOMAIN,
      passwordHash: await hashPassword('Security123'), role: 'security', staffNumber: 'S-001' });
    DataStore.save(data);
  },
  // Sample accounts and items so a first visitor does not see an empty app.
  async seedDemo() {
    const data = DataStore.load();
    if (data.demoSeeded) return;
    let student = data.users.find(u => u.email === DEMO.student[0]);
    if (!student) {
      student = { id: DataStore.nextId(data.users), name: 'طالب تجريبي', universityId: '202600000', email: DEMO.student[0],
        passwordHash: await hashPassword(DEMO.student[1]), role: 'student' };
      data.users.push(student);
    }
    const staff = data.users.find(u => u.role === 'security');
    const day = back => new Date(Date.now() - back * 864e5).toLocaleDateString('en-CA');
    if (!data.items.length) {
      [['found', 2, 'محفظة جلد سوداء', 'محفظة رجالية سوداء صغيرة', 'المكتبة', 3, staff, 'InCustody'],
       ['found', 3, 'مفاتيح سيارة', 'مفتاحان مع ميدالية حمراء', 'موقف الطلاب', 2, staff, 'InCustody'],
       ['lost', 4, 'دفتر محاضرات', 'دفتر أزرق لمادة قواعد البيانات', 'مبنى تكنولوجيا المعلومات', 1, student, 'Reported'],
       ['found', 1, 'سماعة لاسلكية', 'سماعة بيضاء داخل علبتها', 'الكافتيريا', 0, staff, 'InCustody']
      ].forEach(([type, categoryId, title, description, location, back, user, status]) =>
        data.items.push({ id: DataStore.nextId(data.items), reporterId: user.id, type, categoryId, title, description,
          location, date: day(back), photo: '', status }));
    }
    data.demoSeeded = true;
    DataStore.save(data);
  },
  async register({ name, universityId, email, password }) {
    const data = DataStore.load();
    email = email.trim().toLowerCase();
    if (!email.endsWith(EMAIL_DOMAIN)) throw new Error('استخدم البريد الجامعي ' + EMAIL_DOMAIN);
    if (password.length < 8) throw new Error('كلمة المرور 8 خانات على الأقل');
    if (data.users.some(u => u.email === email)) throw new Error('البريد مسجل مسبقاً');
    const row = { id: DataStore.nextId(data.users), name: name.trim(), universityId: universityId.trim(), email,
      passwordHash: await hashPassword(password), role: 'student' };
    data.users.push(row);
    DataStore.save(data);
    localStorage.setItem('foundit-user', row.id);
  },
  async login(email, password) {
    const row = DataStore.load().users.find(u => u.email === email.trim().toLowerCase());
    if (!row || !toUser(row).login(await hashPassword(password))) throw new Error('البريد أو كلمة المرور غير صحيحة');
    localStorage.setItem('foundit-user', row.id);
  },
  current() {
    const id = Number(localStorage.getItem('foundit-user'));
    const row = DataStore.load().users.find(u => u.id === id);
    return row ? toUser(row) : null;
  }
};

const NotificationService = {
  add(data, userId, message) {
    data.notifications.push({ id: DataStore.nextId(data.notifications), userId, message, isRead: false,
      createdAt: new Date().toISOString() });
  },
  forUser(userId) {
    return DataStore.load().notifications.filter(n => n.userId === userId).map(n => new Notification(n)).reverse();
  },
  markAllRead(userId) {
    const data = DataStore.load();
    data.notifications = data.notifications.map(n => {
      const note = new Notification(n);
      if (note.userId === userId) note.markRead();
      return note;
    });
    DataStore.save(data);
  }
};

const ItemService = {
  // Students create lost and found reports; Security adds items it already holds.
  create(user, type, details) {
    const data = DataStore.load();
    for (const field of ['title', 'description', 'location', 'date', 'categoryId']) {
      if (!String(details[field] || '').trim()) throw new Error('عبّئ كل الحقول المطلوبة');
    }
    const row = { id: DataStore.nextId(data.items), reporterId: user.id, type, title: details.title.trim(),
      description: details.description.trim(), location: details.location.trim(), date: details.date,
      categoryId: Number(details.categoryId), photo: details.photo || '',
      status: user.role === 'security' ? 'InCustody' : 'Reported' };
    data.items.push(row);
    DataStore.save(data);
    return new Item(row);
  },
  search({ keyword = '', categoryId = '' } = {}) {
    return DataStore.load().items.map(row => new Item(row)).filter(item =>
      item.matches(keyword) && (!categoryId || item.categoryId === Number(categoryId))
    ).reverse();
  },
  change(itemId, action) {
    const data = DataStore.load();
    const index = data.items.findIndex(i => i.id === itemId);
    if (index < 0) throw new Error('البلاغ غير موجود');
    const item = new Item(data.items[index]);
    action(item, data);
    data.items[index] = item;
    DataStore.save(data);
  },
  receive(itemId) {
    this.change(itemId, (item, data) => {
      item.receive();
      NotificationService.add(data, item.reporterId, `استلم الأمن الغرض: ${item.title}`);
    });
  },
  // Only the student who reported a lost item can close it.
  close(user, itemId) {
    this.change(itemId, item => {
      if (item.reporterId !== user.id) throw new Error('هذا البلاغ ليس لك');
      item.close();
    });
  },
  edit(itemId, details) {
    this.change(itemId, item => {
      for (const field of ['title', 'description', 'location']) {
        if (details[field] && details[field].trim()) item[field] = details[field].trim();
      }
    });
  },
  remove(itemId) {
    const data = DataStore.load();
    const item = data.items.find(i => i.id === itemId);
    if (!item) return;
    data.items = data.items.filter(i => i.id !== itemId);
    data.claims = data.claims.filter(c => c.itemId !== itemId);
    NotificationService.add(data, item.reporterId, `تم حذف البلاغ: ${item.title}`);
    DataStore.save(data);
  }
};

const ClaimService = {
  all() { return DataStore.load().claims.map(row => new Claim(row)); },
  create(student, itemId, details) {
    const data = DataStore.load();
    const item = data.items.find(i => i.id === itemId);
    if (!item || item.type !== 'found' || item.status !== 'InCustody') throw new Error('لا يمكن طلب هذا الغرض حالياً');
    if (data.claims.some(c => c.itemId === itemId && c.status === 'Approved')) throw new Error('الغرض محجوز لطلب مقبول');
    if (!details.trim()) throw new Error('اكتب تفاصيل تثبت ملكيتك');
    if (data.claims.some(c => c.itemId === itemId && c.studentId === student.id && c.status === 'Pending')) {
      throw new Error('عندك طلب قيد المراجعة على هذا الغرض');
    }
    data.claims.push({ id: DataStore.nextId(data.claims), itemId, studentId: student.id, details: details.trim(),
      status: 'Pending', reviewedBy: null, createdAt: new Date().toISOString() });
    DataStore.save(data);
  },
  review(staff, claimId, approved) {
    const data = DataStore.load();
    const index = data.claims.findIndex(c => c.id === claimId);
    if (index < 0) throw new Error('الطلب غير موجود');
    const claim = new Claim(data.claims[index]);
    const item = data.items.find(i => i.id === claim.itemId);
    if (approved && data.claims.some(c => c.itemId === claim.itemId && c.status === 'Approved')) {
      throw new Error('يوجد طلب مقبول لهذا الغرض');
    }
    approved ? claim.approve(staff.id) : claim.reject(staff.id);
    data.claims[index] = claim;
    NotificationService.add(data, claim.studentId,
      approved ? `تم قبول طلبك: ${item.title}. راجع مكتب الأمن` : `تم رفض طلبك: ${item.title}`);
    DataStore.save(data);
  },
  // Frees an item whose approved claimant never collected it.
  cancel(claimId) {
    const data = DataStore.load();
    const index = data.claims.findIndex(c => c.id === claimId);
    if (index < 0) throw new Error('الطلب غير موجود');
    const claim = new Claim(data.claims[index]);
    const item = data.items.find(i => i.id === claim.itemId);
    if (item.status !== 'InCustody') throw new Error('الغرض ليس بعهدة الأمن');
    claim.cancel();
    data.claims[index] = claim;
    NotificationService.add(data, claim.studentId, `تم إلغاء قبول طلبك لعدم الاستلام: ${item.title}`);
    DataStore.save(data);
  },
  handover(itemId) {
    const approved = this.all().find(c => c.itemId === itemId && c.status === 'Approved');
    if (!approved) throw new Error('لا يوجد طلب مقبول لهذا الغرض');
    ItemService.change(itemId, (item, data) => {
      item.markReturned();
      // Claims still waiting are closed once the item leaves the office.
      data.claims.filter(c => c.itemId === itemId && c.status === 'Pending').forEach(c => {
        c.status = 'Rejected';
        NotificationService.add(data, c.studentId, `تم تسليم الغرض لصاحبه: ${item.title}`);
      });
      NotificationService.add(data, approved.studentId, `تم تسليمك الغرض: ${item.title}`);
    });
  }
};

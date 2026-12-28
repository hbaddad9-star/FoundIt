// Some phone viewers block localStorage; keep the data in memory there.
const storage = (() => {
  try {
    localStorage.setItem('foundit-test', '1');
    localStorage.removeItem('foundit-test');
    return localStorage;
  } catch {
    const map = new Map();
    return { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: k => map.delete(k) };
  }
})();

// Data access layer. Replace this object with API calls to move to SQL Server.
const DataStore = {
  key: 'foundit',
  load() {
    const saved = storage.getItem(this.key);
    if (saved) return JSON.parse(saved);
    return {
      users: [],
      items: [],
      claims: [],
      notifications: [],
      categories: [
        { id: 1, name: 'إلكترونيات' }, { id: 2, name: 'بطاقات ومحافظ' },
        { id: 3, name: 'مفاتيح' }, { id: 4, name: 'كتب وقرطاسية' }, { id: 5, name: 'أخرى' }
      ]
    };
  },
  save(data) { storage.setItem(this.key, JSON.stringify(data)); },
  nextId(list) { return list.reduce((max, row) => Math.max(max, row.id), 0) + 1; }
};

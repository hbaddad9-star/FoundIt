// Data access layer. Replace this object with API calls to move to SQL Server.
const DataStore = {
  key: 'foundit',
  load() {
    const saved = localStorage.getItem(this.key);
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
  save(data) { localStorage.setItem(this.key, JSON.stringify(data)); },
  nextId(list) { return list.reduce((max, row) => Math.max(max, row.id), 0) + 1; }
};

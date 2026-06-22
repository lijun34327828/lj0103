const db = require('../data/database');
const { v4: uuidv4 } = require('uuid');

class ColumnService {
  static getAll() {
    return db.columns.map(col => ({
      ...col,
      scheduleCount: db.schedules.filter(s => s.columnId === col.id).length,
      materialCount: this.getColumnMaterialCount(col.id)
    }));
  }

  static getById(id) {
    const col = db.columns.find(c => c.id === id);
    if (!col) return null;
    return {
      ...col,
      schedules: db.schedules.filter(s => s.columnId === col.id),
      permissions: db.permissions.filter(p => p.columnId === col.id)
    };
  }

  static getColumnMaterialCount(columnId) {
    const schedules = db.schedules.filter(s => s.columnId === columnId);
    const matIds = new Set();
    schedules.forEach(s => s.materialIds.forEach(mid => matIds.add(mid)));
    return matIds.size;
  }

  static create(data) {
    const column = {
      id: 'col-' + uuidv4().slice(0, 8),
      name: data.name,
      description: data.description || '',
      createdAt: new Date().toISOString()
    };
    db.columns.push(column);
    return column;
  }

  static update(id, data) {
    const idx = db.columns.findIndex(c => c.id === id);
    if (idx === -1) return null;
    db.columns[idx] = { ...db.columns[idx], ...data };
    return db.columns[idx];
  }

  static delete(id) {
    const idx = db.columns.findIndex(c => c.id === id);
    if (idx === -1) return false;
    const schedules = db.schedules.filter(s => s.columnId === id);
    if (schedules.length > 0) {
      return { success: false, error: '栏目下存在排期，无法删除' };
    }
    db.columns.splice(idx, 1);
    db.permissions = db.permissions.filter(p => p.columnId !== id);
    return { success: true };
  }
}

module.exports = ColumnService;

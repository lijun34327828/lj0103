const db = require('../data/database');
const { v4: uuidv4 } = require('uuid');

class MaterialService {
  static getAll(filters = {}) {
    let materials = [...db.materials];
    if (filters.category) {
      materials = materials.filter(m => m.category === filters.category);
    }
    if (filters.keyword) {
      const kw = filters.keyword.toLowerCase();
      materials = materials.filter(m => m.name.toLowerCase().includes(kw));
    }
    return materials.map(m => ({
      ...m,
      isExpired: this.isExpired(m),
      usedInColumns: this.getUsedInColumns(m.id)
    }));
  }

  static getById(id) {
    const m = db.materials.find(m => m.id === id);
    if (!m) return null;
    return {
      ...m,
      isExpired: this.isExpired(m),
      usedInColumns: this.getUsedInColumns(m.id)
    };
  }

  static isExpired(material) {
    if (material.category !== 'purchased' || !material.expiryDate) return false;
    return new Date(material.expiryDate) < new Date();
  }

  static getUsedInColumns(materialId) {
    const usages = db.usageLedger.filter(u => u.materialId === materialId);
    const columnIds = [...new Set(usages.map(u => u.columnId))];
    return columnIds
      .map(cid => db.columns.find(c => c.id === cid))
      .filter(Boolean)
      .map(c => ({ id: c.id, name: c.name }));
  }

  static create(data) {
    const material = {
      id: 'mat-' + uuidv4().slice(0, 8),
      name: data.name,
      type: data.type || 'video',
      category: data.category || 'original',
      duration: data.duration || 0,
      url: data.url || '',
      uploader: data.uploader || 'admin',
      createdAt: new Date().toISOString(),
      expiryDate: data.category === 'purchased' ? data.expiryDate : null
    };
    db.materials.push(material);
    return material;
  }

  static update(id, data) {
    const idx = db.materials.findIndex(m => m.id === id);
    if (idx === -1) return null;
    const updated = { ...db.materials[idx], ...data };
    if (updated.category === 'original') {
      updated.expiryDate = null;
    }
    db.materials[idx] = updated;
    return updated;
  }

  static delete(id) {
    const idx = db.materials.findIndex(m => m.id === id);
    if (idx === -1) return false;
    const usages = db.usageLedger.filter(u => u.materialId === id);
    if (usages.length > 0) {
      return { success: false, error: '素材已被引用，无法删除' };
    }
    db.materials.splice(idx, 1);
    return { success: true };
  }

  static checkExportPermission(id) {
    const material = db.materials.find(m => m.id === id);
    if (!material) {
      return { allowed: false, reason: '素材不存在' };
    }
    if (this.isExpired(material)) {
      return {
        allowed: false,
        reason: `外购素材已过期（过期时间：${material.expiryDate}），已限制剪辑导出`,
        material
      };
    }
    return { allowed: true, material };
  }

  static getUsageLedger(materialId = null) {
    let ledger = [...db.usageLedger];
    if (materialId) {
      ledger = ledger.filter(u => u.materialId === materialId);
    }
    return ledger.map(u => {
      const material = db.materials.find(m => m.id === u.materialId);
      const column = db.columns.find(c => c.id === u.columnId);
      const schedule = db.schedules.find(s => s.id === u.scheduleId);
      return {
        ...u,
        materialName: material ? material.name : '未知素材',
        columnName: column ? column.name : '未知栏目',
        scheduleTitle: schedule ? schedule.title : '未知排期'
      };
    });
  }
}

module.exports = MaterialService;

const db = require('../data/database');
const { v4: uuidv4 } = require('uuid');

const WARN_WINDOW_DAYS = 7;
const EXPORT_CHECK_TTL_MS = 5 * 60 * 1000;
const exportCheckCache = new Map();

class MaterialService {
  static getWarningWindowDays() {
    return WARN_WINDOW_DAYS;
  }

  static getDaysUntilExpiry(material) {
    if (material.category !== 'purchased' || !material.expiryDate) return null;
    const now = new Date();
    const expiry = new Date(material.expiryDate);
    const diffMs = expiry.getTime() - now.getTime();
    return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  }

  static isExpired(material, referenceTime = null) {
    if (material.category !== 'purchased' || !material.expiryDate) return false;
    const ref = referenceTime ? new Date(referenceTime) : new Date();
    return new Date(material.expiryDate) < ref;
  }

  static isExpiringSoon(material) {
    const days = this.getDaysUntilExpiry(material);
    if (days === null) return false;
    return days >= 0 && days <= WARN_WINDOW_DAYS;
  }

  static getExpiryStatus(material) {
    if (this.isExpired(material)) {
      return { status: 'expired', days: this.getDaysUntilExpiry(material) };
    }
    if (this.isExpiringSoon(material)) {
      return { status: 'warning', days: this.getDaysUntilExpiry(material) };
    }
    return { status: 'valid', days: this.getDaysUntilExpiry(material) };
  }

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
      isExpiringSoon: this.isExpiringSoon(m),
      expiryStatus: this.getExpiryStatus(m),
      daysUntilExpiry: this.getDaysUntilExpiry(m),
      usedInColumns: this.getUsedInColumns(m.id)
    }));
  }

  static getById(id) {
    const m = db.materials.find(m => m.id === id);
    if (!m) return null;
    return {
      ...m,
      isExpired: this.isExpired(m),
      isExpiringSoon: this.isExpiringSoon(m),
      expiryStatus: this.getExpiryStatus(m),
      daysUntilExpiry: this.getDaysUntilExpiry(m),
      usedInColumns: this.getUsedInColumns(m.id)
    };
  }

  static getUsedInColumns(materialId) {
    const usages = db.usageLedger.filter(
      u => u.materialId === materialId && u.action === 'reference'
    );
    const unreferenced = db.usageLedger.filter(
      u => u.materialId === materialId && u.action === 'unreference'
    ).map(u => `${u.scheduleId}:${u.usedAt}`);

    const activeUsages = usages.filter(u => !unreferenced.includes(`${u.scheduleId}:${u.usedAt}`));
    const columnIds = [...new Set(activeUsages.map(u => u.columnId))];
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
      sourceColumnId: data.sourceColumnId || null,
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
    const usages = db.usageLedger.filter(
      u => u.materialId === id && u.action === 'reference'
    );
    if (usages.length > 0) {
      return { success: false, error: '素材已被引用，无法删除' };
    }
    db.materials.splice(idx, 1);
    return { success: true };
  }

  static requestExportCheck(id) {
    const material = db.materials.find(m => m.id === id);
    if (!material) {
      return { allowed: false, reason: '素材不存在' };
    }

    const now = new Date();
    if (this.isExpired(material, now)) {
      return {
        allowed: false,
        reason: `外购素材已过期（过期时间：${material.expiryDate}），已限制剪辑导出`,
        expiryStatus: this.getExpiryStatus(material),
        material
      };
    }

    const token = 'exp-' + uuidv4().slice(0, 16);
    exportCheckCache.set(token, {
      materialId: id,
      issuedAt: now.getTime(),
      ttl: EXPORT_CHECK_TTL_MS
    });

    const expiryStatus = this.getExpiryStatus(material);
    const result = {
      allowed: true,
      token,
      tokenExpiresAt: new Date(now.getTime() + EXPORT_CHECK_TTL_MS).toISOString(),
      expiryStatus,
      material
    };

    if (expiryStatus.status === 'warning') {
      result.warning = `外购素材将于 ${expiryStatus.days} 天后过期（过期时间：${material.expiryDate}），请尽快完成导出使用`;
    }

    return result;
  }

  static confirmExportWithToken(token) {
    const cached = exportCheckCache.get(token);
    if (!cached) {
      return { allowed: false, reason: '导出校验凭证无效或已过期，请重新发起校验' };
    }

    const now = Date.now();
    if (now - cached.issuedAt > cached.ttl) {
      exportCheckCache.delete(token);
      return { allowed: false, reason: '导出校验凭证已过期，请重新发起校验' };
    }

    const material = db.materials.find(m => m.id === cached.materialId);
    if (!material) {
      exportCheckCache.delete(token);
      return { allowed: false, reason: '素材不存在' };
    }

    if (this.isExpired(material, new Date())) {
      exportCheckCache.delete(token);
      return {
        allowed: false,
        reason: `在校验凭证有效期内素材已过期（过期时间：${material.expiryDate}），已限制导出`,
        expiryStatus: this.getExpiryStatus(material)
      };
    }

    exportCheckCache.delete(token);
    return { allowed: true, material };
  }

  static checkExportPermission(id) {
    return this.requestExportCheck(id);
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
        scheduleTitle: schedule ? schedule.title : '未知排期',
        actionLabel: u.action === 'reference' ? '引用' : u.action === 'unreference' ? '解除引用' : u.action
      };
    }).sort((a, b) => new Date(b.usedAt) - new Date(a.usedAt));
  }
}

module.exports = MaterialService;

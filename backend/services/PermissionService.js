const db = require('../data/database');
const { v4: uuidv4 } = require('uuid');

class PermissionService {
  static getAll(columnId = null) {
    let perms = [...db.permissions];
    if (columnId) {
      perms = perms.filter(p => p.columnId === columnId);
    }
    return perms.map(p => {
      const col = db.columns.find(c => c.id === p.columnId);
      return { ...p, columnName: col ? col.name : '未知栏目' };
    });
  }

  static getByColumnAndRole(columnId, role) {
    return db.permissions.find(p => p.columnId === columnId && p.role === role);
  }

  static create(data) {
    const existing = db.permissions.find(
      p => p.columnId === data.columnId && p.role === data.role
    );
    if (existing) {
      return { success: false, error: '该栏目角色权限已存在' };
    }
    const perm = {
      id: 'prm-' + uuidv4().slice(0, 8),
      columnId: data.columnId,
      role: data.role,
      canRead: data.canRead !== false,
      canWrite: data.canWrite === true
    };
    db.permissions.push(perm);
    return { success: true, data: perm };
  }

  static update(id, data) {
    const idx = db.permissions.findIndex(p => p.id === id);
    if (idx === -1) return { success: false, error: '权限不存在' };
    db.permissions[idx] = {
      ...db.permissions[idx],
      canRead: data.canRead !== false,
      canWrite: data.canWrite === true
    };
    return { success: true, data: db.permissions[idx] };
  }

  static delete(id) {
    const idx = db.permissions.findIndex(p => p.id === id);
    if (idx === -1) return false;
    db.permissions.splice(idx, 1);
    return true;
  }

  static checkPermission(columnId, role, action) {
    const perm = this.getByColumnAndRole(columnId, role);
    if (!perm) return false;
    if (action === 'read') return perm.canRead;
    if (action === 'write') return perm.canWrite;
    return false;
  }
}

module.exports = PermissionService;

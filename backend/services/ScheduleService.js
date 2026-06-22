const db = require('../data/database');
const { v4: uuidv4 } = require('uuid');

const scheduleWriteLock = {
  locked: false,
  queue: []
};

async function acquireLock() {
  return new Promise((resolve) => {
    if (!scheduleWriteLock.locked) {
      scheduleWriteLock.locked = true;
      resolve();
    } else {
      scheduleWriteLock.queue.push(resolve);
    }
  });
}

function releaseLock() {
  if (scheduleWriteLock.queue.length > 0) {
    const next = scheduleWriteLock.queue.shift();
    next();
  } else {
    scheduleWriteLock.locked = false;
  }
}

class ScheduleService {
  static checkTimeOverlap(s1, s2) {
    if (s1.broadcastDate !== s2.broadcastDate) return false;
    const start1 = this.timeToMinutes(s1.startTime);
    const end1 = this.timeToMinutes(s1.endTime);
    const start2 = this.timeToMinutes(s2.startTime);
    const end2 = this.timeToMinutes(s2.endTime);
    return start1 < end2 && start2 < end1;
  }

  static timeToMinutes(timeStr) {
    const [h, m] = timeStr.split(':').map(Number);
    return h * 60 + m;
  }

  static findConflicts(newSchedule, excludeId = null) {
    const conflicts = [];
    for (const sch of db.schedules) {
      if (excludeId && sch.id === excludeId) continue;
      if (this.checkTimeOverlap(newSchedule, sch)) {
        const col = db.columns.find(c => c.id === sch.columnId);
        conflicts.push({
          scheduleId: sch.id,
          scheduleTitle: sch.title,
          columnName: col ? col.name : '未知栏目',
          broadcastDate: sch.broadcastDate,
          startTime: sch.startTime,
          endTime: sch.endTime
        });
      }
    }
    return conflicts;
  }

  static getAll() {
    return db.schedules.map(sch => {
      const col = db.columns.find(c => c.id === sch.columnId);
      const materials = sch.materialIds
        .map(mid => db.materials.find(m => m.id === mid))
        .filter(Boolean);
      return { ...sch, columnName: col ? col.name : '未知', materials };
    });
  }

  static getById(id) {
    const sch = db.schedules.find(s => s.id === id);
    if (!sch) return null;
    const col = db.columns.find(c => c.id === sch.columnId);
    const materials = sch.materialIds
      .map(mid => db.materials.find(m => m.id === mid))
      .filter(Boolean);
    return { ...sch, columnName: col ? col.name : '未知', materials };
  }

  static async create(data, operator = 'admin') {
    await acquireLock();
    try {
      const conflicts = this.findConflicts(data);
      if (conflicts.length > 0) {
        return {
          success: false,
          error: '排期时间冲突',
          conflicts
        };
      }

      const schedule = {
        id: 'sch-' + uuidv4().slice(0, 8),
        columnId: data.columnId,
        title: data.title,
        broadcastDate: data.broadcastDate,
        startTime: data.startTime,
        endTime: data.endTime,
        materialIds: data.materialIds || [],
        status: data.status || 'draft',
        createdBy: operator,
        createdAt: new Date().toISOString()
      };
      db.schedules.push(schedule);

      const recheckConflicts = this.findConflicts(schedule, schedule.id);
      if (recheckConflicts.length > 0) {
        const idx = db.schedules.findIndex(s => s.id === schedule.id);
        if (idx !== -1) db.schedules.splice(idx, 1);
        return {
          success: false,
          error: '排期时间冲突（并发写入检测）',
          conflicts: recheckConflicts
        };
      }

      this.recordMaterialUsage(schedule, operator, 'reference');

      return { success: true, data: schedule };
    } finally {
      releaseLock();
    }
  }

  static async update(id, data, operator = 'admin') {
    await acquireLock();
    try {
      const idx = db.schedules.findIndex(s => s.id === id);
      if (idx === -1) return { success: false, error: '排期不存在' };

      const oldSchedule = { ...db.schedules[idx] };
      const testSchedule = { ...db.schedules[idx], ...data };
      const conflicts = this.findConflicts(testSchedule, id);
      if (conflicts.length > 0) {
        return {
          success: false,
          error: '排期时间冲突',
          conflicts
        };
      }

      const oldMaterialIds = new Set(oldSchedule.materialIds || []);
      const newMaterialIds = new Set(testSchedule.materialIds || []);

      for (const mid of oldMaterialIds) {
        if (!newMaterialIds.has(mid)) {
          this.recordMaterialUsage({ ...testSchedule, materialIds: [mid] }, operator, 'unreference');
        }
      }
      for (const mid of newMaterialIds) {
        if (!oldMaterialIds.has(mid)) {
          this.recordMaterialUsage({ ...testSchedule, materialIds: [mid] }, operator, 'reference');
        }
      }

      db.schedules[idx] = testSchedule;

      const recheckConflicts = this.findConflicts(testSchedule, id);
      if (recheckConflicts.length > 0) {
        db.schedules[idx] = oldSchedule;
        return {
          success: false,
          error: '排期时间冲突（并发写入检测）',
          conflicts: recheckConflicts
        };
      }

      return { success: true, data: db.schedules[idx] };
    } finally {
      releaseLock();
    }
  }

  static async delete(id, operator = 'admin') {
    await acquireLock();
    try {
      const idx = db.schedules.findIndex(s => s.id === id);
      if (idx === -1) return false;
      const schedule = db.schedules[idx];

      for (const mid of schedule.materialIds) {
        this.recordMaterialUsage({ ...schedule, materialIds: [mid] }, operator, 'unreference');
      }

      db.schedules.splice(idx, 1);
      return true;
    } finally {
      releaseLock();
    }
  }

  static recordMaterialUsage(schedule, operator, action = 'reference') {
    for (const materialId of schedule.materialIds) {
      db.usageLedger.push({
        id: 'ulg-' + uuidv4().slice(0, 8),
        materialId,
        columnId: schedule.columnId,
        scheduleId: schedule.id,
        usedBy: operator,
        usedAt: new Date().toISOString(),
        action
      });
    }
  }
}

module.exports = ScheduleService;

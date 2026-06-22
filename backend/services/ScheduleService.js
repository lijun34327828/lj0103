const db = require('../data/database');
const { v4: uuidv4 } = require('uuid');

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

  static create(data, operator = 'admin') {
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

    this.recordMaterialUsage(schedule, operator);

    return { success: true, data: schedule };
  }

  static update(id, data, operator = 'admin') {
    const idx = db.schedules.findIndex(s => s.id === id);
    if (idx === -1) return { success: false, error: '排期不存在' };

    const testSchedule = { ...db.schedules[idx], ...data };
    const conflicts = this.findConflicts(testSchedule, id);
    if (conflicts.length > 0) {
      return {
        success: false,
        error: '排期时间冲突',
        conflicts
      };
    }

    db.schedules[idx] = { ...db.schedules[idx], ...data };
    return { success: true, data: db.schedules[idx] };
  }

  static delete(id) {
    const idx = db.schedules.findIndex(s => s.id === id);
    if (idx === -1) return false;
    db.schedules.splice(idx, 1);
    db.usageLedger = db.usageLedger.filter(u => u.scheduleId !== id);
    return true;
  }

  static recordMaterialUsage(schedule, operator) {
    for (const materialId of schedule.materialIds) {
      const existing = db.usageLedger.find(
        u => u.materialId === materialId && u.scheduleId === schedule.id
      );
      if (!existing) {
        db.usageLedger.push({
          id: 'ulg-' + uuidv4().slice(0, 8),
          materialId,
          columnId: schedule.columnId,
          scheduleId: schedule.id,
          usedBy: operator,
          usedAt: new Date().toISOString(),
          action: 'reference'
        });
      }
    }
  }
}

module.exports = ScheduleService;

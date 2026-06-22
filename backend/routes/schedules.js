const express = require('express');
const ScheduleService = require('../services/ScheduleService');
const { requireWritePermission, requireMaterialReadPermission, extractOperator } = require('../middleware/auth');

const router = express.Router();

router.get('/', (req, res) => {
  res.json(ScheduleService.getAll());
});

router.get('/conflicts/check', (req, res) => {
  const { broadcastDate, startTime, endTime, excludeId } = req.query;
  const testSchedule = { broadcastDate, startTime, endTime };
  const conflicts = ScheduleService.findConflicts(testSchedule, excludeId);
  res.json({ hasConflict: conflicts.length > 0, conflicts });
});

router.get('/:id', (req, res) => {
  const sch = ScheduleService.getById(req.params.id);
  if (!sch) return res.status(404).json({ error: '排期不存在' });
  res.json(sch);
});

router.post(
  '/',
  requireWritePermission(req => req.body.columnId),
  requireMaterialReadPermission(req => req.body.materialIds || []),
  async (req, res) => {
    const { columnId, title, broadcastDate, startTime, endTime } = req.body;
    if (!columnId || !title || !broadcastDate || !startTime || !endTime) {
      return res.status(400).json({ error: '栏目、标题、播出日期、起止时间均为必填项' });
    }
    const { operator } = extractOperator(req);
    const result = await ScheduleService.create(req.body, operator);
    if (!result.success) {
      return res.status(409).json({ error: result.error, conflicts: result.conflicts });
    }
    res.status(201).json(result.data);
  }
);

router.put(
  '/:id',
  requireWritePermission(req => {
    const ScheduleService = require('../services/ScheduleService');
    const sch = ScheduleService.getById(req.params.id);
    const targetColumnId = req.body.columnId || (sch ? sch.columnId : null);
    return targetColumnId;
  }),
  requireMaterialReadPermission(req => req.body.materialIds || []),
  async (req, res) => {
    const { operator } = extractOperator(req);
    const result = await ScheduleService.update(req.params.id, req.body, operator);
    if (!result.success) {
      if (result.conflicts) {
        return res.status(409).json({ error: result.error, conflicts: result.conflicts });
      }
      return res.status(404).json({ error: result.error });
    }
    res.json(result.data);
  }
);

router.delete(
  '/:id',
  requireWritePermission(req => {
    const ScheduleService = require('../services/ScheduleService');
    const sch = ScheduleService.getById(req.params.id);
    return sch ? sch.columnId : null;
  }),
  async (req, res) => {
    const { operator } = extractOperator(req);
    const ok = await ScheduleService.delete(req.params.id, operator);
    if (!ok) return res.status(404).json({ error: '排期不存在' });
    res.json({ message: '删除成功' });
  }
);

module.exports = router;

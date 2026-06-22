const express = require('express');
const ScheduleService = require('../services/ScheduleService');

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

router.post('/', (req, res) => {
  const { columnId, title, broadcastDate, startTime, endTime } = req.body;
  if (!columnId || !title || !broadcastDate || !startTime || !endTime) {
    return res.status(400).json({ error: '栏目、标题、播出日期、起止时间均为必填项' });
  }
  const result = ScheduleService.create(req.body);
  if (!result.success) {
    return res.status(409).json({ error: result.error, conflicts: result.conflicts });
  }
  res.status(201).json(result.data);
});

router.put('/:id', (req, res) => {
  const result = ScheduleService.update(req.params.id, req.body);
  if (!result.success) {
    if (result.conflicts) {
      return res.status(409).json({ error: result.error, conflicts: result.conflicts });
    }
    return res.status(404).json({ error: result.error });
  }
  res.json(result.data);
});

router.delete('/:id', (req, res) => {
  const ok = ScheduleService.delete(req.params.id);
  if (!ok) return res.status(404).json({ error: '排期不存在' });
  res.json({ message: '删除成功' });
});

module.exports = router;

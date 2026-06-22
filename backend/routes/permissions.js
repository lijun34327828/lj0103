const express = require('express');
const PermissionService = require('../services/PermissionService');

const router = express.Router();

router.get('/', (req, res) => {
  const { columnId } = req.query;
  res.json(PermissionService.getAll(columnId));
});

router.get('/check', (req, res) => {
  const { columnId, role, action } = req.query;
  const allowed = PermissionService.checkPermission(columnId, role, action);
  res.json({ allowed, columnId, role, action });
});

router.post('/', (req, res) => {
  const { columnId, role } = req.body;
  if (!columnId || !role) {
    return res.status(400).json({ error: '栏目ID和角色为必填项' });
  }
  const result = PermissionService.create(req.body);
  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }
  res.status(201).json(result.data);
});

router.put('/:id', (req, res) => {
  const result = PermissionService.update(req.params.id, req.body);
  if (!result.success) {
    return res.status(404).json({ error: result.error });
  }
  res.json(result.data);
});

router.delete('/:id', (req, res) => {
  const ok = PermissionService.delete(req.params.id);
  if (!ok) return res.status(404).json({ error: '权限不存在' });
  res.json({ message: '删除成功' });
});

module.exports = router;

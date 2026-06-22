const express = require('express');
const ColumnService = require('../services/ColumnService');

const router = express.Router();

router.get('/', (req, res) => {
  res.json(ColumnService.getAll());
});

router.get('/:id', (req, res) => {
  const col = ColumnService.getById(req.params.id);
  if (!col) return res.status(404).json({ error: '栏目不存在' });
  res.json(col);
});

router.post('/', (req, res) => {
  if (!req.body.name) {
    return res.status(400).json({ error: '栏目名称不能为空' });
  }
  const col = ColumnService.create(req.body);
  res.status(201).json(col);
});

router.put('/:id', (req, res) => {
  const col = ColumnService.update(req.params.id, req.body);
  if (!col) return res.status(404).json({ error: '栏目不存在' });
  res.json(col);
});

router.delete('/:id', (req, res) => {
  const result = ColumnService.delete(req.params.id);
  if (result === false) return res.status(404).json({ error: '栏目不存在' });
  if (result.error) return res.status(400).json({ error: result.error });
  res.json({ message: '删除成功' });
});

module.exports = router;

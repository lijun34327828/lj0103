const express = require('express');
const MaterialService = require('../services/MaterialService');
const { requireWritePermission, requireMaterialReadPermission, extractOperator } = require('../middleware/auth');

const router = express.Router();

router.get('/', (req, res) => {
  const { category, keyword } = req.query;
  res.json(MaterialService.getAll({ category, keyword }));
});

router.get('/:id', (req, res) => {
  const m = MaterialService.getById(req.params.id);
  if (!m) return res.status(404).json({ error: '素材不存在' });
  res.json(m);
});

router.get('/:id/export-check', (req, res) => {
  const result = MaterialService.checkExportPermission(req.params.id);
  res.json(result);
});

router.post('/:id/export-confirm', (req, res) => {
  const { token } = req.body;
  if (!token) {
    return res.status(400).json({ error: '缺少校验凭证 token' });
  }
  const result = MaterialService.confirmExportWithToken(token);
  if (!result.allowed) {
    return res.status(403).json(result);
  }
  res.json(result);
});

router.post(
  '/',
  requireWritePermission(req => req.body.sourceColumnId),
  (req, res) => {
    if (!req.body.name) {
      return res.status(400).json({ error: '素材名称不能为空' });
    }
    if (req.body.category === 'purchased' && !req.body.expiryDate) {
      return res.status(400).json({ error: '外购素材必须设置使用时效' });
    }
    const { operator } = extractOperator(req);
    const m = MaterialService.create({ ...req.body, uploader: operator });
    res.status(201).json(m);
  }
);

router.put(
  '/:id',
  requireWritePermission(req => {
    const m = MaterialService.getById(req.params.id);
    return m ? m.sourceColumnId : req.body.sourceColumnId;
  }),
  (req, res) => {
    const m = MaterialService.update(req.params.id, req.body);
    if (!m) return res.status(404).json({ error: '素材不存在' });
    res.json(m);
  }
);

router.delete(
  '/:id',
  requireWritePermission(req => {
    const m = MaterialService.getById(req.params.id);
    return m ? m.sourceColumnId : null;
  }),
  (req, res) => {
    const result = MaterialService.delete(req.params.id);
    if (result === false) return res.status(404).json({ error: '素材不存在' });
    if (result.error) return res.status(400).json({ error: result.error });
    res.json({ message: '删除成功' });
  }
);

module.exports = router;

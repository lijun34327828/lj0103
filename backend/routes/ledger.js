const express = require('express');
const MaterialService = require('../services/MaterialService');

const router = express.Router();

router.get('/', (req, res) => {
  const { materialId } = req.query;
  res.json(MaterialService.getUsageLedger(materialId));
});

module.exports = router;

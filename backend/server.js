const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');

const columnRoutes = require('./routes/columns');
const materialRoutes = require('./routes/materials');
const scheduleRoutes = require('./routes/schedules');
const permissionRoutes = require('./routes/permissions');
const ledgerRoutes = require('./routes/ledger');

const app = express();
const PORT = 8923;

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: '融媒体多栏目素材管理系统', timestamp: new Date().toISOString() });
});

app.use('/api/columns', columnRoutes);
app.use('/api/materials', materialRoutes);
app.use('/api/schedules', scheduleRoutes);
app.use('/api/permissions', permissionRoutes);
app.use('/api/ledger', ledgerRoutes);

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: '服务器内部错误', message: err.message });
});

app.listen(PORT, () => {
  console.log(`融媒体素材管理系统后端服务已启动: http://localhost:${PORT}`);
  console.log(`API文档:`);
  console.log(`  GET  /api/health                     - 健康检查`);
  console.log(`  GET  /api/columns                    - 栏目列表`);
  console.log(`  GET  /api/materials                  - 素材列表`);
  console.log(`  GET  /api/schedules                  - 排期列表`);
  console.log(`  GET  /api/permissions                - 权限列表`);
  console.log(`  GET  /api/ledger                     - 使用台账`);
  console.log(`  POST /api/schedules                  - 新建排期（自动校验冲突）`);
  console.log(`  GET  /api/materials/:id/export-check - 素材导出时效检查`);
});

module.exports = app;

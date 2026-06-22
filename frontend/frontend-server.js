const express = require('express');
const path = require('path');

const app = express();
const PORT = 3923;
const BACKEND_URL = 'http://localhost:8923';

app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/config', (req, res) => {
  res.json({ backendUrl: BACKEND_URL });
});

app.listen(PORT, () => {
  console.log(`融媒体素材管理系统前端服务已启动: http://localhost:${PORT}`);
});

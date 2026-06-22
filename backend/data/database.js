const { v4: uuidv4 } = require('uuid');

const db = {
  columns: [
    { id: 'col-001', name: '新闻联播', description: '每日新闻播报栏目', createdAt: '2025-01-01T00:00:00.000Z' },
    { id: 'col-002', name: '财经视界', description: '财经资讯栏目', createdAt: '2025-01-01T00:00:00.000Z' },
    { id: 'col-003', name: '娱乐前沿', description: '娱乐资讯栏目', createdAt: '2025-01-01T00:00:00.000Z' }
  ],

  materials: [
    {
      id: 'mat-001',
      name: '城市航拍素材',
      type: 'video',
      category: 'original',
      duration: 120,
      url: '/uploads/city-aerial.mp4',
      uploader: 'admin',
      sourceColumnId: 'col-001',
      createdAt: '2025-06-01T00:00:00.000Z',
      expiryDate: null
    },
    {
      id: 'mat-002',
      name: '新闻片头模板',
      type: 'video',
      category: 'purchased',
      duration: 30,
      url: '/uploads/news-intro.mp4',
      uploader: 'admin',
      sourceColumnId: 'col-001',
      createdAt: '2025-01-01T00:00:00.000Z',
      expiryDate: '2025-12-31T23:59:59.000Z'
    },
    {
      id: 'mat-003',
      name: '音乐会现场录像',
      type: 'video',
      category: 'purchased',
      duration: 3600,
      url: '/uploads/concert.mp4',
      uploader: 'content-mgr',
      sourceColumnId: 'col-003',
      createdAt: '2025-03-15T00:00:00.000Z',
      expiryDate: '2026-06-20T23:59:59.000Z'
    },
    {
      id: 'mat-004',
      name: '人物访谈原始',
      type: 'video',
      category: 'original',
      duration: 1800,
      url: '/uploads/interview.mp4',
      uploader: 'content-mgr',
      sourceColumnId: 'col-002',
      createdAt: '2025-06-10T00:00:00.000Z',
      expiryDate: null
    }
  ],

  schedules: [
    {
      id: 'sch-001',
      columnId: 'col-001',
      title: '早间新闻',
      broadcastDate: '2026-06-22',
      startTime: '07:00',
      endTime: '08:00',
      materialIds: ['mat-001', 'mat-002'],
      status: 'published',
      createdBy: 'admin',
      createdAt: '2026-06-20T10:00:00.000Z'
    }
  ],

  permissions: [
    { id: 'prm-001', columnId: 'col-001', role: 'editor', canRead: true, canWrite: true },
    { id: 'prm-002', columnId: 'col-002', role: 'editor', canRead: true, canWrite: false },
    { id: 'prm-003', columnId: 'col-003', role: 'viewer', canRead: true, canWrite: false }
  ],

  usageLedger: [
    {
      id: 'ulg-001',
      materialId: 'mat-001',
      columnId: 'col-001',
      scheduleId: 'sch-001',
      usedBy: 'admin',
      usedAt: '2026-06-20T10:00:00.000Z',
      action: 'reference'
    },
    {
      id: 'ulg-002',
      materialId: 'mat-002',
      columnId: 'col-001',
      scheduleId: 'sch-001',
      usedBy: 'admin',
      usedAt: '2026-06-20T10:00:00.000Z',
      action: 'reference'
    }
  ]
};

module.exports = db;

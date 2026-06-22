const PermissionService = require('../services/PermissionService');
const MaterialService = require('../services/MaterialService');

const WARN_WINDOW_DAYS = 7;

function extractOperator(req) {
  const operator = req.headers['x-operator'] || 'anonymous';
  const role = req.headers['x-role'] || 'viewer';
  return { operator, role };
}

function authMiddleware(req, res, next) {
  const { operator, role } = extractOperator(req);
  req.operator = operator;
  req.role = role;
  next();
}

function requireWritePermission(columnIdExtractor) {
  return (req, res, next) => {
    const { operator, role } = extractOperator(req);
    req.operator = operator;
    req.role = role;

    let columnId;
    try {
      columnId = columnIdExtractor(req);
    } catch (e) {
      return res.status(400).json({ error: '无法获取栏目ID' });
    }

    if (!columnId) {
      return res.status(400).json({ error: '缺少栏目ID' });
    }

    const allowed = PermissionService.checkPermission(columnId, role, 'write');
    if (!allowed) {
      return res.status(403).json({
        error: '无写权限',
        details: `角色"${role}"对栏目"${columnId}"没有写权限`,
        operator,
        columnId
      });
    }
    next();
  };
}

function requireMaterialReadPermission(materialIdExtractor) {
  return (req, res, next) => {
    const { operator, role } = extractOperator(req);
    req.operator = operator;
    req.role = role;

    let materialIds;
    try {
      materialIds = materialIdExtractor(req);
    } catch (e) {
      return res.status(400).json({ error: '无法获取素材ID' });
    }

    if (!materialIds || !Array.isArray(materialIds) || materialIds.length === 0) {
      return next();
    }

    for (const mid of materialIds) {
      const material = MaterialService.getById(mid);
      if (!material) continue;

      const sourceColumnId = material.sourceColumnId;
      if (!sourceColumnId) continue;

      const allowed = PermissionService.checkPermission(sourceColumnId, role, 'read');
      if (!allowed) {
        return res.status(403).json({
          error: '无读权限',
          details: `角色"${role}"对素材"${material.name}"(ID:${mid})所属来源栏目没有读权限，禁止跨栏目引用`,
          materialId: mid,
          sourceColumnId,
          operator
        });
      }
    }
    next();
  };
}

module.exports = {
  authMiddleware,
  requireWritePermission,
  requireMaterialReadPermission,
  extractOperator,
  WARN_WINDOW_DAYS
};

const http = require('http');

const BASE = 'http://localhost:8923';

function request(path, options = {}, body = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE);
    const opts = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    };
    const req = http.request(opts, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function test() {
  console.log('\n========== 漏洞修复综合测试 ==========\n');

  let passed = 0;
  let failed = 0;

  function assert(name, condition, detail) {
    if (condition) {
      console.log(`✅ PASS: ${name}`);
      passed++;
    } else {
      console.log(`❌ FAIL: ${name}`);
      if (detail) console.log(`   ${detail}`);
      failed++;
    }
  }

  console.log('--- 漏洞1: 权限系统测试 ---');

  let res = await request('/api/schedules', {
    method: 'POST',
    headers: { 'x-operator': 'hacker', 'x-role': 'viewer' }
  }, {
    columnId: 'col-001',
    title: '越权新建排期',
    broadcastDate: '2026-07-01',
    startTime: '09:00',
    endTime: '10:00'
  });
  assert('viewer角色无写权限应被拦截-新建排期', res.status === 403 && res.body.error === '无写权限',
    `状态码=${res.status}, body=${JSON.stringify(res.body)}`);

  res = await request('/api/schedules/sch-001', {
    method: 'PUT',
    headers: { 'x-operator': 'hacker', 'x-role': 'editor' }
  }, {
    columnId: 'col-002',
    title: '越权修改排期',
    materialIds: ['mat-004']
  });
  assert('editor对col-002无写权限应被拦截-修改排期', res.status === 403 && res.body.error === '无写权限',
    `状态码=${res.status}, body=${JSON.stringify(res.body)}`);

  res = await request('/api/schedules/sch-001', {
    method: 'DELETE',
    headers: { 'x-operator': 'hacker', 'x-role': 'viewer' }
  });
  assert('viewer角色无写权限应被拦截-删除排期', res.status === 403 && res.body.error === '无写权限',
    `状态码=${res.status}, body=${JSON.stringify(res.body)}`);

  res = await request('/api/materials', {
    method: 'POST',
    headers: { 'x-operator': 'hacker', 'x-role': 'editor' }
  }, {
    name: '越权新建素材',
    category: 'original',
    sourceColumnId: 'col-002'
  });
  assert('editor对col-002无写权限应被拦截-新建素材', res.status === 403 && res.body.error === '无写权限',
    `状态码=${res.status}, body=${JSON.stringify(res.body)}`);

  res = await request('/api/schedules', {
    method: 'POST',
    headers: { 'x-operator': 'user1', 'x-role': 'editor' }
  }, {
    columnId: 'col-001',
    title: '跨栏目无读权限测试',
    broadcastDate: '2026-07-02',
    startTime: '09:00',
    endTime: '10:00',
    materialIds: ['mat-003']
  });
  assert('跨栏目引用素材无读权限应被拦截', res.status === 403 && res.body.error === '无读权限',
    `状态码=${res.status}, body=${JSON.stringify(res.body)}`);

  console.log('\n--- 漏洞2: 台账只追加测试 ---');

  const ledgerBeforeRes = await request('/api/ledger');
  const ledgerBefore = ledgerBeforeRes.body.length;
  console.log(`   删除前台账记录数: ${ledgerBefore}`);

  await request('/api/schedules', {
    method: 'POST',
    headers: { 'x-operator': 'admin', 'x-role': 'editor' }
  }, {
    columnId: 'col-001',
    title: '台账测试排期',
    broadcastDate: '2026-07-10',
    startTime: '14:00',
    endTime: '15:00',
    materialIds: ['mat-001']
  });

  const ledgerAfterCreateRes = await request('/api/ledger');
  const newSchedule = ledgerAfterCreateRes.body.find(x => x.scheduleTitle === '台账测试排期' && x.action === 'reference');
  assert('新建排期台账应生成reference记录', !!newSchedule,
    `新建reference台账未找到`);

  const scheduleIdToDel = newSchedule ? newSchedule.scheduleId : null;
  if (scheduleIdToDel) {
    await request(`/api/schedules/${scheduleIdToDel}`, {
      method: 'DELETE',
      headers: { 'x-operator': 'admin', 'x-role': 'editor' }
    });
  }

  const ledgerAfterDelRes = await request('/api/ledger');
  const unreferenceRecord = ledgerAfterDelRes.body.find(
    x => x.scheduleId === scheduleIdToDel && x.action === 'unreference'
  );
  assert('删除排期应生成unreference记录而非物理删除', !!unreferenceRecord,
    `unreference台账记录未找到`);

  const refRecords = ledgerAfterDelRes.body.filter(x => x.scheduleId === scheduleIdToDel);
  assert('删除排期后原始reference台账记录仍然保留', refRecords.length >= 2,
    `台账只剩${refRecords.length}条，应有至少2条(reference+unreference)`);

  console.log('\n--- 漏洞3: 排期并发冲突测试 ---');

  const broadcastDate = '2026-08-01';
  const startTime = '10:00';
  const endTime = '11:00';

  const p1 = request('/api/schedules', {
    method: 'POST',
    headers: { 'x-operator': 'admin', 'x-role': 'editor' }
  }, {
    columnId: 'col-001',
    title: '并发排期A',
    broadcastDate, startTime, endTime
  });

  const p2 = request('/api/schedules', {
    method: 'POST',
    headers: { 'x-operator': 'admin', 'x-role': 'editor' }
  }, {
    columnId: 'col-002',
    title: '并发排期B',
    broadcastDate, startTime, endTime
  });

  const [r1, r2] = await Promise.all([p1, p2]);
  const successCount = (r1.status === 201 ? 1 : 0) + (r2.status === 201 ? 1 : 0);
  assert('并发提交同一时段排期仅一条成功', successCount === 1,
    `成功数量=${successCount}, r1.status=${r1.status}, r2.status=${r2.status}\n   r1=${JSON.stringify(r1.body)}\n   r2=${JSON.stringify(r2.body)}`);

  console.log('\n--- 漏洞4: 外购素材时效预警+二次校验测试 ---');

  res = await request('/api/materials/mat-001');
  assert('原创素材无expiryStatus', res.body.expiryStatus && res.body.expiryStatus.status === 'valid' || res.body.category === 'original',
    `原创素材status=${JSON.stringify(res.body.expiryStatus)}`);

  res = await request('/api/materials/mat-003');
  assert('已过期外购素材应显示expired状态', res.body.expiryStatus && res.body.expiryStatus.status === 'expired',
    `mat-003(已过期)状态=${JSON.stringify(res.body.expiryStatus)}`);

  res = await request('/api/materials/mat-003/export-check');
  assert('已过期外购素材首次校验应拦截', res.body.allowed === false,
    `已过期素材allowed=${res.body.allowed}`);

  res = await request('/api/materials/mat-001/export-check');
  const firstCheck = res.body;
  assert('有效素材首次校验应返回token', firstCheck.allowed === true && !!firstCheck.token,
    `有效素材allowed=${firstCheck.allowed}, token=${firstCheck.token}`);

  res = await request('/api/materials/mat-001/export-confirm', {
    method: 'POST'
  }, { token: firstCheck.token });
  assert('有效期内二次校验应通过', res.body.allowed === true,
    `二次校验allowed=${res.body.allowed}, body=${JSON.stringify(res.body)}`);

  res = await request('/api/materials/mat-001/export-confirm', {
    method: 'POST'
  }, { token: 'invalid-token-12345' });
  assert('无效token二次校验应被拦截', res.body.allowed === false,
    `无效token校验allowed=${res.body.allowed}`);

  console.log('\n--- 权限错误信息区分测试 ---');

  res = await request('/api/schedules', {
    method: 'POST',
    headers: { 'x-operator': 'hacker', 'x-role': 'viewer' }
  }, {
    columnId: 'col-001', title: 'T', broadcastDate: '2026-09-01', startTime: '08:00', endTime: '09:00'
  });
  assert('无写权限返回明确的"无写权限"字样', res.body.error === '无写权限',
    `错误信息=${res.body.error}`);

  res = await request('/api/schedules', {
    method: 'POST',
    headers: { 'x-operator': 'hacker', 'x-role': 'editor' }
  }, {
    columnId: 'col-001', title: 'T', broadcastDate: '2026-09-02', startTime: '08:00', endTime: '09:00',
    materialIds: ['mat-003']
  });
  assert('跨栏目无读权限返回明确的"无读权限"字样', res.body.error === '无读权限',
    `错误信息=${res.body.error}`);

  console.log(`\n========== 测试完成: ${passed} 通过, ${failed} 失败 ==========\n`);
  process.exit(failed > 0 ? 1 : 0);
}

test().catch(err => {
  console.error('测试执行异常:', err);
  process.exit(1);
});

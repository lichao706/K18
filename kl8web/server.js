// server.js - Express 服务器（兼容模式：有express用express，没有用内置http）
const fs = require('fs');
const path = require('path');

// 动态加载 express（可选依赖）
let express, cors;
try {
  express = require('express');
  cors = require('cors');
  console.log('[服务] ✅ Express 模式');
} catch(e) {
  console.log('[服务] ⚠️ Express 不可用，使用内置 HTTP 模式');
}

const dataMod = require('./data.js');
const { generateReport, selectDanma, freq200, miss30 } = require('./analyzer.js');

const PORT = process.env.PORT || 3000;

// ========== API 业务函数 ==========
async function apiUpdate() {
  const draws = await dataMod.updateDraws(true);
  return { ok: true, count: draws.length, latest: draws[draws.length-1] };
}

async function apiReport() {
  await dataMod.updateDraws();
  const draws = dataMod.getDraws();
  if (draws.length === 0) throw new Error('暂无数据，请先调用 /api/update');
  return generateReport(draws);
}

function apiRecommend() {
  const draws = dataMod.getDraws();
  return selectDanma(draws);
}

function apiMiss() {
  const draws = dataMod.getDraws();
  const m = miss30(draws);
  const arr = [];
  for (let i = 1; i <= 80; i++) arr.push({ num: i, miss: m[i] });
  arr.sort((a, b) => b.miss - a.miss);
  return { data: arr };
}

function apiFreq() {
  const draws = dataMod.getDraws();
  const f = freq200(draws);
  const arr = [];
  for (let i = 1; i <= 80; i++) {
    let tier = 'mid';
    if (f.high.includes(i)) tier = 'high';
    else if (f.low.includes(i)) tier = 'low';
    arr.push({ num: i, count: f.cnt[i], tier });
  }
  arr.sort((a, b) => b.count - a.count);
  return { data: arr, mean: Math.round(f.mean*100)/100 };
}

function apiSubmit(body) {
  const { issue, numbers, date } = body;
  if (!issue || !Array.isArray(numbers) || numbers.length !== 20) {
    throw new Error('参数错误: 需要 issue 和 20个号码');
  }
  const draws = dataMod.getDraws();
  const record = { issue: parseInt(issue), numbers: numbers.map(n=>parseInt(n)).sort((a,b)=>a-b), date: date || '' };
  const idx = draws.findIndex(d => d.issue === parseInt(issue));
  if (idx >= 0) draws[idx] = record;
  else draws.push(record);
  draws.sort((a,b) => a.issue - b.issue);
  const DATA_FILE = path.join(__dirname, 'draws.json');
  fs.writeFileSync(DATA_FILE, JSON.stringify({ draws, lastUpdate: Date.now() }, null, 2));
  return { ok: true, total: draws.length };
}

// ========== 路由表 ==========
const routes = {
  'GET /': (req, res) => {
    const filePath = path.join(__dirname, 'public', 'index.html');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(fs.readFileSync(filePath));
  },
  'GET /api/report': async (req, res) => {
    try { res.end(JSON.stringify(await apiReport())); }
    catch(e) { res.statusCode=503; res.end(JSON.stringify({error:e.message})); }
  },
  'GET /api/recommend': (req, res) => {
    try { res.end(JSON.stringify(apiRecommend())); }
    catch(e) { res.statusCode=503; res.end(JSON.stringify({error:e.message})); }
  },
  'GET /api/miss': (req, res) => {
    try { res.end(JSON.stringify(apiMiss())); }
    catch(e) { res.statusCode=503; res.end(JSON.stringify({error:e.message})); }
  },
  'GET /api/freq': (req, res) => {
    try { res.end(JSON.stringify(apiFreq())); }
    catch(e) { res.statusCode=503; res.end(JSON.stringify({error:e.message})); }
  },
  'POST /api/update': async (req, res) => {
    try { res.end(JSON.stringify(await apiUpdate())); }
    catch(e) { res.statusCode=500; res.end(JSON.stringify({error:e.message})); }
  },
  'POST /api/submit': (req, res) => {
    try { res.end(JSON.stringify(apiSubmit(req.body))); }
    catch(e) { res.statusCode=400; res.end(JSON.stringify({error:e.message})); }
  },
};

// ========== Express 模式 ==========
if (express) {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use(express.static(path.join(__dirname, 'public')));

  // 直接映射
  app.get('/api/report', async (req, res) => {
    try { res.json(await apiReport()); } catch(e) { res.status(503).json({error:e.message}); }
  });
  app.get('/api/recommend', (req, res) => {
    try { res.json(apiRecommend()); } catch(e) { res.status(503).json({error:e.message}); }
  });
  app.get('/api/miss', (req, res) => {
    try { res.json(apiMiss()); } catch(e) { res.status(503).json({error:e.message}); }
  });
  app.get('/api/freq', (req, res) => {
    try { res.json(apiFreq()); } catch(e) { res.status(503).json({error:e.message}); }
  });
  app.post('/api/update', async (req, res) => {
    try { res.json(await apiUpdate()); } catch(e) { res.status(500).json({error:e.message}); }
  });
  app.post('/api/submit', (req, res) => {
    try { res.json(apiSubmit(req.body)); } catch(e) { res.status(400).json({error:e.message}); }
  });

  setInterval(() => dataMod.updateDraws(), 30 * 60 * 1000);

  (async () => {
    dataMod.loadInitialData();
    await dataMod.updateDraws();
    app.listen(PORT, () => printStart(PORT));
  })();

} 
// ========== 内置 HTTP 模式 ==========
else {
  const http = require('http');
  const MIME = { '.html':'text/html; charset=utf-8', '.js':'application/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8' };

  const server = http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (req.method === 'OPTIONS') { res.statusCode=200; return res.end(); }

    // 解析 body（POST）
    if (req.method === 'POST') {
      await new Promise(r => {
        let body = '';
        req.on('data', c => body += c);
        req.on('end', () => { try { req.body = JSON.parse(body); } catch(e) { req.body = {}; } r(); });
      });
    }

    const pathname = req.url.split('?')[0];
    const key = req.method + ' ' + pathname;

    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    if (key === 'GET /') {
      const filePath = path.join(__dirname, 'public', 'index.html');
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.end(fs.readFileSync(filePath));
    }

    if (routes[key]) {
      try {
        const result = await routes[key](req, res);
        if (result !== undefined) res.end(JSON.stringify(result));
      } catch(e) {
        res.statusCode = 500;
        res.end(JSON.stringify({error: e.message}));
      }
      return;
    }

    // 静态文件
    const ext = path.extname(pathname);
    if (MIME[ext]) {
      const filePath = path.join(__dirname, 'public', pathname);
      if (fs.existsSync(filePath)) {
        res.setHeader('Content-Type', MIME[ext]);
        return res.end(fs.readFileSync(filePath));
      }
    }

    res.statusCode = 404;
    res.end(JSON.stringify({error:'Not Found'}));
  });

  setInterval(() => dataMod.updateDraws(), 30 * 60 * 1000);

  dataMod.loadInitialData();
  dataMod.updateDraws().then(() => {
    server.listen(PORT, () => printStart(PORT));
  });
}

function printStart(PORT) {
  console.log(`\n🎯 快乐8智能选胆系统已启动: http://localhost:${PORT}\n`);
  console.log('  📊 数据看板:     http://localhost:' + PORT + '/');
  console.log('  🔌 API-报告:    http://localhost:' + PORT + '/api/report');
  console.log('  🎯 API-推荐:    http://localhost:' + PORT + '/api/recommend');
  console.log('  📈 API-遗漏:    http://localhost:' + PORT + '/api/miss');
  console.log('  📉 API-频数:    http://localhost:' + PORT + '/api/freq');
  console.log('  🔄 API-更新:    POST http://localhost:' + PORT + '/api/update\n');
}

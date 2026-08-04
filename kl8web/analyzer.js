// analyzer.js - 快乐8选五4胆全拖 核心算法
const { getDraws } = require('./data.js');

// ========== 配置常量 ==========
const TOTAL_NUM = 80;
const PERIODS_200 = 200;   // 200期频数窗口
const PERIODS_30 = 30;     // 30期动态窗口
const ZONES = [
  { name: '一区', a: 1,  b: 20 },
  { name: '二区', a: 21, b: 40 },
  { name: '三区', a: 41, b: 60 },
  { name: '四区', a: 61, b: 80 },
];

// ========== 工具函数 ==========
function avg(arr) { return arr.reduce((s,x)=>s+x,0) / (arr.length||1); }
function std(arr) {
  const m = avg(arr);
  return Math.sqrt(avg(arr.map(x => (x-m)**2)));
}

// ========== 200期频数统计 ==========
function freq200(draws) {
  const recent = draws.slice(-PERIODS_200);
  const cnt = new Array(TOTAL_NUM+1).fill(0);
  for (const d of recent) {
    for (const n of d.numbers) cnt[n]++;
  }
  // 分三档
  const vals = cnt.slice(1);
  const m = avg(vals), s = std(vals);
  const high = [], mid = [], low = [];
  for (let i = 1; i <= TOTAL_NUM; i++) {
    const v = cnt[i];
    if (v > m + 1.5*s) high.push(i);
    else if (v < m - 1.5*s) low.push(i);
    else mid.push(i);
  }
  return { cnt, high, mid, low, mean: m, std: s };
}

// ========== 30期遗漏统计 ==========
function miss30(draws) {
  const recent = draws.slice(-PERIODS_30);
  const lastSeen = new Array(TOTAL_NUM+1).fill(-1);
  recent.forEach((d, idx) => {
    for (const n of d.numbers) lastSeen[n] = idx;
  });
  const miss = {};
  for (let n = 1; n <= TOTAL_NUM; n++) {
    miss[n] = lastSeen[n] === -1 ? PERIODS_30 : PERIODS_30 - 1 - lastSeen[n];
  }
  return miss;
}

// ========== 四区分布 ==========
function zoneStats(draws, window) {
  const recent = draws.slice(-window);
  const stats = ZONES.map(z => {
    let total = 0;
    for (const d of recent) {
      total += d.numbers.filter(n => n >= z.a && n <= z.b).length;
    }
    return { ...z, total, avg: total / recent.length };
  });
  return stats;
}

// ========== 最新一期开奖号 ==========
function getLatest(draws) {
  return draws.length > 0 ? draws[draws.length - 1] : null;
}

// ========== 转移矩阵(近30期) ==========
function transitionMatrix(draws) {
  const recent = draws.slice(-PERIODS_30);
  // 构建80x80矩阵
  const M = Array.from({length: TOTAL_NUM+1}, () => new Array(TOTAL_NUM+1).fill(0));
  for (let i = 0; i < recent.length - 1; i++) {
    const cur = new Set(recent[i].numbers);
    const nxt = new Set(recent[i+1].numbers);
    for (const a of cur) {
      for (const b of nxt) {
        M[a][b]++;
      }
    }
  }
  // 归一化为概率
  const prob = Array.from({length: TOTAL_NUM+1}, () => new Array(TOTAL_NUM+1).fill(0));
  for (let a = 1; a <= TOTAL_NUM; a++) {
    const sum = M[a].reduce((s,x)=>s+x,0);
    if (sum > 0) {
      for (let b = 1; b <= TOTAL_NUM; b++) {
        prob[a][b] = M[a][b] / sum;
      }
    }
  }
  return prob;
}

// ========== 约束校验 ==========
function validate(picks, latestNumbers) {
  const p = [...picks].sort((a,b)=>a-b);
  // 四区
  const z = ZONES.map(z => p.filter(x => x>=z.a && x<=z.b).length);
  // 奇偶
  const odd = p.filter(x => x%2===1).length;
  // 大小
  const small = p.filter(x => x<=40).length;
  // 跨度
  const span = p[p.length-1] - p[0];
  // 连号组数
  let cons = 0;
  for (let i = 0; i < p.length-1; i++) {
    if (p[i+1] - p[i] === 1) cons++;
  }
  // 重号
  const chong = p.filter(x => latestNumbers.includes(x));
  
  const pass = z.every(v => v >= 1 && v <= 2)
    && (odd === 2 || odd === 3)
    && (small === 2 || small === 3)
    && span >= 30
    && cons <= 1
    && chong.length >= 1;
  
  return { pass, zones: z, odd, small, span, cons, chong: chong.length };
}

// ========== 核心选胆算法 ==========
function selectDanma(draws) {
  const latest = getLatest(draws);
  if (!latest) return { error: '无开奖数据' };
  
  const freq = freq200(draws);
  const miss = miss30(draws);
  const latestNums = latest.numbers;
  
  const dataLen = draws.length;
  // 根据数据量自适应阈值
  const warmMin = dataLen >= 30 ? 2 : 0;
  const warmMax = dataLen >= 30 ? 6 : 99;
  const coldThr = dataLen >= 30 ? 5 : 3;
  
  // 1. 温号池：中位区 + 遗漏适中
  let warm = freq.mid.filter(n => {
    const m = miss[n];
    return m >= warmMin && m <= warmMax;
  });
  // 如果温号池太小，放宽到全部中位区
  if (warm.length < 5) {
    warm = [...freq.mid];
  }
  
  // 2. 冷号池：低位区 + 遗漏达标
  let cold = freq.low.filter(n => miss[n] >= coldThr);
  // 如果冷号池为空，从所有号码中挑遗漏最大的几个
  if (cold.length < 2) {
    const allMiss = [];
    for (let i = 1; i <= 80; i++) allMiss.push({ n: i, m: miss[i] });
    allMiss.sort((a, b) => b.m - a.m);
    cold = allMiss.slice(0, 8).map(x => x.n);
  }
  
  // 3. 重号池：上期开出 + 非高位过热
  let chong = latestNums.filter(n => !freq.high.includes(n));
  // 如果重号池太小，放宽
  if (chong.length < 3) {
    chong = [...latestNums];
  }
  
  // 4. 枚举所有组合并校验
  const results = [];
  for (const w1 of warm) {
    for (const w2 of warm) {
      if (w1 >= w2) continue;
      for (const c of cold) {
        if (c === w1 || c === w2) continue;
        for (const r of chong) {
          if (r === w1 || r === w2 || r === c) continue;
          const picks = [w1, w2, c, r];
          const v = validate(picks, latestNums);
          if (v.pass) {
            // 计算综合评分（满分约10分）
            const score = 
              Math.max(0, 10 - miss[w1]) * 0.15 +
              Math.max(0, 10 - miss[w2]) * 0.15 +
              Math.min(miss[c], 15) * 0.15 +
              (latestNums.includes(r) ? 3 : 0) +
              v.span * 0.05 +
              (v.chong >= 1 ? 2 : 0) +
              (v.zones.every(z => z === 1) ? 2 : 0); // 完美四区1-1-1-1加分
            results.push({
              danma: picks.sort((a,b)=>a-b),
              score: Math.round(score * 100) / 100,
              validate: v
            });
          }
        }
      }
    }
  }
  
  // 按评分排序，去重
  results.sort((a, b) => b.score - a.score);
  const seen = new Set();
  const unique = [];
  for (const r of results) {
    const key = r.danma.join(',');
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(r);
    }
    if (unique.length >= 20) break;
  }
  
  return {
    latest: latest,
    warmPool: warm,
    coldPool: cold,
    chongPool: chong,
    recommendations: unique.slice(0, 10),
    totalValid: unique.length
  };
}

// ========== 完整分析报告 ==========
function generateReport(draws) {
  const freq = freq200(draws);
  const miss = miss30(draws);
  const z30 = zoneStats(draws, 30);
  const z200 = zoneStats(draws, 200);
  const latest = getLatest(draws);
  const sel = selectDanma(draws);
  
  // 遗漏排行
  const missRank = Object.entries(miss)
    .map(([n, v]) => ({ num: parseInt(n), miss: v }))
    .sort((a, b) => b.miss - a.miss)
    .slice(0, 15);
  
  // 200期频数排行
  const freqRank = [];
  for (let i = 1; i <= 80; i++) {
    freqRank.push({ num: i, count: freq.cnt[i] });
  }
  freqRank.sort((a, b) => b.count - a.count);
  const top10 = freqRank.slice(0, 10);
  const bottom10 = freqRank.slice(-10);
  
  return {
    generatedAt: new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }),
    totalDraws: draws.length,
    latest: latest,
    freq200: {
      high: freq.high.sort((a,b)=>a-b),
      mid: freq.mid.sort((a,b)=>a-b),
      low: freq.low.sort((a,b)=>a-b),
      mean: Math.round(freq.mean * 100) / 100,
      top10, bottom10
    },
    miss30: missRank,
    zones30: z30,
    zones200: z200,
    selection: sel
  };
}

module.exports = { generateReport, selectDanma, freq200, miss30, validate, ZONES };

// data.js - 开奖数据抓取与本地缓存
const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, 'draws.json');
const DRAWS_URL = 'https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?name=kl8&issueCount=&issueStart=&issueEnd=&dayStart=2025-01-01&dayEnd=2099-12-31&pageNo=1&pageSize=300&week=&systemType=PC';

// 内存数据
let draws = [];
let lastUpdate = 0;

function loadFromFile() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const obj = JSON.parse(raw);
      draws = obj.draws || [];
      lastUpdate = obj.lastUpdate || 0;
      console.log(`[数据] 从本地加载 ${draws.length} 期开奖数据`);
    }
  } catch (e) {
    console.error('[数据] 加载本地文件失败:', e.message);
  }
}

function saveToFile() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify({ draws, lastUpdate }, null, 2), 'utf-8');
  } catch (e) {
    console.error('[数据] 保存本地文件失败:', e.message);
  }
}

// 解析开奖号字符串 "01 02 03 ..."
function parseNumbers(str) {
  return str.trim().split(/\s+/).map(s => parseInt(s, 10)).filter(n => n >= 1 && n <= 80);
}

// 从福彩官网抓取最新数据
async function fetchFromCWL() {
  try {
    console.log('[数据] 正在从福彩官网抓取最新开奖数据...');
    const https = require('https');
    const options = {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        'Accept': 'application/json',
        'Referer': 'https://www.cwl.gov.cn/ygkj/wqkjgg/kl8/',
      }
    };
    
    return new Promise((resolve, reject) => {
      const req = https.get(DRAWS_URL, options, res => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            const list = (json.result || []).map(item => ({
              issue: parseInt(item.issue, 10),
              numbers: parseNumbers(item.numberDraw || item.number || ''),
              date: item.date || item.drawDate || ''
            })).filter(item => item.numbers.length === 20);
            
            // 按issue升序
            list.sort((a, b) => a.issue - b.issue);
            console.log(`[数据] 成功抓取 ${list.length} 期数据`);
            resolve(list);
          } catch (e) {
            reject(e);
          }
        });
      });
      req.on('error', reject);
      req.setTimeout(15000, () => { req.destroy(new Error('timeout')); });
    });
  } catch (e) {
    console.error('[数据] 抓取失败:', e.message);
    return null;
  }
}

// 备用数据源：一定牛
async function fetchFromYidingniu() {
  try {
    console.log('[数据] 尝试备用数据源: 一定牛...');
    const https = require('https');
    const url = 'https://www.yidingniu.com/api/lottery/kl8?period=300';
    const options = {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json',
      }
    };
    return new Promise((resolve, reject) => {
      const req = https.get(url, options, res => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            const list = (json.data || json.list || json.result || []).map(item => ({
              issue: parseInt(item.issue || item.qh || item.period, 10),
              numbers: typeof item.numbers === 'string' 
                ? parseNumbers(item.numbers) 
                : (item.numbers || item.nums || []).map(n => parseInt(n, 10)),
              date: item.date || item.time || ''
            })).filter(item => item.numbers.length === 20);
            list.sort((a, b) => a.issue - b.issue);
            console.log(`[数据] 备用源获取到 ${list.length} 期数据`);
            resolve(list);
          } catch (e) {
            reject(e);
          }
        });
      });
      req.on('error', reject);
      req.setTimeout(10000, () => { req.destroy(new Error('timeout')); });
    });
  } catch (e) {
    console.error('[数据] 备用源也失败:', e.message);
    return null;
  }
}

// 更新数据（带缓存，10分钟内不重复请求）
async function updateDraws(force = false) {
  const now = Date.now();
  if (!force && now - lastUpdate < 10 * 60 * 1000) {
    console.log('[数据] 缓存有效，跳过更新');
    return draws;
  }
  
  let fresh = await fetchFromCWL();
  if (!fresh || fresh.length === 0) {
    fresh = await fetchFromYidingniu();
  }
  
  if (fresh && fresh.length > 0) {
    // 合并：保留旧数据中没有的新期号
    const map = new Map();
    for (const d of draws) map.set(d.issue, d);
    for (const d of fresh) map.set(d.issue, d);
    draws = Array.from(map.values()).sort((a, b) => a.issue - b.issue);
    lastUpdate = now;
    saveToFile();
    console.log(`[数据] 更新完成，共 ${draws.length} 期，最新一期: ${draws[draws.length-1].issue}`);
  } else {
    console.log('[数据] 网络抓取全部失败，使用本地缓存');
  }
  return draws;
}

function getDraws() { return draws; }
function getLastUpdate() { return lastUpdate; }

// 内置初始数据（防止首次启动无网络）
function loadInitialData() {
  // 如果本地无数据，写入近30期硬编码数据保证系统可用
  if (draws.length === 0) {
    const initial = [
      {issue:2026187,numbers:[2,3,8,9,11,12,15,25,27,31,33,34,38,55,57,62,69,72,75,78],date:'2026-07-15'},
      {issue:2026188,numbers:[4,11,13,17,18,20,21,23,25,27,29,38,44,56,61,62,65,67,75,79],date:'2026-07-16'},
      {issue:2026189,numbers:[1,5,6,12,14,18,22,27,29,32,35,42,49,55,57,59,69,71,74,78],date:'2026-07-17'},
      {issue:2026190,numbers:[2,3,7,10,23,30,32,39,40,41,42,44,45,46,51,53,59,61,67,80],date:'2026-07-18'},
      {issue:2026191,numbers:[1,2,5,6,13,15,23,28,32,34,37,42,45,46,53,55,71,73,75,77],date:'2026-07-19'},
      {issue:2026192,numbers:[4,10,12,15,16,18,19,27,28,32,36,46,49,51,54,62,69,70,73,75],date:'2026-07-20'},
      {issue:2026193,numbers:[3,7,15,22,29,30,37,40,42,48,51,52,61,62,64,66,71,74,75,78],date:'2026-07-21'},
      {issue:2026194,numbers:[2,5,6,12,19,20,29,35,37,39,46,47,48,51,54,59,66,72,74,78],date:'2026-07-22'},
      {issue:2026195,numbers:[7,10,14,17,18,19,23,24,27,30,31,37,40,41,46,47,49,63,64,75],date:'2026-07-23'},
      {issue:2026196,numbers:[4,6,14,29,32,36,39,40,42,43,44,53,56,61,67,68,69,70,73,79],date:'2026-07-24'},
      {issue:2026197,numbers:[2,6,11,12,13,17,19,27,35,39,42,44,45,53,58,64,71,72,74,75],date:'2026-07-25'},
      {issue:2026198,numbers:[5,9,18,19,24,26,30,34,42,46,47,49,51,54,55,56,62,73,74,75],date:'2026-07-26'},
      {issue:2026199,numbers:[4,14,17,18,20,21,26,27,29,34,44,48,50,53,55,59,62,67,76,79],date:'2026-07-27'},
      {issue:2026200,numbers:[2,4,17,25,29,31,32,33,35,37,42,44,45,51,56,57,59,60,64,66],date:'2026-07-28'},
      {issue:2026201,numbers:[2,3,12,13,17,20,24,27,31,32,40,45,50,52,61,67,71,76,79,80],date:'2026-07-29'},
      {issue:2026203,numbers:[2,9,10,21,22,24,29,32,38,40,42,50,51,53,58,60,63,67,70,74],date:'2026-07-31'},
      {issue:2026204,numbers:[3,10,13,21,22,24,28,37,38,46,51,52,54,56,59,60,65,66,70,73],date:'2026-08-01'},
      {issue:2026205,numbers:[4,5,9,10,11,19,28,31,32,35,36,39,43,47,53,56,59,70,77,79],date:'2026-08-02'},
    ];
    draws = initial;
    lastUpdate = Date.now();
    saveToFile();
    console.log(`[数据] 已加载内置初始数据 ${draws.length} 期`);
  }
}

module.exports = { updateDraws, getDraws, getLastUpdate, loadInitialData };

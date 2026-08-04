# 🎯 快乐8 智能选胆系统

> **选五4胆全拖** · 200期频数 + 30期遗漏 + 马尔可夫转移 + 属性约束过滤  
> 每天自动更新开奖数据 · 自动计算推荐胆码组合

---

## ✨ 功能特性

| 功能 | 说明 |
|------|------|
| 🔄 自动更新 | 每30分钟自动从福彩官网抓取最新开奖数据 |
| 📊 200期频数 | 统计每个号码出现次数，自动分高/中/低三档 |
| 📉 30期遗漏 | 实时追踪每个号码连续未出期数 |
| 📊 四区分布 | 动态展示各区间活跃度，指导胆码分区 |
| 🎯 智能选胆 | 温号+冷号+重号组合枚举，6项约束自动校验 |
| ⭐ 综合评分 | 对通过校验的组合加权打分，Top10推荐 |
| 📱 可视化看板 | 深色主题响应式UI，数据一目了然 |
| 🔧 手动录入 | 网络不可用时可手动录入开奖结果 |

---

## 🚀 快速启动

### 环境要求
- **Node.js** v18 或更高版本
- 操作系统：Windows / macOS / Linux 均可

### 一键安装

```bash
# 进入项目目录
cd kl8web

# 运行安装脚本（自动安装依赖 + 初始化数据 + 验证系统）
chmod +x install.sh
./install.sh
```

### 启动服务

```bash
# 方式一：npm
npm start

# 方式二：直接运行
node server.js
```

服务启动后，浏览器打开 **http://localhost:3000** 即可访问。

### 首次运行输出示例

```
==========================================
  快乐8 智能选胆系统 - 安装部署
==========================================

🔍 Step 1/4 检查环境...
  ✅ Node.js v20.19.5

📦 Step 2/4 安装依赖...
  ✅ 本地安装成功

📁 Step 3/4 初始化数据...
[数据] 已加载内置初始数据 18 期

🧪 Step 4/4 验证系统...
  数据期数: 18
  最新一期: 2026205
  温号池: 70个
  冷号池: 3个
  有效组合: 20组
  Top1: [8, 21, 43, 80] 评分:12.85

==========================================
  ✅ 安装完成！
  启动命令: node server.js
  访问地址: http://localhost:3000
==========================================
```

---

## 📡 API 接口

| 接口 | 方法 | 说明 |
|------|------|------|
| `/` | GET | 前端可视化页面 |
| `/api/report` | GET | 完整分析报告（含全部统计） |
| `/api/recommend` | GET | 推荐胆码组合 Top 10 |
| `/api/miss` | GET | 80个号码遗漏值排行 |
| `/api/freq` | GET | 200期频数三档分布 |
| `/api/update` | POST | 强制从网络更新数据 |
| `/api/submit` | POST | 手动录入开奖结果 |

### API 调用示例

```bash
# 获取推荐胆码
curl http://localhost:3000/api/recommend

# 手动录入新一期开奖结果
curl -X POST http://localhost:3000/api/submit \
  -H "Content-Type: application/json" \
  -d '{"issue":2026206,"numbers":[1,3,5,7,9,11,13,15,17,19,21,23,25,27,29,31,33,35,37,39],"date":"2026-08-03"}'

# 强制更新数据
curl -X POST http://localhost:3000/api/update
```

### 返回数据示例（`/api/recommend`）

```json
{
  "latest": { "issue": 2026205, "numbers": [...], "date": "2026-08-02" },
  "warmPool": [1, 3, 4, 5, ...],
  "coldPool": [8, 16, 68],
  "chongPool": [4, 5, 9, 10, ...],
  "recommendations": [
    {
      "danma": [8, 21, 43, 80],
      "score": 12.85,
      "validate": { "zones": [1,1,1,1], "odd": 2, "small": 2, "span": 72, "cons": 0, "chong": 1 }
    }
  ],
  "totalValid": 20
}
```

---

## 🧮 算法说明

### 四步选胆流程

```
Step 1: 200期频数基线
  → 统计每个号码200期出现次数
  → 按 均值±1.5σ 分 高/中/低 三档

Step 2: 30期遗漏修正
  → 追踪每个号码近30期连续遗漏期数
  → 识别"极冷反弹"候选

Step 3: 选号池构建
  → 温号池 = 中位区 + 遗漏适中(2~6期)
  → 冷号池 = 低位区 + 遗漏≥5期
  → 重号池 = 上期开出 + 非高位过热

Step 4: 枚举 + 约束校验
  → 四区分布: 每区1~2个
  → 奇偶比: 2:2 或 3:1
  → 大小比: 2:2 或 3:1
  → 跨度 ≥ 30
  → 连号 ≤ 1组
  → 含 ≥ 1个重号
  → 综合评分排序 → Top 10
```

### 综合评分公式

```
score = (10 - miss[温号1]) × 0.15
      + (10 - miss[温号2]) × 0.15
      + min(miss[冷号], 15) × 0.15
      + 重号命中 × 3
      + 跨度 × 0.05
      + 含重号 × 2
      + 完美四区(1-1-1-1) × 2
```

---

## 🖥️ 前端页面说明

打开浏览器访问 `http://localhost:3000` 后，你会看到：

| 标签页 | 内容 |
|--------|------|
| 📊 数据看板 | 最新开奖号、四区分布柱状图、快速统计卡片 |
| 🎯 胆码推荐 | 温/冷/重号池展示 + Top10推荐卡片（含评分、标签） |
| 📉 遗漏统计 | 80个号码遗漏值网格（红=高遗漏，绿=近期活跃） |
| 📈 频数分析 | 200期高频/中频/低频三档标签云 |

**自动刷新机制：**
- 页面每 **5分钟** 自动刷新数据（无需手动操作）
- 服务端每 **30分钟** 自动从福彩官网抓取最新开奖
- 点击「🔄 刷新数据并更新」可立即强制更新

---

## 🔧 部署到服务器

### PM2 守护进程（推荐）

```bash
# 安装 PM2
npm install -g pm2

# 启动
cd /path/to/kl8web
pm2 start server.js --name kl8

# 设置开机自启
pm2 save
pm2 startup
```

### Docker 部署

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY . .
RUN chmod +x install.sh && ./install.sh
EXPOSE 3000
CMD ["node", "server.js"]
```

```bash
docker build -t kl8-analyzer .
docker run -d -p 3000:3000 --name kl8 --restart unless-stopped kl8-analyzer
```

### Nginx 反向代理（可选）

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

---

## ⏰ 定时任务（可选）

编辑 crontab：`crontab -e`

```bash
# 每天 09:00 和 21:30 强制更新数据（开奖后）
0 9 * * * cd /path/to/kl8web && node -e "require('./data.js').updateDraws(true).then(d=>console.log('Updated:',d.length))"
30 21 * * * cd /path/to/kl8web && node -e "require('./data.js').updateDraws(true).then(d=>console.log('Updated:',d.length))"

# 服务器重启后自动启动
@reboot cd /path/to/kl8web && node server.js > server.log 2>&1 &
```

---

## 📁 项目结构

```
kl8web/
├── server.js          # 服务器入口（Express / 内置HTTP双模式）
├── data.js            # 数据抓取与缓存（福彩官网+备用源）
├── analyzer.js        # 核心分析算法
├── init.js           # 首次运行初始化
├── install.sh        # 一键安装脚本
├── package.json      # 项目依赖
├── package-lock.json # 依赖锁定
├── .env.example      # 环境变量模板
├── .gitignore        # Git忽略规则
├── README.md         # 本文档
├── draws.json        # 开奖数据缓存（自动生成）
├── crontab_helper.sh # 定时任务参考
└── public/
    └── index.html    # 前端可视化页面
```

---

## ⚠️ 免责声明

> **本系统仅供娱乐参考！**
> 
> 彩票开奖为**独立随机事件**，历史统计规律**不能预测**未来结果。本系统的价值在于：
> - 缩小选号范围（80选4 → 池约20选4）
> - 让组合属性更贴近历史高频形态
> - 减少盲目投入
>
> **请理性购彩，量力而行，切勿沉迷。绝对不要借钱买彩票。**

---

## 📄 License

MIT License

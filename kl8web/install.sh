#!/bin/bash
# 快乐8智能选胆系统 - 一键安装部署
set -e

echo "=========================================="
echo "  快乐8 智能选胆系统 - 安装部署"
echo "=========================================="
echo ""

cd "$(dirname "$0")"

# Step 1: 检查 Node.js
echo "🔍 Step 1/4 检查环境..."
if ! command -v node &> /dev/null; then
  echo "  ❌ 未检测到 Node.js"
  echo "     请先安装: https://nodejs.org/ (推荐 v18+)"
  exit 1
fi
echo "  ✅ Node.js $(node -v)"

# Step 2: 安装依赖
echo ""
echo "📦 Step 2/4 安装依赖..."
npm install express cors 2>&1 | tail -5
if [ -d "node_modules/express" ]; then
  echo "  ✅ 本地安装成功"
else
  echo "  ⚠️ 本地安装失败，尝试全局模块..."
  mkdir -p node_modules
  GLOBAL=$(npm root -g 2>/dev/null || echo "/usr/local/lib/node_modules")
  for mod in express cors accepts array-flatten body-parser bytes content-disposition content-type cookie cookie-signature debug depd encodeurl escape-html etag finalhandler fresh http-errors inherits ipaddr.js media-typer merge-descriptors methods mime-db mime-types negotiator object-assign on-finished parseurl path-to-regexp proxy-addr qs range-parser safe-buffer send serve-static setprototypeof statuses type-is unpipe utils-merge vary; do
    [ -d "$GLOBAL/$mod" ] && ln -sf "$GLOBAL/$mod" "node_modules/$mod" 2>/dev/null || true
  done
  [ -d "node_modules/express" ] && echo "  ✅ 全局模块链接成功" || echo "  ❌ 依赖安装失败"
fi

# Step 3: 初始化数据
echo ""
echo "📁 Step 3/4 初始化数据..."
node init.js

# Step 4: 验证
echo ""
echo "🧪 Step 4/4 验证系统..."
node -e "
const dataMod = require('./data.js');
dataMod.loadInitialData();
const draws = dataMod.getDraws();
console.log('  数据期数: ' + draws.length);
console.log('  最新一期: ' + draws[draws.length-1].issue);
const { selectDanma } = require('./analyzer.js');
const sel = selectDanma(draws);
console.log('  温号池: ' + sel.warmPool.length + '个');
console.log('  冷号池: ' + sel.coldPool.length + '个');
console.log('  有效组合: ' + sel.totalValid + '组');
if (sel.recommendations[0]) {
  console.log('  Top1: [' + sel.recommendations[0].danma.join(', ') + '] 评分:' + sel.recommendations[0].score);
}
"

echo ""
echo "=========================================="
echo "  ✅ 安装完成！"
echo ""
echo "  启动命令:"
echo "    npm start"
echo "    # 或"
echo "    node server.js"
echo ""
echo "  访问地址: http://localhost:3000"
echo "=========================================="

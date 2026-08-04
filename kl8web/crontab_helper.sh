# 快乐8智能选胆系统 - 定时任务配置
# 使用方法: crontab -e, 然后添加以下内容

# 每5分钟检查一次（页面端自动刷新）
# 页面已内置5分钟自动刷新，无需cron

# 每天 09:00 自动更新数据（开奖后）
# 0 9 * * * cd /path/to/kl8web && node -e "require('./data.js').updateDraws(true).then(d=>console.log('Updated:',d.length))"

# 每天 21:30 再次更新（晚间开奖后）
# 30 21 * * * cd /path/to/kl8web && node -e "require('./data.js').updateDraws(true).then(d=>console.log('Updated:',d.length))"

# 服务器重启后自动启动服务
# @reboot cd /path/to/kl8web && npm start > server.log 2>&1 &

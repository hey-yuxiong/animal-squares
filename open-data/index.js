/**
 * 微信小游戏开放数据域脚本 (Open Data Context)
 * 处理好友排行榜数据读取及离屏 sharedCanvas 渲染
 */

const sharedCanvas = wx.getSharedCanvas();
const ctx = sharedCanvas ? sharedCanvas.getContext('2d') : null;

// 缓存好友数据与头像
let friendData = [];
let isLoading = false;
let myScore = null;
const avatarCache = {};
let currentScrollY = 0;
let maxScrollY = 0;

function fetchFriendData() {
  if (typeof wx === 'undefined' || !wx.getFriendCloudStorage) return;

  isLoading = true;
  render();

  wx.getFriendCloudStorage({
    keyList: ['stars', 'cleared'],
    success: (res) => {
      isLoading = false;
      const rawList = res.data || [];
      console.log('[OpenData] 微信好友数据拉取成功, 条数:', rawList.length, JSON.stringify(rawList));
      // 提取关卡星数和通关数并排序
      friendData = rawList.map((item) => {
        let stars = 0;
        let cleared = 0;
        if (Array.isArray(item.KVDataList)) {
          item.KVDataList.forEach((kv) => {
            let val = kv.value;
            if (typeof val === 'string' && val.indexOf('{') !== -1) {
              try {
                const parsed = JSON.parse(val);
                if (parsed.stars != null) val = parsed.stars;
                else if (parsed.score != null) val = parsed.score;
              } catch (e) {}
            }
            if (kv.key === 'stars') stars = parseInt(val, 10) || 0;
            if (kv.key === 'cleared') cleared = parseInt(val, 10) || 0;
          });
        }
        return {
          avatarUrl: item.avatarUrl,
          nickname: item.nickname || item.nickName || '微信玩家',
          openid: item.openid,
          stars: stars,
          cleared: cleared,
        };
      });

      // 若云端好友拉取暂无数据但主域传入了当前玩家自身战绩，自动垫底呈现当前玩家自己
      if (friendData.length === 0 && myScore && (myScore.stars > 0 || myScore.cleared > 0)) {
        friendData.push({
          avatarUrl: '',
          nickname: '我 (暂无好友上榜)',
          openid: 'self',
          stars: myScore.stars || 0,
          cleared: myScore.cleared || 0
        });
      }

      // 降序排序：先比星数，再比通关关卡数
      friendData.sort((a, b) => {
        if (b.stars !== a.stars) return b.stars - a.stars;
        return b.cleared - a.cleared;
      });

      render();
    },
    fail: (err) => {
      isLoading = false;
      console.warn('[OpenData] 获取好友云存档失败:', err);
      if (friendData.length === 0 && myScore && (myScore.stars > 0 || myScore.cleared > 0)) {
        friendData.push({
          avatarUrl: '',
          nickname: '我',
          openid: 'self',
          stars: myScore.stars || 0,
          cleared: myScore.cleared || 0
        });
      }
      render();
    },
  });
}

function render() {
  if (!ctx || !sharedCanvas) return;

  const width = sharedCanvas.width;
  const height = sharedCanvas.height;

  ctx.clearRect(0, 0, width, height);

  // 列表起始区域
  const itemHeight = 64;
  const startY = 10;
  const totalContentHeight = friendData.length * itemHeight;
  maxScrollY = Math.max(0, totalContentHeight - (height - startY - 20));

  // 好友列表为空时，开放数据域保持透明，由主域统一呈现高品质空状态与交互按钮，杜绝多层叠加变形重影
  if (friendData.length === 0) {
    return;
  }

  // 渲染排行榜列表
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();

  friendData.forEach((item, index) => {
    const y = startY + index * itemHeight - currentScrollY;
    // 视口外剔除
    if (y + itemHeight < 0 || y > height) return;

    // 行底色交替
    ctx.fillStyle = index % 2 === 0 ? 'rgba(255, 255, 255, 0.65)' : 'rgba(255, 250, 240, 0.45)';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(16, y, width - 32, itemHeight - 8, 12) : ctx.rect(16, y, width - 32, itemHeight - 8);
    ctx.fill();

    // 排名标号 (前3金银铜)
    const rankNum = index + 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (rankNum === 1) {
      ctx.fillStyle = '#ff9800';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('🥇', 44, y + (itemHeight - 8) / 2);
    } else if (rankNum === 2) {
      ctx.fillStyle = '#9e9e9e';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('🥈', 44, y + (itemHeight - 8) / 2);
    } else if (rankNum === 3) {
      ctx.fillStyle = '#b87333';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('🥉', 44, y + (itemHeight - 8) / 2);
    } else {
      ctx.fillStyle = '#795548';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(String(rankNum), 44, y + (itemHeight - 8) / 2);
    }

    // 玩家头像绘制
    const avatarX = 76;
    const avatarY = y + 8;
    const avatarSize = 40;

    if (item.avatarUrl) {
      if (avatarCache[item.avatarUrl] && avatarCache[item.avatarUrl].loaded) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
        ctx.clip();
        try {
          ctx.drawImage(avatarCache[item.avatarUrl].img, avatarX, avatarY, avatarSize, avatarSize);
        } catch (e) {}
        ctx.restore();
      } else {
        // 头像占位圆
        ctx.fillStyle = '#e2d5c5';
        ctx.beginPath();
        ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
        ctx.fill();

        if (!avatarCache[item.avatarUrl]) {
          const img = wx.createImage();
          avatarCache[item.avatarUrl] = { img: img, loaded: false };
          img.onload = () => {
            avatarCache[item.avatarUrl].loaded = true;
            render();
          };
          img.onerror = () => {
            avatarCache[item.avatarUrl].failed = true;
          };
          img.src = item.avatarUrl;
        }
      }
    } else {
      // 无头像或未授权时，绘制萌宠爪印占位
      ctx.fillStyle = '#FFE0B2';
      ctx.beginPath();
      ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🐾', avatarX + avatarSize / 2, avatarY + avatarSize / 2 + 1);
    }

    // 玩家昵称
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillStyle = '#3e2723';
    let name = item.nickname || '微信玩家';
    if (name.length > 7) name = name.substring(0, 6) + '...';
    ctx.fillText(name, 128, y + 20);

    // 通关进度副标题
    ctx.font = '13px sans-serif';
    ctx.fillStyle = '#8d6e63';
    ctx.fillText(`已通关: 第 ${item.cleared} 关`, 128, y + 42);

    // 星星总数徽章
    ctx.textAlign = 'right';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillStyle = '#f57f17';
    ctx.fillText(`★ ${item.stars}`, width - 36, y + (itemHeight - 8) / 2);
  });

  ctx.restore();
}

// 接收主域指令
if (typeof wx !== 'undefined' && wx.onMessage) {
  wx.onMessage((data) => {
    console.log('[OpenData] 收到主域消息:', data);
    if (!data) return;
    if (data.myScore) {
      myScore = data.myScore;
    }
    if (data.command === 'show' || data.command === 'refresh') {
      currentScrollY = 0;
      fetchFriendData();
    } else if (data.command === 'preload') {
      // 主域在启动稳定后异步触发预热，按需拉取数据避免冷启动并发抢占
      fetchFriendData();
    } else if (data.command === 'viewport') {
      if (data.width && data.height) {
        sharedCanvas.width = data.width;
        sharedCanvas.height = data.height;
        render();
      }
    } else if (data.command === 'scroll') {
      currentScrollY = Math.max(0, Math.min(maxScrollY, currentScrollY + (data.deltaY || 0)));
      render();
    }
  });
}

// 开放数据域冷启动按需待命，杜绝脚本加载阶段自动请求云存储抢占主域 CPU 与网络资源

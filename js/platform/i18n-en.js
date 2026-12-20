/**
 * Complete English localization table + dynamic pattern translators for Animal Squares.
 * Concise, warm puzzle-game phrasing tailored to fit compact canvas pills & cards.
 */

var EXACT = {
  // Brand & Home
  '动物方格': 'Animal Squares',
  '森林冒险开启中...': 'Loading forest puzzles...',
  '🐾 游戏圈': 'Community',
  '点击头像授权': 'Tap to sync avatar',
  '开始闯关': 'Play Classic',
  '经典矩形 · 轻松益智': 'Classic Rectangles · Cozy Logic',
  '异形闯关': 'Polyomino',
  '七巧拼贴 · 进阶挑战': 'L & T Shapes · Pro Challenge',
  '进阶': 'PRO',
  'Fluent 卡通风格 · 无尽谜题': 'Cozy Logic · Endless Puzzles',
  '今日挑战': 'Daily Puzzle',
  '每日挑战': 'Daily Puzzle',
  '去挑战': 'Play',
  '继续': 'Resume',
  '已接力': 'Relayed',
  '🎁 签到': '🎁 Daily',
  '🏆 速通': '🏆 Rank',
  '速通榜': 'Speedrun',
  '好友排行': 'Friends',

  // Navigation & Common Actions
  '首页': 'Home',
  '关卡': 'Levels',
  '选关': 'Levels',
  '章节': 'Chapters',
  '图鉴': 'Animals',
  '动物图鉴': 'Animal Atlas',
  '设置': 'Settings',
  '关闭': 'Close',
  '关 闭': 'Close',
  '取消': 'Cancel',
  '知道了': 'Got it',
  '收下啦': 'Awesome!',
  '开心收下': 'Claim!',
  '开始挑战': 'Start',
  '继续挑战': 'Resume',
  '再试一次': 'Try Again',
  '使用提示': 'Use Hint',
  '再试试': 'Keep Trying',
  '自己再试试': 'Try Myself',
  '仍要退出': 'Leave Anyway',
  '不限时继续': 'Continue (No Timer)',
  '自由模式继续': 'Continue (Free Mode)',
  '棋盘不会被锁定，可以继续自己解': 'No lockouts — keep solving freely!',
  '别放弃，就差一点啦': 'Don\'t Give Up!',
  '当前关卡即将解开，退出将重置进度': 'You\'re so close! Leaving resets progress.',
  '看视频立即获得 2 次提示，助你轻松过关！': 'Watch an ad for +2 hints and keep going!',
  '📺 看视频 +2次提示并继续': '📺 Ad: +2 Hints & Stay',
  '拼好了': 'Solved!',
  '每块都盖住了自己的数字': 'Every piece matches its number!',
  '棋盘已经铺满': 'Board completely filled!',
  '💡 已精准拼入 1 块骨牌': '💡 Placed 1 piece perfectly!',
  '已全部拼完啦～': 'All pieces placed!',
  '已存入背包，助你轻松通关': 'Saved to bag — ready to help!',
  '提示已满，+3 已存入提示银行(消耗后自动补满)': 'Hints full — +3 banked for later!',
  '大熊猫': 'Panda',
  '小青蛙': 'Frog',
  '小企鹅': 'Penguin',
  '小狮子': 'Lion',
  '小老虎': 'Tiger',
  '从容不迫': 'Calm Step',
  '从容撤回，步履轻盈': 'Undo smoothly without stress',
  '边缘归位': 'Edge Snap',
  '边缘自吸附防手抖': 'Gentle edge snapping while dragging',
  '限时关卡常驻延长 +10 秒': '+10s bonus time on Timed levels',
  '波浪跃动': 'Wave Splash',
  '连击结算产生欢快水花': 'Cheerful splash effects on combos',
  '浮木平整': 'Driftwood Grid',
  '大方块关提供清晰纹理底托': 'Crisp guide grid on Big Block levels',
  '夜行洞察': 'Night Sight',
  '划错冲突泛起淡紫柔光温和预警': 'Soft purple glow warns of conflicts',
  '荷叶指引': 'Lily Guide',
  '长条方向格辅助微光虚线': 'Soft dashed guide on Arrow levels',
  '好奇探索': 'Curious Paws',
  '久思发呆赠送点心泡泡': 'Cozy idle bubbles while thinking',
  '破冰先锋': 'Ice Breaker',
  '遇到冰格关，开局轻啄融化 1 块冰': 'Thaws 1 ice cell at level start',
  '温暖抱抱': 'Warm Hug',
  '冰霜格子标注温度计提示': 'Cozy markers on frozen cells',
  '优雅单足': 'Graceful Poise',
  '种子关锁定区域点缀粉色微光': 'Pink shimmer highlights seed blocks',
  '王者全景': 'Royal View',
  '开局 3 秒全局轻微呼吸透视': 'Brief opening overview shimmer',
  '威猛破局': 'Tiger Roar',
  '清完全盘触发华丽百兽微波': 'Vibrant victory wave on clear',
  '远眺高瞻': 'High Lookout',
  '超大盘手指划拽提供高位视野': 'Clearer view on large boards',
  '🦉 猫头鹰轻眨眼：这里似乎有冲突哦': '🦉 Owl: Looks like a conflict here!',
  '再玩一次': 'Replay',
  '再拼一次': 'Replay',
  '再领 2 次提示': 'Ad: +2 Hints',
  '下一关': 'Next Level',
  '继续下一关': 'Next Level',
  '去下一关': 'Next Level',
  '继续玩': 'Keep Playing',
  '回首页': 'Home',
  '返回首页': 'Home',
  '返回选关': 'Levels',
  '去设置': 'Settings',
  '看图鉴': 'View Atlas',
  '退出': 'Exit',
  '重置': 'Reset',
  '撤销': 'Undo',
  '提示': 'Hint',
  '旋转': 'Rotate',
  '接力': 'Relay',
  '战绩': 'Stats',
  '怎么玩': 'How to Play',
  '拖到数字上': 'Drag onto a number',
  '松手验证': 'Release',
  '伙伴': 'Buddy',

  // Settings & Privacy
  '背景音乐': 'Music',
  '音效': 'Sound FX',
  '震动': 'Haptics',
  '意见反馈': 'Feedback',
  '语言': 'Language',
  '隐私保护提示': 'Privacy Notice',
  '为了在首页动物脸上展示你的头像，': 'To show your avatar on the mascot,',
  '需要获取你的微信昵称和头像。': 'we request your profile nickname & photo.',
  '使用前请阅读并同意': 'Please review and agree to',
  '《隐私保护指引》': 'Privacy Policy',
  '同意并继续': 'Agree & Continue',
  '暂不': 'Not Now',

  // Difficulty, Chapters & Board Tags
  '轻松': 'Easy',
  '简单': 'Easy',
  '入门': 'Starter',
  '混合': 'Mixed',
  '五阶': '5×5',
  '中等': 'Medium',
  '一点': 'Warmup',
  '六阶': '6×6',
  '条块': 'Strips',
  '较难': 'Hard',
  '七阶': '7×7',
  '困难': 'Hard',
  '挑战': 'Expert',
  '大师': 'Master',
  '随机': 'Random',
  '拼块': 'Pieces',
  '再来': 'More',
  '窄': 'Slim',
  '高': 'Tall',
  '草原': 'Meadow',
  '海洋': 'Ocean',
  '森林': 'Forest',
  '雪地': 'Snowland',
  '花园': 'Garden',

  // Board Validation Feedback
  '超出边界': 'Out of bounds',
  '重叠': 'Overlapping',
  '空缺区': 'Empty gap',
  '障碍格': 'Stone cell',
  '冰格未解冻': 'Tap ice to thaw first',
  '需先放邻格解锁': 'Cover adjacent cell to unlock',
  '先在相邻格放好方块解锁': 'Place a block next to it to unlock',
  '无数字': 'Needs a number',
  '数字过多': 'Only 1 number per block',
  '面积不符': 'Area must match number',
  '至少 2×2': 'Must be at least 2×2',
  '只能拼细长条': '1-cell-wide strips only',
  '只能横着拉': 'Horizontal strip only',
  '只能竖着拉': 'Vertical strip only',
  '放不下': 'Doesn\'t fit here',
  '要盖住一个数字': 'Must cover a number',
  '只能盖一个数字': 'Cover only 1 number',
  '数字要等于格数': 'Size must match number',
  '种子方块拆不掉': 'Seed blocks are locked in place',

  // Variants
  '大方块': 'Big Blocks',
  '大方块关': 'Big Blocks',
  '这一关每个方块都至少 2×2': 'Every block must be at least 2×2',
  '细长条不算哦，想想怎么拼成方块': 'No 1-wide strips — build chunky blocks!',
  '障碍': 'Stones',
  '障碍格关': 'Stone Cells',
  '灰色石头格不能被框进方块': 'Gray stone cells cannot be covered',
  '绕开石头，把其他格子分完': 'Work around the stones to fill the board',
  '限时': 'Timed',
  '限时挑战': 'Timed Challenge',
  '在倒计时结束前完成就好': 'Finish before the timer runs out',
  '超时也没关系，可以再试或不限时继续': 'No worries if time\'s up — retry or relax',
  '方向': 'Arrows',
  '方向格关': 'Arrow Cells',
  '格子上的箭头限定方块方向': 'Arrows lock a block\'s orientation',
  '横箭头只能横条，竖箭头只能竖条': 'Horizontal arrows need rows; vertical need columns',
  '种子': 'Seeds',
  '种子格关': 'Seed Blocks',
  '有些方块已经放好了，拆不掉': 'Some blocks are pre-placed and locked',
  '绕着它们继续把棋盘分完': 'Build around them to finish the board',
  '冰格': 'Ice',
  '冰格关': 'Frozen Ice',
  '结冰的格子要先点一下解冻': 'Tap frozen ice cells to thaw them first',
  '解冻后就能像普通格子一样框进方块': 'Once thawed, drag over them normally',
  '异形': 'Shaped',
  '异形棋盘': 'Shaped Board',
  '棋盘边角或中间有空缺区': 'This board has missing cutout spaces',
  '绕开空缺，把剩下的格子分完': 'Skip the gaps and fill the rest',
  '长条': 'Strips',
  '细长条关': 'Slim Strips',
  '这一关只能框出 1 格宽的长条': 'Only 1-cell-wide strips are allowed',
  '2×2 以上的大方块不算哦': '2×2 or larger blocks don\'t count here',
  '锁格': 'Locks',
  '锁格关': 'Locked Cells',
  '带锁的格子暂时不能框选': 'Locked cells can\'t be covered yet',
  '先在它上下左右放好方块即可解锁': 'Place a block beside one to unlock it',
  '盲盒': 'Mystery',
  '问号盲盒': 'Mystery Box',
  '问号格藏着隐藏的面积数字': 'Question marks hide secret block sizes',
  '先解开周围方块，就能反推出它的大小': 'Solve nearby blocks to deduce its size',
  '精准': 'Precision',
  '精准挑战': 'Precision Mode',
  '这一关只有 3 颗红心容错': 'You have only 3 hearts for mistakes',
  '零失误一口气铺满超有成就感！': 'Clear it cleanly with zero mistakes!',
  '方向格': 'Arrow Cells',
  '种子格': 'Seed Blocks',
  '细长条': 'Slim Strips',
  '不限时': 'Relaxed',
  '自由模式': 'Free Mode',
  '限时 00:00': 'Time 00:00',
  '红心 3/3': 'Hearts 3/3',
  '不限时啦，慢慢来': 'Timer off — take your time!',
  '已切到自由模式，慢慢拼': 'Free Mode on — enjoy at your pace',

  // Polyomino Guide & Toasts
  '托盘里是 L 形和 T 形': 'Tray holds L and T polyominoes',
  '点中后再点一次，或点底栏旋转': 'Tap again or press Rotate to turn',
  '按住拖到棋盘上，盖住一个数字': 'Drag onto the board over a number',
  '数字要等于格数，铺满就过关': 'Match the number & fill the board',
  '点一下选中': 'Tap to select',
  '再点一次旋转': 'Tap again to rotate',
  '1. 点按选中：点托盘中的拼块': '1. Select: Tap a piece in the tray',
  '2. 旋转方向：再点同一块或点底栏旋转': '2. Rotate: Tap it again or hit Rotate',
  '3. 拖入棋盘：块内格数需等于所在数字': '3. Place: Drag to cover its matching number',
  '4. 铺满过关：每块独立盖住 1 个数字': '4. Win: Fill the whole board, 1 number each',
  '太棒了！把棋盘铺满吧': 'Great! Now fill the rest of the board',
  '拼块都在棋盘上': 'All pieces are on the board',
  '先点一块': 'Tap a piece first',
  '🧩 异形拼图灵感': '🧩 Polyomino Hint',
  '托盘里是 L 形和 T 形多联骨牌': 'Use L and T pieces from the tray',
  '点选旋转，按住拖拽覆盖对应数字': 'Tap to rotate, then drag onto a number',
  '卡关时看视频可直接精准摆放一块！': 'Watch a short ad to auto-place 1 piece!',
  '📺 看视频精准摆放 1 块': '📺 Watch Ad: Place 1 Piece',

  // Roll-call Objectives
  '点名': 'Goal',
  '点名任务': 'Bonus Goal',
  '棋盘上的小动物在等你点名': 'Board animals have a special request!',
  '照顶部任务把它们框好': 'Follow the top goal while placing blocks',
  '完成任务才能拿第 3 颗星': 'Complete it to earn the 3rd star',
  '没完成也能正常过关': 'You still clear the level either way',
  '点名任务完成': 'Bonus Goal Complete!',
  '点名任务未完成 · 重玩可拿第 3 星': 'Goal missed · Replay for 3rd star',

  // Animals (16) & Facts
  '小狐狸': 'Fox',
  '狐狸': 'Fox',
  '熊猫': 'Panda',
  '考拉': 'Koala',
  '企鹅': 'Penguin',
  '小水獭': 'Otter',
  '水獭': 'Otter',
  '小浣熊': 'Raccoon',
  '浣熊': 'Raccoon',
  '猫头鹰': 'Owl',
  '青蛙': 'Frog',
  '小狮': 'Lion',
  '狮子': 'Lion',
  '小虎': 'Tiger',
  '老虎': 'Tiger',
  '火烈鸟': 'Flamingo',
  '小刺猬': 'Hedgehog',
  '刺猬': 'Hedgehog',
  '小袋鼠': 'Kangaroo',
  '袋鼠': 'Kangaroo',
  '小长颈鹿': 'Giraffe',
  '长颈鹿': 'Giraffe',
  '小海豚': 'Dolphin',
  '海豚': 'Dolphin',
  '小乌龟': 'Turtle',
  '小海龟': 'Turtle',
  '乌龟': 'Turtle',
  '狐狸睡觉时会用大尾巴裹住自己保暖': 'Foxes wrap their fluffy tails around themselves to stay warm.',
  '熊猫每天要花十多个小时吃竹子': 'Pandas spend over 10 hours every day munching bamboo.',
  '考拉一天要睡将近 20 个小时': 'Koalas snooze for nearly 20 hours a day.',
  '企鹅不会飞，却是游泳高手': 'Penguins can\'t fly, but they are champion swimmers!',
  '水獭喜欢用石头敲开贝壳吃': 'Otters use their favorite pebbles to crack open shells.',
  '浣熊的小手很灵活，还会清洗食物': 'Raccoons have nimble paws and love rinsing their snacks.',
  '猫头鹰的脖子能转动大约 270 度': 'Owls can turn their heads around 270 degrees!',
  '小蝌蚪慢慢长大，就变成了青蛙': 'Tiny tadpoles grow step by step into leaping frogs.',
  '狮子的吼声在几公里外都能听到': 'A lion\'s mighty roar carries for miles across the savanna.',
  '每只老虎身上的条纹都不一样': 'Every single tiger has a one-of-a-kind stripe pattern.',
  '火烈鸟单脚站立，也能睡得很香': 'Flamingos can sleep soundly balanced on one leg.',
  '刺猬遇危险会蜷成带刺的小球': 'Hedgehogs curl into a spiky little ball when startled.',
  '袋鼠宝宝要在育儿袋里待好几个月': 'Baby joeys stay cozy in their mom\'s pouch for months.',
  '长颈鹿的舌头很长，还能够到树叶': 'Giraffes use their long tongues to pluck high leaves.',
  '海豚用叫声交谈，还会给自己取名': 'Dolphins chat with whistles — each has its own name!',
  '海龟能活过一百岁，游遍大洋': 'Sea turtles can live past 100 and cross entire oceans.',

  // Collection & Companion Traits
  '🐾 攻略': 'Guide',
  '🐾 图鉴攻略': 'Guide',
  '全部集齐啦！小伙伴们都在陪你闯关': 'All collected! Every forest friend is cheering you on!',
  '初始伙伴': 'Starter Friend',
  '动物小档案': 'Animal Profile',
  '看原色': 'Classic',
  '看闪光': 'Shiny',
  '当前伙伴': 'Active Buddy',
  '设为伙伴': 'Set Buddy',
  '新伙伴加入': 'New Friend!',
  '机智直觉': 'Keen Instinct',
  '开局 9 秒内轻柔指引第一步': 'Highlights a helpful first move early on',
  '慢工细活': 'Steady Pace',
  '🐢 小海龟为你从容延长了 10 秒～': '🐢 Turtle gave you +10 extra seconds!',
  '🐧 企鹅开局轻啄融化了 1 个冰格！': '🐧 Penguin melted 1 ice cell for you!',
  '💡 狐狸为你锁定了开局边框线索': '💡 Fox spotted an opening move!',
  '🦉 猫头鹰眨眼：框里要包住一个数字哦': '🦉 Owl: Include a number inside your box!',
  '🦉 猫头鹰眨眼：格子数量和数字不太一致哦': '🦉 Owl: Cell count must match the number!',
  '🦉 猫头鹰轻眨眼：这里和已放方块重叠啦': '🦉 Owl: That overlaps an existing block!',
  '🦉 猫头鹰洞察：一个框里只能有 1 个数字哦': '🦉 Owl: Keep only 1 number per block!',
  '🦉 猫头鹰：先点击敲碎冰块再画这里哦': '🦉 Owl: Tap the ice to thaw it first!',
  '🦉 猫头鹰：先把相邻格铺好解锁这里哦': '🦉 Owl: Place a neighbor block to unlock!',
  '🦉 猫头鹰：这里有障碍/空缺区，需要绕开哦': '🦉 Owl: Work around the stone or gap!',

  // Level Select & Chapters
  '未解锁': 'Locked',
  '通关上一章解锁': 'Clear previous chapter to unlock',
  '进行中': 'In Progress',
  '已通关': 'Cleared',
  '每章一种风景 · 结识章内小动物': 'New scenery & animal friends each chapter',
  '重玩可以刷新星星': 'Replay to earn more stars',
  '彩点 = 特别关 · 重玩不影响闯关进度': 'Colored dot = Special · Replays keep progress',
  '先通关前面的章节吧': 'Clear earlier chapters first!',

  // Win & Finale & Modals
  '🐾 圈子打卡': 'Check-in',
  '过关': 'Cleared!',
  '太棒了!': 'Awesome!',
  '新纪录！星星更多啦': 'New Best! More Stars!',
  '零失误精准通关，太强啦！': 'Flawless clear — zero mistakes!',
  '太棒了，动物们都安家啦！': 'Yay! Every animal is cozy at home!',
  '用了提示': 'Used Hint',
  '📺 看视频领 2 次提示': '📺 Watch Ad: +2 Hints',
  '🏆 16 位小动物伙伴已全部结识！': '🏆 All 16 Animal Friends Unlocked!',
  '⭐ 伙伴满满': '⭐ All Friends',
  '📺 看视频加速+2': '📺 Ad: Boost +2',
  '已开启': 'Opened',
  '看视频开宝箱': 'Watch Ad: Chest',
  '时间到啦': 'Time\'s Up!',
  '别着急，差一点点就好': 'So close! Don\'t give up!',
  '不限时完成最高可得 2 星': 'Relaxed mode caps at 2 stars',
  '看视频 +30 秒继续挑战三星！': 'Watch an ad for +30s to chase 3 stars!',
  '📺 看视频 +30秒': '📺 Watch Ad: +30s',
  '不限时继续 (得2星)': 'Relaxed Mode (Max 2★)',
  '差一点就零失误通关啦': 'So close to a flawless run!',
  '看视频补充 2 颗红心继续挑战！': 'Watch an ad to restore 2 hearts!',
  '📺 看视频 +2颗红心': '📺 Watch Ad: +2 Hearts',
  '自由模式继续 (得2星)': 'Free Mode (Max 2★)',
  '红心用完啦': 'Out of Hearts!',
  '精准挑战的 3 次容错已用完': 'All 3 precision hearts used up',
  '重来可冲刺三星，或切到自由模式继续': 'Retry for 3 stars or switch to Free Mode',
  '提示用完了': 'Out of Hints',
  '卡住了？': 'Need a Hand?',
  '连续几次没放对，要用一次提示吗？': 'Stuck on this spot? Try a hint!',
  '闯关前也可看视频先备足提示': 'Stock up on hints anytime with a short ad',
  '看视频拿提示，或把残局传给好友接力！': 'Get hints via ad or try another angle!',
  '看视频获得提示，轻松破局！': 'Watch a short ad to get extra hints!',

  // Hints & Boost & Check-in
  '已放置一个正确区域': 'Placed 1 correct block!',
  '请先撤销错误区域': 'Clear wrong blocks first',
  '先点棋盘上的块收回来': 'Tap placed pieces to return them first',
  '今日免费领取': 'Daily Free Hint',
  '今日已领取，明天再来': 'Claimed today — come back tomorrow!',
  '今天的视频看完啦': 'No more ads today',
  '明天再来吧': 'Come back tomorrow!',
  '视频准备中，稍后再试': 'Ad loading, try again soon',
  '看完视频即可获得': 'Watch the full ad to claim',
  '今天的视频看完啦，明天再来吧': 'Daily ad limit reached — see you tomorrow!',
  '视频暂时没准备好，稍后再试': 'Ad not ready yet, try again soon',
  '全部伙伴已解锁': 'All Friends Unlocked',
  '神秘新伙伴': 'Mystery Friend',
  '🐾 伙伴亲密度 +2': '🐾 Friendship +2',
  '神秘新动物更快解锁': 'Unlock the next friend faster',
  '💡 提示锦囊 +2': '💡 Hint Pouch +2',
  '直接补充 2 次免费提示': 'Adds 2 free hints right away',
  '💡 提示锦囊 +1': '💡 Hint Pouch +1',
  '直接补充 1 次免费提示': 'Adds 1 free hint right away',
  '⚡ 闪电开局': '⚡ Flash Start',
  '下一关首只动物自动归位': 'Auto-places the first block next level',
  '🛡️ 连胜守护盾': '🛡️ Streak Shield',
  '下一关失误守护三星记录': 'Protects your 3-star run next level',
  '提示+3': 'Hints +3',
  '盾': 'Shield',
  '亲密度': 'Bond',
  '加速': 'Boost',
  '闪电': 'Flash',
  '🎉 恭喜获得': '🎉 Reward Unlocked!',
  '星级全满': 'All Claimed',
  '领取宝箱': 'Open Chest',
  '离结识下一位神秘伙伴更近一步啦！': 'One step closer to your next animal friend!',
  '视频未播放完毕，暂未加速': 'Finish the ad to boost progress',
  '视频未播放完毕，暂未开启': 'Finish the ad to open the chest',
  '本关百宝箱已开启过啦': 'Chest already opened this level',
  '本关提示奖励已领取过啦': 'Hint bonus already claimed this level',
  '已补充 2 次提示！': '+2 Hints added!',
  '视频未播放完毕，暂未获得提示': 'Finish the ad to claim hints',
  '已领完所有星级宝箱，太棒啦！': 'All star chests claimed — amazing!',
  '已领完所有星级宝箱！': 'All star chests claimed!',
  '视频未播放完毕': 'Ad not finished',
  '视频未播放完毕，暂未摆放': 'Finish the ad to place a piece',
  '已增加 30 秒，继续挑战！': '+30 seconds added — go for it!',
  '视频未播放完毕，暂未复活': 'Finish the ad to continue',
  '已补充 2 颗红心，继续精准挑战！': '+2 Hearts restored — keep going!',
  '已获得 2 次提示，继续加油！': '+2 Hints added — you got this!',
  '看完视频才能获得奖励哦': 'Watch the full ad to claim your reward',

  // 7-Day Check-in
  '🎁 七日签到豪礼': '🎁 7-Day Daily Rewards',
  '今日可领': 'Claim Today',
  '📺 看视频开百宝箱': '📺 Ad: Open Chest',
  '📺 看视频 +2次提示': '📺 Watch Ad: +2 Hints',
  '💡 提示不足': '💡 Out of Hints',
  '遇到难解的瓶颈啦？别着急': 'Hit a tricky spot? No worries!',
  '自己再想想': 'Keep Thinking',
  '知道了，自己拼': 'Got it, Play On',
  '每日签到也可领取免费提示哦': 'Claim daily check-in for free hints!',
  '每过几关或每日签到都会自动补充提示！': 'Clear levels or check in daily for free hints!',
  '次日豪礼': 'BONUS',
  '终极大奖': 'Grand Prize',
  '👑 第 7 天终极大奖 ✓': '👑 Day 7 Grand Prize ✓',
  '👑 第 7 天终极大奖': '👑 Day 7 Grand Prize',
  '📺 看视频双倍领取': '📺 Watch Ad: 2× Reward',
  '直接领取今日奖励': 'Claim Daily Reward',
  '💡 提示×1': '💡 Hint ×1',
  '提示 +1': 'Hints +1',
  '亲密度 +3、提示 +2': 'Bond +3, Hints +2',
  '💡 提示×2': '💡 Hints ×2',
  '提示 +2': 'Hints +2',
  '⚡开局 💡×1': '⚡Start 💡×1',
  '闪电开局 +1、提示 +1': 'Flash Start +1, Hint +1',
  '🐾 亲密+4': '🐾 Bond +4',
  '伙伴亲密度 +4': 'Friendship +4',
  '💡 提示×3': '💡 Hints ×3',
  '提示 +3': 'Hints +3',
  '🐾 亲密度+6 · 💡 提示×3': '🐾 Bond +6 · 💡 Hints ×3',
  '亲密度 +6、提示 +3': 'Bond +6, Hints +3',
  '视频未播放完毕，暂未双倍领取': 'Finish the ad to double your reward',

  // Daily Challenge
  '天连续': 'Day Streak',
  '联手用时': 'Team Time',
  '用时': 'Time',
  '挑战完成': 'Daily Cleared!',
  '明天 0 点上新题': 'New puzzle at midnight',
  ' · 明天 0 点上新题': ' · New puzzle tomorrow',
  '分享战绩': 'Share Score',
  '今日挑战已完成': 'Today\'s Puzzle Cleared',
  '明天再来，0 点会有新的一题': 'Come back tomorrow for a fresh puzzle!',
  '全国同一题': 'Global Daily Board',
  '用时已暂停，点继续后再计': 'Timer paused — tap Resume to continue',
  '准备好了吗？': 'Ready to Play?',
  '今天全国同一题': 'Same daily puzzle for everyone',
  '点 开始挑战 后才开始计时，成绩只看用时': 'Timer starts when you tap Start',
  '框出矩形：面积 = 框内数字': 'Drag boxes: Area = Number',
  '今日棋盘较大 · 建议先练第 1 关': 'Large board today · Try Level 1 first',
  '先练第 1 关热身': 'Warm Up: Level 1',
  '先随便玩玩': 'Play Classic First',
  '点 开始挑战 后计时，点提示看解法': 'Timer starts on tap · Use hints anytime',
  '今天全国同一题，来比比谁更快': 'Everyone gets the same puzzle today!',
  '跟着虚线框画出第一块，不会可点下方提示': 'Trace the dashed box to start, or tap Hint',
  '需要联网校准时间后再领取': 'Connect to sync daily clock first',

  // Guide
  '向右下拖拽': 'Drag down-right',
  '向右拖拽': 'Drag right',
  '向下拖拽': 'Drag down',
  '向左下拖拽': 'Drag down-left',
  '向左拖拽': 'Drag left',
  '向右上拖拽': 'Drag up-right',
  '向上拖拽': 'Drag up',
  '向左上拖拽': 'Drag up-left',
  '拖动': 'Drag',
  '按住拖动圈出这块': 'Hold & drag to draw this block',

  // Misc Platform Fallbacks
  '请在手机微信真机中体验游戏圈': 'Available on WeChat mobile',
  '请在手机微信真机中查看图鉴攻略': 'Available on WeChat mobile',
  '请在微信中分享': 'Sharing is available in WeChat',
  '请在微信中点击头像授权': 'Avatar sync is available in WeChat',
  '当前微信版本不支持头像授权': 'Avatar sync unavailable here'
};

var WEEKDAYS = {
  '周日': 'Sun', '周一': 'Mon', '周二': 'Tue', '周三': 'Wed',
  '周四': 'Thu', '周五': 'Fri', '周六': 'Sat'
};

var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function animalEn(cn) {
  return EXACT[cn] || cn;
}

function formatDateEn(m, d, wd) {
  var mo = MONTHS[(parseInt(m, 10) - 1)] || (m + '/');
  var base = mo + ' ' + parseInt(d, 10);
  if (wd && WEEKDAYS[wd]) return base + ' · ' + WEEKDAYS[wd];
  return base;
}

function translateDurationPart(s) {
  var out = s;
  out = out.replace(/(\d+)\s*小时\s*(\d+)\s*分\s*(\d+)\s*秒/g, '$1h $2m $3s');
  out = out.replace(/(\d+)\s*小时\s*(\d+)\s*分/g, '$1h $2m');
  out = out.replace(/(\d+)\s*分\s*(\d+)\s*秒/g, '$1m $2s');
  out = out.replace(/(\d+)\s*分/g, '$1m');
  out = out.replace(/(\d+)\s*秒/g, '$1s');
  return out;
}

function translateRollcall(str) {
  var m;
  if (str === '伙伴所在的块是最大的') return 'Buddy in the largest block';
  if (str === '伙伴块最大，且没有别的动物') return 'Buddy alone in largest block';
  if ((m = /^伙伴所在的块正好 (\d+) 格$/.exec(str))) return 'Buddy\'s block = ' + m[1] + ' cells';
  if ((m = /^伙伴和(.+?)在同一块$/.exec(str))) return 'Buddy & ' + animalEn(m[1]) + ' together';
  if ((m = /^伙伴和(.+?)同块，(.+?)不在这块$/.exec(str))) return 'Buddy & ' + animalEn(m[1]) + ' together; no ' + animalEn(m[2]);
  if ((m = /^伙伴块正好 (\d+) 格，(.+?)不在这块$/.exec(str))) return 'Buddy = ' + m[1] + ' cells; no ' + animalEn(m[2]);
  if ((m = /^把 2 只(.+?)框在同一块$/.exec(str))) return 'Put both ' + animalEn(m[1]) + 's together';
  if ((m = /^所有(.+?)都在同一块$/.exec(str))) return 'Put all ' + animalEn(m[1]) + 's together';
  if ((m = /^(.+?)所在的块正好 (\d+) 格$/.exec(str))) return animalEn(m[1]) + '\'s block = ' + m[2] + ' cells';
  if ((m = /^(.+?)所在的块是正方形$/.exec(str))) return animalEn(m[1]) + '\'s block is a square';
  if ((m = /^(.+?)所在的块是长条$/.exec(str))) return animalEn(m[1]) + '\'s block is a strip';
  if ((m = /^(.+?)和(.+?)不在同一块$/.exec(str))) return 'Keep ' + animalEn(m[1]) + ' & ' + animalEn(m[2]) + ' apart';
  if ((m = /^(.+?)和(.+?)在同一块$/.exec(str))) return animalEn(m[1]) + ' & ' + animalEn(m[2]) + ' together';
  if ((m = /^每只(.+?)各在不同的块$/.exec(str))) return 'Each ' + animalEn(m[1]) + ' in its own block';
  if ((m = /^(.+?)和(.+?)同块，且是正方形$/.exec(str))) return animalEn(m[1]) + ' & ' + animalEn(m[2]) + ' in a square';
  if ((m = /^(.+?)和(.+?)同块，且正好 (\d+) 格$/.exec(str))) return animalEn(m[1]) + ' & ' + animalEn(m[2]) + ' in ' + m[3] + ' cells';
  if ((m = /^两只(.+?)同块，(.+?)单独一块$/.exec(str))) return '2 ' + animalEn(m[1]) + 's together; ' + animalEn(m[2]) + ' alone';
  if ((m = /^两只(.+?)同块，且是长条$/.exec(str))) return '2 ' + animalEn(m[1]) + 's in a strip';
  if ((m = /^(.+?)和(.+?)分开，(.+?)块是正方形$/.exec(str))) return animalEn(m[1]) + ' & ' + animalEn(m[2]) + ' apart; ' + animalEn(m[1]) + ' square';
  if ((m = /^(.+?)块是正方形，(.+?)块是长条$/.exec(str))) return animalEn(m[1]) + ' square; ' + animalEn(m[2]) + ' strip';
  if ((m = /^(.+?)和(.+?)同块，两只(.+?)也同块$/.exec(str))) return animalEn(m[1]) + '&' + animalEn(m[2]) + ' together; 2 ' + animalEn(m[3]) + 's too';
  return null;
}

function translateSingleSegment(str) {
  if (!str || !/[\u4e00-\u9fff]/.test(str)) return str;
  if (Object.prototype.hasOwnProperty.call(EXACT, str)) return EXACT[str];

  var rc = translateRollcall(str);
  if (rc) return rc;

  var m;

  // Combo floating banners (js/core/scoring.js)
  if ((m = /^连击\s*[×xX](\d+)$/.exec(str))) return 'Combo ×' + m[1];
  if ((m = /^漂亮\s*[×xX](\d+)$/.exec(str))) return 'Nice ×' + m[1];
  if ((m = /^超棒\s*[×xX](\d+)$/.exec(str))) return 'Great ×' + m[1];
  if ((m = /^神速\s*[×xX](\d+)$/.exec(str))) return 'Blazing ×' + m[1];
  if ((m = /^按住拖到上方数字\s*(\d+)$/.exec(str))) return 'Drag up onto ' + m[1];
  if ((m = /^今日提示\s*(\d+)$/.exec(str))) return 'Hints: ' + m[1];
  if ((m = /^每日免费\s*(\d+)\s*次，每过\s*(\d+)\s*关\s*\+(\d+)$/.exec(str))) {
    return m[1] + ' free daily · +' + m[3] + ' every ' + m[2] + ' levels';
  }
  if ((m = /^最多可存\s*(\d+)\s*次$/.exec(str))) return 'Holds up to ' + m[1] + ' hints';
  if ((m = /^每过\s*(\d+)\s*关也会送\s*(\d+)\s*次提示$/.exec(str))) {
    return 'Earn +' + m[2] + ' hint every ' + m[1] + ' levels';
  }
  if ((m = /^提示\+(\d+)\(溢出\+(\d+)存入提示银行\)$/.exec(str))) {
    return 'Hints +' + m[1] + ' (+' + m[2] + ' banked)';
  }

  // Date formats: "12月19日" or "12月19日 周六"
  if ((m = /^(\d{1,2})月(\d{1,2})日(?:\s+(周[日一二三四五六]))?$/.exec(str))) {
    return formatDateEn(m[1], m[2], m[3]);
  }
  // Level / Chapter / Day / Piece labels
  if ((m = /^第\s*(\d+)\s*关$/.exec(str))) return 'Level ' + m[1];
  if ((m = /^第\s*(\d+)\s*章$/.exec(str))) return 'Chapter ' + m[1];
  if ((m = /^第\s*(\d+)\s*天$/.exec(str))) return 'Day ' + m[1];
  if ((m = /^异形第\s*(\d+)\s*关$/.exec(str))) return 'Poly #' + m[1];
  if ((m = /^异形拼块第\s*(\d+)\s*关$/.exec(str))) return 'Poly Level ' + m[1];
  if ((m = /^拼块\s*(\d+)\s*\/\s*(\d+)$/.exec(str))) return 'Poly ' + m[1] + '/' + m[2];
  if ((m = /^拼块\s*(\d+)$/.exec(str))) return 'Piece ' + m[1];
  if ((m = /^(\d+)\s*格\s*✓$/.exec(str))) return m[1] + ' cells ✓';
  if ((m = /^(\d+)\s*格$/.exec(str))) return m[1] + ' cells';
  if ((m = /^(\d+)\s*格\s*·\s*松手验证$/.exec(str))) return m[1] + ' cells · Release';
  if ((m = /^(\d+)\s*格\s*·\s*(.+)$/.exec(str))) return m[1] + ' · ' + translateText(m[2]);
  if (str === '格 · 松手验证') return 'cells · Release';

  // HUD counters
  if ((m = /^限时\s+(\d+:\d+)$/.exec(str))) return 'Time ' + m[1];
  if ((m = /^红心\s+(\d+\/\d+)$/.exec(str))) return '♥ ' + m[1];
  if ((m = /^失误\s*(\d+)$/.exec(str))) return 'Mistakes ' + m[1];
  if ((m = /^用时\s+(.+)$/.exec(str))) return 'Time ' + translateDurationPart(m[1]);
  if ((m = /^已用时\s+(.+)$/.exec(str))) return 'Elapsed ' + translateDurationPart(m[1]);
  if ((m = /^最佳成绩\s+(.+)$/.exec(str))) return 'Best ' + translateDurationPart(m[1]);
  if ((m = /^连续\s*(\d+)\s*天$/.exec(str))) return m[1] + '-day streak';
  if ((m = /^最长连续\s*(\d+)\s*天$/.exec(str))) return 'Best streak ' + m[1] + 'd';
  if ((m = /^本章\s+(\d+\s*\/\s*\d+)$/.exec(str))) return 'Chapter ' + m[1];
  if ((m = /^库存\s*(\d+\s*\/\s*\d+)$/.exec(str))) return 'Hints ' + m[1];
  if ((m = /^已收集\s*(\d+\s*\/\s*\d+)$/.exec(str))) return 'Collected ' + m[1];
  if ((m = /^闪光\s*(\d+\/\d+)$/.exec(str))) return 'Shiny ' + m[1];
  if ((m = /^图鉴\s*(\d+\/\d+)$/.exec(str))) return 'Atlas ' + m[1];
  if ((m = /^每\s*(\d+)\s*关结识一位$/.exec(str))) return '1 new friend every ' + m[1] + ' levels';
  if (str === '全部集齐') return 'All Collected';
  if ((m = /^提示\s*\+(\d+)$/.exec(str))) return 'Hints +' + m[1];
  if ((m = /^再过\s*(\d+)\s*关\s*\+(\d+)$/.exec(str))) return m[1] + ' more → +' + m[2];
  if ((m = /^再通关\s*(\d+)\s*关，解锁下一位伙伴$/.exec(str))) return 'Clear ' + m[1] + ' more to unlock next friend';
  if ((m = /^第\s*(\d+)\s*关结识$/.exec(str))) return 'Met at Lv.' + m[1];
  if ((m = /^通关\s*(\d+)\s*关解锁$/.exec(str))) return 'Clear ' + m[1] + ' levels';
  if ((m = /^陪你通关\s*(\d+)\s*关$/.exec(str))) return 'Cleared ' + m[1] + ' levels with you';
  if ((m = /^出场\s*(\d+)\s*次$/.exec(str))) return 'Appeared ' + m[1] + ' times';
  if ((m = /^(\d{1,2})月(\d{1,2})日\s*相遇$/.exec(str))) return 'Met ' + formatDateEn(m[1], m[2]);
  if ((m = /^(.+?)\s*相遇$/.exec(str))) return 'Met ' + translateText(m[1]);
  if ((m = /^(.+?)\s*来陪你闯关啦$/.exec(str))) return animalEn(m[1]) + ' joined your journey!';
  if ((m = /^(.+?)\s*成为你的伙伴啦$/.exec(str))) return animalEn(m[1]) + ' is now your buddy!';
  if ((m = /^发现闪光(.+?)！?$/.exec(str))) return 'Found Shiny ' + animalEn(m[1]) + '!';
  if ((m = /^闪光已收集\s*·\s*(.+)$/.exec(str))) return 'Shiny unlocked · ' + translateText(m[1]);
  if (str === '你的伙伴') return 'Your Buddy';

  // Settlement & Progress
  if ((m = /^🐾\s*下一位神秘伙伴\s*\(([^)]+)\)$/.exec(str))) return '🐾 Next Friend (' + m[1] + ')';
  if ((m = /^⭐\s*豪华星级宝箱\s*\(([^)]+)\)$/.exec(str))) return '⭐ Star Chest (' + m[1] + ')';
  if ((m = /^集满\s*(\d+)\s*颗星即可开启！?$/.exec(str))) return 'Collect ' + m[1] + ' stars to open!';
  if ((m = /^已连过\s*(\d+)\s*关$/.exec(str))) return m[1] + ' levels cleared';
  if (str === '继续玩收下新伙伴') return 'Keep playing for a new friend';
  if (str === '小动物们来庆祝啦') return 'The animals are celebrating!';
  if (str === '已完成') return 'Done';
  if (str === '每天一题，全国同题') return '1 global puzzle daily';
  if (str === '点继续后再计') return 'Resumes on tap';
  if ((m = /^今日\s+(\d+×\d+)(?:\s*·\s*(简单|中等|困难|进阶|挑战|Easy|Medium|Hard|Pro))?\s*棋盘较大(?:\s*·\s*建议先热身)?$/.exec(str))) {
    var dTag = m[2] ? (' · ' + (EXACT[m[2]] || m[2])) : '';
    return 'Large ' + m[1] + dTag + ' board today';
  }
  if (str === '建议先热身') return 'Warm up first';

  // Guide & Hints
  if ((m = /^按住数字\s*(\d+)\s*(向[上下左右]{1,2}拖拽)?，框出\s*(\d+×\d+)\s*矩形$/.exec(str))) {
    var dirMap = {
      '向右下拖拽': 'down-right',
      '向右拖拽': 'right',
      '向下拖拽': 'down',
      '向左下拖拽': 'down-left',
      '向左拖拽': 'left',
      '向右上拖拽': 'up-right',
      '向上拖拽': 'up',
      '向左上拖拽': 'up-left'
    };
    var dirEn = m[2] && dirMap[m[2]] ? (' ' + dirMap[m[2]]) : '';
    return 'Hold ' + m[1] + ', drag' + dirEn + ' for ' + m[3];
  }
  if ((m = /^拖动框出含数字\s*(\d+)\s*的\s*(\d+×\d+)\s*矩形$/.exec(str))) return 'Drag a ' + m[2] + ' box around ' + m[1];
  if ((m = /^把这块转好，盖住数字\s*(\d+)$/.exec(str))) return 'Rotate this piece to cover ' + m[1];
  if ((m = /^数字等于格数，每块只盖一个。把这块转好，盖住数字\s*(\d+)$/.exec(str))) return 'Match the number! Rotate & place over ' + m[1];
  if ((m = /^💡\s*我的提示（(\d+\s*\/\s*\d+)）$/.exec(str))) return '💡 My Hints (' + m[1] + ')';
  if ((m = /^提示已满\s*(\d+)$/.exec(str))) return 'Hints full (' + m[1] + ')';
  if ((m = /^当前提示储备已满（上限\s*(\d+)\s*次）$/.exec(str))) return 'Hints full (max ' + m[1] + ')';
  if ((m = /^每天可免费领\s*(\d+)\s*次$/.exec(str))) return m[1] + ' free hint daily';
  if ((m = /^看视频领\s*(\d+)\s*次提示$/.exec(str))) return 'Watch Ad: +' + m[1] + ' Hint';
  if ((m = /^已领取\s*(\d+)\s*次提示$/.exec(str))) return 'Claimed +' + m[1] + ' hint';
  if ((m = /^获得\s*(\d+)\s*次提示$/.exec(str))) return 'Got +' + m[1] + ' hint';
  if ((m = /^已领取提示\s*\+(\d+)$/.exec(str))) return 'Got +' + m[1] + ' hint!';
  if ((m = /^每过\s*(\d+)\s*关(?:也会)?自动补充\s*(\d+)\s*次(?:，最多存\s*(\d+)\s*次)?$/.exec(str))) {
    return m[3]
      ? ('+' + m[2] + ' hint every ' + m[1] + ' levels (cap ' + m[3] + ')')
      : ('+' + m[2] + ' hint every ' + m[1] + ' levels');
  }
  if ((m = /^提示银行的\s*(\d+)\s*次提示已自动补满$/.exec(str))) return m[1] + ' banked hint(s) refilled!';

  // Check-in dynamic lines
  if ((m = /^今日可领第\s*(\d+)\s*天奖励$/.exec(str))) return 'Claim Day ' + m[1] + ' reward!';
  if (str === '明日登录更丰厚！') return 'Bigger bonus tomorrow!';
  if ((m = /^今日已签到！明天回来领第\s*(\d+)\s*天奖励$/.exec(str))) return 'Claimed! Return tomorrow for Day ' + m[1];
  if ((m = /^🎁\s*第\s*(\d+)\s*天签到成功：(.+)$/.exec(str))) return '🎁 Day ' + m[1] + ' claimed: ' + translateText(m[2]);
  if ((m = /^🎉\s*双倍签到成功！已领第\s*(\d+)\s*天双倍好礼$/.exec(str))) return '🎉 2× Day ' + m[1] + ' reward claimed!';

  // Daily streak toasts
  if ((m = /^连续\s*(\d+)\s*天打卡$/.exec(str))) return m[1] + '-day streak';
  if (str === '提示已满，奖励先存着') return 'Hints full — bonus banked';
  if ((m = /^再坚持\s*(\d+)\s*天，送\s*(\d+)\s*次提示$/.exec(str))) return m[1] + ' more days for +' + m[2] + ' hints';

  // Owl dynamic hints
  if ((m = /^🦉\s*猫头鹰提示：数字是\s*(\d+)，当前框了\s*(\d+)\s*格哦$/.exec(str))) {
    return '🦉 Owl: Number is ' + m[1] + ', box has ' + m[2] + ' cells';
  }
  if ((m = /^🦉\s*猫头鹰：注意「(.+?)」规则哦$/.exec(str))) {
    return '🦉 Owl: Check the "' + translateText(m[1]) + '" rule!';
  }

  // Special / Scene / Unlock toasts
  if ((m = /^特别关$/.exec(str))) return 'Special';
  if ((m = /^场景$/.exec(str))) return 'World';
  if ((m = /^新场景$/.exec(str))) return 'New World';
  if ((m = /^新难度\s+(.+)$/.exec(str))) return 'New Tier: ' + translateText(m[1]);
  if ((m = /^(\d+)\s*秒$/.exec(str))) return m[1] + 's';
  if ((m = /^(\d+)\s*颗红心$/.exec(str))) return m[1] + ' Hearts';
  if ((m = /^动物图鉴开放啦：已结识\s*(\d+)\s*位小伙伴$/.exec(str))) return 'Animal Atlas open! ' + m[1] + ' friends met';
  if ((m = /^动物图鉴新增\s*(\d+)\s*位小伙伴，继续闯关去结识它们吧$/.exec(str))) return m[1] + ' new friends added to Atlas!';
  if ((m = /^已获得\s*(.+?)、守护盾\+(\d+)、亲密度\+(\d+)！?$/.exec(str))) {
    return 'Got ' + translateText(m[1]) + ', Shield +' + m[2] + ', Bond +' + m[3] + '!';
  }

  // Fallback duration / inline fragments
  var partial = translateDurationPart(str);
  partial = partial
    .replace(/第\s*(\d+)\s*关/g, 'Level $1')
    .replace(/第\s*(\d+)\s*章/g, 'Ch.$1')
    .replace(/第\s*(\d+)\s*天/g, 'Day $1')
    .replace(/(\d{1,2})月(\d{1,2})日/g, function (_a, mo, da) { return formatDateEn(mo, da); })
    .replace(/周[日一二三四五六]/g, function (wd) { return WEEKDAYS[wd] || wd; })
    .replace(/每日挑战/g, 'Daily Puzzle')
    .replace(/今日挑战/g, 'Daily Puzzle')
    .replace(/动物方格/g, 'Animal Squares')
    .replace(/提示/g, 'Hints')
    .replace(/亲密度/g, 'Bond')
    .replace(/关/g, ' Lv')
    .replace(/天/g, 'd')
    .replace(/次/g, '×');

  return partial;
}

function translateText(text) {
  if (text == null) return '';
  var s = String(text);
  if (!/[\u4e00-\u9fff]/.test(s)) return s;
  if (Object.prototype.hasOwnProperty.call(EXACT, s)) return EXACT[s];

  // Handle multi-line strings line-by-line
  if (s.indexOf('\n') >= 0) {
    return s.split('\n').map(translateText).join('\n');
  }

  // Try whole-string pattern match first
  var direct = translateSingleSegment(s);
  if (!/[\u4e00-\u9fff]/.test(direct)) return direct;

  // Handle composite ' · ' separated labels (very common across Animal Squares HUD & cards)
  if (s.indexOf(' · ') >= 0) {
    var parts = s.split(' · ');
    var mapped = [];
    for (var i = 0; i < parts.length; i++) {
      mapped.push(translateSingleSegment(parts[i]));
    }
    return mapped.join(' · ');
  }

  return direct;
}

module.exports = {
  EXACT: EXACT,
  translateText: translateText
};

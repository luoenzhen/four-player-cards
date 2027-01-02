// 英文。EXACT 是整句对照，PATTERNS 是带数字、带牌名的句子。@0–@3 是座位，#s 这类是花色图案，原样留着。
const words = {
  // 页面
  四人牌桌: 'Four-Player Table', '选一种玩法就开打，另外三家是电脑。': 'Pick a game and start. The computer plays the other three seats.',
  输入房号加入: 'Join with a room code', '开房间，叫朋友来': 'Open a room for friends', 进度只存在这个浏览器里: 'Progress is saved in this browser only',
  换上自己的照片: 'Use your own photos', 洗得有多乱: 'How random is the shuffle', 规则: 'Rules', 设置: 'Settings', 房号: 'Room code', 离开房间: 'Leave room', 把链接发给朋友: 'Send friends the link',
  '换头像、把照片印到牌上': 'Change your picture or put photos on the cards', 等房主开始: 'Waiting for the host to start', 看上一轮: 'Last trick', 离开牌桌: 'Leave table', 从第几张切: 'Cut at card',
  扑克: 'Card games', '麻将，按地方分': 'Mahjong, by region', 麻将: 'Mahjong', 电脑: 'Computer', 客人: 'Guest', 托管: 'autoplay', 掉线: 'offline', 房主: 'Host', 坐这里: 'Sit here', 等人来坐: 'Open seat',
  '南和北': 'South and North', '东和西': 'East and West', '南北一队': 'South and North, partners', '东西一队': 'East and West, partners', 开始: 'Start',
  '你的页面要一直开着，关掉牌局就散了。发牌和记分都在你的浏览器里。': 'Keep this page open: the game ends if you close it. Dealing and scoring happen in your browser.',
  '发牌和记分都在房主的浏览器里，和信得过的朋友玩。': 'Dealing and scoring happen in the host’s browser, so play with people you trust.',
  邀请链接: 'Invite link', 关闭: 'Close', '邀请链接复制好了，发给朋友就行': 'Invite link copied. Send it to your friends',
  你的名字: 'Your name', 加入: 'Join', 开房间: 'Open a room', 加入房间: 'Join a room', 算了: 'Cancel', 先写个名字: 'Enter a name first', '房号是 5 位字母和数字': 'A room code is 5 letters and digits', 正在连: 'Connecting', 再试一次: 'Try again',
  '出了点问题，这一局作废，进度没有丢': 'Something went wrong. This hand is void, but your progress is safe', '房主那边的版本不一样，两边都刷新一下再来': 'The host has a different version. Both refresh the page and try again',
  这个房间坐满了: 'This room is full', 你在另一个窗口进了这个房间: 'You joined this room in another window', 房主关了房间: 'The host closed the room', '断线了，正在重连': 'Connection lost, reconnecting', 连回来了: 'Reconnected', 和房主断开了: 'Lost the connection to the host',
  '联机组件没有载入，检查网络后再试': 'Online play did not load. Check your connection and try again', '没有这个房间，核对一下房号，或者房主已经关了': 'No such room. Check the code, or the host may have closed it', 这个浏览器不支持联机: 'This browser does not support online play',
  '连不上牵线的服务器，检查网络后再试': 'Can’t reach the matchmaking server. Check your connection and try again', '牵线的服务器出了问题，过一会儿再试': 'The matchmaking server has a problem. Try again shortly', '两边的网络连不通，换个网络再试': 'The two networks can’t reach each other. Try another network', '没连上，再试一次': 'Could not connect. Try again',
  // 结算
  座位: 'Seat', 这一局: 'This hand', 总分: 'Total', 我方: 'Your side', 对方: 'Opponents', 一分没抓到: 'No points captured', 闲家抓的分: 'Points captured by defenders', 底牌: 'Bottom cards', 闲家抓分: 'Defenders’ points', 你的分怎么来的: 'Where your points came from',
  验一下这副牌: 'Check this shuffle', 等房主开下一局: 'Waiting for the host to deal the next hand', 回房间: 'Back to room', 回大厅: 'Back to lobby', 再来一场: 'Play again', 下一局: 'Next hand',
  新拆的牌: 'Factory order', 手洗一次: 'One riffle by hand', 刚才这副牌: 'The deck you just played', 这个游戏的洗法: 'This game’s shuffle', '原来挨着、现在还挨着：': 'Neighbours that stayed together: ', 处: '', 重新洗一副: 'Shuffle again', 返回: 'Back',
  '每一竖条是一张牌，颜色从深到浅是它在新牌里的位置。连成一片就是没洗开，看不出规律才算洗匀。洗匀的牌平均也会有 2 处碰巧挨着。': 'Each stripe is one card or tile, shaded by its place in a new deck. Smooth bands mean it is badly mixed; no visible pattern means it is well mixed. Even a perfect shuffle leaves about 2 neighbours together by chance.',
  '随机数来自浏览器的加密级随机源；整副牌逐张随机交换，任何一种排列的机会都一样大。电脑打牌时不看别人的牌，也不看牌墙。': 'Random numbers come from the browser’s cryptographic source. Every position is swapped at random, so every possible order is equally likely. The computer players never look at your tiles or the wall.',
  '随机数来自浏览器的加密级随机源；整副牌逐张随机交换，任何一种排列的机会都一样大。不会为了多出炸弹而少洗，电脑出牌时也不看别人的牌。': 'Random numbers come from the browser’s cryptographic source. Every position is swapped at random, so every possible order is equally likely. The deck is never under-shuffled to create more bombs, and the computer players never look at your cards.',
  知道了: 'Got it', '各地各桌的算法常有出入，这里按上面写的算。': 'House rules vary from place to place. This game scores exactly as written above.',
  出牌快慢: 'Speed', 慢: 'Slow', 正常: 'Normal', 快: 'Fast', '搓牌、洗牌': 'Shuffling', 自己来: 'By hand', 跳过动画: 'Skip animation', 音效: 'Sound effects', 背景音乐: 'Background music', 轻: 'Soft', 适中: 'Medium', 响: 'Loud', 开: 'On', 关: 'Off', '托管，电脑替你打': 'Let the computer play for you', 语言: 'Language', 麻将桌: 'Mahjong table', 立体: '3D', 平面: 'Flat',
  清掉所有进度: 'Clear all progress', '进度清掉了，都从头打起': 'Progress cleared. Every game starts from the beginning', 好了: 'Done', '这台机器跑不动立体的桌子': 'This device can’t run the 3D table',
  剩下的主牌一起出: 'All remaining trumps',
  '没人管得上你的主牌了，可以一起出': 'Nobody can beat your trumps now. Play them all together',
  接着打上次没打完的这一局: 'Picking up your unfinished hand', '上次那一局接不上了，重新发牌': 'The last hand could not be restored, so here is a new deal',
  '上次意外退出了，接着打这一局。麻将桌先换成平面的，设置里可以换回来': 'The app closed unexpectedly, so your hand continues. The mahjong table is now flat. You can switch back in Settings', '上次意外退出了。麻将桌先换成平面的，设置里可以换回来': 'The app closed unexpectedly. The mahjong table is now flat. You can switch back in Settings',
  歇一歇: 'Take a break', 真该歇歇了: 'Time for a real break', '起来走两步，喝口水，看看远处。牌桌在这儿等你。': 'Get up, walk around, drink some water and look at something far away. The table will wait for you.',
  再玩一会儿: 'Play a bit more', 起来动一动: 'Take a break', '不歇了，接着打': 'Back to the game', 接着打: 'Back to the game', 歇好了: 'Well rested', 让电脑先替我打: 'Let the computer play for me', 连着玩多久提醒我歇歇: 'Remind me to take a break after', 每次歇多久: 'Break length',
  '站起来，在屋里走几步': 'Stand up and walk around', 喝几口水: 'Drink some water', 两个肩膀往后转十圈: 'Roll your shoulders back ten times', '脖子慢慢往左、往右各转一下': 'Turn your head slowly left, then right', '看看窗外远处，让眼睛歇一歇': 'Look out of the window to rest your eyes',
  打的: 'discarded', 补杠的: 'added to a kong',
  还没有上一轮: 'No previous trick yet', 上一轮: 'Last trick', '离开房间？': 'Leave the room?', '你的牌会交给电脑接着打。用同一个链接还能回来。': 'The computer will play your hand. You can come back with the same link.', '离开牌桌？': 'Leave the table?', '这一局还没打完，离开就作废。之前打到几级不受影响。': 'This hand isn’t finished and will not count if you leave. Earlier progress is kept.',
  '关掉房间？': 'Close the room?', '还有朋友在房间里，关了大家都会退出。': 'Friends are still here. Closing the room sends everyone out.', 离开: 'Leave', 关掉: 'Close room', 留下: 'Stay',
  // 照片
  '这个浏览器存不下了，照片只在这次有效': 'This browser is out of storage, so the photo lasts for this visit only', '这张图打不开，换一张 JPG 或 PNG': 'Can’t open that image. Try a JPG or PNG', 选照片: 'Choose photo', 头像: 'Your picture', '打牌时显示在你的座位上。': 'Shown at your seat during play.', 印到牌上: 'On the cards',
  '点一张人头牌，把脸换成你想要的人。这个房间用的是房主那副牌，你的牌面等你自己开桌时用。': 'Pick a face card and swap in any face you like. This room uses the host’s deck; yours is used when you host.', '点一张人头牌，把脸换成你想要的人。自己开房间时，朋友看到的也是这副牌。': 'Pick a face card and swap in any face you like. When you host a room, friends see this deck too.',
  '照片只存在这个浏览器里，不会上传。开房间时，头像和牌面会直接发给房间里的人。用别人的照片，先问一声。': 'Photos stay in this browser and are not uploaded. In a room, your picture and cards are sent straight to the people in it. Ask before using someone else’s photo.', 牌面全部还原: 'Reset all cards',
  '照片，拖动或用方向键把脸放进圈里': 'Photo. Drag it or use the arrow keys to place the face in the frame', 大小: 'Size', '只换脸，留着帽子': 'Face only, keep the hat', '只换脸，留着王冠': 'Face only, keep the crown', '只换脸，留着衣服': 'Face only, keep the outfit', 整幅照片: 'Whole photo', 印刷效果: 'Printed look', 原样: 'As is', 只这一张: 'Just this card', 两张怪都换: 'Both jokers', 拿掉照片: 'Remove photo', 换一张照片: 'Another photo', 用这张: 'Use this', '拖动照片，把脸放进圈里。': 'Drag the photo to place the face in the frame.',
  // 座位、花色
  你: 'You', 下家: 'Right', 对家: 'Across', 上家: 'Left', 东: 'E', 南: 'S', 西: 'W', 北: 'N', 黑桃: 'Spades', 红桃: 'Hearts', 梅花: 'Clubs', 方块: 'Diamonds', 小怪: 'Small Joker', 大怪: 'Big Joker', 牌背: 'Face-down card', 扣着的牌: 'Face-down tile',
  // 扑克桌
  '用手搓一搓也行，每搓一下都会重新洗': 'You can also swirl them by hand. Every swirl shuffles again', 再搓一遍: 'Shuffle again', '收拢，切牌': 'Gather and cut', '切牌：上面一叠会换到下面': 'Cut: the top part goes to the bottom', '切好了，发牌': 'Cut here and deal', 我方打: 'Your level', 对方打: 'Their level', 逢人配: 'Wild card', 将牌: 'Level card',
  '叫分，分高的当地主': 'Bid. The highest bidder is the landlord', 不叫: 'Pass', '都不叫，重新洗牌': 'Nobody bid. Shuffling again', 地主的底牌: 'Landlord’s cards', 地主: 'Landlord', 农民: 'Farmer', 叫分: 'Bid', 头游: '1st out', 二游: '2nd out', 三游: '3rd out', 末游: 'Last', 过: 'Pass', 不要: 'Pass', 要不起: 'Can’t beat it', 你先出: 'You lead', 没有压得住的牌: 'Nothing in your hand beats this',
  '两张大怪都在进贡的一方，抗贡': 'The paying side holds both Big Jokers, so no tribute', 还这张: 'Return this', 出牌: 'Play', 提示: 'Hint', 理牌: 'Sort', 先选牌: 'Select cards first', 这几张不能一起出: 'Those cards can’t be played together', 压不住桌上的牌: 'That doesn’t beat the cards on the table', 这几张不成牌型: 'That isn’t a valid combination', 领出要出同一门的牌: 'Lead cards of one suit only', '选一张 10 以下的牌': 'Choose a card of 10 or lower', 扣底: 'Bury',
  '打过 A，赢了整场': 'Past the ace. You win the match', '对方打过 A，赢了整场': 'Opponents got past the ace and win the match', '打平，不升级': 'Draw, no level change', '赢了，还停在 A': 'You won, but stay on A', '对方赢了，还停在 A': 'Opponents won, but stay on A', '赢了，拿到坐庄': 'You won and take the deal', 对方拿到坐庄: 'Opponents take the deal',
  '打 A 要自己坐庄，搭档不能是末游，才算过': 'To pass A you must hold the deal and your partner must not finish last', 可是搭档被关住了: 'but their partner was shut in', 主牌: 'Trumps', 还没亮: 'not declared', 无主: 'No trump', 庄家: 'Dealer', 庄: 'dealer', '要不要反主？': 'Overturn the trump suit?', '没人亮主，你要亮吗？': 'Nobody has declared. Will you?', 不反: 'No', 不亮: 'No', '没人亮主，翻底牌定主': 'Nobody declared, so the bottom cards decide', 
  主牌毙: 'Trumped', 垫牌: 'Discards', 压住: 'Beats it', 跟牌: 'Follows', '这手牌两套规则说法不一样，换一手出': 'Two rule checks disagree about these cards. Play something else', '这几手不相连，算甩牌：每一手都没人压得住才行，不然只出最小的一手。要甩就再点一次': 'These don’t connect, so this is a throw: it only works if nobody can beat any part, otherwise just the smallest part is played. Tap again to throw',
  '甩牌失败：有人压得住，只能出小的': 'Throw failed: someone can beat it, so only the smallest part is played', '甩牌失败，只能出其中小的': 'Throw failed. Only the smallest part is played', 甩牌: 'Throw', 上台了: 'You take the deal', 对方上台: 'Opponents take the deal',
  单张: 'Single', 对子: 'Pair', 三张: 'Triple', 三带二: 'Full house', 顺子: 'Straight', 三连对: 'Three pairs in a row', 钢板: 'Two triples in a row', 炸弹: 'Bomb', 同花顺: 'Straight flush', 天王炸: 'Joker bomb', 连对: 'Pairs in a row', 飞机: 'Triples in a row', 飞机带对: 'Triples in a row with pairs', 同花: 'Flush', 四带一: 'Four plus one', 五根: 'Five of a kind', 葫芦: 'Full house',
  // 扑克大厅
  四十分: 'Forty Points', 八十分: 'Eighty Points', 大怪路子: 'Da Guai Lu Zi', 斗地主: 'Dou Dizhu', 掼蛋: 'Guandan',
  '抓 5、10、K，抓满 40 分就上台。': 'Capture 5s, 10s and kings. 40 points wins the deal.', '升级，一副牌': 'Shengji, one deck', '对子连起来是拖拉机，抓满 80 分上台。': 'Runs of pairs are tractors. 80 points wins the deal.', '升级，两副牌': 'Shengji, two decks', '一次出一、二、三或五张，两家都走完才算赢。': 'Play 1, 2, 3 or 5 cards. Both partners must go out to win.', 两副牌: 'Two decks', '一个地主拿 33 张，三个农民联手。': 'One landlord with 33 cards against three farmers.', '两副牌，四人版': 'Two decks, four players', '红桃级牌逢人配，炸弹越大越响。': 'Heart level cards are wild, and bombs beat everything.',
  // 麻将大厅
  四川血战到底: 'Sichuan', 广东推倒胡: 'Guangdong', 上海敲麻: 'Shanghai', 哈尔滨麻将: 'Harbin', 国标麻将: 'Official (MCR)', 台湾十六张: 'Taiwan 16',
  '定缺一门，胡了一家接着打，刮风下雨现结。': 'Bloody Battle: void one suit and play on after a win until three have won.', '108 张，四川': '108 tiles', '不能吃，只能自摸，胡了还要摸四匹马。': 'No chows, win by self-draw only, then turn four horse tiles.', '136 张，广东': '136 tiles', '听牌要先敲，中发白也是花，花越多越值钱。': 'Knock before you win. Dragons count as flowers, and flowers pay.', '144 张，上海': '144 tiles', '开门才能听，听牌才能胡，听完看宝牌，夹胡翻倍。': 'Open, declare Ready, then peek at the treasure tile that wins on sight.', '112 张，哈尔滨': '112 tiles', '八十一种番，凑满 8 番才能和。': '81 scoring patterns. You need 8 points to win.', '144 张，比赛规则': '144 tiles, tournament rules', '每人十六张，凑五副，连庄拉庄越打越大。': '16 tiles each, five sets to win, and dealer streaks raise the stakes.', '144 张，台湾': '144 tiles',
  // 麻将桌
  万: 'Characters', 筒: 'Dots', 条: 'Bamboo', 圈风: 'Round', 东风圈: 'East', 南风圈: 'South', 西风圈: 'West', 北风圈: 'North', 掷骰定: 'dice decide', 砌牌: 'Build the wall', 补花: 'Flower', '定缺：选一门不要的，打完它才能胡': 'Void a suit: discard all of it before you can win', 敲: 'Knock', 吃: 'Chow', 碰: 'Pong', 杠: 'Kong', 胡: 'Hu!', 自摸: 'Self-draw', 摸马: 'Horses', 退税: 'Kong refund', 花猪: 'Kept void suit', 没听牌: 'Not ready', 只能自摸: 'self-draw only', '不够 8 番': 'under 8 points',
  敲了: 'knocked', 听了: 'ready', 听牌: 'Ready', 吃听: 'Chow, ready', 碰听: 'Pong, ready', 选一张听牌: 'Pick a tile to discard', '听牌，选一张打出去': 'Ready: choose a tile to discard', '不杠，打出去': 'No kong, discard', 宝牌: 'Treasure', 听牌才能看: 'hidden until ready', '宝牌见了三张，换宝': 'Three treasure tiles are out, so it changes', 夹胡: 'Middle Wait', 摸宝: 'Treasure Draw', 宝中宝: 'Double Treasure', 没听牌点炮: 'Discarder not ready', '底分 4': 'base 4', 已胡: 'won', 张没摸: 'left', 我的分: 'Score', 听: 'Waiting for', 打这张听: 'Then waiting for', 换这三张: 'Pass these three', 选同一门的三张: 'Choose three of one suit', 打出: 'Discard', 先选一张牌: 'Select a tile first', 选一张敲: 'Pick a tile to knock with', '不胡，打出去': 'Don’t win, discard',
  '牌摸完了，没人胡': 'The wall is empty and nobody won', 流局: 'Draw', 打满四圈: 'Four rounds complete', '四圈打完，看总分': 'All four rounds are done. Here are the totals', '牌摸完了，谁也没胡': 'The wall is empty and nobody won',
  牌摸完了: 'The wall is empty', 谁也没胡: 'nobody won',
  // 番
  平胡: 'Basic hand', 碰碰胡: 'All Pongs', 金钩钓: 'Golden Single Wait', 全带幺: 'Outside Hand', 七对: 'Seven Pairs', 将七对: 'Seven Pairs of 2-5-8', 将对: 'All Pongs of 2-5-8', 清一色: 'Full Flush', 断幺九: 'No Terminals', 根: 'Four of a kind', 杠上开花: 'Win on Kong Tile', 杠上炮: 'Win on Kong Discard', 抢杠胡: 'Robbing the Kong', 海底: 'Last Tile', 天胡: 'Heavenly Hand', 地胡: 'Earthly Hand', 人胡: 'Human Hand',
  门清: 'Concealed Hand', 混一色: 'Half Flush', 大吊车: 'Single Tile Wait', 清碰: 'Flush of Pongs', 无花果: 'No Flowers', 八花齐: 'All Eight Flowers', 花: 'Flowers', 鸡胡: 'Chicken Hand', 十三幺: 'Thirteen Orphans', 清七对: 'Flush of Pairs', 豪华七对: 'Deluxe Seven Pairs', 大四喜: 'Big Four Winds', 小四喜: 'Little Four Winds', 大三元: 'Big Three Dragons', 小三元: 'Little Three Dragons', 混幺九: 'Terminals and Honors', 清幺九: 'All Terminals', 字一色: 'All Honors', 混碰: 'Half Flush of Pongs', 中马: 'Horses hit',
  全求人: 'All Melded', 海底捞月: 'Last Tile from the Wall', 
  绿一色: 'All Green', 九莲宝灯: 'Nine Gates', 四杠: 'Four Kongs', 连七对: 'Seven Shifted Pairs', 四暗刻: 'Four Concealed Pungs', 一色双龙会: 'Pure Terminal Chows', 一色四同顺: 'Quadruple Chow', 一色四节高: 'Four Pure Shifted Pungs', 一色四步高: 'Four Pure Shifted Chows', 三杠: 'Three Kongs', 七星不靠: 'Greater Honors and Knitted Tiles', 全双刻: 'All Even Pungs', 一色三同顺: 'Pure Triple Chow', 一色三节高: 'Pure Shifted Pungs', 全大: 'Upper Tiles', 全中: 'Middle Tiles', 全小: 'Lower Tiles', 清龙: 'Pure Straight', 三色双龙会: 'Three-Suited Terminal Chows', 一色三步高: 'Pure Shifted Chows', 全带五: 'All Fives', 三同刻: 'Triple Pung', 三暗刻: 'Three Concealed Pungs', 全不靠: 'Lesser Honors and Knitted Tiles', 组合龙: 'Knitted Straight', 大于五: 'Upper Four', 小于五: 'Lower Four', 三风刻: 'Big Three Winds', 花龙: 'Mixed Straight', 推不倒: 'Reversible Tiles', 三色三同顺: 'Mixed Triple Chow', 三色三节高: 'Mixed Shifted Pungs', 无番和: 'Chicken Hand', 妙手回春: 'Last Tile Draw', 抢杠和: 'Robbing the Kong', 碰碰和: 'All Pungs', 三色三步高: 'Mixed Shifted Chows', 五门齐: 'All Types', 双暗杠: 'Two Concealed Kongs', 双箭刻: 'Two Dragon Pungs', 明暗杠: 'Melded and Concealed Kongs', 不求人: 'Fully Concealed Hand', 双明杠: 'Two Melded Kongs', 和绝张: 'Last of Its Kind', 箭刻: 'Dragon Pung', 圈风刻: 'Prevalent Wind', 门风刻: 'Seat Wind', 门前清: 'Concealed Hand', 平和: 'All Chows', 四归一: 'Tile Hog', 双同刻: 'Double Pung', 双暗刻: 'Two Concealed Pungs', 暗杠: 'Concealed Kong', 断幺: 'All Simples', 一般高: 'Pure Double Chow', 喜相逢: 'Mixed Double Chow', 连六: 'Short Straight', 老少副: 'Two Terminal Chows', 幺九刻: 'Pung of Terminals or Honors', 明杠: 'Melded Kong', 缺一门: 'One Voided Suit', 无字: 'No Honors', 边张: 'Edge Wait', 坎张: 'Closed Wait', 单钓将: 'Single Wait', 花牌: 'Flowers',
  五暗刻: 'Five Concealed Pungs', 不求: 'Fully Concealed', 半求: 'Half Melded', 全求: 'All Melded', 独听: 'Only One Wait', 抢杠: 'Robbing the Kong', 河底捞鱼: 'Last Discard', 没有台: 'No bonus', 八仙过海: 'Eight Immortals', 番: ' fan', 台: ' tai'
};
export const EXACT = new Map(Object.entries(words));
const NUM = '一二三四五六七八九';
const put = (s, e) => EXACT.set(s, e);
[...'万筒条'].forEach((u, s) => [...NUM].forEach((n, i) => put(n + u, `${i + 1} ${['Characters', 'Dots', 'Bamboo'][s]}`)));
// 单独一个“东南西北”是盘上的字母，其他地方是牌名
const HONOR = { 东: 'East', 南: 'South', 西: 'West', 北: 'North', 中: 'Red Dragon', 发: 'Green Dragon', 白: 'White Dragon', 春: 'Spring', 夏: 'Summer', 秋: 'Autumn', 冬: 'Winter', 梅: 'Plum', 兰: 'Orchid', 竹: 'Bamboo flower', 菊: 'Chrysanthemum' };
for (const [k, v] of Object.entries(HONOR)) if (!EXACT.has(k)) put(k, v);
const TILE = `[${NUM}][万筒条]|[东南西北中发白春夏秋冬梅兰竹菊]`;
const tile = (t, s) => HONOR[s] || t(s);
const re = (s) => new RegExp('^' + s.replace(/~T~/g, `(${TILE})`) + '$');
const many = (n, w, ws = w + 's') => `${n} ${Number(n) === 1 ? w : ws}`;

/** 手机上名牌窄，用短的说法。 */
export const SHORT = { 庄: 'D', 缺万: 'no Char', 缺筒: 'no Dots', 缺条: 'no Bam' };
export const PATTERNS = [
  [re('你已经连着玩了 (?:(\\d+) 小时)? ?(?:(\\d+) 分钟)?。'), (t, h, m) => `You have been playing for ${[h && many(h, 'hour'), m && many(m, 'minute')].filter(Boolean).join(' ')}.`],
  [re('(\\d+) 分钟'), '$1 min'],
  [re('一起出 (\\d+) 张'), 'Play all $1 together'],
  [re('(.+)，四人牌桌'), '$1, Four-Player Table'],
  [re('来打牌，房号 (.+)'), 'Join my game. Room code $1'],
  [re('(.+)（掉线，电脑先打）'), '$1 (offline, computer playing)'],
  [re('开始，(\\d) 个空位电脑打'), (t, n) => `Start, computer fills ${many(n, 'seat')}`],
  [re('(.+) 坐下接着打'), '$1 sat down to play'], [re('(.+) 进来了'), '$1 joined'], [re('(.+) 走了，电脑顶上'), '$1 left. The computer takes over'], [re('(.+) 掉线了，电脑先顶上'), '$1 lost connection. The computer takes over'],
  [re('打到：你们 (.+)，对方 (.+)'), 'Levels: you $1, opponents $2'], [re('你的总分：(.+)'), 'Your total: $1'],
  [re('(黑桃|红桃|梅花|方块) ?(10|[2-9JQKA])(，已换照片)?'), (t, s, r, p) => `${r} of ${t(s)}${p ? ', photo added' : ''}`], [re('(大怪|小怪)，已换照片'), '$1, photo added'], [re('四张 (.) 都换'), 'All four $1s'],
  // 出牌
  [re('出 (\\d+) 张'), (t, n) => `Play ${many(n, 'card')}`], [re('出 (.+)'), (t, x) => 'Play: ' + t(x)], [re('(\\d+) 张'), (t, n) => many(n, 'card')], [re('扣底 (\\d+) / (\\d+)'), 'Bury $1 / $2'], [re('要扣 (\\d+) 张，现在选了 (\\d+) 张'), 'Bury exactly $1 cards. You selected $2'],
  [re('(单张|一对|三张) (.+)'), (t, k, r) => ({ 单张: 'Single ', 一对: 'Pair of ', 三张: 'Three ' })[k] + (k === '单张' ? t(r) : plural(t(r)))], [re('(四带一|五根|葫芦|三带二) (.+)'), (t, k, r) => ({ 四带一: 'Four plus one, ', 五根: 'Five ', 葫芦: 'Full house, ', 三带二: 'Full house, ' })[k] + plural(t(r))],
  [re('(顺子|同花顺|连对|三连对|钢板|飞机|飞机带对) (\\S+)–([^（]+)'), '$1 $2–$3'], [re('([^：+]+)（百搭当 (.+)）'), (t, a, w) => `${t(a)} (wild as ${w.split('、').join(', ')})`],
  [re('(确定)?甩牌：(.+)'), (t, k, l) => (k ? 'Confirm throw: ' : 'Throw: ') + l.split(' + ').map(t).join(' + ')], [re('拖拉机 ([^（]+)（跳过级牌 (.+)）'), (t, l, r) => `Tractor ${l.split('、').map(t).join(', ')} (skips level card ${r})`], [re('拖拉机 (.+)'), (t, l) => 'Tractor ' + l.split('、').map(t).join(', ')], [re('对子 (.+)'), (t, r) => 'Pair of ' + plural(t(r))],
  [re('(\\d+) 个 (.+) 炸弹'), (t, n, r) => `Bomb, ${n} × ${t(r)}`], [re('(顺子|同花顺)到 (.+)'), '$1 to $2'], [re('(\\d+) 连对拖拉机'), 'Tractor of $1 pairs'],
  [re('要跟 (\\d+) 张'), (t, n) => `Follow with ${many(n, 'card')}`], [re('手里还有(.+)，要先跟.+'), 'You still have $1 and must follow'], [re('(.+)有对子，要跟对子'), 'You have a pair in $1 and must play it'], [re('(.+)有拖拉机，要跟拖拉机'), 'You have a tractor in $1 and must play it'],
  [re('(\\d+) 分'), (t, n) => many(n, 'point')], [re('亮 (.+)'), 'Declare $1'], [re('#([shcd]) 一对 (.+)'), (t, s, r) => `#${s} pair of ${plural(t(r))}`], [re('#([shcd]) (.+)'), '#$1 $2'],
  [re('打 (\\S+)，抓到 \\S+ 就可以亮主'), 'Playing level $1. Draw a $1 to declare trumps'],
  [re('@(\\d) 进贡 (.+) 给 @(\\d)'), (t, a, c, b) => `Tribute: @${a} gives ${t(c)} to @${b}`], [re('@(\\d) 还 (.+) 给 @(\\d)'), (t, a, c, b) => `Return: @${a} gives ${t(c)} to @${b}`], [re('还一张牌给 @(\\d)，10 以下的才行'), 'Return a card to @$1, 10 or lower'],
  [re('@(\\d) 在扣底'), '@$1 burying cards'], [re('选 (\\d+) 张扣到底下。闲家赢最后一轮时，底牌的分翻倍归他们'), 'Bury $1 cards. If the defenders win the last trick, points here count double for them'], [re('@(\\d) 最大(?:，这一轮 (\\d+) 分)?'), (t, a, n) => `Trick to @${a}` + (n ? `, ${many(n, 'point')}` : '')], [re('闲家抠底：底牌 (\\d+) 分，加倍算 (\\d+) 分'), 'Defenders win the bottom: $1 points, doubled to $2'],
  // 扑克结算
  [re('赢了 (\\d+) 分'), (t, n) => `You won ${many(n, 'point')}`], [re('输了 (\\d+) 分'), (t, n) => `You lost ${many(n, 'point')}`], [re('地主 @(\\d) 先出完'), 'Landlord went out first (@$1)'], [re('农民 @(\\d) 先出完'), 'A farmer went out first (@$1)'], [re('叫 (\\d+) 分'), 'Bid $1'], [re('六张以上的炸弹翻了 (\\d+) 番'), 'big bombs doubled it $1 times'], [re('@(\\d)（地主）'), '@$1 (landlord)'],
  [re('赢了，升 (\\d+) 级'), (t, n) => `You won and go up ${many(n, 'level')}`], [re('对方升 (\\d+) 级'), (t, n) => `Opponents go up ${many(n, 'level')}`], [re('先后：(.+)'), (t, l) => 'Order: ' + l.split('、').join(', ')], [re('下一局打 (\\S+)'), 'Next hand: level $1'], [re('@(\\d) 先走完，(.+)'), (t, a, r) => `First out: @${a}, ${t(r)}`], [re('另一方还有 (\\d+) 家没走完'), (t, n) => `with ${many(n, 'opponent')} still holding cards`], [re('下一局 @(\\d) 先出，打 (\\S+)'), 'Next hand: @$1 leads, level $2'],
  [re('(5|10|K) 必打，停在 (?:5|10|K)'), 'Level $1 must be played, so it stops there'], [re('(5|10|K) 必打，坐庄打过才能升'), 'Level $1 must be won as dealer before moving up'], [re('(你们|对方)打 J 输了，一勾到底，退回 2'), (t, w) => `${w === '你们' ? 'You' : 'Opponents'} lost on level J and drop back to 2`],
  [re('守住了，升 (\\d+) 级'), (t, n) => `You held and go up ${many(n, 'level')}`], [re('对方守住了，升 (\\d+) 级'), (t, n) => `Opponents held and go up ${many(n, 'level')}`], [re('(上台了|对方上台)，升 (\\d+) 级'), (t, k, n) => `${t(k)} and go up ${many(n, 'level')}`],
  [re('闲家抓到 (\\d+) 分，(没到|够了) (\\d+) 分(?:（其中抠底 (\\d+) 分，加倍算 (\\d+) 分）)?'), (t, n, k, m, a, b) => `Defenders captured ${n} of the ${m} needed` + (b ? ` (the bottom’s ${a} doubled to ${b})` : '')], [re('下一局 @(\\d) 坐庄，打 (\\S+)'), 'Next hand: @$1 deals, level $2'],
  // 麻将
  [re('胡 (.+)'), 'Hu, $1'], [re('打~T~'), (t, x) => 'Discard ' + tile(t, x)], [re('敲，打~T~'), (t, x) => 'Knock with ' + tile(t, x)], [re('听牌，打~T~'), (t, x) => 'Ready, discard ' + tile(t, x)], [re('没开门 (\\d) 家'), (t, n) => many(n, 'loser') + ' never opened'], [re('缺([万筒条])'), 'Void $1'], [re('先打完([万筒条])'), 'Discard all your $1 first'], [re('选了 (\\d) 张'), '$1 selected'], [re('共 (\\d+) 种'), '$1 kinds'],
  [re('换三张：选同一门的三张，给(.+)'), (t, w) => `Pass three tiles of one suit to: ${t(w)}`], [re('三张牌换给了(.+)'), 'Three tiles passed: $1'], [re('第([一二三])个胡'), (t, n) => ({ 一: '1st', 二: '2nd', 三: '3rd' })[n] + ' to win'],
  [re('(明杠|补杠|暗杠) ~T~'), (t, k, x) => ({ 明杠: 'Melded kong, ', 补杠: 'Added kong, ', 暗杠: 'Concealed kong, ' })[k] + tile(t, x)], [re('(自摸|抢杠) (.+)'), '$1, $2'],
  [re('@(\\d) (?:连(\\d+))'), (t, a, n) => `@${a}, streak ${n}`], [re('@(\\d)连(\\d+)'), '@$1, streak $2'], [re('庄家连(\\d+)'), 'Dealer streak: $1'],
  [re('@(\\d) 自摸'), 'Self-draw win: @$1'], [re('@(\\d) 胡了'), 'Winner: @$1'], [re('((?:@\\d、?)+) 胡了'), (t, l) => 'Winners: ' + l.split('、').join(', ')], [re('@(\\d) 点炮'), 'discarded by @$1'], [re('抢 @(\\d) 的杠'), 'robbing the kong of @$1'], [re('@(\\d) (退税|花猪|没听牌|明杠 .+|补杠 .+|暗杠 .+|自摸 .+|抢杠 .+|胡 .+)'), '@$1: $2'],
  [re('下一局还是 @(\\d) 坐庄'), 'Next dealer: still @$1'], [re('下一局 @(\\d) 坐庄'), 'Next dealer: @$1'],
  [re('(.+?)([两三四])个'), (t, k, n) => `${t(k)} ×${{ 两: 2, 三: 3, 四: 4 }[n]}`], [re('根 (\\d+) 个'), 'Four of a kind ×$1'], [re('(\\d+) 个'), '$1'], [re('(\\d+) 匹'), '$1'], [re('(\\d+) 番封顶'), '$1 fan (limit)'], [re('(\\d+) ?番'), '$1 fan'], [re('(\\d+) ?台'), '$1 tai'], [re('(\\d+) 倍'), '×$1'], [re('(\\d+) 勒子'), (t, n) => many(n, 'limit')], [re('(\\d+) 分（勒子封顶）'), '$1 points (limit)'],
  [re('(圈风|门风|正花) (.)'), (t, k, x) => ({ 圈风: 'Prevalent wind, ', 门风: 'Seat wind, ', 正花: 'Own flower, ' })[k] + tile(t, x)], [re('([中发白])刻'), (t, x) => tile(t, x) + ' pong'], [re('花杠 (.+)'), (t, g) => 'Flower set, ' + (g[0] === '春' ? 'seasons' : 'plants')]
];
function plural(r) { return /Joker/.test(r) ? r + 's' : r.length < 3 ? r + 's' : r; }

const shengji = (one) => [
  ['How to win', [
    'You and the player across are partners. Start at level 2 and work up to A. The side that holds the deal and gets past A wins the match.',
    'Only 5s, 10s and kings score: a 5 is worth 5, a 10 or king is worth 10. That is ' + (one ? '100' : '200') + ' points in all.',
    one ? 'The defenders take over the deal with 40 points, go up one level with 80 and two with 100. Below 40 the dealer’s side goes up one level, or two if the defenders got nothing.'
      : 'The defenders take over the deal with 80 points, go up one level with 120, two with 160 and three with 200 or more. Below 80 the dealer’s side goes up one level, below 40 two, and three if the defenders got nothing.',
    '5, 10 and K must be played. You cannot jump over them: you stop there, and only go higher after winning a hand at that level as the dealer’s side.',
    'If the dealer’s side loses while playing level J, it is “hooked” and drops all the way back to 2.'
  ]],
  ['Declaring trumps and burying', [
    'While cards are dealt, anyone who draws a level card may declare its suit as trumps. In the first hand the declarer becomes dealer.' + (one ? '' : ' A pair of level cards overturns a single, and a pair of jokers overturns to no trump.'),
    'If nobody declares, the bottom cards decide.',
    `The dealer picks up the ${one ? 6 : 8} bottom cards and buries the same number.`,
    'If the defenders win the last trick, they get double the points in the bottom.'
  ]],
  ['Ranking and following', [
    'Trumps from high to low: Big Joker, Small Joker, the level card in the trump suit, the other level cards, then the trump suit.',
    'Follow the suit that was led. Only when you have none may you discard or trump.' + (one ? '' : ' If you have pairs, follow pairs with pairs, and tractors with tractors.'),
    'You can throw several combinations at once if nobody can beat any of them. If someone can, only the smallest part is played.',
    'When you hold nothing but trumps and nobody can beat them, you can play all the rest together.'
  ]]
];
export const RULES_EN = {
  sishi: shengji(true),
  bashi: shengji(false),
  daguai: [
    ['How to win', ['You and the player across are partners with 27 cards each. The hand ends when both players on one side are out.', 'The first player out leads the next hand, and it is played at their side’s level.', 'If the first player’s side finishes first, it goes up one level for each opponent still holding cards, minus one if it was not its deal. If the partner is shut in instead, the hand is a draw.', 'Play from 2 to A. The side that holds the deal and gets past A wins the match.']],
    ['Combinations', ['Play one, two, three or five cards at a time. There are no four-card plays.', 'Five cards from low to high: straight, flush, full house, four plus one, straight flush, five of a kind.', 'Singles from low to high: 3 to K, A, 2, the level card, Small Joker, Big Joker.']],
    ['Special rules', ['Jokers can stand for any card.', 'Once you pass, you are out until the next round of play.', 'If a player goes out and nobody beats the last play, the partner leads.']]
  ],
  doudizhu: [
    ['How to win', ['Everyone gets 25 cards and 8 are set aside. The highest bidder becomes the landlord, takes them, and plays alone against three farmers.', 'The landlord wins by going out first. If any farmer goes out first, all the farmers win.', 'The stake is the bid, doubled for each bomb of six or more cards and each joker bomb.']],
    ['Combinations', ['Single, pair, triple, triple with a pair, straight of five or more, three or more pairs in a row, triples in a row, triples in a row with pairs.', 'There is no triple with a single. 2s and jokers can’t be part of a run.', 'Singles from low to high: 3 to K, A, 2, Small Joker, Big Joker.']],
    ['Bombs', ['Four or more of a kind is a bomb. More cards beat fewer; with equal counts the higher rank wins.', 'Two Big Jokers and two Small Jokers together are the joker bomb, the highest play.']]
  ],
  guandan: [
    ['How to win', ['You and the player across are partners with 27 cards each, racing to go out.', 'The side with the first player out goes up: three levels if the partner is second, two if third, one if last.', 'Play from 2 to A. To pass A your side must hold the deal, go out first, and the partner must not finish last.']],
    ['Combinations', ['Single, pair, triple, full house, straight of five, three pairs in a row, two triples in a row.', 'Bombs from low to high: four, five, straight flush, six or more, all four jokers.', 'Level cards rank above A and below the jokers. An ace can be low in a straight.']],
    ['Wild cards and tribute', ['The two heart level cards can stand for any card except a joker. They are marked with a yellow dot in the corner.', 'From the second hand, the last player gives the first their highest card (not a wild card) and gets back a card of 10 or lower. If one side came first and second, both losers pay.', 'The paying side is excused if it holds both Big Jokers.', 'If a player goes out and nobody beats the last play, the partner leads.']]
  ],
  sichuan: [
    ['Tiles and play', ['108 tiles: Characters, Dots and Bamboo. No honors or flowers. You can pong and kong but not chow.', 'First, everyone passes three tiles of one suit. With an even dice total they go across; with 3, 7 or 11 to the left; with 5 or 9 to the right.', 'Then choose a suit to void. You must discard all of it before anything else, and you can’t win while you hold any.', 'Play goes on after a win until three players have won or the wall is empty. Several players can win on the same discard.', 'If you pass up a win, you can’t win on another hand of the same value or less until your next draw.']],
    ['Scoring', ['A basic hand is 1 point, and each fan doubles it, up to 6 fan or 64 points. On a self-draw everyone still playing pays; otherwise only the discarder pays.', '1 fan: All Pongs, No Terminals, Self-draw, Win on Kong Tile, Win on Kong Discard, Robbing the Kong, Last Tile, and each four of a kind.', '2 fan: Full Flush, Seven Pairs, Outside Hand, Golden Single Wait (All Pongs with one tile left). 3 fan: All Pongs of 2-5-8. 4 fan: Seven Pairs of 2-5-8. 5 fan: Heavenly and Earthly Hand. These add up.', 'Melded kong: the discarder pays 2. Added kong: everyone still playing pays 1. Concealed kong: they each pay 2.', 'When the wall runs out, anyone still holding their void suit pays each other player 16. Players who aren’t ready pay those who are, for the best hand they could have won with, and give back their kong points.']]
  ],
  guangdong: [
    ['Tiles and play', ['136 tiles, with honors but no flowers. You can pong and kong but not chow.', 'You win by self-draw only. The one exception is robbing an added kong, when that player pays for all three.', 'The last 4 tiles are kept as horses. The winner deals next; after a draw the dealer stays.']],
    ['Scoring', ['Base 2 points times your best pattern. ×1: Chicken Hand. ×2: All Pongs, Seven Pairs, Half Flush. ×4: Full Flush, Deluxe Seven Pairs, Half Flush of Pongs. ×6: Terminals and Honors, Little Three Dragons, Little Four Winds, Flush of Pongs, Flush of Pairs. ×8: All Honors, All Terminals, Big Three Dragons. ×10: Big Four Winds, Thirteen Orphans.', 'Winning on a kong tile or robbing a kong doubles again.', 'After a win, four horses are turned over: 1, 5, 9, East and Red belong to the dealer; 2, 6, South and Green to the dealer’s right; 3, 7, West and White across; 4, 8 and North to the left. Everyone pays one more share for each horse that belongs to the winner.', 'Melded kong: the discarder pays 3. Added kong: 1 each. Concealed kong: 2 each. Paid at once.']]
  ],
  shanghai: [
    ['Tiles and play', ['144 tiles. Seasons, plants and all dragons are flowers, 20 in total. Show them when drawn and take a replacement.', 'You can chow from the left, pong and kong.', 'When you are one tile away you must knock before you can win. After that your hand is locked and you can’t chow, pong or kong.', 'With no flowers at all you can only win by self-draw.', 'The winner deals next; after a draw the dealer stays.']],
    ['Scoring', ['Each payer pays multiplier × (flowers + 1). 20 points is one limit, the most a normal hand can score.', 'Flowers: 1 for each flower tile, a pong of winds or a concealed triplet of winds. A kong in a suit adds 1, or 2 if concealed. A kong of winds adds 2, or 3 if concealed.', '×2 each, multiplied together: All Pongs, Concealed Hand, Seven Pairs, Half Flush, Single Tile Wait, Win on Kong Tile.', 'One limit: Full Flush, or a self-draw with no flowers. Two limits: Flush of Pongs, Heavenly Hand, all eight season and plant tiles.']]
  ],
  haerbin: [
    ['Tiles and play', ['112 tiles: Characters, Dots, Bamboo and four Red Dragons. You can chow from the left, pong and kong. Kongs pay nothing extra.', 'First open your hand with a chow, a pong or a melded kong. Then declare Ready: you can’t win without it. After that your hand is locked, and you may only kong if you stay ready.', 'If a chow or pong would make you ready, you can take the tile from anyone, ahead of an ordinary pong.', 'A winning hand needs all of these: at least two suits, a 1 or 9, a chow, and a triplet. Red Dragons count as a 1 or 9 but not as a suit, and a pair of them as the eyes can replace the triplet. You need at least 4 tiles in hand to declare Ready.', 'When the first player declares Ready, the last tile of the wall becomes the treasure tile. Only players who are ready can see it. If you are ready and draw a matching tile, you win whatever you were waiting for. Once three of them have been seen on the table, it is replaced.', 'Only one player can win on a discard: the closest in turn order. The last four tiles can’t be claimed, so only a self-draw wins.', 'The dealer stays after winning or a draw. Otherwise the winner deals next.']],
    ['Scoring', ['All three losers pay the winner, each their own share. Base: 1 point on a discard, 2 on a self-draw.', 'If you discard the winning tile without being ready, your base is 4. If you never opened your hand, your base is also 4.', 'Then multiply: Middle Wait (waiting only for the middle tile, like the 5 between 4 and 6) ×2, Treasure Draw ×2, and ×2 again if the middle tile you need is the treasure itself.', 'Robbing the kong counts as a self-draw, and the player who made the kong pays for all three.']]
  ],
  guobiao: [
    ['Tiles and play', ['144 tiles and the 81 patterns of the 1998 Chinese Official rules (MCR). You can chow from the left, pong and kong.', 'You need at least 8 points, not counting flowers, to win. Only one player can win on a discard: the closest in turn order.', 'The deal passes to the right after every hand. Four hands make a round and four rounds make a match.']],
    ['Scoring', ['Win on a discard: the discarder pays 8 plus your points, and the other two pay 8 each. Self-draw: all three pay 8 plus your points.', 'Common ways to reach 8: Mixed Straight, Mixed Triple Chow, Mixed Shifted Pungs and Reversible Tiles are worth 8; Lesser Honors, Knitted Straight, Upper Four and Lower Four 12; Pure Straight, Pure Shifted Chows and Triple Pung 16; Full Flush and Seven Pairs 24.', 'Worth 6, so they need a little more: All Pungs, Half Flush, Mixed Shifted Chows, All Types, All Melded. Add 2-point patterns such as All Chows, All Simples or Concealed Hand.', 'The top hands are worth 88: Big Four Winds, Big Three Dragons, All Green, Nine Gates, Four Kongs, Seven Shifted Pairs, Thirteen Orphans.']]
  ],
  taiwan: [
    ['Tiles and play', ['144 tiles, 16 each. Make five sets and a pair. You can chow from the left, pong and kong, and several players can win on the same discard.', 'The last 16 tiles are never drawn. Reaching them ends the hand in a draw.', 'The dealer keeps the deal after winning or a draw. If you pass up a win, you can’t win on a hand of the same value or less until your next draw.', 'Drawing all eight flowers wins at once: Eight Immortals.']],
    ['Scoring', ['Each payer pays a base of 3 plus 1 per tai. Between a player and the dealer add 1 tai, plus 2 for each hand in the dealer’s streak.', '1 tai: Concealed Hand, Self-draw, Fully Concealed (both together), Only One Wait, Half Melded, prevalent wind, seat wind, each dragon pong, own flower, Robbing the Kong, Win on Kong Tile, last tile, last discard.', '2 tai: Basic hand (all chows, no honors or flowers, at least two waits, not self-drawn), All Melded, Three Concealed Pungs, a full set of four flowers.', '4 tai: All Pongs, Half Flush, Little Three Dragons. 5: Four Concealed Pungs. 8: Full Flush, All Honors, Little Four Winds, Big Three Dragons, Five Concealed Pungs, Eight Immortals. 16: Big Four Winds, Heavenly, Earthly and Human Hand.', 'All Melded and Half Melded don’t also count Only One Wait. Heavenly and earthly ready hands are not counted.']]
  ]
};

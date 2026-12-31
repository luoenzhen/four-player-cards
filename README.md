# 四人牌桌

网页版四人牌：四十分、八十分、大怪路子、斗地主（四人版）、掼蛋。一个人能和电脑打，也能开房间叫朋友来，空位由电脑补上。

线上：https://luoenzhen.github.io/four-player-cards/

## 本地运行

```sh
npm start   # http://localhost:8080
npm test    # 洗牌检验、规则用例、自动对局、流程，再由独立裁判逐条核对规则
```

没有构建步骤，全部是静态文件，仓库根目录直接当 GitHub Pages 用。

## 代码

| 文件 | 做什么 |
| --- | --- |
| `js/cards.js` | 牌、洗牌 |
| `js/climb.js` | 掼蛋、斗地主、大怪路子的规则和电脑 |
| `js/shengji.js` | 四十分、八十分的规则和电脑 |
| `js/table.js` | 牌桌流程。每个座位只拿到自己看得见的画面，不碰网页，可以在 Node 里测 |
| `js/view.js` | 按收到的画面摆牌、收操作 |
| `js/art.js` | 牌面：开局前把每张牌画成图片（纸纹、油墨、照片） |
| `js/photos.js` | 头像、把照片印到 J Q K 和怪上 |
| `js/net.js` | 联机 |
| `js/app.js` | 大厅、房间、结算、设置 |
| `design/` | 设计稿源文件，在 Claude 的设计画布里打开 |

## 洗牌

Fisher–Yates，随机数来自 `crypto.getRandomValues`，超出整倍数的随机数丢掉重抽，没有取模偏差。`npm test` 会洗 4 万副牌做卡方检验。

## 联机

浏览器之间用 WebRTC 直连。PeerJS 的公共服务器只按房号牵线；网络没法直连时，牌局数据会经过 PeerJS 的中转服务器，传输是加密的。

- 发牌、记分、判断合不合规矩都在房主的浏览器里。房主关掉页面，牌局就散了。
- 客人只收到自己的牌；别人的牌只有随机编号。房主那一边有全部的牌，懂技术的房主看得到，所以和信得过的朋友玩。
- 客人掉线或离开由电脑接手，用同一个浏览器再进同一个房间，会回到原来的座位。
- 想换成自己的 PeerServer，在地址后面加 `?broker=主机:端口`。

## 牌面和照片

- 人头牌是 Adrian Kennard 按 1870 年前后的 Goodall & Son 真牌描的（[CC0](https://revk.uk/2018/06/svg-vector-playing-cards.html)），经 [@letele/playing-cards](https://www.npmjs.com/package/@letele/playing-cards) 取得，用 `tools/build-cards.py` 换成接近真油墨的颜色放在 `img/`。怪、黑桃 A 和牌背在 `js/art.js` 里画。
- 照片在浏览器里裁剪、缩小，只存在 `localStorage`。开房间时，头像和房主的牌面会通过同一条直连发给房间里的人，不经过别的服务器保存。
- 收到的图片只接受小尺寸的 JPEG、PNG、WebP 数据，其他一律丢掉。

## 规则出处

各地打法不一样，游戏里“规则”写了这里采用的版本。参考：
[掼蛋](https://en.wikipedia.org/wiki/Guandan)、
[四人斗地主](https://www.pagat.com/climbing/doudizhu.html)、
[大怪路子](https://zh.wikipedia.org/wiki/大怪路子)、
[四十分](https://pagat.com/kt5/100.html)、
[八十分](https://robertying.com/shengji/rules.html)。

`vendor/` 里是 PeerJS 1.5.5，MIT 许可。

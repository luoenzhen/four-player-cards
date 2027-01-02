<img src="img/icon-512.png" alt="" width="96">

# 四人牌桌

网页版四人牌：四十分、八十分、大怪路子、斗地主（四人版）、掼蛋；麻将有四川血战到底、广东推倒胡、上海敲麻、哈尔滨、国标、台湾十六张。一个人能和电脑打，也能开房间叫朋友来，空位由电脑补上。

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
| `js/mj-tiles.js` | 麻将牌、拆牌、算还差几张 |
| `js/mj-rules.js` | 六种地方打法：用牌、番型、付钱 |
| `js/mj-guobiao.js` | 国标 81 番 |
| `js/mj-ai.js` | 打麻将的电脑 |
| `js/mj-table.js` | 麻将桌流程 |
| `js/mj-view.js`、`js/mj-art.js` | 麻将桌面和牌面 |
| `js/mj-3d.js`、`js/mj-3d-gate.js` | 立体的麻将桌（three.js），显卡不行就用平面的 |
| `js/judge.js` | 独立裁判：每一手牌都要和游戏自己的判断一致才准出 |
| `js/i18n.js`、`js/en.js` | 英文界面；中文写在程序里，显示时才翻译 |
| `js/tune.js`、`js/music.js` | 背景音乐：自动作曲，古筝、箫、磬的音色现场合成，不下载音频 |
| `js/rest.js` | 连着玩久了提醒歇一歇，间隔和歇多久可以调 |
| `js/tape.js` | 记下一局的牌序和每一步，被意外关掉以后能接着打 |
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

- 麻将的万筒条和字牌是 [FluffyStuff](https://github.com/FluffyStuff/riichi-mahjong-tiles) 画的（CC0），从 [@johnmorrisdotca/jarajara](https://www.npmjs.com/package/@johnmorrisdotca/jarajara) 里取出精简过的版本，用 `tools/build-tiles.py` 放进 `img/tiles.json`。花牌、白板和牌背在 `js/mj-art.js` 里画，花牌上的字是思源宋体（OFL）的轮廓。

## 规则出处

各地打法不一样，游戏里“规则”写了这里采用的版本。参考：
[掼蛋](https://en.wikipedia.org/wiki/Guandan)、
[四人斗地主](https://www.pagat.com/climbing/doudizhu.html)、
[大怪路子](https://zh.wikipedia.org/wiki/大怪路子)、
[四十分](https://pagat.com/kt5/100.html)、
[八十分](https://robertying.com/shengji/rules.html)。

麻将参考：
[四川血战到底](https://www.bilibili.com/opus/781492105988014102)、
[广东推倒胡](https://hi8.com/g/guangdongmajiang)、
[上海敲麻](https://jingyan.baidu.com/article/851fbc379d3c103e1f15ab09.html)、
哈尔滨麻将（[JJ](https://www.jj.cn/news/320/20111024100300019327.shtml)、[小米游戏中心](https://game.xiaomi.com/viewpoint/1102527599_1530265751882_13)、[87G](https://www.87g.com/zixun/25103.html)）、
[国标](https://www.bilibili.com/opus/1193442755832971266)、
[台湾十六张](https://kikinote.net/107381)。
国标的算番和 [PyMahjongGB](https://pypi.org/project/PyMahjongGB/) 比对过 18 万手牌，分数全部一样。

`vendor/` 里是 PeerJS 1.5.5，MIT 许可。

`vendor/three-0.170.0.module.min.js` 是 [three.js](https://threejs.org/)（MIT）。

## 怎么防止错牌

牌型有两套互不相干的实现：`climb.js`、`shengji.js`、`mj-rules.js` 是游戏用的，`judge.js` 照规则字面重写了一遍。每一手牌（真人、电脑、联机的客人都算）出手前两边都要点头，说法不一样就退回，并在控制台留一条记录。桌上每一手下面写着它是什么牌型，百搭当了什么、拖拉机跳过了哪张级牌、是不是甩牌都会写出来。`node tests/judge.mjs` 跑十轮对照，包括把所有连对和拖拉机组合一个不漏地试一遍。

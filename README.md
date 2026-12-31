# 四人牌桌

网页版四人牌类游戏：四十分、八十分、大怪路子、斗地主（四人版）、掼蛋。

## 现在的状态

只有设计图，游戏本体还没写：没有出牌规则判断、电脑对手和联网。

## design/

每个 `.dc.html` 是一张画面，`canvas.json` 是画布布局。这些是 Claude Design 的源文件，要在 Claude 的设计画布里打开；单独用浏览器打开不会显示，因为仓库里没有画布的运行脚本 `support.js`。

| 文件 | 画面 |
| --- | --- |
| `Main.dc.html` | 大厅 |
| `Shuffle.dc.html` | 洗牌和切牌 |
| `Fair.dc.html` | 验牌 |
| `Table.dc.html` | 牌桌（默认八十分，其他玩法共用） |
| `TableGuandan.dc.html`、`TableDoudizhu.dc.html`、`TableDaguai.dc.html` | 掼蛋、四人斗地主、大怪路子 |
| `Result.dc.html` | 结算 |
| `Phone.dc.html` | 手机横屏 |
| `Faces.dc.html`、`Card.dc.html` | 牌面、单张牌组件 |

## 洗牌

Fisher–Yates，随机数来自 `crypto.getRandomValues`，用拒绝采样去掉取模偏差。现有实现在 `design/Fair.dc.html` 的 `below()` 和 `full()`。

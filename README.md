# 政变 · COUP

2–10 人的中文诈唬桌游。每位玩家用自己的手机查看暗牌，通过角色声明、质疑和反制争夺最后的影响力。支持真人、电脑、双人秘密选牌和两项独立扩展。

[打开网页版](https://zhang-zizhe.github.io/coup/) · [下载 iPhone 开房包](https://raw.githubusercontent.com/zhang-zizhe/coup/main/downloads/coup.zip) · [中文规则](RULES.md) · [iPhone 开房说明](IPHONE.md) · [电脑开房说明](LAN.md)

![政变游戏首页](preview.webp)

## 选择玩法

| 场景 | 怎么开始 |
| --- | --- |
| 大家都能上网 | 用 Safari 打开部署好的网页，创建房间。其他人扫码、打开邀请链接，或在同一线路输入四位房号。 |
| 车上只有 iPhone | 房主提前下载 [iPhone 开房包](downloads/coup.zip)，解压后用 a-Shell mini 运行 coup.py。房主自己开热点时，朋友连上后点「本机开热点」生成二维码。 |
| 同一局域网内有电脑 | 下载 [电脑局域网包](downloads/coup-lan.zip)，解压后运行 start.bat、start.command 或 node server.js。手机扫码加入。 |
| 想先学习规则 | 首页点「本机试玩」与电脑同桌。也可以在电脑上下载 [单机压缩包](downloads/coup-offline.zip)，解压后用浏览器打开 coup.html。 |

## 扩展玩法

在房间的「扩展玩法」中，房主可以单独或同时打开以下两个开关。默认关闭。两项都关闭时仍可玩 10 人局。

- **审判官**　取代大使，能换一张牌、私下审查对手选出的暗牌或阻止窃取。
- **阵营模式**　先手选择保皇派或改革派。两派都在场时只能攻击对立阵营。可以转派、策反或声明没有公爵来侵吞公款。最后仍只有一人获胜。

人数自动适配。2–6 人用 15 张牌，7–8 人用 20 张，9–10 人用 25 张。两人入座时还可以选「双人选牌」。正常开局无需提前选角色。点击自己的暗牌查看能力，或点「隐藏」遮住手牌。

## 联机与隐私

- 网页版由房主浏览器负责规则和发牌，公共 MQTT 线路转发消息。使用 Web Crypto 的 ECDH 和 AES-GCM 加密请求与回复。房间号、消息时序和大小对转发服务可见。扫码或完整链接带房主公钥，比只输入房号更适合确认房主。
- 只和信任的朋友同桌。房主设备持有完整裁判状态。正常界面中其他人只能看到你的金币、暗牌数量和已翻开的角色。
- 网页房主请保留当前标签页并保持前台。普通刷新可从当前标签的会话存储恢复。关闭房间会结束全桌。网络中断时等待重连，公共线路不可用时可以换线重新开房。
- iPhone 开房与电脑局域网版各自独立，使用局域网 HTTP。开房 iPhone 不可刷新、切后台或锁屏。热点能否互访取决于设备和网络设置。玩家掉线超过约 45 秒时电脑会代为操作。
- 网页资源缓存完整后支持断网本机试玩。公共网页联机需要互联网。离线多人请提前准备局域网开房包。手机文件预览可能不执行 HTML 里的脚本。

## 本地运行与构建

源码和成品同仓。无需安装第三方 npm 依赖。需要 Node.js 18+ 和 Python 3.9+。

```sh
python3 build.py
node --test
node server.js
```

- 局域网版使用 http://localhost:2012/ ，可用环境变量 PORT 调整。测试包含本地 HTTP 端口监听。
- 静态网页版可用 `python3 -m http.server 8000 --bind 127.0.0.1` 启动，在 http://localhost:8000/ 调试。部署到 GitHub Pages 时选择 main 分支根目录，使用 HTTPS。
- 规则和玩家视图在 game.js，房间和电脑调度在 rooms.js，界面在 public/。网页版的会话恢复和联机逻辑在 web/，iPhone 本机中继在 iphone/。
- 运行构建脚本会更新 index.html、web/engine.js 和 downloads 下的全部下载包。发布静态资源更新时请同步调整 build.py、sw.js 和下载链接中的版本号。

## 来源

非官方项目，基于 Rikki Tahta 设计的《Coup》和 [Reformation 扩展](https://indieboardsandcards.com/our-games/coup-reformation/) 规则实现。使用原创角色与城市插图，不含原规则 PDF 和原版卡面。联机和打包结构沿用作者账号下的 [Salem](https://github.com/zhang-zizhe/salem) 与 [Avalon](https://github.com/zhang-zizhe/avalon)。

随附 [MQTT.js](web/MQTT-LICENSE.txt)、[二维码库](vendor/QRCode/LICENSE) 和 [Noto Serif CJK 字体子集](vendor/OFL.txt) 的许可文件。

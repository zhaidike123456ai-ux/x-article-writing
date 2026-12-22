# Diko Cover

[下载最新版](https://github.com/zhaidike123456ai-ux/diko-cover/releases/latest) · [所有历史版本和更新说明](https://github.com/zhaidike123456ai-ux/diko-cover/releases)

给 Agent 一张图和一个标题，制作中英文文章封面或视频缩略图。默认沿用 **673 · Diko Neon** 的荧光黄、亮青色、倾斜粗字与独立署名。可以直接装这一个 Skill。

![用内置中文模板导出的 673 宽封面](references/examples/cover-zh.png)

## 让 Agent 安装

复制这句话发给支持本地 Skills 的 Agent。

> 请从 https://github.com/zhaidike123456ai-ux/diko-cover 安装 Diko Cover。技能在仓库根目录，安装名为 diko-cover。安装本地渲染依赖后，用中文模板生成一张测试封面并检查手机预览。

安装后试试这句。

> 用 $diko-cover 做一张 X 文章封面，标题是「如何拍好逆光人像」。用我上传的照片，保留左边人物的眼睛和轮廓，标题放右边，不要署名。给我成品和手机预览。

## 本地安装与试跑

使用 Node.js 20+、npm、Git 和本机字体。下面以 macOS 或 Linux 上的 Codex 为例。已有同名目录时先检查现有安装。

```sh
skills="${CODEX_HOME:-$HOME/.codex}/skills"
mkdir -p "$skills"
git clone https://github.com/zhaidike123456ai-ux/diko-cover.git "$skills/diko-cover"
cd "$skills/diko-cover"
npm ci --ignore-scripts
node scripts/render.mjs assets/cover-zh.json out/first
```

在新会话中调用 `$diko-cover`。手动排版时复制 [中文模板](assets/cover-zh.json)、[英文模板](assets/cover-en.json) 或 [简版](assets/compact.json)，换成本篇内容。设置 `"signature": null` 可去掉演示署名。每次使用新的输出目录。

| 输出 | 用途 |
| --- | --- |
| `cover.png` | 高清成品，X 默认 3000 × 1200 |
| `type.png` | 透明标题层，可单独叠加 |
| `preview.png` | X 卡片裁切模拟，其他画幅为缩略预览 |
| `report.json` | 排版引擎、尺寸、位置和遮挡提示 |

![英文手机卡片裁切模拟](references/examples/preview-en.png)

支持 673、极简、电影、杂志、教程和对比六种样式。Agent 可根据主图指定避让区，脚本按区域排字和检查遮挡。所有示例的底图由本地代码绘制。macOS 可用 Swift 渲染经典模板，通用引擎使用本机字体。中文推荐苹方或 Noto Sans CJK SC。无需 API 密钥。

查看 [Skill 入口](SKILL.md) 与 [版式、品牌、尺寸和字体设置](references/layout.md)。开发者可用 `npm test` 验证本地输出。

## 比较多个版本

在原配置里用 `highlightScale` 单独放大强调词，用 `highlightColor` 调整其颜色。将另一份配置渲染到 `out/second`，保留原版 `out/first`，按[选稿说明](references/layout.md#局部调整与选稿)制作一张包含完整封面和手机模拟的对比图。

```sh
node scripts/compare.mjs out/选稿.png 原版=out/first B=out/second
```

## 下载和恢复旧版

在 [Releases](https://github.com/zhaidike123456ai-ux/diko-cover/releases) 选定版本，下载 `diko-cover-v版本号.zip` 和同名的 `.zip.sha256`。例如在下载目录运行 `shasum -a 256 -c diko-cover-v1.1.0.zip.sha256`，看到 OK 后解压。先将当前同名技能移到技能目录外备份，整目录放入解压得到的 `diko-cover`。进入该目录运行 `npm ci --ignore-scripts` 和 `npm test`，再打开新会话。

**维护者**在测试通过后更新两个 npm 文件中的版本号，提交并推送带更新说明的 `v主版.次版.修订版` 注释标签。[发布工作流](.github/workflows/release.yml)从标签对应的提交归档并附上校验文件。已发版本保留原样，修复另发新号。普通提交不触发发布。

## 许可

原创代码和 Skill 文档采用 [MIT](LICENSE)。第三方角色、商标、字体和其他第三方素材不在授权范围内。需要同时撰写、排版和检查 X 长文时，可安装内置本技能的 [X 文章写作完整版](https://github.com/zhaidike123456ai-ux/x-article-writing)。

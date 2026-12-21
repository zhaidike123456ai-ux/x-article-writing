# 版式与渲染

## 风格与取舍

| style | 视觉选择 | 优先使用的场景 |
| --- | --- | --- |
| `673`（默认） | 深蓝 #05091E，暗边 #090C1C，荧光黄 #E0FF32，亮青 #39EFFF，白字、斜切、下划笔锋 | 抓住读者最关心的一个问题，次行给出动作或结果 |
| `minimal` | 米白底，炭黑主字，深青短线 | 产品、短标题，尽量留白 |
| `cinematic` | 暖金标题，暗色背景，英文衬线字 | 让人物和叙事动作占主位 |
| `editorial` | 暖纸色、红线、深色标题 | 观点与长文，副标题可省略 |
| `tutorial` | 藏蓝底、白标题、薄荷绿引导线 | 让开界面关键按钮与数值 |
| `compare` | 黄青两行对照 | 使用已排好的对比图，标清两种条件 |

673 中文偏好苹方中粗，英文主标题 Avenir Next Condensed Heavy，数字与品牌 Avenir Next Heavy。使用原生模板复刻时中文主标题一行，英文两行。粗黑体适合短语。字段过长时重新分行或改用简版，避免靠固定字框硬挤。主体原色尽量保留，标题附近按需压暗。不要把关键小字放在底边。

## 运行

在技能目录执行。输出目录必须尚不存在。命令里的样例只用于验证。

```sh
npm ci --ignore-scripts
node scripts/render.mjs assets/cover-zh.json out/zh
node scripts/render.mjs assets/cover-en.json out/en
node scripts/render.mjs assets/compact.json out/compact
```

输入只需语言和 1–2 行主标题。例如有一张左侧是人物的图，可以把图放在 JSON 旁边，按最终裁切后的脸部范围设置避让。

```json
{
  "language": "zh",
  "headline": ["逆光人像", "怎样保留细节"],
  "background": "portrait.jpg",
  "focus": [0.25, 0.5],
  "protect": [[0.12, 0.1, 0.28, 0.61]]
}
```

| 字段 | 规则 |
| --- | --- |
| `language`、`headline` | `zh` 或 `en`，标题为一至两个非空字符串的数组。按语义断行。 |
| `format` | `x` 默认 3000 × 1200，`video`、`youtube`、`bilibili` 1920 × 1080，`wechat` 2700 × 1150，`rednote` 1242 × 1656，`square` 1600 × 1600。这些是设计预设。 |
| `topic`、`version`、`badge` | 可选主题、版本和短标签，均为字符串。版本和短标签配合主题使用。 |
| `lead`、`highlight`、`details` | 副标题前半句、强调词、1–4 个短标签数组。可省略。原生模板中中文第四项接在第三项后，用于英文尾词。 |
| `background`、`focus` | 本地 PNG、JPEG 或 WebP。等比铺满，默认中心裁切。两个 0–1 数表示横、纵裁切偏好，0 靠左或靠上，1 靠右或靠下。无图时使用程序绘制的底图。 |
| `position`、`protect` | `auto`、`left`、`right`、`center`、`top`、`bottom`。由看过素材的 Agent 给出避让框数组，每个框为最终画面从左上算的 [x,y,宽,高] 比例。自动模式按重叠面积选文字位置，左右布局可适当缩小，导出后再检查实际像素。脚本不自行识别人脸。 |
| `anchorX`、`anchorY`、`scale`、`angle`、`slant` | 3000 × 1200 工作画布的未偏移锚点、缩放、角度和水平斜切系数。选择左右或上下会再平移适配。精确复刻旧坐标用 `x`、`left` 且沿用原稿数值。 |
| `signature`、`signatureText` | 署名坐标 [x,y]，独立于标题。无坐标或设为 null 即关闭。给出坐标时默认 Diko，可改成短名字。其他画幅按底边缩放。 |
| `logo`、`logoBox`、`accent` | 本地标志图和归一化 [x,y,宽,高]，默认区域 [0.78,0.08,0.1,0.12]。品牌主色用 #RRGGBB，改变主色会走通用排版。 |
| `engine` | 默认 `auto`。完整 673 模板在有 Swift 的 macOS 上用原生字形。短标题、其他风格或其他系统走 `portable`。指定 `native` 可严格要求原生排版。 |

通用引擎使用本机字体。缺中文字体时安装 Noto Sans CJK SC 或思源黑体，拉丁字母可用 DejaVu Sans 或 Arial。不同系统的字形和字宽有差异。macOS 需要单独复用原生 673 文字层时，使用完整模板执行 `swift scripts/cover_type.swift assets/cover-zh.json 新文字层.png`，该命令只读母版字段。英文产品名和版本合写到 topic。排版程序无需访问图片服务。

## 验收

先看真实大小的图，再看约 368 px 宽的预览。X 模拟将 2.5∶1 宽图居中裁成 2∶1，在左下叠加 X Article 标签。其他画幅仅等比缩小。不同客户端的裁切和标签可能不同。检查两侧裁切、底部标签、英文多行、文字层是否压住主体。手动核对事实和关键字的实际可读性。优先删装饰或调整留白，再调字号。不要把模拟图当成原图上传。

# X 文章写作 · Diko

把一次实操、一组截图或一份草稿整理成读者能照着做的 X 长文。保留作者观点与可复制的代码，按手机阅读习惯编排段落、例子和插图。

**完整版已经内置 [Diko Cover](vendor/diko-cover/SKILL.md)。只装这个仓库就能写文章和做封面。** 如果只想做封面，可单独安装 [diko-cover](https://github.com/zhaidike123456ai-ux/diko-cover)。

## 让 Agent 安装

> 请从 https://github.com/zhaidike123456ai-ux/x-article-writing 安装完整的 X 文章写作 Skill。技能在仓库根目录，安装名为 x-article-writing。保留 vendor 下的内置封面，在 vendor/diko-cover 安装渲染依赖，无需再装独立的封面 Skill。

在新会话中明确调用 `$x-article-writing` 或「X 文章写作」。示例作者、账号、标题、素材和数字都按自己的情况替换。

> 用 $x-article-writing 把我提供的试验记录和截图写成一篇 X 长文。保留原始代码，先让我看全文。用内置 Diko Cover 设计一张中文封面，沿用 673 风格，把署名换成我的名字。

只写文章时不会自动制图或发布。原有写作方法、Q2 教学配图、旧版 673 模板和 Swift 导出脚本都在。

| 任务 | 入口 |
| --- | --- |
| 写作、改稿与版本合并 | [主技能](SKILL.md) · [写作实例](references/writing.md) |
| 图文编排、Markdown 对稿 | [图文交付](references/layout.md) |
| 正文教学图和历史原稿 | [视觉设计](references/visual-design.md) |
| 中英文封面、署名和预览 | [内置封面渲染说明](vendor/diko-cover/references/layout.md) |

## 手动安装和试跑

以下为 macOS 或 Linux 上的 Codex 示例。纯写作无需渲染环境。检查 Markdown 使用 Python 3，生成完整封面需要 Node.js 20+、npm 和本机字体。中文推荐苹方或 Noto Sans CJK SC。

```sh
skills="${CODEX_HOME:-$HOME/.codex}/skills"
mkdir -p "$skills"
git clone https://github.com/zhaidike123456ai-ux/x-article-writing.git "$skills/x-article-writing"
cd "$skills/x-article-writing"
npm --prefix vendor/diko-cover ci --ignore-scripts
node scripts/render_cover.mjs vendor/diko-cover/assets/cover-zh.json out/first
python3 scripts/check_article.py README.md
```

本篇排版 JSON 放在文章目录。用 `node scripts/render_cover.mjs 本篇.json 新输出目录` 输出高清封面、透明字层、预览和检查报告。默认保持 Diko 署名，可设置 `signatureText` 修改或用 `"signature": null` 关闭。预览只是裁切模拟。

## 内置版本

[内置源码](vendor/diko-cover) 随完整版一同下载，运行时不拉取另一个仓库。上游版本记录在 [diko-cover.commit](vendor/diko-cover.commit)。维护者更新内置版本时，从独立仓库已测试的提交导出完整文件树，同时更新提交和目录记录。在完整 Git 克隆中可验证已提交的目录与记录一致。

```sh
test "$(git rev-parse HEAD:vendor/diko-cover)" = "$(cat vendor/diko-cover.tree)"
```

## 许可

原创代码和 Skill 文档采用 [MIT](LICENSE)。文章里的角色画面、截图与示例素材保留用于展示排版。第三方角色、商标、字体和其他第三方素材不在本项目授权范围内。发布自己的文章时请使用有权使用的素材。

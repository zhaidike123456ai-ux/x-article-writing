"""CLI regression tests, using only synthetic Markdown and temporary files."""
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "check_article.py"


class ArticleTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.images = self.root / "assets"
        self.images.mkdir()
        for name in ["z.png", "a.png", "unused.png", "图 片(1).png"]:
            (self.images / name).touch()

    def check(self, article, *options, status=0):
        (self.root / "draft.md").write_text(article, encoding="utf-8")
        result = subprocess.run(
            [sys.executable, "-B", str(SCRIPT), "draft.md", *options],
            cwd=self.root, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            encoding="utf-8", timeout=10,
        )
        self.assertEqual(result.returncode, status, result.stdout + result.stderr)
        return result.stdout, result.stderr

    def test_plan_uses_source_order_and_nearest_prose(self):
        article = (
            "# 标题\n![](assets/z.png)\n前段\n\n## 章节\n"
            "[![描述](assets/a.png)](https://example.invalid/)\n"
            "### 子标题\n![](assets/z.png) [![](assets/a.png)](target)\n"
            "~~~md\n![](ignore.png)\n~~~\n后段\n"
            '![末图](assets/图%20片(1).png "说明")\n'
        )
        out, err = self.check(article, "--image-plan", "--expect-images", "5")
        self.assertFalse(err)
        self.assertIn("4 图  1 代码块  章节", out)
        self.assertEqual(out.splitlines()[-5:], [
            "01  首节之前（含封面）  第 2 行  z.png  前文行号 无  后文行号 3",
            "02  章节  第 6 行  a.png  前文行号 3  后文行号 12",
            "03  章节  第 8 行  z.png  前文行号 3  后文行号 12",
            "04  章节  第 8 行  a.png  前文行号 3  后文行号 12",
            "05  章节  第 13 行  图 片(1).png  前文行号 12  后文行号 无",
        ])
        for hidden in ["前段", "后段", "描述", "说明", "assets", "example.invalid"]:
            self.assertNotIn(hidden, out)

    def test_external_images_are_counted_but_redacted(self):
        article = (
            "## [链接](https://example.invalid/?private)\n"
            "![private](https://example.invalid/private/f.png?key=private#private)\n"
            "![](//example.invalid/g.png%3Fkey%3Dprivate)\n"
            "![](data:image/png;base64,private)\n"
        )
        out, err = self.check(article, "--image-plan", "--expect-images", "3")
        self.assertEqual(out.count("需人工复核"), 3)
        self.assertIn("f.png", out)
        self.assertIn("g.png", out)
        self.assertNotRegex(out + err, r"private|example\.invalid|https:|base64")
        self.assertIn("需人工复核", self.check(article)[0])

    def test_missing_file_still_counts(self):
        out, err = self.check("![](private/missing.png?private#private)", "--image-plan",
                              "--expect-images", "1", status=1)
        self.assertIn("合计 1 处图片引用", out)
        self.assertIn("第 1 行找不到图片 missing.png", err)
        self.assertNotIn("private", out + err)

    def test_invalid_url_does_not_leak_or_stop_plan(self):
        article = "![](https://[private/a.png)\n![](assets/z.png)"
        out, err = self.check(article, "--image-plan", "--expect-images", "2", status=1)
        self.assertIn("第 1 行图片地址无效", err)
        self.assertIn("第 2 行  z.png", out)
        self.assertNotIn("private", out + err)

    def test_count_validation(self):
        self.check("纯文字", "--expect-images", "0")
        _, err = self.check("![](assets/a.png)", "--expect-images", "2", status=1)
        self.assertIn("预期 2 处图片引用，实际 1 处", err)
        self.check("", "--expect-images", "-1", status=2)
        self.check("", "--images-only", status=2)

    def test_inline_code_is_not_an_image_but_is_compared(self):
        article = (
            "示例 `![](fake.png)` 和 `` ` ![](fake.png) `` 之后 ![](assets/a.png)\n"
            "```![](fake.png)```\n"
            "```md\n![](fake.png)\n```\n"
        )
        (self.root / "base.md").write_text(article, encoding="utf-8")
        options = ["--expect-images", "1", "--compare", "base.md", "--images-only"]
        out, _ = self.check(article, *options)
        self.assertIn("合计 1 处图片引用，1 个代码块", out)
        _, err = self.check(article.replace("fake", "changed", 1), *options, status=1)
        self.assertIn("正文有差异", err)
        self.assertNotIn("找不到图片", err)

    def test_legacy_compare_preserves_code_and_ignores_standalone_images(self):
        base = "正文\n![](old.png)\n~~~\ncode\n~~~\n"
        (self.root / "base.md").write_text(base, encoding="utf-8")
        new = base.replace("![](old.png)", "[![](assets/a.png)](target)\n")
        self.check(new, "--compare", "base.md", "--images-only", "--image-plan")
        _, err = self.check(new.replace("code", "change"), "--compare", "base.md", status=1)
        self.assertIn("代码块有差异", err)
        _, err = self.check("~~~\n![](ignore.png)", "--expect-images", "0", status=1)
        self.assertIn("代码围栏未闭合", err)


if __name__ == "__main__":
    unittest.main()

#!/usr/bin/env python3
"""Read-only checks for a local Markdown article. No network requests."""
import argparse
import re
import sys
from bisect import bisect_left, bisect_right
from difflib import SequenceMatcher
from pathlib import Path
from typing import NamedTuple
from urllib.parse import unquote, urlsplit

FENCE = re.compile(r"^ {0,3}(`{3,}|~{3,})(.*)$")
INLINE_CODE = re.compile(r"(?<![\\`])(`+)(?!`).*?(?<!`)\1(?!`)")
HEADING = re.compile(r"^ {0,3}#{1,6}(?:\s|$)")
IMAGE = re.compile(
    r'!\[[^\]\n]*\]\(\s*(?:<([^>]+)>|((?:[^()\s]|\([^()]*\))+))'
    r'(?:\s+(?:"[^"]*"|\x27[^\x27]*\x27))?\s*\)'
)
LINKED_IMAGE = re.compile(r"^\[(!\[.*\]\(.*\))\]\(.+\)$")
EMPTY_LINK = re.compile(r"\[\]\((?:[^()]|\([^()]*\))*\)")


class Picture(NamedTuple):
    line: int
    section: str
    name: str
    remote: bool


def section_name(title, number):
    # A heading can itself contain a link or a signed image URL.
    if re.search(r"//|\]\s*\(|\w+=|\b(?:www\.|[a-z][a-z0-9+.-]*:\S)", title, re.I):
        return f"第 {number} 行小节"
    return title


def picture_name(path):
    # Keep paths and query parameters private, including escaped delimiters.
    name = re.split(r"[?#]|[&;][^/]*=", path, maxsplit=1)[0].replace("\\", "/").split("/")[-1]
    return "".join(c for c in name if c.isprintable()) or "（无文件名）"


def parse(path, check_files, images=None):
    sections = [["首节之前（含封面）", 0, 0]]
    blocks, body, errors = [], [], []
    start, marker, buf = 0, "", []
    for number, line in enumerate(path.read_text(encoding="utf-8-sig").split("\n"), 1):
        fence = FENCE.match(line)
        if marker:
            buf.append(line)
            if (fence and fence[1][0] == marker[0] and len(fence[1]) >= len(marker)
                    and not fence[2].strip()):
                blocks.append((start, "\n".join(buf)))
                sections[-1][2] += 1
                marker = ""
            continue
        if fence and (fence[1][0] == "~" or "`" not in fence[2]):
            start, marker, buf = number, fence[1], [line]
            body.append((number, "<CODE>"))
            continue
        if line.startswith("## "):
            sections.append([section_name(line[3:].strip(), number), 0, 0])
        # Mask only for image detection. Comparison needs the original line.
        for match in IMAGE.finditer(INLINE_CODE.sub("<CODE>", line)):
            sections[-1][1] += 1
            if not check_files:
                continue
            try:
                url = urlsplit(match[1] or match[2])
            except ValueError:
                errors.append(f"第 {number} 行图片地址无效")
                if images is not None:
                    images.append(Picture(number, sections[-1][0], "（地址无效）", True))
                continue
            remote = bool(url.netloc) or url.scheme not in ("", "file")
            src = unquote(url.path)
            name = picture_name(src) if not remote or url.netloc else "（外部资源）"
            if images is not None:
                images.append(Picture(number, sections[-1][0], name, remote))
            if remote:
                continue
            target = Path(src).expanduser()
            if not (path.parent / target).is_file():
                errors.append(f"第 {number} 行找不到图片 {name}")
        stripped = line.strip()
        linked = LINKED_IMAGE.fullmatch(stripped)
        if stripped and not IMAGE.fullmatch(linked[1] if linked else stripped):
            body.append((number, line))
    if marker:
        errors.append(f"{path} 第 {start} 行代码围栏未闭合")
    return sections, blocks, body, errors


def print_plan(images, body):
    prose = []
    for number, line in body:
        if line == "<CODE>" or HEADING.match(line):
            continue
        # A row of several pictures can include linked pictures.
        text = IMAGE.sub("", INLINE_CODE.sub("<CODE>", line))
        if EMPTY_LINK.sub("", text).strip():
            prose.append(number)
    for index, pic in enumerate(images, 1):
        left, right = bisect_left(prose, pic.line), bisect_right(prose, pic.line)
        before = prose[left - 1] if left else "无"
        after = prose[right] if right < len(prose) else "无"
        note = "  外链，需人工复核" if pic.remote else ""
        print(f"{index:02d}  {pic.section}  第 {pic.line} 行  {pic.name}"
              f"  前文行号 {before}  后文行号 {after}{note}")


def compare(old, new, label):
    matcher = SequenceMatcher(None, [v for _, v in old], [v for _, v in new], autojunk=False)
    for op, i, j, k, m in matcher.get_opcodes():
        if op == "equal":
            continue
        def span(items, a, b):
            return f"第 {items[a][0]}–{items[b-1][0]} 行" if a < b else "无"
        yield f"{label}有差异，底稿{span(old,i,j)}，当前稿{span(new,k,m)}"


def main():
    p = argparse.ArgumentParser(description="检查 Markdown 配图、围栏代码和改稿范围")
    p.add_argument("article", type=Path)
    p.add_argument("--compare", type=Path, help="与指定底稿比较代码块")
    p.add_argument("--images-only", action="store_true", help="另查独立配图行之外的文字")
    p.add_argument("--image-plan", action="store_true", help="按原文顺序列出每处图片及前后正文行号")
    p.add_argument("--expect-images", type=int, metavar="N", help="检查图片引用次数（含重复和外链）")
    args = p.parse_args()
    if args.images_only and not args.compare:
        p.error("--images-only 需要 --compare 指定底稿")
    if args.expect_images is not None and args.expect_images < 0:
        p.error("--expect-images 需要非负整数")
    images = []
    sections, blocks, body, errors = parse(args.article, True, images)
    for title, pics, count in sections:
        print(f"{pics} 图  {count} 代码块  {title}")
    print(f"合计 {len(images)} 处图片引用，{len(blocks)} 个代码块")
    if args.image_plan:
        print_plan(images, body)
    elif any(pic.remote for pic in images):
        print("外链图片未联网检查，需人工复核")
    if args.expect_images is not None and args.expect_images != len(images):
        errors.append(f"预期 {args.expect_images} 处图片引用，实际 {len(images)} 处")
    if args.compare:
        _, old_blocks, old_body, old_errors = parse(args.compare, False)
        errors.extend(old_errors)
        errors.extend(compare(old_blocks, blocks, "代码块"))
        if args.images_only:
            errors.extend(compare(old_body, body, "正文"))
    for error in errors:
        print(error, file=sys.stderr)
    return int(bool(errors))


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, UnicodeError, ValueError) as exc:
        sys.exit(str(exc))

#!/usr/bin/env python3
"""Read-only checks for a local Markdown article. No network requests."""
import argparse
import re
import sys
from difflib import SequenceMatcher
from pathlib import Path
from urllib.parse import unquote, urlsplit

FENCE = re.compile(r"^ {0,3}(`{3,}|~{3,})(.*)$")
IMAGE = re.compile(
    r'!\[[^\]\n]*\]\(\s*(?:<([^>]+)>|((?:[^()\s]|\([^()]*\))+))'
    r'(?:\s+(?:"[^"]*"|\x27[^\x27]*\x27))?\s*\)'
)
LINKED_IMAGE = re.compile(r"^\[(!\[.*\]\(.*\))\]\(.+\)$")


def parse(path, check_files):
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
        if fence:
            start, marker, buf = number, fence[1], [line]
            body.append((number, "<CODE>"))
            continue
        if line.startswith("## "):
            sections.append([line[3:].strip(), 0, 0])
        for match in IMAGE.finditer(line):
            sections[-1][1] += 1
            if not check_files:
                continue
            url = urlsplit(match[1] or match[2])
            if url.netloc or url.scheme not in ("", "file"):
                continue
            target = Path(unquote(url.path)).expanduser()
            if not (path.parent / target).is_file():
                errors.append(f"第 {number} 行找不到图片 {target}")
        stripped = line.strip()
        linked = LINKED_IMAGE.fullmatch(stripped)
        if stripped and not IMAGE.fullmatch(linked[1] if linked else stripped):
            body.append((number, line))
    if marker:
        errors.append(f"{path} 第 {start} 行代码围栏未闭合")
    return sections, blocks, body, errors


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
    args = p.parse_args()
    if args.images_only and not args.compare:
        p.error("--images-only 需要 --compare 指定底稿")
    sections, blocks, body, errors = parse(args.article, True)
    for title, pics, count in sections:
        print(f"{pics} 图  {count} 代码块  {title}")
    print(f"合计 {sum(row[1] for row in sections)} 处图片引用，{len(blocks)} 个代码块")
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

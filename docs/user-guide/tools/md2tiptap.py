# Chuyển Markdown tối giản -> JSON Tiptap (StarterKit + Image) để đổ vào documents.content.
# Hỗ trợ: "## "/"### " tiêu đề, đoạn văn, "- " danh sách, "1. " danh sách số, "> " khung ghi chú, "---",
# inline **đậm**, `code`, [chữ](link). Link "#t=95" = mốc tua video trên trang xem tài liệu.
# Dùng: python md2tiptap.py input.md > output.json
import json
import re
import sys

INLINE = re.compile(r"\*\*(.+?)\*\*|`(.+?)`|\[(.+?)\]\((.+?)\)")


def inline(text):
    out, pos = [], 0

    def push(t, marks=None):
        if t:
            node = {"type": "text", "text": t}
            if marks:
                node["marks"] = marks
            out.append(node)

    for m in INLINE.finditer(text):
        push(text[pos:m.start()])
        if m.group(1) is not None:
            # cho phép link bên trong đậm: tách tiếp rồi gắn thêm mark bold
            for n in inline(m.group(1)):
                n["marks"] = n.get("marks", []) + [{"type": "bold"}]
                out.append(n)
        elif m.group(2) is not None:
            push(m.group(2), [{"type": "code"}])
        else:
            push(m.group(3), [{"type": "link", "attrs": {"href": m.group(4), "target": "_blank",
                                                        "rel": "noopener noreferrer nofollow", "class": None}}])
        pos = m.end()
    push(text[pos:])
    return out


def para(text):
    content = inline(text)
    return {"type": "paragraph", "content": content} if content else {"type": "paragraph"}


def convert(md):
    blocks = [b for b in re.split(r"\n\s*\n", md.strip()) if b.strip()]
    doc = []
    for b in blocks:
        lines = [l.rstrip() for l in b.splitlines()]
        first = lines[0]
        if first.startswith("### "):
            doc.append({"type": "heading", "attrs": {"level": 3}, "content": inline(first[4:])})
        elif first.startswith("## "):
            doc.append({"type": "heading", "attrs": {"level": 2}, "content": inline(first[3:])})
        elif first == "---":
            doc.append({"type": "horizontalRule"})
        elif first.startswith("> "):
            inner, prev = [], None
            for l in (l[2:] if l.startswith("> ") else l.lstrip(">") for l in lines):
                kind = bool(re.match(r"(- |\d+\. )", l))
                if prev is not None and kind != prev:
                    inner.append("")  # đoạn văn <-> danh sách trong khung ghi chú: tách khối
                inner.append(l)
                prev = kind
            inner = convert("\n".join(inner))
            doc.append({"type": "blockquote", "content": inner})
        elif first.startswith("- "):
            doc.append({"type": "bulletList", "content": [
                {"type": "listItem", "content": [para(l[2:])]} for l in lines]})
        elif re.match(r"\d+\. ", first):
            doc.append({"type": "orderedList", "attrs": {"start": 1, "type": None}, "content": [
                {"type": "listItem", "content": [para(re.sub(r"^\d+\. ", "", l))]} for l in lines]})
        else:
            doc.append(para(" ".join(lines)))
        # tiêu đề / danh sách nằm liền nhau trong 1 khối (không dòng trống) -> báo để sửa nguồn
        if first.startswith(("#", "- ")) and any(l.startswith(("#", "> ")) for l in lines[1:]):
            sys.exit(f"Khối trộn nhiều loại, cần dòng trống: {first[:40]}")
    return doc


if __name__ == "__main__":
    md = open(sys.argv[1], encoding="utf-8").read()
    sys.stdout.buffer.write(json.dumps({"type": "doc", "content": convert(md)}, ensure_ascii=False).encode("utf-8"))

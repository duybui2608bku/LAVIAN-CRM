/**
 * Trợ lý CRM đọc trang Tài liệu (openspec `crm-assistant`): đổi nội dung Tiptap thành chữ, chọn phần gửi cho AI. File thuần, có test.
 * Ai được đọc tài liệu nào do RLS (can_view_document) quyết định trước khi vào đây. PDF và video không có chữ nên không đọc được.
 */
import type { JSONContent } from "@tiptap/react";

export type AssistantDoc = { id: string; title: string; sections: string[] };

const SECTION = 1500; // ký tự mỗi đoạn: tài liệu không có tiêu đề con vẫn chia nhỏ được
/** Tổng chữ tài liệu mỗi câu hỏi (~11.000 token, khoảng 55đ). Đủ chỗ thì gửi hết, vượt thì chọn đoạn khớp câu hỏi. */
const BUDGET = 24_000;

const inline = (n: JSONContent): string => (n.type === "hardBreak" ? "\n" : (n.text ?? (n.content ?? []).map(inline).join("")));

function lines(n: JSONContent, indent = ""): string[] {
  const kids = n.content ?? [];
  switch (n.type) {
    case "heading": return [`# ${inline(n).trim()}`];
    case "paragraph": case "codeBlock": return [indent + inline(n).trim()];
    case "bulletList": case "orderedList":
      return kids.flatMap((li, i) => {
        const [first = "", ...rest] = (li.content ?? []).flatMap((c) => lines(c, c.type?.endsWith("List") ? `${indent}  ` : ""));
        return [`${indent}${n.type === "orderedList" ? `${(n.attrs?.start ?? 1) + i}.` : "-"} ${first}`, ...rest];
      });
    default: return kids.flatMap((c) => lines(c, indent));
  }
}

/** Nội dung → các đoạn, mỗi đoạn mở đầu bằng tiêu đề của nó. */
export function docSections(content: JSONContent | null): string[] {
  const out: string[] = [];
  let head = "", body = "";
  const flush = () => {
    if (body) out.push(head ? `${head}\n${body}` : body);
    body = "";
  };
  for (const line of content ? lines(content) : []) {
    if (!line.trim()) continue;
    if (line.startsWith("# ")) {
      flush();
      head = line;
      continue;
    }
    if (body.length + line.length > SECTION) flush();
    body += body ? `\n${line}` : line;
  }
  flush();
  return out;
}

/** Bỏ dấu, chữ thường: gõ "nghi phep" vẫn khớp "nghỉ phép". */
const words = (s: string) => new Set(s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase().match(/[a-z0-9]{2,}/g));

/** Chọn đoạn vừa `budget`: từ hiếm trong câu hỏi khớp nhiều thì được chọn trước. Giữ thứ tự tài liệu và đoạn. */
export function pickDocs(docs: readonly AssistantDoc[], query: string, budget = BUDGET): AssistantDoc[] {
  const all = docs.flatMap((d) => d.sections.map((text) => ({ d, text, words: words(`${d.title} ${text}`) })));
  if (all.reduce((n, s) => n + s.text.length, 0) <= budget) return docs.filter((d) => d.sections.length);
  const weight = [...words(query)].map((w) => ({ w, idf: Math.log(1 + all.length / (1 + all.filter((s) => s.words.has(w)).length)) }));
  const ranked = all.map((s) => ({ s, score: weight.reduce((n, { w, idf }) => n + (s.words.has(w) ? idf : 0), 0) })).sort((a, b) => b.score - a.score);
  const chosen = new Set<(typeof all)[number]>();
  let left = budget;
  for (const { s } of ranked) if (s.text.length <= left) {
    chosen.add(s);
    left -= s.text.length;
  }
  return docs.flatMap((d) => {
    const sections = all.filter((s) => s.d === d && chosen.has(s)).map((s) => s.text);
    return sections.length ? [{ ...d, sections }] : [];
  });
}

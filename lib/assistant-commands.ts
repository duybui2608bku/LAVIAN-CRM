/**
 * Lệnh gạch chéo của Trợ lý CRM (openspec `assistant-commands`). File thuần, có test.
 * `help` đứng đầu: gõ "/" rồi lỡ Enter thì không mất hội thoại.
 */
export const COMMANDS = ["help", "new", "revenue", "ads", "feedback"] as const;
export type Command = (typeof COMMANDS)[number];

/** Bỏ dấu do bộ gõ tiếng Việt tự thêm: "ád" → "ad", "neư" → "new". */
const plain = (s: string) => s.toLowerCase().normalize("NFC").replace(/ư/g, "w").replace(/đ/g, "d").normalize("NFD").replace(/\p{M}/gu, "");

/** Các chữ của `typed` có đủ và đúng thứ tự trong `name`, cùng chữ đầu. Telex nuốt chữ lặp ("feed" → "fêd") nên không so liền mạch. */
function fits(typed: string, name: string): boolean {
  if (!typed) return true;
  if (typed[0] !== name[0]) return false;
  let at = 0;
  return [...typed].every((c) => { at = name.indexOf(c, at) + 1; return at > 0; });
}

/** Lệnh khớp với ô nhập. `null`: không phải lệnh, là câu hỏi bình thường. `[]`: gõ sai lệnh. */
export function matchCommands(draft: string, allowed: readonly Command[] = COMMANDS): Command[] | null {
  const typed = /^\s*\/(\S*)\s*$/.exec(draft)?.[1];
  return typed === undefined ? null : allowed.filter((c) => fits(plain(typed), c));
}

import type { MessageInstance } from "antd/es/message/interface";

/**
 * Thông báo nhanh toàn app — chữ ký giữ như sonner cũ (`toast.success(msg)`).
 * Chạy trên `App.useApp().message` để ăn theme/dark mode của ConfigProvider;
 * instance được gắn bởi `<ToastBridge />` trong AntdProvider.
 */
let api: MessageInstance | null = null;

export function bindToast(instance: MessageInstance) {
  api = instance;
}

type Content = React.ReactNode;

/** Thông báo lỗi gần nhất, giữ 5 phút: Trợ lý CRM giải thích khi người dùng hỏi "lỗi này là sao". */
let lastError: string | null = null;
let forget: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function setLastError(text: string | null) {
  clearTimeout(forget);
  lastError = text;
  if (text) forget = setTimeout(() => setLastError(null), 5 * 60_000);
  listeners.forEach((l) => l());
}

export const lastErrorStore = {
  get: () => lastError,
  clear: () => setLastError(null),
  subscribe: (l: () => void) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};

export const toast = {
  success: (content: Content) => void api?.success(content),
  error: (content: Content) => {
    if (typeof content === "string" && content) setLastError(content);
    api?.error(content);
  },
  info: (content: Content) => void api?.info(content),
  warning: (content: Content) => void api?.warning(content),
};

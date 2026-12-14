import { ZodError } from "zod";

const FALLBACK_MESSAGE = "Đã xảy ra lỗi không mong muốn. Vui lòng thử lại.";

/** Lỗi chuẩn hoá dùng chung toàn app. */
export class AppError extends Error {
  code: string;
  status?: number;

  constructor(
    message: string,
    options?: { code?: string; status?: number; cause?: unknown },
  ) {
    super(message, options?.cause ? { cause: options.cause } : undefined);
    this.name = "AppError";
    this.code = options?.code ?? "UNKNOWN";
    this.status = options?.status;
  }
}

export function isAppError(err: unknown): err is AppError {
  return err instanceof AppError;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

/**
 * Ghi lỗi ra log máy chủ (Vercel → Logs). `error` = DB, hết giờ chờ, lỗi code; `warn` = Error thường
 * (dịch vụ ngoài báo lỗi, hoặc câu báo cho người dùng). Giá trị trong ngoặc / ngoặc kép và chuỗi số dài bị che:
 * message của Postgres hay kèm dữ liệu người dùng gõ (SĐT, tên).
 */
function report(level: "error" | "warn", code: string, message: string) {
  const safe = message.replace(/"[^"]*"|\([^)]*\)/g, "…").replace(/\+?\d[\d\s().-]{5,}\d/g, "…").slice(0, 300);
  console[level](`[app] ${code}: ${safe}`);
}

/**
 * Gom lỗi từ mọi nguồn (Supabase / Zod / Error / giá trị lạ) về một
 * `AppError`. Luôn trả về AppError, không bao giờ ném thêm.
 */
export function normalizeError(err: unknown): AppError {
  if (isAppError(err)) return err;

  // AbortSignal.timeout(15_000) ở các lời gọi dịch vụ ngoài (SMAX, Facebook, Pancake, Google).
  if (isRecord(err) && err.name === "TimeoutError") {
    report("error", "TIMEOUT", "dịch vụ ngoài không trả lời sau 15 giây");
    return new AppError("Không trả lời sau 15 giây. Thử lại sau ít phút.", { code: "TIMEOUT", cause: err });
  }

  if (err instanceof ZodError) {
    const message =
      err.issues.map((i) => i.message).join("; ") || FALLBACK_MESSAGE;
    return new AppError(message, {
      code: "VALIDATION_ERROR",
      status: 400,
      cause: err,
    });
  }

  // Supabase (PostgrestError là object thường, AuthError là Error) — nhận diện
  // qua các field đặc trưng để không nuốt nhầm Error generic.
  // ponytail: heuristic theo field; đủ cho supabase-js v2.
  if (
    isRecord(err) &&
    typeof err.message === "string" &&
    ("code" in err || "status" in err || "details" in err || "hint" in err)
  ) {
    // P0001 = `raise exception` trong hàm DB: luật nghiệp vụ từ chối, không phải sự cố.
    if (err.code !== "P0001") report("error", typeof err.code === "string" ? err.code : "SUPABASE_ERROR", err.message);
    return new AppError(err.message, {
      code: typeof err.code === "string" ? err.code : "SUPABASE_ERROR",
      status: typeof err.status === "number" ? err.status : undefined,
      cause: err,
    });
  }

  if (err instanceof Error) {
    report(err.name === "Error" ? "warn" : "error", err.name, err.message);
    return new AppError(err.message || FALLBACK_MESSAGE, {
      code: "ERROR",
      cause: err,
    });
  }

  report("error", "UNKNOWN", typeof err);
  return new AppError(FALLBACK_MESSAGE, { code: "UNKNOWN" });
}

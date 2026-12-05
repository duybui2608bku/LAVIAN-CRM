import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Client đăng nhập riêng cho lead-form (nhúng iframe SMAX): iframe khác site nên cookie SameSite=Lax của CRM
// không được gửi → lưu phiên ở localStorage (trình duyệt chặn storage thì supabase-js tự dùng bộ nhớ, chỉ là không nhớ).
// Server action nhận access token qua `leadToken()` và tự xác thực (lib/lead-auth.ts).
let client: SupabaseClient | null = null;

export function leadAuthClient() {
  client ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { storageKey: "lavian-lead-auth", persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  return client;
}

/** Access token hiện tại (tự refresh khi hết hạn) — "" khi chưa đăng nhập. */
export async function leadToken() {
  const { data } = await leadAuthClient().auth.getSession();
  return data.session?.access_token ?? "";
}

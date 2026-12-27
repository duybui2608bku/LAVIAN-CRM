export type UserRole = "admin" | "user";
export type UserStatus = "active" | "banned";
export const DEPARTMENTS = [
  "telesales", "telesales_leader", "technician", "technician_leader", "sales", "sales_leader", "customer_care",
] as const;
export type UserDepartment = (typeof DEPARTMENTS)[number];
/** Bộ phận được chọn làm nhân viên Telesales phụ trách khách/lịch (leader cũng là Telesales). */
export const TELESALES_DEPARTMENTS: readonly string[] = ["telesales", "telesales_leader"];
/** Họ Sales / Master: được chọn làm Sales / Master, nhận việc như bộ phận gốc. "Chỉ của mình" vẫn so `technician` đúng nghĩa. */
export const SALES_DEPARTMENTS: readonly string[] = ["sales", "sales_leader"];
export const TECHNICIAN_DEPARTMENTS: readonly string[] = ["technician", "technician_leader"];

/**
 * Bộ phận được chọn làm kiêm nhiệm (openspec `extra-department`): chỉ cộng thêm quyền + tài liệu.
 * ponytail: chỉ CSKH. Bộ phận khác còn luật riêng theo `department` (trạng thái khách đến, nhận tour, báo cáo…), sửa các luật đó trước khi thêm vào đây.
 */
export const EXTRA_DEPARTMENTS: readonly UserDepartment[] = ["customer_care"];
/** Kiêm nhiệm hợp lệ với bộ phận chính, không thì null (khớp ràng buộc profiles_extra_department_check). */
export const validExtra = (department: string | null, extra: string | null): UserDepartment | null =>
  department ? EXTRA_DEPARTMENTS.find((d) => d === extra && d !== department) ?? null : null;

/** Hồ sơ người dùng — ánh xạ bảng `public.profiles` (mật khẩu sống ở auth.users). */
export interface Profile {
  id: string;
  email: string;
  user_name: string;
  avatar_url: string | null;
  role: UserRole;
  status: UserStatus;
  department: UserDepartment | null; // null = chưa gán bộ phận
  extra_department: UserDepartment | null; // kiêm nhiệm: cộng thêm quyền của bộ phận này
  smax_user_id: string | null; // user_id nhân viên trên SMAX (ai nhắn khách ở trang Chăm sóc)
  created_at: string;
}

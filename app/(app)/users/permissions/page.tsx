import { PermissionsEditor } from "@/components/users/permissions-editor";
import { openPage } from "@/lib/auth";
import { must } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";

// Phân quyền theo bộ phận (menu con của Người dùng). Chỉ quản trị viên (openPage).
export default async function PermissionsPage() {
  await openPage("/users/permissions");
  const db = await createClient();
  const [access, profiles] = await Promise.all([
    db.from("department_permissions").select("department, permissions"),
    db.from("profiles").select("department").eq("status", "active").not("department", "is", null),
  ]);
  const members: Record<string, number> = {};
  for (const p of must(profiles)) members[p.department] = (members[p.department] ?? 0) + 1;

  return (
    <PermissionsEditor
      initial={Object.fromEntries(must(access).map((r) => [r.department, r.permissions as string[]]))}
      members={members}
    />
  );
}

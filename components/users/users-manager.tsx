"use client";

import { useMemo, useState, useTransition } from "react";
import { Avatar, Button, Form, Input, Modal, type TableProps } from "antd";
import { useTranslations } from "next-intl";
import { Ban, KeyRound, PanelRightOpen, ShieldCheck, User, UserPlus } from "lucide-react";

import {
  createUser,
  resetPassword,
  setUserAvatar,
  setUserDepartment,
  setUserSmaxId,
  setUserStatus,
} from "@/app/(app)/users/actions";
import { StatusTag } from "@/components/common/cells";
import { ClearableSelect } from "@/components/common/clearable-select";
import { useConfirm } from "@/components/common/confirm-action";
import { DataTable } from "@/components/common/data-table";
import { SearchInput } from "@/components/common/filter-controls";
import { FormDrawer } from "@/components/common/form-drawer";
import { RowActions } from "@/components/common/row-actions";
import { ImageUpload } from "@/components/common/image-upload";
import { Page, PageHeader, PageToolbar } from "@/components/layout/page";
import { toast } from "@/lib/toast";
import { DEPARTMENTS, TELESALES_DEPARTMENTS, validExtra, type Profile, type UserDepartment } from "@/types/user";

const NO_DEPT = "none"; // giá trị lọc "Chưa gán bộ phận"

export function UsersManager({
  profiles,
  currentUserId,
}: {
  profiles: Profile[];
  currentUserId: string;
}) {
  const t = useTranslations("users");
  const [query, setQuery] = useState("");
  const [role, setRole] = useState(""); // "" = tất cả
  const [department, setDepartment] = useState(""); // "" = tất cả, NO_DEPT = chưa gán
  const [createOpen, setCreateOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<Profile | null>(null);
  const [editId, setEditId] = useState<string | null>(null); // drawer sửa người dùng
  const confirm = useConfirm();
  const rows = profiles;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (p) =>
        (!q ||
          p.user_name.toLowerCase().includes(q) ||
          p.email.toLowerCase().includes(q)) &&
        (!role || p.role === role) &&
        (!department || (p.department ?? NO_DEPT) === department || p.extra_department === department),
    );
  }, [rows, query, role, department]);

  const departmentOptions = DEPARTMENTS.map((d) => ({
    value: d,
    label: t(`dept_${d}`),
  }));

  const toggleBan = async (p: Profile) => {
    const next = p.status === "banned" ? "active" : "banned";
    const res = await setUserStatus(p.id, next);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(next === "banned" ? t("bannedOk") : t("unbannedOk"));
  };

  const columns: TableProps<Profile>["columns"] = [
    {
      title: t("colName"),
      dataIndex: "user_name",
      width: 280,
      // Hover dòng → icon mở drawer sửa (cột rộng cố định + tên flex-1 → icon thẳng hàng; cảm ứng: luôn hiện).
      render: (v: string, p) => (
        <div className="flex items-center gap-2">
          <Avatar size={28} src={p.avatar_url || undefined} icon={<User className="size-4" />} alt="" className="shrink-0" />
          <span className="min-w-0 flex-1 truncate font-medium">{v || "—"}</span>
          <Button
            type="text"
            size="small"
            aria-label={t("editTitle")}
            title={t("editTitle")}
            icon={<PanelRightOpen className="size-4" />}
            className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
            onClick={() => setEditId(p.id)}
          />
        </div>
      ),
    },
    { title: t("colEmail"), dataIndex: "email" },
    {
      title: t("colRole"),
      dataIndex: "role",
      render: (role: Profile["role"]) => t(`role_${role}`),
    },
    {
      title: t("colDepartment"),
      dataIndex: "department",
      render: (_, p) => (p.department
        ? [p.department, p.extra_department].flatMap((d) => (d ? t(`dept_${d}`) : [])).join(" + ")
        : <span className="text-muted-foreground">—</span>),
    },
    {
      title: t("colSmaxId"),
      dataIndex: "smax_user_id",
      // Telesales đang làm mà chưa ghép → cột hội thoại ở Báo cáo Telesales trống.
      render: (v: string | null, p) => !v && p.status === "active" && TELESALES_DEPARTMENTS.includes(p.department ?? "")
        ? <StatusTag color="orange" label={t("smaxMissing")} />
        : <span className="font-mono text-xs">{v || <span className="text-muted-foreground">—</span>}</span>,
    },
    {
      title: t("colStatus"),
      dataIndex: "status",
      // Chỉ báo khi bị khoá; đang hoạt động là mặc định → để trống.
      render: (status: Profile["status"]) =>
        status === "banned" ? <StatusTag color="red" label={t("status_banned")} /> : null,
    },
    {
      title: t("colCreated"),
      dataIndex: "created_at",
      render: (v: string) => (
        <span className="text-muted-foreground">{new Date(v).toLocaleDateString()}</span>
      ),
    },
    {
      title: t("colActions"),
      key: "actions",
      align: "right",
      width: 72,
      render: (_, p) => {
        const banned = p.status === "banned";
        return (
          <RowActions
            label={t("colActions")}
            items={[
              {
                icon: <KeyRound className="size-4" />,
                label: t("resetPassword"),
                onSelect: () => setResetTarget(p),
              },
              {
                icon: banned ? <ShieldCheck className="size-4" /> : <Ban className="size-4" />,
                label: banned ? t("unban") : t("ban"),
                danger: !banned,
                disabled: p.id === currentUserId,
                onSelect: () =>
                  confirm({
                    title: banned ? t("unban") : t("ban"),
                    content: p.email,
                    okText: banned ? t("unban") : t("ban"),
                    cancelText: t("cancel"),
                    onOk: () => toggleBan(p),
                  }),
              },
            ]}
          />
        );
      },
    },
  ];

  return (
    <Page>
      <PageHeader title={t("title")} />

      <PageToolbar>
        <Button
          type="primary"
          icon={<UserPlus className="size-4" />}
          onClick={() => setCreateOpen(true)}
        >
          {t("create")}
        </Button>
        <SearchInput placeholder={t("searchPlaceholder")} value={query} onChange={setQuery} />

        <ClearableSelect
          value={role}
          onChange={setRole}
          options={(["admin", "user"] as const).map((r) => ({ value: r, label: t(`role_${r}`) }))}
          placeholder={t("allRole")}
          ariaLabel={t("colRole")}
        />
        <ClearableSelect
          value={department}
          onChange={setDepartment}
          options={[...departmentOptions, { value: NO_DEPT, label: t("noDepartment") }]}
          placeholder={t("allDepartment")}
          ariaLabel={t("colDepartment")}
        />
      </PageToolbar>

      <DataTable columns={columns} dataSource={filtered} pageSize={0} empty={t("empty")} rowClassName="group" />

      <EditUserDrawer
        key={editId ?? ""}
        target={rows.find((p) => p.id === editId) ?? null}
        departmentOptions={departmentOptions}
        onClose={() => setEditId(null)}
      />

      <CreateUserDialog open={createOpen} onClose={() => setCreateOpen(false)} />
      <ResetPasswordDialog
        target={resetTarget}
        onClose={() => setResetTarget(null)}
      />
    </Page>
  );
}

type EditValues = { avatar_url: string | null; department: string; extra_department?: string; smax_user_id: string };

/** Drawer sửa người dùng (bảng chỉ xem): ảnh đại diện · bộ phận · kiêm nhiệm · ID SMAX — chỉ gọi action cho trường đã đổi. */
function EditUserDrawer({
  target,
  departmentOptions,
  onClose,
}: {
  target: Profile | null;
  departmentOptions: { value: string; label: string }[];
  onClose: () => void;
}) {
  const t = useTranslations("users");
  const [form] = Form.useForm<EditValues>();
  const [pending, start] = useTransition();
  const main = Form.useWatch("department", form) ?? target?.department ?? "";
  const extraOptions = departmentOptions.filter((o) => validExtra(main, o.value));

  const onFinish = (v: EditValues) =>
    start(async () => {
      if (!target) return;
      const smax = (v.smax_user_id ?? "").trim();
      const avatar = v.avatar_url || null;
      const department = (v.department || null) as UserDepartment | null;
      const extra = validExtra(department, v.extra_department ?? null);
      const calls = [
        avatar && avatar !== target.avatar_url ? () => setUserAvatar(target.id, avatar) : null,
        department !== target.department || extra !== (target.extra_department ?? null)
          ? () => setUserDepartment(target.id, department, extra) : null,
        smax !== (target.smax_user_id ?? "") ? () => setUserSmaxId(target.id, smax) : null,
      ].filter((c) => c !== null);
      for (const call of calls) {
        const res = await call();
        if (res.error) return void toast.error(res.error);
      }
      if (calls.length) toast.success(t("updateOk"));
      onClose();
    });

  return (
    <FormDrawer
      open={!!target}
      onClose={onClose}
      submitText={t("save")}
      pending={pending}
      onSubmit={() => form.submit()}
    >
      <p className="mb-4 text-sm text-muted-foreground">{target?.email}</p>
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        disabled={pending}
        onFinish={onFinish}
        initialValues={{
          avatar_url: target?.avatar_url ?? null,
          department: target?.department ?? "",
          extra_department: target?.extra_department ?? "",
          smax_user_id: target?.smax_user_id ?? "",
        }}
      >
        <Form.Item name="avatar_url" label={t("avatarUrl")}>
          <ImageUpload className="rounded-full" />
        </Form.Item>
        <Form.Item name="department" label={t("colDepartment")}>
          <ClearableSelect options={departmentOptions} placeholder="—" ariaLabel={t("colDepartment")} />
        </Form.Item>
        {/* Kiêm nhiệm: chưa có bộ phận chính, hoặc bộ phận chính đã là CSKH thì không có gì để chọn. */}
        {extraOptions.length ? <Form.Item name="extra_department" label={t("colExtraDepartment")} extra={t("extraDepartmentHint")}>
          <ClearableSelect options={extraOptions} placeholder="—" ariaLabel={t("colExtraDepartment")} />
        </Form.Item> : null}
        {/* ID SMAX = ObjectId 24 ký tự hex (server kiểm lại); để trống = gỡ. */}
        <Form.Item
          name="smax_user_id"
          label={t("colSmaxId")}
          extra={t("smaxIdHint")}
          className="mb-0"
          rules={[{ pattern: /^\s*([a-f0-9]{24})?\s*$/i, message: t("smaxIdHint") }]}
        >
          <Input className="font-mono" autoComplete="off" />
        </Form.Item>
      </Form>
    </FormDrawer>
  );
}

type CreateValues = {
  email: string;
  password: string;
  user_name: string;
  avatar_url?: string | null;
  department?: string;
};

function CreateUserDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("users");
  const [form] = Form.useForm<CreateValues>();
  const [pending, start] = useTransition();

  const onFinish = (v: CreateValues) =>
    start(async () => {
      const res = await createUser({
        email: v.email,
        password: v.password,
        user_name: v.user_name,
        avatar_url: v.avatar_url || undefined,
        role: "user",
        department: (v.department || null) as UserDepartment | null,
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(t("createOk"));
      form.resetFields();
      onClose();
    });

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      submitText={t("createSubmit")}
      pending={pending}
      onSubmit={() => form.submit()}
    >
      <Form form={form} layout="vertical" requiredMark={false} onFinish={onFinish}>
        <Form.Item
          name="email"
          label={t("colEmail")}
          rules={[{ required: true, type: "email", message: t("emailInvalid") }]}
        >
          <Input type="email" autoComplete="off" />
        </Form.Item>
        <Form.Item
          name="password"
          label={t("newPassword")}
          rules={[{ required: true, min: 6, message: t("passwordMin") }]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Form.Item
          name="user_name"
          label={t("colName")}
          rules={[{ required: true, whitespace: true, message: t("nameRequired") }]}
        >
          <Input />
        </Form.Item>
        <Form.Item name="department" label={t("colDepartment")}>
          <ClearableSelect
            options={DEPARTMENTS.map((d) => ({ value: d, label: t(`dept_${d}`) }))}
            placeholder="—"
            ariaLabel={t("colDepartment")}
          />
        </Form.Item>
        <Form.Item
          name="avatar_url"
          label={t("avatarUrl")}
          className="mb-0"
        >
          <ImageUpload className="rounded-full" />
        </Form.Item>
      </Form>
    </FormDrawer>
  );
}

function ResetPasswordDialog({
  target,
  onClose,
}: {
  target: Profile | null;
  onClose: () => void;
}) {
  const t = useTranslations("users");
  const [form] = Form.useForm<{ password: string }>();
  const [pending, start] = useTransition();

  const onFinish = ({ password }: { password: string }) =>
    start(async () => {
      if (!target) return;
      const res = await resetPassword(target.id, password);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(t("resetOk"));
      onClose();
    });

  return (
    <Modal
      open={!!target}
      onCancel={onClose}
      title={t("resetTitle")}
      okText={t("resetSubmit")}
      cancelText={t("cancel")}
      confirmLoading={pending}
      onOk={() => form.submit()}
      destroyOnHidden
    >
      <p className="mb-4 text-sm text-muted-foreground">{target?.email}</p>
      <Form form={form} layout="vertical" requiredMark={false} onFinish={onFinish}>
        <Form.Item
          name="password"
          label={t("newPassword")}
          rules={[{ required: true, min: 6, message: t("passwordMin") }]}
          className="mb-0"
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
      </Form>
    </Modal>
  );
}

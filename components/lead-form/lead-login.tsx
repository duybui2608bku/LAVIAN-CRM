"use client";

import { useTransition } from "react";
import { Button, Form, Input } from "antd";
import { useTranslations } from "next-intl";

import { LanguageSelect } from "@/components/lead-form/language-select";
import { Logo } from "@/components/layout/logo";
import { leadAuthClient } from "@/lib/supabase/lead-client";
import { toast } from "@/lib/toast";

type Values = { email: string; password: string };

/** Đăng nhập lead-form bằng tài khoản CRM — đăng nhập thẳng từ trình duyệt, phiên lưu localStorage (lead-client). */
export function LeadLogin({ onSignedIn }: { onSignedIn: () => Promise<void> }) {
  const t = useTranslations("leadForm");
  const ta = useTranslations("auth");
  const [pending, start] = useTransition();

  const onFinish = (values: Values) =>
    start(async () => {
      const { error } = await leadAuthClient().auth.signInWithPassword(values);
      if (error) return void toast.error(t("loginFailed"));
      await onSignedIn(); // server kiểm tra bộ phận / trạng thái — không đủ quyền thì tự đăng xuất
    });

  return (
    <div className="flex flex-1 items-center justify-center">
      <div className="surface w-full max-w-sm space-y-5 p-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <Logo className="size-10" />
          <h1 className="text-lg font-semibold">{t("loginTitle")}</h1>
          <p className="text-sm text-muted-foreground">{t("loginHint")}</p>
        </div>
        <Form<Values> layout="vertical" requiredMark={false} onFinish={onFinish}>
          <Form.Item name="email" label={ta("email")} rules={[{ required: true, type: "email", message: ta("emailInvalid") }]}>
            <Input type="email" autoComplete="email" autoFocus />
          </Form.Item>
          <Form.Item name="password" label={ta("password")} rules={[{ required: true, message: ta("passwordRequired") }]}>
            <Input.Password autoComplete="current-password" />
          </Form.Item>
          <div className="flex gap-2">
            <LanguageSelect />
            <Button type="primary" htmlType="submit" className="flex-1" loading={pending}>{ta("signIn")}</Button>
          </div>
        </Form>
      </div>
    </div>
  );
}

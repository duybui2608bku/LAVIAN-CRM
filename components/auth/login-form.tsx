"use client";

import { useEffect, useTransition } from "react";
import { Button, Checkbox, Form, Input } from "antd";
import { useTranslations } from "next-intl";

import { signIn } from "@/lib/actions/auth";
import { toast } from "@/lib/toast";

type Values = { email: string; password: string; remember: boolean };

// Chỉ nhớ email. Mật khẩu để trình duyệt / trình quản lý mật khẩu lo (ô có autoComplete).
const EMAIL_KEY = "lavian-email";
const OLD_KEY = "lavian-login"; // bản cũ lưu cả mật khẩu dạng chữ → lấy lại email rồi xoá

function savedEmail(): string {
  try {
    const old = JSON.parse(localStorage.getItem(OLD_KEY) ?? "null")?.email;
    if (old) localStorage.setItem(EMAIL_KEY, old);
  } catch {
    // JSON hỏng → chỉ cần xoá
  }
  localStorage.removeItem(OLD_KEY);
  return localStorage.getItem(EMAIL_KEY) ?? "";
}

export function LoginForm() {
  const t = useTranslations("auth");
  const [form] = Form.useForm<Values>();
  const [pending, start] = useTransition();

  // Prefill sau mount (localStorage không có ở SSR) → không lệch hydration.
  useEffect(() => {
    const email = savedEmail();
    if (email) form.setFieldsValue({ email });
  }, [form]);

  const onFinish = (values: Values) =>
    start(async () => {
      // Lưu TRƯỚC khi gọi signIn — thành công sẽ redirect ngay.
      if (values.remember) localStorage.setItem(EMAIL_KEY, values.email);
      else localStorage.removeItem(EMAIL_KEY);
      const res = await signIn({ email: values.email, password: values.password });
      if (res?.error) toast.error(res.error);
    });

  return (
    <Form
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={{ remember: true }}
      onFinish={onFinish}
    >
      <Form.Item
        name="email"
        label={t("email")}
        rules={[{ required: true, type: "email", message: t("emailInvalid") }]}
      >
        <Input type="email" autoComplete="email" autoFocus size="large" />
      </Form.Item>
      <Form.Item
        name="password"
        label={t("password")}
        rules={[{ required: true, message: t("passwordRequired") }]}
      >
        <Input.Password autoComplete="current-password" size="large" />
      </Form.Item>
      <Form.Item name="remember" valuePropName="checked">
        <Checkbox>{t("rememberMe")}</Checkbox>
      </Form.Item>
      <Button type="primary" htmlType="submit" size="large" block loading={pending}>
        {t("signIn")}
      </Button>
    </Form>
  );
}

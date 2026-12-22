import { Button } from "antd";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { ErrorState } from "@/components/common/error-state";
import { signOutAndRedirect } from "@/lib/actions/auth";
import { getCurrentProfile } from "@/lib/auth";

export default async function BannedPage() {
  if ((await getCurrentProfile())?.status === "active") redirect("/");
  const t = await getTranslations("auth");

  return (
    <main className="flex min-h-svh">
      <ErrorState status="403" title={t("bannedTitle")} message={t("bannedBody")}>
        <form action={signOutAndRedirect}>
          <Button htmlType="submit">{t("signOut")}</Button>
        </form>
      </ErrorState>
    </main>
  );
}

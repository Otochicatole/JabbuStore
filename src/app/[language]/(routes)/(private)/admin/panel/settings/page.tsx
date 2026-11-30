import { redirect } from "next/navigation";
import { requireAdmin } from "@/features/admin/auth/requireAdmin";

export default async function AdminSettingsIndexPage({
  params,
}: {
  params: Promise<{ language: string }>;
}) {
  const { language } = await params;
  await requireAdmin(language);

  redirect(`/${language}/admin/panel/settings/pricing`);
}

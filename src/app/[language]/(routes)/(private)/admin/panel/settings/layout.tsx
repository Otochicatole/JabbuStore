import React from "react";
import { requireAdmin } from "@/features/admin/auth/requireAdmin";
import {
  SettingsProvider,
  SettingsShell,
} from "@/features/admin/settings/ui/AdminSettings";

export default async function AdminSettingsLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ language: string }>;
}) {
  const { language } = await params;
  await requireAdmin(language);

  return (
    <SettingsProvider>
      <SettingsShell>{children}</SettingsShell>
    </SettingsProvider>
  );
}

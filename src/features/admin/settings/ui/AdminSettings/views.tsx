"use client";

import React, { Suspense } from "react";
import { useI18n } from "@/shared/i18n/I18nProvider";
import { AdminLoadingState } from "@/features/admin/ui/AdminShell";
import { useAdminSettings } from "./SettingsContext";
import { PricingTab } from "./PricingTab";
import { ResellTab } from "./ResellTab";
import { RulesTab } from "./RulesTab";
import { PaymentsTab } from "./PaymentsTab";
import { TransferTab } from "./TransferTab";
import { WebhookTab } from "./WebhookTab";
import { HomeStatsTab } from "./HomeStatsTab";

export function PricingSettingsView() {
  const { t } = useI18n();
  const { settings, setSettings, loading, savingSection, savedSection, submitPricing } =
    useAdminSettings();
  if (loading) return <AdminLoadingState label={t("common.loading")} />;
  return (
    <PricingTab
      settings={settings}
      setSettings={setSettings}
      saving={savingSection === "pricing"}
      saved={savedSection === "pricing"}
      onSubmit={submitPricing}
    />
  );
}

export function ResellSettingsView() {
  const { t } = useI18n();
  const { settings, setSettings, loading, savingSection, savedSection, submitResell } =
    useAdminSettings();
  if (loading) return <AdminLoadingState label={t("common.loading")} />;
  return (
    <ResellTab
      settings={settings}
      setSettings={setSettings}
      saving={savingSection === "resell"}
      saved={savedSection === "resell"}
      onSubmit={submitResell}
    />
  );
}

export function RulesSettingsView() {
  const { t } = useI18n();
  const { settings, setSettings, loading, savingSection, savedSection, submitRules } =
    useAdminSettings();
  if (loading) return <AdminLoadingState label={t("common.loading")} />;
  return (
    <RulesTab
      settings={settings}
      setSettings={setSettings}
      saving={savingSection === "rules"}
      saved={savedSection === "rules"}
      onSubmit={submitRules}
    />
  );
}

export function PaymentsSettingsView() {
  const { t } = useI18n();
  const { settings, setSettings, loading, savingSection, savedSection, submitPaymentMethods } =
    useAdminSettings();
  if (loading) return <AdminLoadingState label={t("common.loading")} />;
  return (
    <PaymentsTab
      settings={settings}
      setSettings={setSettings}
      saving={savingSection === "paymentMethods"}
      saved={savedSection === "paymentMethods"}
      onSubmit={submitPaymentMethods}
    />
  );
}

export function TransferSettingsView() {
  const { t } = useI18n();
  const { settings, setSettings, loading, savingSection, savedSection, submitManualTransfer } =
    useAdminSettings();
  if (loading) return <AdminLoadingState label={t("common.loading")} />;
  return (
    <TransferTab
      settings={settings}
      setSettings={setSettings}
      saving={savingSection === "manualTransfer"}
      saved={savedSection === "manualTransfer"}
      onSubmit={submitManualTransfer}
    />
  );
}

export function WebhookSettingsView() {
  const { t } = useI18n();
  const { settings, setSettings, loading, savingSection, savedSection, submitWebhook } =
    useAdminSettings();
  if (loading) return <AdminLoadingState label={t("common.loading")} />;
  return (
    <Suspense fallback={<AdminLoadingState label={t("common.loading")} />}>
      <WebhookTab
        settings={settings}
        setSettings={setSettings}
        saving={savingSection === "webhook"}
        saved={savedSection === "webhook"}
        onSubmit={submitWebhook}
      />
    </Suspense>
  );
}

export function HomeStatsSettingsView() {
  const { t } = useI18n();
  const { settings, setSettings, loading, savingSection, savedSection, submitHomeStats } =
    useAdminSettings();
  if (loading) return <AdminLoadingState label={t("common.loading")} />;
  return (
    <HomeStatsTab
      settings={settings}
      setSettings={setSettings}
      onSave={submitHomeStats}
      isSaving={savingSection === "homeStats"}
      isSaved={savedSection === "homeStats"}
    />
  );
}

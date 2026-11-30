"use client";

import React, { Suspense } from "react";
import { AdminSection } from "@/features/admin/ui/AdminShell";
import { useAdminSettings } from "./SettingsContext";
import { PricingTab } from "./PricingTab";
import { ResellTab } from "./ResellTab";
import { RulesTab } from "./RulesTab";
import { PaymentsTab } from "./PaymentsTab";
import { TransferTab } from "./TransferTab";
import { WebhookTab } from "./WebhookTab";
import { HomeStatsTab } from "./HomeStatsTab";

function SettingsFormSkeleton() {
  return (
    <AdminSection className="space-y-6 animate-pulse">
      <div className="space-y-2 border-b border-white/[0.06] pb-4">
        <div className="h-5 w-48 rounded bg-white/[0.12]" />
        <div className="h-3 w-80 max-w-full rounded bg-white/[0.06]" />
      </div>
      <div className="max-w-xl space-y-4">
        <div className="space-y-2">
          <div className="h-3 w-28 rounded bg-white/[0.08]" />
          <div className="h-10 w-full rounded-md border border-white/[0.06] bg-white/[0.03]" />
        </div>
        <div className="space-y-2">
          <div className="h-3 w-36 rounded bg-white/[0.08]" />
          <div className="h-10 w-full rounded-md border border-white/[0.06] bg-white/[0.03]" />
        </div>
        <div className="h-9 w-36 rounded-md bg-accent/25" />
      </div>
    </AdminSection>
  );
}

export function PricingSettingsView() {
  const { settings, setSettings, loading, savingSection, savedSection, submitPricing } =
    useAdminSettings();
  if (loading) return <SettingsFormSkeleton />;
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
  const { settings, setSettings, loading, savingSection, savedSection, submitResell } =
    useAdminSettings();
  if (loading) return <SettingsFormSkeleton />;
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
  const { settings, setSettings, loading, savingSection, savedSection, submitRules } =
    useAdminSettings();
  if (loading) return <SettingsFormSkeleton />;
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
  const { settings, setSettings, loading, savingSection, savedSection, submitPaymentMethods } =
    useAdminSettings();
  if (loading) return <SettingsFormSkeleton />;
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
  const { settings, setSettings, loading, savingSection, savedSection, submitManualTransfer } =
    useAdminSettings();
  if (loading) return <SettingsFormSkeleton />;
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
  const { settings, setSettings, loading, savingSection, savedSection, submitWebhook } =
    useAdminSettings();
  if (loading) return <SettingsFormSkeleton />;
  return (
    <Suspense fallback={<SettingsFormSkeleton />}>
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
  const { settings, setSettings, loading, savingSection, savedSection, submitHomeStats } =
    useAdminSettings();
  if (loading) return <SettingsFormSkeleton />;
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

"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { BACKEND_URL } from "@/shared/lib/api";
import { useI18n } from "@/shared/i18n/I18nProvider";

export interface SettingsState {
  globalPriceModifierType: string;
  globalPriceModifierValue: number;
  globalPriceModifierEnabled: boolean;
  userSellModifierType: string;
  userSellModifierValue: number;
  userSellModifierEnabled: boolean;
  resellModifierType: string;
  resellModifierValue: number;
  resellModifierEnabled: boolean;
  minimumUserSellPrice: number;
  webhookUrl: string;
  usdArsRateKind: "oficial" | "blue" | "cripto";
  mercadoPagoEnabled: boolean;
  paypalEnabled: boolean;
  nowpaymentsEnabled: boolean;
  manualTransferEnabled: boolean;
  manualBankAlias: string;
  manualBankCbu: string;
  manualBankHolder: string;
  manualBankInstructions: string;
  manualCryptoAddress: string;
  manualCryptoNetwork: string;
  manualCryptoInstructions: string;
  homeStatsActiveUsers: string;
  homeStatsAvailableSkins: string;
  homeStatsTransactions: string;
  homeStatsOnlineSupport: string;
  autoRejectEnabled: boolean;
  autoRejectDays: number;
}

const DEFAULT_SETTINGS: SettingsState = {
  globalPriceModifierType: "percentage_increase",
  globalPriceModifierValue: 0,
  globalPriceModifierEnabled: false,
  userSellModifierType: "percentage_decrease",
  userSellModifierValue: 0,
  userSellModifierEnabled: false,
  resellModifierType: "percentage_increase",
  resellModifierValue: 0,
  resellModifierEnabled: false,
  minimumUserSellPrice: 1.0,
  webhookUrl: "",
  usdArsRateKind: "blue",
  mercadoPagoEnabled: true,
  paypalEnabled: true,
  nowpaymentsEnabled: true,
  manualTransferEnabled: false,
  manualBankAlias: "",
  manualBankCbu: "",
  manualBankHolder: "",
  manualBankInstructions: "",
  manualCryptoAddress: "",
  manualCryptoNetwork: "",
  manualCryptoInstructions: "",
  homeStatsActiveUsers: "150K+",
  homeStatsAvailableSkins: "45K+",
  homeStatsTransactions: "2.5M+",
  homeStatsOnlineSupport: "24/7",
  autoRejectEnabled: false,
  autoRejectDays: 1,
};

type SaveSectionKey =
  | "pricing"
  | "resell"
  | "rules"
  | "webhook"
  | "paymentMethods"
  | "manualTransfer"
  | "homeStats";

interface SettingsContextValue {
  settings: SettingsState;
  setSettings: React.Dispatch<React.SetStateAction<SettingsState>>;
  loading: boolean;
  saveError: string | null;
  clearSaveError: () => void;
  savingSection: SaveSectionKey | null;
  savedSection: SaveSectionKey | null;
  submitPricing: (e: React.FormEvent) => Promise<void>;
  submitResell: (e: React.FormEvent) => Promise<void>;
  submitWebhook: (e: React.FormEvent) => Promise<void>;
  submitPaymentMethods: (e: React.FormEvent) => Promise<void>;
  submitManualTransfer: (e: React.FormEvent) => Promise<void>;
  submitHomeStats: () => Promise<void>;
  submitRules: (e: React.FormEvent) => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

const JSON_HEADERS = {
  "Content-Type": "application/json",
  "X-Tunnel-Skip-AntiPhishing-Page": "true",
};

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const [settings, setSettings] = useState<SettingsState>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savingSection, setSavingSection] = useState<SaveSectionKey | null>(null);
  const [savedSection, setSavedSection] = useState<SaveSectionKey | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`${BACKEND_URL}/admin/marketplace/settings`, {
      credentials: "include",
      cache: "no-store",
      headers: { "X-Tunnel-Skip-AntiPhishing-Page": "true" },
    })
      .then((r) => r.json())
      .then((data) => {
        if (!active || !data || data.error) return;
        setSettings((prev) => ({
          ...prev,
          ...data,
          resellModifierType:
            data.resellModifierType ?? data.marketModifierType ?? prev.resellModifierType,
          resellModifierValue:
            data.resellModifierValue ?? data.marketModifierValue ?? prev.resellModifierValue,
          resellModifierEnabled:
            data.resellModifierEnabled ?? data.marketModifierEnabled ?? prev.resellModifierEnabled,
        }));
      })
      .catch(console.error)
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const markSaved = (section: SaveSectionKey, duration = 2500) => {
    setSavedSection(section);
    setTimeout(() => {
      setSavedSection((curr) => (curr === section ? null : curr));
    }, duration);
  };

  const runPatch = async (
    section: SaveSectionKey,
    endpoint: string,
    payload: Record<string, unknown>,
    onSuccess?: (saved: Record<string, unknown>) => void,
  ) => {
    setSavingSection(section);
    setSaveError(null);
    try {
      const res = await fetch(`${BACKEND_URL}${endpoint}`, {
        method: "PATCH",
        credentials: "include",
        headers: JSON_HEADERS,
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errPayload = await res.json().catch(() => null);
        throw new Error(errPayload?.error || t("admin.settings.saveError"));
      }
      const saved = await res.json().catch(() => ({}));
      if (onSuccess) onSuccess(saved);
      markSaved(section);
    } catch (err) {
      console.error(err);
      setSaveError(err instanceof Error ? err.message : t("admin.settings.saveError"));
    } finally {
      setSavingSection(null);
    }
  };

  const submitPricing = async (e: React.FormEvent) => {
    e.preventDefault();
    await runPatch("pricing", "/admin/marketplace/settings/pricing", {
      globalPriceModifierType: settings.globalPriceModifierType,
      globalPriceModifierValue: Number(settings.globalPriceModifierValue),
      globalPriceModifierEnabled: settings.globalPriceModifierEnabled,
    });
  };

  const submitResell = async (e: React.FormEvent) => {
    e.preventDefault();
    await runPatch(
      "resell",
      "/admin/marketplace/settings/resell",
      {
        resellModifierType: settings.resellModifierType,
        resellModifierValue: Number(settings.resellModifierValue),
        resellModifierEnabled: settings.resellModifierEnabled,
      },
      (saved) => {
        setSettings((prev) => ({
          ...prev,
          ...(saved as Partial<SettingsState>),
          resellModifierType:
            (saved.resellModifierType as string | undefined) ??
            (saved.marketModifierType as string | undefined) ??
            prev.resellModifierType,
          resellModifierValue:
            (saved.resellModifierValue as number | undefined) ??
            (saved.marketModifierValue as number | undefined) ??
            prev.resellModifierValue,
          resellModifierEnabled:
            (saved.resellModifierEnabled as boolean | undefined) ??
            (saved.marketModifierEnabled as boolean | undefined) ??
            prev.resellModifierEnabled,
        }));
      },
    );
  };

  const submitWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    await runPatch("webhook", "/admin/marketplace/settings/webhook-url", {
      webhookUrl: settings.webhookUrl || null,
    });
  };

  const submitPaymentMethods = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSection("paymentMethods");
    setSaveError(null);
    try {
      const res = await fetch(`${BACKEND_URL}/admin/marketplace/settings/payment-methods`, {
        method: "PATCH",
        credentials: "include",
        headers: JSON_HEADERS,
        body: JSON.stringify({
          mercadoPagoEnabled: settings.mercadoPagoEnabled,
          paypalEnabled: settings.paypalEnabled,
          nowpaymentsEnabled: settings.nowpaymentsEnabled,
        }),
      });
      if (!res.ok) throw new Error(t("admin.settings.saveError"));

      const conversionRes = await fetch(
        `${BACKEND_URL}/admin/marketplace/settings/currency-conversion`,
        {
          method: "PATCH",
          credentials: "include",
          headers: JSON_HEADERS,
          body: JSON.stringify({
            usdArsRateKind: settings.usdArsRateKind,
          }),
        },
      );
      if (!conversionRes.ok) throw new Error(t("admin.settings.saveError"));
      const saved = await conversionRes.json();
      setSettings((prev) => ({
        ...prev,
        ...saved,
        resellModifierType: saved.resellModifierType ?? saved.marketModifierType ?? prev.resellModifierType,
        resellModifierValue: saved.resellModifierValue ?? saved.marketModifierValue ?? prev.resellModifierValue,
        resellModifierEnabled:
          saved.resellModifierEnabled ?? saved.marketModifierEnabled ?? prev.resellModifierEnabled,
      }));
      markSaved("paymentMethods");
    } catch (err) {
      console.error(err);
      setSaveError(t("admin.settings.saveError"));
    } finally {
      setSavingSection(null);
    }
  };

  const submitManualTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    await runPatch("manualTransfer", "/admin/marketplace/settings/manual-transfer", {
      manualTransferEnabled: settings.manualTransferEnabled,
      manualBankAlias: settings.manualBankAlias,
      manualBankCbu: settings.manualBankCbu,
      manualBankHolder: settings.manualBankHolder,
      manualBankInstructions: settings.manualBankInstructions,
      manualCryptoAddress: settings.manualCryptoAddress,
      manualCryptoNetwork: settings.manualCryptoNetwork,
      manualCryptoInstructions: settings.manualCryptoInstructions,
    });
  };

  const submitHomeStats = async () => {
    await runPatch("homeStats", "/admin/marketplace/settings/home-stats", {
      homeStatsActiveUsers: settings.homeStatsActiveUsers,
      homeStatsAvailableSkins: settings.homeStatsAvailableSkins,
      homeStatsTransactions: settings.homeStatsTransactions,
      homeStatsOnlineSupport: settings.homeStatsOnlineSupport,
    });
  };

  const submitRules = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedDays = Math.max(
      1,
      Math.min(365, Math.floor(Number(settings.autoRejectDays) || 1)),
    );
    await runPatch(
      "rules",
      "/admin/marketplace/settings/rules",
      {
        autoRejectEnabled: settings.autoRejectEnabled,
        autoRejectDays: normalizedDays,
      },
      (saved) => {
        setSettings((prev) => ({
          ...prev,
          autoRejectEnabled: Boolean(saved.autoRejectEnabled),
          autoRejectDays: Number(saved.autoRejectDays) || normalizedDays,
        }));
      },
    );
  };

  return (
    <SettingsContext.Provider
      value={{
        settings,
        setSettings,
        loading,
        saveError,
        clearSaveError: () => setSaveError(null),
        savingSection,
        savedSection,
        submitPricing,
        submitResell,
        submitWebhook,
        submitPaymentMethods,
        submitManualTransfer,
        submitHomeStats,
        submitRules,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useAdminSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error("useAdminSettings must be used within SettingsProvider");
  }
  return ctx;
}

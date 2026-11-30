"use client";

import React, { useMemo } from "react";
import Image from "next/image";
import { useInventory } from "../../context/InventoryContext";
import { InventoryCard } from "../InventoryCard";
import { SteamLoginButton } from "@/shared/components/SteamLoginButton";
import { useFilters } from "@/features/filters/context/FilterContext";
import { applyFilters } from "@/features/filters/utils/applyFilters";
import { useI18n } from "@/shared/i18n/I18nProvider";

interface InventoryGridProps {
  variant?: "simple" | "sell";
}

export const InventoryGrid = ({ variant = "sell" }: InventoryGridProps) => {
  const { inventoryItems, loading, error, syncing, refetchInventory } =
    useInventory();
  const { t } = useI18n();
  const filters = useFilters();
  const filteredItems = useMemo(
    () => applyFilters(inventoryItems, filters),
    [inventoryItems, filters],
  );

  const gridCols =
    variant === "sell"
      ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"
      : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4";

  if (loading) {
    return (
      <div className={`grid gap-6 ${gridCols}`}>
        {[...Array(8)].map((_, i) => (
          <div
            key={i}
            className="group relative flex flex-col bg-card rounded-2xl p-4 border border-white/5 animate-pulse"
          >
            {/* 1. Item Name Skeleton at the very top */}
            <div className="mb-2">
              <div className="w-32 h-3 bg-white/5 rounded-full" />
            </div>

            {/* 2. Compact Info Panel Skeleton below the name */}
            <div className="flex flex-col gap-1 p-2 rounded-[8px] mb-3 bg-transparent">
              <div className="flex items-center justify-between">
                <div className="w-16 h-2.5 bg-white/5 rounded-full" />
                <div className="w-10 h-2.5 bg-white/5 rounded-full" />
              </div>
              <div className="flex flex-col gap-1 mt-1">
                <div className="flex items-center justify-between">
                  <div className="w-8 h-2 bg-white/5 rounded-full" />
                  <div className="w-12 h-2 bg-white/5 rounded-full" />
                </div>
                <div className="h-[3px] w-full bg-white/10 rounded-full" />
              </div>
            </div>

            {/* 3. Image Container Skeleton */}
            <div className="relative aspect-[4/3] w-full flex items-center justify-center my-2">
              <div className="w-24 h-16 bg-white/5 rounded-lg" />
            </div>

            {/* 4. Rarity Divider Skeleton */}
            <div className="h-[2px] w-full mb-3 bg-white/5 rounded-full" />

            {/* 5. Price Section Skeleton */}
            {variant === "sell" && (
              <div className="flex flex-col gap-0.5 mb-3 mt-auto pt-3 border-t border-white/5">
                <div className="w-20 h-5 bg-white/5 rounded" />
              </div>
            )}

            {/* 6. Action Area Skeleton */}
            {variant === "sell" && (
              <div className="flex justify-end w-full">
                <div className="w-10 h-10 bg-white/5 rounded-lg" />
              </div>
            )}
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    const isLoginRequired =
      error === "Inicia sesión para ver tu inventario" ||
      error.toLowerCase().includes("sesión expirada");
    const isPrivateInventory =
      error === "STEAM_INVENTORY_PRIVATE" ||
      error.toUpperCase().includes("PRIVATE");
    const isRateLimit =
      error.includes("429") ||
      error.includes("STEAMWEBAPI_RATE_LIMIT") ||
      error.toLowerCase().includes("too many requests");

    if (isLoginRequired) {
      return (
        <div className="flex flex-col items-center justify-center p-16 text-center bg-card rounded-2xl border border-accent/20 shadow-[0_0_50px_rgba(217,70,239,0.05)] relative overflow-hidden group">
          {/* PS3 XMB-style Flowing Light Waves */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">

            <svg
              viewBox="0 0 1200 320"
              preserveAspectRatio="none"
              className="ps3-wave-slow absolute inset-x-0 bottom-0 h-full w-[125%] -left-[12%] opacity-65"
            >
              <defs>
                <linearGradient id="ps3-ribbon-a" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#d946ef" stopOpacity="0" />
                  <stop offset="35%" stopColor="#d946ef" stopOpacity="0.28" />
                  <stop offset="65%" stopColor="#f0abfc" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#a855f7" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="ps3-ribbon-b" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#a855f7" stopOpacity="0" />
                  <stop offset="50%" stopColor="#e879f9" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#d946ef" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M0,190 C220,110 420,260 660,175 C900,90 1050,230 1200,150 L1200,320 L0,320 Z"
                fill="url(#ps3-ribbon-a)"
              />
              <path
                d="M0,210 C260,270 460,120 720,200 C950,270 1080,140 1200,185"
                fill="none"
                stroke="url(#ps3-ribbon-a)"
                strokeWidth="2.5"
              />
              <path
                d="M0,155 C280,225 500,95 760,170 C980,235 1090,125 1200,165"
                fill="none"
                stroke="url(#ps3-ribbon-b)"
                strokeWidth="1.5"
              />
            </svg>

            <svg
              viewBox="0 0 1200 320"
              preserveAspectRatio="none"
              className="ps3-wave-fast absolute inset-x-0 bottom-0 h-full w-[125%] -left-[10%] opacity-50"
            >
              <defs>
                <linearGradient id="ps3-ribbon-c" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#c084fc" stopOpacity="0" />
                  <stop offset="45%" stopColor="#f0abfc" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#d946ef" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M0,220 C240,145 480,275 740,185 C940,115 1080,225 1200,170"
                fill="none"
                stroke="url(#ps3-ribbon-c)"
                strokeWidth="2"
              />
            </svg>

            <span className="ps3-sparkle absolute left-[18%] top-[28%] h-1.5 w-1.5 rounded-full bg-[#f0abfc] blur-[1px]" />
            <span className="ps3-sparkle absolute left-[76%] top-[24%] h-1 w-1 rounded-full bg-accent blur-[0.5px] [animation-delay:1.4s]" />
            <span className="ps3-sparkle absolute left-[62%] bottom-[26%] h-1.5 w-1.5 rounded-full bg-[#e879f9] blur-[1px] [animation-delay:2.6s]" />
            <span className="ps3-sparkle absolute left-[30%] bottom-[22%] h-1 w-1 rounded-full bg-white/70 blur-[0.5px] [animation-delay:3.3s]" />
          </div>

          <div className="relative z-10 mb-6 flex items-center justify-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 h-36 w-36 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/15 blur-[48px] transition-all duration-500 group-hover:scale-125 group-hover:bg-accent/30"
            />
            <Image
              src="/steam.webp"
              alt="Steam"
              width={112}
              height={112}
              className="relative z-10 w-24 h-24 sm:w-28 sm:h-28 object-contain"
            />
          </div>

          <div className="relative z-10 max-w-sm flex flex-col items-center">
            <p className="text-lg font-black text-white uppercase tracking-wider mb-2">
              {t("inventory.connectSteam")}
            </p>
            <p className="text-xs text-[#84849b] leading-relaxed mb-8 text-center font-medium">
              {t("inventory.connectSteamDescription")}
            </p>
            <SteamLoginButton />
          </div>
        </div>
      );
    }

    // Temporary Steam API rate limit or generic communication error
    return (
      <div className="flex flex-col items-center justify-center p-16 text-center bg-card rounded-2xl border border-red-500/20 shadow-[0_0_50px_rgba(239,68,68,0.03)] relative overflow-hidden group">
        {/* Glow Effects */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-48 bg-red-500/5 blur-[60px] rounded-full transition-opacity duration-500" />

        <div className="w-20 h-20 rounded-2xl bg-red-500/5 border border-red-500/20 flex items-center justify-center mb-6 relative z-10 shadow-inner animate-pulse">
          <svg
            className="w-10 h-10 text-red-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
        </div>

        <div className="relative z-10 max-w-md flex flex-col items-center">
          <p className="text-lg font-black text-white uppercase tracking-wider mb-2">
            {isPrivateInventory
              ? t("inventory.privateInventory")
              : isRateLimit
                ? t("inventory.steamRateLimit")
                : t("inventory.steamConnectionError")}
          </p>
          <p className="text-xs text-[#84849b] leading-relaxed mb-8 text-center font-medium">
            {isPrivateInventory
              ? t("inventory.privateInventoryDescription")
              : isRateLimit
                ? t("inventory.steamRateLimitDescription")
                : t("inventory.syncError", { error })}
          </p>

          <button
            onClick={() => refetchInventory(true)}
            disabled={syncing}
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-accent hover:bg-accent/90 text-xs font-black uppercase tracking-wider text-white shadow-lg shadow-accent/20 hover:shadow-accent/30 transition-all duration-300 active:scale-95 cursor-pointer border-none outline-none disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <svg
              className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.5}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 1121.21 4.89M9 11l3-3 3 3"
              />
            </svg>
            {syncing ? t("sell.syncing") : t("inventory.retrySync")}
          </button>
        </div>
      </div>
    );
  }

  const hasActiveFilters = !!(
    filters.searchQuery ||
    filters.minPrice ||
    filters.maxPrice ||
    filters.selectedCategories.length ||
    filters.selectedConditions.length ||
    filters.excludeStatTrak
  );

  if (filteredItems.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-16 text-center bg-card rounded-2xl border border-white/5 shadow-2xl">
        <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-6">
          <svg
            className="w-8 h-8 text-white/20"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
            />
          </svg>
        </div>
        {hasActiveFilters ? (
          <>
            <p className="text-sm font-black text-white uppercase tracking-wider mb-2">
              {t("inventory.noResults")}
            </p>
            <p className="text-xs text-[#84849b] max-w-sm font-medium">
              {t("inventory.noResultsDescription")}
            </p>
          </>
        ) : (
          <>
            <p className="text-sm font-black text-white uppercase tracking-wider mb-2">
              {t("inventory.emptySteam")}
            </p>
            <p className="text-xs text-[#84849b] max-w-sm font-medium">
              {t("inventory.emptySteamDescription")}
            </p>
          </>
        )}
      </div>
    );
  }

  return (
    <div className={`grid gap-6 ${gridCols}`}>
      {filteredItems.map((skin) => (
        <InventoryCard key={skin.id} skin={skin} variant={variant} />
      ))}
    </div>
  );
};

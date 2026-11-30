"use client";

import { useCallback, useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { ExternalLink, Loader2, Quote, Send, X } from "lucide-react";
import { BACKEND_URL, fetchWithAuth } from "@/shared/lib/api";
import { SteamLoginButton } from "@/shared/components/SteamLoginButton";
import { useI18n } from "@/shared/i18n/I18nProvider";

interface PublicReview {
  id: string;
  body: string;
  createdAt: string;
  user: {
    name: string;
    avatar: string | null;
    profileUrl: string | null;
  };
}

interface UserProfile {
  id: string;
  name: string | null;
  avatar: string | null;
}

interface MyReviewState {
  canSubmit: boolean;
  hasReview: boolean;
  review: {
    id: string;
    body: string;
    createdAt: string;
  } | null;
}

function initialsFor(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function avatarColorFor(seed: string) {
  const colors = [
    "bg-[#a21caf]",
    "bg-[#be185d]",
    "bg-[#86198f]",
    "bg-[#c026d3]",
    "bg-[#9d174d]",
  ];
  const index = seed.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0) % colors.length;
  return colors[index] ?? "bg-[#a21caf]";
}

export function HomeReviewsSection() {
  const { locale, t } = useI18n();
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [myReviewState, setMyReviewState] = useState<MyReviewState | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [selectedReview, setSelectedReview] = useState<PublicReview | null>(null);

  useEffect(() => {
    if (!selectedReview) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedReview(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedReview]);

  const dateFormatter = useMemo(() => {
    const localeCode = locale === "br" ? "pt-BR" : locale === "es" ? "es-AR" : "en-US";
    return new Intl.DateTimeFormat(localeCode, {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }, [locale]);

  const loadPublicReviews = useCallback(async () => {
    setLoadingReviews(true);
    try {
      const response = await fetch(`${BACKEND_URL}/reviews/public?limit=12`, {
        headers: { "X-Tunnel-Skip-AntiPhishing-Page": "true" },
        cache: "no-store",
      });
      if (!response.ok) throw new Error("REVIEWS_LOAD_FAILED");
      setReviews((await response.json()) as PublicReview[]);
    } catch (error) {
      console.error("Error loading public reviews:", error);
      setReviews([]);
    } finally {
      setLoadingReviews(false);
    }
  }, []);

  const loadSessionReviewState = useCallback(async () => {
    setCheckingSession(true);
    try {
      const profileResponse = await fetchWithAuth(`${BACKEND_URL}/users/me`);
      if (!profileResponse.ok) {
        setProfile(null);
        setMyReviewState(null);
        return;
      }

      setProfile((await profileResponse.json()) as UserProfile);
      const reviewResponse = await fetchWithAuth(`${BACKEND_URL}/reviews/me`);
      if (reviewResponse.ok) {
        setMyReviewState((await reviewResponse.json()) as MyReviewState);
      }
    } catch (error) {
      console.error("Error loading user review state:", error);
      setProfile(null);
      setMyReviewState(null);
    } finally {
      setCheckingSession(false);
    }
  }, []);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadPublicReviews();
      void loadSessionReviewState();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadPublicReviews, loadSessionReviewState]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedBody = body.trim();
    if (trimmedBody.length < 3) {
      setSubmitError(t("home.reviews.form.tooShort"));
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    setSubmitMessage(null);
    try {
      const response = await fetchWithAuth(`${BACKEND_URL}/reviews`, {
        method: "POST",
        body: JSON.stringify({ body: trimmedBody }),
      });

      const data = (await response.json().catch(() => ({}))) as MyReviewState & { error?: string };
      if (!response.ok) {
        throw new Error(data.error || t("home.reviews.form.error"));
      }

      setBody("");
      setMyReviewState(data);
      setSubmitMessage(t("home.reviews.form.success"));
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : t("home.reviews.form.error"));
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmit = Boolean(profile && (myReviewState?.canSubmit ?? true));
  const hasReview = Boolean(profile && myReviewState?.hasReview);
  const marqueeDuration = `${Math.max(24, reviews.length * 4.5)}s`;
  const marqueeItems = useMemo(
    () => (reviews.length > 1 ? [...reviews, ...reviews] : reviews),
    [reviews],
  );

  return (
    <section
      id="community-reviews"
      aria-label={t("home.recommendations.title")}
      className="w-full bg-[#090612] border-y border-white/10 px-4 sm:px-6 lg:px-8 py-8 sm:py-10"
    >
      {/* Continuous Looping Carousel (Full Width with subtle side padding) */}
      {loadingReviews ? (
        <div className="w-full">
          <div className="flex min-h-48 items-center justify-center rounded-[4px] border border-white/10 bg-[#120d1e] text-[#c3bdd9]">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        </div>
      ) : reviews.length === 0 ? (
        <div className="w-full">
          <div className="rounded-[4px] border border-white/10 bg-[#120d1e] py-14 text-center">
            <p className="text-[14px] font-bold uppercase text-[#c3bdd9]">
              {t("home.reviews.empty")}
            </p>
          </div>
        </div>
      ) : (
        <div
          role="region"
          aria-roledescription="carousel"
          aria-label={t("home.recommendations.title")}
          className="reviews-marquee-container relative w-full overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_3%,black_97%,transparent)]"
        >
            <div
              className={reviews.length > 1 ? "reviews-marquee-track gap-4 pr-4" : "flex gap-4"}
              style={{ "--reviews-marquee-duration": marqueeDuration } as CSSProperties}
            >
              {marqueeItems.map((review, index) => {
                const isDuplicate = index >= reviews.length;
                const name = review.user.name || "Steam User";
                const initials = initialsFor(name);
                return (
                  <article
                    key={`${review.id}-${index}`}
                    aria-hidden={isDuplicate}
                    role={isDuplicate ? undefined : "button"}
                    tabIndex={isDuplicate ? -1 : 0}
                    onClick={() => setSelectedReview(review)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedReview(review);
                      }
                    }}
                    className="w-[82vw] sm:w-[350px] lg:w-[385px] max-h-[196px] min-h-[196px] shrink-0 overflow-hidden rounded-[4px] border border-white/10 bg-[#191527] p-4 sm:p-5 flex flex-col justify-between gap-2.5 text-left transition-colors duration-150 hover:border-[#d946ef]/50 hover:bg-[#1e192f] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#d946ef]"
                  >
                    <div className="flex min-h-0 flex-col gap-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`relative h-9 w-9 rounded-full overflow-hidden flex items-center justify-center text-xs font-bold text-white shrink-0 ${avatarColorFor(review.id)}`}
                          >
                            {review.user.avatar ? (
                              <Image src={review.user.avatar} alt={name} fill className="object-cover" />
                            ) : (
                              initials
                            )}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <div className="truncate text-[14px] font-bold text-white leading-snug">
                              {name}
                            </div>
                            <div className="text-[11px] font-medium text-[#c3bdd9]">
                              {t("home.reviews.recommends")}{" "}
                              <span className="font-semibold text-[#d946ef]">JabbuStore</span>
                            </div>
                          </div>
                        </div>

                        {review.user.profileUrl ? (
                          <a
                            href={review.user.profileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            tabIndex={isDuplicate ? -1 : undefined}
                            onClick={(e) => e.stopPropagation()}
                            className="shrink-0 p-1.5 text-[#b7b1ce] hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-[#d946ef] rounded-[4px]"
                            aria-label={t("home.reviews.openProfile")}
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        ) : (
                          <Quote aria-hidden="true" className="h-4 w-4 shrink-0 text-[#d946ef]/40" />
                        )}
                      </div>

                      <p className="text-[14px] text-white/95 leading-[1.45] break-words line-clamp-3">
                        {review.body}
                      </p>
                    </div>

                    <time
                      dateTime={review.createdAt}
                      className="shrink-0 text-[11px] font-medium text-[#9891b3]"
                    >
                      {dateFormatter.format(new Date(review.createdAt))}
                    </time>
                  </article>
                );
              })}
            </div>
          </div>
        )}

      {/* Compact Steam Review Composer / Login Bar */}
      <div className="mt-4 w-full">
        <div className="rounded-[4px] border border-white/10 bg-[#120d1e] p-4 sm:px-6 sm:py-4">
          {checkingSession ? (
            <div className="flex min-h-12 items-center justify-center text-[#b7b1ce]">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : !profile ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-white">
                  {t("home.reviews.login.title")}
                </h3>
                <p className="mt-1 text-[14px] leading-relaxed text-[#c3bdd9]">
                  {t("home.reviews.login.desc")}
                </p>
              </div>
              <div className="shrink-0">
                <SteamLoginButton />
              </div>
            </div>
          ) : hasReview ? (
            <div className="rounded-[4px] bg-emerald-950/70 px-4 py-3 text-[14px] font-semibold text-emerald-300">
              {submitMessage || t("home.reviews.form.received")}
            </div>
          ) : canSubmit ? (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex items-center gap-3 shrink-0">
                  <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full bg-[#211c33]">
                    {profile.avatar ? (
                      <Image
                        src={profile.avatar}
                        alt={profile.name || "Steam User"}
                        fill
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs font-bold text-white">
                        {initialsFor(profile.name || "SU")}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-bold text-white">
                      {profile.name || "Steam User"}
                    </p>
                    <p className="text-[12px] font-medium text-[#b7b1ce]">
                      {t("home.reviews.form.label")}
                    </p>
                  </div>
                </div>

                <div className="flex-1 flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={body}
                    maxLength={500}
                    onChange={(event) => setBody(event.target.value)}
                    placeholder={t("home.reviews.form.placeholder")}
                    className="h-11 w-full rounded-[4px] bg-[#191527] px-4 text-sm text-white outline-none placeholder:text-[#9891b3] focus-visible:outline-2 focus-visible:outline-[#d946ef]"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-[4px] bg-[#d946ef] px-5 text-[13px] font-bold uppercase tracking-[0.06em] text-[#090612] transition-[filter,transform] duration-150 hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d946ef]"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    {t("home.reviews.form.submit")}
                  </button>
                </div>
              </div>
              {submitError && (
                <p className="rounded-[4px] bg-rose-950/70 px-4 py-2.5 text-[13px] font-semibold text-rose-200">
                  {submitError}
                </p>
              )}
            </form>
          ) : null}
        </div>
      </div>

      {selectedReview &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-modal-author"
            onClick={() => setSelectedReview(null)}
            className="fixed inset-0 z-[130] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-lg rounded-[6px] border border-white/15 bg-[#191527] p-6 text-left shadow-[0_24px_64px_rgba(0,0,0,0.65)]"
            >
              <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`relative h-11 w-11 rounded-full overflow-hidden flex items-center justify-center text-sm font-bold text-white shrink-0 ${avatarColorFor(selectedReview.id)}`}
                  >
                    {selectedReview.user.avatar ? (
                      <Image
                        src={selectedReview.user.avatar}
                        alt={selectedReview.user.name || "Steam User"}
                        fill
                        className="object-cover"
                      />
                    ) : (
                      initialsFor(selectedReview.user.name || "Steam User")
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3
                      id="review-modal-author"
                      className="truncate text-base font-bold text-white leading-snug"
                    >
                      {selectedReview.user.name || "Steam User"}
                    </h3>
                    <p className="text-xs font-medium text-[#c3bdd9]">
                      {t("home.reviews.recommends")}{" "}
                      <span className="font-semibold text-[#d946ef]">JabbuStore</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {selectedReview.user.profileUrl && (
                    <a
                      href={selectedReview.user.profileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-white/10 bg-[#120d1e] text-[#b7b1ce] hover:text-white transition-colors"
                      aria-label={t("home.reviews.openProfile")}
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedReview(null)}
                    aria-label={t("common.close")}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-white/10 bg-[#120d1e] text-[#b7b1ce] hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 max-h-[60vh] overflow-y-auto custom-scrollbar pr-1">
                <p className="text-[15px] text-white/95 leading-[1.65] whitespace-pre-wrap break-words">
                  {selectedReview.body}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-3">
                <time
                  dateTime={selectedReview.createdAt}
                  className="text-xs font-medium text-[#9891b3]"
                >
                  {dateFormatter.format(new Date(selectedReview.createdAt))}
                </time>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </section>
  );
}

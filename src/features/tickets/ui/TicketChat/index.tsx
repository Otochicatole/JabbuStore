"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ExternalLink,
  ImagePlus,
  Loader2,
  MessageSquare,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import { BACKEND_URL, fetchWithAuth } from "@/shared/lib/api";
import { useI18n } from "@/shared/i18n/I18nProvider";
import type {
  OrderTicket,
  TicketActor,
  TicketAttachment,
  TicketMessage,
} from "../../domain/types";
import { getTicketSocket } from "../../infrastructure/ticketSocket";
import { useTicketNotificationContext } from "../TicketNotificationProvider";

const EMPTY_MESSAGES: TicketMessage[] = [];
const MAX_ATTACHMENTS = 4;
const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

const moduleMessagesCache = new Map<string, TicketMessage[]>();
const moduleDraftsCache = new Map<string, string>();

interface PendingImageAttachment {
  id: string;
  file: File;
  previewUrl: string;
}

const EMPTY_PENDING: PendingImageAttachment[] = [];

function mergeUniqueMessages(
  existing: TicketMessage[],
  incoming: TicketMessage[],
): TicketMessage[] {
  if (incoming.length === 0) return existing;
  const byId = new Map<string, TicketMessage>();
  for (const msg of existing) byId.set(msg.id, msg);
  for (const msg of incoming) byId.set(msg.id, msg);
  return Array.from(byId.values()).sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
}

function areMessageListsEqual(a: TicketMessage[], b: TicketMessage[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i]?.id !== b[i]?.id) return false;
  }
  return true;
}

function buildAttachmentUrl(ticketId: string, attachmentId: string, actor: TicketActor) {
  return `${BACKEND_URL}/tickets/${ticketId}/attachments/${attachmentId}?actor=${actor}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function getDayKey(isoDate: string): string {
  const d = new Date(isoDate);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function TicketChat({
  ticket,
  actor,
  onTicketUpdated,
  fullscreen = false,
  fillHeight = false,
  hideHeader = false,
}: {
  ticket: OrderTicket;
  actor: TicketActor;
  onTicketUpdated?: () => void;
  fullscreen?: boolean;
  fillHeight?: boolean;
  hideHeader?: boolean;
}) {
  const { locale, t } = useI18n();
  const { setActiveTicketId } = useTicketNotificationContext();
  const cacheKey = `${actor}:${ticket.id}`;

  const [messagesByKey, setMessagesByKey] = useState<Record<string, TicketMessage[]>>({});
  const [loadedByKey, setLoadedByKey] = useState<Record<string, boolean>>({});
  const [draftByKey, setDraftByKey] = useState<Record<string, string>>({});
  const [pendingByKey, setPendingByKey] = useState<Record<string, PendingImageAttachment[]>>({});
  const [errorByKey, setErrorByKey] = useState<Record<string, string | null>>({});
  const [sendingKey, setSendingKey] = useState<string | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    fileName: string;
  } | null>(null);

  const listRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastMarkedReadMsgByKeyRef = useRef<Map<string, string>>(new Map());
  const prevScrollAnchorRef = useRef<{ key: string; count: number }>({
    key: "",
    count: 0,
  });

  const cachedMessages = moduleMessagesCache.get(cacheKey);
  const messages = messagesByKey[cacheKey] ?? cachedMessages ?? EMPTY_MESSAGES;
  const hasLoaded = Boolean(loadedByKey[cacheKey] || cachedMessages !== undefined);
  const loading = !hasLoaded;
  const body = draftByKey[cacheKey] ?? moduleDraftsCache.get(cacheKey) ?? "";
  const pendingAttachments = pendingByKey[cacheKey] ?? EMPTY_PENDING;
  const error = errorByKey[cacheKey] ?? null;
  const sending = sendingKey === cacheKey;

  const dateLocale = locale === "br" ? "pt-BR" : locale === "es" ? "es-AR" : "en-US";

  const formatDayHeader = useCallback(
    (isoDate: string) => {
      const target = new Date(isoDate);
      const now = new Date();
      const todayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
      const yesterday = new Date(now);
      yesterday.setDate(now.getDate() - 1);
      const yesterdayKey = `${yesterday.getFullYear()}-${yesterday.getMonth()}-${yesterday.getDate()}`;
      const key = getDayKey(isoDate);

      if (key === todayKey) return t("tickets.today");
      if (key === yesterdayKey) return t("tickets.yesterday");
      return target.toLocaleDateString(dateLocale, {
        day: "numeric",
        month: "short",
        year: target.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
      });
    },
    [dateLocale, t],
  );

  const setDraftForKey = useCallback(
    (nextDraft: string) => {
      const clipped = nextDraft.slice(0, 2000);
      moduleDraftsCache.set(cacheKey, clipped);
      setDraftByKey((prev) => (prev[cacheKey] === clipped ? prev : { ...prev, [cacheKey]: clipped }));
    },
    [cacheKey],
  );

  const addFilesForKey = useCallback(
    (incomingFiles: File[]) => {
      if (ticket.status === "CLOSED" || incomingFiles.length === 0) return;

      setErrorByKey((prev) => (prev[cacheKey] ? { ...prev, [cacheKey]: null } : prev));
      let validationError: string | null = null;
      const validFiles: File[] = [];

      for (const file of incomingFiles) {
        if (!ALLOWED_MIME_TYPES.has(file.type)) {
          validationError = t("tickets.error.invalidImage");
          continue;
        }
        if (file.size > MAX_ATTACHMENT_BYTES) {
          validationError = t("tickets.error.imageTooLarge");
          continue;
        }
        validFiles.push(file);
      }

      if (validFiles.length > 0) {
        setPendingByKey((prev) => {
          const existing = prev[cacheKey] ?? EMPTY_PENDING;
          const remainingSlots = MAX_ATTACHMENTS - existing.length;
          if (remainingSlots <= 0) {
            validationError = t("tickets.error.tooManyImages");
            return prev;
          }
          if (validFiles.length > remainingSlots) {
            validationError = t("tickets.error.tooManyImages");
          }
          const accepted = validFiles.slice(0, remainingSlots).map((file) => ({
            id: crypto.randomUUID(),
            file,
            previewUrl: URL.createObjectURL(file),
          }));
          return {
            ...prev,
            [cacheKey]: [...existing, ...accepted],
          };
        });
      }

      if (validationError) {
        const msg = validationError;
        setErrorByKey((prev) => ({ ...prev, [cacheKey]: msg }));
      }
    },
    [cacheKey, t, ticket.status],
  );

  const removePendingAttachment = useCallback(
    (attachmentId: string) => {
      setPendingByKey((prev) => {
        const existing = prev[cacheKey] ?? EMPTY_PENDING;
        const target = existing.find((item) => item.id === attachmentId);
        if (target) {
          URL.revokeObjectURL(target.previewUrl);
        }
        return {
          ...prev,
          [cacheKey]: existing.filter((item) => item.id !== attachmentId),
        };
      });
    },
    [cacheKey],
  );

  const appendMessageForKey = useCallback((targetKey: string, message: TicketMessage) => {
    setMessagesByKey((prev) => {
      const base = prev[targetKey] ?? moduleMessagesCache.get(targetKey) ?? EMPTY_MESSAGES;
      if (base.some((item) => item.id === message.id)) return prev;
      const next = mergeUniqueMessages(base, [message]);
      moduleMessagesCache.set(targetKey, next);
      return { ...prev, [targetKey]: next };
    });
    setLoadedByKey((prev) => (prev[targetKey] ? prev : { ...prev, [targetKey]: true }));
  }, []);

  const onTicketUpdatedRef = useRef(onTicketUpdated);
  useEffect(() => {
    onTicketUpdatedRef.current = onTicketUpdated;
  }, [onTicketUpdated]);

  useEffect(() => {
    const targetTicketId = ticket.id;
    const targetKey = `${actor}:${targetTicketId}`;
    const abortController = new AbortController();
    let cancelled = false;

    fetchWithAuth(`${BACKEND_URL}/tickets/${targetTicketId}/messages`, {
      headers: { "X-Ticket-Actor": actor },
      signal: abortController.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(t("tickets.error.loadMessages"));
        return response.json();
      })
      .then((data) => {
        if (cancelled) return;
        const fetched: TicketMessage[] = Array.isArray(data?.messages) ? data.messages : [];
        const lastOpposite = [...fetched].reverse().find((m) => m.senderType !== actor);
        if (lastOpposite) {
          lastMarkedReadMsgByKeyRef.current.set(targetKey, lastOpposite.id);
        }

        setMessagesByKey((prev) => {
          const existing = prev[targetKey] ?? moduleMessagesCache.get(targetKey);
          const merged = existing ? mergeUniqueMessages(existing, fetched) : fetched;
          moduleMessagesCache.set(targetKey, merged);
          if (existing && areMessageListsEqual(existing, merged)) {
            return prev[targetKey] ? prev : { ...prev, [targetKey]: merged };
          }
          return { ...prev, [targetKey]: merged };
        });
        setErrorByKey((prev) => (prev[targetKey] ? { ...prev, [targetKey]: null } : prev));
      })
      .catch((err: unknown) => {
        if (cancelled || (err instanceof DOMException && err.name === "AbortError")) return;
        const message = err instanceof Error ? err.message : t("tickets.error.loadMessages");
        setErrorByKey((prev) => ({ ...prev, [targetKey]: message }));
      })
      .finally(() => {
        if (cancelled) return;
        setLoadedByKey((prev) => (prev[targetKey] ? prev : { ...prev, [targetKey]: true }));
      });

    let activeSocket: Awaited<ReturnType<typeof getTicketSocket>> | null = null;

    const joinRoom = () => {
      if (!cancelled && activeSocket) {
        activeSocket.emit("ticket:join", { ticketId: targetTicketId });
      }
    };

    const handleNewMessage = (msg: TicketMessage) => {
      if (cancelled || msg.ticketId !== targetTicketId) return;
      appendMessageForKey(targetKey, msg);
      if (
        msg.senderType !== actor &&
        lastMarkedReadMsgByKeyRef.current.get(targetKey) !== msg.id
      ) {
        lastMarkedReadMsgByKeyRef.current.set(targetKey, msg.id);
        activeSocket?.emit("ticket:read", { ticketId: targetTicketId });
      }
    };

    const handleStatusUpdate = (payload?: { ticketId?: string }) => {
      if (!cancelled && (!payload?.ticketId || payload.ticketId === targetTicketId)) {
        onTicketUpdatedRef.current?.();
      }
    };

    const connect = async () => {
      try {
        const socket = await getTicketSocket(actor);
        if (cancelled) return;
        activeSocket = socket;
        socket.on("connect", joinRoom);
        socket.on("message:new", handleNewMessage);
        socket.on("ticket:status", handleStatusUpdate);
        if (socket.connected) {
          joinRoom();
        }
      } catch (err) {
        console.warn("[TicketChat] Realtime socket unavailable, HTTP mode active:", err);
      }
    };
    void connect();

    return () => {
      cancelled = true;
      abortController.abort();
      if (activeSocket) {
        activeSocket.off("connect", joinRoom);
        activeSocket.off("message:new", handleNewMessage);
        activeSocket.off("ticket:status", handleStatusUpdate);
        activeSocket.emit("ticket:leave", { ticketId: targetTicketId });
      }
    };
  }, [actor, appendMessageForKey, t, ticket.id]);

  useEffect(() => {
    const container = listRef.current;
    if (!container || loading) return;
    const prev = prevScrollAnchorRef.current;
    if (prev.key !== cacheKey || messages.length !== prev.count) {
      container.scrollTop = container.scrollHeight;
      prevScrollAnchorRef.current = { key: cacheKey, count: messages.length };
    }
  }, [cacheKey, loading, messages.length]);

  useEffect(() => {
    if (!fullscreen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [fullscreen]);

  useEffect(() => {
    if (!lightboxImage) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setLightboxImage(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxImage]);

  useEffect(() => {
    setActiveTicketId(ticket.id);
    return () => setActiveTicketId(null);
  }, [setActiveTicketId, ticket.id]);

  const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const clipboardItems = event.clipboardData?.items;
    if (!clipboardItems) return;

    const imageFiles: File[] = [];
    for (let i = 0; i < clipboardItems.length; i++) {
      const item = clipboardItems[i];
      if (item && item.kind === "file" && item.type.startsWith("image/")) {
        const blob = item.getAsFile();
        if (blob) {
          const ext = item.type.split("/")[1]?.replace("jpeg", "jpg") || "png";
          const namedFile = new File([blob], `captura-${Date.now()}-${i + 1}.${ext}`, {
            type: blob.type || item.type,
          });
          imageFiles.push(namedFile);
        }
      }
    }

    if (imageFiles.length > 0) {
      event.preventDefault();
      addFilesForKey(imageFiles);
    }
  };

  const send = async () => {
    const cleanBody = body.trim();
    const filesToSend = pendingAttachments;
    if (
      (!cleanBody && filesToSend.length === 0) ||
      cleanBody.length > 2000 ||
      sending ||
      ticket.status === "CLOSED"
    ) {
      return;
    }

    const targetTicketId = ticket.id;
    const targetKey = cacheKey;
    setSendingKey(targetKey);
    setErrorByKey((prev) => (prev[targetKey] ? { ...prev, [targetKey]: null } : prev));
    const clientMessageId = crypto.randomUUID();

    try {
      let response: Response;
      if (filesToSend.length > 0) {
        const formData = new FormData();
        formData.append("clientMessageId", clientMessageId);
        formData.append("body", cleanBody);
        for (const item of filesToSend) {
          formData.append("images", item.file, item.file.name);
        }
        response = await fetchWithAuth(`${BACKEND_URL}/tickets/${targetTicketId}/messages`, {
          method: "POST",
          headers: {
            "X-Ticket-Actor": actor,
          },
          body: formData,
        });
      } else {
        response = await fetchWithAuth(`${BACKEND_URL}/tickets/${targetTicketId}/messages`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Ticket-Actor": actor,
          },
          body: JSON.stringify({
            clientMessageId,
            body: cleanBody,
          }),
        });
      }

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.error || "SEND_FAILED");
      }

      const created: TicketMessage = await response.json();
      appendMessageForKey(targetKey, created);
      moduleDraftsCache.set(targetKey, "");
      setDraftByKey((prev) => ({ ...prev, [targetKey]: "" }));
      for (const item of filesToSend) {
        URL.revokeObjectURL(item.previewUrl);
      }
      setPendingByKey((prev) => ({ ...prev, [targetKey]: EMPTY_PENDING }));
      onTicketUpdatedRef.current?.();
    } catch {
      setErrorByKey((prev) => ({ ...prev, [targetKey]: t("tickets.error.send") }));
    } finally {
      setSendingKey((current) => (current === targetKey ? null : current));
    }
  };

  const containerSizeClass =
    fullscreen || fillHeight
      ? "h-full min-h-0 w-full min-w-0"
      : "h-[540px] w-full min-w-0 rounded-xl border border-white/10";

  const customerName = ticket.user?.name || t("tickets.clientLabel");
  const customerInitial = customerName.trim()[0]?.toUpperCase() || "U";

  return (
    <div
      onDragOver={(e) => {
        if (ticket.status === "CLOSED") return;
        if (e.dataTransfer?.types?.includes("Files")) {
          e.preventDefault();
          setIsDraggingOver(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setIsDraggingOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingOver(false);
        if (ticket.status === "CLOSED") return;
        const dropped = Array.from(e.dataTransfer?.files || []);
        if (dropped.length > 0) {
          addFilesForKey(dropped);
        }
      }}
      className={`relative flex flex-col overflow-hidden bg-[#0c0a16] ${containerSizeClass}`}
    >
      {isDraggingOver && (
        <div className="pointer-events-none absolute inset-3 z-30 flex items-center justify-center rounded-xl border-2 border-dashed border-accent bg-[#110e20]/95 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-2.5 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-accent/35 bg-accent/15 text-accent">
              <ImagePlus className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-white">{t("tickets.dropImagesHere")}</p>
          </div>
        </div>
      )}

      {!hideHeader && (
        <div className="shrink-0 border-b border-white/[0.08] bg-[#131024] px-4 py-3.5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="min-w-0 truncate text-sm font-semibold text-white">{ticket.subject}</h3>
            <span
              className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                ticket.status === "OPEN"
                  ? "border-emerald-500/25 bg-emerald-500/12 text-emerald-300"
                  : "border-white/10 bg-white/[0.05] text-[#b4adc9]"
              }`}
            >
              {t(`tickets.status.${ticket.status.toLowerCase()}`)}
            </span>
          </div>
          <p className="mt-1 truncate text-xs font-mono text-[#9d96b8] tabular-nums">
            #{ticket.orderId}
          </p>
        </div>
      )}

      {/* Message Stream */}
      <div
        ref={listRef}
        className="flex-1 min-h-0 space-y-3 overflow-y-auto overflow-x-hidden px-4 py-5 sm:px-6 custom-scrollbar"
      >
        {loading && (
          <div className="space-y-5 py-2 animate-pulse" aria-busy="true">
            <div className="flex items-center gap-3 py-1">
              <div className="h-px flex-1 bg-white/[0.06]" />
              <div className="h-5 w-20 rounded-full bg-white/[0.07]" />
              <div className="h-px flex-1 bg-white/[0.06]" />
            </div>

            <div className="flex items-end gap-2.5">
              <div className="h-7 w-7 shrink-0 rounded-full bg-white/[0.09]" />
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 px-1">
                  <div className="h-2.5 w-20 rounded bg-white/[0.09]" />
                  <div className="h-2.5 w-10 rounded bg-white/[0.06]" />
                </div>
                <div className="w-64 sm:w-80 space-y-2 rounded-2xl rounded-bl-sm border border-white/[0.07] bg-[#18142b] p-3.5">
                  <div className="h-3 w-full rounded bg-white/[0.1]" />
                  <div className="h-3 w-3/4 rounded bg-white/[0.08]" />
                </div>
              </div>
            </div>

            <div className="flex flex-col items-end space-y-1.5">
              <div className="flex items-center gap-2 px-1">
                <div className="h-2.5 w-12 rounded bg-white/[0.09]" />
                <div className="h-2.5 w-10 rounded bg-white/[0.06]" />
              </div>
              <div className="w-60 sm:w-72 space-y-2.5 rounded-2xl rounded-br-sm border border-accent/25 bg-[#291a45]/60 p-3.5">
                <div className="h-32 w-full rounded-lg bg-white/[0.07]" />
                <div className="h-3 w-5/6 rounded bg-white/[0.12]" />
              </div>
            </div>

            <div className="flex items-end gap-2.5">
              <div className="h-7 w-7 shrink-0 rounded-full bg-white/[0.09]" />
              <div className="w-52 sm:w-64 space-y-2 rounded-2xl rounded-bl-sm border border-white/[0.07] bg-[#18142b] p-3.5">
                <div className="h-3 w-4/5 rounded bg-white/[0.1]" />
              </div>
            </div>
          </div>
        )}

        {!loading && messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-2 py-12 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-[#17132a] text-[#a79fc0]">
              <MessageSquare className="h-5 w-5" />
            </div>
            <p className="text-xs text-[#a79fc0]">{t("tickets.noMessages")}</p>
          </div>
        )}

        {!loading &&
          messages.map((message, index) => {
            const mine = message.senderType === actor;
            const isSenderAdmin = message.senderType === "ADMIN";
            const prevMsg = index > 0 ? messages[index - 1] : null;
            const currentDayKey = getDayKey(message.createdAt);
            const prevDayKey = prevMsg ? getDayKey(prevMsg.createdAt) : null;
            const showDayDivider = currentDayKey !== prevDayKey;

            const isGroupedWithPrev =
              !showDayDivider &&
              prevMsg &&
              prevMsg.senderType === message.senderType &&
              new Date(message.createdAt).getTime() - new Date(prevMsg.createdAt).getTime() <
                5 * 60 * 1000;

            const attachments: TicketAttachment[] = Array.isArray(message.attachments)
              ? message.attachments
              : [];

            const timeLabel = new Date(message.createdAt).toLocaleTimeString(dateLocale, {
              hour: "2-digit",
              minute: "2-digit",
            });

            return (
              <div key={message.id} className="space-y-3">
                {showDayDivider && (
                  <div className="flex items-center gap-3 py-2">
                    <div className="h-px flex-1 bg-white/[0.07]" />
                    <span className="rounded-full border border-white/[0.08] bg-[#161228] px-3 py-0.5 text-[11px] font-medium text-[#b5add0] tabular-nums">
                      {formatDayHeader(message.createdAt)}
                    </span>
                    <div className="h-px flex-1 bg-white/[0.07]" />
                  </div>
                )}

                <div
                  className={`flex min-w-0 items-end gap-2.5 ${
                    mine ? "justify-end" : "justify-start"
                  } ${isGroupedWithPrev ? "-mt-1.5" : ""}`}
                >
                  {/* Incoming Avatar */}
                  {!mine && (
                    <div className="w-7 shrink-0">
                      {!isGroupedWithPrev && (
                        isSenderAdmin ? (
                          <div className="flex h-7 w-7 items-center justify-center rounded-full border border-accent/35 bg-accent/15 text-fuchsia-200">
                            <ShieldCheck className="h-3.5 w-3.5" />
                          </div>
                        ) : ticket.user?.avatar ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={ticket.user.avatar}
                            alt={customerName}
                            className="h-7 w-7 rounded-full border border-white/15 object-cover"
                          />
                        ) : (
                          <div className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-[#1e1936] text-xs font-semibold text-white">
                            {customerInitial}
                          </div>
                        )
                      )}
                    </div>
                  )}

                  <div
                    className={`flex min-w-0 sm:max-w-[70%] flex-col ${
                      mine
                        ? "max-w-[85%] items-end"
                        : "max-w-[calc(100%-2.75rem)] items-start"
                    }`}
                  >
                    {!isGroupedWithPrev && (
                      <div className="mb-1 flex items-center gap-2 px-1 text-[11px]">
                        <span className="font-semibold text-[#d2cbe8]">
                          {mine
                            ? t("tickets.youPrefix")
                            : isSenderAdmin
                              ? t("tickets.supportLabel")
                              : customerName}
                        </span>
                        <span className="text-[#968eb2] tabular-nums">{timeLabel}</span>
                      </div>
                    )}

                    <div
                      className={`min-w-0 w-full rounded-2xl px-3.5 py-2.5 space-y-2 ${
                        mine
                          ? "rounded-br-sm border border-accent/35 bg-[#291a45] text-white"
                          : "rounded-bl-sm border border-white/[0.08] bg-[#18142b] text-[#f1eef9]"
                      }`}
                    >
                      {attachments.length > 0 && (
                        <div
                          className={`grid gap-1.5 ${
                            attachments.length > 1 ? "grid-cols-2" : "grid-cols-1"
                          }`}
                        >
                          {attachments.map((att) => {
                            const imgUrl = buildAttachmentUrl(ticket.id, att.id, actor);
                            return (
                              <button
                                key={att.id}
                                type="button"
                                onClick={() =>
                                  setLightboxImage({
                                    url: imgUrl,
                                    fileName: att.fileName,
                                  })
                                }
                                title={t("tickets.openFullImage")}
                                className="group relative overflow-hidden rounded-lg border border-white/12 bg-black/40 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={imgUrl}
                                  alt={att.fileName}
                                  loading="lazy"
                                  className="max-h-64 w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                                />
                                <div className="flex items-center justify-between gap-2 bg-black/65 px-2.5 py-1 text-[10px] text-[#ded8f0]">
                                  <span className="truncate">{att.fileName}</span>
                                  <span className="shrink-0 tabular-nums">
                                    {formatBytes(att.size)}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {message.body && (
                        <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-[13px] sm:text-sm leading-relaxed">
                          {message.body}
                        </p>
                      )}

                      {isGroupedWithPrev && (
                        <p
                          className={`text-right text-[10px] tabular-nums ${
                            mine ? "text-fuchsia-200/75" : "text-[#9d95b8]"
                          }`}
                        >
                          {timeLabel}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
      </div>

      {/* Unified Composer Dock */}
      <div className="shrink-0 border-t border-white/[0.08] bg-[#110e20] p-3 sm:p-3.5">
        {error && (
          <p className="mb-2 rounded-md border border-rose-500/25 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-200">
            {error}
          </p>
        )}

        <div className="rounded-xl border border-white/[0.1] bg-[#17132a] transition-colors focus-within:border-accent/55">
          {pendingAttachments.length > 0 && (
            <div className="flex flex-wrap items-center gap-2.5 border-b border-white/[0.07] px-3 py-2.5">
              {pendingAttachments.map((att) => (
                <div
                  key={att.id}
                  className="group relative flex items-center gap-2 rounded-lg border border-white/12 bg-[#100d1e] p-1.5 pr-2.5"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={att.previewUrl}
                    alt={att.file.name}
                    className="h-11 w-11 shrink-0 rounded object-cover"
                  />
                  <div className="min-w-0 max-w-[120px]">
                    <p className="truncate text-[11px] font-medium text-white">
                      {att.file.name}
                    </p>
                    <p className="text-[10px] text-[#9e96b8] tabular-nums">
                      {formatBytes(att.file.size)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removePendingAttachment(att.id)}
                    aria-label={t("tickets.removeAttachment")}
                    className="ml-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-rose-500 transition-colors cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              <span className="ml-auto text-[11px] font-medium text-[#9e96b8] tabular-nums">
                {pendingAttachments.length}/{MAX_ATTACHMENTS}
              </span>
            </div>
          )}

          <textarea
            value={body}
            onChange={(event) => setDraftForKey(event.target.value)}
            onPaste={handlePaste}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                void send();
              }
            }}
            placeholder={
              ticket.status === "CLOSED"
                ? t("tickets.closedPlaceholder")
                : t("tickets.messagePlaceholder")
            }
            disabled={ticket.status === "CLOSED" || sending}
            rows={2}
            className="w-full resize-none bg-transparent px-3.5 pt-2.5 pb-1.5 text-sm text-white placeholder:text-[#8880a4] outline-none disabled:opacity-40"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] px-2.5 py-2">
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                multiple
                className="hidden"
                onChange={(event) => {
                  const selected = Array.from(event.target.files || []);
                  if (selected.length > 0) {
                    addFilesForKey(selected);
                  }
                  event.target.value = "";
                }}
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={
                  ticket.status === "CLOSED" ||
                  sending ||
                  pendingAttachments.length >= MAX_ATTACHMENTS
                }
                title={t("tickets.attachImage")}
                aria-label={t("tickets.attachImage")}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.04] px-2.5 text-xs font-medium text-[#d0c9e8] hover:border-accent/40 hover:bg-white/[0.08] hover:text-white disabled:cursor-not-allowed disabled:opacity-35 transition-colors cursor-pointer"
              >
                <ImagePlus className="h-3.5 w-3.5 text-accent" />
                <span>{t("tickets.attachImage")}</span>
              </button>

              <span className="hidden xl:inline text-[11px] text-[#8d85a8]">
                {t("tickets.composerHint")}
              </span>
            </div>

            <button
              type="button"
              onClick={() => void send()}
              disabled={
                (!body.trim() && pendingAttachments.length === 0) ||
                sending ||
                ticket.status === "CLOSED"
              }
              className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md bg-accent px-3.5 text-xs font-semibold text-white hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-35 transition-colors"
              aria-label={t("tickets.send")}
            >
              {sending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>{t("tickets.send")}</span>
            </button>
          </div>
        </div>
      </div>

      {lightboxImage &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[200] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            onClick={() => setLightboxImage(null)}
          >
            <div
              className="relative flex max-h-[92vh] max-w-[92vw] flex-col items-center gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex w-full items-center justify-between gap-4 rounded-lg border border-white/12 bg-[#141124]/95 px-3.5 py-2 text-xs text-white">
                <span className="truncate font-mono">{lightboxImage.fileName}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={lightboxImage.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded bg-white/10 px-2.5 py-1 font-semibold hover:bg-white/20 transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    {t("tickets.openFullImage")}
                  </a>
                  <button
                    type="button"
                    onClick={() => setLightboxImage(null)}
                    aria-label={t("common.close")}
                    className="rounded bg-white/10 p-1 hover:bg-rose-500/30 transition-colors cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lightboxImage.url}
                alt={lightboxImage.fileName}
                className="max-h-[82vh] max-w-[90vw] rounded-xl border border-white/15 object-contain shadow-2xl"
              />
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ExternalLink, ImagePlus, Loader2, Send, X } from "lucide-react";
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

  // Keep scrolling strictly inside the inner message container without outer layout jumps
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
      : "h-[520px] w-full min-w-0 rounded-lg border border-white/10";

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
      className={`relative flex flex-col overflow-hidden bg-[#0d0b16] ${containerSizeClass}`}
    >
      {isDraggingOver && (
        <div className="pointer-events-none absolute inset-2 z-30 flex items-center justify-center rounded-xl border-2 border-dashed border-accent bg-[#0d0b16]/90 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-2 text-center">
            <ImagePlus className="h-8 w-8 text-accent" />
            <p className="text-xs font-semibold text-white">{t("tickets.dropImagesHere")}</p>
          </div>
        </div>
      )}

      {!hideHeader && (
        <div className="shrink-0 border-b border-white/10 px-4 py-3.5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="min-w-0 truncate text-sm font-black text-white">{ticket.subject}</h3>
            <span
              className={`shrink-0 rounded px-2.5 py-1 text-[10px] font-black ${
                ticket.status === "OPEN"
                  ? "bg-emerald-500/10 text-emerald-300"
                  : "bg-white/5 text-white/40"
              }`}
            >
              {t(`tickets.status.${ticket.status.toLowerCase()}`)}
            </span>
          </div>
          <p className="mt-1 truncate text-[10px] font-mono text-white/35">#{ticket.orderId}</p>
        </div>
      )}

      <div
        ref={listRef}
        className="flex-1 min-h-0 space-y-3 overflow-y-auto overflow-x-hidden p-4 sm:p-5 custom-scrollbar"
      >
        {loading && (
          <div className="flex h-full items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-accent" />
          </div>
        )}
        {!loading && messages.length === 0 && (
          <div className="flex h-full items-center justify-center">
            <p className="text-center text-xs text-white/35">{t("tickets.noMessages")}</p>
          </div>
        )}
        {!loading &&
          messages.map((message) => {
            const mine = message.senderType === actor;
            const attachments: TicketAttachment[] = Array.isArray(message.attachments)
              ? message.attachments
              : [];
            return (
              <div key={message.id} className={`flex min-w-0 ${mine ? "justify-end" : "justify-start"}`}>
                <div
                  className={`min-w-0 max-w-[82%] sm:max-w-[75%] rounded-xl px-3.5 py-2.5 space-y-2 ${
                    mine ? "bg-accent/20 text-white" : "bg-white/5 text-white/85"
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
                            className="group relative overflow-hidden rounded-lg border border-white/10 bg-black/30 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={imgUrl}
                              alt={att.fileName}
                              loading="lazy"
                              className="max-h-60 w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {message.body && (
                    <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-sm">
                      {message.body}
                    </p>
                  )}

                  <p className="text-right text-[10px] text-white/40 tabular-nums">
                    {new Date(message.createdAt).toLocaleString(locale === "es" ? "es-AR" : "en-US")}
                  </p>
                </div>
              </div>
            );
          })}
      </div>

      <div className="shrink-0 border-t border-white/10 bg-[#0d0b16]">
        {error && <p className="px-3 pt-2 text-[11px] font-medium text-red-400">{error}</p>}

        {pendingAttachments.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 px-3 pt-2.5">
            {pendingAttachments.map((att) => (
              <div
                key={att.id}
                className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-white/15 bg-black/40"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={att.previewUrl}
                  alt={att.file.name}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removePendingAttachment(att.id)}
                  aria-label={t("tickets.removeAttachment")}
                  className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/80 text-white hover:bg-rose-500 transition-colors cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
            <span className="text-[11px] text-white/45 tabular-nums">
              {pendingAttachments.length}/{MAX_ATTACHMENTS}
            </span>
          </div>
        )}

        <div className="flex items-end gap-2 p-3">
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
            className="flex h-14 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-white/[0.03] text-white/75 hover:border-accent/40 hover:bg-white/[0.06] hover:text-white disabled:cursor-not-allowed disabled:opacity-30 transition-colors"
          >
            <ImagePlus className="h-4 w-4" />
          </button>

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
            className="h-14 min-w-0 flex-1 resize-none rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white outline-none focus:border-accent/40 disabled:opacity-40"
          />
          <button
            type="button"
            onClick={() => void send()}
            disabled={
              (!body.trim() && pendingAttachments.length === 0) ||
              sending ||
              ticket.status === "CLOSED"
            }
            className="flex h-14 w-12 shrink-0 cursor-pointer items-center justify-center rounded-md bg-gradient-to-r from-accent to-fuchsia-600 text-white disabled:cursor-not-allowed disabled:opacity-30 hover:brightness-110 transition-all"
            aria-label={t("tickets.send")}
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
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
              <div className="flex w-full items-center justify-between gap-4 rounded-lg border border-white/10 bg-[#141124]/95 px-3.5 py-2 text-xs text-white">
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

import { Paperclip, CheckCircle2, Clock, AlertCircle, MessageSquare } from "lucide-react";

const IMAGE_EXTS = /\.(png|jpe?g|gif|webp|svg)$/i;
function isImageUrl(url: string) {
  try { return IMAGE_EXTS.test(new URL(url, "http://x").pathname); } catch { return false; }
}
function fmt(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  });
}
function fmtDate(s: string) {
  return new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/* ─── Types (duck-typed from generated hooks) ────────────────────────────── */

export type SubmissionFile = { url: string; name: string };
export type RevisionRequest = {
  id: number;
  submissionId: number;
  revisionNumber: number;
  title: string;
  requestedChanges: string;
  priority: "low" | "normal" | "urgent";
  dueDate?: string | null;
  status: "requested" | "in_progress" | "addressed";
  createdAt: string;
};
export type SubmissionWithRevisions = {
  id: number;
  projectId: number;
  versionNumber: number;
  notes?: string | null;
  files: SubmissionFile[];
  status: "pending_review" | "revisions_requested" | "approved";
  addressedRevisionIds: number[];
  revisionRequests: RevisionRequest[];
  createdAt: string;
};
export type Message = {
  id: number;
  senderId: string;
  senderName?: string | null;
  senderRole: "admin" | "worker";
  content: string;
  type: string;
  fileUrl?: string | null;
  fileName?: string | null;
  createdAt: string;
};

/* ─── Main timeline ──────────────────────────────────────────────────────── */

export function ProjectTimeline({
  messages,
  submissions,
  isLoading,
  bottomRef,
  viewerRole,
  onUpdateRevision,
}: {
  messages: Message[];
  submissions: SubmissionWithRevisions[];
  isLoading: boolean;
  bottomRef: React.RefObject<HTMLDivElement | null>;
  viewerRole: "worker" | "admin";
  onUpdateRevision?: (id: number, status: "in_progress" | "addressed") => void;
}) {
  type Event =
    | { kind: "message"; data: Message; time: number }
    | { kind: "submission"; data: SubmissionWithRevisions; time: number };

  const events: Event[] = [
    ...messages.map((m) => ({ kind: "message" as const, data: m, time: new Date(m.createdAt).getTime() })),
    ...submissions.map((s) => ({ kind: "submission" as const, data: s, time: new Date(s.createdAt).getTime() })),
  ].sort((a, b) => a.time - b.time);

  // Build a map: revisionRequest.id → revisionNumber (across all submissions)
  const rrNumberMap = new Map<number, number>();
  for (const s of submissions) {
    for (const rr of s.revisionRequests) {
      rrNumberMap.set(rr.id, rr.revisionNumber);
    }
  }

  if (isLoading) {
    return (
      <div className="py-8 space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 rounded-2xl bg-zinc-900 animate-pulse" />
        ))}
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="py-12 flex flex-col items-center gap-2 text-center">
        <MessageSquare className="w-8 h-8 text-muted-foreground/30" />
        <p className="text-sm text-muted-foreground">
          {viewerRole === "worker"
            ? "No activity yet. Submit your first deliverable to get started."
            : "No activity yet. The worker hasn't submitted anything."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3 py-4">
      {events.map((event) => {
        if (event.kind === "message") {
          return (
            <ChatBubble
              key={`msg-${event.data.id}`}
              message={event.data}
              viewerRole={viewerRole}
            />
          );
        }
        return (
          <SubmissionCard
            key={`sub-${event.data.id}`}
            submission={event.data}
            viewerRole={viewerRole}
            rrNumberMap={rrNumberMap}
            onUpdateRevision={onUpdateRevision}
          />
        );
      })}
      <div ref={bottomRef} />
    </div>
  );
}

/* ─── Chat bubble ────────────────────────────────────────────────────────── */

function ChatBubble({ message, viewerRole }: { message: Message; viewerRole: "worker" | "admin" }) {
  const isSystem = message.senderId === "system";
  const isOwn = viewerRole === "worker" ? message.senderRole === "worker" : message.senderRole === "admin";
  const fileUrl = message.fileUrl;
  const isImage = fileUrl && isImageUrl(fileUrl);

  if (isSystem) {
    return (
      <div className="flex justify-center">
        <div className="max-w-sm text-center px-4 py-3 rounded-2xl bg-zinc-900/60 border border-zinc-800/60 text-xs text-muted-foreground whitespace-pre-wrap leading-relaxed">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex gap-2.5 ${isOwn ? "flex-row-reverse" : ""}`}>
      <div className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold ${
        message.senderRole === "admin" ? "bg-violet-900/40 text-violet-300" : "bg-blue-900/40 text-blue-300"
      }`}>
        {message.senderRole === "admin" ? "A" : "W"}
      </div>
      <div className="max-w-[72%]">
        <div className={`flex items-baseline gap-2 mb-1 ${isOwn ? "flex-row-reverse" : ""}`}>
          <span className="text-[11px] font-medium text-muted-foreground">
            {message.senderName ?? (message.senderRole === "admin" ? "Admin" : "Worker")}
          </span>
          <time className="text-[10px] text-muted-foreground/60">{fmt(message.createdAt)}</time>
        </div>
        <div className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ${
          isOwn
            ? "bg-blue-950/60 border border-blue-900/30 text-blue-50"
            : "bg-zinc-900 border border-zinc-800 text-foreground"
        }`}>
          {message.content && <p className="whitespace-pre-wrap">{message.content}</p>}
          {isImage ? (
            <a href={fileUrl} target="_blank" rel="noreferrer" className="mt-2 block">
              <img src={fileUrl} alt={message.fileName ?? "Attachment"} className="max-h-48 rounded-xl object-cover border border-border hover:opacity-90 transition-opacity" />
            </a>
          ) : fileUrl ? (
            <a href={fileUrl} target="_blank" rel="noreferrer" className="mt-2 flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 transition-colors">
              <Paperclip className="w-3 h-3" />{message.fileName || "Attachment"}
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ─── Submission card ────────────────────────────────────────────────────── */

function SubmissionCard({
  submission,
  viewerRole,
  rrNumberMap,
  onUpdateRevision,
}: {
  submission: SubmissionWithRevisions;
  viewerRole: "worker" | "admin";
  rrNumberMap: Map<number, number>;
  onUpdateRevision?: (id: number, status: "in_progress" | "addressed") => void;
}) {
  const isApproved = submission.status === "approved";
  const isRevisions = submission.status === "revisions_requested";
  const isPending = submission.status === "pending_review";

  const borderColor = isApproved
    ? "border-emerald-800/40"
    : isRevisions
    ? "border-orange-800/40"
    : "border-blue-800/30";

  const headerBg = isApproved
    ? "bg-emerald-950/40"
    : isRevisions
    ? "bg-orange-950/20"
    : "bg-zinc-900/60";

  return (
    <div className={`rounded-2xl border ${borderColor} overflow-hidden`}>
      {/* Header row */}
      <div className={`${headerBg} px-4 py-3 flex items-center justify-between gap-3`}>
        <div className="flex items-center gap-3">
          <span className="font-bold text-sm tracking-tight">
            V{submission.versionNumber}
          </span>
          <SubmissionStatusBadge status={submission.status} />
        </div>
        <time className="text-[11px] text-muted-foreground shrink-0">{fmt(submission.createdAt)}</time>
      </div>

      {/* Addresses */}
      {submission.addressedRevisionIds.length > 0 && (
        <div className="px-4 py-2 flex flex-wrap items-center gap-1.5 border-b border-border">
          <span className="text-[11px] text-muted-foreground">Addresses:</span>
          {submission.addressedRevisionIds.map((id) => {
            const n = rrNumberMap.get(id) ?? "?";
            return (
              <span key={id} className="text-[10px] font-semibold bg-zinc-800 text-zinc-300 px-2 py-0.5 rounded-full">
                R{n}
              </span>
            );
          })}
        </div>
      )}

      {/* Files */}
      {submission.files.length > 0 && (
        <div className="px-4 py-3 space-y-2 border-b border-border">
          {submission.files.map((f) => {
            const img = isImageUrl(f.url);
            return img ? (
              <a key={f.url} href={f.url} target="_blank" rel="noreferrer" className="block">
                <img src={f.url} alt={f.name} className="max-h-56 rounded-xl object-cover border border-border hover:opacity-90 transition-opacity" />
              </a>
            ) : (
              <a key={f.url} href={f.url} target="_blank" rel="noreferrer"
                className="flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-sm hover:bg-zinc-800 transition-colors">
                <Paperclip className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                <span className="truncate">{f.name}</span>
              </a>
            );
          })}
        </div>
      )}

      {/* Notes */}
      {submission.notes && (
        <div className="px-4 py-3 border-b border-border">
          <p className="text-sm leading-relaxed text-muted-foreground whitespace-pre-wrap">{submission.notes}</p>
        </div>
      )}

      {/* Revision Requests */}
      {submission.revisionRequests.length > 0 && (
        <div className="px-3 py-2 space-y-2">
          {submission.revisionRequests.map((rr) => (
            <RevisionRequestCard
              key={rr.id}
              revision={rr}
              viewerRole={viewerRole}
              onUpdate={onUpdateRevision}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Revision request card ──────────────────────────────────────────────── */

type ParsedChange = { text: string; imageUrls?: string[]; imageDataUrl?: string | null };

function parseChanges(raw: string): ParsedChange[] | null {
  try {
    const arr = JSON.parse(raw);
    if (Array.isArray(arr) && arr.length > 0 && typeof arr[0]?.text === "string") return arr as ParsedChange[];
  } catch {}
  return null;
}

export function RevisionRequestCard({
  revision,
  viewerRole,
  onUpdate,
}: {
  revision: RevisionRequest;
  viewerRole: "worker" | "admin";
  onUpdate?: (id: number, status: "in_progress" | "addressed") => void;
}) {
  const isAddressed = revision.status === "addressed";
  const isInProgress = revision.status === "in_progress";

  const statusIcon = isAddressed
    ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
    : isInProgress
    ? <Clock className="w-3.5 h-3.5 text-blue-400" />
    : <AlertCircle className="w-3.5 h-3.5 text-orange-400" />;

  const parsedChanges = parseChanges(revision.requestedChanges);

  return (
    <div className={`rounded-xl border px-3 py-3 ${
      isAddressed
        ? "bg-emerald-950/10 border-emerald-900/20"
        : isInProgress
        ? "bg-blue-950/20 border-blue-900/20"
        : "bg-orange-950/20 border-orange-900/30"
    }`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <span className="flex-shrink-0 mt-0.5">{statusIcon}</span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="text-[11px] font-bold text-muted-foreground">R{revision.revisionNumber}</span>
              <time className="text-[10px] text-muted-foreground/60">{fmtDate(revision.createdAt)}</time>
            </div>
            <p className="text-[13px] font-semibold leading-tight mb-2">{revision.title}</p>

            {parsedChanges ? (
              <div className="space-y-3">
                {parsedChanges.map((change, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">
                        Change {idx + 1}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap">{change.text}</p>
                    {/* Support both new imageUrls[] and legacy imageDataUrl */}
                    {(change.imageUrls && change.imageUrls.length > 0) ? (
                      <div className="flex flex-wrap gap-2 mt-1">
                        {change.imageUrls.map((url, i) => (
                          <a key={i} href={url} target="_blank" rel="noreferrer">
                            <img src={url} alt={`Change ${idx + 1} photo ${i + 1}`}
                              className="max-h-36 w-auto rounded-lg border border-border object-contain hover:opacity-90 transition-opacity" />
                          </a>
                        ))}
                      </div>
                    ) : change.imageDataUrl ? (
                      <img src={change.imageDataUrl} alt={`Change ${idx + 1}`}
                        className="max-h-48 w-auto rounded-lg border border-border object-contain mt-1" />
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap">{revision.requestedChanges}</p>
            )}
          </div>
        </div>
        <div className="flex-shrink-0">
          <StatusPill status={revision.status} />
        </div>
      </div>

      {/* Worker actions */}
      {viewerRole === "worker" && !isAddressed && onUpdate && (
        <div className="flex gap-2 mt-3 pt-2 border-t border-border">
          {!isInProgress && (
            <button
              onClick={() => onUpdate(revision.id, "in_progress")}
              className="text-[11px] font-medium text-blue-400 hover:text-blue-300 transition-colors"
            >
              Mark In Progress
            </button>
          )}
          {isInProgress && (
            <button
              onClick={() => onUpdate(revision.id, "addressed")}
              className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300 transition-colors"
            >
              Mark Addressed
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ─── Small UI atoms ─────────────────────────────────────────────────────── */

function SubmissionStatusBadge({ status }: { status: string }) {
  const map = {
    pending_review: { label: "Pending Review", color: "bg-blue-900/30 text-blue-300" },
    revisions_requested: { label: "Revisions Requested", color: "bg-orange-900/30 text-orange-300" },
    approved: { label: "Approved", color: "bg-emerald-900/30 text-emerald-300" },
  };
  const { label, color } = map[status as keyof typeof map] ?? { label: status, color: "bg-zinc-800 text-zinc-400" };
  return (
    <span className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${color}`}>
      {label}
    </span>
  );
}

function StatusPill({ status }: { status: string }) {
  const map = {
    requested: "text-orange-400/70",
    in_progress: "text-blue-400/70",
    addressed: "text-emerald-400/70",
  };
  const labels = { requested: "Requested", in_progress: "In Progress", addressed: "Addressed" };
  return (
    <span className={`text-[10px] font-medium ${map[status as keyof typeof map] ?? ""}`}>
      {labels[status as keyof typeof labels] ?? status}
    </span>
  );
}

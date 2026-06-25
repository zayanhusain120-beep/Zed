import { useParams, Link } from "wouter";
import {
  useGetProject,
  getGetProjectQueryKey,
  useClaimProject,
  useListMessages,
  getListMessagesQueryKey,
  useCreateMessage,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { useState, useRef, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, CheckCircle2, Send, Paperclip, AlertCircle } from "lucide-react";
import { ImageViewer } from "@/components/image-viewer";

export function WorkerProjectDetail() {
  const { id } = useParams();
  const projectId = Number(id);
  const { data: project, isLoading } = useGetProject(projectId, {
    query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId) },
  });

  const claimMutation = useClaimProject();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center py-32">
        <div className="w-5 h-5 rounded-full border-2 border-foreground/20 border-t-foreground animate-spin" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex-1 flex items-center justify-center py-32 text-muted-foreground text-sm">
        Project not found.
      </div>
    );
  }

  const handleClaim = () => {
    claimMutation.mutate(
      { id: projectId },
      {
        onSuccess: () => {
          toast({ title: "Project claimed" });
          queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
          queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(projectId) });
        },
      },
    );
  };

  const isClaimed = project.claimedBy === "worker";

  if (isClaimed) {
    return <TimelineView project={project} projectId={projectId} />;
  }

  return <ProductView project={project} onClaim={handleClaim} claiming={claimMutation.isPending} />;
}

/* ─────────────────────────────────────────────── Product detail (available) */

function ProductView({
  project,
  onClaim,
  claiming,
}: {
  project: any;
  onClaim: () => void;
  claiming: boolean;
}) {
  const allImages = [
    ...(project.coverImage ? [project.coverImage] : []),
    ...(project.referenceImages ?? []),
  ];

  return (
    <div className="min-h-full">
      {/* Back */}
      <div className="px-8 pt-6">
        <Link href="/dashboard">
          <button className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
        </Link>
      </div>

      <div className="max-w-5xl mx-auto px-8 pt-6 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-12">
          {/* Left: images */}
          <div>
            <ImageViewer images={allImages} alt={project.title} />
          </div>

          {/* Right: details */}
          <div className="space-y-6">
            <div>
              <p className="text-sm text-muted-foreground mb-1 font-medium">3D Modeling Project</p>
              <h1 className="text-2xl font-semibold tracking-tight leading-snug">{project.title}</h1>
            </div>

            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-semibold">${project.price}</span>
              <span className="text-sm text-muted-foreground">fixed payout</span>
            </div>

            <div className="bg-zinc-900 rounded-2xl p-4 space-y-3">
              <Row label="Deadline" value={new Date(project.deadline).toLocaleDateString("en-US", { weekday: "short", month: "long", day: "numeric", year: "numeric" })} />
              {project.deliverables && <Row label="Deliverables" value={project.deliverables} />}
              {project.sizeRequirements && <Row label="Size" value={project.sizeRequirements} />}
            </div>

            <Button
              size="lg"
              className="w-full h-12 text-base font-medium rounded-xl"
              onClick={onClaim}
              disabled={claiming}
              data-testid="button-claim-sidebar"
            >
              {claiming ? "Claiming…" : "Claim Project"}
            </Button>

            {project.description && (
              <div className="pt-2 border-t border-border">
                <p className="text-sm font-medium mb-2 text-foreground/80">About</p>
                <p className="text-sm text-muted-foreground leading-relaxed">{project.description}</p>
              </div>
            )}

            {project.instructions && (
              <div className="pt-2 border-t border-border">
                <p className="text-sm font-medium mb-2 text-foreground/80">Instructions</p>
                <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
                  {project.instructions}
                </p>
              </div>
            )}

            {project.resources && (
              <div className="pt-2 border-t border-border">
                <p className="text-sm font-medium mb-2 text-foreground/80">Resources</p>
                <p className="text-sm text-muted-foreground leading-relaxed">{project.resources}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-[12px] text-muted-foreground font-medium">{label}</span>
      <span className="text-[13px] text-right leading-snug max-w-[60%]">{value}</span>
    </div>
  );
}

/* ─────────────────────────────────────────────── Timeline (claimed project) */

function TimelineView({ project, projectId }: { project: any; projectId: number }) {
  const { data: messages, isLoading } = useListMessages(projectId, {
    query: {
      enabled: true,
      queryKey: getListMessagesQueryKey(projectId),
      refetchInterval: 8000,
    },
  });

  const createMessage = useCreateMessage();
  const queryClient = useQueryClient();
  const [content, setContent] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [showFile, setShowFile] = useState(false);
  const { toast } = useToast();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = (type: "text" | "submission") => {
    if (!content.trim() && !fileUrl.trim()) return;
    createMessage.mutate(
      {
        id: projectId,
        data: {
          content,
          type,
          fileUrl: fileUrl || undefined,
          fileName: fileUrl ? fileUrl.split("/").pop() : undefined,
        },
      },
      {
        onSuccess: () => {
          setContent("");
          setFileUrl("");
          setShowFile(false);
          queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(projectId) });
          if (type === "submission") {
            queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
          }
        },
        onError: () => toast({ title: "Failed to send", variant: "destructive" }),
      },
    );
  };

  const STATUS_LABEL: Record<string, string> = {
    claimed: "In Progress",
    submitted: "Submitted — Awaiting Review",
    revision: "Revision Requested",
    approved: "Approved",
    paid: "Paid",
  };

  const canSubmit = project.status === "claimed" || project.status === "revision";

  return (
    <div className="min-h-full flex flex-col">
      {/* Sticky header */}
      <div className="sticky top-0 z-10 bg-background/90 backdrop-blur border-b border-border px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/dashboard">
            <button className="p-1.5 text-muted-foreground hover:text-foreground transition-colors rounded-md hover:bg-secondary">
              <ArrowLeft className="w-4 h-4" />
            </button>
          </Link>
          <div>
            <p className="text-[13px] font-semibold leading-tight">{project.title}</p>
            <p className="text-[11px] text-muted-foreground">{STATUS_LABEL[project.status] ?? project.status}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold">${project.price}</span>
          <Badge
            variant="outline"
            className={`text-[10px] font-medium uppercase tracking-wide ${
              project.status === "approved" || project.status === "paid"
                ? "border-emerald-500/30 text-emerald-400"
                : project.status === "revision"
                ? "border-orange-500/30 text-orange-400"
                : "border-border"
            }`}
          >
            {project.status}
          </Badge>
        </div>
      </div>

      {/* Timeline */}
      <div className="flex-1 max-w-2xl mx-auto w-full px-6 py-8">
        <div className="relative">
          {/* Vertical line */}
          <div className="absolute left-[19px] top-8 bottom-0 w-px bg-border" />

          {/* ── Entry 0: Project Accepted ── */}
          <TimelineEntry
            icon={<CheckCircle2 className="w-4 h-4 text-emerald-400" />}
            label="Project Accepted"
            timestamp={project.createdAt}
            accent
          >
            <div className="bg-zinc-900 rounded-2xl p-5 space-y-4 mt-2">
              <div className="grid grid-cols-2 gap-4">
                <InfoBlock
                  label="Payout"
                  value={`$${project.price}`}
                  valueClass="text-lg font-semibold"
                />
                <InfoBlock
                  label="Deadline"
                  value={new Date(project.deadline).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                  valueClass="text-lg font-semibold"
                />
              </div>
              {project.deliverables && (
                <InfoBlock label="Deliverables" value={project.deliverables} />
              )}
              {project.sizeRequirements && (
                <InfoBlock label="Size Requirements" value={project.sizeRequirements} />
              )}
              {project.instructions && (
                <InfoBlock label="Instructions" value={project.instructions} multiline />
              )}
            </div>
          </TimelineEntry>

          {/* ── Messages ── */}
          {isLoading ? (
            <div className="ml-10 mt-6 space-y-4">
              {[1, 2].map((i) => (
                <div key={i} className="h-16 rounded-2xl bg-zinc-900 animate-pulse" />
              ))}
            </div>
          ) : (
            messages?.map((msg) => {
              const isWorker = msg.senderRole === "worker";
              return (
                <TimelineEntry
                  key={msg.id}
                  icon={
                    msg.type === "revision_request" ? (
                      <AlertCircle className="w-4 h-4 text-orange-400" />
                    ) : (
                      <div
                        className={`w-2.5 h-2.5 rounded-full ${isWorker ? "bg-blue-400" : "bg-zinc-400"}`}
                      />
                    )
                  }
                  label={
                    msg.type === "submission"
                      ? "Work Submitted"
                      : msg.type === "revision_request"
                      ? "Revision Requested"
                      : isWorker
                      ? "You"
                      : "Admin"
                  }
                  timestamp={msg.createdAt}
                >
                  <div
                    className={`rounded-2xl p-4 mt-2 ${
                      isWorker
                        ? "bg-blue-950/40 border border-blue-900/30"
                        : "bg-zinc-900"
                    }`}
                  >
                    {msg.type === "submission" && (
                      <p className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider mb-2">
                        Submission
                      </p>
                    )}
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                    {msg.fileUrl && (
                      <a
                        href={msg.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 transition-colors"
                      >
                        <Paperclip className="w-3 h-3" />
                        {msg.fileName || "Attachment"}
                      </a>
                    )}
                  </div>
                </TimelineEntry>
              );
            })
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Compose bar */}
      {(project.status === "claimed" ||
        project.status === "submitted" ||
        project.status === "revision") && (
        <div className="sticky bottom-0 border-t border-border bg-background/95 backdrop-blur px-6 py-4">
          <div className="max-w-2xl mx-auto space-y-2">
            {showFile && (
              <Input
                placeholder="File URL (Dropbox, Drive, etc.)"
                value={fileUrl}
                onChange={(e) => setFileUrl(e.target.value)}
                className="text-sm rounded-xl bg-zinc-900 border-zinc-800"
                data-testid="input-file-url"
              />
            )}
            <div className="flex items-end gap-2">
              <div className="flex-1 bg-zinc-900 border border-zinc-800 rounded-2xl px-4 py-2.5">
                <Textarea
                  placeholder={canSubmit ? "Message or submission notes…" : "Message admin…"}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="min-h-0 h-auto border-0 bg-transparent p-0 resize-none focus-visible:ring-0 text-sm leading-relaxed"
                  rows={1}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend("text");
                    }
                  }}
                  data-testid="textarea-message"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <button
                  onClick={() => setShowFile((s) => !s)}
                  className={`p-2 rounded-xl border transition-colors text-muted-foreground hover:text-foreground ${showFile ? "bg-secondary border-border" : "border-transparent hover:bg-secondary"}`}
                >
                  <Paperclip className="w-4 h-4" />
                </button>
                {canSubmit ? (
                  <button
                    onClick={() => handleSend("submission")}
                    disabled={!fileUrl.trim() || createMessage.isPending}
                    className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-medium transition-colors"
                    data-testid="button-submit-work"
                    title="Submit work"
                  >
                    Submit
                  </button>
                ) : (
                  <button
                    onClick={() => handleSend("text")}
                    disabled={!content.trim() || createMessage.isPending}
                    className="p-2 rounded-xl bg-foreground text-background disabled:opacity-40 transition-colors"
                    data-testid="button-send-message"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                )}
                {canSubmit && (
                  <button
                    onClick={() => handleSend("text")}
                    disabled={!content.trim() || createMessage.isPending}
                    className="p-2 rounded-xl bg-foreground text-background disabled:opacity-40 transition-colors"
                    data-testid="button-send-message"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TimelineEntry({
  icon,
  label,
  timestamp,
  children,
  accent = false,
}: {
  icon: React.ReactNode;
  label: string;
  timestamp: string;
  children?: React.ReactNode;
  accent?: boolean;
}) {
  return (
    <div className="flex gap-4 pb-8 relative">
      {/* Dot / icon */}
      <div className="flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-full bg-zinc-900 border border-border z-10">
        {icon}
      </div>
      {/* Content */}
      <div className="flex-1 min-w-0 pt-2">
        <div className="flex items-baseline justify-between gap-2 mb-1">
          <p className={`text-[13px] font-semibold ${accent ? "text-foreground" : "text-foreground/80"}`}>
            {label}
          </p>
          <time className="text-[11px] text-muted-foreground whitespace-nowrap shrink-0">
            {new Date(timestamp).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })}
          </time>
        </div>
        {children}
      </div>
    </div>
  );
}

function InfoBlock({
  label,
  value,
  valueClass = "text-sm",
  multiline = false,
}: {
  label: string;
  value: string;
  valueClass?: string;
  multiline?: boolean;
}) {
  return (
    <div>
      <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider mb-1">
        {label}
      </p>
      <p className={`${valueClass} leading-relaxed ${multiline ? "whitespace-pre-wrap" : ""}`}>
        {value}
      </p>
    </div>
  );
}

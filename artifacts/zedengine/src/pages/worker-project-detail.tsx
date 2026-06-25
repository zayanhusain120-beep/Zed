import { useParams, Link, useLocation } from "wouter";
import {
  useGetProject,
  getGetProjectQueryKey,
  useClaimProject,
  useUnclaimProject,
  useListMessages,
  getListMessagesQueryKey,
  useCreateMessage,
  getListProjectsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useRef, useEffect, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft, CheckCircle2, Paperclip, AlertCircle,
  FileText, MessageSquare, Flag, CalendarDays,
} from "lucide-react";
import { ImageViewer } from "@/components/image-viewer";
import { ComposeBar } from "@/components/compose-bar";

const IMAGE_EXTS = /\.(png|jpe?g|gif|webp|svg)$/i;
function isImageUrl(url: string) {
  try { return IMAGE_EXTS.test(new URL(url, "http://x").pathname); } catch { return false; }
}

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
          queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
        },
      },
    );
  };

  const isClaimed = project.claimedBy === "worker";
  if (isClaimed) return <ClaimedView project={project} projectId={projectId} />;
  return <ProductView project={project} onClaim={handleClaim} claiming={claimMutation.isPending} />;
}

/* ─── Available project: product-detail layout ──────────────────────────── */

function ProductView({ project, onClaim, claiming }: { project: any; onClaim: () => void; claiming: boolean }) {
  const allImages = [
    ...(project.coverImage ? [project.coverImage] : []),
    ...(project.referenceImages ?? []),
  ];

  return (
    <div className="min-h-full">
      <div className="px-8 pt-6">
        <Link href="/dashboard">
          <button className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" />Back
          </button>
        </Link>
      </div>
      <div className="max-w-5xl mx-auto px-8 pt-6 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-12">
          <div><ImageViewer images={allImages} alt={project.title} /></div>
          <div className="space-y-6">
            <div>
              <p className="text-sm text-muted-foreground mb-1 font-medium">3D Modeling Project</p>
              <h1 className="text-2xl font-semibold tracking-tight">{project.title}</h1>
            </div>
            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-semibold">${project.price}</span>
              <span className="text-sm text-muted-foreground">fixed payout</span>
            </div>
            <div className="bg-zinc-900 rounded-2xl p-4 space-y-3">
              <InfoRow label="Deadline" value={new Date(project.deadline).toLocaleDateString("en-US", { weekday: "short", month: "long", day: "numeric", year: "numeric" })} />
              {project.deliverables && <InfoRow label="Deliverables" value={project.deliverables} />}
              {project.sizeRequirements && <InfoRow label="Size" value={project.sizeRequirements} />}
            </div>
            {project.milestones?.length > 0 && (
              <MilestoneList milestones={project.milestones} />
            )}
            <Button size="lg" className="w-full h-12 text-base font-medium rounded-xl" onClick={onClaim} disabled={claiming} data-testid="button-claim-sidebar">
              {claiming ? "Claiming…" : "Claim Project"}
            </Button>
            {project.description && <TextBlock label="About" value={project.description} />}
            {project.instructions && <TextBlock label="Instructions" value={project.instructions} pre />}
            {project.resources && <TextBlock label="Resources" value={project.resources} />}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Claimed project: tabbed layout ───────────────────────────────────── */

type Tab = "brief" | "timeline";

function ClaimedView({ project, projectId }: { project: any; projectId: number }) {
  const [tab, setTab] = useState<Tab>("timeline");

  const { data: messages, isLoading: messagesLoading } = useListMessages(projectId, {
    query: { enabled: true, queryKey: getListMessagesQueryKey(projectId), refetchInterval: 8000 },
  });

  const createMessage = useCreateMessage();
  const unclaimMutation = useUnclaimProject();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (tab === "timeline") bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, tab]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(projectId) });
    queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
    queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
  };

  const handleSendText = (content: string, fileUrl?: string, fileName?: string) => {
    createMessage.mutate(
      { id: projectId, data: { content, type: "text", fileUrl, fileName } },
      { onSuccess: invalidateAll, onError: () => toast({ title: "Failed to send", variant: "destructive" }) },
    );
  };

  const handleSubmitWork = (content: string, fileUrl?: string, fileName?: string) => {
    createMessage.mutate(
      { id: projectId, data: { content, type: "submission", fileUrl, fileName } },
      {
        onSuccess: () => { invalidateAll(); toast({ title: "Work submitted!" }); },
        onError: () => toast({ title: "Failed to submit", variant: "destructive" }),
      },
    );
  };

  const handleDrop = () => {
    if (!confirm("Drop this project? It will return to the available pool.")) return;
    unclaimMutation.mutate({ id: projectId }, {
      onSuccess: () => {
        toast({ title: "Project dropped" });
        queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
        setLocation("/dashboard");
      },
      onError: () => toast({ title: "Failed to drop project", variant: "destructive" }),
    });
  };

  const STATUS_COLOR: Record<string, string> = {
    claimed: "border-blue-500/30 text-blue-400",
    submitted: "border-amber-500/30 text-amber-400",
    revision: "border-orange-500/30 text-orange-400",
    approved: "border-emerald-500/30 text-emerald-400",
    paid: "border-zinc-600 text-zinc-400",
  };

  const canCompose = project.status === "claimed" || project.status === "submitted" || project.status === "revision";
  const canSubmit = project.status === "claimed" || project.status === "revision";
  const canDrop = project.status === "claimed";

  const allImages = [
    ...(project.coverImage ? [project.coverImage] : []),
    ...(project.referenceImages ?? []),
  ];

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background/90 backdrop-blur border-b border-border px-6 py-3 flex items-center gap-3">
        <Link href="/dashboard">
          <button className="p-1.5 text-muted-foreground hover:text-foreground transition-colors rounded-md hover:bg-secondary shrink-0">
            <ArrowLeft className="w-4 h-4" />
          </button>
        </Link>
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-semibold truncate">{project.title}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-sm font-semibold">${project.price}</span>
          <Badge variant="outline" className={`text-[10px] font-medium uppercase tracking-wide ${STATUS_COLOR[project.status] ?? "border-border"}`}>
            {project.status}
          </Badge>
          {canDrop && (
            <button
              onClick={handleDrop}
              disabled={unclaimMutation.isPending}
              className="text-[11px] text-destructive/60 hover:text-destructive transition-colors disabled:opacity-40 ml-1"
              data-testid="button-drop-project"
            >
              Drop
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-border px-6 flex gap-1 bg-background shrink-0">
        <TabButton active={tab === "brief"} onClick={() => setTab("brief")} icon={<FileText className="w-3.5 h-3.5" />} label="Brief" />
        <TabButton active={tab === "timeline"} onClick={() => setTab("timeline")} icon={<MessageSquare className="w-3.5 h-3.5" />} label="Revisions" />
      </div>

      {/* Brief tab */}
      {tab === "brief" && (
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-4xl mx-auto px-6 py-8">
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-10">
              <div>{allImages.length > 0 && <ImageViewer images={allImages} alt={project.title} />}</div>
              <div className="space-y-6">
                <div className="bg-zinc-900 rounded-2xl p-5 space-y-4">
                  <InfoBlock label="Payout" value={`$${project.price}`} valueClass="text-xl font-semibold" />
                  <InfoBlock label="Final Deadline" value={new Date(project.deadline).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })} />
                  {project.deliverables && <InfoBlock label="Deliverables" value={project.deliverables} />}
                  {project.sizeRequirements && <InfoBlock label="Size / Polycount" value={project.sizeRequirements} />}
                </div>
                {project.milestones?.length > 0 && <MilestoneList milestones={project.milestones} />}
                {project.description && <TextBlock label="Description" value={project.description} />}
                {project.instructions && <TextBlock label="Instructions" value={project.instructions} pre />}
                {project.resources && <TextBlock label="Resources" value={project.resources} />}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Timeline tab */}
      {tab === "timeline" && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto">
            <div className="max-w-2xl mx-auto px-6 py-8">
              <RevisionTimeline
                project={project}
                messages={messages ?? []}
                isLoading={messagesLoading}
                bottomRef={bottomRef}
              />
            </div>
          </div>
          {canCompose && (
            <ComposeBar
              mode="worker"
              isPending={createMessage.isPending}
              onSendText={handleSendText}
              onSubmitWork={canSubmit ? handleSubmitWork : undefined}
            />
          )}
        </div>
      )}
    </div>
  );
}

/* ─── Shared revision timeline ──────────────────────────────────────────── */

export function RevisionTimeline({
  project,
  messages,
  isLoading,
  bottomRef,
  viewerRole = "worker",
}: {
  project: any;
  messages: any[];
  isLoading: boolean;
  bottomRef: React.RefObject<HTMLDivElement | null>;
  viewerRole?: "worker" | "admin";
}) {
  // Split messages into rounds separated by revision_request boundaries
  // Each round: [ ...messages up to and including a revision_request ]
  // Last round: remaining messages after the last revision_request (or all if none)
  type Round = { revisionRequestContent?: string; messages: any[] };
  const rounds: Round[] = [];
  let currentMessages: any[] = [];

  for (const msg of messages) {
    currentMessages.push(msg);
    if (msg.type === "revision_request") {
      rounds.push({ revisionRequestContent: msg.content, messages: currentMessages });
      currentMessages = [];
    }
  }
  // Active (in-progress) round
  rounds.push({ messages: currentMessages });

  // For labeling: rounds[0] = Initial Work, rounds[1] = Revision 1, etc.
  // But the final open round shows what the current task is.

  return (
    <div className="space-y-0">
      {/* Project claimed anchor */}
      <div className="flex gap-4 pb-6 relative">
        <div className="absolute left-[19px] top-10 bottom-0 w-px bg-border" />
        <div className="flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-full bg-zinc-900 border border-border z-10">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
        </div>
        <div className="flex-1 min-w-0 pt-2">
          <p className="text-[13px] font-semibold text-foreground">Project Claimed</p>
          <time className="text-[11px] text-muted-foreground">
            {new Date(project.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
          </time>
        </div>
      </div>

      {isLoading ? (
        <div className="ml-14 space-y-3">
          {[1, 2].map((i) => <div key={i} className="h-16 rounded-2xl bg-zinc-900 animate-pulse" />)}
        </div>
      ) : (
        rounds.map((round, rIdx) => {
          const isActive = rIdx === rounds.length - 1;
          const roundNumber = rIdx + 1;
          // Label the current active round
          const roundLabel = rIdx === 0
            ? "Initial Submission"
            : `Revision ${rIdx}`;
          const prevRevisionContent = rIdx > 0 ? rounds[rIdx - 1].revisionRequestContent : null;

          return (
            <div key={rIdx}>
              {/* Round section header — shown for every round after the first, or always if there are multiple */}
              {(rounds.length > 1 || rIdx > 0) && (
                <div className="flex items-start gap-3 py-4 relative">
                  <div className="absolute left-[19px] top-0 bottom-0 w-px bg-border" />
                  <div className="flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-full bg-background border-2 border-border z-10 shrink-0">
                    <span className="text-[11px] font-bold text-muted-foreground">{roundNumber}</span>
                  </div>
                  <div className="flex-1 min-w-0 pt-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {roundLabel}
                    </p>
                    {/* Show what was requested in the previous revision */}
                    {prevRevisionContent && (
                      <div className="mt-2 bg-orange-950/20 border border-orange-900/30 rounded-xl px-3 py-2">
                        <p className="text-[10px] font-semibold text-orange-400/80 uppercase tracking-wider mb-1">Changes requested</p>
                        <p className="text-[12px] text-orange-200/70 leading-relaxed line-clamp-3">{prevRevisionContent}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Messages in this round */}
              {round.messages.map((msg, mIdx) => {
                const isLast = isActive && mIdx === round.messages.length - 1;
                const isOwn = viewerRole === "worker" ? msg.senderRole === "worker" : msg.senderRole === "admin";
                // Skip the revision_request message itself since it's shown as the next round header
                if (msg.type === "revision_request" && !isActive) return null;
                return (
                  <MessageEntry
                    key={msg.id}
                    msg={msg}
                    isOwn={isOwn}
                    viewerRole={viewerRole}
                    showLine={!isLast}
                  />
                );
              })}

              {/* Empty active round prompt */}
              {isActive && round.messages.filter((m: any) => m.type !== "revision_request").length === 0 && (
                <div className="flex gap-4 pb-6 relative">
                  <div className="flex-shrink-0 w-10 h-10" />
                  <div className="flex-1 pt-3">
                    <p className="text-[12px] text-muted-foreground italic">
                      {viewerRole === "worker"
                        ? rIdx === 0
                          ? "Submit your initial work using the Submit button below."
                          : "Address the changes above and submit your revised work."
                        : "Waiting for the worker to submit work."}
                    </p>
                  </div>
                </div>
              )}
            </div>
          );
        })
      )}

      <div ref={bottomRef} />
    </div>
  );
}

function MessageEntry({
  msg,
  isOwn,
  viewerRole,
  showLine,
}: {
  msg: any;
  isOwn: boolean;
  viewerRole: "worker" | "admin";
  showLine: boolean;
}) {
  const isSubmission = msg.type === "submission";
  const isRevRequest = msg.type === "revision_request";
  const isSystem = msg.senderId === "system";

  const icon = isSubmission ? (
    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
  ) : isRevRequest ? (
    <AlertCircle className="w-4 h-4 text-orange-400" />
  ) : (
    <div className={`w-2.5 h-2.5 rounded-full ${isSystem ? "bg-zinc-500" : isOwn ? "bg-blue-400" : "bg-zinc-400"}`} />
  );

  const label = isSubmission
    ? "Work Submitted"
    : isRevRequest
    ? "Revision Requested"
    : isSystem
    ? "ZedEngine"
    : isOwn
    ? "You"
    : viewerRole === "worker"
    ? "Admin"
    : "Worker";

  const bubbleClass = isSubmission
    ? "bg-emerald-950/40 border border-emerald-900/30"
    : isRevRequest
    ? "bg-orange-950/30 border border-orange-900/30"
    : isSystem
    ? "bg-zinc-900/60 border border-zinc-800"
    : isOwn
    ? "bg-blue-950/40 border border-blue-900/30"
    : "bg-zinc-900";

  const fileUrl = msg.fileUrl;
  const isImage = fileUrl && isImageUrl(fileUrl);

  return (
    <div className="flex gap-4 pb-6 relative">
      {showLine && <div className="absolute left-[19px] top-10 bottom-0 w-px bg-border" />}
      <div className="flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-full bg-zinc-900 border border-border z-10">
        {icon}
      </div>
      <div className="flex-1 min-w-0 pt-1.5">
        <div className="flex items-baseline justify-between gap-2 mb-2">
          <p className="text-[13px] font-semibold text-foreground/80">{label}</p>
          <time className="text-[11px] text-muted-foreground whitespace-nowrap shrink-0">
            {new Date(msg.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
          </time>
        </div>
        <div className={`rounded-2xl p-4 ${bubbleClass}`}>
          {isSubmission && <p className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider mb-2">Submission</p>}
          {isRevRequest && <p className="text-[11px] font-semibold text-orange-400 uppercase tracking-wider mb-2">Revision Request</p>}
          {msg.content && <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>}
          {isImage ? (
            <a href={fileUrl} target="_blank" rel="noreferrer" className="mt-3 block">
              <img
                src={fileUrl}
                alt={msg.fileName ?? "Attachment"}
                className="max-h-64 rounded-xl object-cover border border-border hover:opacity-90 transition-opacity"
              />
            </a>
          ) : fileUrl ? (
            <a href={fileUrl} target="_blank" rel="noreferrer" className="mt-2 flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 transition-colors">
              <Paperclip className="w-3 h-3" />{msg.fileName || "Attachment"}
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ─── Milestone list ────────────────────────────────────────────────────── */

function MilestoneList({ milestones }: { milestones: Array<{ title: string; dueDate: string }> }) {
  return (
    <div className="border border-border rounded-2xl overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border bg-zinc-900/60">
        <Flag className="w-3.5 h-3.5 text-muted-foreground" />
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Milestones</p>
      </div>
      <div className="divide-y divide-border">
        {milestones.map((m, i) => (
          <div key={i} className="flex items-center justify-between gap-3 px-4 py-3">
            <p className="text-[13px]">{m.title}</p>
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground shrink-0">
              <CalendarDays className="w-3 h-3" />
              {new Date(m.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── Primitive components ──────────────────────────────────────────────── */

function TabButton({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 px-3 py-3 text-[13px] font-medium border-b-2 transition-colors ${
        active ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
      }`}
    >
      {icon}{label}
    </button>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-[12px] text-muted-foreground font-medium shrink-0">{label}</span>
      <span className="text-[13px] text-right leading-snug">{value}</span>
    </div>
  );
}

function InfoBlock({ label, value, valueClass = "text-sm" }: { label: string; value: string; valueClass?: string }) {
  return (
    <div>
      <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider mb-1">{label}</p>
      <p className={`${valueClass} leading-relaxed`}>{value}</p>
    </div>
  );
}

function TextBlock({ label, value, pre = false }: { label: string; value: string; pre?: boolean }) {
  return (
    <div className="pt-4 border-t border-border">
      <p className="text-sm font-medium mb-2 text-foreground/80">{label}</p>
      <p className={`text-sm text-muted-foreground leading-relaxed ${pre ? "whitespace-pre-wrap" : ""}`}>{value}</p>
    </div>
  );
}

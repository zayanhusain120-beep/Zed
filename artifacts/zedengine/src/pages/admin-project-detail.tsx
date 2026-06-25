import { useParams, useLocation, Link } from "wouter";
import {
  useGetProject,
  getGetProjectQueryKey,
  useUpdateProject,
  useApproveProject,
  useMarkProjectPaid,
  useDeleteProject,
  useListMessages,
  getListMessagesQueryKey,
  useCreateMessage,
  getListProjectsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { useState, useRef, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft,
  CheckCircle2,
  DollarSign,
  AlertCircle,
  Trash2,
  Edit,
  Send,
  Paperclip,
  Clock,
  User,
} from "lucide-react";
import { ImageViewer } from "@/components/image-viewer";

/* ─── Whose-turn logic ──────────────────────────────────────────────────── */

type TurnInfo = {
  isAdminTurn: boolean;
  label: string;
  sublabel: string;
  color: string;
  dotColor: string;
};

function getTurnInfo(status: string): TurnInfo {
  switch (status) {
    case "available":
      return {
        isAdminTurn: false,
        label: "Waiting for a worker",
        sublabel: "No one has claimed this project yet",
        color: "text-zinc-400",
        dotColor: "bg-zinc-600",
      };
    case "claimed":
      return {
        isAdminTurn: false,
        label: "Worker's turn",
        sublabel: "Waiting for the worker to submit deliverables",
        color: "text-blue-400",
        dotColor: "bg-blue-400",
      };
    case "submitted":
      return {
        isAdminTurn: true,
        label: "Your turn to review",
        sublabel: "The worker has submitted work — approve or request a revision",
        color: "text-amber-400",
        dotColor: "bg-amber-400",
      };
    case "revision":
      return {
        isAdminTurn: false,
        label: "Worker's turn",
        sublabel: "Revision requested — waiting for the worker to resubmit",
        color: "text-orange-400",
        dotColor: "bg-orange-400",
      };
    case "approved":
      return {
        isAdminTurn: true,
        label: "Your turn to pay",
        sublabel: "Work approved — mark as paid to close out",
        color: "text-emerald-400",
        dotColor: "bg-emerald-400",
      };
    case "paid":
      return {
        isAdminTurn: false,
        label: "Completed",
        sublabel: "Project paid and closed",
        color: "text-zinc-500",
        dotColor: "bg-zinc-500",
      };
    default:
      return {
        isAdminTurn: false,
        label: status,
        sublabel: "",
        color: "text-zinc-400",
        dotColor: "bg-zinc-600",
      };
  }
}

/* ─── Main component ────────────────────────────────────────────────────── */

export function AdminProjectDetail() {
  const { id } = useParams();
  const projectId = Number(id);
  const [, setLocation] = useLocation();

  const { data: project, isLoading } = useGetProject(projectId, {
    query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId) },
  });

  const updateMutation = useUpdateProject();
  const approveMutation = useApproveProject();
  const paidMutation = useMarkProjectPaid();
  const deleteMutation = useDeleteProject();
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

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
    queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
  };

  const handleApprove = () => {
    approveMutation.mutate(
      { id: projectId },
      {
        onSuccess: () => {
          toast({ title: "Work approved" });
          invalidate();
        },
      },
    );
  };

  const handleRequestRevision = () => {
    updateMutation.mutate(
      { id: projectId, data: { status: "revision" } },
      {
        onSuccess: () => {
          toast({ title: "Revision requested" });
          invalidate();
        },
      },
    );
  };

  const handleMarkPaid = () => {
    paidMutation.mutate(
      { id: projectId },
      {
        onSuccess: () => {
          toast({ title: "Marked as paid" });
          invalidate();
        },
      },
    );
  };

  const handleDelete = () => {
    if (!confirm("Delete this project permanently?")) return;
    deleteMutation.mutate(
      { id: projectId },
      {
        onSuccess: () => {
          toast({ title: "Project deleted" });
          queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
          setLocation("/admin");
        },
      },
    );
  };

  const turn = getTurnInfo(project.status);
  const allImages = [
    ...(project.coverImage ? [project.coverImage] : []),
    ...(project.referenceImages ?? []),
  ];

  return (
    <div className="min-h-full flex flex-col">
      {/* Sticky header */}
      <div className="sticky top-0 z-10 bg-background/90 backdrop-blur border-b border-border px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/admin">
            <button className="p-1.5 text-muted-foreground hover:text-foreground transition-colors rounded-md hover:bg-secondary">
              <ArrowLeft className="w-4 h-4" />
            </button>
          </Link>
          <div>
            <p className="text-[13px] font-semibold leading-tight">{project.title}</p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className={`w-1.5 h-1.5 rounded-full ${turn.dotColor}`} />
              <p className={`text-[11px] ${turn.color}`}>{turn.label}</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="gap-1.5 text-muted-foreground hover:text-foreground"
            data-testid="button-edit"
          >
            <Link href={`/admin/projects/${projectId}/edit`}>
              <Edit className="w-3.5 h-3.5" />
              Edit
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 text-destructive/70 hover:text-destructive"
            onClick={handleDelete}
            disabled={deleteMutation.isPending}
            data-testid="button-delete-project"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </Button>
        </div>
      </div>

      {/* Two-column layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[1fr_380px] min-h-0">
        {/* ── Left: Timeline ── */}
        <div className="overflow-y-auto border-r border-border">
          {/* Whose-turn banner */}
          <div
            className={`mx-6 mt-6 mb-2 flex items-center gap-3 px-4 py-3 rounded-2xl ${
              turn.isAdminTurn
                ? "bg-amber-950/30 border border-amber-800/30"
                : project.status === "paid"
                ? "bg-emerald-950/20 border border-emerald-900/20"
                : "bg-zinc-900 border border-zinc-800"
            }`}
          >
            <div className={`w-2 h-2 rounded-full shrink-0 ${turn.dotColor}`} />
            <div>
              <p className={`text-[13px] font-semibold ${turn.color}`}>{turn.label}</p>
              {turn.sublabel && (
                <p className="text-[11px] text-muted-foreground mt-0.5">{turn.sublabel}</p>
              )}
            </div>
            {turn.isAdminTurn && (
              <span className="ml-auto text-[10px] font-semibold uppercase tracking-wider text-amber-400 bg-amber-950/50 px-2 py-0.5 rounded-full">
                Action needed
              </span>
            )}
          </div>

          {/* Timeline */}
          <div className="max-w-2xl mx-auto px-6 py-6">
            <div className="relative">
              <div className="absolute left-[19px] top-8 bottom-0 w-px bg-border" />

              {/* Entry 0: Project Created */}
              <TimelineEntry
                icon={<CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                label="Project Created"
                timestamp={project.createdAt}
                accent
              >
                <div className="bg-zinc-900 rounded-2xl p-5 space-y-4 mt-2">
                  <div className="grid grid-cols-2 gap-4">
                    <InfoBlock label="Payout" value={`$${project.price}`} valueClass="text-lg font-semibold" />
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
                  {project.deliverables && <InfoBlock label="Deliverables" value={project.deliverables} />}
                  {project.sizeRequirements && <InfoBlock label="Size Requirements" value={project.sizeRequirements} />}
                  {project.claimedByName && (
                    <InfoBlock label="Assigned to" value={project.claimedByName} />
                  )}
                </div>
              </TimelineEntry>

              {/* Messages timeline */}
              <MessageTimeline projectId={projectId} />
            </div>
          </div>
        </div>

        {/* ── Right: Controls + Images ── */}
        <div className="overflow-y-auto">
          <div className="p-6 space-y-6">
            {/* Admin Action Buttons */}
            {project.status === "submitted" && (
              <div className="space-y-2">
                <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mb-3">
                  Review Decision
                </p>
                <Button
                  className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white gap-2"
                  onClick={handleApprove}
                  disabled={approveMutation.isPending}
                  data-testid="button-approve"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Approve Delivery
                </Button>
                <Button
                  className="w-full h-11 rounded-xl gap-2"
                  variant="outline"
                  onClick={handleRequestRevision}
                  disabled={updateMutation.isPending}
                  data-testid="button-request-revision"
                >
                  <AlertCircle className="w-4 h-4" />
                  Request Revision
                </Button>
              </div>
            )}

            {project.status === "approved" && (
              <div>
                <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mb-3">
                  Payment
                </p>
                <Button
                  className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-500 text-white gap-2"
                  onClick={handleMarkPaid}
                  disabled={paidMutation.isPending}
                  data-testid="button-mark-paid"
                >
                  <DollarSign className="w-4 h-4" />
                  Mark as Paid
                </Button>
              </div>
            )}

            {/* Send Message to Worker */}
            <AdminCompose projectId={projectId} status={project.status} />

            {/* Project Images */}
            {allImages.length > 0 && (
              <div>
                <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mb-3">
                  Reference Images
                </p>
                <ImageViewer images={allImages} alt={project.title} />
              </div>
            )}

            {/* Project Info */}
            <div className="space-y-4 pt-2 border-t border-border">
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
                Project Details
              </p>
              {project.description && (
                <InfoBlock label="Description" value={project.description} multiline />
              )}
              {project.instructions && (
                <InfoBlock label="Instructions" value={project.instructions} multiline />
              )}
              {project.resources && (
                <InfoBlock label="Resources" value={project.resources} />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Message timeline (read-only, shared column) ──────────────────────── */

function MessageTimeline({ projectId }: { projectId: number }) {
  const { data: messages, isLoading } = useListMessages(projectId, {
    query: {
      enabled: true,
      queryKey: getListMessagesQueryKey(projectId),
      refetchInterval: 8000,
    },
  });
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (isLoading) {
    return (
      <div className="ml-10 space-y-4 mt-4">
        {[1, 2].map((i) => (
          <div key={i} className="h-16 rounded-2xl bg-zinc-900 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <>
      {messages?.map((msg) => {
        const isAdmin = msg.senderRole === "admin";
        return (
          <TimelineEntry
            key={msg.id}
            icon={
              msg.type === "submission" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : msg.type === "revision_request" ? (
                <AlertCircle className="w-4 h-4 text-orange-400" />
              ) : isAdmin ? (
                <User className="w-3.5 h-3.5 text-zinc-300" />
              ) : (
                <div className="w-2.5 h-2.5 rounded-full bg-blue-400" />
              )
            }
            label={
              msg.type === "submission"
                ? "Work Submitted"
                : msg.type === "revision_request"
                ? "Revision Requested"
                : isAdmin
                ? "You"
                : "Worker"
            }
            timestamp={msg.createdAt}
          >
            <div
              className={`rounded-2xl p-4 mt-2 ${
                isAdmin
                  ? "bg-zinc-800 border border-zinc-700/50"
                  : msg.type === "submission"
                  ? "bg-emerald-950/30 border border-emerald-900/30"
                  : "bg-blue-950/30 border border-blue-900/30"
              }`}
            >
              {msg.type === "submission" && (
                <p className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider mb-2">
                  Submission
                </p>
              )}
              {msg.type === "revision_request" && (
                <p className="text-[11px] font-semibold text-orange-400 uppercase tracking-wider mb-2">
                  Revision Request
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
      })}
      <div ref={bottomRef} />
    </>
  );
}

/* ─── Admin compose (right column) ─────────────────────────────────────── */

function AdminCompose({ projectId, status }: { projectId: number; status: string }) {
  const createMessage = useCreateMessage();
  const queryClient = useQueryClient();
  const [content, setContent] = useState("");
  const { toast } = useToast();

  const canAct = status !== "available" && status !== "paid";

  const handleSend = (type: "text" | "revision_request") => {
    if (!content.trim()) return;
    createMessage.mutate(
      { id: projectId, data: { content, type } },
      {
        onSuccess: () => {
          setContent("");
          queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(projectId) });
        },
        onError: () => toast({ title: "Failed to send", variant: "destructive" }),
      },
    );
  };

  if (!canAct) {
    return (
      <div className="rounded-2xl bg-zinc-900 p-4 text-center">
        <p className="text-[12px] text-muted-foreground">
          {status === "available"
            ? "Project not yet claimed — no messages."
            : "Project complete."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
        Message Worker
      </p>
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl px-4 py-3">
        <Textarea
          placeholder="Send a note to the worker…"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="min-h-0 border-0 bg-transparent p-0 resize-none focus-visible:ring-0 text-sm leading-relaxed"
          rows={3}
          data-testid="textarea-admin-message"
        />
      </div>
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="outline"
          className="flex-1 rounded-xl gap-1.5"
          onClick={() => handleSend("text")}
          disabled={!content.trim() || createMessage.isPending}
          data-testid="button-send-message"
        >
          <Send className="w-3.5 h-3.5" />
          Send
        </Button>
        {(status === "submitted" || status === "claimed" || status === "revision") && (
          <Button
            size="sm"
            variant="outline"
            className="flex-1 rounded-xl gap-1.5 text-orange-400 border-orange-800/40 hover:bg-orange-950/30 hover:text-orange-300"
            onClick={() => handleSend("revision_request")}
            disabled={!content.trim() || createMessage.isPending}
            data-testid="button-send-revision"
          >
            <AlertCircle className="w-3.5 h-3.5" />
            Request Revision
          </Button>
        )}
      </div>
    </div>
  );
}

/* ─── Shared timeline primitives ────────────────────────────────────────── */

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
      <div className="flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-full bg-zinc-900 border border-border z-10">
        {icon}
      </div>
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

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
import { useState, useRef, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft,
  CheckCircle2,
  DollarSign,
  AlertCircle,
  Trash2,
  Edit,
  Paperclip,
} from "lucide-react";
import { ImageViewer } from "@/components/image-viewer";
import { ComposeBar } from "@/components/compose-bar";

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
      return { isAdminTurn: false, label: "Waiting for a worker", sublabel: "No one has claimed this project yet", color: "text-zinc-400", dotColor: "bg-zinc-600" };
    case "claimed":
      return { isAdminTurn: false, label: "Worker's turn", sublabel: "Waiting for the worker to submit deliverables", color: "text-blue-400", dotColor: "bg-blue-400" };
    case "submitted":
      return { isAdminTurn: true, label: "Your turn to review", sublabel: "Worker submitted work — approve or request a revision", color: "text-amber-400", dotColor: "bg-amber-400" };
    case "revision":
      return { isAdminTurn: false, label: "Worker's turn", sublabel: "Revision requested — waiting for resubmission", color: "text-orange-400", dotColor: "bg-orange-400" };
    case "approved":
      return { isAdminTurn: true, label: "Mark as paid", sublabel: "Work approved — close out by marking paid", color: "text-emerald-400", dotColor: "bg-emerald-400" };
    case "paid":
      return { isAdminTurn: false, label: "Completed", sublabel: "Project paid and closed", color: "text-zinc-500", dotColor: "bg-zinc-500" };
    default:
      return { isAdminTurn: false, label: status, sublabel: "", color: "text-zinc-400", dotColor: "bg-zinc-600" };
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
  const createMessage = useCreateMessage();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data: messages, isLoading: messagesLoading } = useListMessages(projectId, {
    query: {
      enabled: !!projectId,
      queryKey: getListMessagesQueryKey(projectId),
      refetchInterval: 8000,
    },
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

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
    queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(projectId) });
  };

  const handleApprove = () => {
    approveMutation.mutate({ id: projectId }, {
      onSuccess: () => { toast({ title: "Work approved" }); invalidate(); },
    });
  };

  const handleMarkPaid = () => {
    paidMutation.mutate({ id: projectId }, {
      onSuccess: () => { toast({ title: "Marked as paid" }); invalidate(); },
    });
  };

  const handleDelete = () => {
    if (!confirm("Delete this project permanently?")) return;
    deleteMutation.mutate({ id: projectId }, {
      onSuccess: () => {
        toast({ title: "Project deleted" });
        queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
        setLocation("/admin");
      },
    });
  };

  const handleSendText = (content: string, fileUrl?: string, fileName?: string) => {
    createMessage.mutate(
      { id: projectId, data: { content, type: "text", fileUrl, fileName } },
      {
        onSuccess: invalidate,
        onError: () => toast({ title: "Failed to send", variant: "destructive" }),
      },
    );
  };

  const handleRequestRevision = (content: string) => {
    createMessage.mutate(
      { id: projectId, data: { content, type: "revision_request" } },
      {
        onSuccess: () => {
          invalidate();
          updateMutation.mutate({ id: projectId, data: { status: "revision" } }, { onSuccess: invalidate });
        },
        onError: () => toast({ title: "Failed to send", variant: "destructive" }),
      },
    );
  };

  const turn = getTurnInfo(project.status);
  const allImages = [
    ...(project.coverImage ? [project.coverImage] : []),
    ...(project.referenceImages ?? []),
  ];
  const canCompose = project.status !== "available" && project.status !== "paid";

  return (
    <div className="h-full flex flex-col">
      {/* Sticky header */}
      <div className="sticky top-0 z-10 bg-background/90 backdrop-blur border-b border-border px-6 py-3 flex items-center gap-3">
        <Link href="/admin">
          <button className="p-1.5 text-muted-foreground hover:text-foreground transition-colors rounded-md hover:bg-secondary shrink-0">
            <ArrowLeft className="w-4 h-4" />
          </button>
        </Link>

        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-semibold truncate">{project.title}</p>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${turn.dotColor}`} />
            <p className={`text-[11px] truncate ${turn.color}`}>{turn.label}</p>
          </div>
        </div>

        {/* Action buttons in header */}
        {project.status === "submitted" && (
          <>
            <Button
              size="sm"
              className="rounded-xl h-8 gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
              onClick={handleApprove}
              disabled={approveMutation.isPending}
              data-testid="button-approve"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Approve
            </Button>
          </>
        )}
        {project.status === "approved" && (
          <Button
            size="sm"
            className="rounded-xl h-8 gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs"
            onClick={handleMarkPaid}
            disabled={paidMutation.isPending}
            data-testid="button-mark-paid"
          >
            <DollarSign className="w-3.5 h-3.5" />
            Mark Paid
          </Button>
        )}

        <div className="flex items-center gap-1 shrink-0">
          <Button asChild variant="ghost" size="sm" className="h-8 px-2 text-muted-foreground hover:text-foreground" data-testid="button-edit">
            <Link href={`/admin/projects/${projectId}/edit`}>
              <Edit className="w-3.5 h-3.5" />
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-destructive/50 hover:text-destructive"
            onClick={handleDelete}
            disabled={deleteMutation.isPending}
            data-testid="button-delete-project"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Body: two columns */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[1fr_340px] min-h-0 overflow-hidden">
        {/* ── Left: Timeline ── */}
        <div className="flex flex-col overflow-hidden border-r border-border">
          {/* Whose-turn banner */}
          <div
            className={`mx-6 mt-5 mb-0 flex items-center gap-3 px-4 py-3 rounded-2xl shrink-0 ${
              turn.isAdminTurn
                ? "bg-amber-950/30 border border-amber-800/30"
                : project.status === "paid"
                ? "bg-emerald-950/20 border border-emerald-900/20"
                : "bg-zinc-900 border border-zinc-800"
            }`}
          >
            <div className={`w-2 h-2 rounded-full shrink-0 ${turn.dotColor}`} />
            <div className="min-w-0">
              <p className={`text-[13px] font-semibold ${turn.color}`}>{turn.label}</p>
              {turn.sublabel && (
                <p className="text-[11px] text-muted-foreground mt-0.5">{turn.sublabel}</p>
              )}
            </div>
            {turn.isAdminTurn && (
              <span className="ml-auto text-[10px] font-semibold uppercase tracking-wider text-amber-400 bg-amber-950/50 px-2 py-0.5 rounded-full whitespace-nowrap">
                Action needed
              </span>
            )}
          </div>

          {/* Scrollable timeline */}
          <div className="flex-1 overflow-y-auto px-6 py-6">
            <div className="max-w-xl mx-auto relative">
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
                      value={new Date(project.deadline).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                      valueClass="text-lg font-semibold"
                    />
                  </div>
                  {project.deliverables && <InfoBlock label="Deliverables" value={project.deliverables} />}
                  {project.sizeRequirements && <InfoBlock label="Size Requirements" value={project.sizeRequirements} />}
                  {project.claimedByName && <InfoBlock label="Assigned to" value={project.claimedByName} />}
                </div>
              </TimelineEntry>

              {/* Messages */}
              {messagesLoading ? (
                <div className="ml-10 space-y-4">
                  {[1, 2].map((i) => (
                    <div key={i} className="h-16 rounded-2xl bg-zinc-900 animate-pulse" />
                  ))}
                </div>
              ) : (
                messages?.map((msg) => {
                  const isAdmin = msg.senderRole === "admin";
                  return (
                    <TimelineEntry
                      key={msg.id}
                      icon={
                        msg.type === "submission" ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        ) : msg.type === "revision_request" ? (
                          <AlertCircle className="w-4 h-4 text-orange-400" />
                        ) : (
                          <div className={`w-2.5 h-2.5 rounded-full ${isAdmin ? "bg-zinc-400" : "bg-blue-400"}`} />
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
                            : msg.type === "revision_request"
                            ? "bg-orange-950/30 border border-orange-900/30"
                            : "bg-blue-950/30 border border-blue-900/30"
                        }`}
                      >
                        {msg.type === "submission" && (
                          <p className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider mb-2">Submission</p>
                        )}
                        {msg.type === "revision_request" && (
                          <p className="text-[11px] font-semibold text-orange-400 uppercase tracking-wider mb-2">Revision Request</p>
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

          {/* Compose bar — bottom of left column */}
          <ComposeBar
            mode="admin"
            disabled={!canCompose}
            isPending={createMessage.isPending}
            onSendText={handleSendText}
            onRequestRevision={canCompose ? handleRequestRevision : undefined}
          />
        </div>

        {/* ── Right: Images + Details ── */}
        <div className="overflow-y-auto">
          <div className="p-6 space-y-6">
            {allImages.length > 0 && (
              <div>
                <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold mb-3">
                  Reference Images
                </p>
                <ImageViewer images={allImages} alt={project.title} />
              </div>
            )}

            <div className="space-y-4 border-t border-border pt-4">
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
                Project Details
              </p>
              {project.description && <InfoBlock label="Description" value={project.description} multiline />}
              {project.instructions && <InfoBlock label="Instructions" value={project.instructions} multiline />}
              {project.resources && <InfoBlock label="Resources" value={project.resources} />}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Shared primitives ─────────────────────────────────────────────────── */

function TimelineEntry({
  icon, label, timestamp, children, accent = false,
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
          <p className={`text-[13px] font-semibold ${accent ? "text-foreground" : "text-foreground/80"}`}>{label}</p>
          <time className="text-[11px] text-muted-foreground whitespace-nowrap shrink-0">
            {new Date(timestamp).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
          </time>
        </div>
        {children}
      </div>
    </div>
  );
}

function InfoBlock({
  label, value, valueClass = "text-sm", multiline = false,
}: {
  label: string;
  value: string;
  valueClass?: string;
  multiline?: boolean;
}) {
  return (
    <div>
      <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider mb-1">{label}</p>
      <p className={`${valueClass} leading-relaxed ${multiline ? "whitespace-pre-wrap" : ""}`}>{value}</p>
    </div>
  );
}

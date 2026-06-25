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
import { useRef, useEffect, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft, CheckCircle2, DollarSign, AlertCircle,
  Trash2, Edit, FileText, MessageSquare, Flag, CalendarDays,
} from "lucide-react";
import { ImageViewer } from "@/components/image-viewer";
import { ComposeBar } from "@/components/compose-bar";
import { RevisionTimeline } from "@/pages/worker-project-detail";

const STATUS_DOT: Record<string, string> = {
  available: "bg-zinc-600", claimed: "bg-blue-400", submitted: "bg-amber-400",
  revision: "bg-orange-400", approved: "bg-emerald-400", paid: "bg-zinc-500",
};

function getTurnBadge(status: string): { label: string; color: string; dot: string } | null {
  switch (status) {
    case "submitted": return { label: "Awaiting your review", color: "text-amber-400", dot: "bg-amber-400" };
    case "approved": return { label: "Ready to mark paid", color: "text-emerald-400", dot: "bg-emerald-400" };
    case "claimed": return { label: "Waiting for worker", color: "text-blue-400", dot: "bg-blue-400" };
    case "revision": return { label: "Worker revising", color: "text-orange-400", dot: "bg-orange-400" };
    case "paid": return { label: "Completed", color: "text-zinc-500", dot: "bg-zinc-500" };
    default: return null;
  }
}

type Tab = "brief" | "timeline";

export function AdminProjectDetail() {
  const { id } = useParams();
  const projectId = Number(id);
  const [, setLocation] = useLocation();
  const [tab, setTab] = useState<Tab>("timeline");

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
    query: { enabled: !!projectId, queryKey: getListMessagesQueryKey(projectId), refetchInterval: 8000 },
  });

  useEffect(() => {
    if (tab === "timeline") bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, tab]);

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
      { onSuccess: invalidate, onError: () => toast({ title: "Failed to send", variant: "destructive" }) },
    );
  };

  const handleRequestRevision = (content: string) => {
    createMessage.mutate(
      { id: projectId, data: { content, type: "revision_request" } },
      {
        onSuccess: () => {
          updateMutation.mutate({ id: projectId, data: { status: "revision" } }, { onSuccess: invalidate });
          invalidate();
        },
        onError: () => toast({ title: "Failed to send", variant: "destructive" }),
      },
    );
  };

  const turn = getTurnBadge(project.status);
  const canCompose = project.status !== "available" && project.status !== "paid";
  const allImages = [
    ...(project.coverImage ? [project.coverImage] : []),
    ...(project.referenceImages ?? []),
  ];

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
          {turn && (
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${turn.dot}`} />
              <p className={`text-[11px] ${turn.color}`}>{turn.label}</p>
            </div>
          )}
        </div>
        {project.status === "submitted" && (
          <Button size="sm" className="rounded-xl h-8 gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs shrink-0"
            onClick={handleApprove} disabled={approveMutation.isPending} data-testid="button-approve">
            <CheckCircle2 className="w-3.5 h-3.5" />Approve
          </Button>
        )}
        {project.status === "approved" && (
          <Button size="sm" className="rounded-xl h-8 gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs shrink-0"
            onClick={handleMarkPaid} disabled={paidMutation.isPending} data-testid="button-mark-paid">
            <DollarSign className="w-3.5 h-3.5" />Mark Paid
          </Button>
        )}
        <div className="flex items-center gap-0.5 shrink-0">
          <Button asChild variant="ghost" size="sm" className="h-8 px-2 text-muted-foreground hover:text-foreground" data-testid="button-edit">
            <Link href={`/admin/projects/${projectId}/edit`}><Edit className="w-3.5 h-3.5" /></Link>
          </Button>
          <Button variant="ghost" size="sm" className="h-8 px-2 text-destructive/50 hover:text-destructive"
            onClick={handleDelete} disabled={deleteMutation.isPending} data-testid="button-delete-project">
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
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
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-10">
              <div>{allImages.length > 0 && <ImageViewer images={allImages} alt={project.title} />}</div>
              <div className="space-y-5">
                <div className="bg-zinc-900 rounded-2xl p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${STATUS_DOT[project.status] ?? "bg-zinc-600"}`} />
                    <Badge variant="outline" className="text-[10px] uppercase font-semibold tracking-wide">{project.status}</Badge>
                  </div>
                  <InfoBlock label="Payout" value={`$${project.price}`} valueClass="text-xl font-semibold" />
                  <InfoBlock label="Final Deadline" value={new Date(project.deadline).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })} />
                  {project.claimedByName && <InfoBlock label="Assigned to" value={project.claimedByName} />}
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
                viewerRole="admin"
              />
            </div>
          </div>
          <ComposeBar
            mode="admin"
            disabled={!canCompose}
            isPending={createMessage.isPending}
            onSendText={handleSendText}
            onRequestRevision={canCompose ? handleRequestRevision : undefined}
          />
        </div>
      )}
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

/* ─── Primitives ────────────────────────────────────────────────────────── */

function TabButton({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button onClick={onClick} className={`flex items-center gap-1.5 px-3 py-3 text-[13px] font-medium border-b-2 transition-colors ${
      active ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
    }`}>
      {icon}{label}
    </button>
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

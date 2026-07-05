import { useParams, useLocation, Link } from "wouter";
import {
  useGetProject,
  getGetProjectQueryKey,
  useUpdateProject,
  useApproveProject,
  useCompleteProject,
  useMarkProjectPaid,
  useDeleteProject,
  useListMessages,
  getListMessagesQueryKey,
  useCreateMessage,
  useListSubmissions,
  getListSubmissionsQueryKey,
  useCreateRevisionRequest,
  getListProjectsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState, useRef, useEffect, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  ArrowLeft, CheckCircle2, DollarSign, Trash2, Edit,
  FileText, Activity, AlertCircle, Flag, CalendarDays,
  Paperclip, Square, ExternalLink, UserPlus, Link2, Copy,
} from "lucide-react";
import { ChatInput, AttachedFile } from "@/components/compose-bar";
import { ProjectTemplateBrief } from "@/components/project-brief";
import { ProjectTimeline, SubmissionWithRevisions } from "@/components/project-timeline";
import { useSheetProducts, getSections, getDaysOnMarket, getHeroImage, type SheetSection } from "@/lib/use-sheet-products";

/* ─── Utilities ──────────────────────────────────────────────────────────── */

function getHeaders(): HeadersInit {
  const role = localStorage.getItem("zedengine_role");
  return role ? { "X-Role": role } : {};
}

type Worker = { id: string; name: string; email: string };
type Tab = "brief" | "activity";

function useWindowWidth() {
  const [width, setWidth] = useState(() => typeof window !== "undefined" ? window.innerWidth : 1024);
  useEffect(() => {
    const handler = () => setWidth(window.innerWidth);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);
  return width;
}

/* ─── Main component ─────────────────────────────────────────────────────── */

export function AdminProjectDetail() {
  const { id } = useParams();
  const projectId = Number(id);
  const [, setLocation] = useLocation();
  const [tab, setTab] = useState<Tab>("activity");
  const [showRevisionModal, setShowRevisionModal] = useState(false);

  /* assign dialog */
  const [assignOpen, setAssignOpen] = useState(false);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [assignMode, setAssignMode] = useState<"worker" | "custom">("worker");
  const [selectedWorkerId, setSelectedWorkerId] = useState("");
  const [assignName, setAssignName] = useState("");
  const [assigning, setAssigning] = useState(false);

  const windowWidth = useWindowWidth();
  const isMobileLayout = windowWidth <= 749;

  const { data: project, isLoading } = useGetProject(projectId, {
    query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId) },
  });
  const { data: messages, isLoading: msgLoading } = useListMessages(projectId, {
    query: { enabled: !!projectId, queryKey: getListMessagesQueryKey(projectId), refetchInterval: 8000 },
  });
  const { data: submissions, isLoading: subLoading } = useListSubmissions(projectId, {
    query: { enabled: !!projectId, queryKey: getListSubmissionsQueryKey(projectId), refetchInterval: 8000 },
  }) as { data: SubmissionWithRevisions[] | undefined; isLoading: boolean };

  const createMessage = useCreateMessage();
  const createRevision = useCreateRevisionRequest();
  const approveMutation = useApproveProject();
  const completeMutation = useCompleteProject();
  const paidMutation = useMarkProjectPaid();
  const deleteMutation = useDeleteProject();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const bottomRef = useRef<HTMLDivElement>(null);
  const { data: sheetProducts } = useSheetProducts();

  useEffect(() => {
    if (tab === "activity") bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, submissions, tab]);

  if (isLoading) return <Spinner />;
  if (!project) return <NotFound />;

  const sheetRow = sheetProducts?.find((p) => p.product_name === project.title) ?? null;

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
    queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(projectId) });
    queryClient.invalidateQueries({ queryKey: getListSubmissionsQueryKey(projectId) });
    queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
  };

  /* ── Assign helpers ── */
  const openAssign = async () => {
    setAssignMode("worker");
    setSelectedWorkerId("");
    setAssignName("");
    try {
      const res = await fetch("/api/admin/projects-board", { headers: getHeaders() });
      const data = await res.json();
      setWorkers(data.workers ?? []);
    } catch { /* ignore */ }
    setAssignOpen(true);
  };

  const doAssign = async () => {
    setAssigning(true);
    try {
      if (assignMode === "worker") {
        // Platform worker → send invite; they must accept before countdown starts
        const res = await fetch(`/api/admin/projects/${projectId}/invite`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", ...getHeaders() },
          body: JSON.stringify({ workerId: selectedWorkerId }),
        });
        if (!res.ok) throw new Error("Failed");
        setAssignOpen(false);
        invalidate();
        toast({ title: "Invite sent — waiting for worker to accept" });
      } else {
        // 3rd-party custom name → assign directly (no platform access)
        const res = await fetch(`/api/admin/projects/${projectId}/assign`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", ...getHeaders() },
          body: JSON.stringify({ customName: assignName.trim() }),
        });
        if (!res.ok) throw new Error("Failed");
        setAssignOpen(false);
        invalidate();
        toast({ title: "Worker assigned" });
      }
    } catch {
      toast({ title: assignMode === "worker" ? "Error sending invite" : "Error assigning worker", variant: "destructive" });
    }
    setAssigning(false);
  };

  /* ── Public link ── */
  const publicUrl = `${window.location.origin}/p/${projectId}`;
  const openPublicLink = () => window.open(publicUrl, "_blank");
  const copyPublicLink = () => {
    navigator.clipboard.writeText(publicUrl)
      .then(() => toast({ title: "Link copied!" }))
      .catch(() => openPublicLink());
  };

  /* ── Existing handlers ── */
  const handleSendMessage = (content: string, file?: AttachedFile) => {
    createMessage.mutate(
      { id: projectId, data: { content, fileUrl: file?.url, fileName: file?.name } },
      { onSuccess: invalidate, onError: () => toast({ title: "Failed to send", variant: "destructive" }) },
    );
  };

  const handleRequestRevision = (data: { submissionId: number; requestedChanges: string }) => {
    createRevision.mutate(
      { id: projectId, data: { title: "", submissionId: data.submissionId, requestedChanges: data.requestedChanges, priority: "normal", dueDate: "" } },
      {
        onSuccess: () => {
          setShowRevisionModal(false);
          invalidate();
          toast({ title: "Revision request sent" });
        },
        onError: () => toast({ title: "Failed to send revision", variant: "destructive" }),
      },
    );
  };

  const handleApprove = () => {
    approveMutation.mutate({ id: projectId }, {
      onSuccess: () => { invalidate(); toast({ title: "Submission approved!" }); },
    });
  };

  const handleComplete = () => {
    completeMutation.mutate({ id: projectId }, {
      onSuccess: () => { invalidate(); toast({ title: "Project marked complete" }); },
    });
  };

  const handleMarkPaid = () => {
    paidMutation.mutate({ id: projectId }, {
      onSuccess: () => { invalidate(); toast({ title: "Marked as paid" }); },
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

  /* ── Image assembly ── */
  const dbImages = [
    ...(project.coverImage ? [project.coverImage] : []),
    ...(project.referenceImages ?? []),
  ];
  const sheetImages: string[] = sheetRow
    ? [
        getHeroImage(sheetRow),
        sheetRow.image_url_1,
        sheetRow.image_url_2,
        sheetRow.image_url_3,
        sheetRow.image_url_4,
        sheetRow.image_url_5,
      ].filter(Boolean).filter((u, i, a) => a.indexOf(u) === i) as string[]
    : [];
  const allImages = dbImages.length > 0 ? dbImages : sheetImages;

  /* ── Status flags ── */
  const latestSub = (submissions ?? [])[submissions ? submissions.length - 1 : -1];
  const latestSubPending = latestSub?.status === "pending_review";
  const canApprove = latestSubPending;
  const canRequestRevision = !!(submissions && submissions.length > 0);
  const canComplete = project.status === "approved";
  const canMarkPaid = project.status === "complete" || project.status === "approved";
  const canChat = !["available", "paid"].includes(project.status);
  const isPlatformWorker = !!project.claimedBy;
  const isThirdParty = !!project.claimedByName && !project.claimedBy;

  /* ── Shared header ── */
  const SharedHeader = (
    <div className="sticky top-0 z-10 bg-background/90 backdrop-blur border-b border-border px-6 py-3 flex items-center gap-2">
      <Link href="/admin/projects">
        <button className="p-1.5 text-muted-foreground hover:text-foreground transition-colors rounded-md hover:bg-secondary shrink-0">
          <ArrowLeft className="w-4 h-4" />
        </button>
      </Link>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-semibold truncate">{project.title}</p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Public link — always accessible */}
        <Button
          variant="ghost" size="sm"
          className="h-8 px-2 text-muted-foreground hover:text-foreground gap-1.5 text-xs"
          onClick={copyPublicLink}
          title="Copy public link"
        >
          <Link2 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Link</span>
        </Button>
        {canApprove && (
          <Button size="sm" className="rounded-xl h-8 gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
            onClick={handleApprove} disabled={approveMutation.isPending} data-testid="button-approve">
            <CheckCircle2 className="w-3.5 h-3.5" />Approve
          </Button>
        )}
        {canMarkPaid && (
          <Button size="sm" className="rounded-xl h-8 gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs"
            onClick={handleMarkPaid} disabled={paidMutation.isPending} data-testid="button-mark-paid">
            <DollarSign className="w-3.5 h-3.5" />Mark Paid
          </Button>
        )}
        <Button asChild variant="ghost" size="sm" className="h-8 px-2 text-muted-foreground hover:text-foreground" data-testid="button-edit">
          <Link href={`/admin/catalog/${encodeURIComponent(project.title)}/configure`}><Edit className="w-3.5 h-3.5" /></Link>
        </Button>
        <Button variant="ghost" size="sm" className="h-8 px-2 text-destructive/50 hover:text-destructive"
          onClick={handleDelete} disabled={deleteMutation.isPending} data-testid="button-delete-project">
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );

  /* ── Shared content layout (2-col or stacked) ── */
  const BriefContent = (
    <ProjectTemplateBrief
      projectId={projectId}
      project={project}
      fallbackImages={allImages}
      hideImages
    />
  );

  const TwoPaneOrStack = (
    <>
      {isMobileLayout ? (
        /* Mobile: stacked — page scrolls */
        <div>
          {allImages.length > 0 && (
            <div className="aspect-[4/3] bg-zinc-900 overflow-hidden">
              <img src={allImages[0]} alt={project.title} className="w-full h-full object-cover" />
            </div>
          )}
          <div className="px-6 py-8">
            {BriefContent}
          </div>
        </div>
      ) : (
        /* Desktop: 2-col — both sides scroll naturally with the page */
        <div className="grid grid-cols-[360px_1fr]">
          <div className="border-r border-border p-6">
            <InlineImageGallery images={allImages} alt={project.title} />
          </div>
          <div>
            <div className="px-8 py-8 max-w-2xl">
              {BriefContent}
            </div>
          </div>
        </div>
      )}
    </>
  );

  /* ── BRANCH 1: Active — no worker assigned ─────────────────────────────── */
  if (project.status === "available") {
    return (
      <div>
        {SharedHeader}

        {/* Green active banner */}
        <div className="bg-emerald-950/30 border-b border-emerald-800/40 px-6 py-3 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-sm font-medium text-emerald-300">This project is active</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant="ghost"
              className="h-8 gap-1.5 text-xs text-emerald-400/80 hover:text-emerald-300 hover:bg-emerald-950/40"
              onClick={openPublicLink}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Public Link
            </Button>
            <Button asChild size="sm" variant="ghost"
              className="h-8 gap-1.5 text-xs text-emerald-400/60 hover:text-emerald-300 hover:bg-emerald-950/40">
              <Link href={`/admin/catalog/${encodeURIComponent(project.title)}/configure`}>
                <Edit className="w-3.5 h-3.5" />
                Reconfigure
              </Link>
            </Button>
            <Button
              size="sm"
              className="h-8 gap-1.5 text-xs bg-emerald-700 hover:bg-emerald-600 text-white"
              onClick={openAssign}
            >
              <UserPlus className="w-3.5 h-3.5" />
              Assign a Worker
            </Button>
          </div>
        </div>

        {TwoPaneOrStack}

        <AssignWorkerDialog
          open={assignOpen}
          onClose={() => setAssignOpen(false)}
          workers={workers}
          mode={assignMode}
          setMode={setAssignMode}
          selectedWorkerId={selectedWorkerId}
          setSelectedWorkerId={setSelectedWorkerId}
          customName={assignName}
          setCustomName={setAssignName}
          onAssign={doAssign}
          assigning={assigning}
        />
      </div>
    );
  }

  /* ── BRANCH 2: 3rd-party worker — no Activity tab ──────────────────────── */
  if (isThirdParty) {
    return (
      <div>
        {SharedHeader}

        {/* Assignment info banner */}
        <div className="bg-zinc-900/50 border-b border-border px-6 py-3 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-[13px] text-muted-foreground">
              Assigned to{" "}
              <span className="text-foreground font-semibold">{project.claimedByName}</span>
              <span className="ml-2 text-[11px] text-muted-foreground/50">
                3rd party · no platform access
              </span>
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="h-8 gap-1.5 text-xs"
            onClick={handleComplete}
            disabled={completeMutation.isPending}
            data-testid="button-complete"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {completeMutation.isPending ? "Saving…" : "Mark Complete"}
          </Button>
        </div>

        {TwoPaneOrStack}
      </div>
    );
  }

  /* ── BRANCH 3: Platform worker — Brief + Activity tabs ─────────────────── */
  return (
    <div className="h-full flex flex-col">
      {SharedHeader}

      {/* Tabs */}
      <div className="border-b border-border px-6 flex gap-1 bg-background shrink-0">
        <TabBtn active={tab === "brief"} onClick={() => setTab("brief")} icon={<FileText className="w-3.5 h-3.5" />} label="Brief" />
        <TabBtn active={tab === "activity"} onClick={() => setTab("activity")} icon={<Activity className="w-3.5 h-3.5" />} label="Activity" />
      </div>

      {/* Brief tab */}
      {tab === "brief" && (
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-2xl mx-auto px-6 py-8">
            <ProjectTemplateBrief
              projectId={projectId}
              project={project}
              fallbackImages={allImages}
            />
          </div>
        </div>
      )}

      {/* Activity tab */}
      {tab === "activity" && (
        <div className="flex-1 flex overflow-hidden min-h-0">
          <div className="flex-1 flex flex-col overflow-hidden min-w-0">
            <AdminActionBar
              project={project}
              latestSub={latestSub}
              onApprove={handleApprove}
              onRequestRevision={() => setShowRevisionModal(true)}
              canApprove={canApprove}
              canRequestRevision={canRequestRevision}
              isApprovePending={approveMutation.isPending}
            />
            <div className="flex-1 overflow-y-auto">
              <div className="max-w-2xl mx-auto px-6 py-4">
                <ProjectTimeline
                  messages={messages ?? []}
                  submissions={submissions ?? []}
                  isLoading={msgLoading || subLoading}
                  bottomRef={bottomRef}
                  viewerRole="admin"
                  claimedAt={project.claimedAt}
                  projectStatus={project.status}
                />
              </div>
            </div>
            {canChat && (
              <ChatInput
                placeholder="Message worker…"
                isPending={createMessage.isPending}
                onSend={handleSendMessage}
              />
            )}
          </div>
          <AdminSidebar
            project={project}
            submissions={submissions ?? []}
            onApprove={handleApprove}
            onRequestRevision={() => setShowRevisionModal(true)}
            onComplete={handleComplete}
            onMarkPaid={handleMarkPaid}
            canApprove={canApprove}
            canRequestRevision={canRequestRevision}
            canComplete={canComplete}
            canMarkPaid={canMarkPaid}
          />
        </div>
      )}

      {showRevisionModal && (
        <RequestRevisionModal
          open={showRevisionModal}
          onClose={() => setShowRevisionModal(false)}
          onSubmit={handleRequestRevision}
          isPending={createRevision.isPending}
          submissions={submissions ?? []}
        />
      )}
    </div>
  );
}

/* ─── Inline image gallery (for 2-col active/3rd-party view) ─────────────── */

function InlineImageGallery({ images, alt }: { images: string[]; alt: string }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const src = images[Math.min(activeIdx, images.length - 1)];

  if (images.length === 0) {
    return (
      <div className="aspect-[4/5] rounded-2xl bg-zinc-900 flex items-center justify-center text-muted-foreground text-sm">
        No images
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="aspect-[4/5] rounded-2xl overflow-hidden bg-zinc-900">
        <img src={src} alt={alt} className="w-full h-full object-cover" />
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-0.5">
          {images.map((img, i) => (
            <button
              key={i}
              onClick={() => setActiveIdx(i)}
              className={`shrink-0 w-11 h-11 rounded-lg overflow-hidden border-2 transition-colors ${
                activeIdx === i ? "border-foreground/60" : "border-border hover:border-foreground/30"
              }`}
            >
              <img src={img} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Assign worker dialog ───────────────────────────────────────────────── */

function AssignWorkerDialog({
  open, onClose, workers, mode, setMode, selectedWorkerId, setSelectedWorkerId,
  customName, setCustomName, onAssign, assigning,
}: {
  open: boolean;
  onClose: () => void;
  workers: Worker[];
  mode: "worker" | "custom";
  setMode: (m: "worker" | "custom") => void;
  selectedWorkerId: string;
  setSelectedWorkerId: (id: string) => void;
  customName: string;
  setCustomName: (n: string) => void;
  onAssign: () => void;
  assigning: boolean;
}) {
  const canSubmit = mode === "worker" ? !!selectedWorkerId : customName.trim().length > 0;
  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Assign Worker</DialogTitle>
        </DialogHeader>
        <div className="py-1 space-y-4">
          <div className="flex gap-2">
            {(["worker", "custom"] as const).map(m => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`flex-1 py-2 rounded-lg text-sm font-medium border transition-colors ${
                  mode === m
                    ? "border-foreground/30 bg-secondary text-foreground"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {m === "worker" ? "Platform Worker" : "3rd Party"}
              </button>
            ))}
          </div>

          {mode === "worker" ? (
            <Select value={selectedWorkerId} onValueChange={setSelectedWorkerId}>
              <SelectTrigger><SelectValue placeholder="Select a worker…" /></SelectTrigger>
              <SelectContent>
                {workers.length === 0
                  ? <SelectItem value="__none" disabled>No registered workers</SelectItem>
                  : workers.map(w => (
                      <SelectItem key={w.id} value={w.id}>{w.name} — {w.email}</SelectItem>
                    ))}
              </SelectContent>
            </Select>
          ) : (
            <div className="space-y-2">
              <Input
                placeholder="Name for tracking (e.g. John D. – Upwork)…"
                value={customName}
                onChange={e => setCustomName(e.target.value)}
                onKeyDown={e => e.key === "Enter" && canSubmit && onAssign()}
              />
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                This worker won't have platform access. You'll manually mark the project complete when finished.
              </p>
            </div>
          )}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={onAssign} disabled={assigning || !canSubmit}>
            {assigning
              ? (mode === "worker" ? "Sending…" : "Assigning…")
              : (mode === "worker" ? "Send Invite" : "Assign")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Admin action bar ───────────────────────────────────────────────────── */

function AdminActionBar({
  project, latestSub, onApprove, onRequestRevision, canApprove, canRequestRevision, isApprovePending,
}: {
  project: any;
  latestSub?: SubmissionWithRevisions;
  onApprove: () => void;
  onRequestRevision: () => void;
  canApprove: boolean;
  canRequestRevision: boolean;
  isApprovePending: boolean;
}) {
  if (!latestSub) {
    return (
      <div className="shrink-0 bg-zinc-900/40 border-b border-border px-6 py-3">
        <p className="text-[12px] text-muted-foreground">Waiting for the worker to submit their first deliverable.</p>
      </div>
    );
  }

  if (latestSub.status === "pending_review") {
    return (
      <div className="shrink-0 bg-amber-950/20 border-b border-amber-900/30 px-6 py-3 flex items-center justify-between gap-4">
        <div>
          <p className="text-[12px] font-semibold text-amber-300">Submission V{latestSub.versionNumber} is ready for review</p>
          <p className="text-[11px] text-amber-400/70 mt-0.5">Approve it or request changes before the worker proceeds.</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {canApprove && (
            <Button size="sm" className="rounded-xl gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
              onClick={onApprove} disabled={isApprovePending}>
              <CheckCircle2 className="w-3.5 h-3.5" />Approve V{latestSub.versionNumber}
            </Button>
          )}
          {canRequestRevision && (
            <Button size="sm" variant="outline" className="rounded-xl gap-1.5 border-orange-800/40 text-orange-400 hover:text-orange-300 text-xs"
              onClick={onRequestRevision}>
              <AlertCircle className="w-3.5 h-3.5" />Request Revision
            </Button>
          )}
        </div>
      </div>
    );
  }

  if (latestSub.status === "revisions_requested") {
    return (
      <div className="shrink-0 bg-orange-950/20 border-b border-orange-900/20 px-6 py-3">
        <p className="text-[12px] text-orange-300">
          {latestSub.revisionRequests.filter((r) => r.status !== "addressed").length} open revision{latestSub.revisionRequests.length > 1 ? "s" : ""} — waiting for worker to revise and resubmit.
        </p>
        {canRequestRevision && (
          <button onClick={onRequestRevision} className="text-[11px] text-orange-400/70 hover:text-orange-300 mt-1 transition-colors">
            + Add another revision request
          </button>
        )}
      </div>
    );
  }

  if (latestSub.status === "approved") {
    return (
      <div className="shrink-0 bg-emerald-950/10 border-b border-emerald-900/20 px-6 py-3">
        <p className="text-[12px] text-emerald-400">V{latestSub.versionNumber} approved. Mark the project complete when ready.</p>
      </div>
    );
  }

  return null;
}

/* ─── Right sidebar (platform worker view) ───────────────────────────────── */

function AdminSidebar({
  project, submissions, onApprove, onRequestRevision, onComplete, onMarkPaid,
  canApprove, canRequestRevision, canComplete, canMarkPaid,
}: {
  project: any;
  submissions: SubmissionWithRevisions[];
  onApprove: () => void;
  onRequestRevision: () => void;
  onComplete: () => void;
  onMarkPaid: () => void;
  canApprove: boolean;
  canRequestRevision: boolean;
  canComplete: boolean;
  canMarkPaid: boolean;
}) {
  const latestSub = submissions[submissions.length - 1];
  const allRevisions = submissions.flatMap((s) => s.revisionRequests);
  const openRevisions = allRevisions.filter((r) => r.status !== "addressed");

  return (
    <aside className="hidden lg:flex flex-col w-[260px] border-l border-border bg-zinc-950/40 overflow-y-auto shrink-0">
      <div className="p-4 space-y-5">
        <SidebarSection label="Status">
          <ProjectStatusPill status={project.status} />
        </SidebarSection>
        <SidebarSection label="Actions">
          <div className="space-y-2">
            {canApprove && (
              <Button size="sm" className="w-full rounded-xl gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs" onClick={onApprove}>
                <CheckCircle2 className="w-3.5 h-3.5" />Approve V{latestSub?.versionNumber}
              </Button>
            )}
            {canRequestRevision && (
              <Button size="sm" variant="outline" className="w-full rounded-xl gap-1.5 border-orange-800/40 text-orange-400 hover:text-orange-300 text-xs" onClick={onRequestRevision}>
                <AlertCircle className="w-3.5 h-3.5" />Request Revision
              </Button>
            )}
            {canComplete && (
              <Button size="sm" variant="outline" className="w-full rounded-xl gap-1.5 text-xs" onClick={onComplete}>
                Mark Complete
              </Button>
            )}
            {canMarkPaid && (
              <Button size="sm" className="w-full rounded-xl gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs" onClick={onMarkPaid}>
                <DollarSign className="w-3.5 h-3.5" />Mark Paid
              </Button>
            )}
          </div>
        </SidebarSection>
        <SidebarSection label="Current Submission">
          {latestSub ? (
            <div>
              <p className="text-[13px] font-medium">V{latestSub.versionNumber}</p>
              <p className="text-[11px] text-muted-foreground">{submissionLabel(latestSub.status)}</p>
              {latestSub.files.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  {latestSub.files.map((f) => (
                    <a key={f.url} href={f.url} target="_blank" rel="noreferrer"
                      className="flex items-center gap-1.5 text-[11px] text-blue-400 hover:text-blue-300 transition-colors truncate">
                      <Paperclip className="w-3 h-3 shrink-0" />{f.name}
                    </a>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="text-[12px] text-muted-foreground">No submissions yet</p>
          )}
        </SidebarSection>
        {openRevisions.length > 0 && (
          <SidebarSection label={`Open Revisions (${openRevisions.length})`}>
            <div className="space-y-2">
              {openRevisions.map((rr) => (
                <div key={rr.id} className="flex items-start gap-2">
                  <span className="text-[10px] font-bold text-orange-400 shrink-0 mt-0.5">R{rr.revisionNumber}</span>
                  <span className="text-[11px] text-muted-foreground leading-snug">{rr.title}</span>
                </div>
              ))}
            </div>
          </SidebarSection>
        )}
        <SidebarSection label="Deadline">
          <p className="text-[13px]">{new Date(project.deadline).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</p>
        </SidebarSection>
        {project.claimedByName && (
          <SidebarSection label="Assigned Worker">
            <p className="text-[13px]">{project.claimedByName}</p>
          </SidebarSection>
        )}
        {project.deliverables && (
          <SidebarSection label="Required Deliverables">
            <p className="text-[12px] text-muted-foreground leading-relaxed">{project.deliverables}</p>
          </SidebarSection>
        )}
      </div>
    </aside>
  );
}

/* ─── Change item row ─────────────────────────────────────────────────────── */

type ChangeItem = { id: string; text: string; imageUrls: string[] };

function ChangeItemRow({
  index, change, total, onChangeText, onRemove, onAddImageUrl, onRemoveImageUrl,
}: {
  index: number;
  change: ChangeItem;
  total: number;
  onChangeText: (t: string) => void;
  onRemove: () => void;
  onAddImageUrl: (url: string) => void;
  onRemoveImageUrl: (url: string) => void;
}) {
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function uploadFile(file: File) {
    if (!file.type.startsWith("image/")) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", headers: { "X-Role": "admin" }, body: form });
      if (!res.ok) throw new Error("Upload failed");
      const data = await res.json();
      onAddImageUrl(data.url as string);
    } catch {
      alert("Photo upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div
      className="space-y-2"
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files?.[0]; if (f) uploadFile(f); }}
    >
      <div className="relative">
        <Textarea
          placeholder="Describe the requested change…"
          value={change.text}
          onChange={(e) => onChangeText(e.target.value)}
          className={`rounded-xl h-24 text-sm resize-none transition-colors ${dragOver ? "border-orange-500/60 bg-orange-950/10" : ""}`}
          data-testid={`input-change-${index}`}
        />
        {total > 1 && (
          <button type="button" onClick={onRemove}
            className="absolute top-2 right-2 text-[10px] text-muted-foreground/40 hover:text-destructive transition-colors">
            Remove
          </button>
        )}
      </div>
      {(change.imageUrls ?? []).length > 0 && (
        <div className="flex flex-wrap gap-2 px-1">
          {change.imageUrls.map((url) => (
            <div key={url} className="relative group">
              <img src={url} alt="Reference" className="h-16 w-auto rounded-lg border border-border object-cover" />
              <button
                type="button"
                onClick={() => onRemoveImageUrl(url)}
                className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-zinc-800 border border-border text-[9px] flex items-center justify-center text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
              >✕</button>
            </div>
          ))}
        </div>
      )}
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        disabled={uploading}
        className="flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50 px-1"
      >
        {uploading
          ? <><div className="w-3 h-3 rounded-full border border-muted border-t-foreground animate-spin" /> Uploading…</>
          : <><Paperclip className="w-3 h-3" />{dragOver ? "Drop to attach" : "Add photo"}</>}
      </button>
      <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { Array.from(e.target.files ?? []).forEach(uploadFile); e.target.value = ""; }} />
    </div>
  );
}

/* ─── Request revision modal ─────────────────────────────────────────────── */

function RequestRevisionModal({
  open, onClose, onSubmit, isPending, submissions,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: { submissionId: number; requestedChanges: string }) => void;
  isPending: boolean;
  submissions: SubmissionWithRevisions[];
}) {
  const latestId = submissions[submissions.length - 1]?.id ?? 0;
  const [submissionId, setSubmissionId] = useState(latestId);
  const [changes, setChanges] = useState<ChangeItem[]>([{ id: crypto.randomUUID(), text: "", imageUrls: [] }]);

  useEffect(() => {
    if (open) {
      setSubmissionId(submissions[submissions.length - 1]?.id ?? 0);
      setChanges([{ id: crypto.randomUUID(), text: "", imageUrls: [] }]);
    }
  }, [open]);

  const addChange = () => setChanges((prev) => [...prev, { id: crypto.randomUUID(), text: "", imageUrls: [] }]);
  const removeChange = (idx: number) => setChanges((prev) => prev.filter((_, i) => i !== idx));
  const updateText = (idx: number, text: string) => setChanges((prev) => prev.map((c, i) => i === idx ? { ...c, text } : c));
  const addImageUrl = (idx: number, url: string) => setChanges((prev) => prev.map((c, i) => i === idx ? { ...c, imageUrls: [...c.imageUrls, url] } : c));
  const removeImageUrl = (idx: number, url: string) => setChanges((prev) => prev.map((c, i) => i === idx ? { ...c, imageUrls: c.imageUrls.filter((u) => u !== url) } : c));

  const canSubmit = !!submissionId && changes.some((c) => c.text.trim().length > 0);

  const handleSubmit = () => {
    if (!canSubmit) return;
    onSubmit({
      submissionId,
      requestedChanges: JSON.stringify(
        changes.filter((c) => c.text.trim().length > 0).map((c) => ({ text: c.text, imageUrls: c.imageUrls }))
      ),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Request Revision</DialogTitle></DialogHeader>
        <div className="space-y-5 py-2">
          <div>
            <Label className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">Related Submission</Label>
            <Select value={String(submissionId)} onValueChange={(v) => setSubmissionId(Number(v))}>
              <SelectTrigger className="mt-1.5 rounded-xl"><SelectValue placeholder="Select submission" /></SelectTrigger>
              <SelectContent>
                {submissions.map((s) => (
                  <SelectItem key={s.id} value={String(s.id)}>V{s.versionNumber}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground mb-2.5 block">Suggested Changes</Label>
            <div className="space-y-3">
              {changes.map((change, idx) => (
                <ChangeItemRow
                  key={change.id}
                  index={idx}
                  change={change}
                  total={changes.length}
                  onChangeText={(t) => updateText(idx, t)}
                  onRemove={() => removeChange(idx)}
                  onAddImageUrl={(url) => addImageUrl(idx, url)}
                  onRemoveImageUrl={(url) => removeImageUrl(idx, url)}
                />
              ))}
            </div>
            <button type="button" onClick={addChange}
              className="mt-2.5 text-[11px] font-medium text-orange-400 hover:text-orange-300 transition-colors">
              + Add change
            </button>
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="ghost" onClick={onClose} className="rounded-xl">Cancel</Button>
          <Button
            onClick={handleSubmit}
            disabled={!canSubmit || isPending}
            className="rounded-xl bg-orange-600 hover:bg-orange-500 text-white gap-1.5"
            data-testid="button-submit-revision"
          >
            <AlertCircle className="w-4 h-4" />Submit Revision Request
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Primitives ─────────────────────────────────────────────────────────── */

function submissionLabel(status: string) {
  return { pending_review: "In Review", revisions_requested: "Revisions Requested", approved: "Approved" }[status] ?? status;
}

function ProjectStatusPill({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    available:            { label: "Available",          cls: "bg-zinc-800 text-zinc-300" },
    claimed:              { label: "In Progress",        cls: "bg-blue-900/30 text-blue-300" },
    needs_review:         { label: "Needs Review",       cls: "bg-amber-900/30 text-amber-300" },
    revisions_requested:  { label: "Revisions",          cls: "bg-orange-900/30 text-orange-300" },
    approved:             { label: "Approved",           cls: "bg-emerald-900/30 text-emerald-300" },
    complete:             { label: "Complete",           cls: "bg-emerald-900/30 text-emerald-300" },
    paid:                 { label: "Paid",               cls: "bg-zinc-800 text-zinc-400" },
  };
  const { label, cls } = map[status] ?? { label: status, cls: "bg-zinc-800 text-zinc-400" };
  return <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${cls}`}>{label}</span>;
}

function SidebarSection({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">{label}</p>
      {children}
    </div>
  );
}

function TabBtn({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button onClick={onClick} className={`flex items-center gap-1.5 px-3 py-3 text-[13px] font-medium border-b-2 transition-colors ${
      active ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
    }`}>
      {icon}{label}
    </button>
  );
}

function SheetsSectionBlock({ heading, body, link }: SheetSection) {
  return (
    <div>
      {heading && <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider mb-1">{heading}</p>}
      {body && <p className="text-sm leading-relaxed whitespace-pre-wrap">{body}</p>}
      {link && (
        <a href={link} target="_blank" rel="noopener noreferrer"
          className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-400 hover:text-blue-300 transition-colors">
          <ExternalLink className="w-3 h-3" />Open Resource
        </a>
      )}
    </div>
  );
}

function Spinner() {
  return (
    <div className="flex-1 flex items-center justify-center py-32">
      <div className="w-5 h-5 rounded-full border-2 border-foreground/20 border-t-foreground animate-spin" />
    </div>
  );
}

function NotFound() {
  return (
    <div className="flex-1 flex items-center justify-center py-32 text-muted-foreground text-sm">Project not found.</div>
  );
}

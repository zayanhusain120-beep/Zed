import { useParams, Link, useLocation } from "wouter";
import {
  useGetProject,
  getGetProjectQueryKey,
  useClaimProject,
  useUnclaimProject,
  useListMessages,
  getListMessagesQueryKey,
  useCreateMessage,
  useListSubmissions,
  getListSubmissionsQueryKey,
  useCreateSubmission,
  useUpdateRevisionRequest,
  getListProjectsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState, useRef, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  ArrowLeft, Flag, CalendarDays, UploadCloud, AlertCircle,
  FileText, Activity, Paperclip, X, Image, ExternalLink,
} from "lucide-react";
import { ChatInput, AttachedFile } from "@/components/compose-bar";
import { ProjectTemplateBrief } from "@/components/project-brief";
import { ProjectTimeline, SubmissionWithRevisions, RevisionRequest } from "@/components/project-timeline";
import { useSheetProducts, getSections, getDaysOnMarket, getHeroImage, type SheetSection } from "@/lib/use-sheet-products";

const IMAGE_EXTS = /\.(png|jpe?g|gif|webp|svg)$/i;
function isImageUrl(url: string) {
  try { return IMAGE_EXTS.test(new URL(url, "http://x").pathname); } catch { return false; }
}

/* ──────────────────────────────────────────────────────────────────────── */

export function WorkerProjectDetail() {
  const { id } = useParams();
  const projectId = Number(id);
  const { data: project, isLoading } = useGetProject(projectId, {
    query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId) },
  });
  const claimMutation = useClaimProject();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  if (isLoading) return <Spinner />;
  if (!project) return <NotFound />;

  const handleClaim = () => {
    claimMutation.mutate({ id: projectId }, {
      onSuccess: () => {
        toast({ title: "Project claimed!" });
        queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
        queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(projectId) });
        queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
      },
    });
  };

  if (project.status === "available") {
    return <ProductView project={project} onClaim={handleClaim} claiming={claimMutation.isPending} />;
  }
  return <ClaimedView project={project} projectId={projectId} />;
}

/* ─── Available project view ─────────────────────────────────────────────── */

function ProductView({ project, onClaim, claiming }: { project: any; onClaim: () => void; claiming: boolean }) {
  const fallbackImages = [
    ...(project.coverImage ? [project.coverImage] : []),
    ...(project.referenceImages ?? []),
  ];

  return (
    <div className="h-full flex flex-col">
      <div className="shrink-0 px-6 pt-5 pb-2">
        <Link href="/dashboard">
          <button className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" />Back
          </button>
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-2xl mx-auto px-6 pt-4 pb-24">
          <div className="mb-7">
            <p className="text-xs text-muted-foreground mb-1 font-medium uppercase tracking-wider">3D Modeling Project</p>
            <h1 className="text-2xl font-semibold tracking-tight mb-2">{project.title}</h1>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold">${project.price}</span>
              <span className="text-sm text-muted-foreground">fixed payout</span>
            </div>
          </div>
          <ProjectTemplateBrief
            projectId={project.id}
            project={project}
            fallbackImages={fallbackImages}
          />
        </div>
      </div>

      <div className="shrink-0 border-t border-border bg-background/95 backdrop-blur px-6 py-4">
        <Button
          size="lg"
          className="w-full h-12 text-base font-semibold rounded-xl"
          onClick={onClaim}
          disabled={claiming}
          data-testid="button-claim-sidebar"
        >
          {claiming ? "Claiming…" : `Claim Project — $${project.price}`}
        </Button>
      </div>
    </div>
  );
}

/* ─── Claimed project view ───────────────────────────────────────────────── */

type Tab = "brief" | "activity";

function ClaimedView({ project, projectId }: { project: any; projectId: number }) {
  const [tab, setTab] = useState<Tab>("activity");
  const [showSubmitModal, setShowSubmitModal] = useState(false);

  // Enrich with Google Sheets section data
  const { data: sheetProducts } = useSheetProducts();
  const sheetRow = sheetProducts?.find((p) => p.product_name === project.title) ?? null;
  const allSheetSections = sheetRow ? getSections(sheetRow) : [];
  const overviewSheetSections = allSheetSections.slice(0, 2);
  const expandedSheetSections = allSheetSections.slice(2);

  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data: messages, isLoading: msgLoading } = useListMessages(projectId, {
    query: { queryKey: getListMessagesQueryKey(projectId), refetchInterval: 8000 },
  });
  const { data: submissions, isLoading: subLoading } = useListSubmissions(projectId, {
    query: { queryKey: getListSubmissionsQueryKey(projectId), refetchInterval: 8000 },
  }) as { data: SubmissionWithRevisions[] | undefined; isLoading: boolean };

  const createMessage = useCreateMessage();
  const createSubmission = useCreateSubmission();
  const updateRevision = useUpdateRevisionRequest();
  const unclaimMutation = useUnclaimProject();

  useEffect(() => {
    if (tab === "activity") bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, submissions, tab]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
    queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(projectId) });
    queryClient.invalidateQueries({ queryKey: getListSubmissionsQueryKey(projectId) });
    queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
  };

  const allRevisions: RevisionRequest[] = (submissions ?? []).flatMap((s) => s.revisionRequests);
  const openRevisions = allRevisions.filter((rr) => rr.status !== "addressed");
  const nextVersion = (submissions?.length ?? 0) + 1;

  const handleSendMessage = (content: string, file?: AttachedFile) => {
    createMessage.mutate(
      { id: projectId, data: { content, fileUrl: file?.url, fileName: file?.name } },
      { onSuccess: invalidate, onError: () => toast({ title: "Failed to send", variant: "destructive" }) },
    );
  };

  const handleSubmitDeliverable = (data: { notes: string; files: Array<{ url: string; name: string }>; addressedRevisionIds: number[] }) => {
    createSubmission.mutate(
      { id: projectId, data },
      {
        onSuccess: () => {
          setShowSubmitModal(false);
          invalidate();
          toast({ title: `V${nextVersion} submitted for review!` });
        },
        onError: () => toast({ title: "Failed to submit", variant: "destructive" }),
      },
    );
  };

  const handleUpdateRevision = (rrId: number, status: "in_progress" | "addressed") => {
    updateRevision.mutate(
      { id: rrId, data: { status } },
      { onSuccess: invalidate, onError: () => toast({ title: "Failed to update", variant: "destructive" }) },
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
      onError: () => toast({ title: "Failed to drop", variant: "destructive" }),
    });
  };

  const STATUS_BADGE: Record<string, string> = {
    claimed: "border-blue-500/30 text-blue-400",
    needs_review: "border-amber-500/30 text-amber-400",
    revisions_requested: "border-orange-500/30 text-orange-400",
    approved: "border-emerald-500/30 text-emerald-400",
    complete: "border-emerald-500/30 text-emerald-400",
    paid: "border-zinc-600 text-zinc-400",
  };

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
      ]
        .filter(Boolean)
        .filter((url, idx, arr) => arr.indexOf(url) === idx) as string[]
    : [];
  const allImages = dbImages.length > 0 ? dbImages : sheetImages;

  const canChat = !["approved", "complete", "paid"].includes(project.status);
  const canSubmit = ["claimed", "revisions_requested"].includes(project.status);
  const canDrop = project.status === "claimed";

  return (
    <div className="h-full flex flex-col">
      {/* Sticky header */}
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
          <Badge variant="outline" className={`text-[10px] font-medium uppercase tracking-wide ${STATUS_BADGE[project.status] ?? "border-border"}`}>
            {({ claimed: "In Progress", needs_review: "In Review", revisions_requested: "Revisions", approved: "Approved", complete: "Complete", paid: "Paid" } as Record<string, string>)[project.status] ?? project.status}
          </Badge>
          {canDrop && (
            <button onClick={handleDrop} disabled={unclaimMutation.isPending}
              className="text-[11px] text-destructive/60 hover:text-destructive transition-colors disabled:opacity-40"
              data-testid="button-drop-project">
              Drop
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-border px-6 flex gap-1 bg-background shrink-0">
        <TabBtn active={tab === "brief"} onClick={() => setTab("brief")} icon={<FileText className="w-3.5 h-3.5" />} label="Brief" />
        <TabBtn active={tab === "activity"} onClick={() => setTab("activity")} icon={<Activity className="w-3.5 h-3.5" />} label="Activity" />
      </div>

      {/* Brief tab — matches public project page layout */}
      {tab === "brief" && (
        <div className="flex-1 overflow-y-auto">
          <div className="lg:grid lg:grid-cols-[2fr_3fr] min-h-full">
            {/* Left column: image gallery (desktop only) */}
            <div className="hidden lg:flex flex-col gap-3 p-6 pr-4 border-r border-border">
              <p className="text-[10px] font-bold tracking-widest text-foreground/50 uppercase mb-1">
                Product Reference
              </p>
              {allImages.length > 0 ? (
                <BriefImageGallery images={allImages} alt={project.title} />
              ) : (
                <div className="aspect-[4/5] rounded-2xl bg-zinc-900 flex items-center justify-center text-muted-foreground text-sm">
                  No images
                </div>
              )}
            </div>

            {/* Right column: info + brief */}
            <div>
              {/* Mobile image */}
              {allImages.length > 0 && (
                <div className="lg:hidden aspect-[4/3] bg-zinc-900 overflow-hidden">
                  <img src={allImages[0]} alt={project.title} className="w-full h-full object-cover" />
                </div>
              )}
              <div className="px-6 py-8 lg:px-10 lg:py-10 space-y-6 max-w-2xl">
                {/* Header */}
                <div className="pb-5 border-b border-border">
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div>
                      <p className="text-[10px] font-bold tracking-widest text-foreground/50 uppercase mb-2">
                        3D Modeling Project
                      </p>
                      <h1 className="text-2xl font-bold tracking-tight leading-tight">{project.title}</h1>
                    </div>
                    <a href={`/p/${project.id}`} target="_blank" rel="noopener noreferrer">
                      <button className="shrink-0 flex items-center gap-1.5 text-xs font-medium border border-border rounded-lg px-3 py-1.5 text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-colors">
                        <ExternalLink className="w-3 h-3" />
                        Open Project Link
                      </button>
                    </a>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold">${project.price}</span>
                    <span className="text-sm text-muted-foreground">fixed payout</span>
                  </div>
                </div>

                <ProjectTemplateBrief
                  projectId={projectId}
                  project={project}
                  fallbackImages={allImages}
                  hideImages
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Activity tab */}
      {tab === "activity" && (
        <div className="flex-1 flex overflow-hidden min-h-0">
          {/* Main: timeline + chat */}
          <div className="flex-1 flex flex-col overflow-hidden min-w-0">
            {/* Action bar */}
            <WorkerActionBar
              project={project}
              openRevisions={openRevisions}
              nextVersion={nextVersion}
              canSubmit={canSubmit}
              onSubmit={() => setShowSubmitModal(true)}
            />

            {/* Timeline */}
            <div className="flex-1 overflow-y-auto">
              <div className="max-w-2xl mx-auto px-6 py-4">
                <ProjectTimeline
                  messages={messages ?? []}
                  submissions={submissions ?? []}
                  isLoading={msgLoading || subLoading}
                  bottomRef={bottomRef}
                  viewerRole="worker"
                  onUpdateRevision={handleUpdateRevision}
                  claimedAt={project.claimedAt}
                  projectStatus={project.status}
                />
              </div>
            </div>

            {/* Chat + submit */}
            {canChat && (
              <ChatInput
                placeholder="Message admin…"
                isPending={createMessage.isPending}
                onSend={handleSendMessage}
                action={canSubmit ? (
                  <Button
                    onClick={() => setShowSubmitModal(true)}
                    className="h-9 px-3 shrink-0 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold gap-1.5 whitespace-nowrap"
                    data-testid="button-open-submit-modal"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    Submit
                  </Button>
                ) : undefined}
              />
            )}
          </div>

          {/* Right sidebar */}
          <WorkerSidebar
            project={project}
            submissions={submissions ?? []}
            openRevisions={openRevisions}
            onSubmit={() => setShowSubmitModal(true)}
            canSubmit={canSubmit}
          />
        </div>
      )}

      {/* Submit deliverable modal */}
      <SubmitDeliverableModal
        open={showSubmitModal}
        onClose={() => setShowSubmitModal(false)}
        onSubmit={handleSubmitDeliverable}
        isPending={createSubmission.isPending}
        nextVersion={nextVersion}
        openRevisions={openRevisions}
      />
    </div>
  );
}

/* ─── Worker action bar ──────────────────────────────────────────────────── */

function WorkerActionBar({
  project,
  openRevisions,
  nextVersion,
  canSubmit,
  onSubmit,
}: {
  project: any;
  openRevisions: RevisionRequest[];
  nextVersion: number;
  canSubmit: boolean;
  onSubmit: () => void;
}) {
  if (!canSubmit) return null;

  if (openRevisions.length > 0) {
    const nearestDue = openRevisions
      .filter((r) => r.dueDate)
      .sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime())[0];
    return (
      <div className="shrink-0 bg-orange-950/30 border-b border-orange-900/30 px-6 py-3 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[12px] font-semibold text-orange-300">
            {openRevisions.length} open revision{openRevisions.length > 1 ? "s" : ""} — submit your revised work
          </p>
          <p className="text-[11px] text-orange-400/70 mt-0.5">
            {openRevisions.map((r) => `R${r.revisionNumber}: ${r.title}`).join(" · ")}
          </p>
          {nearestDue && (
            <p className="text-[10px] text-orange-400/60 mt-0.5">
              Nearest due: {new Date(nearestDue.dueDate!).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
            </p>
          )}
        </div>
        <Button onClick={onSubmit} size="sm" className="shrink-0 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs gap-1.5">
          <UploadCloud className="w-3.5 h-3.5" />Submit V{nextVersion}
        </Button>
      </div>
    );
  }

  if (nextVersion === 1) {
    return (
      <div className="shrink-0 bg-blue-950/20 border-b border-blue-900/20 px-6 py-3 flex items-center justify-between gap-4">
        <p className="text-[12px] text-blue-300">Submit your first deliverable to begin the review process.</p>
        <Button onClick={onSubmit} size="sm" className="shrink-0 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs gap-1.5">
          <UploadCloud className="w-3.5 h-3.5" />Submit V1
        </Button>
      </div>
    );
  }

  return null;
}

/* ─── Right sidebar (worker) ─────────────────────────────────────────────── */

function WorkerSidebar({
  project,
  submissions,
  openRevisions,
  onSubmit,
  canSubmit,
}: {
  project: any;
  submissions: SubmissionWithRevisions[];
  openRevisions: RevisionRequest[];
  onSubmit: () => void;
  canSubmit: boolean;
}) {
  const latestSub = submissions[submissions.length - 1];
  const nextVersion = submissions.length + 1;

  const nearestDeadline = (() => {
    const revDue = openRevisions
      .filter((r) => r.dueDate)
      .map((r) => new Date(r.dueDate!))
      .sort((a, b) => a.getTime() - b.getTime())[0];
    if (revDue) return revDue;
    return new Date(project.deadline);
  })();

  return (
    <aside className="hidden lg:flex flex-col w-[260px] border-l border-border bg-zinc-950/40 overflow-y-auto shrink-0">
      <div className="p-4 space-y-5">
        {/* Submission state */}
        <SidebarSection label="Submission">
          {latestSub ? (
            <div className="space-y-1">
              <p className="text-[13px] font-medium">V{latestSub.versionNumber} — {submissionLabel(latestSub.status)}</p>
              {openRevisions.length > 0 && (
                <p className="text-[11px] text-orange-400/80">{openRevisions.length} open revision{openRevisions.length > 1 ? "s" : ""}</p>
              )}
            </div>
          ) : (
            <p className="text-[12px] text-muted-foreground">No submissions yet</p>
          )}
        </SidebarSection>

        {/* Next deadline */}
        <SidebarSection label="Next Deadline">
          <p className="text-[13px]">{nearestDeadline.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</p>
        </SidebarSection>

        {/* Payout */}
        <SidebarSection label="Fixed Payout">
          <p className="text-[15px] font-semibold">${project.price}</p>
        </SidebarSection>

        {/* Deliverables */}
        {project.deliverables && (
          <SidebarSection label="Deliverables">
            <p className="text-[12px] text-muted-foreground leading-relaxed">{project.deliverables}</p>
          </SidebarSection>
        )}

        {/* Open revisions */}
        {openRevisions.length > 0 && (
          <SidebarSection label="Open Revisions">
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

        {/* Latest files */}
        {latestSub && latestSub.files.length > 0 && (
          <SidebarSection label="Latest Files">
            <div className="space-y-1.5">
              {latestSub.files.map((f) => (
                <a key={f.url} href={f.url} target="_blank" rel="noreferrer"
                  className="flex items-center gap-1.5 text-[11px] text-blue-400 hover:text-blue-300 transition-colors truncate">
                  <Paperclip className="w-3 h-3 shrink-0" />{f.name}
                </a>
              ))}
            </div>
          </SidebarSection>
        )}

        {/* Submit button */}
        {canSubmit && (
          <Button onClick={onSubmit} size="sm" className="w-full rounded-xl gap-1.5">
            <UploadCloud className="w-3.5 h-3.5" />Submit V{nextVersion}
          </Button>
        )}
      </div>
    </aside>
  );
}

/* ─── Submit deliverable modal ───────────────────────────────────────────── */

function SubmitDeliverableModal({
  open, onClose, onSubmit, isPending, nextVersion, openRevisions,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: { notes: string; files: Array<{ url: string; name: string }>; addressedRevisionIds: number[] }) => void;
  isPending: boolean;
  nextVersion: number;
  openRevisions: RevisionRequest[];
}) {
  const [notes, setNotes] = useState("");
  const [files, setFiles] = useState<Array<{ url: string; name: string }>>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [urlInput, setUrlInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setNotes(""); setFiles([]); setSelectedIds([]); setUrlInput("");
    }
  }, [open]);

  // Auto-select all open revisions
  useEffect(() => {
    if (open) setSelectedIds(openRevisions.map((r) => r.id));
  }, [open, openRevisions.length]);

  const handleFileUpload = async (picked: File) => {
    setUploading(true);
    try {
      const role = localStorage.getItem("zedengine_role") ?? "worker";
      const form = new FormData();
      form.append("file", picked);
      const res = await fetch("/api/upload", { method: "POST", headers: { "X-Role": role }, body: form });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setFiles((prev) => [...prev, { url: data.url, name: data.fileName ?? picked.name }]);
    } catch {
      alert("Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const addUrlFile = () => {
    const url = urlInput.trim();
    if (!url) return;
    const name = url.split("/").pop() ?? url;
    setFiles((prev) => [...prev, { url, name }]);
    setUrlInput("");
  };

  const toggleRevision = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSubmit = () => {
    onSubmit({ notes, files, addressedRevisionIds: selectedIds });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Submit Deliverable — V{nextVersion}</DialogTitle>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Files */}
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">Files</p>
            <div className="space-y-2">
              {files.map((f, i) => {
                const img = isImageUrl(f.url);
                return (
                  <div key={i} className="flex items-center gap-2 px-3 py-2 bg-zinc-900 rounded-xl border border-zinc-800">
                    {img ? (
                      <img src={f.url} alt={f.name} className="w-8 h-8 rounded object-cover shrink-0" />
                    ) : (
                      <Paperclip className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                    )}
                    <span className="text-xs flex-1 truncate">{f.name}</span>
                    <button onClick={() => setFiles((p) => p.filter((_, idx) => idx !== i))} className="text-muted-foreground hover:text-foreground">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex gap-2 mt-2">
              <Button type="button" variant="outline" size="sm" className="rounded-xl gap-1.5 flex-1" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                {uploading
                  ? <div className="w-3.5 h-3.5 rounded-full border-2 border-muted border-t-foreground animate-spin" />
                  : <Image className="w-3.5 h-3.5" />
                }
                Upload File
              </Button>
            </div>

            <div className="flex gap-2 mt-2">
              <Input
                placeholder="Or paste a link (Dropbox, Drive, WeTransfer…)"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addUrlFile()}
                className="rounded-xl text-xs h-9"
              />
              <Button type="button" variant="outline" size="sm" className="rounded-xl shrink-0" onClick={addUrlFile} disabled={!urlInput.trim()}>
                Add
              </Button>
            </div>
          </div>

          {/* Notes */}
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">Notes</p>
            <Textarea
              placeholder="Describe what you've done, choices made, or anything the admin should know…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="rounded-xl text-sm h-28"
            />
          </div>

          {/* Addressed revisions */}
          {openRevisions.length > 0 && (
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                This submission addresses:
              </p>
              <div className="space-y-2">
                {openRevisions.map((rr) => (
                  <label key={rr.id} className="flex items-start gap-3 cursor-pointer p-2 rounded-xl hover:bg-zinc-900 transition-colors">
                    <Checkbox
                      checked={selectedIds.includes(rr.id)}
                      onCheckedChange={() => toggleRevision(rr.id)}
                      className="mt-0.5"
                    />
                    <div>
                      <p className="text-[12px] font-medium">
                        <span className="text-orange-400 font-bold">R{rr.revisionNumber}</span>: {rr.title}
                      </p>
                      <p className="text-[11px] text-muted-foreground line-clamp-2">{rr.requestedChanges}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="ghost" onClick={onClose} className="rounded-xl">Cancel</Button>
          <Button
            onClick={handleSubmit}
            disabled={isPending || files.length === 0}
            className="rounded-xl gap-1.5"
            data-testid="button-submit-deliverable"
          >
            <UploadCloud className="w-4 h-4" />
            Submit V{nextVersion} for Review
          </Button>
        </DialogFooter>

        <input ref={fileInputRef} type="file" accept="image/*,.pdf,.zip,.stl,.obj,.fbx" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) { e.target.value = ""; handleFileUpload(f); } }} />
      </DialogContent>
    </Dialog>
  );
}

/* ─── Milestone list ─────────────────────────────────────────────────────── */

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

/* ─── Shared atoms ───────────────────────────────────────────────────────── */

function submissionLabel(status: string) {
  return { pending_review: "In Review", revisions_requested: "Revisions Requested", approved: "Approved" }[status] ?? status;
}

function ProjectStatusPill({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    claimed: { label: "In Progress", cls: "bg-blue-900/30 text-blue-300" },
    needs_review: { label: "In Review", cls: "bg-amber-900/30 text-amber-300" },
    revisions_requested: { label: "Revisions Requested", cls: "bg-orange-900/30 text-orange-300" },
    approved: { label: "Approved", cls: "bg-emerald-900/30 text-emerald-300" },
    complete: { label: "Complete", cls: "bg-emerald-900/30 text-emerald-300" },
    paid: { label: "Paid", cls: "bg-zinc-800 text-zinc-400" },
  };
  const { label, cls } = map[status] ?? { label: status, cls: "bg-zinc-800 text-zinc-400" };
  return <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${cls}`}>{label}</span>;
}

/* ─── Brief image gallery ────────────────────────────────────────────────── */
function BriefImageGallery({ images, alt }: { images: string[]; alt: string }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft")  setActive((i) => Math.max(0, i - 1));
      if (e.key === "ArrowRight") setActive((i) => Math.min(images.length - 1, i + 1));
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [images.length]);

  const prev = () => setActive((i) => Math.max(0, i - 1));
  const next = () => setActive((i) => Math.min(images.length - 1, i + 1));

  return (
    <div className="space-y-3">
      {/* Label above image */}
      <p className="text-[10px] font-bold tracking-widest text-foreground/50 uppercase text-center">
        Final result should match product renderings
      </p>

      {/* Main image with arrow controls */}
      <div className="relative aspect-[4/5] rounded-2xl overflow-hidden bg-zinc-900 group">
        <img
          key={active}
          src={images[active]}
          alt={alt}
          className="w-full h-full object-cover"
        />
        {images.length > 1 && (
          <>
            <button
              onClick={prev}
              disabled={active === 0}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-0 hover:bg-black/70"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>
            <button
              onClick={next}
              disabled={active === images.length - 1}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-0 hover:bg-black/70"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M9 18l6-6-6-6" />
              </svg>
            </button>
            {/* Dot indicator at bottom */}
            <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5">
              {images.slice(0, 10).map((_, i) => (
                <button
                  key={i}
                  onClick={() => setActive(i)}
                  className={`w-1.5 h-1.5 rounded-full transition-all ${
                    i === active ? "bg-white scale-125" : "bg-white/40"
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Thumbnail strip */}
      {images.length > 1 && (
        <div className="grid grid-cols-5 gap-1.5">
          {images.slice(0, 5).map((src, i) => (
            <button
              key={i}
              onClick={() => setActive(i)}
              className={`aspect-[4/5] rounded-lg overflow-hidden border-2 transition-all ${
                active === i ? "border-foreground" : "border-transparent opacity-40 hover:opacity-70"
              }`}
            >
              <img src={src} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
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

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-[12px] text-muted-foreground font-medium shrink-0">{label}</span>
      <span className="text-[13px] text-right leading-snug">{value}</span>
    </div>
  );
}

function SheetsSectionBlock({ heading, body, link }: SheetSection) {
  return (
    <div>
      {heading && (
        <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider mb-1">{heading}</p>
      )}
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

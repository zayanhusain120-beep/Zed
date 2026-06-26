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
import { useState, useRef, useEffect } from "react";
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
  Paperclip, Square, ExternalLink,
} from "lucide-react";
import { ImageViewer } from "@/components/image-viewer";
import { ChatInput, AttachedFile } from "@/components/compose-bar";
import { ProjectTimeline, SubmissionWithRevisions } from "@/components/project-timeline";
import { useSheetProducts, getSections, getDaysOnMarket, getHeroImage, type SheetSection } from "@/lib/use-sheet-products";

/* ──────────────────────────────────────────────────────────────────────── */

type Tab = "brief" | "activity";

export function AdminProjectDetail() {
  const { id } = useParams();
  const projectId = Number(id);
  const [, setLocation] = useLocation();
  const [tab, setTab] = useState<Tab>("activity");
  const [showRevisionModal, setShowRevisionModal] = useState(false);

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
  const allSheetSections = sheetRow ? getSections(sheetRow) : [];
  const overviewSheetSections = allSheetSections.slice(0, 2);
  const expandedSheetSections = allSheetSections.slice(2);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getGetProjectQueryKey(projectId) });
    queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(projectId) });
    queryClient.invalidateQueries({ queryKey: getListSubmissionsQueryKey(projectId) });
    queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
  };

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

  const latestSub = (submissions ?? [])[submissions ? submissions.length - 1 : -1];
  const latestSubPending = latestSub?.status === "pending_review";
  const canApprove = latestSubPending;
  const canRequestRevision = !!(submissions && submissions.length > 0);
  const canComplete = project.status === "approved";
  const canMarkPaid = project.status === "complete" || project.status === "approved";
  const canChat = !["available", "paid"].includes(project.status);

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

  return (
    <div className="h-full flex flex-col">
      {/* Sticky header */}
      <div className="sticky top-0 z-10 bg-background/90 backdrop-blur border-b border-border px-6 py-3 flex items-center gap-2">
        <Link href="/admin">
          <button className="p-1.5 text-muted-foreground hover:text-foreground transition-colors rounded-md hover:bg-secondary shrink-0">
            <ArrowLeft className="w-4 h-4" />
          </button>
        </Link>
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-semibold truncate">{project.title}</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {canApprove && (
            <Button size="sm" className="rounded-xl h-8 gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
              onClick={handleApprove} disabled={approveMutation.isPending} data-testid="button-approve">
              <CheckCircle2 className="w-3.5 h-3.5" />Approve
            </Button>
          )}
          {canRequestRevision && (
            <Button size="sm" variant="outline" className="rounded-xl h-8 gap-1.5 border-orange-800/40 text-orange-400 hover:text-orange-300 hover:bg-orange-950/30 text-xs"
              onClick={() => setShowRevisionModal(true)} data-testid="button-request-revision">
              <AlertCircle className="w-3.5 h-3.5" />Request Revision
            </Button>
          )}
          {canComplete && (
            <Button size="sm" variant="outline" className="rounded-xl h-8 gap-1.5 text-xs"
              onClick={handleComplete} disabled={completeMutation.isPending} data-testid="button-complete">
              <Square className="w-3.5 h-3.5" />Complete
            </Button>
          )}
          {canMarkPaid && (
            <Button size="sm" className="rounded-xl h-8 gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs"
              onClick={handleMarkPaid} disabled={paidMutation.isPending} data-testid="button-mark-paid">
              <DollarSign className="w-3.5 h-3.5" />Mark Paid
            </Button>
          )}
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
        <TabBtn active={tab === "brief"} onClick={() => setTab("brief")} icon={<FileText className="w-3.5 h-3.5" />} label="Brief" />
        <TabBtn active={tab === "activity"} onClick={() => setTab("activity")} icon={<Activity className="w-3.5 h-3.5" />} label="Activity" />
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
                    <ProjectStatusPill status={project.status} />
                  </div>
                  <InfoBlock label="Payout" value={`$${project.price}`} valueClass="text-xl font-semibold" />
                  {sheetRow && (sheetRow.variants || sheetRow.variant_type) && (
                    <div>
                      <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider mb-1">Deliverables</p>
                      {sheetRow.variants && <p className="text-sm">Variants: {sheetRow.variants}</p>}
                      {sheetRow.variant_type && <p className="text-sm text-muted-foreground">{sheetRow.variant_type}</p>}
                    </div>
                  )}
                  {sheetRow && (
                    <InfoBlock
                      label="Days on Market"
                      value={(() => { const d = getDaysOnMarket(sheetRow); return d === 0 ? "New today" : `${d} day${d === 1 ? "" : "s"}`; })()}
                    />
                  )}
                  {overviewSheetSections.map((s, i) => (
                    <SheetsSectionBlock key={i} {...s} />
                  ))}
                  {overviewSheetSections.length === 0 && (
                    <>
                      <InfoBlock label="Final Deadline" value={new Date(project.deadline).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })} />
                      {project.claimedByName && <InfoBlock label="Assigned to" value={project.claimedByName} />}
                      {project.deliverables && <InfoBlock label="Deliverables" value={project.deliverables} />}
                      {project.sizeRequirements && <InfoBlock label="Size / Polycount" value={project.sizeRequirements} />}
                    </>
                  )}
                  {overviewSheetSections.length > 0 && project.claimedByName && (
                    <InfoBlock label="Assigned to" value={project.claimedByName} />
                  )}
                </div>
                {expandedSheetSections.length > 0 && expandedSheetSections.map((s, i) => (
                  <TextBlock key={i} label={s.heading} value={s.body} pre />
                ))}
                {project.milestones?.length > 0 && <MilestoneList milestones={project.milestones} />}
                {project.description && <TextBlock label="Description" value={project.description} />}
                {project.instructions && <TextBlock label="Instructions" value={project.instructions} pre />}
                {project.resources && <TextBlock label="Resources" value={project.resources} />}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Activity tab */}
      {tab === "activity" && (
        <div className="flex-1 flex overflow-hidden min-h-0">
          {/* Main: action bar + timeline + chat */}
          <div className="flex-1 flex flex-col overflow-hidden min-w-0">
            {/* Admin action bar */}
            <AdminActionBar
              project={project}
              latestSub={latestSub}
              onApprove={handleApprove}
              onRequestRevision={() => setShowRevisionModal(true)}
              canApprove={canApprove}
              canRequestRevision={canRequestRevision}
              isApprovePending={approveMutation.isPending}
            />

            {/* Timeline */}
            <div className="flex-1 overflow-y-auto">
              <div className="max-w-2xl mx-auto px-6 py-4">
                <ProjectTimeline
                  messages={messages ?? []}
                  submissions={submissions ?? []}
                  isLoading={msgLoading || subLoading}
                  bottomRef={bottomRef}
                  viewerRole="admin"
                />
              </div>
            </div>

            {/* Chat input */}
            {canChat && (
              <ChatInput
                placeholder="Message worker…"
                isPending={createMessage.isPending}
                onSend={handleSendMessage}
              />
            )}
          </div>

          {/* Right sidebar */}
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

      {/* Request revision modal */}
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
          <p className="text-[12px] font-semibold text-amber-300">
            Submission V{latestSub.versionNumber} is ready for review
          </p>
          <p className="text-[11px] text-amber-400/70 mt-0.5">
            Approve it or request changes before the worker proceeds.
          </p>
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

/* ─── Right sidebar (admin) ──────────────────────────────────────────────── */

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
        {/* Status */}
        <SidebarSection label="Status">
          <ProjectStatusPill status={project.status} />
        </SidebarSection>

        {/* Admin actions */}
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

        {/* Latest submission */}
        <SidebarSection label="Current Submission">
          {latestSub ? (
            <div>
              <p className="text-[13px] font-medium">V{latestSub.versionNumber}</p>
              <p className="text-[11px] text-muted-foreground">
                {submissionLabel(latestSub.status)}
              </p>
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

        {/* Open revisions */}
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

        {/* Deadline */}
        <SidebarSection label="Deadline">
          <p className="text-[13px]">{new Date(project.deadline).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</p>
        </SidebarSection>

        {/* Worker */}
        {project.claimedByName && (
          <SidebarSection label="Assigned Worker">
            <p className="text-[13px]">{project.claimedByName}</p>
          </SidebarSection>
        )}

        {/* Deliverables */}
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
  index, change, total, onChangeText, onRemove, onAddImageUrl,  onRemoveImageUrl,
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
      const res = await fetch("/api/upload", {
        method: "POST",
        headers: { "X-Role": "admin" },
        body: form,
      });
      if (!res.ok) throw new Error("Upload failed");
      const data = await res.json();
      onAddImageUrl(data.url as string);
    } catch {
      alert("Photo upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  function onDragOver(e: React.DragEvent) { e.preventDefault(); setDragOver(true); }
  function onDragLeave() { setDragOver(false); }
  function onDrop(e: React.DragEvent) {
    e.preventDefault(); setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) uploadFile(file);
  }
  function onFileInput(e: React.ChangeEvent<HTMLInputElement>) {
    Array.from(e.target.files ?? []).forEach((f) => uploadFile(f));
    e.target.value = "";
  }

  return (
    <div
      className={`rounded-xl border bg-zinc-900/40 p-3 space-y-2.5 transition-colors ${
        dragOver ? "border-orange-500/60 bg-orange-950/10" : "border-border"
      }`}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          Change {index + 1}
        </span>
        {total > 1 && (
          <button type="button" onClick={onRemove}
            className="text-[11px] text-muted-foreground/40 hover:text-destructive transition-colors">
            Remove
          </button>
        )}
      </div>
      <Textarea
        placeholder="Describe what needs to change…"
        value={change.text}
        onChange={(e) => onChangeText(e.target.value)}
        className="rounded-lg h-20 text-sm resize-none"
        data-testid={`input-change-${index}`}
      />
      {/* Photo previews */}
      {(change.imageUrls ?? []).length > 0 && (
        <div className="flex flex-wrap gap-2">
          {change.imageUrls.map((url) => (
            <div key={url} className="relative group">
              <img src={url} alt="Reference" className="h-16 w-auto rounded-lg border border-border object-cover" />
              <button
                type="button"
                onClick={() => onRemoveImageUrl(url)}
                className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-zinc-800 border border-border text-[9px] flex items-center justify-center text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        disabled={uploading}
        className="flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
      >
        {uploading
          ? <><div className="w-3 h-3 rounded-full border border-muted border-t-foreground animate-spin" /> Uploading…</>
          : <><Paperclip className="w-3 h-3" />{dragOver ? "Drop to attach" : "Add photo — or drag & drop"}</>
        }
      </button>
      <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={onFileInput} />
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

  const addChange = () =>
    setChanges((prev) => [...prev, { id: crypto.randomUUID(), text: "", imageUrls: [] }]);

  const removeChange = (idx: number) =>
    setChanges((prev) => prev.filter((_, i) => i !== idx));

  const updateText = (idx: number, text: string) =>
    setChanges((prev) => prev.map((c, i) => i === idx ? { ...c, text } : c));

  const addImageUrl = (idx: number, url: string) =>
    setChanges((prev) => prev.map((c, i) => i === idx ? { ...c, imageUrls: [...c.imageUrls, url] } : c));

  const removeImageUrl = (idx: number, url: string) =>
    setChanges((prev) => prev.map((c, i) => i === idx ? { ...c, imageUrls: c.imageUrls.filter((u) => u !== url) } : c));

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
    <>
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Request Revision</DialogTitle>
          </DialogHeader>

          <div className="space-y-5 py-2">
            {/* Related submission */}
            <div>
              <Label className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">Related Submission</Label>
              <Select value={String(submissionId)} onValueChange={(v) => setSubmissionId(Number(v))}>
                <SelectTrigger className="mt-1.5 rounded-xl">
                  <SelectValue placeholder="Select submission" />
                </SelectTrigger>
                <SelectContent>
                  {submissions.map((s) => (
                    <SelectItem key={s.id} value={String(s.id)}>V{s.versionNumber}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Change items */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <Label className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Suggested Changes
                </Label>
                <button type="button" onClick={addChange}
                  className="text-[11px] font-medium text-orange-400 hover:text-orange-300 transition-colors">
                  + Add change
                </button>
              </div>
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
              <AlertCircle className="w-4 h-4" />
              Submit Revision Request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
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

/* ─── Primitives ─────────────────────────────────────────────────────────── */

function submissionLabel(status: string) {
  return { pending_review: "In Review", revisions_requested: "Revisions Requested", approved: "Approved" }[status] ?? status;
}

function ProjectStatusPill({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    available: { label: "Available", cls: "bg-zinc-800 text-zinc-300" },
    claimed: { label: "In Progress", cls: "bg-blue-900/30 text-blue-300" },
    needs_review: { label: "Needs Review", cls: "bg-amber-900/30 text-amber-300" },
    revisions_requested: { label: "Revisions Requested", cls: "bg-orange-900/30 text-orange-300" },
    approved: { label: "Approved", cls: "bg-emerald-900/30 text-emerald-300" },
    complete: { label: "Complete", cls: "bg-emerald-900/30 text-emerald-300" },
    paid: { label: "Paid", cls: "bg-zinc-800 text-zinc-400" },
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

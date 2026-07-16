import { useState, useEffect, useCallback, useMemo } from "react";
import { useToast } from "@/hooks/use-toast";
import {
  FileCode, ExternalLink, History, Search, CircleAlert,
  ChevronDown, ChevronRight, UserCircle2, X, Flame, File,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

/* ─── Types ──────────────────────────────────────────────────────────────── */

type GcodeStatus = "needs_gcode" | "ready_to_test" | "needs_revision" | "verified";

type GcodeItem = {
  sku: string;
  productName: string;
  variantName: string;
  status: GcodeStatus;
  driveLink: string | null;
  fileName: string | null;
  currentVersion: number;
  revisionPurpose: string | null;
  assignedWorkerId: string | null;
  assignedWorkerName: string | null;
  assignedExternalName: string | null;
  demand: number;
  projectStatus: string | null; // status of the linked Projects-page record, if configured
};

type Worker = { id: string; name: string };

type RevisionEntry = {
  id: number;
  versionNumber: number;
  driveLink: string | null;
  fileName: string | null;
  purpose: string;
  createdAt: string;
};

type ProductGroup = {
  productName: string;
  variants: GcodeItem[];
  status: GcodeStatus; // needs_gcode > needs_revision > ready_to_test > verified, worst-first
  totalDemand: number;
  assignee: string | null; // one assignee per product — same person does every variant
  projectStatus: string | null;
};

type StatusFilter = "all" | GcodeStatus;

/* ─── Helpers ────────────────────────────────────────────────────────────── */

function getHeaders(): HeadersInit {
  const role = localStorage.getItem("zedengine_role");
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (role) h["X-Role"] = role;
  return h;
}

const STATUS_LABEL: Record<GcodeStatus, string> = {
  needs_gcode: "Needs G-code",
  ready_to_test: "Ready to Test",
  needs_revision: "Needs Revision",
  verified: "Verified",
};

const STATUS_BADGE: Record<GcodeStatus, string> = {
  needs_gcode: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  ready_to_test: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  needs_revision: "bg-orange-500/15 text-orange-400 border-orange-500/30",
  verified: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
};

// Matches the labels used on the Projects/Overview pages, so "Project: …"
// here means the same thing it does everywhere else in the app.
const PROJECT_STATUS_LABEL: Record<string, string> = {
  available: "Active",
  invited: "Invited",
  claimed: "In Progress",
  needs_review: "Needs Review",
  revisions_requested: "Revisions",
  approved: "Approved",
  complete: "Complete",
  paid: "Paid",
};

function fmt(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  });
}

function rollupStatus(variants: GcodeItem[]): GcodeStatus {
  if (variants.some((v) => v.status === "needs_gcode")) return "needs_gcode";
  if (variants.some((v) => v.status === "needs_revision")) return "needs_revision";
  if (variants.some((v) => v.status === "ready_to_test")) return "ready_to_test";
  return "verified";
}

function assigneeLabel(item: GcodeItem): string | null {
  if (item.assignedWorkerName) return item.assignedWorkerName;
  if (item.assignedExternalName) return `${item.assignedExternalName} (3rd party)`;
  return null;
}

/* ─── Page ───────────────────────────────────────────────────────────────── */

export function AdminFileManagement() {
  const { toast } = useToast();
  const [items, setItems] = useState<GcodeItem[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const [linkTarget, setLinkTarget] = useState<GcodeItem | null>(null);
  const [revisionTarget, setRevisionTarget] = useState<GcodeItem | null>(null);
  const [historyTarget, setHistoryTarget] = useState<GcodeItem | null>(null);
  const [historyEntries, setHistoryEntries] = useState<RevisionEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [assignTarget, setAssignTarget] = useState<ProductGroup | null>(null);
  const [assignMode, setAssignMode] = useState<"worker" | "external">("worker");
  const [assignWorkerId, setAssignWorkerId] = useState("");
  const [assignExternalName, setAssignExternalName] = useState("");

  const [linkInput, setLinkInput] = useState("");
  const [purposeInput, setPurposeInput] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchItems = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/gcode-files", { headers: getHeaders() });
      const json = await res.json();
      setItems(json.items ?? []);
      setWorkers(json.workers ?? []);
    } catch {
      toast({ title: "Failed to load file list", variant: "destructive" });
    }
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { fetchItems(); }, [fetchItems]);

  const productGroups = useMemo<ProductGroup[]>(() => {
    const byProduct = new Map<string, GcodeItem[]>();
    for (const item of items) {
      if (!byProduct.has(item.productName)) byProduct.set(item.productName, []);
      byProduct.get(item.productName)!.push(item);
    }
    const groups: ProductGroup[] = [...byProduct.entries()].map(([productName, variants]) => ({
      productName,
      variants,
      status: rollupStatus(variants),
      totalDemand: variants.reduce((s, v) => s + v.demand, 0),
      assignee: assigneeLabel(variants[0]),
      projectStatus: variants[0].projectStatus,
    }));
    return groups.sort((a, b) => b.totalDemand - a.totalDemand);
  }, [items]);

  const counts: Record<StatusFilter, number> = useMemo(() => ({
    all: productGroups.length,
    needs_gcode: productGroups.filter((g) => g.status === "needs_gcode").length,
    ready_to_test: productGroups.filter((g) => g.status === "ready_to_test").length,
    needs_revision: productGroups.filter((g) => g.status === "needs_revision").length,
    verified: productGroups.filter((g) => g.status === "verified").length,
  }), [productGroups]);

  const unassignedProductCount = useMemo(
    () => productGroups.filter((g) => g.status !== "verified" && !g.assignee).length,
    [productGroups],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return productGroups
      .filter((g) => filter === "all" || g.status === filter)
      .filter((g) =>
        !q ||
        g.productName.toLowerCase().includes(q) ||
        g.variants.some((v) => v.sku.toLowerCase().includes(q))
      );
  }, [productGroups, filter, search]);

  const toggleExpanded = (productName: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(productName)) next.delete(productName); else next.add(productName);
      return next;
    });
  };

  const closeDialogs = () => {
    setLinkTarget(null);
    setRevisionTarget(null);
    setAssignTarget(null);
    setLinkInput("");
    setPurposeInput("");
    setAssignWorkerId("");
    setAssignExternalName("");
    setAssignMode("worker");
  };

  // The one function behind the status dropdown — freely sets status in any
  // direction. Moving to "needs_revision" opens a quick optional-purpose
  // dialog first; every other change applies immediately.
  const handleStatusChange = async (item: GcodeItem, status: GcodeStatus) => {
    if (status === "needs_revision") {
      setRevisionTarget(item);
      setPurposeInput("");
      return;
    }
    try {
      const res = await fetch(`/api/admin/gcode-files/${encodeURIComponent(item.sku)}/status`, {
        method: "PATCH",
        headers: getHeaders(),
        body: JSON.stringify({ status, productName: item.productName, variantName: item.variantName }),
      });
      if (!res.ok) throw new Error();
      toast({ title: `Moved to ${STATUS_LABEL[status]}` });
      fetchItems();
    } catch {
      toast({ title: "Failed to update status", variant: "destructive" });
    }
  };

  const handleConfirmRevision = async () => {
    if (!revisionTarget) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/gcode-files/${encodeURIComponent(revisionTarget.sku)}/status`, {
        method: "PATCH",
        headers: getHeaders(),
        body: JSON.stringify({
          status: "needs_revision",
          purpose: purposeInput.trim() || undefined,
          productName: revisionTarget.productName,
          variantName: revisionTarget.variantName,
        }),
      });
      if (!res.ok) throw new Error();
      toast({ title: "Moved to Needs Revision" });
      closeDialogs();
      fetchItems();
    } catch {
      toast({ title: "Failed to update status", variant: "destructive" });
    }
    setSubmitting(false);
  };

  const handleSaveLink = async () => {
    if (!linkTarget || !linkInput.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/gcode-files/${encodeURIComponent(linkTarget.sku)}/link`, {
        method: "PATCH",
        headers: getHeaders(),
        body: JSON.stringify({
          driveLink: linkInput.trim(),
          note: purposeInput.trim() || undefined,
          productName: linkTarget.productName,
          variantName: linkTarget.variantName,
        }),
      });
      if (!res.ok) throw new Error();
      toast({ title: "Link saved" });
      closeDialogs();
      fetchItems();
    } catch {
      toast({ title: "Failed to save link", variant: "destructive" });
    }
    setSubmitting(false);
  };

  const openHistory = async (item: GcodeItem) => {
    setHistoryTarget(item);
    setHistoryLoading(true);
    try {
      const res = await fetch(`/api/admin/gcode-files/${encodeURIComponent(item.sku)}/history`, { headers: getHeaders() });
      const json = await res.json();
      setHistoryEntries(json.history ?? []);
    } catch {
      setHistoryEntries([]);
    }
    setHistoryLoading(false);
  };

  const handleAssign = async () => {
    if (!assignTarget) return;
    if (assignMode === "worker" && !assignWorkerId) return;
    if (assignMode === "external" && !assignExternalName.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/gcode-files/product/${encodeURIComponent(assignTarget.productName)}/assign`, {
        method: "PATCH",
        headers: getHeaders(),
        body: JSON.stringify({
          workerId: assignMode === "worker" ? assignWorkerId : undefined,
          externalName: assignMode === "external" ? assignExternalName.trim() : undefined,
        }),
      });
      if (!res.ok) throw new Error();
      toast({ title: "Assigned" });
      closeDialogs();
      fetchItems();
    } catch {
      toast({ title: "Failed to assign", variant: "destructive" });
    }
    setSubmitting(false);
  };

  const handleUnassign = async (group: ProductGroup) => {
    try {
      const res = await fetch(`/api/admin/gcode-files/product/${encodeURIComponent(group.productName)}/unassign`, {
        method: "PATCH",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error();
      fetchItems();
    } catch {
      toast({ title: "Failed to unassign", variant: "destructive" });
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight">File Management</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Track G-code files, revisions, and assignments for every product.
        </p>
      </div>

      {/* Dashboard */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <StatCard label="Needs G-code" value={counts.needs_gcode} loading={loading} highlight="amber" />
        <StatCard label="Ready to Test" value={counts.ready_to_test} loading={loading} highlight="blue" />
        <StatCard label="Needs Revision" value={counts.needs_revision} loading={loading} highlight="orange" />
        <StatCard label="Verified" value={counts.verified} loading={loading} highlight="emerald" />
      </div>
      {!loading && unassignedProductCount > 0 && (
        <p className="text-xs text-muted-foreground -mt-4 mb-8">
          {unassignedProductCount} unfinished product{unassignedProductCount !== 1 ? "s" : ""} still unassigned.
        </p>
      )}

      {/* Filter tabs + search */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap gap-1.5">
          {([
            ["all", "All"],
            ["needs_gcode", "Needs G-code"],
            ["ready_to_test", "Ready to Test"],
            ["needs_revision", "Needs Revision"],
            ["verified", "Verified"],
          ] as [StatusFilter, string][]).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded-lg text-[13px] font-medium transition-colors ${
                filter === key
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
              }`}
              data-testid={`filter-${key}`}
            >
              {label} <span className="text-muted-foreground/70">{counts[key]}</span>
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input
            placeholder="Search product or SKU…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-9 text-sm"
            data-testid="input-search-files"
          />
        </div>
      </div>

      {loading && (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 rounded-lg bg-card border border-border animate-pulse" />
          ))}
        </div>
      )}

      {!loading && filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <FileCode className="w-10 h-10 text-muted-foreground/40 mb-4" />
          <p className="text-muted-foreground text-sm">No products match this view.</p>
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <div className="border border-border rounded-xl overflow-x-auto">
        <div className="min-w-[960px] divide-y divide-border">
          {filtered.map((group) => {
            const isOpen = expanded.has(group.productName);
            return (
              <div key={group.productName}>
                {/* Product row */}
                <div
                  className="grid items-center gap-3 px-4 py-3 hover:bg-zinc-900/30 transition-colors cursor-pointer"
                  style={{ gridTemplateColumns: "auto auto minmax(0,1fr) auto auto auto auto" }}
                  onClick={() => toggleExpanded(group.productName)}
                  data-testid={`row-product-${group.productName}`}
                >
                  <span />
                  {isOpen ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
                  <span className="font-medium text-foreground/90 truncate">{group.productName}</span>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">{group.variants.length} variant{group.variants.length !== 1 ? "s" : ""}</span>

                  {/* Assignee */}
                  <div onClick={(e) => e.stopPropagation()}>
                    {group.assignee ? (
                      <button
                        onClick={() => handleUnassign(group)}
                        className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-destructive bg-secondary px-2 py-1 rounded-md transition-colors max-w-[140px]"
                        title="Click to unassign"
                        data-testid={`button-unassign-${group.productName}`}
                      >
                        <UserCircle2 className="w-3 h-3 shrink-0" /><span className="truncate">{group.assignee}</span><X className="w-3 h-3 shrink-0" />
                      </button>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs whitespace-nowrap"
                        onClick={() => { setAssignTarget(group); setAssignMode("worker"); }}
                        data-testid={`button-assign-${group.productName}`}
                      >
                        <UserCircle2 className="w-3.5 h-3.5 mr-1" /> Assign
                      </Button>
                    )}
                  </div>

                  <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                    {group.projectStatus ? `Project: ${PROJECT_STATUS_LABEL[group.projectStatus] ?? group.projectStatus}` : ""}
                  </span>

                  <div className="flex items-center gap-1.5 justify-end whitespace-nowrap">
                    {group.totalDemand > 0 && (
                      <span className="flex items-center gap-1 text-xs text-rose-400 shrink-0" title="Committed demand">
                        <Flame className="w-3 h-3" />{group.totalDemand}
                      </span>
                    )}
                    <Badge variant="outline" className={`${STATUS_BADGE[group.status]} shrink-0`}>
                      {STATUS_LABEL[group.status]}
                    </Badge>
                  </div>
                </div>

                {/* Variant sub-rows */}
                {isOpen && (
                  <div className="bg-black/20 divide-y divide-border/60 border-t border-border/60">
                    {group.variants.map((item) => (
                      <div
                        key={item.sku}
                        className="grid items-center gap-3 pl-11 pr-4 py-2.5"
                        style={{ gridTemplateColumns: "auto auto auto auto minmax(0,1fr) auto auto" }}
                        data-testid={`row-variant-${item.sku}`}
                      >
                        <span className="text-sm text-muted-foreground whitespace-nowrap">{item.variantName}</span>
                        <span className="font-mono text-xs text-muted-foreground/80 whitespace-nowrap">{item.sku}</span>
                        <span className="flex items-center gap-1 text-[11px] text-rose-400/80 whitespace-nowrap">
                          {item.demand > 0 && <><Flame className="w-3 h-3" />{item.demand}</>}
                        </span>

                        {/* Status dropdown — freely movable in any direction */}
                        <div onClick={(e) => e.stopPropagation()}>
                          <Select value={item.status} onValueChange={(v) => handleStatusChange(item, v as GcodeStatus)}>
                            <SelectTrigger
                              className={`h-8 text-xs w-[150px] ${STATUS_BADGE[item.status]}`}
                              data-testid={`select-status-${item.sku}`}
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {(Object.keys(STATUS_LABEL) as GcodeStatus[]).map((s) => (
                                <SelectItem key={s} value={s}>{STATUS_LABEL[s]}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {item.status === "needs_revision" && item.revisionPurpose && (
                            <p className="text-[11px] text-muted-foreground truncate mt-0.5 max-w-[150px]" title={item.revisionPurpose}>
                              {item.revisionPurpose}
                            </p>
                          )}
                        </div>

                        <div className="truncate">
                          {item.driveLink ? (
                            <a
                              href={item.driveLink}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
                            >
                              Drive{item.currentVersion > 0 ? ` · v${item.currentVersion}` : ""} <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : item.fileName ? (
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground truncate" title={item.fileName}>
                              <File className="w-3 h-3 shrink-0" />{item.fileName}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground/40">—</span>
                          )}
                        </div>

                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => { setLinkTarget(item); setLinkInput(item.driveLink ?? ""); setPurposeInput(""); }}
                          data-testid={`button-edit-link-${item.sku}`}
                        >
                          {item.driveLink || item.fileName ? "Edit Link" : "Add Link"}
                        </Button>

                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openHistory(item)}
                          data-testid={`button-history-${item.sku}`}
                        >
                          <History className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        </div>
      )}

      {/* Edit/Add link dialog */}
      <Dialog open={!!linkTarget} onOpenChange={(open) => !open && closeDialogs()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{linkTarget?.driveLink || linkTarget?.fileName ? "Edit" : "Add"} Drive link</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {linkTarget?.productName} — {linkTarget?.variantName} ({linkTarget?.sku})
            </p>
            <Input
              placeholder="Google Drive link"
              value={linkInput}
              onChange={(e) => setLinkInput(e.target.value)}
              data-testid="input-link"
            />
            <Input
              placeholder="Note (optional) — e.g. what changed"
              value={purposeInput}
              onChange={(e) => setPurposeInput(e.target.value)}
              data-testid="input-link-note"
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={closeDialogs}>Cancel</Button>
            <Button onClick={handleSaveLink} disabled={submitting || !linkInput.trim()} data-testid="button-confirm-link">
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Needs Revision purpose dialog (optional) */}
      <Dialog open={!!revisionTarget} onOpenChange={(open) => !open && closeDialogs()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Move to Needs Revision</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {revisionTarget?.productName} — {revisionTarget?.variantName} ({revisionTarget?.sku})
            </p>
            <Textarea
              placeholder="Why is this being revised? (optional)"
              value={purposeInput}
              onChange={(e) => setPurposeInput(e.target.value)}
              data-testid="input-revision-purpose"
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={closeDialogs}>Cancel</Button>
            <Button onClick={handleConfirmRevision} disabled={submitting} data-testid="button-confirm-revision">
              Move to Needs Revision
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign dialog (product-level — same person does every variant) */}
      <Dialog open={!!assignTarget} onOpenChange={(open) => !open && closeDialogs()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign {assignTarget?.productName}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Applies to all {assignTarget?.variants.length} variant{assignTarget && assignTarget.variants.length !== 1 ? "s" : ""} of this product.
            </p>
            <div className="flex gap-1.5">
              <Button
                size="sm"
                variant={assignMode === "worker" ? "secondary" : "outline"}
                onClick={() => setAssignMode("worker")}
              >
                On Platform
              </Button>
              <Button
                size="sm"
                variant={assignMode === "external" ? "secondary" : "outline"}
                onClick={() => setAssignMode("external")}
              >
                3rd Party
              </Button>
            </div>
            {assignMode === "worker" ? (
              <Select value={assignWorkerId} onValueChange={setAssignWorkerId}>
                <SelectTrigger data-testid="select-assign-worker">
                  <SelectValue placeholder="Choose a worker" />
                </SelectTrigger>
                <SelectContent>
                  {workers.map((w) => (
                    <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                placeholder="Name of 3rd-party assignee"
                value={assignExternalName}
                onChange={(e) => setAssignExternalName(e.target.value)}
                data-testid="input-assign-external"
              />
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={closeDialogs}>Cancel</Button>
            <Button
              onClick={handleAssign}
              disabled={submitting || (assignMode === "worker" ? !assignWorkerId : !assignExternalName.trim())}
              data-testid="button-confirm-assign"
            >
              Assign
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* History dialog */}
      <Dialog open={!!historyTarget} onOpenChange={(open) => !open && setHistoryTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Version history</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground -mt-2">
            {historyTarget?.productName} — {historyTarget?.variantName} ({historyTarget?.sku})
          </p>
          {historyLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
          {!historyLoading && historyEntries.length === 0 && (
            <p className="text-sm text-muted-foreground">No history yet.</p>
          )}
          {!historyLoading && historyEntries.length > 0 && (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {historyEntries.map((h) => (
                <div key={h.id} className="border border-border rounded-lg px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground/90">v{h.versionNumber}</span>
                    <span className="text-xs text-muted-foreground">{fmt(h.createdAt)}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{h.purpose}</p>
                  {h.driveLink ? (
                    <a
                      href={h.driveLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 mt-1"
                    >
                      Open Drive <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : h.fileName ? (
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground mt-1">
                      <File className="w-3 h-3" />{h.fileName}
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ─── Stat card ──────────────────────────────────────────────────────────── */

function StatCard({ label, value, loading, highlight }: {
  label: string; value: string | number; loading: boolean; highlight?: "amber" | "blue" | "orange" | "emerald";
}) {
  const ring = highlight === "amber" ? "ring-1 ring-amber-500/30"
    : highlight === "blue" ? "ring-1 ring-blue-500/30"
    : highlight === "orange" ? "ring-1 ring-orange-500/30"
    : highlight === "emerald" ? "ring-1 ring-emerald-500/30"
    : "";
  const text = highlight === "amber" ? "text-amber-400"
    : highlight === "blue" ? "text-blue-400"
    : highlight === "orange" ? "text-orange-400"
    : highlight === "emerald" ? "text-emerald-400"
    : "";

  return (
    <div className={`rounded-2xl p-5 bg-zinc-900 ${ring}`}>
      <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider mb-2">{label}</p>
      {loading ? (
        <div className="h-8 w-20 bg-zinc-800 rounded animate-pulse" />
      ) : (
        <p className={`text-2xl font-semibold ${text}`}>{value}</p>
      )}
    </div>
  );
}

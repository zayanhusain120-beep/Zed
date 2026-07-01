import { useState, useEffect, useCallback } from "react";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { Settings, UserPlus, CheckCheck, ExternalLink, Trash2, ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

/* ─── Types ──────────────────────────────────────────────────────────────── */

type Worker = { id: string; name: string; email: string };
type SheetRow = {
  product_name: string; Payout: number; Tags?: string; variants?: string;
  image_url_1?: string; image_url_2?: string; image_url_3?: string;
  image_url_4?: string; image_url_5?: string; hero_image_number?: number;
  "Date Created"?: string;
};
type DbProject = {
  id: number; title: string; status: string; price: number;
  claimedByName: string | null; claimedBy: string | null;
  referenceImages?: string[]; coverImage?: string | null;
  createdAt?: string;
};
type BoardData = { unconfiguredRows: SheetRow[]; projects: DbProject[]; workers: Worker[] };
type StatusFilter = "all" | "unconfigured" | "active" | "in_progress" | "completed";
type DbStatus = "active" | "in_progress" | "completed";

/* ─── Helpers ────────────────────────────────────────────────────────────── */

function getHeaders(): HeadersInit {
  const role = localStorage.getItem("zedengine_role");
  const h: Record<string, string> = {};
  if (role) h["X-Role"] = role;
  return h;
}

function getDbStatus(p: DbProject): DbStatus {
  if (p.status === "available") return "active";
  if (p.status === "claimed") return "in_progress";
  return "completed";
}

function getSheetHeroImage(row: SheetRow): string | null {
  const n = row.hero_image_number;
  const key = n ? (`image_url_${n}` as keyof SheetRow) : "image_url_1";
  return (row[key] as string) || row.image_url_1 || null;
}

function getProjectHeroImage(project: DbProject): string | null {
  return project.coverImage || project.referenceImages?.[0] || null;
}

function daysSince(dateStr: string | undefined): string | undefined {
  if (!dateStr) return undefined;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return undefined;
  const days = Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
  return days === 0 ? "New today" : `${days}d ago`;
}

/* ─── Status badge overlay ───────────────────────────────────────────────── */

function StatusChip({ status }: { status: "unconfigured" | DbStatus }) {
  const cfg = {
    unconfigured: { dot: "bg-amber-400", label: "Unconfigured", border: "border-amber-500/40", text: "text-amber-300" },
    active:       { dot: "bg-blue-400",  label: "Active",        border: "border-blue-500/40",  text: "text-blue-300"  },
    in_progress:  { dot: "bg-orange-400",label: "In Progress",   border: "border-orange-500/40",text: "text-orange-300"},
    completed:    { dot: "bg-emerald-400",label: "Completed",    border: "border-emerald-500/40",text: "text-emerald-300"},
  }[status];

  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-black/60 backdrop-blur-sm border ${cfg.border} ${cfg.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

/* ─── Media card ─────────────────────────────────────────────────────────── */

function ProjectCard({
  heroImage,
  name,
  status,
  daysAgo,
  href,
  publicHref,
  onActionClick,
  actionLabel,
  actionIcon,
  onDelete,
  selected,
  onToggleSelect,
  selectionActive,
}: {
  heroImage: string | null;
  name: string;
  status: "unconfigured" | DbStatus;
  daysAgo?: string;
  href: string;
  publicHref?: string;
  onActionClick?: (e: React.MouseEvent) => void;
  actionLabel?: string;
  actionIcon?: React.ReactNode;
  onDelete?: () => void;
  selected?: boolean;
  onToggleSelect?: () => void;
  selectionActive?: boolean;
}) {
  return (
    <div className={`group space-y-2 ${selected ? "opacity-100" : ""}`}>
      <div className="relative">
        <Link href={selectionActive ? "#" : href}>
          <div
            onClick={selectionActive && onToggleSelect ? (e) => { e.preventDefault(); onToggleSelect(); } : undefined}
            className={`aspect-[4/5] rounded-2xl overflow-hidden bg-zinc-900 relative cursor-pointer ring-2 transition-all ${selected ? "ring-foreground" : "ring-transparent"}`}
          >
            {heroImage ? (
              <img
                src={heroImage}
                alt={name}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            ) : (
              <PlaceholderIcon />
            )}
            {/* Status chip */}
            <div className="absolute top-2.5 left-2.5">
              <StatusChip status={status} />
            </div>
            {/* Selected ring indicator */}
            {selectionActive && selected && (
              <div className="absolute inset-0 ring-2 ring-inset ring-foreground rounded-2xl pointer-events-none" />
            )}
            {/* Public link button (top-right) */}
            {publicHref && !selectionActive && (
              <a
                href={publicHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={e => e.stopPropagation()}
                className="absolute top-2.5 right-2.5 w-7 h-7 rounded-lg bg-black/60 backdrop-blur-sm border border-white/15 flex items-center justify-center text-white/70 hover:text-white hover:bg-black/80 transition-colors opacity-0 group-hover:opacity-100"
                title="Open public link"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            {/* Action button on hover */}
            {onActionClick && actionLabel && !selectionActive && (
              <div className="absolute inset-x-0 bottom-0 p-3 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={onActionClick}
                  className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-black/70 backdrop-blur-sm text-xs font-semibold text-white border border-white/20 hover:bg-black/90 transition-colors"
                >
                  {actionIcon}
                  {actionLabel}
                </button>
              </div>
            )}
          </div>
        </Link>
      </div>
      <div className="px-0.5 space-y-1.5">
        <p className="text-[13px] font-medium leading-snug line-clamp-2">{name}</p>
        {daysAgo && <p className="text-[11px] text-muted-foreground">{daysAgo}</p>}
        {onDelete && (
          <button
            onClick={e => { e.stopPropagation(); e.preventDefault(); onDelete(); }}
            className="w-6 h-6 rounded-md flex items-center justify-center text-muted-foreground/40 hover:text-destructive hover:bg-secondary transition-colors"
            title="Delete project"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        )}
      </div>
    </div>
  );
}

function PlaceholderIcon() {
  return (
    <div className="w-full h-full flex items-center justify-center">
      <svg className="w-10 h-10 text-zinc-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <path d="M21 15l-5-5L5 21" />
      </svg>
    </div>
  );
}

/* ─── Main page ──────────────────────────────────────────────────────────── */

export function AdminProjectsBoard() {
  const { toast } = useToast();
  const [data, setData] = useState<BoardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [assignProject, setAssignProject] = useState<DbProject | null>(null);
  const [assignMode, setAssignMode] = useState<"worker" | "custom">("worker");
  const [selectedWorkerId, setSelectedWorkerId] = useState("");
  const [customName, setCustomName] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [completing, setCompleting] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [selectionMode, setSelectionMode] = useState(false);
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");

  const toggleSelect = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const clearSelection = () => { setSelectedIds(new Set()); setSelectionMode(false); };

  const fetchBoard = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/projects-board", { headers: getHeaders() });
      const json = await res.json();
      setData(json);
    } catch { /* silent */ }
    setLoading(false);
  }, []);

  useEffect(() => { fetchBoard(); }, [fetchBoard]);

  type UnconfigItem = { kind: "unconfigured"; row: SheetRow };
  type DbItem = { kind: "db"; project: DbProject; dbStatus: DbStatus };
  const allItems: Array<UnconfigItem | DbItem> = [
    ...(data?.unconfiguredRows ?? []).map(row => ({ kind: "unconfigured" as const, row })),
    ...(data?.projects ?? []).map(project => ({ kind: "db" as const, project, dbStatus: getDbStatus(project) })),
  ];

  const getItemDate = (item: UnconfigItem | DbItem): number => {
    const str = item.kind === "unconfigured" ? item.row["Date Created"] : item.project.createdAt;
    if (!str) return 0;
    const t = new Date(str).getTime();
    return isNaN(t) ? 0 : t;
  };

  const filtered = (filter === "all" ? allItems : allItems.filter(item =>
    item.kind === "unconfigured" ? filter === "unconfigured" : item.dbStatus === filter
  )).slice().sort((a, b) =>
    sortOrder === "newest" ? getItemDate(b) - getItemDate(a) : getItemDate(a) - getItemDate(b)
  );

  const counts: Record<StatusFilter, number> = {
    all:          allItems.length,
    unconfigured: allItems.filter(i => i.kind === "unconfigured").length,
    active:       allItems.filter(i => i.kind === "db" && i.dbStatus === "active").length,
    in_progress:  allItems.filter(i => i.kind === "db" && i.dbStatus === "in_progress").length,
    completed:    allItems.filter(i => i.kind === "db" && i.dbStatus === "completed").length,
  };

  const handleAssign = async () => {
    if (!assignProject) return;
    setAssigning(true);
    try {
      const body = assignMode === "worker" ? { workerId: selectedWorkerId } : { customName: customName.trim() };
      const res = await fetch(`/api/admin/projects/${assignProject.id}/assign`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...getHeaders() },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Worker assigned" });
      setAssignProject(null);
      fetchBoard();
    } catch {
      toast({ title: "Error assigning worker", variant: "destructive" });
    }
    setAssigning(false);
  };

  const handleDeleteProject = async (projectId: number) => {
    if (!confirm("Delete this project permanently?")) return;
    try {
      const res = await fetch(`/api/admin/projects/${projectId}`, {
        method: "DELETE", headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Project deleted" });
      fetchBoard();
    } catch {
      toast({ title: "Error deleting project", variant: "destructive" });
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`Delete ${selectedIds.size} project${selectedIds.size > 1 ? "s" : ""} permanently?`)) return;
    const ids = Array.from(selectedIds);
    let failed = 0;
    await Promise.all(ids.map(async (id) => {
      try {
        const res = await fetch(`/api/admin/projects/${id}`, { method: "DELETE", headers: getHeaders() });
        if (!res.ok) failed++;
      } catch { failed++; }
    }));
    clearSelection();
    fetchBoard();
    if (failed > 0) toast({ title: `${failed} deletion${failed > 1 ? "s" : ""} failed`, variant: "destructive" });
    else toast({ title: `${ids.length} project${ids.length > 1 ? "s" : ""} deleted` });
  };

  const handleComplete = async (projectId: number) => {
    setCompleting(projectId);
    try {
      const res = await fetch(`/api/admin/projects/${projectId}/complete-project`, {
        method: "PATCH", headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Project marked complete" });
      fetchBoard();
    } catch {
      toast({ title: "Error", variant: "destructive" });
    }
    setCompleting(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-5 h-5 rounded-full border-2 border-foreground/20 border-t-foreground animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-7 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Projects</h1>
          <p className="text-sm text-muted-foreground mt-1">Your 3D modeling pipeline</p>
        </div>
        <div className="flex flex-col items-end gap-2 shrink-0">
          {selectionMode ? (
            <div className="flex items-center gap-2">
              <button
                onClick={clearSelection}
                className="px-3 py-1.5 rounded-lg text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                Cancel
              </button>
              {selectedIds.size > 0 && (
                <button
                  onClick={handleDeleteSelected}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium bg-destructive/10 text-destructive border border-destructive/20 hover:bg-destructive/20 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete {selectedIds.size}
                </button>
              )}
            </div>
          ) : (
            <button
              onClick={() => setSelectionMode(true)}
              className="px-3 py-1.5 rounded-lg text-sm font-medium text-muted-foreground border border-border hover:text-foreground hover:bg-secondary/60 transition-colors"
            >
              Select
            </button>
          )}
        </div>
      </div>

      {/* Filter tabs + sort */}
      <div className="flex items-center justify-between gap-4 mb-7">
        <div className="flex items-center gap-1 flex-wrap">
          {(["all", "unconfigured", "active", "in_progress", "completed"] as StatusFilter[]).map(f => (
            <button
              key={f}
              onClick={() => { setFilter(f); clearSelection(); }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                filter === f ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
              }`}
            >
              {f === "unconfigured" && counts.unconfigured > 0 && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
              )}
              <span className="capitalize">{f.replace("_", " ")}</span>
              <span className="opacity-50 text-xs">{counts[f]}</span>
            </button>
          ))}
        </div>
        <button
          onClick={() => setSortOrder(s => s === "newest" ? "oldest" : "newest")}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors shrink-0"
          title="Toggle sort order"
        >
          <ArrowUpDown className="w-3.5 h-3.5" />
          {sortOrder === "newest" ? "Newest" : "Oldest"}
        </button>
      </div>

      {/* Card grid */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground text-sm">No projects in this category</div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
          {filtered.map((item, i) => {
            if (item.kind === "unconfigured") {
              const { row } = item;
              return (
                <ProjectCard
                  key={`unc-${row.product_name}-${i}`}
                  heroImage={getSheetHeroImage(row)}
                  name={row.product_name}
                  status="unconfigured"
                  daysAgo={daysSince(row["Date Created"])}
                  href={`/admin/catalog/${encodeURIComponent(row.product_name)}/configure`}
                  actionLabel="Configure"
                  actionIcon={<Settings className="w-3 h-3" />}
                />
              );
            }

            const { project, dbStatus } = item;
            return (
              <ProjectCard
                key={`db-${project.id}`}
                heroImage={getProjectHeroImage(project)}
                name={project.title}
                status={dbStatus}
                daysAgo={daysSince(project.createdAt)}
                href={`/admin/projects/${project.id}`}
                publicHref={dbStatus === "active" ? `/p/${project.id}` : undefined}
                onDelete={selectionMode ? undefined : () => handleDeleteProject(project.id)}
                selected={selectedIds.has(project.id)}
                onToggleSelect={() => toggleSelect(project.id)}
                selectionActive={selectionMode}
                onActionClick={
                  dbStatus === "active"
                    ? (e) => {
                        e.preventDefault();
                        setAssignProject(project);
                        setAssignMode("worker");
                        setSelectedWorkerId("");
                        setCustomName("");
                      }
                    : dbStatus === "in_progress"
                    ? (e) => { e.preventDefault(); handleComplete(project.id); }
                    : undefined
                }
                actionLabel={
                  dbStatus === "active" ? "Assign Worker"
                  : dbStatus === "in_progress" ? (completing === project.id ? "…" : "Mark Complete")
                  : undefined
                }
                actionIcon={
                  dbStatus === "active" ? <UserPlus className="w-3 h-3" />
                  : dbStatus === "in_progress" ? <CheckCheck className="w-3 h-3" />
                  : undefined
                }
              />
            );
          })}
        </div>
      )}

      {/* Assign Dialog */}
      <Dialog open={!!assignProject} onOpenChange={open => !open && setAssignProject(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Assign Worker</DialogTitle>
          </DialogHeader>
          <div className="py-1 space-y-4">
            <p className="text-sm text-muted-foreground truncate">{assignProject?.title}</p>
            <div className="flex gap-2">
              {(["worker", "custom"] as const).map(m => (
                <button
                  key={m}
                  onClick={() => setAssignMode(m)}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors border ${
                    assignMode === m ? "border-foreground/30 bg-secondary text-foreground" : "border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {m === "worker" ? "Registered Worker" : "Custom Name"}
                </button>
              ))}
            </div>
            {assignMode === "worker" ? (
              <Select value={selectedWorkerId} onValueChange={setSelectedWorkerId}>
                <SelectTrigger><SelectValue placeholder="Select a worker…" /></SelectTrigger>
                <SelectContent>
                  {(data?.workers ?? []).map(w => (
                    <SelectItem key={w.id} value={w.id}>{w.name} — {w.email}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                placeholder="Enter a name for tracking…"
                value={customName}
                onChange={e => setCustomName(e.target.value)}
                onKeyDown={e => e.key === "Enter" && customName.trim() && handleAssign()}
              />
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setAssignProject(null)}>Cancel</Button>
            <Button
              onClick={handleAssign}
              disabled={assigning || (assignMode === "worker" ? !selectedWorkerId : !customName.trim())}
            >
              {assigning ? "Assigning…" : "Assign"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

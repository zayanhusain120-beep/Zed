import { useState, useEffect, useCallback } from "react";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import {
  ExternalLink, Copy, UserPlus, CheckCheck, Settings,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

type Worker = { id: string; name: string; email: string };
type SheetRow = { product_name: string; Payout: number; Tags?: string; variants?: string };
type DbProject = {
  id: number; title: string; status: string; price: number;
  claimedByName: string | null; claimedBy: string | null;
};
type BoardData = { unconfiguredRows: SheetRow[]; projects: DbProject[]; workers: Worker[] };
type StatusFilter = "all" | "unconfigured" | "active" | "in_progress" | "completed";
type DbStatus = "active" | "in_progress" | "completed";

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

/* ─── Status badge ─────────────────────────────────────────────────────────── */

function StatusPill({ status }: { status: "unconfigured" | DbStatus }) {
  const cfg = {
    unconfigured: { dot: "bg-amber-400", label: "Unconfigured", text: "text-amber-400" },
    active:        { dot: "bg-blue-400",  label: "Active",        text: "text-blue-400"  },
    in_progress:   { dot: "bg-orange-400",label: "In Progress",   text: "text-orange-400"},
    completed:     { dot: "bg-emerald-400",label: "Completed",    text: "text-emerald-400"},
  }[status];

  return (
    <div className={`flex items-center gap-1.5 shrink-0 ${cfg.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dot}`} />
      <span className="text-xs font-medium whitespace-nowrap">{cfg.label}</span>
    </div>
  );
}

/* ─── Column header ────────────────────────────────────────────────────────── */

function ColHead({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={`text-[11px] font-semibold uppercase tracking-wider text-muted-foreground ${className}`}>
      {children}
    </span>
  );
}

/* ─── Main page ────────────────────────────────────────────────────────────── */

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

  const fetchBoard = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/projects-board", { headers: getHeaders() });
      const json = await res.json();
      setData(json);
    } catch { /* silent */ }
    setLoading(false);
  }, []);

  useEffect(() => { fetchBoard(); }, [fetchBoard]);

  /* Combined + sorted items */
  type UnconfigItem = { kind: "unconfigured"; row: SheetRow };
  type DbItem       = { kind: "db"; project: DbProject; dbStatus: DbStatus };
  const allItems: Array<UnconfigItem | DbItem> = [
    ...(data?.unconfiguredRows ?? []).map(row => ({ kind: "unconfigured" as const, row })),
    ...(data?.projects ?? []).map(project => ({ kind: "db" as const, project, dbStatus: getDbStatus(project) })),
  ];

  const filtered = filter === "all" ? allItems : allItems.filter(item =>
    item.kind === "unconfigured" ? filter === "unconfigured" : item.dbStatus === filter
  );

  const counts: Record<StatusFilter, number> = {
    all:           allItems.length,
    unconfigured:  allItems.filter(i => i.kind === "unconfigured").length,
    active:        allItems.filter(i => i.kind === "db" && i.dbStatus === "active").length,
    in_progress:   allItems.filter(i => i.kind === "db" && i.dbStatus === "in_progress").length,
    completed:     allItems.filter(i => i.kind === "db" && i.dbStatus === "completed").length,
  };

  /* Actions */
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

  const handleComplete = async (projectId: number) => {
    setCompleting(projectId);
    try {
      const res = await fetch(`/api/admin/projects/${projectId}/complete-project`, {
        method: "PATCH",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Project marked complete" });
      fetchBoard();
    } catch {
      toast({ title: "Error", variant: "destructive" });
    }
    setCompleting(null);
  };

  const copyLink = (projectId: number) => {
    const url = `${window.location.origin}/p/${projectId}`;
    navigator.clipboard.writeText(url).then(() =>
      toast({ title: "Public link copied" })
    );
  };

  /* ── Render ── */

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-5 h-5 rounded-full border-2 border-foreground/20 border-t-foreground animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Page header */}
      <div className="mb-7">
        <h1 className="text-2xl font-bold tracking-tight">Projects</h1>
        <p className="text-sm text-muted-foreground mt-1">Manage your 3D modeling project pipeline</p>
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-1 mb-5 flex-wrap">
        {(["all", "unconfigured", "active", "in_progress", "completed"] as StatusFilter[]).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              filter === f
                ? "bg-secondary text-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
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

      {/* Column headers */}
      {filtered.length > 0 && (
        <div className="grid grid-cols-[1fr_120px_60px_120px_180px] gap-4 px-4 mb-2">
          <ColHead>Name</ColHead>
          <ColHead>Status</ColHead>
          <ColHead className="text-right">Pay</ColHead>
          <ColHead className="text-center">Assigned</ColHead>
          <ColHead className="text-right">Actions</ColHead>
        </div>
      )}

      {/* Project rows */}
      <div className="space-y-1.5">
        {filtered.length === 0 && (
          <div className="text-center py-16 text-muted-foreground text-sm">
            No projects in this category
          </div>
        )}

        {filtered.map((item, i) => {
          /* ── Unconfigured sheet row ── */
          if (item.kind === "unconfigured") {
            const { row } = item;
            return (
              <div
                key={`unc-${row.product_name}-${i}`}
                className="grid grid-cols-[1fr_120px_60px_120px_180px] gap-4 items-center px-4 py-3.5 rounded-xl bg-card border border-border"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{row.product_name}</p>
                  {row.Tags && <p className="text-xs text-muted-foreground mt-0.5 truncate">{row.Tags}</p>}
                </div>
                <StatusPill status="unconfigured" />
                <span className="text-sm font-semibold text-right">
                  {row.Payout ? `$${row.Payout}` : "—"}
                </span>
                <span className="text-sm text-muted-foreground text-center">—</span>
                <div className="flex justify-end">
                  <Link href={`/admin/catalog/${encodeURIComponent(row.product_name)}/configure`}>
                    <Button size="sm" variant="outline" className="h-8 text-xs gap-1.5">
                      <Settings className="w-3 h-3" />Configure Brief
                    </Button>
                  </Link>
                </div>
              </div>
            );
          }

          /* ── DB project row ── */
          const { project, dbStatus } = item;
          return (
            <div
              key={`db-${project.id}`}
              className="grid grid-cols-[1fr_120px_60px_120px_180px] gap-4 items-center px-4 py-3.5 rounded-xl bg-card border border-border"
            >
              <div className="min-w-0">
                <Link href={`/admin/projects/${project.id}`}>
                  <p className="text-sm font-medium truncate hover:text-blue-400 transition-colors cursor-pointer">
                    {project.title}
                  </p>
                </Link>
              </div>
              <StatusPill status={dbStatus} />
              <span className="text-sm font-semibold text-right">${project.price}</span>
              <span className="text-sm text-muted-foreground text-center truncate">
                {project.claimedByName ?? "—"}
              </span>
              <div className="flex items-center justify-end gap-1">
                {dbStatus === "active" && (
                  <>
                    <button
                      onClick={() => copyLink(project.id)}
                      title="Copy public link"
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <a
                      href={`/p/${project.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open public link"
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs gap-1.5"
                      onClick={() => {
                        setAssignProject(project);
                        setAssignMode("worker");
                        setSelectedWorkerId("");
                        setCustomName("");
                      }}
                    >
                      <UserPlus className="w-3 h-3" />Assign
                    </Button>
                  </>
                )}
                {dbStatus === "in_progress" && (
                  <>
                    <Link href={`/admin/projects/${project.id}`}>
                      <Button size="sm" variant="ghost" className="h-8 text-xs">View</Button>
                    </Link>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs gap-1.5 border-emerald-800/50 text-emerald-400 hover:bg-emerald-900/20 hover:border-emerald-700"
                      onClick={() => handleComplete(project.id)}
                      disabled={completing === project.id}
                    >
                      <CheckCheck className="w-3 h-3" />
                      {completing === project.id ? "…" : "Complete"}
                    </Button>
                  </>
                )}
                {dbStatus === "completed" && (
                  <Link href={`/admin/projects/${project.id}`}>
                    <Button size="sm" variant="ghost" className="h-8 text-xs">View</Button>
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Unconfigured info banner */}
      {counts.unconfigured > 0 && filter === "all" && (
        <div className="mt-6 flex items-start gap-3 px-4 py-3 rounded-xl bg-amber-950/20 border border-amber-800/30">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <p className="text-sm text-amber-300/80 leading-relaxed">
            <span className="font-semibold text-amber-300">{counts.unconfigured} project{counts.unconfigured !== 1 ? "s" : ""}</span> from the Google Sheet {counts.unconfigured !== 1 ? "are" : "is"} not yet configured. Click <strong>Configure Brief</strong> to set up the template and publish.
          </p>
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

            {/* Mode toggle */}
            <div className="flex gap-2">
              {(["worker", "custom"] as const).map(m => (
                <button
                  key={m}
                  onClick={() => setAssignMode(m)}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors border ${
                    assignMode === m
                      ? "border-foreground/30 bg-secondary text-foreground"
                      : "border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {m === "worker" ? "Registered Worker" : "Custom Name"}
                </button>
              ))}
            </div>

            {assignMode === "worker" ? (
              <Select value={selectedWorkerId} onValueChange={setSelectedWorkerId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a worker…" />
                </SelectTrigger>
                <SelectContent>
                  {(data?.workers ?? []).length === 0 && (
                    <SelectItem value="__none__" disabled>No workers available</SelectItem>
                  )}
                  {(data?.workers ?? []).map(w => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name} — <span className="text-muted-foreground">{w.email}</span>
                    </SelectItem>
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

import { useState, useEffect } from "react";
import { Link } from "wouter";
import { useListProjects, getListProjectsQueryKey } from "@workspace/api-client-react";
import { Clock, Briefcase, ChevronRight, Star } from "lucide-react";

/* ─── Helpers ────────────────────────────────────────────────────────────── */
function getWorkerId(): string {
  return localStorage.getItem("zedengine_worker_id") ?? "";
}

const ACTIVE_STATUSES = new Set([
  "claimed", "needs_review", "revisions_requested", "approved", "complete", "paid",
]);

function statusLabel(status: string) {
  switch (status) {
    case "claimed":             return "In Progress";
    case "needs_review":        return "In Review";
    case "revisions_requested": return "Revisions Requested";
    case "approved":            return "Approved";
    case "complete":            return "Complete";
    case "paid":                return "Paid";
    default: return status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }
}

const STATUS_DOT: Record<string, string> = {
  claimed:              "bg-blue-400",
  needs_review:         "bg-amber-400",
  revisions_requested:  "bg-orange-400",
  approved:             "bg-foreground/60",
  complete:             "bg-foreground/60",
  paid:                 "bg-foreground/30",
};

/* ─── Stage pipeline ─────────────────────────────────────────────────────── */
const PIPELINE = [
  { label: "In Progress" },
  { label: "In Review" },
  { label: "Approved" },
  { label: "Paid" },
];

function statusToStageIndex(status: string): number {
  if (status === "claimed")              return 0;
  if (status === "needs_review")         return 1;
  if (status === "revisions_requested")  return 1;
  if (status === "approved" || status === "complete") return 2;
  if (status === "paid")                 return 3;
  return 0;
}

function StagePipeline({ status }: { status: string }) {
  const current = statusToStageIndex(status);
  const isRevisions = status === "revisions_requested";
  return (
    <div className="flex items-center gap-0 mt-3">
      {PIPELINE.map((stage, i) => {
        const done   = i < current;
        const active = i === current;
        return (
          <div key={stage.label} className="flex items-center gap-0 flex-1 min-w-0">
            {i > 0 && (
              <div className={`h-[2px] flex-1 transition-colors ${done || active ? "bg-foreground/35" : "bg-zinc-800"}`} />
            )}
            <div className="flex flex-col items-center shrink-0 gap-1">
              <div className={`w-2.5 h-2.5 rounded-full border-2 transition-all ${
                active && isRevisions
                  ? "bg-orange-400 border-orange-400 ring-2 ring-orange-400/25"
                  : active
                  ? "bg-foreground border-foreground ring-2 ring-foreground/20"
                  : done
                  ? "bg-foreground/50 border-foreground/50"
                  : "bg-transparent border-zinc-700"
              }`} />
              <span className={`text-[9px] font-medium whitespace-nowrap ${
                active && isRevisions ? "text-orange-400" :
                active ? "text-foreground/90" :
                done ? "text-foreground/40" : "text-zinc-700"
              }`}>
                {active && isRevisions ? "Revisions" : stage.label}
              </span>
            </div>
            {i < PIPELINE.length - 1 && (
              <div className={`h-[2px] flex-1 transition-colors ${done ? "bg-foreground/35" : "bg-zinc-800"}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ─── Countdown ──────────────────────────────────────────────────────────── */
function CountdownBadge({ claimedAt, status }: { claimedAt?: string | null; status: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  if (!["claimed", "needs_review", "revisions_requested"].includes(status) || !claimedAt) return null;
  const deadline = new Date(claimedAt).getTime() + 48 * 3600 * 1000;
  const ms = deadline - now;
  let label: string;
  let color: string;
  if (ms <= 0) {
    label = "Overdue"; color = "text-red-400";
  } else {
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    label = h < 24 ? `${h}h ${m}m left` : `${h}h left`;
    color = h < 6 ? "text-red-400" : h < 24 ? "text-amber-400" : "text-zinc-500";
  }

  return (
    <span className={`text-[11px] font-medium flex items-center gap-1 ${color}`}>
      <Clock className="w-3 h-3" />
      {label}
    </span>
  );
}

/* ─── Project row ────────────────────────────────────────────────────────── */
function ProjectRow({ project }: { project: any }) {
  const heroImg = project.coverImage || project.referenceImages?.[0];

  return (
    <Link href={`/projects/${project.id}`}>
      <div className="flex items-stretch hover:bg-secondary/30 transition-colors cursor-pointer border-b border-border last:border-b-0 group">
        {/* Hero image */}
        <div className="w-[96px] shrink-0 bg-zinc-900 overflow-hidden">
          {heroImg ? (
            <img src={heroImg} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-zinc-700 min-h-[100px]">
              <Star className="w-6 h-6" />
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 px-5 py-4">
          <div className="flex items-start justify-between gap-4 mb-0.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT[project.status] ?? "bg-zinc-700"}`} />
              <p className="text-[15px] font-semibold text-foreground truncate">{project.title}</p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <CountdownBadge claimedAt={project.claimedAt} status={project.status} />
              <span className="text-sm font-semibold text-foreground">${Number(project.price).toFixed(0)}</span>
              <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
            </div>
          </div>

          <p className="text-[12px] text-muted-foreground ml-4 mb-1">{statusLabel(project.status)}</p>

          <StagePipeline status={project.status} />
        </div>
      </div>
    </Link>
  );
}

/* ─── Page ───────────────────────────────────────────────────────────────── */
export function WorkerActiveProjectsPage() {
  const workerId = getWorkerId();

  const { data: allProjects, isLoading } = useListProjects(
    {},
    { query: { queryKey: getListProjectsQueryKey(), refetchInterval: 15000 } },
  );

  const activeProjects = (allProjects ?? []).filter(
    (p) => ACTIVE_STATUSES.has(p.status) && p.claimedBy === workerId,
  );

  return (
    <div className="p-8 max-w-3xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">Active Projects</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Projects you are currently working on or have completed.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        {isLoading ? (
          <>
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-stretch border-b border-border last:border-b-0">
                <div className="w-24 bg-zinc-800 animate-pulse min-h-[100px] shrink-0" />
                <div className="flex-1 px-5 py-4 space-y-2">
                  <div className="h-4 bg-zinc-800 rounded animate-pulse w-2/3" />
                  <div className="h-3 bg-zinc-800 rounded animate-pulse w-1/3" />
                  <div className="h-2 bg-zinc-800 rounded animate-pulse w-full mt-4" />
                </div>
              </div>
            ))}
          </>
        ) : activeProjects.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-8">
            <div className="w-12 h-12 rounded-full bg-zinc-800 flex items-center justify-center mb-4">
              <Briefcase className="w-5 h-5 text-zinc-500" />
            </div>
            <p className="text-sm font-medium text-foreground">No active projects right now.</p>
            <p className="text-xs text-muted-foreground mt-1">
              When you accept a project invite, it will appear here.
            </p>
          </div>
        ) : (
          activeProjects.map((p) => <ProjectRow key={p.id} project={p} />)
        )}
      </div>
    </div>
  );
}

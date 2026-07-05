import { useState, useEffect } from "react";
import { Link } from "wouter";
import { useListProjects, getListProjectsQueryKey } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Clock, Briefcase } from "lucide-react";

/* ─── Helpers ────────────────────────────────────────────────────────────── */
function getWorkerId(): string {
  return localStorage.getItem("zedengine_worker_id") ?? "";
}

const ACTIVE_STATUSES = new Set([
  "claimed", "needs_review", "revisions_requested", "approved", "complete", "paid",
]);

const STATUS_BADGE: Record<string, string> = {
  claimed: "border-blue-500/30 text-blue-400",
  needs_review: "border-amber-500/30 text-amber-400",
  revisions_requested: "border-orange-500/30 text-orange-400",
  approved: "border-emerald-500/30 text-emerald-400",
  complete: "border-emerald-500/30 text-emerald-400",
  paid: "border-zinc-600 text-zinc-400",
};

function statusLabel(status: string) {
  if (status === "needs_review") return "In Review";
  return status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/* ─── Countdown ──────────────────────────────────────────────────────────── */
function CountdownCell({
  claimedAt,
  status,
}: {
  claimedAt?: string | null;
  status: string;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  if (status !== "claimed" || !claimedAt) return null;
  const deadline = new Date(claimedAt).getTime() + 48 * 3600 * 1000;
  const ms = deadline - now;
  let label: string;
  let color: string;
  if (ms <= 0) {
    label = "Overdue";
    color = "text-red-400";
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
      <div className="flex items-center gap-4 px-5 py-4 hover:bg-secondary/40 transition-colors cursor-pointer border-b border-border last:border-b-0">
        <div className="w-10 h-10 rounded-lg overflow-hidden bg-zinc-800 shrink-0">
          {heroImg ? (
            <img src={heroImg} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full bg-zinc-800" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-foreground truncate">{project.title}</p>
          <div className="flex items-center gap-3 mt-0.5 flex-wrap">
            {project.sizeRequirements && (
              <span className="text-xs text-muted-foreground">{project.sizeRequirements}</span>
            )}
            <CountdownCell claimedAt={project.claimedAt} status={project.status} />
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="text-sm font-semibold">${Number(project.price).toFixed(0)}</span>
          <Badge
            variant="outline"
            className={`text-[10px] font-medium uppercase tracking-wide ${STATUS_BADGE[project.status] ?? "border-border"}`}
          >
            {statusLabel(project.status)}
          </Badge>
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
          <div className="space-y-0">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4 border-b border-border last:border-b-0">
                <div className="w-10 h-10 rounded-lg bg-zinc-800 animate-pulse shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-zinc-800 rounded animate-pulse w-2/3" />
                  <div className="h-3 bg-zinc-800 rounded animate-pulse w-1/3" />
                </div>
              </div>
            ))}
          </div>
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

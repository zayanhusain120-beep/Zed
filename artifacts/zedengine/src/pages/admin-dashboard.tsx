import {
  useGetDashboardStats,
  getGetDashboardStatsQueryKey,
  useListProjects,
  getListProjectsQueryKey,
} from "@workspace/api-client-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus } from "lucide-react";

const STATUS_COLOR: Record<string, string> = {
  available: "border-zinc-700 text-zinc-400",
  claimed: "border-blue-700 text-blue-400",
  needs_review: "border-amber-600 text-amber-400",
  revisions_requested: "border-orange-600 text-orange-400",
  approved: "border-emerald-700 text-emerald-400",
  complete: "border-emerald-700 text-emerald-400",
  paid: "border-zinc-700 text-zinc-500",
};

const STATUS_DOT: Record<string, string> = {
  available: "bg-zinc-600",
  claimed: "bg-blue-400",
  needs_review: "bg-amber-400",
  revisions_requested: "bg-orange-400",
  approved: "bg-emerald-400",
  complete: "bg-emerald-400",
  paid: "bg-zinc-500",
};

export function AdminDashboard() {
  const { data: stats, isLoading: isLoadingStats } = useGetDashboardStats({
    query: { enabled: true, queryKey: getGetDashboardStatsQueryKey() },
  });
  const { data: projects, isLoading: isLoadingProjects } = useListProjects(
    {},
    { query: { queryKey: getListProjectsQueryKey({}) } },
  );

  const needsAction = projects?.filter(
    (p) => p.status === "needs_review" || p.status === "revisions_requested",
  );

  return (
    <div className="min-h-full">
      {/* Header */}
      <div className="px-8 pt-10 pb-6 border-b border-border flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {stats?.submittedProjects
              ? `${stats.submittedProjects} submission${stats.submittedProjects !== 1 ? "s" : ""} awaiting review`
              : "All projects up to date"}
          </p>
        </div>
        <Button asChild size="sm" className="gap-2 rounded-xl" data-testid="button-new-project">
          <Link href="/admin/projects/new">
            <Plus className="w-4 h-4" />
            New Project
          </Link>
        </Button>
      </div>

      <div className="p-8 space-y-10">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard
            label="Total Value"
            value={stats?.totalValue ? `$${stats.totalValue.toLocaleString()}` : "$0"}
            loading={isLoadingStats}
          />
          <StatCard
            label="Total Projects"
            value={stats?.totalProjects ?? 0}
            loading={isLoadingStats}
          />
          <StatCard
            label="In Progress"
            value={(stats?.claimedProjects ?? 0) + (stats?.submittedProjects ?? 0)}
            loading={isLoadingStats}
          />
          <StatCard
            label="Needs Review"
            value={stats?.submittedProjects ?? 0}
            loading={isLoadingStats}
            highlight
          />
        </div>

        {/* Needs Action */}
        {needsAction && needsAction.length > 0 && (
          <div>
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">
              Needs Your Action
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {needsAction.map((project) => (
                <ProjectCard key={project.id} project={project} highlight />
              ))}
            </div>
          </div>
        )}

        {/* All Projects */}
        <div>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">
            All Projects
          </h2>
          {isLoadingProjects ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="space-y-3">
                  <div className="aspect-[4/5] rounded-2xl bg-zinc-900 animate-pulse" />
                  <div className="h-4 bg-zinc-800 rounded animate-pulse w-3/4" />
                </div>
              ))}
            </div>
          ) : projects?.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed border-border rounded-2xl">
              <p className="text-muted-foreground text-sm mb-4">No projects yet.</p>
              <Button asChild size="sm" variant="outline">
                <Link href="/admin/projects/new">Create your first project</Link>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
              {projects?.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ProjectCard({ project, highlight = false }: { project: any; highlight?: boolean }) {
  return (
    <Link href={`/admin/projects/${project.id}`}>
      <div className="group cursor-pointer space-y-3" data-testid={`link-admin-project-${project.id}`}>
        {/* Image */}
        <div
          className={`aspect-[4/5] rounded-2xl overflow-hidden bg-zinc-900 relative ${highlight ? "ring-1 ring-amber-500/30" : ""}`}
        >
          {project.coverImage ? (
            <img
              src={project.coverImage}
              alt={project.title}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <svg
                className="w-12 h-12 text-zinc-700"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1}
              >
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="M21 15l-5-5L5 21" />
              </svg>
            </div>
          )}

          {/* Status badge overlay */}
          <div className="absolute top-2.5 left-2.5">
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-black/60 backdrop-blur-sm border ${STATUS_COLOR[project.status] ?? "border-zinc-700 text-zinc-400"}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[project.status] ?? "bg-zinc-500"}`} />
              {project.status}
            </span>
          </div>
        </div>

        {/* Text */}
        <div className="space-y-1 px-0.5">
          <p className="text-[13px] font-medium leading-snug line-clamp-2">{project.title}</p>
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold">${project.price}</span>
            {project.claimedByName ? (
              <span className="text-[11px] text-muted-foreground">{project.claimedByName}</span>
            ) : (
              <span className="text-[11px] text-muted-foreground">
                Due {new Date(project.deadline).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}

function StatCard({
  label,
  value,
  loading,
  highlight = false,
}: {
  label: string;
  value: string | number;
  loading: boolean;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl p-5 bg-zinc-900 ${highlight ? "ring-1 ring-amber-500/30" : ""}`}
    >
      <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider mb-2">{label}</p>
      {loading ? (
        <div className="h-8 w-20 bg-zinc-800 rounded animate-pulse" />
      ) : (
        <p className={`text-2xl font-semibold ${highlight ? "text-amber-400" : ""}`}>{value}</p>
      )}
    </div>
  );
}

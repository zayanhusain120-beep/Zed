import {
  useGetDashboardStats,
  getGetDashboardStatsQueryKey,
  useListProjects,
  getListProjectsQueryKey,
} from "@workspace/api-client-react";
import { Link } from "wouter";
import { AlertCircle, Trash2, RefreshCw } from "lucide-react";
import { useSheetProducts, getHeroImage, getDaysOnMarket, type SheetProduct, SHEET_PRODUCTS_KEY } from "@/lib/use-sheet-products";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

/* ─── Status maps ────────────────────────────────────────────────────────── */

const STATUS_COLOR: Record<string, string> = {
  available:            "border-blue-500/40 text-blue-300",
  invited:              "border-purple-500/40 text-purple-300",
  claimed:              "border-orange-500/40 text-orange-300",
  needs_review:         "border-amber-600 text-amber-400",
  revisions_requested:  "border-orange-600 text-orange-400",
  approved:             "border-emerald-700 text-emerald-400",
  complete:             "border-emerald-700 text-emerald-400",
  paid:                 "border-zinc-700 text-zinc-500",
};
const STATUS_DOT: Record<string, string> = {
  available:            "bg-blue-400",
  invited:              "bg-purple-400",
  claimed:              "bg-orange-400",
  needs_review:         "bg-amber-400",
  revisions_requested:  "bg-orange-400",
  approved:             "bg-emerald-400",
  complete:             "bg-emerald-400",
  paid:                 "bg-zinc-500",
};
const STATUS_LABEL: Record<string, string> = {
  available:            "Active",
  invited:              "Invited",
  claimed:              "In Progress",
  needs_review:         "Needs Review",
  revisions_requested:  "Revisions",
  approved:             "Approved",
  complete:             "Complete",
  paid:                 "Paid",
};

const INVITED_STATUSES    = new Set(["invited"]);
const IN_PROGRESS_STATUSES = new Set(["claimed", "needs_review", "revisions_requested"]);
const CLOSED_STATUSES       = new Set(["approved", "complete", "paid"]);

type DbProject = {
  id: number; title: string; status: string; price: number;
  claimedByName?: string | null;
  referenceImages?: string[];
  coverImage?: string | null;
  createdAt?: string;
};

function getHeaders(): HeadersInit {
  const role = localStorage.getItem("zedengine_role");
  return role ? { "X-Role": role } : {};
}

function daysSince(dateStr: string | undefined): string | undefined {
  if (!dateStr) return undefined;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return undefined;
  const days = Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
  return days === 0 ? "New today" : `${days}d ago`;
}

/* ─── Main page ──────────────────────────────────────────────────────────── */

export function AdminDashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  const { data: stats, isLoading: isLoadingStats } = useGetDashboardStats({
    query: { enabled: true, queryKey: getGetDashboardStatsQueryKey() },
  });
  const { data: projects, isLoading: isLoadingProjects, refetch: refetchProjects } = useListProjects(
    {},
    { query: { queryKey: getListProjectsQueryKey({}) } },
  );
  const { data: sheetProducts, isLoading: isLoadingSheets, refetch: refetchSheets } = useSheetProducts();

  // A product only needs configuration once any of its variants still needs
  // gcode — same rule the Projects page uses. Pulled from the same endpoint
  // rather than recomputed here, so the two pages can't drift out of sync.
  const [unconfiguredNames, setUnconfiguredNames] = useState<Set<string> | null>(null);
  useEffect(() => {
    fetch("/api/admin/projects-board", { headers: getHeaders() })
      .then((res) => res.json())
      .then((json) => setUnconfiguredNames(new Set((json.unconfiguredRows ?? []).map((r: SheetProduct) => r.product_name))))
      .catch(() => setUnconfiguredNames(new Set()));
  }, []);

  const handleRefreshSheets = async () => {
    setRefreshing(true);
    try {
      await fetch("/api/sheets/invalidate-cache", { method: "POST", headers: getHeaders() });
      await queryClient.invalidateQueries({ queryKey: SHEET_PRODUCTS_KEY });
      await refetchSheets();
      toast({ title: "Sheet refreshed — showing latest products" });
    } catch {
      toast({ title: "Failed to refresh sheet", variant: "destructive" });
    }
    setRefreshing(false);
  };

  const isLoading = isLoadingProjects || isLoadingSheets || !unconfiguredNames;

  const handleDeleteProject = async (projectId: number) => {
    if (!confirm("Delete this project permanently?")) return;
    try {
      const res = await fetch(`/api/admin/projects/${projectId}`, {
        method: "DELETE", headers: getHeaders(),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Project deleted" });
      refetchProjects();
    } catch {
      toast({ title: "Error deleting project", variant: "destructive" });
    }
  };

  /* ── Bucket into pipeline groups ── */
  const needsConfigProducts:  SheetProduct[]                               = [];
  const activeSheetProducts:  { product: SheetProduct; db: DbProject }[]  = [];
  const invitedProducts:      { product: SheetProduct; db: DbProject }[]  = [];
  const inProgressProducts:   { product: SheetProduct; db: DbProject }[]  = [];
  const closedProducts:       { product: SheetProduct; db: DbProject }[]  = [];

  sheetProducts?.forEach((product) => {
    const db = projects?.find((p) => p.title === product.product_name) as DbProject | undefined;
    if (!db) {
      // No project configured yet — only show it here if it's actually still
      // waiting on gcode. A product whose gcode is already done doesn't need
      // a project at all, so it's correctly absent from every bucket.
      if (unconfiguredNames?.has(product.product_name)) needsConfigProducts.push(product);
    } else if (db.status === "available") {
      activeSheetProducts.push({ product, db });
    } else if (INVITED_STATUSES.has(db.status)) {
      invitedProducts.push({ product, db });
    } else if (IN_PROGRESS_STATUSES.has(db.status)) {
      inProgressProducts.push({ product, db });
    } else if (CLOSED_STATUSES.has(db.status)) {
      closedProducts.push({ product, db });
    } else {
      needsConfigProducts.push(product);
    }
  });

  /* DB projects with no matching Sheets product (published via template) */
  const orphanDbProjects = ((projects ?? []) as DbProject[]).filter(
    (p) => !sheetProducts?.find((sp) => sp.product_name === p.title)
  );
  const orphanActive     = orphanDbProjects.filter(p => p.status === "available");
  const orphanInvited    = orphanDbProjects.filter(p => INVITED_STATUSES.has(p.status));
  const orphanInProgress = orphanDbProjects.filter(p => IN_PROGRESS_STATUSES.has(p.status));
  const orphanClosed     = orphanDbProjects.filter(p => CLOSED_STATUSES.has(p.status));

  /* Total counts */
  const needsConfigCount = needsConfigProducts.length;
  const activeCount      = activeSheetProducts.length + orphanActive.length;
  const invitedCount     = invitedProducts.length + orphanInvited.length;
  const inProgressCount  = inProgressProducts.length + orphanInProgress.length;
  const completedCount   = closedProducts.length + orphanClosed.length;

  return (
    <div className="min-h-full">
      {/* Header */}
      <div className="px-8 pt-10 pb-6 border-b border-border flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {needsConfigCount > 0
              ? `${needsConfigCount} project${needsConfigCount !== 1 ? "s" : ""} need${needsConfigCount === 1 ? "s" : ""} configuration`
              : stats?.submittedProjects
              ? `${stats.submittedProjects} submission${stats.submittedProjects !== 1 ? "s" : ""} awaiting review`
              : "All projects up to date"}
          </p>
        </div>
        <button
          onClick={handleRefreshSheets}
          disabled={refreshing}
          className="flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground border border-border hover:border-foreground/30 rounded-lg px-3 py-2 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
          {refreshing ? "Refreshing…" : "Refresh Sheet"}
        </button>
      </div>

      <div className="p-8 space-y-10">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="Needs Config"  value={needsConfigCount}  loading={isLoading}  highlight="amber" />
          <StatCard label="Active"        value={activeCount}        loading={isLoading}  highlight="blue"  />
          <StatCard label="In Progress"   value={inProgressCount}    loading={isLoading}                    />
          <StatCard label="Completed"     value={completedCount}     loading={isLoading}                    />
        </div>

        {isLoading ? (
          <SectionSkeleton />
        ) : (
          <>
            {/* ── NEEDS CONFIGURATION (amber) ───────────────────────────── */}
            {needsConfigProducts.length > 0 && (
              <div>
                <div className="flex items-center gap-3 mb-5">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                  <h2 className="text-sm font-semibold text-amber-400 uppercase tracking-wider">Needs Configuration</h2>
                  <span className="text-[11px] font-semibold text-amber-400 bg-amber-400/10 border border-amber-400/20 rounded-full px-2 py-0.5">
                    {needsConfigProducts.length}
                  </span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
                  {needsConfigProducts.map((product, i) => (
                    <CatalogCard key={i} product={product} unconfigured />
                  ))}
                </div>
              </div>
            )}

            {/* ── ACTIVE ───────────────────────────────────────────────── */}
            <Section title="Active" count={activeCount}>
              {activeSheetProducts.map(({ product, db }, i) => (
                <CatalogCard key={i} product={product} dbProject={db} onDelete={() => handleDeleteProject(db.id)} />
              ))}
              {orphanActive.map((p) => (
                <DbOnlyCard key={p.id} project={p} onDelete={() => handleDeleteProject(p.id)} />
              ))}
            </Section>

            {/* ── INVITED ──────────────────────────────────────────────── */}
            <Section title="Invited" count={invitedCount}>
              {invitedProducts.map(({ product, db }, i) => (
                <CatalogCard key={i} product={product} dbProject={db} onDelete={() => handleDeleteProject(db.id)} />
              ))}
              {orphanInvited.map((p) => (
                <DbOnlyCard key={p.id} project={p} onDelete={() => handleDeleteProject(p.id)} />
              ))}
            </Section>

            {/* ── IN PROGRESS ──────────────────────────────────────────── */}
            <Section title="In Progress" count={inProgressCount}>
              {inProgressProducts.map(({ product, db }, i) => (
                <CatalogCard key={i} product={product} dbProject={db} onDelete={() => handleDeleteProject(db.id)} />
              ))}
              {orphanInProgress.map((p) => (
                <DbOnlyCard key={p.id} project={p} onDelete={() => handleDeleteProject(p.id)} />
              ))}
            </Section>

            {/* ── COMPLETED ────────────────────────────────────────────── */}
            <Section title="Completed" count={completedCount}>
              {closedProducts.map(({ product, db }, i) => (
                <CatalogCard key={i} product={product} dbProject={db} onDelete={() => handleDeleteProject(db.id)} />
              ))}
              {orphanClosed.map((p) => (
                <DbOnlyCard key={p.id} project={p} onDelete={() => handleDeleteProject(p.id)} />
              ))}
            </Section>
          </>
        )}
      </div>
    </div>
  );
}

/* ─── Section wrapper ────────────────────────────────────────────────────── */

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  if (count === 0) return null;
  return (
    <div>
      <div className="flex items-center gap-3 mb-5">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">{title}</h2>
        <span className="text-[11px] font-semibold text-muted-foreground bg-zinc-800 rounded-full px-2 py-0.5">{count}</span>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
        {children}
      </div>
    </div>
  );
}

/* ─── Catalog card (Sheets product + optional DB status) ─────────────────── */

function CatalogCard({
  product,
  dbProject,
  unconfigured,
  onDelete,
}: {
  product: SheetProduct;
  dbProject?: DbProject;
  unconfigured?: boolean;
  onDelete?: () => void;
}) {
  const heroImg  = getHeroImage(product);
  const status   = dbProject?.status;
  const key      = encodeURIComponent(product.product_name);
  const imgHref  = unconfigured
    ? `/admin/catalog/${key}/configure`
    : dbProject
    ? `/admin/projects/${dbProject.id}`
    : `/admin/catalog/${key}/configure`;
  const daysAgo   = daysSince(product["Date Created"]);

  return (
    <div className="group space-y-2" data-testid={`catalog-card-${product.product_name}`}>
      <Link href={imgHref}>
        <div className="aspect-[4/5] rounded-2xl overflow-hidden bg-zinc-900 relative cursor-pointer">
          {heroImg ? (
            <img
              src={heroImg}
              alt={product.product_name}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <PlaceholderIcon />
          )}
          <div className="absolute top-2.5 left-2.5">
            {unconfigured ? (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-black/60 backdrop-blur-sm border border-amber-500/40 text-amber-300">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                Unconfigured
              </span>
            ) : status ? (
              <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-black/60 backdrop-blur-sm border ${STATUS_COLOR[status] ?? "border-zinc-700 text-zinc-400"}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[status] ?? "bg-zinc-500"}`} />
                {STATUS_LABEL[status] ?? status.replace("_", " ")}
              </span>
            ) : null}
          </div>
        </div>
      </Link>
      <div className="space-y-1.5 px-0.5">
        <p className="text-[13px] font-medium leading-snug line-clamp-2">{product.product_name}</p>
        {daysAgo && <p className="text-[11px] text-muted-foreground">{daysAgo}</p>}
        <div className="flex items-center gap-1">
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
    </div>
  );
}

/* ─── DB-only card (no Sheets match — template-published projects) ────────── */

function DbOnlyCard({ project, onDelete }: { project: DbProject; onDelete?: () => void }) {
  const status   = project.status;
  const heroImg  = project.coverImage ?? project.referenceImages?.[0] ?? null;
  const daysAgo  = daysSince(project.createdAt);

  return (
    <div className="group space-y-2" data-testid={`link-admin-project-${project.id}`}>
      <Link href={`/admin/projects/${project.id}`}>
        <div className="aspect-[4/5] rounded-2xl overflow-hidden bg-zinc-900 relative cursor-pointer">
          {heroImg ? (
            <img
              src={heroImg}
              alt={project.title}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <PlaceholderIcon />
          )}
          <div className="absolute top-2.5 left-2.5">
            <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-black/60 backdrop-blur-sm border ${STATUS_COLOR[status] ?? "border-zinc-700 text-zinc-400"}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[status] ?? "bg-zinc-500"}`} />
              {STATUS_LABEL[status] ?? status.replace("_", " ")}
            </span>
          </div>
        </div>
      </Link>
      <div className="space-y-1.5 px-0.5">
        <p className="text-[13px] font-medium leading-snug line-clamp-2">{project.title}</p>
        {daysAgo && <p className="text-[11px] text-muted-foreground">{daysAgo}</p>}
        <div className="flex items-center gap-1">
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
    </div>
  );
}

/* ─── Skeleton loader ────────────────────────────────────────────────────── */

function SectionSkeleton() {
  return (
    <div className="space-y-10">
      {[4, 8, 4].map((n, si) => (
        <div key={si}>
          <div className="h-4 bg-zinc-800 rounded w-32 mb-5 animate-pulse" />
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {Array.from({ length: n }).map((_, i) => (
              <div key={i} className="space-y-3">
                <div className="aspect-[4/5] rounded-2xl bg-zinc-900 animate-pulse" />
                <div className="h-4 bg-zinc-800 rounded animate-pulse w-3/4" />
                <div className="h-3 bg-zinc-800 rounded animate-pulse w-1/2" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ─── Shared placeholder icon ────────────────────────────────────────────── */

function PlaceholderIcon() {
  return (
    <div className="w-full h-full flex items-center justify-center">
      <svg className="w-12 h-12 text-zinc-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <path d="M21 15l-5-5L5 21" />
      </svg>
    </div>
  );
}

/* ─── Stat card ──────────────────────────────────────────────────────────── */

function StatCard({ label, value, loading, highlight }: {
  label: string; value: string | number; loading: boolean; highlight?: "amber" | "blue";
}) {
  const ring  = highlight === "amber" ? "ring-1 ring-amber-500/30" : highlight === "blue" ? "ring-1 ring-blue-500/20" : "";
  const text  = highlight === "amber" ? "text-amber-400" : highlight === "blue" ? "text-blue-400" : "";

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

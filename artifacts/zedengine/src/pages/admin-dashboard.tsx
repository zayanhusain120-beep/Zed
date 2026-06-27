import {
  useGetDashboardStats,
  getGetDashboardStatsQueryKey,
  useListProjects,
  getListProjectsQueryKey,
} from "@workspace/api-client-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { useSheetProducts, getHeroImage, type SheetProduct } from "@/lib/use-sheet-products";

/* ─── Status styling ─────────────────────────────────────────────────────── */
const STATUS_COLOR: Record<string, string> = {
  available:            "border-zinc-700 text-zinc-400",
  claimed:              "border-blue-700 text-blue-400",
  needs_review:         "border-amber-600 text-amber-400",
  revisions_requested:  "border-orange-600 text-orange-400",
  approved:             "border-emerald-700 text-emerald-400",
  complete:             "border-emerald-700 text-emerald-400",
  paid:                 "border-zinc-700 text-zinc-500",
};
const STATUS_DOT: Record<string, string> = {
  available:            "bg-zinc-600",
  claimed:              "bg-blue-400",
  needs_review:         "bg-amber-400",
  revisions_requested:  "bg-orange-400",
  approved:             "bg-emerald-400",
  complete:             "bg-emerald-400",
  paid:                 "bg-zinc-500",
};
const STATUS_LABEL: Record<string, string> = {
  claimed:              "In Progress",
  needs_review:         "Needs Review",
  revisions_requested:  "Revisions",
  approved:             "Approved",
  complete:             "Complete",
  paid:                 "Paid",
};

const IN_PROGRESS_STATUSES = new Set(["claimed", "needs_review", "revisions_requested"]);
const CLOSED_STATUSES       = new Set(["approved", "complete", "paid"]);

type DbProject = { id: number; title: string; status: string; price: number; claimedByName?: string | null };

/* ─── Main page ──────────────────────────────────────────────────────────── */
export function AdminDashboard() {
  const { data: stats, isLoading: isLoadingStats } = useGetDashboardStats({
    query: { enabled: true, queryKey: getGetDashboardStatsQueryKey() },
  });
  const { data: projects, isLoading: isLoadingProjects } = useListProjects(
    {},
    { query: { queryKey: getListProjectsQueryKey({}) } },
  );
  const { data: sheetProducts, isLoading: isLoadingSheets } = useSheetProducts();

  const isLoading = isLoadingProjects || isLoadingSheets;

  /* ── Bucket products into three groups ── */
  const openProducts:       SheetProduct[]                                   = [];
  const inProgressProducts: { product: SheetProduct; db: DbProject }[]      = [];
  const closedProducts:     { product: SheetProduct; db: DbProject }[]      = [];

  sheetProducts?.forEach((product) => {
    const db = projects?.find((p) => p.title === product.product_name) as DbProject | undefined;
    if (!db || db.status === "available") {
      openProducts.push(product);
    } else if (IN_PROGRESS_STATUSES.has(db.status)) {
      inProgressProducts.push({ product, db });
    } else if (CLOSED_STATUSES.has(db.status)) {
      closedProducts.push({ product, db });
    } else {
      openProducts.push(product);
    }
  });

  /* DB projects that have no matching Sheets product (legacy manual projects) */
  const orphanDbProjects = (projects ?? []).filter(
    (p) => !sheetProducts?.find((sp) => sp.product_name === p.title)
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
      </div>

      <div className="p-8 space-y-10">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="Total Value"   value={stats?.totalValue ? `$${stats.totalValue.toLocaleString()}` : "$0"} loading={isLoadingStats} />
          <StatCard label="Total Projects" value={stats?.totalProjects ?? 0}                                         loading={isLoadingStats} />
          <StatCard label="In Progress"   value={(stats?.claimedProjects ?? 0) + (stats?.submittedProjects ?? 0)}   loading={isLoadingStats} />
          <StatCard label="Needs Review"  value={stats?.submittedProjects ?? 0}                                      loading={isLoadingStats} highlight />
        </div>

        {isLoading ? (
          <SectionSkeleton />
        ) : (
          <>
            {/* ── IN PROGRESS ─────────────────────────────────────────────── */}
            <Section title="In Progress" count={inProgressProducts.length + orphanDbProjects.filter(p => IN_PROGRESS_STATUSES.has(p.status)).length}>
              {inProgressProducts.map(({ product, db }, i) => (
                <CatalogCard key={i} product={product} dbProject={db} />
              ))}
              {orphanDbProjects.filter(p => IN_PROGRESS_STATUSES.has(p.status)).map((p) => (
                <DbOnlyCard key={p.id} project={p} />
              ))}
            </Section>

            {/* ── OPEN ────────────────────────────────────────────────────── */}
            <Section title="Open" count={openProducts.length}>
              {openProducts.map((product, i) => (
                <CatalogCard key={i} product={product} />
              ))}
            </Section>

            {/* ── CLOSED ──────────────────────────────────────────────────── */}
            <Section title="Closed" count={closedProducts.length + orphanDbProjects.filter(p => CLOSED_STATUSES.has(p.status)).length}>
              {closedProducts.map(({ product, db }, i) => (
                <CatalogCard key={i} product={product} dbProject={db} />
              ))}
              {orphanDbProjects.filter(p => CLOSED_STATUSES.has(p.status)).map((p) => (
                <DbOnlyCard key={p.id} project={p} />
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
}: {
  product: SheetProduct;
  dbProject?: DbProject;
}) {
  const heroImg = getHeroImage(product);
  const status  = dbProject?.status;
  const key     = encodeURIComponent(product.product_name);
  const href    = dbProject ? `/admin/projects/${dbProject.id}` : `/admin/catalog/${key}`;

  return (
    <Link href={href}>
      <div className="group cursor-pointer space-y-3" data-testid={`catalog-card-${product.product_name}`}>
        <div className="aspect-[4/5] rounded-2xl overflow-hidden bg-zinc-900 relative">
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
            {status && dbProject?.claimedByName ? (
              <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-black/60 backdrop-blur-sm border ${STATUS_COLOR[status] ?? "border-zinc-700 text-zinc-400"}`}>
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_DOT[status] ?? "bg-zinc-500"}`} />
                <span className="truncate max-w-[96px]">{dbProject.claimedByName}</span>
              </span>
            ) : status ? (
              <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-black/60 backdrop-blur-sm border ${STATUS_COLOR[status] ?? "border-zinc-700 text-zinc-400"}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[status] ?? "bg-zinc-500"}`} />
                {STATUS_LABEL[status] ?? status.replace("_", " ")}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-black/60 backdrop-blur-sm border border-zinc-700 text-zinc-400">
                <span className="w-1.5 h-1.5 rounded-full bg-zinc-600" />
                Open
              </span>
            )}
          </div>
        </div>
        <div className="space-y-1 px-0.5">
          <p className="text-[13px] font-medium leading-snug line-clamp-2">{product.product_name}</p>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground truncate">
              {dbProject?.claimedByName ?? product.variants}
            </span>
            <span className="text-[13px] font-semibold shrink-0">${product.Payout}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

/* ─── DB-only card (no Sheets match — legacy manual projects) ────────────── */
function DbOnlyCard({ project }: { project: DbProject }) {
  const status = project.status;
  return (
    <Link href={`/admin/projects/${project.id}`}>
      <div className="group cursor-pointer space-y-3" data-testid={`link-admin-project-${project.id}`}>
        <div className="aspect-[4/5] rounded-2xl overflow-hidden bg-zinc-900 relative">
          <PlaceholderIcon />
          <div className="absolute top-2.5 left-2.5">
            {project.claimedByName ? (
              <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-black/60 backdrop-blur-sm border ${STATUS_COLOR[status] ?? "border-zinc-700 text-zinc-400"}`}>
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_DOT[status] ?? "bg-zinc-500"}`} />
                <span className="truncate max-w-[96px]">{project.claimedByName}</span>
              </span>
            ) : (
              <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-black/60 backdrop-blur-sm border ${STATUS_COLOR[status] ?? "border-zinc-700 text-zinc-400"}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[status] ?? "bg-zinc-500"}`} />
                {STATUS_LABEL[status] ?? status.replace("_", " ")}
              </span>
            )}
          </div>
        </div>
        <div className="space-y-1 px-0.5">
          <p className="text-[13px] font-medium leading-snug line-clamp-2">{project.title}</p>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground truncate">{project.claimedByName ?? ""}</span>
            <span className="text-[13px] font-semibold shrink-0">${project.price}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

/* ─── Skeleton loader ────────────────────────────────────────────────────── */
function SectionSkeleton() {
  return (
    <div className="space-y-10">
      {[8, 4].map((n, si) => (
        <div key={si}>
          <div className="h-4 bg-zinc-800 rounded w-24 mb-5 animate-pulse" />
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
function StatCard({ label, value, loading, highlight = false }: {
  label: string; value: string | number; loading: boolean; highlight?: boolean;
}) {
  return (
    <div className={`rounded-2xl p-5 bg-zinc-900 ${highlight ? "ring-1 ring-amber-500/30" : ""}`}>
      <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider mb-2">{label}</p>
      {loading ? (
        <div className="h-8 w-20 bg-zinc-800 rounded animate-pulse" />
      ) : (
        <p className={`text-2xl font-semibold ${highlight ? "text-amber-400" : ""}`}>{value}</p>
      )}
    </div>
  );
}

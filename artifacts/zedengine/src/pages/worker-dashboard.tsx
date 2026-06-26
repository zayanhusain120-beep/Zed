import { useState } from "react";
import { Link } from "wouter";
import { useListProjects, getListProjectsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { useSheetProducts, getHeroImage, type SheetProduct } from "@/lib/use-sheet-products";

/* ─── Tabs ──────────────────────────────────────────────────────────────────── */
type Tab = "available" | "my-projects";

/* ─── Helpers ────────────────────────────────────────────────────────────────── */
const STATUS_BADGE: Record<string, string> = {
  claimed: "border-blue-500/30 text-blue-400",
  needs_review: "border-amber-500/30 text-amber-400",
  revisions_requested: "border-orange-500/30 text-orange-400",
  approved: "border-emerald-500/30 text-emerald-400",
  complete: "border-emerald-500/30 text-emerald-400",
  paid: "border-zinc-600 text-zinc-400",
};

function encodeProductKey(product: SheetProduct) {
  return encodeURIComponent(product.product_name);
}

/* ─── Available Products (from Sheets) ─────────────────────────────────────── */
function AvailableTab() {
  const { data: products, isLoading, isError } = useSheetProducts();
  const { data: dbProjects } = useListProjects(
    {},
    { query: { queryKey: getListProjectsQueryKey() } }
  );

  // Build a set of product names that are already claimed (have a DB project)
  const claimedTitles = new Set(
    (dbProjects ?? [])
      .filter((p) => p.status !== "available")
      .map((p) => p.title)
  );

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div key={i} className="space-y-3">
            <div className="aspect-[4/5] rounded-2xl bg-zinc-900 animate-pulse" />
            <div className="h-4 bg-zinc-800 rounded animate-pulse w-3/4" />
            <div className="h-3 bg-zinc-800 rounded animate-pulse w-1/2" />
          </div>
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-center">
        <p className="text-muted-foreground text-sm">Failed to load projects. Please try again.</p>
      </div>
    );
  }

  if (!products || products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-center">
        <p className="text-muted-foreground text-sm">No projects available right now.</p>
      </div>
    );
  }

  const availableProducts = products.filter((p) => !claimedTitles.has(p.product_name));

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
      {availableProducts.map((product, i) => {
        const heroImg = getHeroImage(product);
        const key = encodeProductKey(product);
        return (
          <Link key={i} href={`/sheets-product/${key}`}>
            <div className="group cursor-pointer space-y-3" data-testid={`sheet-product-${i}`}>
              {/* Card image */}
              <div className="aspect-[4/5] rounded-2xl overflow-hidden bg-zinc-900 relative">
                {heroImg ? (
                  <img
                    src={heroImg}
                    alt={product.product_name}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-muted-foreground/30">
                    <svg className="w-12 h-12" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                      <rect x="3" y="3" width="18" height="18" rx="2" />
                      <circle cx="8.5" cy="8.5" r="1.5" />
                      <path d="M21 15l-5-5L5 21" />
                    </svg>
                  </div>
                )}
              </div>

              {/* Card text */}
              <div className="space-y-1 px-0.5">
                <p className="text-[13px] font-medium leading-snug text-foreground line-clamp-2">
                  {product.product_name}
                </p>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-muted-foreground truncate">
                    {product.variants}
                  </span>
                  <span className="text-[13px] font-semibold text-foreground shrink-0">
                    ${product.Payout}
                  </span>
                </div>
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

/* ─── My Projects (from DB) ─────────────────────────────────────────────────── */
function MyProjectsTab() {
  const { data: projects, isLoading } = useListProjects(
    {},
    { query: { queryKey: getListProjectsQueryKey() } }
  );
  const myProjects = projects?.filter(
    (p) => p.status !== "available"
  );

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 rounded-lg bg-card border border-border animate-pulse" />
        ))}
      </div>
    );
  }

  if (!myProjects || myProjects.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-center">
        <p className="text-muted-foreground text-sm">You haven't claimed any projects yet.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {myProjects.map((project) => (
        <Link key={project.id} href={`/projects/${project.id}`}>
          <div className="bg-card border border-border rounded-xl px-5 py-4 flex items-center justify-between gap-4 hover:border-foreground/20 transition-colors cursor-pointer">
            <div className="min-w-0 flex-1">
              <p className="font-medium text-sm text-foreground truncate">{project.title}</p>
              {project.sizeRequirements && (
                <p className="text-xs text-muted-foreground mt-0.5">{project.sizeRequirements}</p>
              )}
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-sm font-semibold">${project.price}</span>
              <Badge
                variant="outline"
                className={`text-[10px] font-medium uppercase tracking-wide ${STATUS_BADGE[project.status] ?? "border-border"}`}
              >
                {project.status === "needs_review" ? "In Review" : project.status.replace(/_/g, " ")}
              </Badge>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}

/* ─── Dashboard ─────────────────────────────────────────────────────────────── */
export function WorkerDashboard() {
  const [tab, setTab] = useState<Tab>("available");

  return (
    <div className="min-h-full">
      {/* Page header */}
      <div className="px-8 pt-10 pb-0 border-b border-border">
        <h1 className="text-2xl font-semibold tracking-tight mb-5">Projects</h1>
        <div className="flex gap-1">
          <TabBtn active={tab === "available"} onClick={() => setTab("available")} label="Available" />
          <TabBtn active={tab === "my-projects"} onClick={() => setTab("my-projects")} label="My Projects" />
        </div>
      </div>

      <div className="p-8">
        {tab === "available" ? <AvailableTab /> : <MyProjectsTab />}
      </div>
    </div>
  );
}

function TabBtn({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={[
        "px-4 py-2 text-sm font-medium border-b-2 transition-colors -mb-px",
        active
          ? "border-foreground text-foreground"
          : "border-transparent text-muted-foreground hover:text-foreground",
      ].join(" ")}
    >
      {label}
    </button>
  );
}

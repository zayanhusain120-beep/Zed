import { useState, useEffect } from "react";
import { Link } from "wouter";
import { useListProjects, getListProjectsQueryKey } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useSheetProducts, getHeroImage, type SheetProduct } from "@/lib/use-sheet-products";
import { HelpCircle, Clock } from "lucide-react";

/* ─── Tag helpers ───────────────────────────────────────────────────────────── */
const TAG_PALETTE = [
  "bg-blue-500/20 text-blue-300 border border-blue-500/30",
  "bg-violet-500/20 text-violet-300 border border-violet-500/30",
  "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30",
  "bg-amber-500/20 text-amber-300 border border-amber-500/30",
  "bg-rose-500/20 text-rose-300 border border-rose-500/30",
  "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30",
  "bg-orange-500/20 text-orange-300 border border-orange-500/30",
  "bg-pink-500/20 text-pink-300 border border-pink-500/30",
];

function tagColor(tag: string): string {
  let h = 0;
  for (const c of tag) h = (h * 31 + c.charCodeAt(0)) & 0xffff;
  return TAG_PALETTE[h % TAG_PALETTE.length];
}

function getProductTags(product: SheetProduct): string[] {
  const tags: string[] = [];
  if (product.variant_type?.trim()) tags.push(product.variant_type.trim());
  if (product.variants) {
    const parts = product.variants.split(",").map((v) => v.trim()).filter(Boolean);
    tags.push(...parts);
  }
  return tags.slice(0, 5);
}

/* ─── 48h countdown hook ────────────────────────────────────────────────────── */
function useCountdown(claimedAt: string | null | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  if (!claimedAt) return null;
  const deadline = new Date(claimedAt).getTime() + 48 * 3600 * 1000;
  const ms = deadline - now;
  if (ms <= 0) return { label: "Submission overdue", color: "text-red-400" };
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (h < 6) return { label: `${h}h ${m}m left`, color: "text-red-400" };
  if (h < 24) return { label: `${h}h ${m}m left`, color: "text-amber-400" };
  return { label: `${h}h left`, color: "text-zinc-500" };
}

/* ─── Status badge map ──────────────────────────────────────────────────────── */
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

/* ─── How It Works dialog ───────────────────────────────────────────────────── */
function HowItWorksDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">How It Works</DialogTitle>
        </DialogHeader>
        <div className="space-y-5 text-sm text-foreground/80 leading-relaxed pt-1">
          <p>
            Choose a project you can confidently create 3D-printer-ready models for.
            Review all project details before claiming, including images, references,
            size specs, lighting requirements, and notes.
          </p>
          <p>
            Once claimed, a project chat will open where you can ask questions,
            receive updates, and submit files.
          </p>
          <div className="border-t border-border pt-4">
            <p className="font-semibold text-foreground mb-3">Rules</p>
            <ul className="space-y-2.5">
              {[
                "You have 48 hours from claiming to submit your first deliverable.",
                "You can only have two open projects at a time, and cannot start a new project until the first one is submitted for review.",
                "Your submission will be reviewed by our team. If revisions are needed, you'll receive clear notes in the project chat.",
                "Payment is released after approval.",
              ].map((rule, i) => (
                <li key={i} className="flex gap-2.5">
                  <span className="text-orange-400 shrink-0 mt-0.5">•</span>
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Browse project card ───────────────────────────────────────────────────── */
function ProductCard({ product, index }: { product: SheetProduct; index: number }) {
  const heroImg = getHeroImage(product);
  const tags = getProductTags(product);
  const key = encodeProductKey(product);

  return (
    <Link href={`/sheets-product/${key}`}>
      <div
        className="group cursor-pointer bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden hover:border-zinc-600 transition-all duration-200"
        data-testid={`sheet-product-${index}`}
      >
        {/* Image */}
        <div className="aspect-[4/3] overflow-hidden relative bg-zinc-950">
          {heroImg ? (
            <img
              src={heroImg}
              alt={product.product_name}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-zinc-700">
              <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="M21 15l-5-5L5 21" />
              </svg>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="p-4 space-y-3">
          <p className="text-[13px] font-semibold leading-snug text-foreground line-clamp-2">
            {product.product_name}
          </p>

          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {tags.map((tag, i) => (
                <span
                  key={i}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-medium leading-relaxed ${tagColor(tag)}`}
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between pt-0.5">
            <span className="text-[11px] text-muted-foreground font-medium tracking-wide uppercase">
              Fixed Payout
            </span>
            <span className="text-sm font-bold text-foreground">${product.Payout}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

/* ─── Available tab ─────────────────────────────────────────────────────────── */
function AvailableTab() {
  const { data: products, isLoading, isError } = useSheetProducts();
  const { data: dbProjects } = useListProjects(
    {},
    { query: { queryKey: getListProjectsQueryKey() } }
  );

  const claimedTitles = new Set(
    (dbProjects ?? [])
      .filter((p) => p.status !== "available")
      .map((p) => p.title)
  );

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
            <div className="aspect-[4/3] bg-zinc-950 animate-pulse" />
            <div className="p-4 space-y-3">
              <div className="h-4 bg-zinc-800 rounded animate-pulse w-3/4" />
              <div className="flex gap-2">
                <div className="h-5 w-14 bg-zinc-800 rounded-full animate-pulse" />
                <div className="h-5 w-16 bg-zinc-800 rounded-full animate-pulse" />
              </div>
              <div className="h-3 bg-zinc-800 rounded animate-pulse w-1/3" />
            </div>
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

  const availableProducts = (products ?? []).filter((p) => !claimedTitles.has(p.product_name));

  if (availableProducts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-center">
        <p className="text-muted-foreground text-sm">No projects available right now.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
      {availableProducts.map((product, i) => (
        <ProductCard key={i} product={product} index={i} />
      ))}
    </div>
  );
}

/* ─── Countdown cell ────────────────────────────────────────────────────────── */
function CountdownCell({ claimedAt, status }: { claimedAt?: string | null; status: string }) {
  const cd = useCountdown(status === "claimed" ? claimedAt : null);
  if (!cd) return null;
  return (
    <span className={`text-[11px] font-medium flex items-center gap-1 ${cd.color}`}>
      <Clock className="w-3 h-3" />
      {cd.label}
    </span>
  );
}

/* ─── My Projects tab ───────────────────────────────────────────────────────── */
function MyProjectsTab() {
  const { data: projects, isLoading } = useListProjects(
    {},
    { query: { queryKey: getListProjectsQueryKey() } }
  );
  const workerId = typeof localStorage !== "undefined"
    ? localStorage.getItem("zedengine_worker_id")
    : null;

  const myProjects = (projects ?? []).filter(
    (p) => p.status !== "available" && (!workerId || p.claimedBy === workerId)
  );

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 rounded-xl bg-zinc-900 border border-zinc-800 animate-pulse" />
        ))}
      </div>
    );
  }

  if (myProjects.length === 0) {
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
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl px-5 py-4 flex items-center justify-between gap-4 hover:border-zinc-600 transition-colors cursor-pointer">
            <div className="min-w-0 flex-1">
              <p className="font-medium text-sm text-foreground truncate">{project.title}</p>
              <div className="flex items-center gap-3 mt-1 flex-wrap">
                {project.sizeRequirements && (
                  <p className="text-xs text-muted-foreground">{project.sizeRequirements}</p>
                )}
                <CountdownCell claimedAt={project.claimedAt} status={project.status} />
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-sm font-semibold">${project.price}</span>
              <Badge
                variant="outline"
                className={`text-[10px] font-medium uppercase tracking-wide ${STATUS_BADGE[project.status] ?? "border-border"}`}
              >
                {project.status === "needs_review"
                  ? "In Review"
                  : project.status.replace(/_/g, " ")}
              </Badge>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}

/* ─── Tab button ────────────────────────────────────────────────────────────── */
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

/* ─── Dashboard ─────────────────────────────────────────────────────────────── */
export function WorkerDashboard() {
  const [tab, setTab] = useState<"available" | "my-projects">("available");
  const [showHowItWorks, setShowHowItWorks] = useState(false);

  return (
    <div className="min-h-full">
      <div className="px-8 pt-10 pb-0 border-b border-border">
        <div className="flex items-center justify-between mb-5">
          <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
          <button
            onClick={() => setShowHowItWorks(true)}
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <HelpCircle className="w-4 h-4" />
            How it Works
          </button>
        </div>
        <div className="flex gap-1">
          <TabBtn active={tab === "available"} onClick={() => setTab("available")} label="Available" />
          <TabBtn active={tab === "my-projects"} onClick={() => setTab("my-projects")} label="My Projects" />
        </div>
      </div>

      <div className="p-8">
        {tab === "available" ? <AvailableTab /> : <MyProjectsTab />}
      </div>

      <HowItWorksDialog open={showHowItWorks} onClose={() => setShowHowItWorks(false)} />
    </div>
  );
}

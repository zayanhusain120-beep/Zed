import { useParams } from "wouter";
import { Link } from "wouter";
import { ArrowLeft, ExternalLink, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImageViewer } from "@/components/image-viewer";
import {
  useSheetProduct,
  getHeroImage,
  getSections,
  getDaysOnMarket,
  type SheetSection,
  type SheetProduct,
} from "@/lib/use-sheet-products";
import {
  useListProjects,
  getListProjectsQueryKey,
} from "@workspace/api-client-react";

function getAllImages(product: SheetProduct): string[] {
  const hero = getHeroImage(product);
  const rest = [
    product.image_url_1,
    product.image_url_2,
    product.image_url_3,
    product.image_url_4,
    product.image_url_5,
  ].filter(Boolean);
  if (!hero) return rest;
  return [hero, ...rest.filter((u) => u !== hero)];
}

function SectionBlock({ heading, body, link }: SheetSection) {
  return (
    <div>
      {heading && (
        <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider mb-1">
          {heading}
        </p>
      )}
      {body && (
        <p className="text-sm leading-relaxed whitespace-pre-wrap">{body}</p>
      )}
      {link && (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-400 hover:text-blue-300 transition-colors"
        >
          <ExternalLink className="w-3 h-3" />
          Open Resource
        </a>
      )}
    </div>
  );
}

const STATUS_LABEL: Record<string, string> = {
  claimed: "In Progress",
  needs_review: "Needs Review",
  revisions_requested: "Revisions Requested",
  approved: "Approved",
  complete: "Complete",
  paid: "Paid",
};

const STATUS_COLORS: Record<string, string> = {
  claimed: "bg-blue-500/10 border-blue-500/30 text-blue-300",
  needs_review: "bg-amber-500/10 border-amber-500/30 text-amber-300",
  revisions_requested: "bg-orange-500/10 border-orange-500/30 text-orange-300",
  approved: "bg-emerald-500/10 border-emerald-500/30 text-emerald-300",
  complete: "bg-emerald-500/10 border-emerald-500/30 text-emerald-300",
  paid: "bg-zinc-800 border-zinc-700 text-zinc-400",
};

export function AdminCatalogDetail() {
  const { key } = useParams<{ key: string }>();
  const decoded = decodeURIComponent(key ?? "");
  const productName = decoded.split("||")[0];

  const { data: product, isLoading, isError } = useSheetProduct(productName);
  const { data: projects } = useListProjects(
    {},
    { query: { queryKey: getListProjectsQueryKey({}) } },
  );

  const dbProject = projects?.find((p) => p.title === productName);

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center py-32">
        <div className="w-5 h-5 rounded-full border-2 border-foreground/20 border-t-foreground animate-spin" />
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="flex-1 flex items-center justify-center py-32 text-muted-foreground text-sm">
        Product not found.
      </div>
    );
  }

  const images = getAllImages(product);
  const allSections = getSections(product);
  const overviewSections = allSections.slice(0, 2);
  const expandedSections = allSections.slice(2);
  const daysOnMarket = getDaysOnMarket(product);

  return (
    <div className="min-h-full">
      <div className="px-8 pt-6 flex items-center justify-between">
        <Link href="/admin">
          <button className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
        </Link>
        <Link href={`/admin/catalog/${key}/configure`}>
          <Button size="sm" className="gap-1.5 rounded-xl h-8 text-xs bg-violet-600 hover:bg-violet-500 text-white">
            <Settings2 className="w-3.5 h-3.5" />
            {dbProject ? "Edit Brief" : "Configure Brief"}
          </Button>
        </Link>
      </div>

      <div className="max-w-5xl mx-auto px-8 pt-6 pb-20">
        {/* DB project status banner */}
        {dbProject && (
          <Link href={`/admin/projects/${dbProject.id}`}>
            <div
              className={`mb-8 flex items-center justify-between px-5 py-3.5 rounded-xl border cursor-pointer hover:opacity-90 transition-opacity ${STATUS_COLORS[dbProject.status] ?? "bg-zinc-800 border-zinc-700 text-zinc-400"}`}
            >
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider mb-0.5 opacity-70">
                  Status
                </p>
                <p className="text-sm font-medium">
                  {STATUS_LABEL[dbProject.status] ?? dbProject.status}
                  {dbProject.claimedByName ? ` — ${dbProject.claimedByName}` : ""}
                </p>
              </div>
              <span className="text-sm font-medium opacity-70">View project →</span>
            </div>
          </Link>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-12">
          {/* Left: image carousel */}
          <div>
            {images.length > 0 && <ImageViewer images={images} alt={product.product_name} />}
          </div>

          {/* Right: info panel */}
          <div className="space-y-6">
            <div>
              <p className="text-xs text-muted-foreground mb-1 font-medium uppercase tracking-wider">
                3D Modeling Project
              </p>
              <h1 className="text-2xl font-semibold tracking-tight">{product.product_name}</h1>
            </div>

            <div className="bg-zinc-900 rounded-2xl p-5 space-y-4">
              <div>
                <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider mb-1">
                  Payout
                </p>
                <p className="text-xl font-semibold">${product.Payout}</p>
              </div>

              {/* Deliverables */}
              {(product.variants || product.variant_type) && (
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider mb-1">
                    Deliverables
                  </p>
                  {product.variants && (
                    <p className="text-sm">Variants: {product.variants}</p>
                  )}
                  {product.variant_type && (
                    <p className="text-sm text-muted-foreground">{product.variant_type}</p>
                  )}
                </div>
              )}

              <div>
                <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider mb-1">
                  Days on Market
                </p>
                <p className="text-sm">
                  {daysOnMarket === 0 ? "New today" : `${daysOnMarket} day${daysOnMarket === 1 ? "" : "s"}`}
                </p>
              </div>

              {overviewSections.map((s, i) => (
                <SectionBlock key={i} {...s} />
              ))}
            </div>

            {expandedSections.length > 0 && (
              <div className="space-y-5 pt-2">
                {expandedSections.map((s, i) => (
                  <div key={i} className="pt-4 border-t border-border">
                    <SectionBlock {...s} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

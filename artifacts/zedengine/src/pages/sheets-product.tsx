import { useParams, useLocation, Link } from "wouter";
import { useState } from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { ImageViewer } from "@/components/image-viewer";
import {
  useSheetProduct,
  useClaimSheetProduct,
  getHeroImage,
  getVariants,
  getSections,
  getDaysOnMarket,
  type SheetSection,
  type SheetProduct,
} from "@/lib/use-sheet-products";

/* ── helpers ─────────────────────────────────────────────────────────────── */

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

/* ── section block with optional link ───────────────────────────────────── */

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

/* ── main page ───────────────────────────────────────────────────────────── */

export function SheetsProductPage() {
  const { key } = useParams<{ key: string }>();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [claiming, setClaiming] = useState(false);

  const decoded = decodeURIComponent(key ?? "");
  // key is now just the product_name (encoded)
  const productName = decoded.split("||")[0];

  const { data: product, isLoading, isError } = useSheetProduct(productName);
  const claimMutation = useClaimSheetProduct();

  // Variant selection
  const variants = product ? getVariants(product) : [];
  const [selectedVariant, setSelectedVariant] = useState<string>("");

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

  const claimVariant = selectedVariant || variants[0] || undefined;

  const handleClaim = () => {
    if (variants.length > 1 && !selectedVariant) {
      toast({ title: "Please select a size", variant: "destructive" });
      return;
    }
    setClaiming(true);
    claimMutation.mutate(
      { productName: product.product_name, variantName: claimVariant },
      {
        onSuccess: (data) => {
          toast({ title: "Project claimed!" });
          navigate(`/projects/${data.project.id}`);
        },
        onError: (err: any) => {
          toast({ title: err.message ?? "Failed to claim", variant: "destructive" });
          setClaiming(false);
        },
      }
    );
  };

  return (
    <div className="min-h-full">
      {/* Back button */}
      <div className="px-8 pt-6">
        <Link href="/dashboard">
          <button className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
        </Link>
      </div>

      <div className="max-w-5xl mx-auto px-8 pt-6 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-12">
          {/* Left: image carousel */}
          <div>
            {images.length > 0 && <ImageViewer images={images} alt={product.product_name} />}
          </div>

          {/* Right: info panel */}
          <div className="space-y-6">
            {/* Title */}
            <div>
              <p className="text-xs text-muted-foreground mb-1 font-medium uppercase tracking-wider">
                3D Modeling Project
              </p>
              <h1 className="text-2xl font-semibold tracking-tight">{product.product_name}</h1>
            </div>

            {/* Variant selector */}
            {variants.length > 0 && (
              <div>
                <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider mb-2">
                  Size
                </p>
                <div className="flex flex-wrap gap-2">
                  {variants.map((v) => (
                    <button
                      key={v}
                      onClick={() => setSelectedVariant(v)}
                      className={[
                        "px-3 py-1.5 rounded-lg text-[12px] font-medium border transition-colors",
                        selectedVariant === v || (!selectedVariant && v === variants[0])
                          ? "border-foreground bg-foreground text-background"
                          : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground",
                      ].join(" ")}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Overview box */}
            <div className="bg-zinc-900 rounded-2xl p-5 space-y-4">
              {/* Payout */}
              <div>
                <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider mb-1">
                  Payout
                </p>
                <p className="text-xl font-semibold">${product.Payout}</p>
              </div>

              {/* Days on market */}
              <div>
                <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider mb-1">
                  Days on Market
                </p>
                <p className="text-sm">{daysOnMarket === 0 ? "New today" : `${daysOnMarket} day${daysOnMarket === 1 ? "" : "s"}`}</p>
              </div>

              {/* Sections 1–2 with links */}
              {overviewSections.map((s, i) => (
                <SectionBlock key={i} {...s} />
              ))}
            </div>

            {/* Claim button */}
            <Button
              size="lg"
              className="w-full h-12 text-base font-medium rounded-xl"
              onClick={handleClaim}
              disabled={claiming || claimMutation.isPending}
              data-testid="button-claim-sheet-product"
            >
              {claiming || claimMutation.isPending ? "Claiming…" : "Claim Project"}
            </Button>

            {/* Expanded sections 3–6 */}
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

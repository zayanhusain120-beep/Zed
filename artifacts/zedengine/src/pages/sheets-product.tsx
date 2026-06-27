import { useParams, useLocation, Link } from "wouter";
import { useState } from "react";
import { ArrowLeft, ExternalLink, AlertCircle, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { ImageViewer } from "@/components/image-viewer";
import { useListProjects, getListProjectsQueryKey } from "@workspace/api-client-react";
import {
  useSheetProduct,
  useSampleSheetProduct,
  useClaimSheetProduct,
  getHeroImage,
  getSections,
  getDaysOnMarket,
  type SheetSection,
  type SheetProduct,
} from "@/lib/use-sheet-products";

function isSampleMode(): boolean {
  try {
    const raw = localStorage.getItem("zedengine_profile");
    if (!raw) return false;
    return !!(JSON.parse(raw)?.sampleMode);
  } catch {
    return false;
  }
}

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

/* ── section block ───────────────────────────────────────────────────────── */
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

/* ── claim confirmation modal ───────────────────────────────────────────── */
interface ClaimModalProps {
  open: boolean;
  productName: string;
  payout: number;
  onClose: () => void;
  onConfirm: (accessCode: string) => Promise<void>;
  isPending: boolean;
}

function ClaimConfirmModal({ open, productName, payout, onClose, onConfirm, isPending }: ClaimModalProps) {
  const [confirmed, setConfirmed] = useState(false);
  const [accessCode, setAccessCode] = useState("");
  const [codeError, setCodeError] = useState("");

  function handleClose() {
    setConfirmed(false);
    setAccessCode("");
    setCodeError("");
    onClose();
  }

  async function handleProceed() {
    setCodeError("");
    await onConfirm(accessCode).catch((msg: string) => {
      setCodeError(msg);
    });
  }

  const canProceed = confirmed && accessCode.trim().length > 0 && !isPending;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Claim Project</DialogTitle>
        </DialogHeader>

        <div className="space-y-5 py-1">
          {/* Project summary */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <p className="text-sm font-semibold text-foreground line-clamp-2">{productName}</p>
            <p className="text-xs text-muted-foreground mt-1">
              Fixed Payout: <span className="text-foreground font-semibold">${payout}</span>
            </p>
          </div>

          <p className="text-sm text-foreground/80 leading-relaxed">
            Are you sure you want to claim this project? Once claimed, the 48-hour
            submission window will begin immediately.
          </p>

          {/* Confidence checkbox */}
          <label className="flex items-start gap-3 cursor-pointer group">
            <Checkbox
              checked={confirmed}
              onCheckedChange={(v) => setConfirmed(!!v)}
              className="mt-0.5 shrink-0"
            />
            <span className="text-sm text-foreground/80 leading-snug group-hover:text-foreground transition-colors">
              I can confidently design and create 3D-printer ready models for this
              product rendering.
            </span>
          </label>

          {/* Access code re-entry */}
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider flex items-center gap-1.5">
              <Lock className="w-3 h-3" />
              Re-enter your access code to confirm
            </p>
            <Input
              type="password"
              placeholder="Access code"
              value={accessCode}
              onChange={(e) => { setAccessCode(e.target.value); setCodeError(""); }}
              className="bg-zinc-900 border-zinc-700"
              disabled={isPending}
            />
            {codeError && (
              <p className="text-xs text-red-400 flex items-center gap-1.5">
                <AlertCircle className="w-3 h-3" />
                {codeError}
              </p>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="ghost" onClick={handleClose} disabled={isPending} className="rounded-xl">
            Cancel
          </Button>
          <Button
            onClick={handleProceed}
            disabled={!canProceed}
            className="rounded-xl gap-2"
          >
            {isPending ? (
              <>
                <div className="w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                Claiming…
              </>
            ) : "Claim Project"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── main page ───────────────────────────────────────────────────────────── */

export function SheetsProductPage() {
  const { key } = useParams<{ key: string }>();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [showModal, setShowModal] = useState(false);
  const [claiming, setClaiming] = useState(false);

  const decoded = decodeURIComponent(key ?? "");
  const productName = decoded.split("||")[0];

  const sample = isSampleMode();
  const regularResult = useSheetProduct(sample ? "" : productName);
  const sampleResult = useSampleSheetProduct(sample ? productName : "");
  const { data: product, isLoading, isError } = sample ? sampleResult : regularResult;
  const { data: myProjects } = useListProjects(
    {},
    { query: { queryKey: getListProjectsQueryKey() } }
  );
  const claimMutation = useClaimSheetProduct();

  const workerId = typeof localStorage !== "undefined"
    ? localStorage.getItem("zedengine_worker_id")
    : null;

  const isBlocked = (myProjects ?? []).some(
    (p) =>
      p.claimedBy === workerId &&
      ["claimed", "revisions_requested"].includes(p.status)
  );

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

  async function handleModalConfirm(accessCode: string) {
    if (!product) return;
    const role = typeof localStorage !== "undefined"
      ? (localStorage.getItem("zedengine_role") ?? "worker")
      : "worker";

    setClaiming(true);

    const verifyRes = await fetch("/api/verify-code", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Role": role },
      body: JSON.stringify({ code: accessCode }),
    });

    if (!verifyRes.ok) {
      setClaiming(false);
      throw "Invalid access code. Please try again.";
    }

    const verifyData = await verifyRes.json();
    if (verifyData.workerId !== workerId) {
      setClaiming(false);
      throw "Access code doesn't match your profile.";
    }

    await new Promise<void>((resolve, reject) => {
      claimMutation.mutate(
        { productName: product.product_name, sample },
        {
          onSuccess: (data) => {
            toast({ title: "Project claimed! You have 48 hours to submit." });
            navigate(`/projects/${data.project.id}`);
            resolve();
          },
          onError: (err: any) => {
            setClaiming(false);
            reject(err.message ?? "Failed to claim");
          },
        }
      );
    });
  }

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

            {/* Overview box */}
            <div className="bg-zinc-900 rounded-2xl p-5 space-y-4">
              <div>
                <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider mb-1">
                  Fixed Payout
                </p>
                <p className="text-xl font-semibold">${product.Payout}</p>
              </div>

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

            {/* Blocking notice */}
            {isBlocked && (
              <div className="flex items-start gap-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-3">
                <AlertCircle className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
                <p className="text-sm text-amber-300 leading-snug">
                  You must submit your current project for review before claiming a new one.
                </p>
              </div>
            )}

            {/* Claim button */}
            <Button
              size="lg"
              className="w-full h-12 text-base font-medium rounded-xl"
              onClick={() => setShowModal(true)}
              disabled={isBlocked || claiming || claimMutation.isPending}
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

      <ClaimConfirmModal
        open={showModal}
        productName={product.product_name}
        payout={product.Payout}
        onClose={() => setShowModal(false)}
        onConfirm={handleModalConfirm}
        isPending={claiming || claimMutation.isPending}
      />
    </div>
  );
}

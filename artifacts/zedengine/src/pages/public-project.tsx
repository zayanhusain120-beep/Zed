import { useState, useEffect } from "react";
import { useParams } from "wouter";
import { ProjectTemplateBrief, type TemplateDraft } from "@/components/project-brief";

type PublicData = { project: any; templateData: TemplateDraft | null };

/* ─── Image gallery (desktop left column) ────────────────────────────────── */

function ImageGallery({ images, alt }: { images: string[]; alt: string }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const activeImg = images[Math.min(activeIdx, images.length - 1)];

  return (
    <div className="flex flex-col gap-3">
      <div className="aspect-[4/5] rounded-2xl overflow-hidden bg-zinc-900">
        {activeImg ? (
          <img src={activeImg} alt={alt} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground text-sm">No image</div>
        )}
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-0.5">
          {images.map((img, i) => (
            <button
              key={i}
              onClick={() => setActiveIdx(i)}
              className={`shrink-0 w-14 h-14 rounded-xl overflow-hidden border-2 transition-colors ${
                activeIdx === i ? "border-foreground/60" : "border-border hover:border-foreground/30"
              }`}
            >
              <img src={img} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Main page ──────────────────────────────────────────────────────────── */

export function PublicProjectPage() {
  const params = useParams<{ id: string }>();
  const projectId = Number(params.id);
  const [data, setData] = useState<PublicData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.add("dark");
  }, []);

  useEffect(() => {
    if (!projectId) { setError("Invalid project"); setLoading(false); return; }
    fetch(`/api/public/project/${projectId}`)
      .then(r => r.ok ? r.json() : r.json().then((e: any) => Promise.reject(e.error ?? "Not found")))
      .then((d: PublicData) => { setData(d); setLoading(false); })
      .catch((e: unknown) => { setError(typeof e === "string" ? e : "Project not found"); setLoading(false); });
  }, [projectId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="w-6 h-6 rounded-full border-2 border-foreground/20 border-t-foreground animate-spin" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-background gap-3">
        <p className="text-lg font-semibold">Project not found</p>
        <p className="text-sm text-muted-foreground">{error ?? "This link may be invalid or expired."}</p>
      </div>
    );
  }

  const { project, templateData } = data;
  const allImages: string[] = [
    ...((templateData as any)?.images ?? []).filter(Boolean),
    ...(project.coverImage ? [project.coverImage] : []),
    ...(project.referenceImages ?? []),
  ].filter((v: string, i: number, a: string[]) => a.indexOf(v) === i);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Sticky top bar */}
      <div className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur-sm">
        <div className="px-6 lg:px-10 h-20 flex items-center justify-between">
          <span className="text-sm font-bold tracking-widest text-foreground/70">ZEDENGINE</span>
          <span className="absolute left-1/2 -translate-x-1/2 text-base font-bold tracking-widest uppercase text-foreground">3D Modeling Project Details</span>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold">${project.price}</span>
            <span className="text-xs text-muted-foreground">fixed payout</span>
          </div>
        </div>
      </div>

      {/* Body — two columns, both scroll naturally */}
      <div className="lg:grid lg:grid-cols-[2fr_3fr]">
        {/* LEFT — image gallery, natural flow */}
        <div className="hidden lg:block">
          <div className="p-6 pr-4">
            <p className="text-xs font-bold tracking-widest text-foreground/70 uppercase mb-3">
              Final result should match product renderings:
            </p>
            {allImages.length > 0 ? (
              <ImageGallery images={allImages} alt={project.title} />
            ) : (
              <div className="aspect-[4/5] rounded-2xl bg-zinc-900 flex items-center justify-center text-muted-foreground text-sm">
                No images
              </div>
            )}
          </div>
        </div>

        {/* RIGHT — info, natural flow */}
        <div>
          {/* Mobile image (above info, full-width) */}
          {allImages.length > 0 && (
            <div className="lg:hidden">
              <div className="aspect-[4/5] bg-zinc-900 overflow-hidden">
                <img src={allImages[0]} alt={project.title} className="w-full h-full object-cover" />
              </div>
            </div>
          )}

          <div className="px-6 py-10 lg:px-12 lg:py-12">
            {/* Title + price */}
            <div className="mb-8 pb-6 border-b border-border">
              {(templateData as any)?.projectType === "building_lamp" && (
                <p className="text-xs font-bold tracking-widest text-foreground/50 uppercase mb-2">
                  Standard Building Lamp Workflow
                </p>
              )}
              <h1 className="text-3xl font-bold tracking-tight leading-tight mb-4">
                {(templateData as any)?.buildingName?.trim() || project.title}
              </h1>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold">${project.price}</span>
                <span className="text-sm text-muted-foreground">fixed payout</span>
              </div>
            </div>

            {/* Brief (images suppressed — shown in left column) */}
            <ProjectTemplateBrief
              projectId={projectId}
              project={project}
              hideImages={true}
              externalTemplateData={templateData}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

import { useState, useEffect } from "react";
import { useParams } from "wouter";
import { ProjectTemplateBrief, type TemplateDraft } from "@/components/project-brief";

type PublicData = { project: any; templateData: TemplateDraft | null };

export function PublicProjectPage() {
  const params = useParams<{ id: string }>();
  const projectId = Number(params.id);
  const [data, setData] = useState<PublicData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!projectId) { setError("Invalid project"); setLoading(false); return; }
    fetch(`/api/public/project/${projectId}`)
      .then(r => r.ok ? r.json() : r.json().then((e: any) => Promise.reject(e.error ?? "Not found")))
      .then((d: PublicData) => { setData(d); setLoading(false); })
      .catch((e: unknown) => { setError(typeof e === "string" ? e : "Project not found"); setLoading(false); });
  }, [projectId]);

  useEffect(() => {
    document.documentElement.classList.add("dark");
  }, []);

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
        <p className="text-lg font-medium">Project not found</p>
        <p className="text-sm text-muted-foreground">{error ?? "This link may be invalid or expired."}</p>
      </div>
    );
  }

  const { project, templateData } = data;
  const fallbackImages = [
    ...(project.coverImage ? [project.coverImage] : []),
    ...(project.referenceImages ?? []),
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Sticky header bar */}
      <div className="sticky top-0 z-10 border-b border-border bg-background/90 backdrop-blur-sm">
        <div className="max-w-2xl mx-auto px-6 h-14 flex items-center justify-between">
          <span className="text-sm font-bold tracking-tight text-foreground/80">ZEDENGINE</span>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold">${project.price}</span>
            <span className="text-xs text-muted-foreground">fixed payout</span>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-2xl mx-auto px-6 py-10">
        <div className="mb-8">
          <p className="text-xs text-muted-foreground mb-1.5 font-medium uppercase tracking-widest">
            3D Modeling Project
          </p>
          <h1 className="text-3xl font-bold tracking-tight">{project.title}</h1>
        </div>

        <ProjectTemplateBrief
          projectId={projectId}
          project={project}
          fallbackImages={fallbackImages}
          externalTemplateData={templateData}
        />
      </div>
    </div>
  );
}

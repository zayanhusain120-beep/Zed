import { useState, useEffect } from "react";
import { ExternalLink, AlertTriangle } from "lucide-react";
import { ImageViewer } from "@/components/image-viewer";

/* ─── Types ──────────────────────────────────────────────────────────────── */

type TagDef = { id: string; label: string; color: string };
type DimensionEntry = { id?: string; constraint: string; value: string; unit: string };
type NoteEntry = { id?: string; category: string; text: string };

export type TemplateDraft = {
  projectType?: string;
  tags?: TagDef[];
  selectedTagIds?: string[];
  buildingName?: string;
  images?: string[];
  heroImageIndex?: number;
  locationCity?: string;
  locationState?: string;
  coordinates?: string;
  lightType?: "standard" | "special";
  proposedPay?: string;
  lightUnitDescription?: string;
  lightUnitLink?: string;
  dimensions?: DimensionEntry[];
  providedModel?: boolean;
  providedModelFiles?: string[];
  onGoogleEarth?: boolean;
  additionalPhotoRefs?: string[];
  hasNotes?: boolean;
  notes?: NoteEntry[];
  notePhoto?: string;
  generalRequirements?: string[];
  complexityRating?: string;
};

/* ─── Helpers ────────────────────────────────────────────────────────────── */

function getHeaders(): HeadersInit {
  const role = localStorage.getItem("zedengine_role");
  const workerId = localStorage.getItem("zedengine_worker_id");
  const h: Record<string, string> = {};
  if (role) h["X-Role"] = role;
  if (workerId) h["X-Worker-Id"] = workerId;
  return h;
}

export function useProjectBrief(projectId: number) {
  const [templateData, setTemplateData] = useState<TemplateDraft | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!projectId) return;
    setLoading(true);
    fetch(`/api/project-brief/${projectId}`, { headers: getHeaders() })
      .then(r => r.json())
      .then(({ templateData: td }) => { setTemplateData(td ?? null); setLoading(false); })
      .catch(() => setLoading(false));
  }, [projectId]);

  return { templateData, loading };
}

/* ─── Primitive UI pieces ────────────────────────────────────────────────── */

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="text-lg font-bold tracking-tight">{children}</h2>;
}

function Divider() {
  return <hr className="border-border" />;
}

function BriefRow({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-3">
      <span className="text-sm text-muted-foreground shrink-0 w-32">{label}</span>
      <span className="text-sm leading-relaxed">{value}</span>
    </div>
  );
}

function LinkButton({ url, label }: { url: string; label: string }) {
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-blue-500/30 bg-blue-500/5 text-blue-400 hover:text-blue-300 hover:border-blue-400/50 text-sm font-medium transition-colors max-w-full"
    >
      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate">{label}</span>
    </a>
  );
}


/* ─── Resource sub-label ─────────────────────────────────────────────────── */

function ResourceLabel({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-sm text-muted-foreground w-32 shrink-0">{label}</span>
      {value !== undefined && <span className="text-sm">{value}</span>}
    </div>
  );
}

export function ProjectTemplateBrief({
  projectId,
  project,
  fallbackImages,
  externalTemplateData,
  hideImages,
}: {
  projectId: number;
  project: any;
  fallbackImages?: string[];
  externalTemplateData?: TemplateDraft | null;
  hideImages?: boolean;
}) {
  const skip = externalTemplateData !== undefined;
  const { templateData: fetchedDraft, loading } = useProjectBrief(skip ? 0 : projectId);
  const draft = skip ? externalTemplateData : fetchedDraft;
  const isLoading = skip ? false : loading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-5 h-5 rounded-full border-2 border-foreground/20 border-t-foreground animate-spin" />
      </div>
    );
  }

  /* ── Fallback when no template draft exists ── */
  if (!draft) {
    const imgs = fallbackImages ?? [];
    return (
      <div className="space-y-8">
        {imgs.length > 0 && <ImageViewer images={imgs} alt={project.title} />}
        {project.description && (
          <div className="space-y-3">
            <SectionTitle>Description</SectionTitle>
            <p className="text-sm text-muted-foreground leading-relaxed">{project.description}</p>
          </div>
        )}
        {project.instructions && (
          <>
            <Divider />
            <div className="space-y-3">
              <SectionTitle>Instructions</SectionTitle>
              <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{project.instructions}</p>
            </div>
          </>
        )}
      </div>
    );
  }

  /* ── Derived values ── */
  const selectedTags = (draft.tags ?? []).filter(t => (draft.selectedTagIds ?? []).includes(t.id));
  const images = (draft.images ?? []).filter(Boolean);
  const allImages = images.length > 0 ? images : (fallbackImages ?? []);
  const location = [draft.locationCity, draft.locationState].filter(Boolean).join(", ");
  const lightTypeLabel = draft.lightType === "special" ? "Special Light Unit" : "Standard Base";
  const earthCoords = (draft.coordinates ?? "").trim().replace(/\s+/g, "");
  const earthUrl = earthCoords ? `https://earth.google.com/web/search/${earthCoords}` : "";
  const googleQuery = [draft.buildingName, draft.locationCity, draft.locationState].filter(Boolean).join(" ");
  const googleUrl = googleQuery ? `https://www.google.com/search?q=${encodeURIComponent(googleQuery)}` : "";
  const dims = (draft.dimensions ?? []).filter(d => d.value);
  const modelFiles = (draft.providedModelFiles ?? []).filter(Boolean);
  const photoRefs = (draft.additionalPhotoRefs ?? []).filter(Boolean);
  const notes = (draft.notes ?? []).filter(n => n.text);
  const reqs = (draft.generalRequirements ?? []).filter(Boolean);

  const sections: React.ReactNode[] = [];

  /* Complexity Rating */
  if (draft.complexityRating) {
    const rating = Number(draft.complexityRating);
    sections.push(
      <section key="complexity" className="space-y-3">
        <SectionTitle>Complexity Rating</SectionTitle>
        <div className="flex items-center gap-3">
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map(n => (
              <span
                key={n}
                className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center ${
                  n <= rating
                    ? "bg-orange-500 text-white"
                    : "bg-zinc-800 text-zinc-600"
                }`}
              >
                {n}
              </span>
            ))}
          </div>
          <span className="text-sm text-muted-foreground">{rating} / 5</span>
        </div>
      </section>
    );
  }

  /* Tags */
  if (selectedTags.length > 0) {
    sections.push(
      <section key="tags" className="space-y-4 pt-2">
        <SectionTitle>Tags</SectionTitle>
        <div className="flex flex-wrap gap-2">
          {selectedTags.map(tag => (
            <span
              key={tag.id}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium"
              style={{ backgroundColor: tag.color + "33", color: tag.color, border: `1px solid ${tag.color}55` }}
            >
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: tag.color }} />
              {tag.label}
            </span>
          ))}
        </div>
      </section>
    );
  }

  /* Summary */
  const hasSummaryContent = draft.buildingName || location || draft.coordinates || draft.lightType || draft.proposedPay;
  if (hasSummaryContent) {
    sections.push(
      <section key="summary" className="space-y-4">
        <SectionTitle>Summary</SectionTitle>
        <div className="space-y-2.5">
          {draft.buildingName && <BriefRow label="Building" value={draft.buildingName} />}
          {location && <BriefRow label="Location" value={location} />}
          {draft.coordinates && <BriefRow label="Coordinates" value={draft.coordinates} />}
          <BriefRow label="Light Type" value={lightTypeLabel} />
          {draft.proposedPay && <BriefRow label="Proposed Pay" value={`$${draft.proposedPay} USD`} />}
        </div>
      </section>
    );
  }

  /* Light Unit Specifications */
  if (draft.lightType === "special") {
    sections.push(
      <section key="light-unit" className="space-y-4">
        <SectionTitle>Light Unit Specifications</SectionTitle>
        <div className="space-y-3">
          {draft.lightUnitDescription && (
            <p className="text-sm text-muted-foreground leading-relaxed">{draft.lightUnitDescription}</p>
          )}
          {draft.lightUnitLink && <LinkButton url={draft.lightUnitLink} label="Open Light Unit Product Page" />}
        </div>
      </section>
    );
  }

  /* Dimensions */
  if (dims.length > 0) {
    sections.push(
      <section key="dimensions" className="space-y-4">
        <SectionTitle>Dimensions</SectionTitle>
        <div className="space-y-2.5">
          {dims.map((dim, i) => (
            <BriefRow key={i} label={dim.constraint} value={dim.value} />
          ))}
        </div>
        {dims.length > 1 && (
          <div className="flex items-start gap-3 px-4 py-3 rounded-xl bg-red-950/30 border border-red-800/40">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <p className="text-sm text-red-300 leading-relaxed">
              This project requires two size variants. Scale up the 3D models from the smaller version and be sure to readjust the base mold so it stays the standard size.
            </p>
          </div>
        )}
      </section>
    );
  }

  /* Resources */
  sections.push(
    <section key="resources" className="space-y-5">
      <SectionTitle>Resources</SectionTitle>
      <div className="space-y-5">
        {/* Provided Model */}
        <div className="space-y-2">
          <ResourceLabel label="Provided Model" value={draft.providedModel ? "Yes" : "No"} />
          {draft.providedModel && modelFiles.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {modelFiles.map((f, i) => (
                <LinkButton key={i} url={f} label={modelFiles.length > 1 ? `Model File ${i + 1}` : "Model File"} />
              ))}
            </div>
          )}
        </div>

        {/* On Google Earth */}
        <div className="space-y-2">
          <ResourceLabel label="On Google Earth" value={draft.onGoogleEarth ? "Yes" : "No"} />
          {draft.onGoogleEarth && earthUrl && <LinkButton url={earthUrl} label="Open in Google Earth" />}
        </div>

        {/* Additional Photo References */}
        {photoRefs.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Additional Photo References</p>
            <div className="flex flex-wrap gap-2">
              {photoRefs.map((ref, i) => (
                <LinkButton key={i} url={ref} label={photoRefs.length > 1 ? `Photo Reference ${i + 1}` : "Photo Reference"} />
              ))}
            </div>
          </div>
        )}

        {/* Search on Google */}
        {googleUrl && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Need More References? Search on Google</p>
            <LinkButton url={googleUrl} label="Search on Google" />
          </div>
        )}
      </div>
    </section>
  );

  /* Additional Notes */
  if (draft.hasNotes && (notes.length > 0 || draft.notePhoto)) {
    sections.push(
      <section key="notes" className="space-y-4">
        <SectionTitle>Additional Notes</SectionTitle>
        {draft.notePhoto && (
          <div className="rounded-xl overflow-hidden border border-border">
            <img src={draft.notePhoto} alt="Note reference" className="w-auto max-h-96 max-w-full mx-auto block" />
          </div>
        )}
        {notes.length > 0 && (
          <div className="space-y-4">
            {notes.map((note, i) => (
              <div key={i} className="space-y-1">
                <p className="text-sm font-semibold">{note.category}</p>
                <p className="text-sm text-muted-foreground leading-relaxed">{note.text}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

  /* General Requirements */
  if (reqs.length > 0) {
    sections.push(
      <section key="requirements" className="space-y-4">
        <SectionTitle>General Requirements</SectionTitle>
        <ul className="space-y-2">
          {reqs.map((req, i) => (
            <li key={i} className="flex items-start gap-2.5 text-sm text-muted-foreground">
              <span className="text-muted-foreground/40 shrink-0 mt-0.5">•</span>
              <span className="leading-relaxed">{req}</span>
            </li>
          ))}
        </ul>
        <LinkButton
          url="https://drive.google.com/drive/folders/1APZFnOuAr5GrMXtYwswY6tGznDw7ZVWO?usp=share_link"
          label="Open General Resources"
        />
      </section>
    );
  }

  return (
    <div className="space-y-2">
      {/* Images — hidden when parent handles the gallery (e.g. public project 2-col layout) */}
      {!hideImages && allImages.length > 0 && (
        <div className="mb-8">
          <ImageViewer images={allImages} alt={project.title} />
        </div>
      )}

      {/* Sections with dividers */}
      {sections.map((section, i) => (
        <div key={i}>
          {i > 0 && <Divider />}
          <div className="pt-3 pb-6">{section}</div>
        </div>
      ))}
    </div>
  );
}

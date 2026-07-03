import { useState, useEffect, useCallback } from "react";
import { useParams, useLocation, Link } from "wouter";
import {
  ArrowLeft, Plus, X, ExternalLink, Trash2, AlertTriangle, Save, Rocket, Edit2, Check, ImagePlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useSheetProduct } from "@/lib/use-sheet-products";
import { useToast } from "@/hooks/use-toast";

/* ─── Types ──────────────────────────────────────────────────────────────── */

type TagDef = { id: string; label: string; color: string };
type DimensionEntry = { id: string; constraint: string; value: string; unit?: string };
type NoteEntry = { id: string; category: string; text: string };

type Draft = {
  projectType: "building_lamp" | "custom";
  tags: TagDef[];
  selectedTagIds: string[];
  buildingName: string;
  images: string[];
  heroImageIndex: number;
  locationCity: string;
  locationState: string;
  coordinates: string;
  lightType: "standard" | "special";
  proposedPay: string;
  lightUnitDescription: string;
  lightUnitLink: string;
  dimensions: DimensionEntry[];
  providedModel: boolean;
  providedModelFiles: string[];
  onGoogleEarth: boolean;
  additionalPhotoRefs: string[];
  hasNotes: boolean;
  notes: NoteEntry[];
  generalRequirements: string[];
  complexityRating: string;
  notePhoto: string;
};

/* ─── Constants ──────────────────────────────────────────────────────────── */

const DEFAULT_TAGS: TagDef[] = [
  { id: "t1", label: "Model from Scratch",   color: "#3b82f6" },
  { id: "t2", label: "Base Model Provided",  color: "#10b981" },
  { id: "t3", label: "Clean-up STL",         color: "#06b6d4" },
  { id: "t4", label: "Photo References",     color: "#8b5cf6" },
  { id: "t5", label: "Complex Supports",     color: "#f97316" },
  { id: "t6", label: "Special Lighting Unit",color: "#f59e0b" },
  { id: "t7", label: "Standard Base",        color: "#71717a" },
];

const NOTE_CATEGORIES = [
  "Key Features to Capture",
  "Features to Simplify or Omit",
  "Scale / Proportion Notes",
  "Print Orientation Notes",
  "Special Instructions",
  "Questions / Assumptions",
];

const DEFAULT_LIGHT_DESC =
  "This project must be designed to accommodate the light unit from the product link below. " +
  "Utilize dimensions from manufacturer product photos for a seamless fit. " +
  "(Always account for tolerances and make the hole slightly larger than an exact match).";

const DEFAULT_REQUIREMENTS = [
  "Submit one complete Cura Project File (.3mf).",
  "Include all required STL files in the project.",
  "Match the dimensions listed in this brief.",
  "Follow the standard workflow unless noted otherwise.",
  "Design for successful FDM 3D printing.",
  "Use the required base, opening, or assembly setup.",
  "Check the sliced Cura preview before submitting.",
  "Add supports only if needed for a successful print.",
  "Reasonable revisions to match the brief are included.",
];

const gid = () => Math.random().toString(36).slice(2, 9);

const CUSTOM_TAGS_LS_KEY = "zedengine_custom_tags";
function loadCustomTags(): TagDef[] {
  try { return JSON.parse(localStorage.getItem(CUSTOM_TAGS_LS_KEY) ?? "[]"); } catch { return []; }
}
function saveCustomTags(tags: TagDef[]) {
  localStorage.setItem(CUSTOM_TAGS_LS_KEY, JSON.stringify(tags));
}
function getAllTags(): TagDef[] {
  const custom = loadCustomTags();
  const customIds = new Set(custom.map(t => t.id));
  return [...DEFAULT_TAGS.filter(t => !customIds.has(t.id)), ...custom];
}

function getHeaders(): HeadersInit {
  const role = localStorage.getItem("zedengine_role");
  const workerId = localStorage.getItem("zedengine_worker_id");
  const h: Record<string, string> = {};
  if (role) h["X-Role"] = role;
  if (workerId) h["X-Worker-Id"] = workerId;
  return h;
}

function stripLamp(name: string): string {
  return name.replace(/\s*\bLamp\b\s*/gi, " ").trim();
}

function parseVT(vt: string): string[] {
  const lower = (vt ?? "").toLowerCase();
  const results: string[] = [];
  if (lower.includes("height")) results.push("Height");
  if (lower.includes("length")) results.push("Length");
  if (lower.includes("width")) results.push("Width");
  if (lower.includes("diameter")) results.push("Diameter");
  return results.length > 0 ? results : ["Height"];
}

function parseVR(vr: string): string[] {
  if (!vr) return [];
  return vr.split(",").map(s => s.trim()).filter(Boolean);
}

function buildDefaultDraft(product: any): Draft {
  const images = [
    product.image_url_1, product.image_url_2, product.image_url_3,
    product.image_url_4, product.image_url_5,
  ].filter(Boolean);

  const vtConstraints = parseVT(product.variant_type ?? "");
  const vrValues = parseVR(product.variants ?? "");
  const buildingName = stripLamp(product.product_name ?? "");

  const dimensions: DimensionEntry[] = vtConstraints.map((c, i) => ({
    id: gid(), constraint: c, value: vrValues[i] ?? (vrValues[0] ?? ""), unit: "Inches",
  }));
  if (dimensions.length === 0) {
    dimensions.push({ id: gid(), constraint: "Height", value: vrValues[0] ?? "", unit: "Inches" });
  }

  return {
    projectType: "building_lamp",
    tags: getAllTags(),
    selectedTagIds: [],
    buildingName,
    images,
    heroImageIndex: (product.hero_image_number ?? 1) - 1,
    locationCity: "",
    locationState: "",
    coordinates: "",
    lightType: "standard",
    proposedPay: String(product.Payout ?? ""),
    lightUnitDescription: DEFAULT_LIGHT_DESC,
    lightUnitLink: "",
    dimensions,
    providedModel: false,
    providedModelFiles: [""],
    onGoogleEarth: false,
    additionalPhotoRefs: [""],
    hasNotes: false,
    notes: [{ id: gid(), category: NOTE_CATEGORIES[0], text: "" }],
    generalRequirements: [...DEFAULT_REQUIREMENTS],
    complexityRating: "",
    notePhoto: "",
  };
}

/* ─── Section wrapper ─────────────────────────────────────────────────────── */

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <h2 className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{title}</h2>
      <div className="bg-zinc-900 rounded-2xl p-5 space-y-4">{children}</div>
    </div>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-1">{children}</p>;
}

/* ─── Tags section ───────────────────────────────────────────────────────── */

const DEFAULT_TAG_IDS = new Set(DEFAULT_TAGS.map(t => t.id));

function TagsSection({
  tags, selectedTagIds, onChange,
}: {
  tags: TagDef[];
  selectedTagIds: string[];
  onChange: (tags: TagDef[], selectedIds: string[]) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [addingNew, setAddingNew] = useState(false);
  const [newTagLabel, setNewTagLabel] = useState("");
  const [newTagColor, setNewTagColor] = useState("#6366f1");

  // Merge draft tags with any custom tags from localStorage not already present
  const customFromLS = loadCustomTags();
  const localOnlyTags = customFromLS.filter(ct => !tags.some(t => t.id === ct.id));
  const effectiveTags = [...tags, ...localOnlyTags];

  const isCustom = (id: string) => !DEFAULT_TAG_IDS.has(id);

  const toggleSelect = (id: string) => {
    const tagObj = effectiveTags.find(t => t.id === id);
    const ensuredTags = tags.some(t => t.id === id) || !tagObj ? tags : [...tags, tagObj];
    const next = selectedTagIds.includes(id)
      ? selectedTagIds.filter(x => x !== id)
      : [...selectedTagIds, id];
    onChange(ensuredTags, next);
  };

  const updateTag = (id: string, patch: Partial<TagDef>) => {
    if (isCustom(id)) {
      saveCustomTags(loadCustomTags().map(t => t.id === id ? { ...t, ...patch } : t));
    }
    onChange(tags.map(t => t.id === id ? { ...t, ...patch } : t), selectedTagIds);
  };

  const deleteCustomTag = (id: string) => {
    saveCustomTags(loadCustomTags().filter(t => t.id !== id));
    onChange(tags.filter(t => t.id !== id), selectedTagIds.filter(x => x !== id));
  };

  const addTag = () => {
    if (!newTagLabel.trim()) return;
    const t: TagDef = { id: gid(), label: newTagLabel.trim(), color: newTagColor };
    saveCustomTags([...loadCustomTags(), t]);
    onChange([...tags, t], selectedTagIds);
    setNewTagLabel("");
    setNewTagColor("#6366f1");
    setAddingNew(false);
  };

  return (
    <Section title="Tags">
      <div className="flex flex-wrap gap-2">
        {effectiveTags.map(tag => {
          const selected = selectedTagIds.includes(tag.id);
          const editing = editingId === tag.id;
          const custom = isCustom(tag.id);
          return (
            <div key={tag.id} className="group relative">
              {editing ? (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-full border border-zinc-700 bg-zinc-800">
                  <input
                    type="color"
                    value={tag.color}
                    onChange={e => updateTag(tag.id, { color: e.target.value })}
                    className="w-5 h-5 rounded-full border-0 cursor-pointer bg-transparent p-0"
                  />
                  <input
                    autoFocus
                    value={tag.label}
                    onChange={e => updateTag(tag.id, { label: e.target.value })}
                    onKeyDown={e => e.key === "Enter" && setEditingId(null)}
                    className="bg-transparent text-[11px] font-medium outline-none w-28"
                  />
                  <button onClick={() => setEditingId(null)} className="text-emerald-400 hover:text-emerald-300">
                    <Check className="w-3 h-3" />
                  </button>
                  {custom && (
                    <button onClick={() => { setEditingId(null); deleteCustomTag(tag.id); }} className="text-red-400 hover:text-red-300">
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ) : (
                <button
                  onClick={() => toggleSelect(tag.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all ${
                    selected ? "opacity-100 border-white/20" : "opacity-50 border-transparent hover:opacity-75"
                  }`}
                  style={{
                    backgroundColor: selected ? tag.color + "33" : tag.color + "18",
                    color: tag.color,
                    borderColor: selected ? tag.color + "80" : "transparent",
                  }}
                >
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: tag.color }} />
                  {tag.label}
                  {custom ? (
                    <button
                      onClick={e => { e.stopPropagation(); deleteCustomTag(tag.id); }}
                      className="ml-0.5 opacity-60 hover:opacity-100 text-red-400 hover:text-red-300 transition-opacity"
                      title="Delete tag"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  ) : (
                    <button
                      onClick={e => { e.stopPropagation(); setEditingId(tag.id); }}
                      className="ml-0.5 opacity-0 group-hover:opacity-60 hover:!opacity-100 transition-opacity"
                    >
                      <Edit2 className="w-2.5 h-2.5" />
                    </button>
                  )}
                </button>
              )}
            </div>
          );
        })}

        {addingNew ? (
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-full border border-zinc-700 bg-zinc-800">
            <input
              type="color"
              value={newTagColor}
              onChange={e => setNewTagColor(e.target.value)}
              className="w-5 h-5 rounded-full border-0 cursor-pointer bg-transparent p-0"
            />
            <input
              autoFocus
              placeholder="Tag name…"
              value={newTagLabel}
              onChange={e => setNewTagLabel(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") addTag(); if (e.key === "Escape") setAddingNew(false); }}
              className="bg-transparent text-[11px] font-medium outline-none w-24 placeholder:text-zinc-600"
            />
            <button onClick={addTag} className="text-emerald-400 hover:text-emerald-300"><Check className="w-3 h-3" /></button>
            <button onClick={() => setAddingNew(false)} className="text-zinc-500 hover:text-zinc-300"><X className="w-3 h-3" /></button>
          </div>
        ) : (
          <button
            onClick={() => setAddingNew(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium text-zinc-500 border border-dashed border-zinc-700 hover:border-zinc-500 hover:text-zinc-400 transition-colors"
          >
            <Plus className="w-3 h-3" />Add Tag
          </button>
        )}
      </div>
    </Section>
  );
}

/* ─── Images section ─────────────────────────────────────────────────────── */

function ImagesSection({
  images, heroImageIndex, onChange,
}: {
  images: string[];
  heroImageIndex: number;
  onChange: (images: string[], heroIdx: number) => void;
}) {
  const updateUrl = (i: number, val: string) => {
    const next = [...images];
    next[i] = val;
    onChange(next, heroImageIndex);
  };
  const remove = (i: number) => {
    const next = images.filter((_, idx) => idx !== i);
    const heroIdx = heroImageIndex >= i ? Math.max(0, heroImageIndex - 1) : heroImageIndex;
    onChange(next, heroIdx);
  };
  const add = () => onChange([...images, ""], heroImageIndex);

  return (
    <Section title="Images">
      <div className="space-y-2">
        {images.map((url, i) => (
          <div key={i} className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-lg overflow-hidden bg-zinc-800 border border-zinc-700 shrink-0 flex items-center justify-center">
              {url ? (
                <img src={url} alt="" className="w-full h-full object-cover" onError={e => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
              ) : (
                <span className="text-[10px] text-zinc-600">IMG</span>
              )}
            </div>
            <Input
              value={url}
              onChange={e => updateUrl(i, e.target.value)}
              placeholder="https://…"
              className="h-8 text-xs flex-1 bg-zinc-800 border-zinc-700"
            />
            <button
              onClick={() => onChange(images, i)}
              title="Set as hero image"
              className={`shrink-0 text-[10px] px-2 py-0.5 rounded-full border font-semibold transition-colors ${
                heroImageIndex === i
                  ? "bg-amber-500/20 border-amber-500/50 text-amber-400"
                  : "border-zinc-700 text-zinc-600 hover:border-zinc-500 hover:text-zinc-400"
              }`}
            >
              Hero
            </button>
            <button onClick={() => remove(i)} className="text-zinc-600 hover:text-red-400 transition-colors shrink-0">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
      <button
        onClick={add}
        className="flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
      >
        <Plus className="w-3.5 h-3.5" />Add Image URL
      </button>
    </Section>
  );
}

/* ─── Dimensions section ─────────────────────────────────────────────────── */

const CONSTRAINTS = ["Height", "Length", "Width", "Diameter"];

function DimensionsSection({
  dimensions, vrValues, onChange,
}: {
  dimensions: DimensionEntry[];
  vrValues: string[];
  onChange: (dims: DimensionEntry[]) => void;
}) {
  const update = (id: string, patch: Partial<DimensionEntry>) =>
    onChange(dimensions.map(d => d.id === id ? { ...d, ...patch } : d));
  const remove = (id: string) => onChange(dimensions.filter(d => d.id !== id));
  const add = () => onChange([...dimensions, { id: gid(), constraint: "Height", value: "", unit: "Inches" }]);

  return (
    <Section title="Dimensions">
      <div className="space-y-3">
        {dimensions.map((dim, i) => (
          <div key={dim.id} className="space-y-1.5">
            <div className="flex items-center gap-2">
              <select
                value={CONSTRAINTS.includes(dim.constraint) ? dim.constraint : "custom"}
                onChange={e => {
                  if (e.target.value !== "custom") update(dim.id, { constraint: e.target.value });
                }}
                className="h-8 rounded-xl border border-zinc-700 bg-zinc-800 text-xs px-2 pr-6 text-foreground"
              >
                {CONSTRAINTS.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <Input
                value={dim.value}
                onChange={e => update(dim.id, { value: e.target.value })}
                placeholder="Value…"
                className="h-8 text-xs flex-1 bg-zinc-800 border-zinc-700"
              />
              {dimensions.length > 1 && (
                <button onClick={() => remove(dim.id)} className="text-zinc-600 hover:text-red-400 transition-colors shrink-0">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {vrValues.length > 1 && i < vrValues.length && (
              <div className="flex items-center gap-1.5 pl-1">
                <span className="text-[10px] text-zinc-600">From sheet:</span>
                {vrValues.map((v, vi) => (
                  <button
                    key={vi}
                    onClick={() => update(dim.id, { value: v })}
                    className="text-[10px] px-1.5 py-0.5 rounded-md border border-zinc-700 text-zinc-500 hover:border-zinc-500 hover:text-zinc-300 transition-colors"
                  >
                    {v}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {dimensions.length > 1 && (
        <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-red-950/30 border border-red-800/40">
          <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
          <p className="text-xs text-red-300 leading-relaxed">
            This project requires two size variants. Scale up the 3D models from the smaller version and be sure to readjust the base mold so it stays the standard size.
          </p>
        </div>
      )}

      <button
        onClick={add}
        className="flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
      >
        <Plus className="w-3.5 h-3.5" />Add Dimension
      </button>
    </Section>
  );
}

/* ─── Main page ──────────────────────────────────────────────────────────── */

export function AdminProjectTemplatePage() {
  const { key } = useParams<{ key: string }>();
  const productName = decodeURIComponent(key ?? "").split("||")[0];
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const { data: product, isLoading: productLoading } = useSheetProduct(productName);

  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftLoading, setDraftLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // Load existing draft from server
  useEffect(() => {
    if (!productName) return;
    fetch(`/api/admin/project-templates/${encodeURIComponent(productName)}`, { headers: getHeaders() })
      .then(r => r.json())
      .then(({ data }) => {
        if (data) setDraft(data as Draft);
        setDraftLoading(false);
      })
      .catch(() => setDraftLoading(false));
  }, [productName]);

  // Once product loaded and no draft exists, build default
  useEffect(() => {
    if (!draftLoading && !draft && product) {
      setDraft(buildDefaultDraft(product));
    }
  }, [draftLoading, draft, product]);

  const set = useCallback(<K extends keyof Draft>(key: K, val: Draft[K]) => {
    setDraft(d => d ? { ...d, [key]: val } : d);
  }, []);

  const handleSaveDraft = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/project-templates/${encodeURIComponent(productName)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getHeaders() },
        body: JSON.stringify({ data: draft }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? "Save failed");
      toast({ title: "Draft saved" });
    } catch (e: any) {
      toast({ title: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      // Save draft first
      await fetch(`/api/admin/project-templates/${encodeURIComponent(productName)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getHeaders() },
        body: JSON.stringify({ data: draft }),
      });
      // Then publish
      setPublishing(true);
      const res = await fetch(`/api/admin/project-templates/${encodeURIComponent(productName)}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getHeaders() },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Publish failed");
      toast({ title: "Project published!" });
      setLocation(`/admin/projects/${json.projectId}`);
    } catch (e: any) {
      toast({ title: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
      setPublishing(false);
    }
  };

  if (productLoading || draftLoading) {
    return (
      <div className="flex-1 flex items-center justify-center py-32">
        <div className="w-5 h-5 rounded-full border-2 border-foreground/20 border-t-foreground animate-spin" />
      </div>
    );
  }

  if (!draft && !product) {
    return (
      <div className="flex-1 flex items-center justify-center py-32 text-muted-foreground text-sm">
        Product not found.
      </div>
    );
  }

  if (!draft) return null;

  const vrValues = parseVR(product?.variants ?? "");
  const earthCoords = draft.coordinates.trim().replace(/\s+/g, "");
  const googleSearchQuery = [draft.buildingName, draft.locationCity, draft.locationState].filter(Boolean).join(" ");
  const displayName = product?.product_name ?? productName;

  return (
    <div className="h-full flex flex-col">
      {/* Sticky header */}
      <div className="sticky top-0 z-10 bg-background/90 backdrop-blur border-b border-border px-6 py-3 flex items-center gap-3">
        <Link href="/admin/projects">
          <button className="p-1.5 text-muted-foreground hover:text-foreground transition-colors rounded-md hover:bg-secondary shrink-0">
            <ArrowLeft className="w-4 h-4" />
          </button>
        </Link>
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-semibold truncate">{displayName}</p>
          <p className="text-[11px] text-muted-foreground">Configure Project Brief</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={handleSaveDraft}
            disabled={saving || publishing}
            className="h-8 gap-1.5 text-xs rounded-xl"
          >
            <Save className="w-3.5 h-3.5" />
            {saving && !publishing ? "Saving…" : "Save Draft"}
          </Button>
          <Button
            size="sm"
            onClick={handlePublish}
            disabled={saving || publishing}
            className="h-8 gap-1.5 text-xs rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white"
          >
            <Rocket className="w-3.5 h-3.5" />
            {publishing ? "Publishing…" : "Publish Project"}
          </Button>
        </div>
      </div>

      {/* Form body */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-6 py-8 space-y-8">

          {/* Project Type */}
          <Section title="Project Type">
            <div>
              <FieldLabel>Template</FieldLabel>
              <select
                value={draft.projectType}
                onChange={e => set("projectType", e.target.value as Draft["projectType"])}
                className="h-9 rounded-xl border border-zinc-700 bg-zinc-800 text-sm px-3 pr-8 text-foreground w-48"
              >
                <option value="building_lamp">Building Lamp Project</option>
                <option value="custom">Custom</option>
              </select>
            </div>
          </Section>

          {/* Complexity Rating */}
          <Section title="Complexity Rating">
            <div className="flex items-center gap-3">
              <select
                value={draft.complexityRating}
                onChange={e => set("complexityRating", e.target.value)}
                className="h-9 rounded-xl border border-zinc-700 bg-zinc-800 text-sm px-3 pr-8 text-foreground w-40"
              >
                <option value="">Not set</option>
                <option value="1">1 / 5 — Very Easy</option>
                <option value="2">2 / 5 — Easy</option>
                <option value="3">3 / 5 — Medium</option>
                <option value="4">4 / 5 — Hard</option>
                <option value="5">5 / 5 — Very Hard</option>
              </select>
              <span className="text-xs text-muted-foreground">Leave unset to hide on the public page</span>
            </div>
          </Section>

          {/* Tags */}
          <TagsSection
            tags={draft.tags}
            selectedTagIds={draft.selectedTagIds}
            onChange={(tags, selectedTagIds) => setDraft(d => d ? { ...d, tags, selectedTagIds } : d)}
          />

          {/* Summary */}
          <Section title="Summary">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <FieldLabel>Project Title</FieldLabel>
                <Input
                  value={draft.buildingName}
                  onChange={e => set("buildingName", e.target.value)}
                  placeholder="e.g. Brooklyn Bridge"
                  className="h-9 bg-zinc-800 border-zinc-700 text-sm"
                />
              </div>
              <div>
                <FieldLabel>City</FieldLabel>
                <Input
                  value={draft.locationCity}
                  onChange={e => set("locationCity", e.target.value)}
                  placeholder="New York"
                  className="h-9 bg-zinc-800 border-zinc-700 text-sm"
                />
              </div>
              <div>
                <FieldLabel>State</FieldLabel>
                <Input
                  value={draft.locationState}
                  onChange={e => set("locationState", e.target.value)}
                  placeholder="NY"
                  className="h-9 bg-zinc-800 border-zinc-700 text-sm"
                />
              </div>
              <div className="col-span-2">
                <FieldLabel>Coordinates</FieldLabel>
                <Input
                  value={draft.coordinates}
                  onChange={e => set("coordinates", e.target.value)}
                  placeholder="40.7128, -74.0060"
                  className="h-9 bg-zinc-800 border-zinc-700 text-sm"
                />
              </div>
              <div>
                <FieldLabel>Light Type</FieldLabel>
                <select
                  value={draft.lightType}
                  onChange={e => set("lightType", e.target.value as "standard" | "special")}
                  className="h-9 w-full rounded-xl border border-zinc-700 bg-zinc-800 text-sm px-3 pr-8 text-foreground"
                >
                  <option value="standard">Standard Base</option>
                  <option value="special">Special Light Unit</option>
                </select>
              </div>
              <div>
                <FieldLabel>Proposed Pay (USD)</FieldLabel>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm text-muted-foreground">$</span>
                  <Input
                    value={draft.proposedPay}
                    onChange={e => set("proposedPay", e.target.value)}
                    placeholder="25"
                    className="h-9 bg-zinc-800 border-zinc-700 text-sm"
                  />
                </div>
              </div>
            </div>
          </Section>

          {/* Images */}
          <ImagesSection
            images={draft.images}
            heroImageIndex={draft.heroImageIndex}
            onChange={(images, heroImageIndex) => setDraft(d => d ? { ...d, images, heroImageIndex } : d)}
          />

          {/* Light Unit Specifications (conditional) */}
          {draft.lightType === "special" && (
            <Section title="Light Unit Specifications">
              <div>
                <FieldLabel>Description</FieldLabel>
                <Textarea
                  value={draft.lightUnitDescription}
                  onChange={e => set("lightUnitDescription", e.target.value)}
                  rows={4}
                  className="bg-zinc-800 border-zinc-700 text-sm resize-none"
                />
              </div>
              <div>
                <FieldLabel>Link to Light Unit</FieldLabel>
                <div className="flex items-center gap-2">
                  <Input
                    value={draft.lightUnitLink}
                    onChange={e => set("lightUnitLink", e.target.value)}
                    placeholder="https://…"
                    className="h-9 bg-zinc-800 border-zinc-700 text-sm flex-1"
                  />
                  {draft.lightUnitLink && (
                    <a href={draft.lightUnitLink} target="_blank" rel="noopener noreferrer"
                      className="h-9 w-9 flex items-center justify-center rounded-xl border border-zinc-700 text-zinc-500 hover:text-blue-400 hover:border-blue-500/40 transition-colors shrink-0">
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </Section>
          )}

          {/* Dimensions */}
          <DimensionsSection
            dimensions={draft.dimensions}
            vrValues={vrValues}
            onChange={dims => set("dimensions", dims)}
          />

          {/* Resources */}
          <Section title="Resources">
            {/* Provided Model */}
            <div>
              <FieldLabel>Provided Model</FieldLabel>
              <div className="flex gap-3">
                {(["Yes", "No"] as const).map(opt => (
                  <label key={opt} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={draft.providedModel === (opt === "Yes")}
                      onChange={() => set("providedModel", opt === "Yes")}
                      className="accent-blue-500"
                    />
                    <span className="text-sm">{opt}</span>
                  </label>
                ))}
              </div>
              {draft.providedModel && (
                <div className="mt-3 space-y-2">
                  {draft.providedModelFiles.map((f, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <Input
                        value={f}
                        onChange={e => {
                          const next = [...draft.providedModelFiles];
                          next[i] = e.target.value;
                          set("providedModelFiles", next);
                        }}
                        placeholder="https://…"
                        className="h-8 text-xs bg-zinc-800 border-zinc-700 flex-1"
                      />
                      {f && (
                        <a href={f} target="_blank" rel="noopener noreferrer"
                          className="h-8 w-8 flex items-center justify-center rounded-lg border border-zinc-700 text-zinc-500 hover:text-blue-400 transition-colors shrink-0">
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      <button
                        onClick={() => set("providedModelFiles", draft.providedModelFiles.filter((_, j) => j !== i))}
                        className="text-zinc-600 hover:text-red-400 transition-colors shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => set("providedModelFiles", [...draft.providedModelFiles, ""])}
                    className="flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />Add File
                  </button>
                </div>
              )}
            </div>

            {/* Google Earth */}
            <div>
              <FieldLabel>On Google Earth</FieldLabel>
              <div className="flex gap-3">
                {(["Yes", "No"] as const).map(opt => (
                  <label key={opt} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={draft.onGoogleEarth === (opt === "Yes")}
                      onChange={() => set("onGoogleEarth", opt === "Yes")}
                      className="accent-blue-500"
                    />
                    <span className="text-sm">{opt}</span>
                  </label>
                ))}
              </div>
              {draft.onGoogleEarth && earthCoords && (
                <a
                  href={`https://earth.google.com/web/search/${earthCoords}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 transition-colors"
                >
                  <ExternalLink className="w-3 h-3" />
                  Open in Google Earth
                </a>
              )}
              {draft.onGoogleEarth && !earthCoords && (
                <p className="mt-1 text-[11px] text-amber-400/70">Enter coordinates in Summary to generate the link.</p>
              )}
            </div>

            {/* Additional Photo References */}
            <div>
              <FieldLabel>Additional Photo References</FieldLabel>
              <div className="space-y-2">
                {draft.additionalPhotoRefs.map((ref, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Input
                      value={ref}
                      onChange={e => {
                        const next = [...draft.additionalPhotoRefs];
                        next[i] = e.target.value;
                        set("additionalPhotoRefs", next);
                      }}
                      placeholder={`Reference ${i + 1} URL…`}
                      className="h-8 text-xs bg-zinc-800 border-zinc-700 flex-1"
                    />
                    <button
                      onClick={() => set("additionalPhotoRefs", draft.additionalPhotoRefs.filter((_, j) => j !== i))}
                      className="text-zinc-600 hover:text-red-400 transition-colors shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                onClick={() => set("additionalPhotoRefs", [...draft.additionalPhotoRefs, ""])}
                className="mt-2 flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />Add Reference
              </button>
            </div>

            {/* Google Search */}
            <div>
              <FieldLabel>Search on Google</FieldLabel>
              {googleSearchQuery ? (
                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(googleSearchQuery)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 transition-colors"
                >
                  <ExternalLink className="w-3 h-3" />
                  {googleSearchQuery}
                </a>
              ) : (
                <p className="text-[11px] text-zinc-600">Fill in building name and location to generate search link.</p>
              )}
            </div>
          </Section>

          {/* Additional Notes */}
          <Section title="Additional Notes">
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={draft.hasNotes}
                onChange={e => set("hasNotes", e.target.checked)}
                className="w-4 h-4 accent-blue-500 rounded"
              />
              <span className="text-sm">Add additional notes</span>
            </label>

            {draft.hasNotes && (
              <div className="space-y-3 pt-1">
                {draft.notePhoto && (
                  <div className="relative w-full rounded-xl overflow-hidden border border-zinc-700/60 bg-zinc-800">
                    <img src={draft.notePhoto} alt="Note photo" className="w-auto max-h-96 max-w-full mx-auto block" />
                    <button
                      onClick={() => set("notePhoto", "")}
                      className="absolute top-2 right-2 w-6 h-6 flex items-center justify-center rounded-full bg-black/60 text-white hover:bg-red-500/80 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
                {draft.notes.map((note, i) => (
                  <div key={note.id} className="space-y-1.5 p-3 rounded-xl bg-zinc-800/60 border border-zinc-700/60">
                    <div className="flex items-center gap-2">
                      <select
                        value={note.category}
                        onChange={e => {
                          const next = [...draft.notes];
                          next[i] = { ...note, category: e.target.value };
                          set("notes", next);
                        }}
                        className="h-8 flex-1 rounded-lg border border-zinc-700 bg-zinc-800 text-xs px-2 pr-6 text-foreground"
                      >
                        {NOTE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                      <button
                        onClick={() => set("notes", draft.notes.filter((_, j) => j !== i))}
                        className="text-zinc-600 hover:text-red-400 transition-colors shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <Textarea
                      value={note.text}
                      onChange={e => {
                        const next = [...draft.notes];
                        next[i] = { ...note, text: e.target.value };
                        set("notes", next);
                      }}
                      placeholder="Enter note…"
                      rows={2}
                      className="bg-zinc-800 border-zinc-700 text-xs resize-none"
                    />
                  </div>
                ))}
                <div className="flex items-center gap-3 pt-1">
                  <button
                    onClick={() => set("notes", [...draft.notes, { id: gid(), category: NOTE_CATEGORIES[0], text: "" }])}
                    className="flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />Add Note
                  </button>
                  <label className="flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5" />
                    {draft.notePhoto ? "Replace Photo" : "Add Photo"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async e => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const fd = new FormData();
                        fd.append("file", file);
                        const res = await fetch("/api/storage/public-objects/upload", {
                          method: "POST",
                          headers: getHeaders() as Record<string, string>,
                          body: fd,
                        });
                        if (res.ok) {
                          const { url } = await res.json();
                          set("notePhoto", url);
                        }
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              </div>
            )}
          </Section>

          {/* General Requirements */}
          <Section title="General Requirements">
            <div className="space-y-2">
              {draft.generalRequirements.map((req, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="text-zinc-600 text-sm shrink-0">•</span>
                  <Input
                    value={req}
                    onChange={e => {
                      const next = [...draft.generalRequirements];
                      next[i] = e.target.value;
                      set("generalRequirements", next);
                    }}
                    className="h-8 text-xs flex-1 bg-zinc-800 border-zinc-700"
                  />
                  <button
                    onClick={() => set("generalRequirements", draft.generalRequirements.filter((_, j) => j !== i))}
                    className="text-zinc-600 hover:text-red-400 transition-colors shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <button
              onClick={() => set("generalRequirements", [...draft.generalRequirements, ""])}
              className="flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />Add Requirement
            </button>
          </Section>

          {/* Bottom action bar */}
          <div className="flex items-center justify-end gap-3 pt-4 pb-8">
            <Button
              variant="outline"
              onClick={handleSaveDraft}
              disabled={saving || publishing}
              className="gap-1.5 rounded-xl"
            >
              <Save className="w-4 h-4" />
              {saving && !publishing ? "Saving…" : "Save Draft"}
            </Button>
            <Button
              onClick={handlePublish}
              disabled={saving || publishing}
              className="gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              <Rocket className="w-4 h-4" />
              {publishing ? "Publishing…" : "Publish Project"}
            </Button>
          </div>

        </div>
      </div>
    </div>
  );
}

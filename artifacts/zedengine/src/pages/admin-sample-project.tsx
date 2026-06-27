import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { FlaskConical, Save, Plus, Trash2, ImageIcon } from "lucide-react";

function getHeaders(): HeadersInit {
  const role = localStorage.getItem("zedengine_role");
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (role) headers["X-Role"] = role;
  return headers;
}

type SampleProduct = {
  product_name: string;
  variant_type: string;
  variants: string;
  Tags: string;
  image_url_1: string;
  image_url_2: string;
  image_url_3: string;
  image_url_4: string;
  image_url_5: string;
  hero_image_number: number;
  Payout: number;
  "Date Created": string;
  "Section-heading-1": string;
  "Body-1": string;
  "Link-1": string;
  "Section-heading-2": string;
  "Body-2": string;
  "Link-2": string;
  "Section-heading-3": string;
  "Body-3": string;
  "Section-heading-4": string;
  "Body-4": string;
  "Section-heading-5": string;
  "Body-5": string;
  "Section-heading-6": string;
  "Body-6": string;
};

function emptyProduct(): SampleProduct {
  return {
    product_name: "",
    variant_type: "",
    variants: "",
    Tags: "",
    image_url_1: "",
    image_url_2: "",
    image_url_3: "",
    image_url_4: "",
    image_url_5: "",
    hero_image_number: 1,
    Payout: 0,
    "Date Created": new Date().toISOString(),
    "Section-heading-1": "",
    "Body-1": "",
    "Link-1": "",
    "Section-heading-2": "",
    "Body-2": "",
    "Link-2": "",
    "Section-heading-3": "",
    "Body-3": "",
    "Section-heading-4": "",
    "Body-4": "",
    "Section-heading-5": "",
    "Body-5": "",
    "Section-heading-6": "",
    "Body-6": "",
  };
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">{label}</label>
      {children}
    </div>
  );
}

function ProductEditor({
  product,
  index,
  onChange,
  onRemove,
}: {
  product: SampleProduct;
  index: number;
  onChange: (p: SampleProduct) => void;
  onRemove: () => void;
}) {
  function set<K extends keyof SampleProduct>(key: K, value: SampleProduct[K]) {
    onChange({ ...product, [key]: value });
  }

  const sections = [1, 2, 3, 4, 5, 6] as const;

  return (
    <div className="border border-zinc-800 rounded-2xl p-6 space-y-6 bg-zinc-900/50">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">
          Project {index + 1}{product.product_name ? ` — ${product.product_name}` : ""}
        </h3>
        <Button variant="ghost" size="sm" onClick={onRemove} className="text-red-400 hover:text-red-300 hover:bg-red-400/10">
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>

      {/* Core fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Product Name *">
          <Input
            value={product.product_name}
            onChange={(e) => set("product_name", e.target.value)}
            placeholder="Sample Project"
            className="bg-zinc-900 border-zinc-700"
          />
        </Field>
        <Field label="Payout ($) *">
          <Input
            type="number"
            min={0}
            value={product.Payout || ""}
            onChange={(e) => set("Payout", parseFloat(e.target.value) || 0)}
            placeholder="50"
            className="bg-zinc-900 border-zinc-700"
          />
        </Field>
        <Field label="Variant Type">
          <Input
            value={product.variant_type}
            onChange={(e) => set("variant_type", e.target.value)}
            placeholder="Height"
            className="bg-zinc-900 border-zinc-700"
          />
        </Field>
        <Field label="Variants (comma-separated)">
          <Input
            value={product.variants}
            onChange={(e) => set("variants", e.target.value)}
            placeholder="14 Inches, 16 Inches"
            className="bg-zinc-900 border-zinc-700"
          />
        </Field>
        <Field label="Tags (comma-separated)">
          <Input
            value={product.Tags}
            onChange={(e) => set("Tags", e.target.value)}
            placeholder="Model from Scratch"
            className="bg-zinc-900 border-zinc-700"
          />
        </Field>
        <Field label="Hero Image # (1–5)">
          <Input
            type="number"
            min={1}
            max={5}
            value={product.hero_image_number}
            onChange={(e) => set("hero_image_number", parseInt(e.target.value) || 1)}
            className="bg-zinc-900 border-zinc-700"
          />
        </Field>
      </div>

      {/* Image URLs */}
      <div>
        <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-1.5">
          <ImageIcon className="w-3 h-3" />
          Image URLs
        </p>
        <div className="space-y-2">
          {([1, 2, 3, 4, 5] as const).map((n) => (
            <div key={n} className="flex items-center gap-2">
              <span className="text-[11px] text-muted-foreground w-5 shrink-0 text-right">{n}</span>
              <Input
                value={(product as any)[`image_url_${n}`]}
                onChange={(e) => set(`image_url_${n}` as any, e.target.value)}
                placeholder={`https://...image-${n}.png`}
                className="bg-zinc-900 border-zinc-700 font-mono text-[12px]"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Sections */}
      <div>
        <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider mb-3">Content Sections</p>
        <div className="space-y-4">
          {sections.map((n) => (
            <div key={n} className="border border-zinc-800 rounded-xl p-4 space-y-3">
              <p className="text-[11px] font-semibold text-muted-foreground">Section {n}</p>
              <Field label="Heading">
                <Input
                  value={(product as any)[`Section-heading-${n}`]}
                  onChange={(e) => set(`Section-heading-${n}` as any, e.target.value)}
                  placeholder={`Section ${n} heading`}
                  className="bg-zinc-900 border-zinc-700"
                />
              </Field>
              <Field label="Body">
                <Textarea
                  value={(product as any)[`Body-${n}`]}
                  onChange={(e) => set(`Body-${n}` as any, e.target.value)}
                  placeholder="Body text..."
                  rows={3}
                  className="bg-zinc-900 border-zinc-700 resize-none"
                />
              </Field>
              {n <= 2 && (
                <Field label="Link URL">
                  <Input
                    value={(product as any)[`Link-${n}`]}
                    onChange={(e) => set(`Link-${n}` as any, e.target.value)}
                    placeholder="https://..."
                    className="bg-zinc-900 border-zinc-700 font-mono text-[12px]"
                  />
                </Field>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminSampleProjectPage() {
  const { toast } = useToast();
  const [products, setProducts] = useState<SampleProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/admin/sample-projects", { headers: getHeaders() })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.data) && d.data.length > 0) {
          setProducts(d.data);
        } else {
          setProducts([emptyProduct()]);
        }
      })
      .catch(() => setProducts([emptyProduct()]))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave() {
    const invalid = products.filter((p) => !p.product_name.trim());
    if (invalid.length > 0) {
      toast({ title: "Each project needs a product name", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/sample-projects", {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify({ data: products }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as any).error ?? "Save failed");
      }
      toast({ title: `Saved ${products.length} sample project${products.length === 1 ? "" : "s"}` });
    } catch (err: any) {
      toast({ title: err.message ?? "Save failed", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center py-32">
        <div className="w-5 h-5 rounded-full border-2 border-foreground/20 border-t-foreground animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-full">
      <div className="px-8 pt-10 pb-6 border-b border-border flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <FlaskConical className="w-5 h-5 text-amber-400" />
            <h1 className="text-2xl font-semibold tracking-tight">Sample Project</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Configure the project(s) shown to workers in sample mode.
            This data is stored in the database — it does not depend on Google Sheets tab access.
          </p>
        </div>
        <Button onClick={handleSave} disabled={saving} className="shrink-0 gap-2">
          <Save className="w-4 h-4" />
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>

      <div className="max-w-3xl mx-auto px-8 py-8 space-y-6">
        {products.map((p, i) => (
          <ProductEditor
            key={i}
            product={p}
            index={i}
            onChange={(updated) => setProducts((prev) => prev.map((x, j) => j === i ? updated : x))}
            onRemove={() => setProducts((prev) => prev.filter((_, j) => j !== i))}
          />
        ))}

        <Button
          variant="outline"
          className="w-full gap-2 border-dashed"
          onClick={() => setProducts((prev) => [...prev, emptyProduct()])}
        >
          <Plus className="w-4 h-4" />
          Add Another Sample Project
        </Button>

        <div className="flex justify-end pt-2">
          <Button onClick={handleSave} disabled={saving} className="gap-2">
            <Save className="w-4 h-4" />
            {saving ? "Saving…" : "Save Changes"}
          </Button>
        </div>
      </div>
    </div>
  );
}

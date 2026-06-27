import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2, ChevronUp, ChevronDown, Save, Check, Image, Upload, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Question {
  id?: number;
  text: string;
  type: "single" | "multi";
  image: string;
  options: string[];
  correctAnswer: string | string[] | null;
}

const EMPTY_QUESTION = (): Question => ({
  text: "",
  type: "single",
  image: "",
  options: ["", ""],
  correctAnswer: null,
});

function CorrectAnswerSelector({
  question,
  onChange,
}: {
  question: Question;
  onChange: (ca: string | string[] | null) => void;
}) {
  const filled = question.options.filter((o) => o.trim());
  if (filled.length === 0) {
    return <p className="text-xs text-muted-foreground">Add options above to set a correct answer.</p>;
  }

  if (question.type === "single") {
    return (
      <div className="space-y-1.5">
        {filled.map((opt) => (
          <label key={opt} className="flex items-center gap-2.5 cursor-pointer group">
            <div
              className={[
                "w-4 h-4 rounded-full border flex items-center justify-center transition-colors",
                question.correctAnswer === opt
                  ? "border-emerald-500 bg-emerald-500"
                  : "border-border group-hover:border-muted-foreground",
              ].join(" ")}
              onClick={() => onChange(question.correctAnswer === opt ? null : opt)}
            >
              {question.correctAnswer === opt && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
            </div>
            <span
              className="text-sm text-foreground cursor-pointer"
              onClick={() => onChange(question.correctAnswer === opt ? null : opt)}
            >
              {opt}
            </span>
          </label>
        ))}
        <p className="text-xs text-muted-foreground pt-1">
          Select the correct answer, or leave blank to skip scoring for this question.
        </p>
      </div>
    );
  }

  // Multi
  const selected = Array.isArray(question.correctAnswer) ? question.correctAnswer : [];
  return (
    <div className="space-y-1.5">
      {filled.map((opt) => {
        const isSelected = selected.includes(opt);
        return (
          <label key={opt} className="flex items-center gap-2.5 cursor-pointer group">
            <div
              className={[
                "w-4 h-4 rounded border flex items-center justify-center transition-colors",
                isSelected
                  ? "border-emerald-500 bg-emerald-500"
                  : "border-border group-hover:border-muted-foreground",
              ].join(" ")}
              onClick={() => {
                const next = isSelected ? selected.filter((s) => s !== opt) : [...selected, opt];
                onChange(next.length > 0 ? next : null);
              }}
            >
              {isSelected && <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />}
            </div>
            <span
              className="text-sm text-foreground cursor-pointer"
              onClick={() => {
                const next = isSelected ? selected.filter((s) => s !== opt) : [...selected, opt];
                onChange(next.length > 0 ? next : null);
              }}
            >
              {opt}
            </span>
          </label>
        );
      })}
      <p className="text-xs text-muted-foreground pt-1">
        Check all correct answers, or leave blank to skip scoring.
      </p>
    </div>
  );
}

/* ─── Image upload field ────────────────────────────────────────────────── */
function ImageUploadField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();

  async function handleFile(file: File) {
    setUploading(true);
    try {
      const role = localStorage.getItem("zedengine_role") ?? "admin";
      const fd = new FormData();
      fd.append("file", file);
      const r = await fetch("/api/storage/public-objects/upload", {
        method: "POST",
        headers: { "X-Role": role },
        body: fd,
      });
      if (!r.ok) throw new Error(await r.text());
      const data = await r.json();
      onChange(data.name);
      toast({ title: "Image uploaded", description: data.name });
    } catch (e: any) {
      toast({ title: "Upload failed", description: e.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  }

  const previewUrl = value ? `/api/storage/public-objects/${value}` : null;

  return (
    <div className="flex gap-2 items-start">
      <div className="flex-1 space-y-1.5">
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="e.g. skill-1.png (or upload →)"
        />
        {previewUrl && (
          <img
            src={previewUrl}
            alt="preview"
            className="h-16 w-auto rounded-md object-cover border border-border"
            onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
          />
        )}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ""; }}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="shrink-0 gap-1.5"
        onClick={() => fileRef.current?.click()}
        disabled={uploading}
      >
        {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
        {uploading ? "Uploading…" : "Upload"}
      </Button>
    </div>
  );
}

function QuestionEditor({
  question,
  index,
  total,
  onUpdate,
  onDelete,
  onMoveUp,
  onMoveDown,
}: {
  question: Question;
  index: number;
  total: number;
  onUpdate: (q: Question) => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  function updateOption(i: number, val: string) {
    const opts = [...question.options];
    opts[i] = val;
    // If correct answer uses the old value, clear it
    let ca = question.correctAnswer;
    if (typeof ca === "string" && ca === question.options[i]) ca = null;
    if (Array.isArray(ca)) ca = ca.filter((v) => v !== question.options[i]);
    onUpdate({ ...question, options: opts, correctAnswer: ca });
  }

  function addOption() {
    onUpdate({ ...question, options: [...question.options, ""] });
  }

  function removeOption(i: number) {
    const removed = question.options[i];
    const opts = question.options.filter((_, j) => j !== i);
    let ca = question.correctAnswer;
    if (typeof ca === "string" && ca === removed) ca = null;
    if (Array.isArray(ca)) ca = ca.filter((v) => v !== removed);
    onUpdate({ ...question, options: opts, correctAnswer: ca });
  }

  const preview = question.text.slice(0, 60) || "Untitled question";

  return (
    <div className="border border-border rounded-xl overflow-hidden">
      {/* Header bar */}
      <div
        className="flex items-center gap-3 px-4 py-3 bg-card cursor-pointer hover:bg-secondary/60 transition-colors"
        onClick={() => setExpanded((v) => !v)}
      >
        <span className="w-6 h-6 rounded-md bg-secondary flex items-center justify-center text-[11px] font-semibold text-muted-foreground shrink-0">
          {index + 1}
        </span>
        <p className="flex-1 text-sm truncate text-foreground">{preview}{question.text.length > 60 ? "…" : ""}</p>
        <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={onMoveUp}
            disabled={index === 0}
            className="p-1 rounded text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"
          >
            <ChevronUp className="w-4 h-4" />
          </button>
          <button
            onClick={onMoveDown}
            disabled={index === total - 1}
            className="p-1 rounded text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
          <button
            onClick={onDelete}
            className="p-1 rounded text-muted-foreground hover:text-red-400 transition-colors ml-1"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      {expanded && (
        <div className="px-5 py-5 space-y-5 border-t border-border bg-background">
          {/* Question text */}
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground uppercase tracking-wide">Question text</Label>
            <Textarea
              value={question.text}
              onChange={(e) => onUpdate({ ...question, text: e.target.value })}
              placeholder="Write your question here…"
              rows={2}
              className="resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Type */}
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wide">Answer type</Label>
              <Select
                value={question.type}
                onValueChange={(v) => onUpdate({ ...question, type: v as "single" | "multi", correctAnswer: null })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="single">Single choice</SelectItem>
                  <SelectItem value="multi">Multiple choice</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Image */}
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                <Image className="w-3 h-3" />
                Question image
              </Label>
              <ImageUploadField
                value={question.image}
                onChange={(v) => onUpdate({ ...question, image: v })}
              />
            </div>
          </div>

          {/* Options */}
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground uppercase tracking-wide">Answer options</Label>
            {question.options.map((opt, i) => (
              <div key={i} className="flex gap-2">
                <Input
                  value={opt}
                  onChange={(e) => updateOption(i, e.target.value)}
                  placeholder={`Option ${i + 1}`}
                  className="flex-1"
                />
                <button
                  onClick={() => removeOption(i)}
                  disabled={question.options.length <= 2}
                  className="p-2 rounded-lg text-muted-foreground hover:text-red-400 disabled:opacity-30 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={addOption} className="gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              Add option
            </Button>
          </div>

          {/* Correct answer */}
          <div className="space-y-2 border-t border-border pt-4">
            <Label className="text-xs text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
              <Check className="w-3 h-3 text-emerald-500" />
              Correct answer (for scoring)
            </Label>
            <CorrectAnswerSelector
              question={question}
              onChange={(ca) => onUpdate({ ...question, correctAnswer: ca })}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminScreeningPage() {
  const { toast } = useToast();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [passThreshold, setPassThreshold] = useState(60);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    function getHeaders() {
      const role = localStorage.getItem("zedengine_role");
      const h: Record<string, string> = {};
      if (role) h["X-Role"] = role;
      return h;
    }
    fetch("/api/screening", { headers: getHeaders() })
      .then((r) => r.json())
      .then((d) => {
        setQuestions(
          (d.questions ?? []).map((q: any) => ({
            id: q.id,
            text: q.text ?? "",
            type: q.type ?? "single",
            image: q.image ?? "",
            options: q.options ?? [],
            correctAnswer: q.correctAnswer ?? null,
          }))
        );
        setPassThreshold(d.passThreshold ?? 60);
      })
      .catch(() => toast({ title: "Failed to load screening config", variant: "destructive" }))
      .finally(() => setLoading(false));
  }, []);

  function moveQuestion(from: number, to: number) {
    const qs = [...questions];
    const [item] = qs.splice(from, 1);
    qs.splice(to, 0, item);
    setQuestions(qs);
  }

  function updateQuestion(i: number, q: Question) {
    const qs = [...questions];
    qs[i] = q;
    setQuestions(qs);
  }

  function deleteQuestion(i: number) {
    setQuestions((qs) => qs.filter((_, j) => j !== i));
  }

  function addQuestion() {
    setQuestions((qs) => [...qs, EMPTY_QUESTION()]);
  }

  async function handleSave() {
    setSaving(true);
    try {
      const role = localStorage.getItem("zedengine_role");
      const res = await fetch("/api/screening", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(role ? { "X-Role": role } : {}),
        },
        body: JSON.stringify({
          questions: questions.map((q) => ({
            text: q.text,
            type: q.type,
            image: q.image || null,
            options: q.options.filter((o) => o.trim()),
            correctAnswer: q.correctAnswer ?? null,
          })),
          passThreshold,
        }),
      });
      if (!res.ok) throw new Error("Save failed");
      const d = await res.json();
      setQuestions(
        d.questions.map((q: any) => ({
          id: q.id,
          text: q.text,
          type: q.type,
          image: q.image ?? "",
          options: q.options,
          correctAnswer: q.correctAnswer ?? null,
        }))
      );
      setPassThreshold(d.passThreshold);
      toast({ title: "Screening config saved" });
    } catch {
      toast({ title: "Failed to save", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-full">
        <div className="text-muted-foreground text-sm">Loading…</div>
      </div>
    );
  }

  const scoreable = questions.filter((q) =>
    q.correctAnswer !== null && q.correctAnswer !== undefined &&
    (Array.isArray(q.correctAnswer) ? q.correctAnswer.length > 0 : q.correctAnswer !== "")
  ).length;

  return (
    <div className="min-h-full">
      {/* Header */}
      <div className="px-8 pt-10 pb-6 border-b border-border flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Screening Questions</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {questions.length} question{questions.length !== 1 ? "s" : ""}
            {scoreable > 0 && ` · ${scoreable} scored`}
          </p>
        </div>
        <Button onClick={handleSave} disabled={saving} className="gap-2">
          <Save className="w-4 h-4" />
          {saving ? "Saving…" : "Save changes"}
        </Button>
      </div>

      <div className="px-8 py-8 max-w-3xl space-y-8">
        {/* Pass threshold */}
        <div className="rounded-xl border border-border bg-card p-6 space-y-4">
          <div>
            <p className="text-sm font-semibold">Admission threshold</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Applicants who score at or above this percentage are admitted to sample mode.
              Those below see a soft rejection page.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={passThreshold}
              onChange={(e) => setPassThreshold(Number(e.target.value))}
              className="flex-1 accent-foreground"
            />
            <div className="w-16">
              <Input
                type="number"
                min={0}
                max={100}
                value={passThreshold}
                onChange={(e) => setPassThreshold(Math.min(100, Math.max(0, Number(e.target.value))))}
                className="text-center text-sm font-semibold"
              />
            </div>
            <span className="text-sm text-muted-foreground">%</span>
          </div>
          {scoreable === 0 && (
            <p className="text-xs text-amber-500">
              ⚠ No questions have a correct answer set — all applicants will be admitted regardless of threshold.
            </p>
          )}
        </div>

        {/* Questions */}
        <div className="space-y-3">
          <p className="text-sm font-semibold">Questions</p>
          {questions.length === 0 && (
            <div className="rounded-xl border border-dashed border-border py-10 text-center">
              <p className="text-sm text-muted-foreground">No questions yet. Add your first question below.</p>
            </div>
          )}
          {questions.map((q, i) => (
            <QuestionEditor
              key={q.id ?? i}
              question={q}
              index={i}
              total={questions.length}
              onUpdate={(updated) => updateQuestion(i, updated)}
              onDelete={() => deleteQuestion(i)}
              onMoveUp={() => moveQuestion(i, i - 1)}
              onMoveDown={() => moveQuestion(i, i + 1)}
            />
          ))}
          <Button variant="outline" onClick={addQuestion} className="gap-2 w-full">
            <Plus className="w-4 h-4" />
            Add question
          </Button>
        </div>
      </div>
    </div>
  );
}

import { useState, useRef } from "react";
import { Paperclip, Send, Image, X } from "lucide-react";

export type AttachedFile = { url: string; name: string };

interface ChatInputProps {
  placeholder?: string;
  disabled?: boolean;
  isPending?: boolean;
  onSend: (content: string, file?: AttachedFile) => void;
}

const IMAGE_EXTS = /\.(png|jpe?g|gif|webp|svg)$/i;
function isImageUrl(url: string) {
  try { return IMAGE_EXTS.test(new URL(url, "http://x").pathname); } catch { return false; }
}

export function ChatInput({
  placeholder = "Send a message…",
  disabled = false,
  isPending = false,
  onSend,
}: ChatInputProps) {
  const [content, setContent] = useState("");
  const [file, setFile] = useState<AttachedFile | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const canSend = (content.trim().length > 0 || !!file) && !isPending && !disabled && !uploading;

  const reset = () => { setContent(""); setFile(null); };

  const send = () => {
    if (!canSend) return;
    onSend(content, file ?? undefined);
    reset();
    if (textareaRef.current) { textareaRef.current.style.height = "24px"; }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setContent(e.target.value);
    const el = e.target;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 120) + "px";
  };

  async function uploadFile(picked: File) {
    setUploading(true);
    try {
      const role = localStorage.getItem("zedengine_role") ?? "worker";
      const workerId = localStorage.getItem("zedengine_worker_id") ?? "";
      const form = new FormData();
      form.append("file", picked);
      const res = await fetch("/api/upload", {
        method: "POST",
        headers: { "X-Role": role, ...(workerId ? { "X-Worker-Id": workerId } : {}) },
        body: form,
      });
      if (!res.ok) throw new Error("Upload failed");
      const data = await res.json();
      setFile({ url: data.url, name: data.fileName ?? picked.name });
    } catch {
      alert("Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    e.target.value = "";
    await uploadFile(picked);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!disabled && !uploading) setDragOver(true);
  };

  const handleDragLeave = () => setDragOver(false);

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (disabled || uploading) return;
    const picked = e.dataTransfer.files?.[0];
    if (picked) await uploadFile(picked);
  };

  const isImage = file && isImageUrl(file.url);

  return (
    <div
      className={`border-t border-border bg-background/95 backdrop-blur px-4 py-3 transition-colors ${
        dragOver ? "bg-orange-950/10 border-t-orange-700/40" : ""
      }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Drag hint */}
      {dragOver && (
        <div className="mb-2 flex items-center gap-2 text-xs text-orange-400 font-medium">
          <Paperclip className="w-3.5 h-3.5" />
          Drop to attach
        </div>
      )}

      {/* File preview */}
      {file && (
        <div className="mb-2 relative inline-block">
          {isImage ? (
            <img src={file.url} alt={file.name} className="h-20 rounded-xl object-cover border border-border" />
          ) : (
            <div className="flex items-center gap-2 px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs">
              <Paperclip className="w-3 h-3 text-muted-foreground" />
              <span className="truncate max-w-[180px]">{file.name}</span>
            </div>
          )}
          <button
            onClick={() => setFile(null)}
            className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-zinc-800 border border-border rounded-full flex items-center justify-center hover:bg-zinc-700"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Input row */}
      <div className="flex items-end gap-2">
        <div className="flex-1 bg-zinc-900 border border-zinc-800 rounded-2xl px-4 py-2.5 flex items-end">
          <textarea
            ref={textareaRef}
            placeholder={
              disabled ? "Chat unavailable" :
              uploading ? "Uploading…" :
              dragOver ? "Drop file to attach…" :
              placeholder
            }
            value={content}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            rows={1}
            disabled={disabled || isPending || uploading}
            className="w-full bg-transparent resize-none border-0 outline-none text-sm leading-relaxed text-foreground placeholder:text-muted-foreground disabled:opacity-50"
            style={{ height: "24px", overflow: "hidden" }}
          />
        </div>

        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled || isPending || uploading}
          title="Attach image or file — or drag & drop"
          className="w-9 h-9 flex items-center justify-center rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary disabled:opacity-40 transition-colors"
        >
          {uploading
            ? <div className="w-3.5 h-3.5 rounded-full border-2 border-muted border-t-foreground animate-spin" />
            : <Image className="w-4 h-4" />}
        </button>

        <button
          onClick={send}
          disabled={!canSend}
          title="Send message"
          className="w-9 h-9 flex items-center justify-center rounded-xl bg-foreground text-background disabled:opacity-30 transition-colors"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.pdf,.zip,.stl,.obj,.fbx"
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  );
}

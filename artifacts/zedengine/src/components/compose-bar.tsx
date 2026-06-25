import { useState, useRef } from "react";
import { Paperclip, Send, AlertCircle, Image, X } from "lucide-react";
import { Input } from "@/components/ui/input";

export type ComposeMode = "worker" | "admin";

interface ComposeBarProps {
  mode: ComposeMode;
  disabled?: boolean;
  isPending?: boolean;
  onSendText: (content: string, fileUrl?: string, fileName?: string) => void;
  onSubmitWork?: (content: string, fileUrl?: string, fileName?: string) => void;
  onRequestRevision?: (content: string) => void;
  placeholder?: string;
}

const IMAGE_EXTS = /\.(png|jpe?g|gif|webp|svg)$/i;

function isImageUrl(url: string) {
  try {
    const pathname = new URL(url, "http://x").pathname;
    return IMAGE_EXTS.test(pathname);
  } catch {
    return false;
  }
}

export function ComposeBar({
  mode,
  disabled = false,
  isPending = false,
  onSendText,
  onSubmitWork,
  onRequestRevision,
  placeholder,
}: ComposeBarProps) {
  const [content, setContent] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [uploading, setUploading] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasContent = content.trim().length > 0;
  const hasFile = fileUrl.trim().length > 0;
  const isImage = hasFile && isImageUrl(fileUrl);

  const reset = () => {
    setContent("");
    setFileUrl("");
    setFileName("");
    setShowUrlInput(false);
  };

  const handleSendText = () => {
    if (!hasContent && !hasFile) return;
    onSendText(content, hasFile ? fileUrl : undefined, hasFile ? fileName || undefined : undefined);
    reset();
  };

  const handleSubmitWork = () => {
    if (!hasFile) return;
    onSubmitWork?.(content, fileUrl, fileName || undefined);
    reset();
  };

  const handleRequestRevision = () => {
    if (!hasContent) return;
    onRequestRevision?.(content);
    reset();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendText();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setContent(e.target.value);
    const el = e.target;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 120) + "px";
  };

  const handleImagePick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    setUploading(true);
    try {
      const role = localStorage.getItem("zedengine_role") ?? "worker";
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/upload", {
        method: "POST",
        headers: { "X-Role": role },
        body: form,
      });
      if (!res.ok) throw new Error("Upload failed");
      const data = await res.json();
      setFileUrl(data.url);
      setFileName(data.fileName ?? file.name);
      setShowUrlInput(false);
    } catch {
      alert("Upload failed. Please try again or paste a link.");
    } finally {
      setUploading(false);
    }
  };

  const clearFile = () => {
    setFileUrl("");
    setFileName("");
    setShowUrlInput(false);
  };

  const defaultPlaceholder =
    placeholder ??
    (mode === "worker" ? "Message or submission notes…" : "Message worker…");

  return (
    <div className="sticky bottom-0 z-10 border-t border-border bg-background/95 backdrop-blur px-6 py-4">
      <div className="max-w-2xl mx-auto">
        {/* Image preview */}
        {hasFile && isImage && (
          <div className="mb-2 relative inline-block">
            <img
              src={fileUrl}
              alt={fileName}
              className="h-24 rounded-xl object-cover border border-border"
              onError={() => setShowUrlInput(true)}
            />
            <button
              onClick={clearFile}
              className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-zinc-800 border border-border rounded-full flex items-center justify-center hover:bg-zinc-700 transition-colors"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Non-image file chip */}
        {hasFile && !isImage && (
          <div className="mb-2 inline-flex items-center gap-2 px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-full text-xs">
            <Paperclip className="w-3 h-3 text-muted-foreground" />
            <span className="truncate max-w-[200px]">{fileName || fileUrl}</span>
            <button onClick={clearFile} className="text-muted-foreground hover:text-foreground">
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* URL input row */}
        {showUrlInput && !hasFile && (
          <div className="mb-2">
            <Input
              placeholder="Paste file link (Dropbox, Drive, WeTransfer…)"
              value={fileUrl}
              onChange={(e) => { setFileUrl(e.target.value); setFileName(e.target.value.split("/").pop() ?? ""); }}
              className="text-sm rounded-xl bg-zinc-900 border-zinc-800 h-9"
              data-testid="input-file-url"
            />
          </div>
        )}

        {/* Main compose row */}
        <div className="flex items-end gap-2">
          {/* Text box */}
          <div className="flex-1 bg-zinc-900 border border-zinc-800 rounded-2xl px-4 py-2.5 min-h-[44px] flex items-end">
            <textarea
              ref={textareaRef}
              placeholder={disabled ? "Chat unavailable" : uploading ? "Uploading…" : defaultPlaceholder}
              value={content}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              rows={1}
              disabled={disabled || isPending || uploading}
              className="w-full bg-transparent resize-none border-0 outline-none text-sm leading-relaxed text-foreground placeholder:text-muted-foreground disabled:opacity-50"
              style={{ height: "24px", overflow: "hidden" }}
              data-testid="textarea-message"
            />
          </div>

          {/* Right-side buttons */}
          <div className="flex flex-col gap-1.5 shrink-0">
            {/* Image upload */}
            <button
              onClick={handleImagePick}
              disabled={disabled || isPending || uploading}
              title="Upload image"
              className="w-9 h-9 flex items-center justify-center rounded-xl border border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary disabled:opacity-40 transition-colors"
            >
              {uploading ? (
                <div className="w-3.5 h-3.5 rounded-full border-2 border-muted border-t-foreground animate-spin" />
              ) : (
                <Image className="w-4 h-4" />
              )}
            </button>

            {/* Paperclip — URL input toggle */}
            <button
              onClick={() => { setShowUrlInput((s) => !s); clearFile(); }}
              disabled={disabled || isPending || uploading}
              title="Attach file link"
              className={`w-9 h-9 flex items-center justify-center rounded-xl border transition-colors ${
                showUrlInput
                  ? "bg-secondary border-border text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary"
              } disabled:opacity-40`}
            >
              <Paperclip className="w-4 h-4" />
            </button>

            {/* Worker: Submit Work button (requires a file) */}
            {mode === "worker" && onSubmitWork && (
              <button
                onClick={handleSubmitWork}
                disabled={!hasFile || isPending || disabled}
                title="Submit work (requires a file)"
                data-testid="button-submit-work"
                className="px-2.5 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-30 text-white text-[11px] font-semibold transition-colors"
              >
                Submit
              </button>
            )}

            {/* Admin: Request Revision button */}
            {mode === "admin" && onRequestRevision && (
              <button
                onClick={handleRequestRevision}
                disabled={!hasContent || isPending || disabled}
                title="Send as revision request"
                data-testid="button-send-revision"
                className="w-9 h-9 flex items-center justify-center rounded-xl border border-orange-800/40 text-orange-400/70 hover:text-orange-300 hover:bg-orange-950/30 disabled:opacity-30 transition-colors"
              >
                <AlertCircle className="w-4 h-4" />
              </button>
            )}

            {/* Send */}
            <button
              onClick={handleSendText}
              disabled={(!hasContent && !hasFile) || isPending || disabled}
              title="Send message"
              data-testid="button-send-message"
              className="w-9 h-9 flex items-center justify-center rounded-xl bg-foreground text-background disabled:opacity-30 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,.pdf,.zip"
          className="hidden"
          onChange={handleFileChange}
        />

        {/* Legend */}
        {mode === "worker" && !disabled && (
          <p className="text-[10px] text-muted-foreground mt-1.5 leading-tight">
            Enter sends a message.{" "}
            <span className="text-emerald-500/80">Submit</span> button requires a file or image.
          </p>
        )}
        {mode === "admin" && !disabled && (
          <p className="text-[10px] text-muted-foreground mt-1.5 leading-tight">
            Enter sends a message.{" "}
            <span className="text-orange-400/80">
              <AlertCircle className="w-2.5 h-2.5 inline" />
            </span>{" "}
            sends it as a revision request.
          </p>
        )}
      </div>
    </div>
  );
}

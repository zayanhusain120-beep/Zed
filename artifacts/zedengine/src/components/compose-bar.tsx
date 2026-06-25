import { useState, useRef } from "react";
import { Paperclip, Send, AlertCircle } from "lucide-react";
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
  const [showFile, setShowFile] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const hasContent = content.trim().length > 0;
  const hasFile = fileUrl.trim().length > 0;

  const reset = () => {
    setContent("");
    setFileUrl("");
    setShowFile(false);
  };

  const handleSendText = () => {
    if (!hasContent && !hasFile) return;
    onSendText(content, hasFile ? fileUrl : undefined, hasFile ? (fileUrl.split("/").pop() ?? undefined) : undefined);
    reset();
  };

  const handleSubmitWork = () => {
    if (!hasFile) return;
    onSubmitWork?.(content, fileUrl, fileUrl.split("/").pop() ?? undefined);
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

  // Auto-resize textarea
  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setContent(e.target.value);
    const el = e.target;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 120) + "px";
  };

  const defaultPlaceholder =
    placeholder ??
    (mode === "worker" ? "Message or submission notes…" : "Message worker…");

  return (
    <div className="sticky bottom-0 z-10 border-t border-border bg-background/95 backdrop-blur px-6 py-4">
      <div className="max-w-2xl mx-auto">
        {/* File URL row — toggled by paperclip */}
        {showFile && (
          <div className="mb-2">
            <Input
              placeholder="Paste file link (Dropbox, Drive, WeTransfer…)"
              value={fileUrl}
              onChange={(e) => setFileUrl(e.target.value)}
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
              placeholder={disabled ? "Chat unavailable" : defaultPlaceholder}
              value={content}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              rows={1}
              disabled={disabled || isPending}
              className="w-full bg-transparent resize-none border-0 outline-none text-sm leading-relaxed text-foreground placeholder:text-muted-foreground disabled:opacity-50"
              style={{ height: "24px", overflow: "hidden" }}
              data-testid="textarea-message"
            />
          </div>

          {/* Right-side buttons */}
          <div className="flex flex-col gap-1.5 shrink-0">
            {/* Paperclip toggle */}
            <button
              onClick={() => setShowFile((s) => !s)}
              disabled={disabled || isPending}
              title="Attach file link"
              className={`w-9 h-9 flex items-center justify-center rounded-xl border transition-colors ${
                showFile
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
                title="Submit work (requires a file link)"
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

        {/* Legend for worker */}
        {mode === "worker" && !disabled && (
          <p className="text-[10px] text-muted-foreground mt-1.5 leading-tight">
            Press Enter to send a message.{" "}
            <span className="text-emerald-500/80">Submit</span> button requires a file link.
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

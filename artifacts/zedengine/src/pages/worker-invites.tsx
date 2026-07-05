import { useState } from "react";
import { useListProjects, getListProjectsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { ExternalLink, Mail } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

/* ─── Helpers ────────────────────────────────────────────────────────────── */
function getWorkerId(): string {
  return localStorage.getItem("zedengine_worker_id") ?? "";
}

function getHeaders(): Record<string, string> {
  const role = localStorage.getItem("zedengine_role");
  const workerId = localStorage.getItem("zedengine_worker_id");
  const h: Record<string, string> = {};
  if (role) h["X-Role"] = role;
  if (workerId) h["X-Worker-Id"] = workerId;
  return h;
}

/* ─── Invite row ─────────────────────────────────────────────────────────── */
function InviteRow({
  project,
  onAccept,
}: {
  project: any;
  onAccept: (p: any) => void;
}) {
  const heroImg = project.coverImage || project.referenceImages?.[0];
  const subtext = project.sizeRequirements || project.description?.split("\n")[0] || "";

  return (
    <div className="flex items-center gap-4 px-5 py-4 border-b border-border last:border-b-0">
      {/* Hero image */}
      <div className="w-14 h-14 rounded-xl overflow-hidden bg-zinc-800 shrink-0">
        {heroImg ? (
          <img src={heroImg} alt={project.title} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-zinc-600">
            <Mail className="w-5 h-5" />
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        {subtext && (
          <p className="text-[10px] font-bold tracking-widest text-foreground/40 uppercase mb-0.5 truncate">
            {subtext}
          </p>
        )}
        <p className="text-sm font-semibold text-foreground truncate">{project.title}</p>
        <p className="text-xs text-muted-foreground mt-0.5">
          ${Number(project.price).toFixed(0)} fixed payout
        </p>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 shrink-0">
        <a
          href={`/p/${project.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-muted-foreground border border-border hover:text-foreground hover:bg-secondary transition-colors"
        >
          <ExternalLink className="w-3 h-3" />
          View Brief
        </a>
        <Button size="sm" onClick={() => onAccept(project)}>
          Accept
        </Button>
      </div>
    </div>
  );
}

/* ─── Accept confirmation dialog ─────────────────────────────────────────── */
function AcceptDialog({
  project,
  open,
  onClose,
  onConfirm,
  accepting,
}: {
  project: any | null;
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  accepting: boolean;
}) {
  const [briefRead, setBriefRead] = useState(false);
  const handleOpenChange = (v: boolean) => { if (!v) { setBriefRead(false); onClose(); } };

  if (!project) return null;
  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Accept Project Invite?</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-1">
          <p className="text-sm font-medium text-foreground">{project.title}</p>
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 px-4 py-3 space-y-1.5">
            <p className="text-sm text-amber-300 font-medium">
              Your first deliverable will be due in 48 hours.
            </p>
            <p className="text-xs text-amber-400/70 leading-relaxed">
              The countdown begins the moment you confirm.
            </p>
          </div>
          {/* Confirmation checkbox */}
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={briefRead}
              onChange={(e) => setBriefRead(e.target.checked)}
              className="mt-0.5 w-4 h-4 shrink-0 cursor-pointer accent-white"
            />
            <span className="text-sm text-foreground leading-snug select-none">
              I have read the project brief and I am able to complete this task.
            </span>
          </label>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="ghost" onClick={() => { setBriefRead(false); onClose(); }} disabled={accepting}>
            Cancel
          </Button>
          <Button onClick={onConfirm} disabled={accepting || !briefRead}>
            {accepting ? "Accepting…" : "Confirm & Accept"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Page ───────────────────────────────────────────────────────────────── */
export function WorkerInvitesPage() {
  const workerId = getWorkerId();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [acceptTarget, setAcceptTarget] = useState<any | null>(null);
  const [accepting, setAccepting] = useState(false);

  const { data: allProjects, isLoading } = useListProjects(
    {},
    { query: { queryKey: getListProjectsQueryKey(), refetchInterval: 15000 } },
  );

  const invites = (allProjects ?? []).filter(
    (p) => (p.status as string) === "invited" && p.claimedBy === workerId,
  );

  const handleConfirmAccept = async () => {
    if (!acceptTarget) return;
    setAccepting(true);
    try {
      const res = await fetch(`/api/projects/${acceptTarget.id}/accept-invite`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...getHeaders() },
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Project accepted! Countdown started." });
      setAcceptTarget(null);
      queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
    } catch {
      toast({ title: "Error accepting invite", variant: "destructive" });
    }
    setAccepting(false);
  };

  return (
    <div className="p-8 max-w-3xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">Project Invites</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Projects you've been invited to — review the brief and accept when ready.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        {isLoading ? (
          <div className="space-y-0">
            {[1, 2].map((i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4 border-b border-border last:border-b-0">
                <div className="w-14 h-14 rounded-xl bg-zinc-800 animate-pulse shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 bg-zinc-800 rounded animate-pulse w-1/3" />
                  <div className="h-4 bg-zinc-800 rounded animate-pulse w-2/3" />
                </div>
              </div>
            ))}
          </div>
        ) : invites.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-8">
            <div className="w-12 h-12 rounded-full bg-zinc-800 flex items-center justify-center mb-4">
              <Mail className="w-5 h-5 text-zinc-500" />
            </div>
            <p className="text-sm font-medium text-foreground">No pending invites</p>
            <p className="text-xs text-muted-foreground mt-1">
              When admin invites you to a project, it will appear here.
            </p>
          </div>
        ) : (
          invites.map((project) => (
            <InviteRow
              key={project.id}
              project={project}
              onAccept={setAcceptTarget}
            />
          ))
        )}
      </div>

      <AcceptDialog
        project={acceptTarget}
        open={!!acceptTarget}
        onClose={() => setAcceptTarget(null)}
        onConfirm={handleConfirmAccept}
        accepting={accepting}
      />
    </div>
  );
}

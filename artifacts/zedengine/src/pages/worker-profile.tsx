import { useState } from "react";
import { useListProjects, getListProjectsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { User, Wallet, CheckCircle2, Clock, Mail, CreditCard, ChevronRight } from "lucide-react";

type WorkerProfile = {
  id: string;
  name: string;
  email: string;
  paymentMethod: string;
  paymentHandle: string;
  accessCode?: string;
};

function getProfile(): WorkerProfile | null {
  try {
    const raw = localStorage.getItem("zedengine_profile");
    if (!raw) return null;
    return JSON.parse(raw) as WorkerProfile;
  } catch {
    return null;
  }
}

function saveProfile(update: Partial<WorkerProfile>) {
  const existing = getProfile() ?? {} as WorkerProfile;
  localStorage.setItem("zedengine_profile", JSON.stringify({ ...existing, ...update }));
}

function getWorkerId(): string | null {
  return localStorage.getItem("zedengine_worker_id");
}

function getRole(): string {
  return localStorage.getItem("zedengine_role") ?? "worker";
}

const PAYMENT_LABELS: Record<string, string> = {
  paypal: "PayPal",
  wise: "Wise",
};

const STATUS_BADGE: Record<string, string> = {
  claimed: "border-blue-500/30 text-blue-400",
  needs_review: "border-amber-500/30 text-amber-400",
  revisions_requested: "border-orange-500/30 text-orange-400",
  approved: "border-amber-500/30 text-amber-300",
  complete: "border-amber-500/30 text-amber-300",
  paid: "border-emerald-500/30 text-emerald-400",
};

function statusLabel(status: string): string {
  switch (status) {
    case "claimed": return "In Progress";
    case "needs_review": return "In Review";
    case "revisions_requested": return "Revisions";
    case "approved": return "Pending Payout";
    case "complete": return "Pending Payout";
    case "paid": return "Paid";
    default: return status.replace(/_/g, " ");
  }
}

function isActive(status: string): boolean {
  return ["claimed", "needs_review", "revisions_requested"].includes(status);
}

function isPendingPayout(status: string): boolean {
  return status === "approved" || status === "complete";
}

/* ─── Payment setup form ─────────────────────────────────────────────────── */
function PaymentSetupForm({ onComplete }: { onComplete: () => void }) {
  const [method, setMethod] = useState<"paypal" | "wise" | "other" | null>(null);
  const [handle, setHandle] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const workerId = getWorkerId();

  const handleSave = async () => {
    if (!method || !handle.trim()) {
      setError("Please select a payment method and enter your handle.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const role = getRole();
      const res = await fetch("/api/worker/payment", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-Role": role,
          ...(workerId ? { "X-Worker-Id": workerId } : {}),
        },
        body: JSON.stringify({ paymentMethod: method, paymentHandle: handle.trim() }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error ?? "Failed to save");
      }
      saveProfile({ paymentMethod: method, paymentHandle: handle.trim() });
      localStorage.setItem("zedengine_payment_setup_v2", "done");
      onComplete();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Info block */}
      <div className="bg-zinc-800/50 border border-zinc-700/50 rounded-xl px-5 py-4 space-y-3">
        <p className="text-sm font-semibold text-foreground">Set up payments</p>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Let us know how you would like to be paid. We send payouts directly through{" "}
          <span className="text-foreground font-medium">PayPal</span> or{" "}
          <span className="text-foreground font-medium">Wise</span> using your provided credentials.
        </p>
        <p className="text-sm text-muted-foreground leading-relaxed">
          If you would like to utilize a different payment platform, please contact us and one of our
          staff will see if we can accommodate your request.
        </p>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Once a project is completed, the payout will appear as pending. It usually takes us{" "}
          <span className="text-foreground font-medium">24–48 hours</span> to fulfill the payment
          request. You can always reach out to us with any questions or concerns.
        </p>
      </div>

      {/* Platform selection */}
      <div>
        <p className="text-[11px] uppercase tracking-[0.1em] font-semibold text-muted-foreground mb-3">
          Preferred Payment Platform
        </p>
        <div className="grid grid-cols-3 gap-3">
          {(["paypal", "wise", "other"] as const).map((m) => (
            <button
              key={m}
              onClick={() => { setMethod(m); setHandle(""); }}
              className={`px-4 py-3 rounded-xl border text-sm font-medium transition-all ${
                method === m
                  ? "border-foreground bg-secondary text-foreground"
                  : "border-zinc-700/60 text-muted-foreground hover:border-zinc-600 hover:text-foreground"
              }`}
            >
              {m === "paypal" ? "PayPal" : m === "wise" ? "Wise" : "Request Other"}
            </button>
          ))}
        </div>
      </div>

      {/* Handle input or contact prompt */}
      {method && method !== "other" && (
        <div>
          <p className="text-[11px] uppercase tracking-[0.1em] font-semibold text-muted-foreground mb-2">
            {PAYMENT_LABELS[method]} Handle / Email
          </p>
          <Input
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder={`Your ${PAYMENT_LABELS[method]} username or email`}
            className="rounded-xl"
          />
        </div>
      )}

      {method === "other" && (
        <div className="bg-zinc-800/40 border border-zinc-700/40 rounded-xl px-5 py-4 space-y-2">
          <p className="text-sm font-medium text-foreground">Request a different platform</p>
          <p className="text-sm text-muted-foreground">
            Send us an email describing which platform you would like to use and we will do our best
            to accommodate your request.
          </p>
          <a
            href="mailto:zayan.husain@yahoo.com?subject=Payment%20Platform%20Request"
            className="inline-flex items-center gap-1.5 text-sm text-blue-400 hover:text-blue-300 transition-colors font-medium"
          >
            <Mail className="w-3.5 h-3.5" />
            zayan.husain@yahoo.com
          </a>
        </div>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}

      {method && method !== "other" && (
        <Button
          onClick={handleSave}
          disabled={saving || !handle.trim()}
          className="w-full h-11 rounded-xl font-semibold"
        >
          {saving ? "Saving…" : "Save payment details"}
        </Button>
      )}
    </div>
  );
}

/* ─── Payout log ─────────────────────────────────────────────────────────── */
function PayoutLog({
  projects,
  onMarkReceived,
  markingId,
}: {
  projects: any[];
  onMarkReceived: (id: number) => void;
  markingId: number | null;
}) {
  const active = projects.filter((p) => isActive(p.status));
  const pending = projects.filter((p) => isPendingPayout(p.status));
  const paid = projects.filter((p) => p.status === "paid");

  const pendingBalance = pending.reduce((sum, p) => sum + (p.price ?? 0), 0);
  const totalEarned = paid.reduce((sum, p) => sum + (p.price ?? 0), 0);

  return (
    <div className="space-y-5">
      {/* Balance overview */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-zinc-800/50 border border-zinc-700/40 rounded-xl px-5 py-4">
          <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground mb-1">
            Pending Payout
          </p>
          <p className="text-2xl font-bold text-amber-400 tabular-nums">${pendingBalance.toFixed(2)}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">Approved, awaiting payment</p>
        </div>
        <div className="bg-zinc-800/50 border border-zinc-700/40 rounded-xl px-5 py-4">
          <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground mb-1">
            Total Earned
          </p>
          <p className="text-2xl font-bold text-emerald-400 tabular-nums">${totalEarned.toFixed(2)}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">Confirmed payouts received</p>
        </div>
      </div>

      {/* Payout log table */}
      {projects.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-6">No projects yet.</p>
      ) : (
        <div className="rounded-xl border border-zinc-800 overflow-hidden">
          {/* Pending payout rows */}
          {pending.length > 0 && (
            <>
              <div className="px-4 py-2 bg-zinc-900/80 border-b border-zinc-800">
                <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-amber-400/80">
                  Pending Payout
                </p>
              </div>
              {pending.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-4 px-4 py-3.5 border-b border-zinc-800/60 last:border-b-0"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{p.title}</p>
                    <Badge
                      variant="outline"
                      className={`mt-1 text-[10px] font-medium uppercase tracking-wide ${STATUS_BADGE[p.status] ?? "border-border"}`}
                    >
                      {statusLabel(p.status)}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <p className="text-sm font-semibold tabular-nums text-amber-400">
                      ${(p.price ?? 0).toFixed(2)}
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-[11px] px-3 rounded-lg border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10"
                      disabled={markingId === p.id}
                      onClick={() => onMarkReceived(p.id)}
                    >
                      {markingId === p.id ? (
                        <span className="flex items-center gap-1.5">
                          <span className="w-3 h-3 rounded-full border-2 border-emerald-500/30 border-t-emerald-400 animate-spin" />
                          Saving…
                        </span>
                      ) : (
                        <span className="flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          Mark as received
                        </span>
                      )}
                    </Button>
                  </div>
                </div>
              ))}
            </>
          )}

          {/* Active rows */}
          {active.length > 0 && (
            <>
              <div className="px-4 py-2 bg-zinc-900/80 border-b border-zinc-800">
                <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground/60">
                  In Progress
                </p>
              </div>
              {active.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-4 px-4 py-3.5 border-b border-zinc-800/60 last:border-b-0"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{p.title}</p>
                    <Badge
                      variant="outline"
                      className={`mt-1 text-[10px] font-medium uppercase tracking-wide ${STATUS_BADGE[p.status] ?? "border-border"}`}
                    >
                      {statusLabel(p.status)}
                    </Badge>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[10px] text-muted-foreground mb-0.5">Projected</p>
                    <p className="text-sm font-semibold tabular-nums">${(p.price ?? 0).toFixed(2)}</p>
                  </div>
                </div>
              ))}
            </>
          )}

          {/* Paid rows */}
          {paid.length > 0 && (
            <>
              <div className="px-4 py-2 bg-zinc-900/80 border-b border-zinc-800">
                <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-emerald-400/70">
                  Received
                </p>
              </div>
              {paid.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-4 px-4 py-3.5 border-b border-zinc-800/60 last:border-b-0"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate text-foreground/70">{p.title}</p>
                    <span className="inline-flex items-center gap-1 mt-1 text-[10px] text-emerald-400/80">
                      <CheckCircle2 className="w-2.5 h-2.5" />
                      Received
                    </span>
                  </div>
                  <p className="text-sm font-semibold tabular-nums text-emerald-400">
                    ${(p.price ?? 0).toFixed(2)}
                  </p>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ─── Main profile page ──────────────────────────────────────────────────── */
export function WorkerProfilePage() {
  const [profile, setProfile] = useState<WorkerProfile | null>(() => getProfile());
  const workerId = getWorkerId();
  const [markingId, setMarkingId] = useState<number | null>(null);
  const queryClient = useQueryClient();

  const { data: allProjects, isLoading } = useListProjects(
    {},
    { query: { queryKey: getListProjectsQueryKey() } }
  );

  const myProjects = (allProjects ?? []).filter(
    (p) => p.status !== "available" && (!workerId || p.claimedBy === workerId)
      && (p.status as string) !== "invited"
  );

  const isPaymentSetUp = !!(
    profile?.paymentMethod &&
    profile?.paymentHandle?.trim() &&
    localStorage.getItem("zedengine_payment_setup_v2") === "done"
  );

  const handlePaymentComplete = () => {
    setProfile(getProfile());
  };

  const handleMarkReceived = async (projectId: number) => {
    if (!workerId) return;
    setMarkingId(projectId);
    try {
      const role = getRole();
      const res = await fetch(`/api/projects/${projectId}/mark-received`, {
        method: "PATCH",
        headers: {
          "X-Role": role,
          "X-Worker-Id": workerId,
        },
      });
      if (!res.ok) throw new Error("Failed");
      queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() });
    } catch {
      alert("Could not mark as received. Please try again.");
    } finally {
      setMarkingId(null);
    }
  };

  return (
    <div className="min-h-full">
      <div className="px-8 pt-10 pb-0 border-b border-border">
        <h1 className="text-2xl font-semibold tracking-tight mb-5">Profile</h1>
      </div>

      <div className="p-8 space-y-8 max-w-3xl">

        {/* Personal Details */}
        <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <User className="w-4 h-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold text-foreground">Personal Details</h2>
          </div>

          {profile ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground mb-1">
                  Full Name
                </p>
                <p className="text-sm text-foreground">{profile.name}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground mb-1">
                  Email
                </p>
                <p className="text-sm text-foreground">{profile.email ?? "—"}</p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No profile found.</p>
          )}
        </section>

        {/* Payouts and payment details */}
        <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-6">
          <div className="flex items-center gap-2.5">
            <Wallet className="w-4 h-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold text-foreground">Payouts and payment details</h2>
          </div>

          {isPaymentSetUp ? (
            <>
              {/* Current payment method */}
              <div className="flex items-start gap-3 bg-zinc-800/60 border border-zinc-700/50 rounded-xl px-4 py-3.5">
                <CreditCard className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground mb-0.5">
                    Payment Method
                  </p>
                  <p className="text-sm text-foreground">
                    {PAYMENT_LABELS[profile!.paymentMethod] ?? profile!.paymentMethod}
                    {" · "}
                    <span className="font-mono text-foreground/80">{profile!.paymentHandle}</span>
                  </p>
                </div>
                <button
                  onClick={() => {
                    saveProfile({ paymentMethod: "", paymentHandle: "" });
                    localStorage.removeItem("zedengine_payment_setup_v2");
                    setProfile(getProfile());
                  }}
                  className="text-[11px] text-muted-foreground hover:text-foreground transition-colors shrink-0"
                >
                  Change
                </button>
              </div>

              {/* Payout log */}
              {isLoading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-12 rounded-xl bg-zinc-800 animate-pulse" />
                  ))}
                </div>
              ) : (
                <PayoutLog
                  projects={myProjects}
                  onMarkReceived={handleMarkReceived}
                  markingId={markingId}
                />
              )}
            </>
          ) : (
            <PaymentSetupForm onComplete={handlePaymentComplete} />
          )}
        </section>

        {/* Contact */}
        <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
          <div className="flex items-center gap-2.5 mb-4">
            <Mail className="w-4 h-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold text-foreground">Contact</h2>
          </div>
          <p className="text-sm text-muted-foreground mb-3">
            Have a question about a payout, a project, or anything else? Reach out directly.
          </p>
          <a
            href="mailto:zayan.husain@yahoo.com"
            className="inline-flex items-center gap-2 text-sm font-medium text-blue-400 hover:text-blue-300 transition-colors"
          >
            <Mail className="w-3.5 h-3.5" />
            zayan.husain@yahoo.com
          </a>
        </section>

      </div>
    </div>
  );
}

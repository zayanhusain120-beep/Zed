import { useListProjects, getListProjectsQueryKey } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { User, CreditCard, TrendingUp } from "lucide-react";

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

function getWorkerId(): string | null {
  return localStorage.getItem("zedengine_worker_id");
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  paypal: "PayPal",
  wise: "Wise",
  other: "Other",
};

const STATUS_BADGE: Record<string, string> = {
  claimed: "border-blue-500/30 text-blue-400",
  needs_review: "border-amber-500/30 text-amber-400",
  revisions_requested: "border-orange-500/30 text-orange-400",
  approved: "border-emerald-500/30 text-emerald-400",
  complete: "border-emerald-500/30 text-emerald-400",
  paid: "border-zinc-600 text-zinc-400",
};

function statusLabel(status: string): string {
  switch (status) {
    case "claimed": return "In Progress";
    case "needs_review": return "In Review";
    case "revisions_requested": return "Revisions";
    case "approved": return "Approved";
    case "complete": return "Complete";
    case "paid": return "Paid";
    default: return status.replace(/_/g, " ");
  }
}

function isActive(status: string): boolean {
  return ["claimed", "needs_review", "revisions_requested"].includes(status);
}

function isCompleted(status: string): boolean {
  return ["approved", "complete", "paid"].includes(status);
}

export function WorkerProfilePage() {
  const profile = getProfile();
  const workerId = getWorkerId();

  const { data: allProjects, isLoading } = useListProjects(
    {},
    { query: { queryKey: getListProjectsQueryKey() } }
  );

  const myProjects = (allProjects ?? []).filter(
    (p) => p.status !== "available" && (!workerId || p.claimedBy === workerId)
  );

  const activeProjects = myProjects.filter((p) => isActive(p.status));
  const completedProjects = myProjects.filter((p) => isCompleted(p.status));

  const pendingBalance = myProjects
    .filter((p) => p.status === "approved" || p.status === "complete")
    .reduce((sum, p) => sum + (p.price ?? 0), 0);

  return (
    <div className="min-h-full">
      <div className="px-8 pt-10 pb-0 border-b border-border">
        <h1 className="text-2xl font-semibold tracking-tight mb-5">Profile</h1>
      </div>

      <div className="p-8 space-y-8 max-w-3xl">

        {/* Personal Details */}
        <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2.5 mb-1">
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

        {/* Earnings */}
        <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-6">
          <div className="flex items-center gap-2.5 mb-1">
            <TrendingUp className="w-4 h-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold text-foreground">Earnings</h2>
          </div>

          {/* Payment method */}
          {profile && (
            <div className="flex items-start gap-3 bg-zinc-800/60 border border-zinc-700/50 rounded-xl px-4 py-3.5">
              <CreditCard className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
              <div>
                <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground mb-0.5">
                  Payment Method
                </p>
                <p className="text-sm text-foreground">
                  {PAYMENT_METHOD_LABELS[profile.paymentMethod] ?? profile.paymentMethod}
                  {" · "}
                  <span className="font-mono text-foreground/80">{profile.paymentHandle}</span>
                </p>
              </div>
            </div>
          )}

          {/* Balance */}
          <div className="flex items-center justify-between border-t border-zinc-800 pt-5">
            <div>
              <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground mb-1">
                Pending Balance
              </p>
              <p className="text-xs text-muted-foreground">Projects approved but not yet paid out</p>
            </div>
            <p className="text-2xl font-bold text-emerald-400 tabular-nums">
              ${pendingBalance.toFixed(2)}
            </p>
          </div>

          {/* Projects table */}
          {isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-10 rounded-lg bg-zinc-800 animate-pulse" />
              ))}
            </div>
          ) : myProjects.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              No projects yet.
            </p>
          ) : (
            <div className="overflow-x-auto -mx-1">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-800">
                    <th className="text-left text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground pb-2.5 pr-4">
                      Project
                    </th>
                    <th className="text-left text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground pb-2.5 pr-4">
                      Status
                    </th>
                    <th className="text-right text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground pb-2.5 pr-4">
                      Predicted Pay
                    </th>
                    <th className="text-right text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground pb-2.5">
                      Actual Pay
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {/* Active projects first */}
                  {activeProjects.length > 0 && (
                    <>
                      <tr>
                        <td
                          colSpan={4}
                          className="pt-3 pb-1 text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground/60"
                        >
                          Active
                        </td>
                      </tr>
                      {activeProjects.map((p) => (
                        <tr key={p.id} className="group">
                          <td className="py-3 pr-4 text-foreground font-medium truncate max-w-[200px]">
                            {p.title}
                          </td>
                          <td className="py-3 pr-4">
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-medium uppercase tracking-wide ${STATUS_BADGE[p.status] ?? "border-border"}`}
                            >
                              {statusLabel(p.status)}
                            </Badge>
                          </td>
                          <td className="py-3 pr-4 text-right text-foreground/80 tabular-nums">
                            ${(p.price ?? 0).toFixed(2)}
                          </td>
                          <td className="py-3 text-right text-muted-foreground tabular-nums">
                            —
                          </td>
                        </tr>
                      ))}
                    </>
                  )}

                  {/* Completed projects */}
                  {completedProjects.length > 0 && (
                    <>
                      <tr>
                        <td
                          colSpan={4}
                          className="pt-4 pb-1 text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground/60"
                        >
                          Completed
                        </td>
                      </tr>
                      {completedProjects.map((p) => (
                        <tr key={p.id} className="group">
                          <td className="py-3 pr-4 text-foreground font-medium truncate max-w-[200px]">
                            {p.title}
                          </td>
                          <td className="py-3 pr-4">
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-medium uppercase tracking-wide ${STATUS_BADGE[p.status] ?? "border-border"}`}
                            >
                              {statusLabel(p.status)}
                            </Badge>
                          </td>
                          <td className="py-3 pr-4 text-right text-foreground/80 tabular-nums">
                            ${(p.price ?? 0).toFixed(2)}
                          </td>
                          <td className="py-3 text-right tabular-nums">
                            {p.status === "paid" ? (
                              <span className="text-emerald-400 font-semibold">
                                ${(p.price ?? 0).toFixed(2)}
                              </span>
                            ) : (
                              <span className="text-amber-400/80">Pending</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

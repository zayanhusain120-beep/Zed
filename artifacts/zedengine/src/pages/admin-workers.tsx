import { useListWorkers, getListWorkersQueryKey } from "@workspace/api-client-react";
import { Users, Mail, CreditCard, ExternalLink } from "lucide-react";

const PAYMENT_LABELS: Record<string, string> = {
  paypal: "PayPal",
  wise: "Wise",
  other: "Other",
};

const SOURCE_LABELS: Record<string, string> = {
  indeed: "Indeed",
  upwork: "Upwork",
  other: "Other",
};

function fmt(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  });
}

export function AdminWorkers() {
  const { data: workers, isLoading } = useListWorkers({
    query: { queryKey: getListWorkersQueryKey() },
  });

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight">Workers</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Everyone who has signed up with a worker code
        </p>
      </div>

      {isLoading && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-lg bg-card border border-border animate-pulse" />
          ))}
        </div>
      )}

      {!isLoading && workers?.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Users className="w-10 h-10 text-muted-foreground/40 mb-4" />
          <p className="text-muted-foreground text-sm">No workers have signed up yet.</p>
        </div>
      )}

      {!isLoading && workers && workers.length > 0 && (
        <div className="space-y-3">
          {workers.map((w) => (
            <div
              key={w.id}
              className="bg-card border border-border rounded-lg px-5 py-4 flex items-start justify-between gap-4"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-foreground text-[15px] truncate">{w.name}</span>
                  <span className="font-mono text-xs text-muted-foreground bg-secondary px-2 py-0.5 rounded shrink-0">
                    {w.handle}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" />
                    {w.email}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5" />
                    {PAYMENT_LABELS[w.paymentMethod] ?? w.paymentMethod}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <ExternalLink className="w-3.5 h-3.5" />
                    Via {SOURCE_LABELS[w.source] ?? w.source}
                  </span>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="text-xs text-muted-foreground">Joined</p>
                <p className="text-sm font-mono text-foreground/80">{fmt(w.createdAt)}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

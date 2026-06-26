import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useRegisterWorker } from "@workspace/api-client-react";
import { X } from "lucide-react";

const BG =
  "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1920&q=80";

type PaymentMethod = "paypal" | "wise" | "other";
type Source = "indeed" | "upwork" | "other";

const PAYMENT_HANDLE_LABELS: Record<PaymentMethod, string> = {
  paypal: "PayPal Email",
  wise: "Wise Email / Phone",
  other: "Payment Handle",
};

const PAYMENT_HANDLE_PLACEHOLDERS: Record<PaymentMethod, string> = {
  paypal: "your@paypal.email",
  wise: "your@wise.email or +1234567890",
  other: "Your payment identifier",
};

/* ── Glassmorphism input override ───────────────────────────────────────── */
const glassInput =
  "bg-white/5 border-white/10 text-white placeholder:text-white/25 focus-visible:ring-white/20 focus-visible:border-white/30";

const glassSelect =
  "bg-white/5 border-white/10 text-white focus:ring-white/20";

/* ── Apply Form ─────────────────────────────────────────────────────────── */
function ApplyForm({ onClose }: { onClose: () => void }) {
  const [, navigate] = useLocation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("paypal");
  const [paymentHandle, setPaymentHandle] = useState("");
  const [source, setSource] = useState<Source>("indeed");
  const [error, setError] = useState<string | null>(null);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);

  const register = useRegisterWorker({
    mutation: {
      onSuccess(data) {
        const code = data.accessCode ?? "";
        setGeneratedCode(code);
        localStorage.setItem("zedengine_role", "worker");
        localStorage.setItem("zedengine_worker_id", data.id);
        localStorage.setItem("zedengine_profile", JSON.stringify(data));
        window.dispatchEvent(new Event("zedengine_role_change"));
      },
      onError(err: any) {
        setError(
          err?.response?.data?.error ?? err?.message ?? "Registration failed."
        );
      },
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !email.trim() || !paymentHandle.trim()) {
      setError("Please fill in all fields.");
      return;
    }
    register.mutate({
      data: {
        id: crypto.randomUUID(),
        name: name.trim(),
        email: email.trim(),
        paymentMethod,
        paymentHandle: paymentHandle.trim(),
        source,
      },
    });
  }

  if (generatedCode) {
    return (
      <div className="text-center space-y-6">
        <div className="space-y-1">
          <p className="text-[11px] font-mono tracking-[0.3em] uppercase text-white/40">
            You're in
          </p>
          <h2 className="text-xl font-semibold text-white">Save your access code</h2>
          <p className="text-sm text-white/40">
            You'll need this to log in. Copy it somewhere safe.
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/5 p-6">
          <p
            className="text-4xl font-mono font-bold tracking-[0.3em] text-white select-all"
            data-testid="access-code-display"
          >
            {generatedCode}
          </p>
        </div>
        <Button
          className="w-full bg-white text-black hover:bg-white/90 font-semibold rounded-full"
          onClick={() => navigate("/dashboard")}
          data-testid="button-go-to-dashboard"
        >
          Go to Dashboard
        </Button>
      </div>
    );
  }

  return (
    <>
      <div className="flex items-start justify-between mb-6">
        <div>
          <p className="text-[11px] font-mono tracking-[0.3em] uppercase text-white/40 mb-1">
            Apply to join
          </p>
          <h2 className="text-xl font-semibold text-white">Create your account</h2>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-white/30 hover:text-white hover:bg-white/10 transition-colors"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" data-testid="signup-form">
        <div className="space-y-1.5">
          <Label className="text-white/60 text-xs uppercase tracking-wider font-medium">Full Name</Label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Jane Smith"
            className={glassInput}
            data-testid="input-name"
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-white/60 text-xs uppercase tracking-wider font-medium">Email</Label>
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="jane@example.com"
            className={glassInput}
            data-testid="input-email"
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-white/60 text-xs uppercase tracking-wider font-medium">How did you hear about us?</Label>
          <Select value={source} onValueChange={(v) => setSource(v as Source)}>
            <SelectTrigger className={glassSelect} data-testid="select-source">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="indeed">Indeed</SelectItem>
              <SelectItem value="upwork">Upwork</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-white/60 text-xs uppercase tracking-wider font-medium">Payment Method</Label>
            <Select
              value={paymentMethod}
              onValueChange={(v) => {
                setPaymentMethod(v as PaymentMethod);
                setPaymentHandle("");
              }}
            >
              <SelectTrigger className={glassSelect} data-testid="select-payment-method">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="paypal">PayPal</SelectItem>
                <SelectItem value="wise">Wise</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-white/60 text-xs uppercase tracking-wider font-medium">
              {PAYMENT_HANDLE_LABELS[paymentMethod]}
            </Label>
            <Input
              value={paymentHandle}
              onChange={(e) => setPaymentHandle(e.target.value)}
              placeholder={PAYMENT_HANDLE_PLACEHOLDERS[paymentMethod]}
              className={glassInput}
              data-testid="input-payment-handle"
            />
          </div>
        </div>

        {error && (
          <p className="text-sm text-red-400" data-testid="signup-error">
            {error}
          </p>
        )}

        <Button
          type="submit"
          className="w-full bg-white text-black hover:bg-white/90 font-semibold rounded-full h-11 mt-2"
          disabled={register.isPending}
          data-testid="button-submit"
        >
          {register.isPending ? "Creating account…" : "Create Account"}
        </Button>

        <p className="text-center text-xs text-white/30">
          Already have an account?{" "}
          <Link href="/access" className="text-white/60 hover:text-white underline underline-offset-2">
            Log in with your code
          </Link>
        </p>
      </form>
    </>
  );
}

/* ── Landing Page ───────────────────────────────────────────────────────── */
export function LandingPage() {
  const [showForm, setShowForm] = useState(false);

  return (
    <div className="min-h-screen bg-black text-white flex flex-col overflow-hidden">
      {/* Background */}
      <div className="fixed inset-0 z-0">
        <img
          src={BG}
          alt=""
          aria-hidden
          className="w-full h-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/30 to-black/80" />
      </div>

      {/* Backdrop when form is open */}
      {showForm && (
        <div
          className="fixed inset-0 z-20 bg-black/40 backdrop-blur-sm"
          onClick={() => setShowForm(false)}
        />
      )}

      {/* Header */}
      <header className="relative z-10 px-8 py-6 flex items-center justify-between">
        <span className="font-mono text-sm font-semibold tracking-[0.2em] uppercase text-white/70">
          ZedEngine
        </span>
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="text-white/60 hover:text-white hover:bg-white/10 text-xs tracking-widest uppercase"
          data-testid="button-access"
        >
          <Link href="/access">Log in</Link>
        </Button>
      </header>

      {/* Hero */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center">
        <p className="text-[11px] font-mono tracking-[0.3em] uppercase text-white/40 mb-6">
          Fixed-price · 3D Modeling · Remote
        </p>

        <h1 className="text-4xl md:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.08] mb-6 max-w-2xl">
          Design products.
          <br />
          <span className="text-white/50">Get paid.</span>
        </h1>

        <p className="text-sm md:text-base text-white/40 max-w-md leading-relaxed mb-10">
          Claim fixed-price 3D modeling projects, create clean production-ready
          files, and get paid per completed contract.
        </p>

        <Button
          onClick={() => setShowForm(true)}
          className="bg-white text-black hover:bg-white/90 text-sm font-semibold px-8 h-11 rounded-full tracking-wide"
          data-testid="button-get-started"
        >
          Apply to join
        </Button>
      </main>

      {/* Footer */}
      <footer className="relative z-10 px-8 py-6 flex items-center justify-between text-white/20 text-[11px] font-mono">
        <span>&copy; {new Date().getFullYear()} ZedEngine</span>
        <span className="tracking-widest uppercase">Production-ready 3D</span>
      </footer>

      {/* Floating form panel */}
      {showForm && (
        <div className="fixed inset-0 z-30 flex items-center justify-center px-4">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/8 backdrop-blur-2xl p-7 shadow-2xl">
            <ApplyForm onClose={() => setShowForm(false)} />
          </div>
        </div>
      )}
    </div>
  );
}

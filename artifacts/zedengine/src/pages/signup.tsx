import { useState } from "react";
import { useLocation } from "wouter";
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
import { Link } from "wouter";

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

export function SignupPage() {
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
        const msg =
          err?.response?.data?.error ??
          err?.message ??
          "Registration failed. Please try again.";
        setError(msg);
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
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center px-4">
        <div className="w-full max-w-md space-y-8 text-center">
          <div className="space-y-2">
            <div className="text-4xl">🎉</div>
            <h1 className="text-2xl font-bold">You're in!</h1>
            <p className="text-muted-foreground">
              Welcome to ZedEngine. Save your access code — you'll need it to log back in.
            </p>
          </div>

          <div className="rounded-lg border border-border bg-muted/30 p-6 space-y-3">
            <p className="text-sm text-muted-foreground uppercase tracking-widest font-medium">
              Your Access Code
            </p>
            <p
              className="text-5xl font-mono font-bold tracking-[0.25em] text-foreground select-all"
              data-testid="access-code-display"
            >
              {generatedCode}
            </p>
            <p className="text-xs text-muted-foreground">
              Tap the code to select it, then copy it somewhere safe.
            </p>
          </div>

          <Button
            className="w-full"
            size="lg"
            onClick={() => navigate("/dashboard")}
            data-testid="button-go-to-dashboard"
          >
            Go to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-md space-y-8">
        <div className="space-y-1 text-center">
          <h1 className="text-3xl font-bold tracking-tight">Create your account</h1>
          <p className="text-muted-foreground text-sm">
            Fill in your details to get started.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5" data-testid="signup-form">
          <div className="space-y-2">
            <Label htmlFor="name">Full Name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jane Smith"
              autoComplete="name"
              data-testid="input-name"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jane@example.com"
              autoComplete="email"
              data-testid="input-email"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="source">How did you hear about us?</Label>
            <Select value={source} onValueChange={(v) => setSource(v as Source)}>
              <SelectTrigger id="source" data-testid="select-source">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="indeed">Indeed</SelectItem>
                <SelectItem value="upwork">Upwork</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="paymentMethod">Payment Method</Label>
            <Select
              value={paymentMethod}
              onValueChange={(v) => {
                setPaymentMethod(v as PaymentMethod);
                setPaymentHandle("");
              }}
            >
              <SelectTrigger id="paymentMethod" data-testid="select-payment-method">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="paypal">PayPal</SelectItem>
                <SelectItem value="wise">Wise</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="paymentHandle">
              {PAYMENT_HANDLE_LABELS[paymentMethod]}
            </Label>
            <Input
              id="paymentHandle"
              value={paymentHandle}
              onChange={(e) => setPaymentHandle(e.target.value)}
              placeholder={PAYMENT_HANDLE_PLACEHOLDERS[paymentMethod]}
              data-testid="input-payment-handle"
            />
          </div>

          {error && (
            <p className="text-sm text-destructive" data-testid="signup-error">
              {error}
            </p>
          )}

          <Button
            type="submit"
            className="w-full"
            size="lg"
            disabled={register.isPending}
            data-testid="button-submit"
          >
            {register.isPending ? "Creating account…" : "Create Account"}
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link href="/access" className="underline hover:text-foreground">
            Use an access code
          </Link>
        </p>
      </div>
    </div>
  );
}

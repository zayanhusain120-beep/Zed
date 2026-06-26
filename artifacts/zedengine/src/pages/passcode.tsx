import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { registerWorker } from "@workspace/api-client-react";

const WORKER_CODE = "18963";
const ADMIN_CODE = "200611";

type PaymentMethod = "paypal" | "wise" | "other";
type Source = "indeed" | "upwork" | "other";

interface WorkerProfile {
  name: string;
  email: string;
  handle: string;
  paymentMethod: PaymentMethod;
  source: Source;
}

function OptionButton({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "px-4 py-2 rounded border font-mono text-sm uppercase tracking-wide transition-colors",
        selected
          ? "bg-foreground text-background border-foreground"
          : "bg-card border-border text-muted-foreground hover:border-foreground/50 hover:text-foreground",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

export function PasscodePage() {
  const [step, setStep] = useState<"code" | "profile">("code");
  const [code, setCode] = useState("");
  const [codeError, setCodError] = useState("");

  const [profile, setProfile] = useState<WorkerProfile>({
    name: "",
    email: "",
    handle: "",
    paymentMethod: "paypal",
    source: "indeed",
  });
  const [profileError, setProfileError] = useState("");
  const [, setLocation] = useLocation();

  const handleCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim();

    if (trimmed === ADMIN_CODE) {
      localStorage.setItem("zedengine_role", "admin");
      localStorage.removeItem("zedengine_profile");
      window.dispatchEvent(new Event("zedengine_role_change"));
      setLocation("/admin");
      return;
    }

    if (trimmed === WORKER_CODE) {
      // Returning worker — already registered, skip the form
      const existingId = localStorage.getItem("zedengine_worker_id");
      if (existingId) {
        localStorage.setItem("zedengine_role", "worker");
        window.dispatchEvent(new Event("zedengine_role_change"));
        setLocation("/dashboard");
        return;
      }
      setStep("profile");
      return;
    }

    setCodError("Invalid code. Please try again.");
    setCode("");
  };

  const [submitting, setSubmitting] = useState(false);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { name, email, handle } = profile;

    if (!name.trim()) { setProfileError("Name is required."); return; }
    if (!email.trim() || !email.includes("@")) { setProfileError("A valid email is required."); return; }
    if (!handle.trim()) { setProfileError("Handle is required."); return; }

    setSubmitting(true);
    setProfileError("");

    try {
      // Get or create a stable UUID for this worker
      let workerId = localStorage.getItem("zedengine_worker_id");
      if (!workerId) {
        workerId = crypto.randomUUID();
      }

      const formattedHandle = handle.startsWith("@") ? handle : `@${handle}`;

      await registerWorker({
        id: workerId,
        name: name.trim(),
        email: email.trim(),
        handle: formattedHandle,
        paymentMethod: profile.paymentMethod,
        source: profile.source,
      });

      localStorage.setItem("zedengine_worker_id", workerId);
      localStorage.setItem("zedengine_role", "worker");
      localStorage.setItem("zedengine_profile", JSON.stringify({
        ...profile,
        handle: formattedHandle,
      }));
      window.dispatchEvent(new Event("zedengine_role_change"));
      setLocation("/dashboard");
    } catch {
      setProfileError("Something went wrong. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-3 mb-6">
            <img src="/logo.svg" alt="ZedEngine" className="w-10 h-10" />
            <span className="font-mono text-2xl font-bold tracking-tighter uppercase">ZedEngine</span>
          </div>

          {step === "code" ? (
            <>
              <h1 className="text-xl font-mono font-bold uppercase tracking-tight">Enter Access Code</h1>
              <p className="text-sm text-muted-foreground">Enter your code to access the platform</p>
            </>
          ) : (
            <>
              <h1 className="text-xl font-mono font-bold uppercase tracking-tight">Create Your Profile</h1>
              <p className="text-sm text-muted-foreground">Tell us a little about yourself before you get started</p>
            </>
          )}
        </div>

        {step === "code" ? (
          <form onSubmit={handleCodeSubmit} className="space-y-4">
            <Input
              type="password"
              inputMode="numeric"
              placeholder="••••"
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                setCodError("");
              }}
              className="text-center text-2xl tracking-[0.5em] font-mono h-14 bg-card border-border"
              autoFocus
              data-testid="input-passcode"
            />
            {codeError && (
              <p className="text-sm text-destructive text-center font-mono">{codeError}</p>
            )}
            <Button type="submit" className="w-full h-12 font-mono uppercase tracking-wider" data-testid="button-submit-code">
              Access
            </Button>
          </form>
        ) : (
          <form onSubmit={handleProfileSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <Label className="font-mono text-xs uppercase tracking-wide text-muted-foreground">Full Name</Label>
              <Input
                value={profile.name}
                onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
                placeholder="Jane Smith"
                className="bg-card border-border"
                autoFocus
                data-testid="input-name"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="font-mono text-xs uppercase tracking-wide text-muted-foreground">Email</Label>
              <Input
                type="email"
                value={profile.email}
                onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))}
                placeholder="jane@example.com"
                className="bg-card border-border"
                data-testid="input-email"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="font-mono text-xs uppercase tracking-wide text-muted-foreground">Handle</Label>
              <Input
                value={profile.handle}
                onChange={(e) => setProfile((p) => ({ ...p, handle: e.target.value.replace(/\s/g, "") }))}
                placeholder="@janesmith"
                className="bg-card border-border font-mono"
                data-testid="input-handle"
              />
            </div>

            <div className="space-y-2">
              <Label className="font-mono text-xs uppercase tracking-wide text-muted-foreground">Preferred Payment</Label>
              <div className="flex gap-2 flex-wrap">
                {(["paypal", "wise", "other"] as PaymentMethod[]).map((m) => (
                  <OptionButton
                    key={m}
                    selected={profile.paymentMethod === m}
                    onClick={() => setProfile((p) => ({ ...p, paymentMethod: m }))}
                  >
                    {m === "paypal" ? "PayPal" : m === "wise" ? "Wise" : "Other"}
                  </OptionButton>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="font-mono text-xs uppercase tracking-wide text-muted-foreground">How did you find us?</Label>
              <div className="flex gap-2 flex-wrap">
                {(["indeed", "upwork", "other"] as Source[]).map((s) => (
                  <OptionButton
                    key={s}
                    selected={profile.source === s}
                    onClick={() => setProfile((p) => ({ ...p, source: s }))}
                  >
                    {s === "indeed" ? "Indeed" : s === "upwork" ? "Upwork" : "Other"}
                  </OptionButton>
                ))}
              </div>
            </div>

            {profileError && (
              <p className="text-sm text-destructive font-mono">{profileError}</p>
            )}

            <Button type="submit" disabled={submitting} className="w-full h-12 font-mono uppercase tracking-wider" data-testid="button-submit-profile">
              {submitting ? "Joining..." : "Join ZedEngine"}
            </Button>

            <button
              type="button"
              onClick={() => { setStep("code"); setCode(""); setCodError(""); }}
              className="w-full text-xs text-muted-foreground font-mono hover:text-foreground transition-colors"
            >
              ← Back
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

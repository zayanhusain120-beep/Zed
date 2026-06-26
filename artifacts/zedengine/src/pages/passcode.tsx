import { useState } from "react";
import { useLocation, Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useVerifyCode } from "@workspace/api-client-react";

const BG =
  "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1920&q=80";

const glassInput =
  "bg-white/5 border-white/10 text-white placeholder:text-white/25 focus-visible:ring-white/20 focus-visible:border-white/30";

export function PasscodePage() {
  const [, navigate] = useLocation();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  const verify = useVerifyCode({
    mutation: {
      onSuccess(data) {
        if (data.role === "admin") {
          localStorage.setItem("zedengine_role", "admin");
          localStorage.removeItem("zedengine_worker_id");
          localStorage.removeItem("zedengine_profile");
        } else {
          localStorage.setItem("zedengine_role", "worker");
          if (data.workerId) localStorage.setItem("zedengine_worker_id", data.workerId);
          if (data.worker)
            localStorage.setItem("zedengine_profile", JSON.stringify(data.worker));
        }
        window.dispatchEvent(new Event("zedengine_role_change"));
        navigate(data.role === "admin" ? "/admin" : "/dashboard");
      },
      onError(err: any) {
        const msg =
          err?.response?.data?.error ?? err?.message ?? "Invalid code. Please try again.";
        setError(msg);
      },
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!code.trim()) {
      setError("Please enter your access code.");
      return;
    }
    verify.mutate({ data: { code: code.trim() } });
  }

  return (
    <div className="min-h-screen bg-black text-white flex flex-col overflow-hidden">
      {/* Background */}
      <div className="fixed inset-0 z-0">
        <img src={BG} alt="" aria-hidden className="w-full h-full object-cover opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/30 to-black/80" />
      </div>

      {/* Header */}
      <header className="relative z-10 px-8 py-6 flex items-center justify-between">
        <Link href="/">
          <span className="font-mono text-sm font-semibold tracking-[0.2em] uppercase text-white/70 hover:text-white transition-colors cursor-pointer">
            ZedEngine
          </span>
        </Link>
      </header>

      {/* Centered card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4">
        <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-white/[0.07] backdrop-blur-2xl p-7 shadow-2xl">
          <div className="mb-6">
            <p className="text-[11px] font-mono tracking-[0.3em] uppercase text-white/40 mb-1">
              Welcome back
            </p>
            <h1 className="text-xl font-semibold text-white">Log in</h1>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" data-testid="passcode-form">
            <div className="space-y-1.5">
              <Label className="text-white/60 text-xs uppercase tracking-wider font-medium">
                Access Code
              </Label>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="000000"
                maxLength={6}
                inputMode="numeric"
                autoFocus
                className={`${glassInput} text-center text-2xl tracking-[0.5em] font-mono`}
                data-testid="input-passcode"
              />
            </div>

            {error && (
              <p className="text-sm text-red-400" data-testid="passcode-error">
                {error}
              </p>
            )}

            <Button
              type="submit"
              className="w-full bg-white text-black hover:bg-white/90 font-semibold rounded-full h-11"
              disabled={verify.isPending}
              data-testid="button-submit-code"
            >
              {verify.isPending ? "Verifying…" : "Log In"}
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-white/30">
            Don't have an account?{" "}
            <Link href="/signup" className="text-white/60 hover:text-white underline underline-offset-2">
              Apply to join
            </Link>
          </p>
        </div>
      </main>

      <footer className="relative z-10 px-8 py-6 flex items-center justify-between text-white/20 text-[11px] font-mono">
        <span>&copy; {new Date().getFullYear()} ZedEngine</span>
        <span className="tracking-widest uppercase">Production-ready 3D</span>
      </footer>
    </div>
  );
}

import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useVerifyCode } from "@workspace/api-client-react";
import { Link } from "wouter";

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
    <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="space-y-1 text-center">
          <h1 className="text-3xl font-bold tracking-tight">Log In</h1>
          <p className="text-muted-foreground text-sm">
            Enter your 6-digit access code to continue.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5" data-testid="passcode-form">
          <div className="space-y-2">
            <Label htmlFor="code">Access Code</Label>
            <Input
              id="code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="000000"
              maxLength={6}
              inputMode="numeric"
              autoFocus
              className="text-center text-2xl tracking-[0.5em] font-mono"
              data-testid="input-passcode"
            />
          </div>

          {error && (
            <p className="text-sm text-destructive" data-testid="passcode-error">
              {error}
            </p>
          )}

          <Button
            type="submit"
            className="w-full"
            size="lg"
            disabled={verify.isPending}
            data-testid="button-submit-code"
          >
            {verify.isPending ? "Verifying…" : "Log In"}
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          Don't have an account?{" "}
          <Link href="/signup" className="underline hover:text-foreground">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}

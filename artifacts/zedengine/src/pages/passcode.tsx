import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const PASSCODES: Record<string, "worker" | "admin"> = {
  "1213": "worker",
  "2006": "admin",
};

export function PasscodePage() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [, setLocation] = useLocation();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const role = PASSCODES[code];
    if (!role) {
      setError("Invalid code. Please try again.");
      setCode("");
      return;
    }
    localStorage.setItem("zedengine_role", role);
    window.dispatchEvent(new Event("zedengine_role_change"));
    setLocation(role === "admin" ? "/admin" : "/dashboard");
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-3 mb-6">
            <img src="/logo.svg" alt="ZedEngine" className="w-10 h-10" />
            <span className="font-mono text-2xl font-bold tracking-tighter uppercase">ZedEngine</span>
          </div>
          <h1 className="text-xl font-mono font-bold uppercase tracking-tight">Enter Access Code</h1>
          <p className="text-sm text-muted-foreground">Enter your code to access the platform</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            type="password"
            inputMode="numeric"
            placeholder="••••"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setError("");
            }}
            className="text-center text-2xl tracking-[0.5em] font-mono h-14 bg-card border-border"
            autoFocus
            data-testid="input-passcode"
          />
          {error && (
            <p className="text-sm text-destructive text-center font-mono">{error}</p>
          )}
          <Button type="submit" className="w-full h-12 font-mono uppercase tracking-wider" data-testid="button-submit-code">
            Access
          </Button>
        </form>
      </div>
    </div>
  );
}

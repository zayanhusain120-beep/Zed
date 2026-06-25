import { Link } from "wouter";
import { useClerk } from "@clerk/react";
import { Button } from "@/components/ui/button";
import { useHealthCheck, getHealthCheckQueryKey } from "@workspace/api-client-react";

export function LandingPage() {
  const { openSignIn } = useClerk();
  const { data: health } = useHealthCheck({ query: { queryKey: getHealthCheckQueryKey() } });

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="px-8 py-6 border-b border-border flex justify-between items-center">
        <div className="flex items-center gap-3">
          <img src="/logo.svg" alt="ZedEngine Logo" className="w-8 h-8" />
          <span className="font-mono text-xl font-bold tracking-tighter uppercase">ZedEngine</span>
        </div>
        <div className="flex gap-4">
          <Button variant="ghost" onClick={() => openSignIn()} data-testid="button-admin-login">
            Admin Login
          </Button>
          <Button onClick={() => openSignIn()} data-testid="button-worker-login">
            Sign In / Apply
          </Button>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center text-center px-4">
        <h1 className="text-5xl md:text-7xl font-sans font-extrabold tracking-tight mb-6 max-w-4xl">
          PRECISION WORK FOR <br /> PROFESSIONAL MODELERS.
        </h1>
        <p className="text-muted-foreground text-lg md:text-xl max-w-2xl mb-12">
          Fixed-price, high-quality 3D modeling jobs. No bidding wars, no nonsense. Claim a project, deliver excellence, get paid.
        </p>
        <div className="flex gap-6">
          <Button size="lg" className="text-lg px-8 py-6" onClick={() => openSignIn()} data-testid="button-get-started">
            Browse Projects
          </Button>
        </div>
      </main>

      <footer className="py-8 border-t border-border flex flex-col items-center gap-2 text-muted-foreground text-sm">
        <p>&copy; {new Date().getFullYear()} ZedEngine. All rights reserved.</p>
        {health && <p className="text-xs font-mono opacity-50 flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-green-500 inline-block"></span> System: {health.status}</p>}
      </footer>
    </div>
  );
}


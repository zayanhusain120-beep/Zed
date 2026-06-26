import { Link } from "wouter";
import { Button } from "@/components/ui/button";

const BG =
  "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1920&q=80";

export function LandingPage() {
  return (
    <div className="min-h-screen bg-black text-white flex flex-col overflow-hidden">
      {/* Background image */}
      <div className="fixed inset-0 z-0">
        <img
          src={BG}
          alt=""
          aria-hidden
          className="w-full h-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/30 to-black/80" />
      </div>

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
          asChild
          className="bg-white text-black hover:bg-white/90 text-sm font-semibold px-8 h-11 rounded-full tracking-wide"
          data-testid="button-get-started"
        >
          <Link href="/access">Apply to join</Link>
        </Button>
      </main>

      {/* Footer */}
      <footer className="relative z-10 px-8 py-6 flex items-center justify-between text-white/20 text-[11px] font-mono">
        <span>&copy; {new Date().getFullYear()} ZedEngine</span>
        <span className="tracking-widest uppercase">Production-ready 3D</span>
      </footer>
    </div>
  );
}

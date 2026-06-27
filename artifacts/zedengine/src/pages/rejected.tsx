import { Link } from "wouter";

export function RejectedPage() {
  return (
    <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center px-6 text-center">
      {/* Background */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-b from-zinc-950 via-black to-black" />
      </div>

      <div className="relative z-10 max-w-md space-y-8">
        {/* Icon */}
        <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mx-auto">
          <svg className="w-8 h-8 text-white/30" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z" />
          </svg>
        </div>

        {/* Message */}
        <div className="space-y-3">
          <p className="text-[11px] font-mono tracking-[0.3em] uppercase text-white/30">Application received</p>
          <h1 className="text-2xl font-semibold text-white leading-snug">
            Thanks for your interest
          </h1>
          <p className="text-sm text-white/50 leading-relaxed">
            We've reviewed your answers and our team is looking for a specific level of 3D modeling
            experience right now. We appreciate you taking the time and encourage you to sharpen
            your skills and apply again in the future.
          </p>
        </div>

        {/* Suggestions */}
        <div className="rounded-2xl bg-white/[0.04] border border-white/8 p-6 space-y-3 text-left">
          <p className="text-xs font-semibold uppercase tracking-widest text-white/30">In the meantime</p>
          <ul className="space-y-2.5 text-sm text-white/50">
            <li className="flex gap-2.5">
              <span className="text-white/20 shrink-0 mt-0.5">–</span>
              Practice modeling printable parts in Fusion 360 or Blender
            </li>
            <li className="flex gap-2.5">
              <span className="text-white/20 shrink-0 mt-0.5">–</span>
              Study FDM constraints: supports, overhangs, and infill
            </li>
            <li className="flex gap-2.5">
              <span className="text-white/20 shrink-0 mt-0.5">–</span>
              Build a portfolio of production-ready 3D models
            </li>
          </ul>
        </div>

        {/* Back link */}
        <Link href="/">
          <button className="text-sm text-white/40 hover:text-white underline underline-offset-4 transition-colors">
            ← Back to ZedEngine
          </button>
        </Link>
      </div>
    </div>
  );
}

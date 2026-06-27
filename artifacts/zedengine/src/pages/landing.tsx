import { useState, useEffect } from "react";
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
import { useRegisterWorker, useVerifyCode } from "@workspace/api-client-react";
import { X, Check, ArrowLeft, ArrowRight, Loader2 } from "lucide-react";

type Panel = "signup" | "login" | null;
type PaymentMethod = "paypal" | "wise" | "other";
type Source = "indeed" | "upwork" | "other";

interface ScreeningQuestion {
  id: number;
  order: number;
  text: string;
  type: string;
  image: string | null;
  options: string[];
  correctAnswer: unknown;
}

interface ScreeningConfig {
  questions: ScreeningQuestion[];
  passThreshold: number;
}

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

/* ── Shared glass class ──────────────────────────────────────────────────── */
const GLASS = "bg-white/[0.07] backdrop-blur-2xl border border-white/10";
const GLASS_INPUT = "bg-white/5 border-white/10 text-white placeholder:text-white/25 focus-visible:ring-white/20 focus-visible:border-white/30";
const GLASS_SELECT = "bg-white/5 border-white/10 text-white";

/* ── Choice option button ────────────────────────────────────────────────── */
function ChoiceBtn({
  label,
  selected,
  multi,
  onClick,
}: {
  label: string;
  selected: boolean;
  multi: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "w-full text-left px-4 py-3 rounded-xl border text-sm transition-all duration-150",
        selected
          ? "border-white/50 bg-white/10 text-white"
          : "border-white/10 bg-white/[0.03] text-white/60 hover:border-white/25 hover:text-white/80",
      ].join(" ")}
    >
      <div className="flex items-center gap-3">
        <div
          className={[
            "shrink-0 flex items-center justify-center border transition-colors",
            multi ? "w-4 h-4 rounded" : "w-4 h-4 rounded-full",
            selected ? "border-white bg-white" : "border-white/30",
          ].join(" ")}
        >
          {selected && <Check className="w-2.5 h-2.5 text-black" strokeWidth={3} />}
        </div>
        <span>{label}</span>
      </div>
    </button>
  );
}

/* ── Login panel ─────────────────────────────────────────────────────────── */
function LoginPanel({ onClose, onSwitchToSignup }: { onClose: () => void; onSwitchToSignup: () => void }) {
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
          if (data.worker) localStorage.setItem("zedengine_profile", JSON.stringify(data.worker));
        }
        window.dispatchEvent(new Event("zedengine_role_change"));
        navigate(data.role === "admin" ? "/admin" : "/dashboard");
      },
      onError(err: any) {
        setError(err?.response?.data?.error ?? err?.message ?? "Invalid code.");
      },
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!code.trim()) { setError("Please enter your access code."); return; }
    verify.mutate({ data: { code: code.trim() } });
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div
        className={`relative w-full max-w-sm rounded-2xl ${GLASS} p-7 shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute top-4 right-4 p-1.5 rounded-lg text-white/30 hover:text-white hover:bg-white/10 transition-colors">
          <X className="w-4 h-4" />
        </button>
        <div className="mb-6 pr-6">
          <p className="text-[11px] font-mono tracking-[0.3em] uppercase text-white/40 mb-1">Welcome back</p>
          <h2 className="text-xl font-semibold text-white">Log in</h2>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4" data-testid="passcode-form">
          <div className="space-y-1.5">
            <Label className="text-white/60 text-xs uppercase tracking-wider font-medium">Access Code</Label>
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="000000"
              maxLength={6}
              inputMode="numeric"
              autoFocus
              className={`${GLASS_INPUT} text-center text-2xl tracking-[0.5em] font-mono`}
              data-testid="input-passcode"
            />
          </div>
          {error && <p className="text-sm text-red-400" data-testid="passcode-error">{error}</p>}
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
          <button onClick={onSwitchToSignup} className="text-white/60 hover:text-white underline underline-offset-2">
            Apply now
          </button>
        </p>
      </div>
    </div>
  );
}

/* ── Signup panel (slide-based) ──────────────────────────────────────────── */
function SignupPanel({ onClose, onSwitchToLogin }: { onClose: () => void; onSwitchToLogin: () => void }) {
  const [, navigate] = useLocation();

  /* Screening config loaded from API */
  const [config, setConfig] = useState<ScreeningConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(true);

  useEffect(() => {
    fetch("/api/screening")
      .then((r) => r.json())
      .then((d: ScreeningConfig) => setConfig(d))
      .catch(() => setConfig({ questions: [], passThreshold: 60 }))
      .finally(() => setConfigLoading(false));
  }, []);

  /* Step 0 = personal info; 1..N = question slides; "done" = success */
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [visible, setVisible] = useState(true);

  /* Personal info */
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("paypal");
  const [paymentHandle, setPaymentHandle] = useState("");
  const [source, setSource] = useState<Source>("indeed");

  /* Screening answers: String(question.id) → answer(s) */
  const [answers, setAnswers] = useState<Record<string, string[]>>({});

  const [personalError, setPersonalError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);

  const questions = config?.questions ?? [];
  const totalSlides = 1 + questions.length; // personal + N question slides
  const progress = totalSlides > 1 ? step / (totalSlides - 1) : 0;

  function goTo(next: number) {
    setDirection(next > step ? 1 : -1);
    setVisible(false);
    setTimeout(() => {
      setStep(next);
      setVisible(true);
    }, 150);
  }

  function toggleAnswer(qId: string, option: string, type: string) {
    setAnswers((prev) => {
      const current = prev[qId] ?? [];
      if (type === "single") return { ...prev, [qId]: [option] };
      return {
        ...prev,
        [qId]: current.includes(option)
          ? current.filter((o) => o !== option)
          : [...current, option],
      };
    });
  }

  function validatePersonal(): boolean {
    if (!name.trim() || !email.trim() || !paymentHandle.trim()) {
      setPersonalError("Please fill in all fields.");
      return false;
    }
    setPersonalError(null);
    return true;
  }

  const register = useRegisterWorker({
    mutation: {
      onSuccess(data: any) {
        if (!data.admitted) {
          // Rejected — navigate to rejection page
          navigate("/rejected");
          return;
        }
        setGeneratedCode(data.worker?.accessCode ?? "");
        localStorage.setItem("zedengine_role", "worker");
        localStorage.setItem("zedengine_worker_id", data.worker?.id ?? "");
        localStorage.setItem("zedengine_profile", JSON.stringify(data.worker));
        window.dispatchEvent(new Event("zedengine_role_change"));
      },
      onError(err: any) {
        setSubmitError(err?.response?.data?.error ?? err?.message ?? "Registration failed.");
      },
    },
  });

  function handleSubmit() {
    setSubmitError(null);
    const unanswered = questions.filter((q) => !(answers[String(q.id)]?.length));
    if (unanswered.length > 0) {
      setSubmitError("Please answer all questions.");
      return;
    }
    const screeningAnswers: Record<string, string | string[]> = {};
    for (const q of questions) {
      const ans = answers[String(q.id)];
      screeningAnswers[String(q.id)] = q.type === "multi" ? ans : ans[0];
    }
    register.mutate({
      data: {
        id: crypto.randomUUID(),
        name: name.trim(),
        email: email.trim(),
        paymentMethod,
        paymentHandle: paymentHandle.trim(),
        source,
        screeningAnswers,
      } as any,
    });
  }

  /* ── Success state ── */
  if (generatedCode !== null) {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center px-4">
        <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
        <div
          className={`relative w-full max-w-sm rounded-2xl ${GLASS} p-8 shadow-2xl text-center space-y-6`}
          onClick={(e) => e.stopPropagation()}
        >
          <button onClick={onClose} className="absolute top-4 right-4 p-1.5 rounded-lg text-white/30 hover:text-white hover:bg-white/10 transition-colors">
            <X className="w-4 h-4" />
          </button>
          <div>
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center mx-auto mb-4">
              <Check className="w-6 h-6 text-emerald-400" />
            </div>
            <p className="text-[11px] font-mono tracking-[0.3em] uppercase text-white/40 mb-1">You're in</p>
            <h2 className="text-xl font-semibold text-white">Save your access code</h2>
            <p className="text-sm text-white/40 mt-1">Copy this somewhere safe — you'll need it to log in.</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-6">
            <p className="text-4xl font-mono font-bold tracking-[0.3em] text-white select-all" data-testid="access-code-display">
              {generatedCode}
            </p>
          </div>
          <Button
            className="w-full bg-white text-black hover:bg-white/90 font-semibold rounded-full h-11"
            onClick={() => navigate("/dashboard")}
            data-testid="button-go-to-dashboard"
          >
            Go to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  /* ── Loading config ── */
  if (configLoading) {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center px-4">
        <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
        <div className={`relative w-full max-w-sm rounded-2xl ${GLASS} p-10 shadow-2xl flex flex-col items-center gap-4`} onClick={(e) => e.stopPropagation()}>
          <Loader2 className="w-7 h-7 text-white/40 animate-spin" />
          <p className="text-sm text-white/40">Loading application…</p>
        </div>
      </div>
    );
  }

  const currentQuestion = step >= 1 ? questions[step - 1] : null;
  const isLastSlide = step === totalSlides - 1;
  const currentAnswers = currentQuestion ? (answers[String(currentQuestion.id)] ?? []) : [];
  const questionAnswered = !currentQuestion || currentAnswers.length > 0;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div
        className={`relative w-full max-w-xl rounded-2xl ${GLASS} shadow-2xl overflow-hidden flex flex-col`}
        style={{ maxHeight: "90vh" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header: progress + close */}
        <div className="px-7 pt-6 pb-4 shrink-0">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[11px] font-mono tracking-[0.3em] uppercase text-white/30">
              Step {step + 1} of {totalSlides}
            </p>
            <button onClick={onClose} className="p-1.5 rounded-lg text-white/30 hover:text-white hover:bg-white/10 transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
          {/* Progress bar */}
          <div className="h-0.5 w-full bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-white/50 rounded-full transition-all duration-300"
              style={{ width: `${Math.max(5, progress * 100)}%` }}
            />
          </div>
        </div>

        {/* Slide content */}
        <div
          className="flex-1 overflow-y-auto px-7 pb-4"
          style={{
            opacity: visible ? 1 : 0,
            transform: visible ? "translateY(0)" : `translateY(${direction * 12}px)`,
            transition: "opacity 150ms ease, transform 150ms ease",
          }}
        >
          {step === 0 ? (
            /* Personal info slide */
            <div className="space-y-5 py-2">
              <div>
                <p className="text-[11px] font-mono tracking-[0.3em] uppercase text-white/40 mb-1">Apply now</p>
                <h2 className="text-xl font-semibold text-white">Personal information</h2>
                <p className="text-sm text-white/40 mt-1">Let's start with the basics.</p>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-white/60 text-xs uppercase tracking-wider font-medium">Full Name</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Smith" className={GLASS_INPUT} data-testid="input-name" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-white/60 text-xs uppercase tracking-wider font-medium">Email</Label>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="jane@example.com" className={GLASS_INPUT} data-testid="input-email" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-white/60 text-xs uppercase tracking-wider font-medium">How did you hear about us?</Label>
                  <Select value={source} onValueChange={(v) => setSource(v as Source)}>
                    <SelectTrigger className={GLASS_SELECT} data-testid="select-source"><SelectValue /></SelectTrigger>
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
                    <Select value={paymentMethod} onValueChange={(v) => { setPaymentMethod(v as PaymentMethod); setPaymentHandle(""); }}>
                      <SelectTrigger className={GLASS_SELECT} data-testid="select-payment-method"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="paypal">PayPal</SelectItem>
                        <SelectItem value="wise">Wise</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-white/60 text-xs uppercase tracking-wider font-medium">{PAYMENT_HANDLE_LABELS[paymentMethod]}</Label>
                    <Input value={paymentHandle} onChange={(e) => setPaymentHandle(e.target.value)} placeholder={PAYMENT_HANDLE_PLACEHOLDERS[paymentMethod]} className={GLASS_INPUT} data-testid="input-payment-handle" />
                  </div>
                </div>
              </div>

              {personalError && <p className="text-sm text-red-400">{personalError}</p>}
            </div>
          ) : currentQuestion ? (
            /* Question slide */
            <div className="space-y-5 py-2">
              <div>
                <p className="text-[11px] font-mono tracking-[0.3em] uppercase text-white/40 mb-1">
                  Question {step} of {questions.length}
                  {currentQuestion.type === "multi" && <span className="ml-2">· select all that apply</span>}
                </p>
                <h2 className="text-lg font-semibold text-white leading-snug">{currentQuestion.text}</h2>
              </div>

              {currentQuestion.image && (
                <img
                  src={`/api/storage/public-objects/${currentQuestion.image}`}
                  alt={`Reference for question ${step}`}
                  className="w-full max-h-56 object-contain rounded-xl border border-white/10 bg-white/[0.03]"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                />
              )}

              <div className="space-y-2">
                {currentQuestion.options.map((option) => (
                  <ChoiceBtn
                    key={option}
                    label={option}
                    selected={currentAnswers.includes(option)}
                    multi={currentQuestion.type === "multi"}
                    onClick={() => toggleAnswer(String(currentQuestion.id), option, currentQuestion.type)}
                  />
                ))}
              </div>

              {submitError && isLastSlide && (
                <p className="text-sm text-red-400">{submitError}</p>
              )}
            </div>
          ) : null}
        </div>

        {/* Footer: nav buttons */}
        <div className="px-7 py-5 border-t border-white/8 shrink-0 flex items-center justify-between gap-3">
          <div>
            {step > 0 ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => goTo(step - 1)}
                className="text-white/40 hover:text-white hover:bg-white/10 gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </Button>
            ) : (
              <p className="text-xs text-white/25">
                Already a member?{" "}
                <button onClick={onSwitchToLogin} className="text-white/50 hover:text-white underline underline-offset-2">
                  Log in
                </button>
              </p>
            )}
          </div>

          {isLastSlide ? (
            <Button
              className="bg-white text-black hover:bg-white/90 font-semibold rounded-full px-6 h-10"
              onClick={handleSubmit}
              disabled={!questionAnswered || register.isPending}
              data-testid="button-submit"
            >
              {register.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Submitting…
                </>
              ) : (
                "Submit Application"
              )}
            </Button>
          ) : (
            <Button
              className="bg-white text-black hover:bg-white/90 font-semibold rounded-full px-6 h-10 gap-1.5"
              onClick={() => {
                if (step === 0 && !validatePersonal()) return;
                goTo(step + 1);
              }}
              disabled={step > 0 && !questionAnswered}
              data-testid="button-continue"
            >
              {step === 0 ? "Continue" : "Next"}
              <ArrowRight className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Landing Page ────────────────────────────────────────────────────────── */
const BG = "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1920&q=80";

export function LandingPage() {
  const [panel, setPanel] = useState<Panel>(null);

  return (
    <div className="min-h-screen bg-black text-white flex flex-col overflow-hidden">
      {/* Background */}
      <div className="fixed inset-0 z-0">
        <img src={BG} alt="" aria-hidden className="w-full h-full object-cover opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/30 to-black/80" />
      </div>

      {/* Header */}
      <header className="relative z-10 px-8 py-6 flex items-center justify-between">
        <span className="font-mono text-sm font-semibold tracking-[0.2em] uppercase text-white/70">ZedEngine</span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setPanel("login")}
          className="text-white/60 hover:text-white hover:bg-white/10 text-xs tracking-widest uppercase"
          data-testid="button-access"
        >
          Log in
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
          Claim fixed-price 3D modeling projects, create clean production-ready files, and get paid per completed contract.
        </p>
        <Button
          onClick={() => setPanel("signup")}
          className="bg-white text-black hover:bg-white/90 text-sm font-semibold px-8 h-11 rounded-full tracking-wide"
          data-testid="button-get-started"
        >
          Apply now
        </Button>
      </main>

      {/* Footer */}
      <footer className="relative z-10 px-8 py-6 flex items-center justify-between text-white/20 text-[11px] font-mono">
        <span>&copy; {new Date().getFullYear()} ZedEngine</span>
        <span className="tracking-widest uppercase">Production-ready 3D</span>
      </footer>

      {/* Panels */}
      {panel === "login" && <LoginPanel onClose={() => setPanel(null)} onSwitchToSignup={() => setPanel("signup")} />}
      {panel === "signup" && <SignupPanel onClose={() => setPanel(null)} onSwitchToLogin={() => setPanel("login")} />}
    </div>
  );
}

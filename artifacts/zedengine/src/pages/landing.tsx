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
import { useRegisterWorker, useVerifyCode } from "@workspace/api-client-react";
import { X, Check, ChevronDown } from "lucide-react";

const BG =
  "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1920&q=80";

type Panel = "signup" | "login" | null;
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

const glassInput =
  "bg-white/5 border-white/10 text-white placeholder:text-white/25 focus-visible:ring-white/20 focus-visible:border-white/30";
const glassSelect = "bg-white/5 border-white/10 text-white focus:ring-white/20";

/* ── Screening question config ──────────────────────────────────────────── */
type QuestionType = "single" | "multi";

interface Question {
  id: string;
  text: string;
  type: QuestionType;
  image?: string; // public-objects path
  options: string[];
  partOf?: string; // links Part B to Part A answer
}

const SCREENING_QUESTIONS: Question[] = [
  {
    id: "software",
    text: "What 3D modeling/CAD software do you use most?",
    type: "multi",
    options: [
      "Fusion 360",
      "SolidWorks",
      "Blender",
      "Autocad",
      "Rhino",
      "SketchUp",
      "Maya / 3ds Max",
      "Other",
    ],
  },
  {
    id: "fdm_experience",
    text: "Have you designed models specifically for FDM 3D printing before?",
    type: "single",
    options: [
      "Yes, many times",
      "Yes, a few times",
      "I have only made visual/digital 3D models",
      "No",
    ],
  },
  {
    id: "building_time",
    text: "Approximate the time it would take you to create a 3D model of this building from scratch. Assume you can utilize Google Earth to get a 360° reference.",
    type: "single",
    image: "skill-1",
    options: ["1 - 2 hours", "2 - 4 hours", "4 - 6 hours", "6 - 8 hours"],
  },
  {
    id: "moving_parts",
    text: "How comfortable are you with 3D modeling moving parts and mechanisms?",
    type: "single",
    options: [
      "Not confident",
      "A little confident",
      "Somewhat confident",
      "Mostly confident",
      "Very confident",
    ],
  },
  {
    id: "number_context",
    text: 'What is the context of the number "203" in the image below?',
    type: "single",
    image: "skill-2",
    options: [
      "Number of pieces",
      "Number of lines",
      "Number of layers",
      "Progress bar",
    ],
  },
  {
    id: "printer_trouble",
    text: "Which object below would a 3D printer have the most trouble with? Assume each object is printed at 0% infill.",
    type: "single",
    image: "skill-3",
    options: ["1", "2", "3", "4"],
  },
  {
    id: "printer_trouble_reason",
    text: "What is the reason for your answer in the previous question?",
    type: "single",
    options: ["Temperature", "Humidity", "Magnetism", "Gravity"],
  },
];

/* ── Choice button ──────────────────────────────────────────────────────── */
function ChoiceButton({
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
            selected
              ? "border-white bg-white"
              : "border-white/30",
          ].join(" ")}
        >
          {selected && <Check className="w-2.5 h-2.5 text-black" strokeWidth={3} />}
        </div>
        <span>{label}</span>
      </div>
    </button>
  );
}

/* ── Screening question component ───────────────────────────────────────── */
function ScreeningQuestion({
  question,
  answers,
  onToggle,
  index,
}: {
  question: Question;
  answers: Record<string, string[]>;
  onToggle: (qId: string, option: string) => void;
  index: number;
}) {
  const selected = answers[question.id] ?? [];

  return (
    <div className="space-y-3">
      <div className="flex gap-3">
        <span className="shrink-0 w-6 h-6 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-[11px] font-semibold text-white/60 mt-0.5">
          {index + 1}
        </span>
        <p className="text-sm text-white/90 leading-relaxed pt-0.5">
          {question.text}
          {question.type === "multi" && (
            <span className="ml-2 text-[10px] text-white/30 font-medium uppercase tracking-wider">
              (select all that apply)
            </span>
          )}
        </p>
      </div>

      {question.image && (
        <div className="ml-9">
          <img
            src={`/api/storage/public-objects/${question.image}`}
            alt={`Reference for question ${index + 1}`}
            className="max-h-64 w-full object-contain rounded-xl border border-white/10 bg-white/[0.03]"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = "none";
            }}
          />
        </div>
      )}

      <div className="ml-9 space-y-2">
        {question.options.map((option) => (
          <ChoiceButton
            key={option}
            label={option}
            selected={selected.includes(option)}
            multi={question.type === "multi"}
            onClick={() => onToggle(question.id, option)}
          />
        ))}
      </div>
    </div>
  );
}

/* ── Login panel (small modal, unchanged) ───────────────────────────────── */
function LoginPanel({
  onClose,
  onSwitchToSignup,
}: {
  onClose: () => void;
  onSwitchToSignup: () => void;
}) {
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
        className="relative w-full max-w-sm rounded-2xl border border-white/10 bg-white/[0.07] backdrop-blur-2xl p-7 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-white/30 hover:text-white hover:bg-white/10 transition-colors"
        >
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
              className={`${glassInput} text-center text-2xl tracking-[0.5em] font-mono`}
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

/* ── Signup panel (full-screen, two-step) ───────────────────────────────── */
function SignupPanel({
  onClose,
  onSwitchToLogin,
}: {
  onClose: () => void;
  onSwitchToLogin: () => void;
}) {
  const [, navigate] = useLocation();

  /* Step: "personal" | "screening" | "done" */
  const [step, setStep] = useState<"personal" | "screening" | "done">("personal");

  /* Personal info */
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("paypal");
  const [paymentHandle, setPaymentHandle] = useState("");
  const [source, setSource] = useState<Source>("indeed");

  /* Screening answers: qId → selected option(s) */
  const [answers, setAnswers] = useState<Record<string, string[]>>({});

  const [error, setError] = useState<string | null>(null);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);

  const register = useRegisterWorker({
    mutation: {
      onSuccess(data) {
        setGeneratedCode(data.accessCode ?? "");
        localStorage.setItem("zedengine_role", "worker");
        localStorage.setItem("zedengine_worker_id", data.id);
        localStorage.setItem("zedengine_profile", JSON.stringify(data));
        window.dispatchEvent(new Event("zedengine_role_change"));
        setStep("done");
      },
      onError(err: any) {
        setError(err?.response?.data?.error ?? err?.message ?? "Registration failed.");
      },
    },
  });

  function toggleAnswer(qId: string, option: string) {
    const q = SCREENING_QUESTIONS.find((q) => q.id === qId);
    if (!q) return;
    setAnswers((prev) => {
      const current = prev[qId] ?? [];
      if (q.type === "single") {
        return { ...prev, [qId]: [option] };
      }
      return {
        ...prev,
        [qId]: current.includes(option)
          ? current.filter((o) => o !== option)
          : [...current, option],
      };
    });
  }

  function handlePersonalContinue(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !email.trim() || !paymentHandle.trim()) {
      setError("Please fill in all fields.");
      return;
    }
    setStep("screening");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const unanswered = SCREENING_QUESTIONS.filter((q) => !(answers[q.id]?.length));
    if (unanswered.length > 0) {
      setError("Please answer all screening questions.");
      return;
    }
    const screeningAnswers: Record<string, string | string[]> = {};
    for (const q of SCREENING_QUESTIONS) {
      const ans = answers[q.id];
      screeningAnswers[q.id] = q.type === "multi" ? ans : ans[0];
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

  /* ─ Done state ─ */
  if (step === "done" && generatedCode) {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center px-4">
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
        <div
          className="relative w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.07] backdrop-blur-2xl p-8 shadow-2xl text-center space-y-6"
          onClick={(e) => e.stopPropagation()}
        >
          <button onClick={onClose} className="absolute top-4 right-4 p-1.5 rounded-lg text-white/30 hover:text-white hover:bg-white/10 transition-colors">
            <X className="w-4 h-4" />
          </button>
          <div className="space-y-1.5">
            <p className="text-[11px] font-mono tracking-[0.3em] uppercase text-white/40">You're in</p>
            <h2 className="text-xl font-semibold text-white">Save your access code</h2>
            <p className="text-sm text-white/40">You'll need this to log in. Copy it somewhere safe.</p>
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

  /* ─ Main full-screen panel ─ */
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div
        className="relative w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl border border-white/10 bg-[#0a0a0f]/95 backdrop-blur-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-7 py-5 border-b border-white/8 shrink-0">
          <div>
            <p className="text-[11px] font-mono tracking-[0.3em] uppercase text-white/40 mb-0.5">Apply now</p>
            <h2 className="text-xl font-semibold text-white">Create your account</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-white/30 hover:text-white hover:bg-white/10 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto">
          <div className="px-7 py-6 space-y-8">

            {/* ── Section 1: Personal Info ── */}
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 ${step !== "personal" ? "bg-emerald-500 text-white" : "bg-white text-black"}`}>
                  {step !== "personal" ? <Check className="w-3.5 h-3.5" /> : "1"}
                </div>
                <p className="text-sm font-semibold text-white">Personal information</p>
              </div>

              <div className="pl-9 space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-white/60 text-xs uppercase tracking-wider font-medium">Full Name</Label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jane Smith"
                    className={glassInput}
                    disabled={step === "screening"}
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
                    disabled={step === "screening"}
                    data-testid="input-email"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-white/60 text-xs uppercase tracking-wider font-medium">How did you hear about us?</Label>
                  <Select value={source} onValueChange={(v) => setSource(v as Source)} disabled={step === "screening"}>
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
                      onValueChange={(v) => { setPaymentMethod(v as PaymentMethod); setPaymentHandle(""); }}
                      disabled={step === "screening"}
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
                      disabled={step === "screening"}
                      data-testid="input-payment-handle"
                    />
                  </div>
                </div>

                {step === "personal" && (
                  <>
                    {error && <p className="text-sm text-red-400" data-testid="signup-error">{error}</p>}
                    <Button
                      type="button"
                      onClick={handlePersonalContinue}
                      className="w-full bg-white text-black hover:bg-white/90 font-semibold rounded-full h-11"
                      data-testid="button-continue"
                    >
                      Continue
                      <ChevronDown className="w-4 h-4 ml-1" />
                    </Button>
                  </>
                )}
              </div>
            </div>

            {/* ── Section 2: Screening questions ── */}
            {step === "screening" && (
              <div className="space-y-5">
                <div className="h-px bg-white/8" />
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 rounded-full bg-white text-black flex items-center justify-center text-[11px] font-semibold shrink-0">
                    2
                  </div>
                  <p className="text-sm font-semibold text-white">Screening questions</p>
                </div>

                <form onSubmit={handleSubmit}>
                  <div className="pl-9 space-y-8">
                    {SCREENING_QUESTIONS.map((q, i) => (
                      <ScreeningQuestion
                        key={q.id}
                        question={q}
                        answers={answers}
                        onToggle={toggleAnswer}
                        index={i}
                      />
                    ))}

                    {error && <p className="text-sm text-red-400">{error}</p>}

                    <Button
                      type="submit"
                      className="w-full bg-white text-black hover:bg-white/90 font-semibold rounded-full h-11"
                      disabled={register.isPending}
                      data-testid="button-submit"
                    >
                      {register.isPending ? "Creating account…" : "Submit Application"}
                    </Button>
                  </div>
                </form>
              </div>
            )}

          </div>
        </div>

        {/* Footer */}
        <div className="px-7 py-4 border-t border-white/8 shrink-0 text-center">
          <p className="text-xs text-white/30">
            Already have an account?{" "}
            <button onClick={onSwitchToLogin} className="text-white/60 hover:text-white underline underline-offset-2">
              Log in with your code
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

/* ── Landing Page ───────────────────────────────────────────────────────── */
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
        <span className="font-mono text-sm font-semibold tracking-[0.2em] uppercase text-white/70">
          ZedEngine
        </span>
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
          Claim fixed-price 3D modeling projects, create clean production-ready
          files, and get paid per completed contract.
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
      {panel === "login" && (
        <LoginPanel onClose={() => setPanel(null)} onSwitchToSignup={() => setPanel("signup")} />
      )}
      {panel === "signup" && (
        <SignupPanel onClose={() => setPanel(null)} onSwitchToLogin={() => setPanel("login")} />
      )}
    </div>
  );
}

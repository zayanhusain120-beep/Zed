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
import { AnimatedBackground } from "@/components/animated-background";
import { useRegisterWorker, useVerifyCode } from "@workspace/api-client-react";
import { X, Check, ArrowLeft, ArrowRight, Loader2, Download, Mail } from "lucide-react";

type Panel = "signup" | "login" | null;
type PaymentMethod = "paypal" | "wise" | "other";
type Source = "indeed" | "upwork" | "other";
type Stage = "info" | "email-verify" | number;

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
  other: "Handle / ID",
};
const PAYMENT_HANDLE_PLACEHOLDERS: Record<PaymentMethod, string> = {
  paypal: "your@paypal.email",
  wise: "your@wise.email or +1234567890",
  other: "Your payment identifier",
};

const GLASS = "bg-white/[0.07] backdrop-blur-2xl border border-white/10";
const GLASS_INPUT = "bg-white/5 border-white/10 text-white placeholder:text-white/25 focus-visible:ring-white/20 focus-visible:border-white/30";
const GLASS_SELECT = "bg-white/5 border-white/10 text-white";

function ChoiceBtn({ label, selected, multi, onClick }: { label: string; selected: boolean; multi: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "w-full text-left px-4 py-2.5 rounded-xl border text-sm transition-all duration-150",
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
      <div className={`relative w-full max-w-sm rounded-2xl ${GLASS} p-7 shadow-2xl`} onClick={(e) => e.stopPropagation()}>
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

function SignupPanel({ onClose, onSwitchToLogin }: { onClose: () => void; onSwitchToLogin: () => void }) {
  const [, navigate] = useLocation();

  const [config, setConfig] = useState<ScreeningConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  useEffect(() => {
    fetch("/api/screening")
      .then((r) => r.json())
      .then((d: ScreeningConfig) => setConfig(d))
      .catch(() => setConfig({ questions: [], passThreshold: 60 }))
      .finally(() => setConfigLoading(false));
  }, []);

  const [stage, setStage] = useState<Stage>("info");
  const [dir, setDir] = useState<1 | -1>(1);
  const [visible, setVisible] = useState(true);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [source, setSource] = useState<Source>("indeed");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("paypal");
  const [paymentHandle, setPaymentHandle] = useState("");
  const [paymentSkipped, setPaymentSkipped] = useState(false);
  const [infoError, setInfoError] = useState<string | null>(null);

  const [otpCode, setOtpCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [generatedCode, setGeneratedCode] = useState<string | null>(null);

  const questions = config?.questions ?? [];

  const TOTAL = 2 + questions.length;
  const stageIndex =
    stage === "info" ? 0 :
    stage === "email-verify" ? 1 :
    2 + (stage as number);
  const rawProgress = TOTAL > 1 ? stageIndex / (TOTAL - 1) : 0;
  const progressPct = Math.max(5, Math.min(100, Math.round(rawProgress * 20) * 5));

  function goTo(next: Stage, forward = true) {
    setDir(forward ? 1 : -1);
    setVisible(false);
    setTimeout(() => { setStage(next); setVisible(true); }, 150);
  }

  function validateInfo(): string | null {
    if (!name.trim()) return "Please enter your full name.";
    if (!email.trim()) return "Please enter your email address.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "Please enter a valid email address.";
    return null;
  }

  async function sendOtp() {
    const err = validateInfo();
    if (err) { setInfoError(err); return; }
    setInfoError(null);
    setSendingOtp(true);
    try {
      const r = await fetch("/api/email-otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Failed to send code");
      if (data.devCode) setDevCode(data.devCode);
      goTo("email-verify");
    } catch (e: any) {
      setInfoError(e.message);
    } finally {
      setSendingOtp(false);
    }
  }

  async function resendOtp() {
    setSendingOtp(true);
    setOtpError(null);
    try {
      const r = await fetch("/api/email-otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Failed to resend");
      if (data.devCode) setDevCode(data.devCode);
    } catch (e: any) {
      setOtpError(e.message);
    } finally {
      setSendingOtp(false);
    }
  }

  async function verifyOtp() {
    if (!otpCode.trim()) { setOtpError("Please enter the verification code."); return; }
    setVerifyingOtp(true);
    setOtpError(null);
    try {
      const r = await fetch("/api/email-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), code: otpCode.trim() }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Invalid code");
      goTo(0);
    } catch (e: any) {
      setOtpError(e.message);
    } finally {
      setVerifyingOtp(false);
    }
  }

  function toggleAnswer(qId: string, option: string, type: string) {
    setAnswers((prev) => {
      const cur = prev[qId] ?? [];
      if (type === "single") return { ...prev, [qId]: [option] };
      return {
        ...prev,
        [qId]: cur.includes(option) ? cur.filter((o) => o !== option) : [...cur, option],
      };
    });
  }

  const register = useRegisterWorker({
    mutation: {
      onSuccess(data: any) {
        if (!data.admitted) { navigate("/rejected"); return; }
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
    if (unanswered.length > 0) { setSubmitError("Please answer all questions."); return; }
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
        paymentMethod: paymentSkipped ? "other" : paymentMethod,
        paymentHandle: paymentSkipped ? "" : paymentHandle.trim(),
        source,
        screeningAnswers,
      } as any,
    });
  }

  function downloadCode() {
    if (!generatedCode) return;
    const safeName = name.trim().replace(/\s+/g, "-").toLowerCase().replace(/[^a-z0-9-]/g, "");
    const content = [
      "ZedEngine Worker Access Code",
      "============================",
      "",
      `Name: ${name.trim()}`,
      `Access Code: ${generatedCode}`,
      "",
      "IMPORTANT: Keep this code safe — you need it to log in to ZedEngine.",
      "Do not share this code with anyone.",
    ].join("\n");
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `zedengine-access-code-${safeName || "worker"}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  if (generatedCode !== null) {
    return (
      <div className="fixed inset-0 z-30 flex items-start justify-center p-4 overflow-y-auto">
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
        <div
          className={`relative w-full max-w-md rounded-2xl ${GLASS} p-8 shadow-2xl text-center space-y-5 my-auto`}
          onClick={(e) => e.stopPropagation()}
        >
          <button onClick={onClose} className="absolute top-4 right-4 p-1.5 rounded-lg text-white/30 hover:text-white hover:bg-white/10 transition-colors">
            <X className="w-4 h-4" />
          </button>
          <div>
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center mx-auto mb-4">
              <Check className="w-6 h-6 text-emerald-400" />
            </div>
            <p className="text-[11px] font-mono tracking-[0.3em] uppercase text-white/40 mb-1">Application approved</p>
            <h2 className="text-xl font-semibold text-white">Your access code</h2>
            <p className="text-sm text-white/40 mt-1.5 leading-relaxed">
              This is your personal login key — you'll need it every time you sign in. Save it before continuing.
            </p>
          </div>

          <div className="rounded-xl border border-white/20 bg-white/5 px-6 py-5 space-y-3">
            <p className="text-4xl font-mono font-bold tracking-[0.35em] text-white select-all" data-testid="access-code-display">
              {generatedCode}
            </p>
            <button
              onClick={downloadCode}
              className="inline-flex items-center gap-1.5 text-xs text-white/40 hover:text-white/70 border border-white/10 hover:border-white/25 rounded-lg px-3 py-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Download as .txt file
            </button>
          </div>

          <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl px-4 py-3">
            <p className="text-xs text-amber-400/80 leading-relaxed">
              <span className="font-semibold text-amber-400">⚠ Remember this code.</span> Once you leave this screen you cannot retrieve it again. Download the file or write it down.
            </p>
          </div>

          <Button
            className="w-full bg-white text-black hover:bg-white/90 font-semibold rounded-full h-11"
            onClick={() => navigate("/dashboard")}
            data-testid="button-go-to-dashboard"
          >
            I've saved it — enter dashboard
          </Button>
        </div>
      </div>
    );
  }

  if (configLoading) {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center px-4">
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
        <div className={`relative w-full max-w-sm rounded-2xl ${GLASS} p-10 shadow-2xl flex flex-col items-center gap-4`} onClick={(e) => e.stopPropagation()}>
          <Loader2 className="w-7 h-7 text-white/40 animate-spin" />
          <p className="text-sm text-white/40">Loading application…</p>
        </div>
      </div>
    );
  }

  const currentQ = typeof stage === "number" ? questions[stage] : null;
  const isLastQ = typeof stage === "number" && stage === questions.length - 1;
  const currentAnswers = currentQ ? (answers[String(currentQ.id)] ?? []) : [];
  const questionAnswered = !currentQ || currentAnswers.length > 0;

  return (
    <div className="fixed inset-0 z-30 flex items-start justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div
        className={`relative w-full max-w-2xl rounded-2xl ${GLASS} shadow-2xl flex flex-col my-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Progress header */}
        <div className="px-6 pt-5 pb-3 shrink-0">
          <div className="flex items-center justify-end mb-3">
            <button onClick={onClose} className="p-1.5 rounded-lg text-white/30 hover:text-white hover:bg-white/10 transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="h-1 w-full bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-white/55 rounded-full transition-all duration-500 ease-in-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Slide content */}
        <div
          className="px-6 pb-3"
          style={{
            opacity: visible ? 1 : 0,
            transform: visible ? "translateY(0)" : `translateY(${dir * 10}px)`,
            transition: "opacity 150ms ease, transform 150ms ease",
          }}
        >
          {/* ── Personal info ── */}
          {stage === "info" && (
            <div className="space-y-4 py-2">
              <div>
                <p className="text-[11px] font-mono tracking-[0.3em] uppercase text-white/40 mb-1">Apply now</p>
                <h2 className="text-xl font-semibold text-white">Personal information</h2>
                <p className="text-sm text-white/40 mt-1">Let's start with the basics.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-white/60 text-xs uppercase tracking-wider font-medium">Full Name</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Smith" className={GLASS_INPUT} data-testid="input-name" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-white/60 text-xs uppercase tracking-wider font-medium">Email</Label>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="jane@example.com" className={GLASS_INPUT} data-testid="input-email" />
                </div>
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

              {/* Payment section */}
              <div className="space-y-2.5 pt-1">
                <p className="text-white/70 text-sm font-medium">How would you like to be paid?</p>
                {!paymentSkipped ? (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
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
                        <Input value={paymentHandle} onChange={(e) => setPaymentHandle(e.target.value)} placeholder={PAYMENT_HANDLE_PLACEHOLDERS[paymentMethod]} className={GLASS_INPUT} data-testid="input-payment-handle" />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPaymentSkipped(true)}
                      className="text-xs text-white/30 hover:text-white/55 underline underline-offset-2 transition-colors"
                    >
                      I'll do this later
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
                    <p className="text-sm text-white/40">Payment details skipped — you can add them in your profile later.</p>
                    <button type="button" onClick={() => setPaymentSkipped(false)} className="ml-3 text-xs text-white/40 hover:text-white/60 underline shrink-0">
                      Add now
                    </button>
                  </div>
                )}
              </div>

              {infoError && <p className="text-sm text-red-400">{infoError}</p>}
            </div>
          )}

          {/* ── Email verification ── */}
          {stage === "email-verify" && (
            <div className="space-y-5 py-2">
              <div>
                <div className="w-10 h-10 rounded-full bg-blue-500/15 border border-blue-500/25 flex items-center justify-center mb-4">
                  <Mail className="w-5 h-5 text-blue-400" />
                </div>
                <p className="text-[11px] font-mono tracking-[0.3em] uppercase text-white/40 mb-1">Step 2 of {TOTAL}</p>
                <h2 className="text-xl font-semibold text-white">Verify your email</h2>
                <p className="text-sm text-white/40 mt-1">
                  We sent a 6-digit code to <span className="text-white/65">{email}</span>.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label className="text-white/60 text-xs uppercase tracking-wider font-medium">Verification Code</Label>
                <Input
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="000000"
                  maxLength={6}
                  inputMode="numeric"
                  autoFocus
                  className={`${GLASS_INPUT} text-center text-2xl tracking-[0.5em] font-mono`}
                  data-testid="input-otp"
                />
              </div>

              {devCode && (
                <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl px-4 py-3">
                  <p className="text-xs text-amber-400/80">
                    <span className="font-semibold text-amber-400">Dev mode — email not sent.</span> Your code is <span className="font-mono font-bold tracking-widest">{devCode}</span>
                  </p>
                </div>
              )}

              {otpError && <p className="text-sm text-red-400">{otpError}</p>}

              <button
                type="button"
                onClick={resendOtp}
                disabled={sendingOtp}
                className="text-xs text-white/30 hover:text-white/55 underline underline-offset-2 transition-colors disabled:opacity-50"
              >
                {sendingOtp ? "Sending…" : "Resend code"}
              </button>
            </div>
          )}

          {/* ── Screening question ── */}
          {typeof stage === "number" && currentQ && (
            <div className="space-y-4 py-2">
              <div>
                <p className="text-[11px] font-mono tracking-[0.3em] uppercase text-white/40 mb-1">
                  {currentQ.type === "multi" ? "Select all that apply" : "Select one"}
                </p>
                <h2 className="text-lg font-semibold text-white leading-snug">{currentQ.text}</h2>
              </div>

              {currentQ.image && (
                <img
                  src={`/api/storage/public-objects/${currentQ.image}`}
                  alt={`Reference for question ${(stage as number) + 1}`}
                  className="w-full max-h-52 object-contain rounded-xl border border-white/10 bg-white/[0.03]"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                />
              )}

              <div className="space-y-1.5">
                {currentQ.options.map((option) => (
                  <ChoiceBtn
                    key={option}
                    label={option}
                    selected={currentAnswers.includes(option)}
                    multi={currentQ.type === "multi"}
                    onClick={() => toggleAnswer(String(currentQ.id), option, currentQ.type)}
                  />
                ))}
              </div>

              {submitError && isLastQ && <p className="text-sm text-red-400">{submitError}</p>}
            </div>
          )}
        </div>

        {/* Footer nav */}
        <div className="px-6 py-4 border-t border-white/8 shrink-0 flex items-center justify-between gap-3">
          <div>
            {stage !== "info" ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  if (stage === "email-verify") goTo("info", false);
                  else if (stage === 0) goTo("email-verify", false);
                  else goTo((stage as number) - 1, false);
                }}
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

          <div>
            {stage === "info" && (
              <Button
                className="bg-white text-black hover:bg-white/90 font-semibold rounded-full px-6 h-10 gap-1.5"
                onClick={sendOtp}
                disabled={sendingOtp}
                data-testid="button-continue"
              >
                {sendingOtp ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Sending code…</>
                ) : (
                  <>Continue <ArrowRight className="w-4 h-4" /></>
                )}
              </Button>
            )}

            {stage === "email-verify" && (
              <Button
                className="bg-white text-black hover:bg-white/90 font-semibold rounded-full px-6 h-10 gap-1.5"
                onClick={verifyOtp}
                disabled={verifyingOtp || otpCode.length !== 6}
                data-testid="button-verify"
              >
                {verifyingOtp ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Verifying…</>
                ) : (
                  <>Verify <ArrowRight className="w-4 h-4" /></>
                )}
              </Button>
            )}

            {typeof stage === "number" && !isLastQ && (
              <Button
                className="bg-white text-black hover:bg-white/90 font-semibold rounded-full px-6 h-10 gap-1.5"
                onClick={() => goTo((stage as number) + 1)}
                disabled={!questionAnswered}
                data-testid="button-next"
              >
                Next <ArrowRight className="w-4 h-4" />
              </Button>
            )}

            {typeof stage === "number" && isLastQ && (
              <Button
                className="bg-white text-black hover:bg-white/90 font-semibold rounded-full px-6 h-10"
                onClick={handleSubmit}
                disabled={!questionAnswered || register.isPending}
                data-testid="button-submit"
              >
                {register.isPending ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Submitting…</>
                ) : (
                  "Submit Application"
                )}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  const [panel, setPanel] = useState<Panel>(null);

  return (
    <div className="min-h-screen bg-[#040410] text-white flex flex-col overflow-hidden">
      <AnimatedBackground />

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

      <footer className="relative z-10 px-8 py-6 flex items-center justify-between text-white/20 text-[11px] font-mono">
        <span>&copy; {new Date().getFullYear()} ZedEngine</span>
        <span className="tracking-widest uppercase">Production-ready 3D</span>
      </footer>

      {panel === "login" && <LoginPanel onClose={() => setPanel(null)} onSwitchToSignup={() => setPanel("signup")} />}
      {panel === "signup" && <SignupPanel onClose={() => setPanel(null)} onSwitchToLogin={() => setPanel("login")} />}
    </div>
  );
}

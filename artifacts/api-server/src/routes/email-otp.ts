import { Router, type IRouter } from "express";

const router: IRouter = Router();

interface OtpEntry { code: string; expires: number }
const store = new Map<string, OtpEntry>();

// Clean expired entries every 15 minutes
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of store) if (v.expires < now) store.delete(k);
}, 15 * 60 * 1000);

router.post("/email-otp/send", async (req, res) => {
  const { email } = req.body as { email?: string };
  if (!email || !email.includes("@")) {
    res.status(400).json({ error: "Valid email is required" });
    return;
  }
  const key = email.toLowerCase().trim();
  const code = String(Math.floor(100000 + Math.random() * 900000));
  store.set(key, { code, expires: Date.now() + 10 * 60 * 1000 });

  const isDev = process.env.NODE_ENV !== "production";

  // In production, configure SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS/SMTP_FROM
  // and wire up an email transport here.
  // For now (dev mode), the code is returned in the response.
  req.log.info({ email: key, code, isDev }, "Email OTP generated");
  res.json({ ok: true, ...(isDev ? { devCode: code } : {}) });
});

router.post("/email-otp/verify", (req, res) => {
  const { email, code } = req.body as { email?: string; code?: string };
  if (!email || !code) {
    res.status(400).json({ error: "email and code are required" });
    return;
  }
  const key = email.toLowerCase().trim();
  const entry = store.get(key);
  if (!entry) {
    res.status(400).json({ error: "No verification code was sent to this email. Please request a new one." });
    return;
  }
  if (Date.now() > entry.expires) {
    store.delete(key);
    res.status(400).json({ error: "Code expired. Please request a new code." });
    return;
  }
  if (entry.code !== code.trim()) {
    res.status(400).json({ error: "Incorrect code. Please check and try again." });
    return;
  }
  store.delete(key);
  res.json({ ok: true });
});

export default router;

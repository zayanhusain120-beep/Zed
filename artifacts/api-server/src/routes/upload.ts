import { Router, type IRouter } from "express";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import crypto from "crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.resolve(__dirname, "../../uploads");

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uid = crypto.randomBytes(12).toString("hex");
    cb(null, `${uid}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
  fileFilter: (_req, file, cb) => {
    const allowed = [
      "image/jpeg", "image/png", "image/gif", "image/webp", "image/svg+xml",
      "application/pdf", "application/zip",
    ];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("File type not allowed"));
    }
  },
});

function getRole(req: any): "worker" | "admin" | null {
  const role = req.headers["x-role"];
  if (role === "worker" || role === "admin") return role;
  return null;
}

const router: IRouter = Router();

router.post("/upload", (req, res, next) => {
  if (!getRole(req)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}, upload.single("file"), (req: any, res): void => {
  if (!req.file) {
    res.status(400).json({ error: "No file uploaded" });
    return;
  }
  res.json({
    url: `/api/uploads/${req.file.filename}`,
    fileName: req.file.originalname,
  });
});

export default router;

import fs from "fs";
import path from "path";
import crypto from "crypto";
import multer from "multer";
import { env } from "../config/env.js";
import { HttpError } from "../utils/HttpError.js";

const uploadDir = process.env.VERCEL ? "/tmp/uploads" : env.uploadDir;
fs.mkdirSync(uploadDir, { recursive: true });

const ALLOWED = {
  ".pdf": ["application/pdf"],
  ".docx": [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",
  ],
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  // Nama di disk acak: nama asli dari pengguna tidak pernah dipakai sebagai path
  filename: (req, file, cb) =>
    cb(
      null,
      crypto.randomUUID() + path.extname(file.originalname).toLowerCase(),
    ),
});

const upload = multer({
  storage,
  limits: { fileSize: env.maxFileMb * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED[ext] || !ALLOWED[ext].includes(file.mimetype)) {
      return cb(new HttpError(400, "Format file harus PDF atau DOCX."));
    }
    cb(null, true);
  },
});

// Cek "magic bytes": PDF diawali %PDF, DOCX adalah ZIP (diawali PK)
function signatureValid(filePath, ext) {
  const fd = fs.openSync(filePath, "r");
  const buf = Buffer.alloc(4);
  fs.readSync(fd, buf, 0, 4, 0);
  fs.closeSync(fd);
  return ext === ".pdf"
    ? buf.toString("latin1") === "%PDF"
    : buf[0] === 0x50 && buf[1] === 0x4b;
}

export const uploadDocument = (req, res, next) =>
  upload.single("file")(req, res, (err) => {
    if (err) {
      console.error("UPLOAD_ERROR:", err);
      if (err.code === "LIMIT_FILE_SIZE")
        return next(
          new HttpError(400, `Ukuran file maksimal ${env.maxFileMb} MB.`),
        );
      return next(
        err instanceof HttpError
          ? err
          : new HttpError(
              400,
              `Gagal mengunggah file: ${err.message || err.code}`,
            ),
      );
    }
    if (!req.file)
      return next(new HttpError(400, "File dokumen wajib diunggah."));
    const ext = path.extname(req.file.originalname).toLowerCase();
    if (!signatureValid(req.file.path, ext)) {
      fs.unlink(req.file.path, () => {});
      return next(
        new HttpError(400, "Isi file tidak sesuai dengan format PDF/DOCX."),
      );
    }
    next();
  });

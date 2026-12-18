import fs from "fs";
import path from "path";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import { HttpError } from "../utils/HttpError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { logActivity, notifyUsers, wakaIds, ketuaIds } from "../utils/audit.js";

const FINAL = ["DISETUJUI", "DITOLAK"];

const listInclude = {
  organization: { select: { id: true, name: true, shortName: true } },
  category: true,
  submittedBy: { select: { id: true, name: true } },
  activity: { select: { id: true, title: true } },
};

// Hanya Waka III yang melihat semua organisasi; peran lain SELALU dibatasi pada organisasinya (server-side, aman secara default)
const scope = (user) =>
  user.role === "WAKA3" ? {} : { organizationId: user.organizationId };

const originalName = (f) =>
  Buffer.from(f.originalname, "latin1").toString("utf8").slice(0, 255);
const removeFile = (f) => f && fs.unlink(f.path, () => {});

async function findScoped(user, id) {
  const s = await prisma.letterSubmission.findFirst({
    where: { id, ...scope(user) },
    include: listInclude,
  });
  if (!s) throw new HttpError(404, "Pengajuan tidak ditemukan.");
  return s;
}

export const list = asyncHandler(async (req, res) => {
  const { q, status, categoryId, organizationId, activityId, dateFrom, dateTo, arsip } =
    req.query;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));

  const where = { ...scope(req.user) };
  if (req.user.role === "WAKA3" && organizationId)
    where.organizationId = Number(organizationId);
  if (categoryId) where.categoryId = Number(categoryId);
  if (activityId) where.activityId = Number(activityId);
  if (arsip) where.status = { in: FINAL };
  if (status) where.status = status;
  if (q) {
    where.OR = [
      { subject: { contains: q } },
      { letterNumber: { contains: q } },
      { destination: { contains: q } },
    ];
  }
  if (dateFrom || dateTo) {
    where.submittedAt = {};
    if (dateFrom) where.submittedAt.gte = new Date(`${dateFrom}T00:00:00`);
    if (dateTo) where.submittedAt.lte = new Date(`${dateTo}T23:59:59.999`);
  }

  const [total, items] = await prisma.$transaction([
    prisma.letterSubmission.count({ where }),
    prisma.letterSubmission.findMany({
      where,
      include: listInclude,
      orderBy: { submittedAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  res.json({
    items,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

export const getOne = asyncHandler(async (req, res) => {
  const base = await findScoped(req.user, Number(req.params.id));
  const [documents, reviews, decidedBy] = await Promise.all([
    prisma.letterDocument.findMany({
      where: { submissionId: base.id },
      orderBy: { version: "desc" },
      include: { uploadedBy: { select: { id: true, name: true } } },
    }),
    prisma.letterReview.findMany({
      where: { submissionId: base.id },
      orderBy: { createdAt: "desc" },
      include: { reviewer: { select: { id: true, name: true } } },
    }),
    base.decidedById
      ? prisma.user.findUnique({
          where: { id: base.decidedById },
          select: { id: true, name: true },
        })
      : null,
  ]);
  res.json({ submission: { ...base, documents, reviews, decidedBy } });
});

export const create = asyncHandler(async (req, res) => {
  const { categoryId, letterDate, subject, destination, notes } = req.body;
  let letterNumber = (req.body.letterNumber || "").trim();
  const { user, file } = req;

  try {
    const category = await prisma.letterCategory.findUnique({
      where: { id: Number(categoryId) },
    });
    if (!category) throw new HttpError(400, "Jenis surat tidak valid.");

    // Tautan ke kegiatan bersifat opsional, tetapi harus kegiatan milik organisasi pengaju
    let activityId = null;
    if (req.body.activityId) {
      const act = await prisma.activity.findFirst({
        where: {
          id: Number(req.body.activityId),
          organizationId: user.organizationId,
        },
      });
      if (!act) throw new HttpError(400, "Kegiatan tidak valid.");
      activityId = act.id;
    }

    // Auto-generate letterNumber if empty
    if (!letterNumber) {
      const letterDateObj = new Date(letterDate);
      const year = letterDateObj.getFullYear();
      const count = await prisma.letterSubmission.count({
        where: {
          organizationId: user.organizationId,
          categoryId: category.id,
          letterDate: {
            gte: new Date(`${year}-01-01`),
            lte: new Date(`${year}-12-31`),
          },
        },
      });
      const sequence = count + 1;

      const template = await prisma.letterTemplate.findFirst({
        where: { categoryId: category.id },
      });
      const numberPrefix = template?.numberPrefix || "SURAT";
      const org = await prisma.organization.findUnique({
        where: { id: user.organizationId },
        select: { shortName: true },
      });
      const shortName = org?.shortName || "ORG";

      letterNumber = `${sequence.toString().padStart(3, "0")}/${numberPrefix}/${shortName}/${year}`;
    }

    const submission = await prisma.$transaction(async (tx) => {
      const s = await tx.letterSubmission.create({
        data: {
          organizationId: user.organizationId,
          categoryId: category.id,
          activityId,
          submittedById: user.id,
          letterNumber,
          letterDate: new Date(letterDate),
          subject,
          destination,
          notes: notes || null,
          status: "MENUNGGU_PEMERIKSAAN",
          documents: {
            create: {
              version: 1,
              originalName: originalName(file),
              storedName: file.filename,
              mimeType: file.mimetype,
              size: file.size,
              uploadedById: user.id,
            },
          },
        },
      });
      const link = `/pengajuan/${s.id}`;
      await notifyUsers(tx, [user.id], {
        title: "Pengajuan berhasil dikirim",
        message: `Surat "${subject}" telah diajukan dan menunggu pemeriksaan Waka III.`,
        link,
      });
      await notifyUsers(tx, await wakaIds(tx), {
        title: "Pengajuan surat baru",
        message: `${user.organization.name} mengajukan surat "${subject}".`,
        link,
      });
      await logActivity(tx, {
        userId: user.id,
        action: "AJUKAN_SURAT",
        entity: "LetterSubmission",
        entityId: s.id,
        detail: subject,
        ip: req.ip,
      });
      return s;
    });
    res
      .status(201)
      .json({ message: "Pengajuan surat berhasil dikirim.", submission });
  } catch (err) {
    removeFile(file);
    throw err;
  }
});

export const uploadRevision = asyncHandler(async (req, res) => {
  const { user, file } = req;
  try {
    const s = await findScoped(user, Number(req.params.id));
    if (s.status !== "MEMERLUKAN_REVISI") {
      throw new HttpError(
        400,
        'Dokumen revisi hanya dapat diunggah saat status "Memerlukan revisi".',
      );
    }
    const last = await prisma.letterDocument.aggregate({
      where: { submissionId: s.id },
      _max: { version: true },
    });
    const version = (last._max.version || 0) + 1;

    await prisma.$transaction(async (tx) => {
      await tx.letterDocument.create({
        data: {
          submissionId: s.id,
          version,
          originalName: originalName(file),
          storedName: file.filename,
          mimeType: file.mimetype,
          size: file.size,
          uploadedById: user.id,
        },
      });
      await tx.letterSubmission.update({
        where: { id: s.id },
        data: { status: "MENUNGGU_PEMERIKSAAN" },
      });
      const link = `/pengajuan/${s.id}`;
      await notifyUsers(tx, await wakaIds(tx), {
        title: "Dokumen revisi diunggah",
        message: `${user.organization.name} mengunggah revisi (versi ${version}) untuk surat "${s.subject}".`,
        link,
      });
      await notifyUsers(tx, [user.id], {
        title: "Revisi berhasil dikirim",
        message: `Dokumen revisi surat "${s.subject}" telah dikirim dan menunggu pemeriksaan ulang.`,
        link,
      });
      await logActivity(tx, {
        userId: user.id,
        action: "UNGGAH_REVISI",
        entity: "LetterSubmission",
        entityId: s.id,
        detail: `Versi ${version}`,
        ip: req.ip,
      });
    });
    res.json({ message: "Dokumen revisi berhasil diunggah." });
  } catch (err) {
    removeFile(file);
    throw err;
  }
});

const NEXT_STATUS = {
  MULAI_PERIKSA: "SEDANG_DIPERIKSA",
  SETUJU: "DISETUJUI",
  REVISI: "MEMERLUKAN_REVISI",
  TOLAK: "DITOLAK",
};

export const review = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { action } = req.body;
  const note = (req.body.note || "").trim();

  const s = await prisma.letterSubmission.findUnique({ where: { id } });
  if (!s) throw new HttpError(404, "Pengajuan tidak ditemukan.");
  if (FINAL.includes(s.status))
    throw new HttpError(
      400,
      "Pengajuan ini sudah diputuskan dan tidak dapat diubah.",
    );

  if (action === "MULAI_PERIKSA") {
    // idempotent: dipanggil otomatis saat Waka III membuka detail
    if (s.status !== "MENUNGGU_PEMERIKSAAN")
      return res.json({ message: "Status tidak berubah." });
  } else if (s.status === "MEMERLUKAN_REVISI") {
    throw new HttpError(400, "Menunggu dokumen revisi dari organisasi.");
  }
  if ((action === "REVISI" || action === "TOLAK") && !note) {
    throw new HttpError(
      422,
      action === "REVISI"
        ? "Catatan revisi wajib diisi."
        : "Alasan penolakan wajib diisi.",
    );
  }

  const newStatus = NEXT_STATUS[action];
  const isFinal = FINAL.includes(newStatus);

  await prisma.$transaction(async (tx) => {
    await tx.letterSubmission.update({
      where: { id },
      data: {
        status: newStatus,
        ...(isFinal ? { decidedAt: new Date(), decidedById: req.user.id } : {}),
      },
    });
    await tx.letterReview.create({
      data: {
        submissionId: id,
        reviewerId: req.user.id,
        action,
        note: note || null,
      },
    });

    if (action !== "MULAI_PERIKSA") {
      const msgs = {
        SETUJU: [
          "Surat disetujui",
          `Surat "${s.subject}" telah disetujui. Dokumen dapat diunduh.`,
        ],
        REVISI: [
          "Surat memerlukan revisi",
          `Surat "${s.subject}" perlu direvisi. Catatan: ${note}`,
        ],
        TOLAK: [
          "Surat ditolak",
          `Surat "${s.subject}" ditolak. Alasan: ${note}`,
        ],
      };
      const [title, message] = msgs[action];
      await notifyUsers(tx, await ketuaIds(tx, s.organizationId), {
        title,
        message,
        link: `/pengajuan/${id}`,
      });
    }
    await logActivity(tx, {
      userId: req.user.id,
      action: `REVIEW_${action}`,
      entity: "LetterSubmission",
      entityId: id,
      detail: note || s.subject,
      ip: req.ip,
    });
  });
  res.json({ message: "Tindakan berhasil disimpan." });
});

export const download = asyncHandler(async (req, res) => {
  const submissionId = Number(req.params.id);
  const docId = Number(req.params.docId);
  // Pengecekan kepemilikan melalui scope: Ketua BPH tidak bisa mengunduh dokumen organisasi lain
  const doc = await prisma.letterDocument.findFirst({
    where: { id: docId, submissionId, submission: { ...scope(req.user) } },
  });
  if (!doc) throw new HttpError(404, "Dokumen tidak ditemukan.");

  const filePath = path.join(env.uploadDir, path.basename(doc.storedName));
  if (!fs.existsSync(filePath))
    throw new HttpError(404, "Berkas dokumen tidak ditemukan di penyimpanan.");

  await logActivity(prisma, {
    userId: req.user.id,
    action: "UNDUH_DOKUMEN",
    entity: "LetterDocument",
    entityId: doc.id,
    detail: doc.originalName,
    ip: req.ip,
  });
  res.download(filePath, doc.originalName);
});

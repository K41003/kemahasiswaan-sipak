import path from 'path';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../utils/HttpError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logActivity } from '../utils/audit.js';
import { orgIdOf } from '../utils/orgScope.js';

const clean = (v) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
const toDate = (v) => (v ? new Date(`${String(v).slice(0, 10)}T00:00:00.000Z`) : null);

function progressOf(tasks) {
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === 'SELESAI').length;
  return { total, done, percent: total ? Math.round((done / total) * 100) : 0 };
}

// Ketua BPH hanya menyentuh kegiatan organisasinya; Waka III dapat membaca kegiatan organisasi mana pun.
async function loadActivity(req, id, include) {
  const where = { id };
  if (req.user.role !== 'WAKA3') where.organizationId = req.user.organizationId;
  const a = await prisma.activity.findFirst({ where, include });
  if (!a) throw new HttpError(404, 'Kegiatan tidak ditemukan.');
  return a;
}

async function checkRefs(organizationId, { divisionId, picMemberId }) {
  if (divisionId) {
    const d = await prisma.division.findFirst({ where: { id: divisionId, organizationId } });
    if (!d) throw new HttpError(422, 'Divisi tidak valid.');
  }
  if (picMemberId) {
    const m = await prisma.member.findFirst({ where: { id: picMemberId, organizationId } });
    if (!m) throw new HttpError(422, 'Penanggung jawab tidak valid.');
  }
}

function checkDates(startDate, endDate) {
  if (startDate && endDate && endDate < startDate) throw new HttpError(422, 'Tanggal selesai tidak boleh sebelum tanggal mulai.');
}

function activityData(b) {
  const startDate = toDate(b.startDate);
  const endDate = toDate(b.endDate);
  checkDates(startDate, endDate);
  return {
    title: b.title,
    description: clean(b.description),
    divisionId: b.divisionId ? Number(b.divisionId) : null,
    picMemberId: b.picMemberId ? Number(b.picMemberId) : null,
    startDate,
    endDate,
    location: clean(b.location),
  };
}

/* ------------------------------ Kegiatan ------------------------------ */

export const list = asyncHandler(async (req, res) => {
  const organizationId = orgIdOf(req);
  const org = await prisma.organization.findUnique({ where: { id: organizationId } });
  if (!org) throw new HttpError(404, 'Organisasi tidak ditemukan.');

  const { status, q } = req.query;
  const periode = req.query.periode || org.periode;

  const where = { organizationId };
  if (periode !== 'SEMUA') where.periode = periode;
  if (status) where.status = status;
  if (q) where.title = { contains: q };

  const [rows, periodRows] = await Promise.all([
    prisma.activity.findMany({
      where,
      take: 200,
      include: {
        division: { select: { id: true, name: true } },
        picMember: { select: { id: true, name: true } },
        tasks: { select: { status: true } },
        _count: { select: { submissions: true, committee: true } },
      },
    }),
    prisma.activity.groupBy({ by: ['periode'], where: { organizationId }, _count: { _all: true } }),
  ]);

  // Urut: yang akan datang/berjalan dulu menurut tanggal mulai; tanpa tanggal di akhir
  const items = rows
    .map(({ tasks, ...a }) => ({ ...a, progress: progressOf(tasks) }))
    .sort((a, b) => {
      if (!a.startDate && !b.startDate) return b.id - a.id;
      if (!a.startDate) return 1;
      if (!b.startDate) return -1;
      return new Date(a.startDate) - new Date(b.startDate);
    });

  const periods = new Set(periodRows.map((p) => p.periode));
  periods.add(org.periode);
  res.json({ items, periode, currentPeriode: org.periode, periods: [...periods].sort().reverse() });
});

export const getOne = asyncHandler(async (req, res) => {
  const a = await loadActivity(req, Number(req.params.id), {
    organization: { select: { id: true, name: true, shortName: true, periode: true } },
    division: { select: { id: true, name: true } },
    picMember: { select: { id: true, name: true } },
    tasks: { include: { assignee: { select: { id: true, name: true } } } },
    committee: { include: { member: { select: { id: true, name: true, nim: true } } } },
    submissions: {
      orderBy: { submittedAt: 'desc' },
      select: { id: true, subject: true, letterNumber: true, status: true, submittedAt: true, category: { select: { name: true } } },
    },
  });
  // Tugas dengan tenggat terdekat dulu; tanpa tenggat di akhir
  const tasks = [...a.tasks].sort((x, y) => {
    if (!x.dueDate && !y.dueDate) return x.id - y.id;
    if (!x.dueDate) return 1;
    if (!y.dueDate) return -1;
    return new Date(x.dueDate) - new Date(y.dueDate) || x.id - y.id;
  });
  const committee = [...a.committee].sort((x, y) => x.id - y.id);
  res.json({ activity: { ...a, tasks, committee, progress: progressOf(tasks) } });
});

export const create = asyncHandler(async (req, res) => {
  const organizationId = req.user.organizationId;
  const org = await prisma.organization.findUnique({ where: { id: organizationId } });
  const data = activityData(req.body);
  await checkRefs(organizationId, data);

  const activity = await prisma.activity.create({
    data: { ...data, organizationId, periode: req.body.periode || org.periode, status: req.body.status || 'RENCANA' },
  });
  await logActivity(prisma, { userId: req.user.id, action: 'TAMBAH_KEGIATAN', entity: 'Activity', entityId: activity.id, detail: activity.title, ip: req.ip });
  res.status(201).json({ message: 'Kegiatan berhasil ditambahkan.', activity });
});

export const update = asyncHandler(async (req, res) => {
  const existing = await loadActivity(req, Number(req.params.id));
  const data = activityData(req.body);
  await checkRefs(existing.organizationId, data);
  if (req.body.status) data.status = req.body.status;
  if (req.body.periode) data.periode = req.body.periode;

  const activity = await prisma.activity.update({ where: { id: existing.id }, data });
  await logActivity(prisma, { userId: req.user.id, action: 'UBAH_KEGIATAN', entity: 'Activity', entityId: existing.id, detail: activity.title, ip: req.ip });
  res.json({ message: 'Kegiatan berhasil diperbarui.', activity });
});

export const remove = asyncHandler(async (req, res) => {
  const existing = await loadActivity(req, Number(req.params.id), { _count: { select: { submissions: true } } });
  if (existing._count.submissions > 0) {
    throw new HttpError(409, `Kegiatan ini memiliki ${existing._count.submissions} surat terkait sehingga tidak dapat dihapus. Ubah statusnya menjadi Batal bila tidak jadi dilaksanakan.`);
  }
  await prisma.$transaction(async (tx) => {
    await tx.activityTask.deleteMany({ where: { activityId: existing.id } });
    await tx.activityCommittee.deleteMany({ where: { activityId: existing.id } });
    await tx.activity.delete({ where: { id: existing.id } });
    await logActivity(tx, { userId: req.user.id, action: 'HAPUS_KEGIATAN', entity: 'Activity', entityId: existing.id, detail: existing.title, ip: req.ip });
  });
  res.json({ message: 'Kegiatan berhasil dihapus.' });
});

/* -------------------------------- Tugas -------------------------------- */

async function checkAssignee(organizationId, assigneeId) {
  if (!assigneeId) return;
  const m = await prisma.member.findFirst({ where: { id: assigneeId, organizationId } });
  if (!m) throw new HttpError(422, 'Pelaksana tugas tidak valid.');
}

function taskData(b) {
  return { title: b.title, assigneeId: b.assigneeId ? Number(b.assigneeId) : null, dueDate: toDate(b.dueDate), status: b.status || 'BELUM' };
}

export const createTask = asyncHandler(async (req, res) => {
  const a = await loadActivity(req, Number(req.params.id));
  const data = taskData(req.body);
  await checkAssignee(a.organizationId, data.assigneeId);
  const task = await prisma.activityTask.create({ data: { ...data, activityId: a.id }, include: { assignee: { select: { id: true, name: true } } } });
  await logActivity(prisma, { userId: req.user.id, action: 'TAMBAH_TUGAS', entity: 'ActivityTask', entityId: task.id, detail: `${a.title}: ${task.title}`, ip: req.ip });
  res.status(201).json({ message: 'Tugas berhasil ditambahkan.', task });
});

async function loadTask(req, a) {
  const task = await prisma.activityTask.findFirst({ where: { id: Number(req.params.taskId), activityId: a.id } });
  if (!task) throw new HttpError(404, 'Tugas tidak ditemukan.');
  return task;
}

export const updateTask = asyncHandler(async (req, res) => {
  const a = await loadActivity(req, Number(req.params.id));
  const task = await loadTask(req, a);
  const data = taskData(req.body);
  await checkAssignee(a.organizationId, data.assigneeId);
  const updated = await prisma.activityTask.update({ where: { id: task.id }, data, include: { assignee: { select: { id: true, name: true } } } });
  await logActivity(prisma, { userId: req.user.id, action: 'UBAH_TUGAS', entity: 'ActivityTask', entityId: task.id, detail: `${a.title}: ${updated.title} (${updated.status})`, ip: req.ip });
  res.json({ message: 'Tugas berhasil diperbarui.', task: updated });
});

export const removeTask = asyncHandler(async (req, res) => {
  const a = await loadActivity(req, Number(req.params.id));
  const task = await loadTask(req, a);
  await prisma.activityTask.delete({ where: { id: task.id } });
  await logActivity(prisma, { userId: req.user.id, action: 'HAPUS_TUGAS', entity: 'ActivityTask', entityId: task.id, detail: `${a.title}: ${task.title}`, ip: req.ip });
  res.json({ message: 'Tugas berhasil dihapus.' });
});

/* ------------------------------- Panitia ------------------------------- */

export const addCommittee = asyncHandler(async (req, res) => {
  const a = await loadActivity(req, Number(req.params.id));
  const memberId = Number(req.body.memberId);
  const member = await prisma.member.findFirst({ where: { id: memberId, organizationId: a.organizationId } });
  if (!member) throw new HttpError(422, 'Anggota tidak valid.');
  if (member.status !== 'AKTIF') throw new HttpError(422, 'Hanya anggota berstatus Aktif yang dapat menjadi panitia.');
  const dup = await prisma.activityCommittee.findUnique({ where: { activityId_memberId: { activityId: a.id, memberId } } });
  if (dup) throw new HttpError(409, `${member.name} sudah menjadi panitia kegiatan ini.`);

  const row = await prisma.activityCommittee.create({
    data: { activityId: a.id, memberId, role: req.body.role },
    include: { member: { select: { id: true, name: true, nim: true } } },
  });
  await logActivity(prisma, { userId: req.user.id, action: 'TAMBAH_PANITIA', entity: 'ActivityCommittee', entityId: row.id, detail: `${a.title}: ${member.name} (${row.role})`, ip: req.ip });
  res.status(201).json({ message: 'Panitia berhasil ditambahkan.', committee: row });
});

export const removeCommittee = asyncHandler(async (req, res) => {
  const a = await loadActivity(req, Number(req.params.id));
  const row = await prisma.activityCommittee.findFirst({ where: { id: Number(req.params.cid), activityId: a.id }, include: { member: true } });
  if (!row) throw new HttpError(404, 'Data panitia tidak ditemukan.');
  await prisma.activityCommittee.delete({ where: { id: row.id } });
  await logActivity(prisma, { userId: req.user.id, action: 'HAPUS_PANITIA', entity: 'ActivityCommittee', entityId: row.id, detail: `${a.title}: ${row.member.name}`, ip: req.ip });
  res.json({ message: 'Panitia berhasil dihapus.' });
});

export const uploadLpj = asyncHandler(async (req, res) => {
  const a = await loadActivity(req, Number(req.params.id));
  if (!req.file) throw new HttpError(400, 'File LPJ wajib diunggah.');
  const updated = await prisma.activity.update({
    where: { id: a.id },
    data: { lpjPath: req.file.path || req.file.filename, lpjName: req.file.originalname },
  });
  const wakaUsers = await prisma.user.findMany({ where: { role: 'WAKA3', isActive: true }, select: { id: true } });
  if (wakaUsers.length > 0) {
    await prisma.notification.createMany({
      data: wakaUsers.map((u) => ({
        userId: u.id,
        title: 'LPJ Proker Diunggah',
        message: `${a.title} telah mengunggah file LPJ.`,
        link: `/kegiatan/${a.id}`,
      })),
    });
  }
  res.json({ message: 'LPJ berhasil diunggah.', activity: updated });
});

export const uploadDocumentation = asyncHandler(async (req, res) => {
  const a = await loadActivity(req, Number(req.params.id));
  if (!req.file) throw new HttpError(400, 'File dokumentasi wajib diunggah.');
  const updated = await prisma.activity.update({
    where: { id: a.id },
    data: { documentationPath: req.file.path || req.file.filename, documentationName: req.file.originalname },
  });
  const wakaUsers = await prisma.user.findMany({ where: { role: 'WAKA3', isActive: true }, select: { id: true } });
  if (wakaUsers.length > 0) {
    await prisma.notification.createMany({
      data: wakaUsers.map((u) => ({
        userId: u.id,
        title: 'Dokumentasi Proker Diunggah',
        message: `${a.title} telah mengunggah dokumentasi kegiatan.`,
        link: `/kegiatan/${a.id}`,
      })),
    });
  }
  res.json({ message: 'Dokumentasi berhasil diunggah.', activity: updated });
});

export const saveCancelReason = asyncHandler(async (req, res) => {
  const a = await loadActivity(req, Number(req.params.id));
  const reason = (req.body.cancelReason || '').trim();
  if (!reason) throw new HttpError(400, 'Keterangan pembatalan wajib diisi.');
  const updated = await prisma.activity.update({
    where: { id: a.id },
    data: { status: 'BATAL', cancelReason: reason },
  });
  const wakaUsers = await prisma.user.findMany({ where: { role: 'WAKA3', isActive: true }, select: { id: true } });
  if (wakaUsers.length > 0) {
    await prisma.notification.createMany({
      data: wakaUsers.map((u) => ({
        userId: u.id,
        title: 'Proker Dibatalkan',
        message: `${a.title} dibatalkan: ${reason}`,
        link: `/kegiatan/${a.id}`,
      })),
    });
  }
  res.json({ message: 'Keterangan pembatalan disimpan.', activity: updated });
});

export const downloadRealization = asyncHandler(async (req, res) => {
  const a = await loadActivity(req, Number(req.params.id));
  const type = req.params.type;
  const filePath = type === 'lpj' ? a.lpjPath : a.documentationPath;
  const fileName = type === 'lpj' ? a.lpjName : a.documentationName;
  if (!filePath) throw new HttpError(404, 'File belum diunggah.');
  const abs = path.isAbsolute(filePath) ? filePath : path.resolve('uploads', filePath);
  res.download(abs, fileName || `${type}.pdf`);
});

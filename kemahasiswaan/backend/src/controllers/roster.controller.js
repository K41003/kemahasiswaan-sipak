import { prisma } from '../lib/prisma.js';
import { HttpError } from '../utils/HttpError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logActivity } from '../utils/audit.js';
import { orgIdOf } from '../utils/orgScope.js';

// Jabatan yang hanya boleh dipegang satu orang per organisasi per periode
const SINGLE = ['KETUA', 'WAKIL_KETUA', 'SEKRETARIS', 'BENDAHARA'];
const DIVISION_POSITIONS = ['KEPALA_DIVISI', 'STAF_DIVISI'];
const POSITION_LABEL = {
  KETUA: 'Ketua',
  WAKIL_KETUA: 'Wakil Ketua',
  SEKRETARIS: 'Sekretaris',
  BENDAHARA: 'Bendahara',
  KEPALA_DIVISI: 'Kepala Divisi',
  STAF_DIVISI: 'Staf Divisi',
};
const POSITION_ORDER = ['KETUA', 'WAKIL_KETUA', 'SEKRETARIS', 'BENDAHARA', 'KEPALA_DIVISI', 'STAF_DIVISI'];

async function ensureOrg(organizationId) {
  const org = await prisma.organization.findUnique({ where: { id: organizationId } });
  if (!org) throw new HttpError(404, 'Organisasi tidak ditemukan.');
  return org;
}

const clean = (v) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);

/* ------------------------------ Anggota ------------------------------ */

export const listMembers = asyncHandler(async (req, res) => {
  const organizationId = orgIdOf(req);
  const { q, status } = req.query;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 10));

  const where = { organizationId };
  if (status) where.status = status;
  if (q) where.OR = [{ name: { contains: q } }, { nim: { contains: q } }, { major: { contains: q } }];

  const [total, items] = await prisma.$transaction([
    prisma.member.count({ where }),
    prisma.member.findMany({
      where,
      orderBy: { name: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
      include: { _count: { select: { assignments: true } } },
    }),
  ]);
  res.json({ items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
});

function memberData(b) {
  return {
    name: b.name,
    nim: b.nim,
    email: clean(b.email)?.toLowerCase() ?? null,
    phone: clean(b.phone),
    major: clean(b.major),
    angkatan: b.angkatan ? Number(b.angkatan) : null,
    status: b.status || 'AKTIF',
    notes: clean(b.notes),
  };
}

export const createMember = asyncHandler(async (req, res) => {
  const organizationId = orgIdOf(req);
  const data = memberData(req.body);
  const dup = await prisma.member.findUnique({ where: { organizationId_nim: { organizationId, nim: data.nim } } });
  if (dup) throw new HttpError(409, `NIM ${data.nim} sudah terdaftar atas nama ${dup.name}.`);

  const member = await prisma.member.create({ data: { ...data, organizationId } });
  await logActivity(prisma, { userId: req.user.id, action: 'TAMBAH_ANGGOTA', entity: 'Member', entityId: member.id, detail: `${member.name} (${member.nim})`, ip: req.ip });
  res.status(201).json({ message: 'Anggota berhasil ditambahkan.', member });
});

export const updateMember = asyncHandler(async (req, res) => {
  const organizationId = orgIdOf(req);
  const id = Number(req.params.id);
  const existing = await prisma.member.findFirst({ where: { id, organizationId } });
  if (!existing) throw new HttpError(404, 'Anggota tidak ditemukan.');

  const data = memberData(req.body);
  if (data.nim !== existing.nim) {
    const dup = await prisma.member.findUnique({ where: { organizationId_nim: { organizationId, nim: data.nim } } });
    if (dup) throw new HttpError(409, `NIM ${data.nim} sudah terdaftar atas nama ${dup.name}.`);
  }

  const member = await prisma.member.update({ where: { id }, data });
  await logActivity(prisma, { userId: req.user.id, action: 'UBAH_ANGGOTA', entity: 'Member', entityId: id, detail: `${member.name} (${member.nim})`, ip: req.ip });
  res.json({ message: 'Data anggota berhasil diperbarui.', member });
});

export const removeMember = asyncHandler(async (req, res) => {
  const organizationId = orgIdOf(req);
  const id = Number(req.params.id);
  const m = await prisma.member.findFirst({
    where: { id, organizationId },
    include: { _count: { select: { assignments: true, activitiesPic: true, tasks: true, committees: true } } },
  });
  if (!m) throw new HttpError(404, 'Anggota tidak ditemukan.');
  if (m._count.assignments > 0) {
    throw new HttpError(409, 'Anggota ini pernah menjabat dalam kepengurusan. Ubah statusnya menjadi Alumni atau Nonaktif agar riwayat tetap tersimpan.');
  }
  if (m._count.activitiesPic + m._count.tasks + m._count.committees > 0) {
    throw new HttpError(409, 'Anggota ini tercatat pada kegiatan (penanggung jawab, panitia, atau tugas). Ubah statusnya menjadi Alumni atau Nonaktif agar riwayat tetap tersimpan.');
  }
  await prisma.member.delete({ where: { id } });
  await logActivity(prisma, { userId: req.user.id, action: 'HAPUS_ANGGOTA', entity: 'Member', entityId: id, detail: `${m.name} (${m.nim})`, ip: req.ip });
  res.json({ message: 'Anggota berhasil dihapus.' });
});

/* ------------------------------- Divisi ------------------------------- */

export const listDivisions = asyncHandler(async (req, res) => {
  const organizationId = orgIdOf(req);
  const items = await prisma.division.findMany({
    where: { organizationId },
    orderBy: { name: 'asc' },
    include: { _count: { select: { assignments: true } } },
  });
  res.json({ items });
});

export const createDivision = asyncHandler(async (req, res) => {
  const organizationId = orgIdOf(req);
  const { name, description } = req.body;
  const dup = await prisma.division.findUnique({ where: { organizationId_name: { organizationId, name } } });
  if (dup) throw new HttpError(409, `Divisi "${name}" sudah ada.`);
  const division = await prisma.division.create({ data: { organizationId, name, description: clean(description) } });
  await logActivity(prisma, { userId: req.user.id, action: 'TAMBAH_DIVISI', entity: 'Division', entityId: division.id, detail: name, ip: req.ip });
  res.status(201).json({ message: 'Divisi berhasil ditambahkan.', division });
});

export const updateDivision = asyncHandler(async (req, res) => {
  const organizationId = orgIdOf(req);
  const id = Number(req.params.id);
  const existing = await prisma.division.findFirst({ where: { id, organizationId } });
  if (!existing) throw new HttpError(404, 'Divisi tidak ditemukan.');
  const { name, description } = req.body;
  if (name !== existing.name) {
    const dup = await prisma.division.findUnique({ where: { organizationId_name: { organizationId, name } } });
    if (dup) throw new HttpError(409, `Divisi "${name}" sudah ada.`);
  }
  const division = await prisma.division.update({ where: { id }, data: { name, description: clean(description) } });
  await logActivity(prisma, { userId: req.user.id, action: 'UBAH_DIVISI', entity: 'Division', entityId: id, detail: name, ip: req.ip });
  res.json({ message: 'Divisi berhasil diperbarui.', division });
});

export const removeDivision = asyncHandler(async (req, res) => {
  const organizationId = orgIdOf(req);
  const id = Number(req.params.id);
  const d = await prisma.division.findFirst({ where: { id, organizationId }, include: { _count: { select: { assignments: true, activities: true } } } });
  if (!d) throw new HttpError(404, 'Divisi tidak ditemukan.');
  if (d._count.assignments + d._count.activities > 0) throw new HttpError(409, `Divisi "${d.name}" dipakai dalam data kepengurusan atau kegiatan sehingga tidak dapat dihapus.`);
  await prisma.division.delete({ where: { id } });
  await logActivity(prisma, { userId: req.user.id, action: 'HAPUS_DIVISI', entity: 'Division', entityId: id, detail: d.name, ip: req.ip });
  res.json({ message: 'Divisi berhasil dihapus.' });
});

/* --------------------------- Kepengurusan --------------------------- */

const boardInclude = {
  member: { select: { id: true, name: true, nim: true, status: true } },
  division: { select: { id: true, name: true } },
};

export const listPeriods = asyncHandler(async (req, res) => {
  const organizationId = orgIdOf(req);
  const org = await ensureOrg(organizationId);
  const rows = await prisma.boardAssignment.groupBy({ by: ['periode'], where: { organizationId }, _count: { _all: true } });
  const map = new Map(rows.map((r) => [r.periode, r._count._all]));
  if (!map.has(org.periode)) map.set(org.periode, 0);
  const items = [...map.entries()]
    .map(([periode, total]) => ({ periode, total, isCurrent: periode === org.periode }))
    .sort((a, b) => b.periode.localeCompare(a.periode));
  res.json({ items, currentPeriode: org.periode });
});

export const listBoard = asyncHandler(async (req, res) => {
  const organizationId = orgIdOf(req);
  const org = await ensureOrg(organizationId);
  const periode = req.query.periode || org.periode;
  const rows = await prisma.boardAssignment.findMany({ where: { organizationId, periode }, include: boardInclude });
  const items = rows.sort(
    (a, b) =>
      POSITION_ORDER.indexOf(a.position) - POSITION_ORDER.indexOf(b.position) ||
      (a.division?.name || '').localeCompare(b.division?.name || '') ||
      a.member.name.localeCompare(b.member.name)
  );
  res.json({ periode, items });
});

// Aturan: jabatan tunggal (ketua, wakil, sekretaris, bendahara) hanya satu orang per periode;
// jabatan divisi wajib punya divisi; satu kepala per divisi.
async function checkRules(db, { organizationId, periode, position, divisionId, excludeId }) {
  const notSelf = excludeId ? { id: { not: excludeId } } : {};

  if (DIVISION_POSITIONS.includes(position)) {
    if (!divisionId) throw new HttpError(422, `Jabatan ${POSITION_LABEL[position]} wajib memilih divisi.`);
    const div = await db.division.findFirst({ where: { id: divisionId, organizationId } });
    if (!div) throw new HttpError(422, 'Divisi tidak valid.');
    if (position === 'KEPALA_DIVISI') {
      const taken = await db.boardAssignment.findFirst({
        where: { organizationId, periode, position, divisionId, ...notSelf },
        include: { member: { select: { name: true } } },
      });
      if (taken) throw new HttpError(409, `Divisi ${div.name} sudah memiliki Kepala Divisi pada periode ${periode}: ${taken.member.name}.`);
    }
  } else if (divisionId) {
    throw new HttpError(422, `Jabatan ${POSITION_LABEL[position]} tidak terkait divisi tertentu.`);
  }

  if (SINGLE.includes(position)) {
    const taken = await db.boardAssignment.findFirst({
      where: { organizationId, periode, position, ...notSelf },
      include: { member: { select: { name: true } } },
    });
    if (taken) throw new HttpError(409, `Jabatan ${POSITION_LABEL[position]} pada periode ${periode} sudah diisi oleh ${taken.member.name}.`);
  }
}

export const createAssignment = asyncHandler(async (req, res) => {
  const organizationId = orgIdOf(req);
  const { memberId, periode, position } = req.body;
  const divisionId = DIVISION_POSITIONS.includes(position) && req.body.divisionId ? Number(req.body.divisionId) : null;

  const member = await prisma.member.findFirst({ where: { id: Number(memberId), organizationId } });
  if (!member) throw new HttpError(422, 'Anggota tidak valid.');
  if (member.status !== 'AKTIF') throw new HttpError(422, 'Hanya anggota berstatus Aktif yang dapat ditempatkan dalam kepengurusan.');

  const already = await prisma.boardAssignment.findUnique({ where: { memberId_periode: { memberId: member.id, periode } } });
  if (already) throw new HttpError(409, `${member.name} sudah menjabat pada periode ${periode}. Ubah jabatannya, bukan menambah baru.`);

  const row = await prisma.$transaction(async (tx) => {
    await checkRules(tx, { organizationId, periode, position, divisionId: req.body.divisionId ? Number(req.body.divisionId) : null });
    const r = await tx.boardAssignment.create({
      data: { organizationId, memberId: member.id, periode, position, divisionId },
      include: boardInclude,
    });
    await logActivity(tx, { userId: req.user.id, action: 'TAMBAH_PENGURUS', entity: 'BoardAssignment', entityId: r.id, detail: `${member.name}: ${POSITION_LABEL[position]} ${periode}`, ip: req.ip });
    return r;
  });
  res.status(201).json({ message: 'Pengurus berhasil ditambahkan.', assignment: row });
});

export const updateAssignment = asyncHandler(async (req, res) => {
  const organizationId = orgIdOf(req);
  const id = Number(req.params.id);
  const existing = await prisma.boardAssignment.findFirst({ where: { id, organizationId }, include: { member: true } });
  if (!existing) throw new HttpError(404, 'Data pengurus tidak ditemukan.');

  const { position } = req.body;
  const rawDivision = req.body.divisionId ? Number(req.body.divisionId) : null;
  const divisionId = DIVISION_POSITIONS.includes(position) ? rawDivision : null;

  const row = await prisma.$transaction(async (tx) => {
    await checkRules(tx, { organizationId, periode: existing.periode, position, divisionId: rawDivision, excludeId: id });
    const r = await tx.boardAssignment.update({ where: { id }, data: { position, divisionId }, include: boardInclude });
    await logActivity(tx, { userId: req.user.id, action: 'UBAH_PENGURUS', entity: 'BoardAssignment', entityId: id, detail: `${existing.member.name}: ${POSITION_LABEL[position]} ${existing.periode}`, ip: req.ip });
    return r;
  });
  res.json({ message: 'Data pengurus berhasil diperbarui.', assignment: row });
});

export const removeAssignment = asyncHandler(async (req, res) => {
  const organizationId = orgIdOf(req);
  const id = Number(req.params.id);
  const existing = await prisma.boardAssignment.findFirst({ where: { id, organizationId }, include: { member: true } });
  if (!existing) throw new HttpError(404, 'Data pengurus tidak ditemukan.');
  await prisma.boardAssignment.delete({ where: { id } });
  await logActivity(prisma, { userId: req.user.id, action: 'HAPUS_PENGURUS', entity: 'BoardAssignment', entityId: id, detail: `${existing.member.name}: ${POSITION_LABEL[existing.position]} ${existing.periode}`, ip: req.ip });
  res.json({ message: 'Pengurus dihapus dari periode ini.' });
});

// Serah terima: salin susunan pengurus ke periode baru (yang masih Aktif), lalu disunting bila ada pergantian.
export const copyBoard = asyncHandler(async (req, res) => {
  const organizationId = orgIdOf(req);
  const { fromPeriode, toPeriode } = req.body;
  if (fromPeriode === toPeriode) throw new HttpError(422, 'Periode tujuan harus berbeda dari periode asal.');

  const [source, existingTarget] = await Promise.all([
    prisma.boardAssignment.findMany({ where: { organizationId, periode: fromPeriode }, include: { member: true } }),
    prisma.boardAssignment.count({ where: { organizationId, periode: toPeriode } }),
  ]);
  if (source.length === 0) throw new HttpError(422, `Periode ${fromPeriode} belum memiliki data pengurus.`);
  if (existingTarget > 0) throw new HttpError(409, `Periode ${toPeriode} sudah memiliki data pengurus. Hapus atau sunting langsung di periode tersebut.`);

  const eligible = source.filter((a) => a.member.status === 'AKTIF');
  const skipped = source.length - eligible.length;

  await prisma.$transaction(async (tx) => {
    await tx.boardAssignment.createMany({
      data: eligible.map((a) => ({ organizationId, memberId: a.memberId, periode: toPeriode, position: a.position, divisionId: a.divisionId })),
    });
    await logActivity(tx, { userId: req.user.id, action: 'SALIN_PENGURUS', entity: 'BoardAssignment', detail: `${fromPeriode} -> ${toPeriode} (${eligible.length} orang)`, ip: req.ip });
  });
  res.status(201).json({
    message: `${eligible.length} pengurus disalin ke periode ${toPeriode}.${skipped ? ` ${skipped} orang dilewati karena tidak lagi berstatus Aktif.` : ''}`,
    copied: eligible.length,
    skipped,
  });
});

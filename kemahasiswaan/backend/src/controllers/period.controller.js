import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';

function resolveOrgId(req) {
  if (req.user.role === 'WAKA3') {
    const q = Number(req.query.organizationId || req.body?.organizationId);
    return Number.isInteger(q) && q > 0 ? q : null;
  }
  return req.user.organizationId || null;
}

// ==================== PERIODS ====================

export async function listPeriods(req, res, next) {
  try {
    const organizationId = resolveOrgId(req);
    const where = organizationId ? { organizationId } : {};
    const periods = await prisma.period.findMany({
      where,
      include: {
        organization: { select: { id: true, name: true, shortName: true } },
        _count: { select: { divisions: true, assignments: true } },
      },
      orderBy: [{ isActive: 'desc' }, { startDate: 'desc' }],
    });
    res.json({ periods });
  } catch (err) {
    next(err);
  }
}

export async function createPeriod(req, res, next) {
  try {
    const organizationId = resolveOrgId(req);
    if (!organizationId) {
      return res.status(400).json({ message: 'Organisasi wajib ditentukan.' });
    }
    const { name, startDate, endDate, isActive } = req.body;

    const period = await prisma.$transaction(async (tx) => {
      if (isActive) {
        await tx.period.updateMany({
          where: { organizationId, isActive: true },
          data: { isActive: false },
        });
      }
      return tx.period.create({
        data: {
          organizationId,
          name: name.trim(),
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          isActive: Boolean(isActive),
        },
      });
    });

    res.status(201).json({ period });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ message: 'Nama periode sudah ada di organisasi ini.' });
    }
    next(err);
  }
}

export async function updatePeriod(req, res, next) {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.period.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ message: 'Periode tidak ditemukan.' });
    if (req.user.role !== 'WAKA3' && existing.organizationId !== req.user.organizationId) {
      return res.status(403).json({ message: 'Akses ditolak.' });
    }

    const { name, startDate, endDate, isActive } = req.body;
    const period = await prisma.$transaction(async (tx) => {
      if (isActive) {
        await tx.period.updateMany({
          where: { organizationId: existing.organizationId, isActive: true, id: { not: id } },
          data: { isActive: false },
        });
      }
      return tx.period.update({
        where: { id },
        data: {
          ...(name !== undefined ? { name: name.trim() } : {}),
          ...(startDate !== undefined ? { startDate: new Date(startDate) } : {}),
          ...(endDate !== undefined ? { endDate: new Date(endDate) } : {}),
          ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
        },
      });
    });

    res.json({ period });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ message: 'Nama periode sudah ada di organisasi ini.' });
    }
    next(err);
  }
}

export async function handoverPeriod(req, res, next) {
  try {
    const id = Number(req.params.id);
    const target = await prisma.period.findUnique({ where: { id } });
    if (!target) return res.status(404).json({ message: 'Periode tujuan tidak ditemukan.' });
    if (req.user.role !== 'WAKA3' && target.organizationId !== req.user.organizationId) {
      return res.status(403).json({ message: 'Akses ditolak.' });
    }

    const { handoverNotes, deactivateOldAccounts } = req.body;

    const period = await prisma.$transaction(async (tx) => {
      await tx.period.updateMany({
        where: { organizationId: target.organizationId, isActive: true, id: { not: id } },
        data: { isActive: false },
      });

      const updated = await tx.period.update({
        where: { id },
        data: {
          isActive: true,
          handoverNotes: handoverNotes?.trim() || null,
          handoverAt: new Date(),
        },
      });

      await tx.organization.update({
        where: { id: target.organizationId },
        data: { periode: target.name },
      });

      if (deactivateOldAccounts) {
        await tx.user.updateMany({
          where: {
            organizationId: target.organizationId,
            role: { in: ['SEKRETARIS', 'BENDAHARA'] },
          },
          data: { isActive: false },
        });
      }

      return updated;
    });

    res.json({ period, message: 'Serah terima kepengurusan berhasil dicatat.' });
  } catch (err) {
    next(err);
  }
}

// ==================== DIVISIONS ====================

export async function listDivisions(req, res, next) {
  try {
    const periodId = Number(req.query.periodId);
    if (!periodId) return res.status(400).json({ message: 'periodId wajib diisi.' });

    const divisions = await prisma.division.findMany({
      where: { periodId },
      include: { _count: { select: { assignments: true } } },
      orderBy: { name: 'asc' },
    });
    res.json({ divisions });
  } catch (err) {
    next(err);
  }
}

export async function createDivision(req, res, next) {
  try {
    const { periodId, name, description } = req.body;
    const division = await prisma.division.create({
      data: {
        periodId: Number(periodId),
        name: name.trim(),
        description: description?.trim() || null,
      },
    });
    res.status(201).json({ division });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ message: 'Nama divisi sudah ada pada periode ini.' });
    }
    next(err);
  }
}

export async function deleteDivision(req, res, next) {
  try {
    const id = Number(req.params.id);
    await prisma.division.delete({ where: { id } });
    res.json({ message: 'Divisi dihapus.' });
  } catch (err) {
    next(err);
  }
}

// ==================== MEMBERS ====================

export async function listMembers(req, res, next) {
  try {
    const organizationId = resolveOrgId(req);
    const where = organizationId ? { organizationId } : {};
    const members = await prisma.member.findMany({
      where,
      orderBy: { name: 'asc' },
    });
    res.json({ members });
  } catch (err) {
    next(err);
  }
}

export async function createMember(req, res, next) {
  try {
    const organizationId = resolveOrgId(req);
    if (!organizationId) {
      return res.status(400).json({ message: 'Organisasi wajib ditentukan.' });
    }
    const { nim, name, email, phone, angkatan, status } = req.body;
    const member = await prisma.member.create({
      data: {
        organizationId,
        nim: nim.trim(),
        name: name.trim(),
        email: email?.trim() || null,
        phone: phone?.trim() || null,
        angkatan: angkatan?.trim() || null,
        status: status || 'AKTIF',
      },
    });
    res.status(201).json({ member });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ message: 'NIM sudah terdaftar di organisasi ini.' });
    }
    next(err);
  }
}

export async function updateMember(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { nim, name, email, phone, angkatan, status } = req.body;
    const member = await prisma.member.update({
      where: { id },
      data: {
        ...(nim !== undefined ? { nim: nim.trim() } : {}),
        ...(name !== undefined ? { name: name.trim() } : {}),
        ...(email !== undefined ? { email: email?.trim() || null } : {}),
        ...(phone !== undefined ? { phone: phone?.trim() || null } : {}),
        ...(angkatan !== undefined ? { angkatan: angkatan?.trim() || null } : {}),
        ...(status !== undefined ? { status } : {}),
      },
    });
    res.json({ member });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ message: 'NIM sudah terdaftar di organisasi ini.' });
    }
    next(err);
  }
}

export async function deleteMember(req, res, next) {
  try {
    const id = Number(req.params.id);
    await prisma.member.delete({ where: { id } });
    res.json({ message: 'Anggota dihapus.' });
  } catch (err) {
    next(err);
  }
}

// ==================== ASSIGNMENTS (PENGURUS PER PERIODE) ====================

export async function listAssignments(req, res, next) {
  try {
    const periodId = Number(req.query.periodId);
    if (!periodId) return res.status(400).json({ message: 'periodId wajib diisi.' });

    const assignments = await prisma.periodAssignment.findMany({
      where: { periodId },
      include: {
        member: true,
        division: true,
      },
      orderBy: [{ isCore: 'desc' }, { positionTitle: 'asc' }],
    });
    res.json({ assignments });
  } catch (err) {
    next(err);
  }
}

export async function upsertAssignment(req, res, next) {
  try {
    const { periodId, memberId, divisionId, positionTitle, isCore } = req.body;
    const pId = Number(periodId);
    const mId = Number(memberId);
    const dId = divisionId ? Number(divisionId) : null;

    const assignment = await prisma.periodAssignment.upsert({
      where: { periodId_memberId: { periodId: pId, memberId: mId } },
      update: {
        divisionId: dId,
        positionTitle: positionTitle.trim(),
        isCore: Boolean(isCore),
      },
      create: {
        periodId: pId,
        memberId: mId,
        divisionId: dId,
        positionTitle: positionTitle.trim(),
        isCore: Boolean(isCore),
      },
      include: { member: true, division: true },
    });

    res.status(201).json({ assignment });
  } catch (err) {
    next(err);
  }
}

export async function deleteAssignment(req, res, next) {
  try {
    const id = Number(req.params.id);
    await prisma.periodAssignment.delete({ where: { id } });
    res.json({ message: 'Pengurus dihapus dari periode.' });
  } catch (err) {
    next(err);
  }
}

// ==================== ORG ACCOUNTS (SEKRETARIS / BENDAHARA / KETUA) ====================

export async function listOrgAccounts(req, res, next) {
  try {
    const organizationId = resolveOrgId(req);
    const where = organizationId
      ? { organizationId }
      : { role: { in: ['KETUA_BPH', 'SEKRETARIS', 'BENDAHARA'] } };

    const accounts = await prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        organizationId: true,
        organization: { select: { id: true, name: true, shortName: true } },
        createdAt: true,
      },
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
    });
    res.json({ accounts });
  } catch (err) {
    next(err);
  }
}

export async function createOrgAccount(req, res, next) {
  try {
    const organizationId = resolveOrgId(req);
    if (!organizationId) {
      return res.status(400).json({ message: 'Organisasi wajib ditentukan.' });
    }
    const { name, email, password, role } = req.body;
    const allowedRoles = ['KETUA_BPH', 'SEKRETARIS', 'BENDAHARA'];
    if (!allowedRoles.includes(role)) {
      return res.status(400).json({ message: 'Role tidak valid.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const account = await prisma.user.create({
      data: {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password: hashedPassword,
        role,
        organizationId,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        organizationId: true,
      },
    });
    res.status(201).json({ account });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ message: 'Email sudah digunakan.' });
    }
    next(err);
  }
}

export async function toggleOrgAccountStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ message: 'Akun tidak ditemukan.' });
    if (req.user.role !== 'WAKA3' && existing.organizationId !== req.user.organizationId) {
      return res.status(403).json({ message: 'Akses ditolak.' });
    }

    const account = await prisma.user.update({
      where: { id },
      data: { isActive: !existing.isActive },
      select: { id: true, name: true, email: true, role: true, isActive: true },
    });
    res.json({ account });
  } catch (err) {
    next(err);
  }
}

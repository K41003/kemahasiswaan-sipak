import { prisma } from '../lib/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const STATUSES = ['MENUNGGU_PEMERIKSAAN', 'SEDANG_DIPERIKSA', 'MEMERLUKAN_REVISI', 'DISETUJUI', 'DITOLAK'];
const blank = () => ({ total: 0, ...Object.fromEntries(STATUSES.map((s) => [s, 0])) });

export const summary = asyncHandler(async (req, res) => {
  const { dateFrom, dateTo } = req.query;
  const where = {};
  if (dateFrom || dateTo) {
    where.submittedAt = {};
    if (dateFrom) where.submittedAt.gte = new Date(`${dateFrom}T00:00:00`);
    if (dateTo) where.submittedAt.lte = new Date(`${dateTo}T23:59:59.999`);
  }

  const [rows, orgs, cats] = await Promise.all([
    prisma.letterSubmission.findMany({ where, select: { organizationId: true, categoryId: true, status: true } }),
    prisma.organization.findMany({ select: { id: true, name: true, shortName: true }, orderBy: { name: 'asc' } }),
    prisma.letterCategory.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
  ]);

  const byStatus = blank();
  const orgMap = new Map(orgs.map((o) => [o.id, { ...o, ...blank() }]));
  const catMap = new Map(cats.map((c) => [c.id, { ...c, ...blank() }]));
  for (const r of rows) {
    byStatus.total += 1;
    byStatus[r.status] += 1;
    for (const m of [orgMap.get(r.organizationId), catMap.get(r.categoryId)]) {
      if (m) {
        m.total += 1;
        m[r.status] += 1;
      }
    }
  }
  res.json({ byStatus, byOrganization: [...orgMap.values()], byCategory: [...catMap.values()] });
});

export const activityLogs = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = 15;
  const [total, items] = await prisma.$transaction([
    prisma.activityLog.count(),
    prisma.activityLog.findMany({
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: { user: { select: { name: true, role: true } } },
    }),
  ]);
  res.json({ items, total, page, totalPages: Math.max(1, Math.ceil(total / limit)) });
});

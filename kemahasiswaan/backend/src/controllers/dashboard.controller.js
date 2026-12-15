import { prisma } from '../lib/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const STATUSES = ['MENUNGGU_PEMERIKSAAN', 'SEDANG_DIPERIKSA', 'MEMERLUKAN_REVISI', 'DISETUJUI', 'DITOLAK'];

export function countsFromGroups(groups) {
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  let total = 0;
  for (const g of groups) {
    counts[g.status] = g._count._all;
    total += g._count._all;
  }
  return { ...counts, total };
}

const recentInclude = {
  organization: { select: { id: true, name: true, shortName: true } },
  category: true,
};

export const dashboard = asyncHandler(async (req, res) => {
  const user = req.user;

  if (user.role === 'WAKA3') {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - 11, 1);
    const [groups, totalOrganizations, recent, rows] = await Promise.all([
      prisma.letterSubmission.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.organization.count({ where: { isActive: true } }),
      prisma.letterSubmission.findMany({ include: recentInclude, orderBy: { submittedAt: 'desc' }, take: 8 }),
      prisma.letterSubmission.findMany({ where: { submittedAt: { gte: start } }, select: { submittedAt: true } }),
    ]);

    const buckets = [];
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
      buckets.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, total: 0 });
    }
    for (const r of rows) {
      const d = r.submittedAt;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const b = buckets.find((x) => x.key === key);
      if (b) b.total += 1;
    }
    return res.json({ role: 'WAKA3', totalOrganizations, counts: countsFromGroups(groups), chart: buckets, recent });
  }

  const where = { organizationId: user.organizationId };
  const [groups, recent, notifications] = await Promise.all([
    prisma.letterSubmission.groupBy({ by: ['status'], where, _count: { _all: true } }),
    prisma.letterSubmission.findMany({ where, include: recentInclude, orderBy: { submittedAt: 'desc' }, take: 5 }),
    prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, take: 5 }),
  ]);
  res.json({ role: 'KETUA_BPH', organization: user.organization, counts: countsFromGroups(groups), recent, notifications });
});

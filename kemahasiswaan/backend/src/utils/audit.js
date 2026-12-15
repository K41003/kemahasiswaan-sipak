// `db` boleh berupa prisma client atau transaction client (tx)

export const logActivity = (db, { userId = null, action, entity, entityId = null, detail = null, ip = null }) =>
  db.activityLog.create({
    data: {
      userId,
      action,
      entity,
      entityId: entityId == null ? null : String(entityId),
      detail: detail ? String(detail).slice(0, 500) : null,
      ip,
    },
  });

export const notifyUsers = async (db, userIds, { title, message, link = null }) => {
  const ids = [...new Set(userIds)];
  if (!ids.length) return;
  await db.notification.createMany({
    data: ids.map((userId) => ({ userId, title, message: message.slice(0, 500), link })),
  });
};

export const wakaIds = async (db) =>
  (await db.user.findMany({ where: { role: 'WAKA3', isActive: true }, select: { id: true } })).map((u) => u.id);

export const ketuaIds = async (db, organizationId) =>
  (
    await db.user.findMany({
      where: { role: 'KETUA_BPH', organizationId, isActive: true },
      select: { id: true },
    })
  ).map((u) => u.id);

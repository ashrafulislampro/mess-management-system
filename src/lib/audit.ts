import type { AuditAction, Prisma, PrismaClient } from "@prisma/client";

type Db = PrismaClient | Prisma.TransactionClient;

export async function writeAudit(
  db: Db,
  data: {
    messId?: string | null;
    userId?: string | null;
    action: AuditAction;
    entityType: string;
    entityId?: string | null;
    before?: Prisma.InputJsonValue;
    after?: Prisma.InputJsonValue;
  }
) {
  await db.auditLog.create({
    data: {
      messId: data.messId ?? null,
      userId: data.userId ?? null,
      action: data.action,
      entityType: data.entityType,
      entityId: data.entityId ?? null,
      before: data.before,
      after: data.after,
    },
  });
}

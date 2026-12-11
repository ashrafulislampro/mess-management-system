import type { Membership, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";

// সদস্যকে সরানো যাবে কি না, না গেলে কারণ ফেরত দেয়
export async function removalBlocker(target: Pick<Membership, "id" | "messId" | "role" | "status">) {
  if (target.status !== "ACTIVE") return "সদস্য সক্রিয় নন";
  if (target.role === "ADMIN") {
    const others = await prisma.membership.count({
      where: { messId: target.messId, role: "ADMIN", status: "ACTIVE", NOT: { id: target.id } },
    });
    if (others === 0) return "শেষ Admin-কে সরানো যাবে না";
  }
  return null;
}

// সদস্যের আগের এন্ট্রি (মিল, জমা ইত্যাদি) মুছে না, শুধু অবস্থা REMOVED হয়
export async function performRemoval(
  tx: Prisma.TransactionClient,
  args: { target: Pick<Membership, "id" | "messId" | "role">; actorUserId: string }
) {
  await tx.membership.update({ where: { id: args.target.id }, data: { status: "REMOVED" } });
  await writeAudit(tx, {
    messId: args.target.messId,
    userId: args.actorUserId,
    action: "MEMBER_REMOVE",
    entityType: "Membership",
    entityId: args.target.id,
    before: { status: "ACTIVE", role: args.target.role },
    after: { status: "REMOVED" },
  });
}

// Editor সরাসরি সদস্য সরাতে পারে না, Admin-এর অনুমোদনের অনুরোধ পাঠাতে পারে।
// Editor নিজেকে বা Admin-কে সরানোর অনুরোধ করতে পারবে না।
export function editorRemovalBlocker(
  actor: Pick<Membership, "id">,
  target: Pick<Membership, "id" | "role">
) {
  if (target.id === actor.id) return "নিজেকে সরানোর অনুরোধ করা যাবে না";
  if (target.role === "ADMIN") return "Admin-কে শুধু অন্য Admin সরাতে পারেন";
  return null;
}

export async function hasPendingRemoval(messId: string, membershipId: string) {
  const n = await prisma.approvalRequest.count({
    where: { messId, entityType: "Membership", entityId: membershipId, status: "PENDING" },
  });
  return n > 0;
}

export async function createRemovalRequest(
  tx: Prisma.TransactionClient,
  args: {
    target: Pick<Membership, "id" | "messId">;
    requestedById: string;
    reason: string | null;
    issueId?: string;
  }
) {
  await tx.approvalRequest.create({
    data: {
      messId: args.target.messId,
      entityType: "Membership",
      entityId: args.target.id,
      action: "DELETE",
      reason: args.reason,
      payload: args.issueId ? { issueId: args.issueId } : undefined,
      requestedById: args.requestedById,
    },
  });
  await writeAudit(tx, {
    messId: args.target.messId,
    userId: args.requestedById,
    action: "DELETE_REQUEST",
    entityType: "Membership",
    entityId: args.target.id,
    after: { requested: "REMOVE" },
  });
}

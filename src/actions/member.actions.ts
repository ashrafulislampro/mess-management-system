"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { getAdminMembership, requireSession } from "@/lib/tenant";
import { ROLES } from "@/lib/permissions";
import type { MessRole } from "@prisma/client";

type Result = { error?: string };

// লক্ষ্য member খুঁজে বের করে এবং ডাকা ব্যক্তি সেই mess-এর ACTIVE Admin কি না যাচাই করে
async function loadTarget(membershipId: string) {
  const session = await requireSession();
  const target = await prisma.membership.findUnique({ where: { id: membershipId } });
  if (!target) return { error: "সদস্য পাওয়া যায়নি" as const };

  const admin = await getAdminMembership(session.user.id, target.messId);
  if (!admin) return { error: "এই কাজের অনুমতি আপনার নেই" as const };

  return { session, target };
}

async function isLastAdmin(messId: string, membershipId: string) {
  const others = await prisma.membership.count({
    where: { messId, role: "ADMIN", status: "ACTIVE", NOT: { id: membershipId } },
  });
  return others === 0;
}

function done(): Result {
  revalidatePath("/members");
  revalidatePath("/dashboard");
  return {};
}

export async function approveMemberAction(membershipId: string, role: MessRole): Promise<Result> {
  if (!ROLES.includes(role)) return { error: "ভুল role" };
  const ctx = await loadTarget(membershipId);
  if ("error" in ctx) return { error: ctx.error };
  const { session, target } = ctx;

  if (target.status !== "PENDING") return { error: "এই অনুরোধ আগেই নিষ্পত্তি হয়েছে" };

  await prisma.$transaction(async (tx) => {
    await tx.membership.update({
      where: { id: target.id },
      data: { status: "ACTIVE", role, joinedAt: new Date() },
    });
    await writeAudit(tx, {
      messId: target.messId,
      userId: session.user.id,
      action: "MEMBER_APPROVE",
      entityType: "Membership",
      entityId: target.id,
      before: { status: "PENDING" },
      after: { status: "ACTIVE", role },
    });
  });
  return done();
}

export async function rejectMemberAction(membershipId: string): Promise<Result> {
  const ctx = await loadTarget(membershipId);
  if ("error" in ctx) return { error: ctx.error };
  const { session, target } = ctx;

  if (target.status !== "PENDING") return { error: "এই অনুরোধ আগেই নিষ্পত্তি হয়েছে" };

  await prisma.$transaction(async (tx) => {
    await tx.membership.update({ where: { id: target.id }, data: { status: "REJECTED" } });
    await writeAudit(tx, {
      messId: target.messId,
      userId: session.user.id,
      action: "MEMBER_REJECT",
      entityType: "Membership",
      entityId: target.id,
      before: { status: "PENDING" },
      after: { status: "REJECTED" },
    });
  });
  return done();
}

export async function changeRoleAction(membershipId: string, role: MessRole): Promise<Result> {
  if (!ROLES.includes(role)) return { error: "ভুল role" };
  const ctx = await loadTarget(membershipId);
  if ("error" in ctx) return { error: ctx.error };
  const { session, target } = ctx;

  if (target.status !== "ACTIVE") return { error: "শুধু সক্রিয় সদস্যের role বদলানো যায়" };
  if (target.role === role) return {};
  if (target.role === "ADMIN" && (await isLastAdmin(target.messId, target.id))) {
    return { error: "অন্তত একজন Admin থাকতেই হবে" };
  }

  await prisma.$transaction(async (tx) => {
    await tx.membership.update({ where: { id: target.id }, data: { role } });
    await writeAudit(tx, {
      messId: target.messId,
      userId: session.user.id,
      action: "ROLE_CHANGE",
      entityType: "Membership",
      entityId: target.id,
      before: { role: target.role },
      after: { role },
    });
  });
  return done();
}

export async function removeMemberAction(membershipId: string): Promise<Result> {
  const ctx = await loadTarget(membershipId);
  if ("error" in ctx) return { error: ctx.error };
  const { session, target } = ctx;

  if (target.status !== "ACTIVE") return { error: "সদস্য সক্রিয় নয়" };
  if (target.role === "ADMIN" && (await isLastAdmin(target.messId, target.id))) {
    return { error: "শেষ Admin-কে সরানো যাবে না" };
  }

  // সদস্যের আগের এন্ট্রি (meal, deposit...) মুছে না, শুধু status বদলায়
  await prisma.$transaction(async (tx) => {
    await tx.membership.update({ where: { id: target.id }, data: { status: "REMOVED" } });
    await writeAudit(tx, {
      messId: target.messId,
      userId: session.user.id,
      action: "MEMBER_REMOVE",
      entityType: "Membership",
      entityId: target.id,
      before: { status: "ACTIVE", role: target.role },
      after: { status: "REMOVED" },
    });
  });
  return done();
}

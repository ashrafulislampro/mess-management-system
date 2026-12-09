import { randomInt } from "node:crypto";
import { prisma } from "@/lib/prisma";

// 0/O, 1/I মিলে যায় বলে বাদ দেওয়া হয়েছে
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateInviteCode(length = 8) {
  let code = "";
  for (let i = 0; i < length; i++) {
    code += ALPHABET[randomInt(ALPHABET.length)];
  }
  return code;
}

export async function uniqueInviteCode() {
  for (let i = 0; i < 10; i++) {
    const code = generateInviteCode();
    const exists = await prisma.mess.findUnique({ where: { inviteCode: code } });
    if (!exists) return code;
  }
  throw new Error("Invite code তৈরি করা যায়নি");
}

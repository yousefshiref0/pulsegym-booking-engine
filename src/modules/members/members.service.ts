import { eq } from "drizzle-orm";
import { db } from "../../db";
import { members } from "../../db/schema";

export async function createMember(data: {
  id: string;
  name: string;
  membership_expires_at: string;
}) {
  const [member] = await db
    .insert(members)
    .values({
      id: data.id,
      name: data.name,
      membershipExpiresAt: new Date(data.membership_expires_at),
    })
    .returning();

  return {
    id: member.id,
    name: member.name,
    membership_expires_at: member.membershipExpiresAt.toISOString(),
  };
}

export async function updateMember(
  id: string,
  membership_expires_at: string
) {
  const [member] = await db
    .update(members)
    .set({
      membershipExpiresAt: new Date(membership_expires_at),
    })
    .where(eq(members.id, id))
    .returning();

  if (!member) return null;

  return {
    id: member.id,
    name: member.name,
    membership_expires_at: member.membershipExpiresAt.toISOString(),
  };
}
import { db } from "../../db";
import { classes } from "../../db/schema";

export async function createClass(data: {
  id: string;
  name: string;
  capacity: number;
  starts_at: string;
}) {
  const [gymClass] = await db
    .insert(classes)
    .values({
      id: data.id,
      name: data.name,
      capacity: data.capacity,
      startsAt: new Date(data.starts_at),
    })
    .returning();

  return {
    id: gymClass.id,
    name: gymClass.name,
    capacity: gymClass.capacity,
    starts_at: gymClass.startsAt.toISOString(),
  };
}
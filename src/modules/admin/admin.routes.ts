import { FastifyInstance } from "fastify";
import { sql } from "drizzle-orm";
import { db } from "../../db";

export async function adminRoutes(app: FastifyInstance) {
  app.post("/admin/reset", async (_request, reply) => {
    await db.execute(
      sql`TRUNCATE TABLE
        idempotency_records,
        bookings,
        classes,
        members
      RESTART IDENTITY CASCADE`
    );

    return reply.code(204).send();
  });
}
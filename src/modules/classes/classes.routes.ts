import { FastifyInstance } from "fastify";
import { z } from "zod";
import { createClass } from "./classes.service";
import { isUniqueViolation } from "../../utils/database-error";
const classSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  capacity: z.number().int().min(1),
  starts_at: z.iso.datetime({ offset: true }),
});

export async function classesRoutes(app: FastifyInstance) {
  app.post("/classes", async (request, reply) => {
    const parsed = classSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        error: {
          code: "invalid_request",
          message: "Invalid class data",
        },
      });
    }

    try {
      const gymClass = await createClass(parsed.data);
      return reply.code(201).send(gymClass);
    } catch (error: any) {
      if (isUniqueViolation(error)) {
        return reply.code(409).send({
          error: {
            code: "class_exists",
            message: "Class already exists",
          },
        });
      }

      throw error;
    }
  });
}
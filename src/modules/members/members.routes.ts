import { FastifyInstance } from "fastify";
import { z } from "zod";
import { createMember, updateMember } from "./members.service";
import { isUniqueViolation } from "../../utils/database-error";
const memberSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  membership_expires_at: z.iso.datetime({ offset: true }),
});

const updateSchema = z.object({
  membership_expires_at: z.iso.datetime({ offset: true }),
});

export async function membersRoutes(app: FastifyInstance) {
  app.post("/members", async (request, reply) => {
    const parsed = memberSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        error: {
          code: "invalid_request",
          message: "Invalid member data",
        },
      });
    }

    try {
      const member = await createMember(parsed.data);
      return reply.code(201).send(member);
    } catch (error: any) {
      if (isUniqueViolation(error)) {
        return reply.code(409).send({
          error: {
            code: "member_exists",
            message: "Member already exists",
          },
        });
      }

      throw error;
    }
  });

  app.patch("/members/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    const parsed = updateSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        error: {
          code: "invalid_request",
          message: "Invalid membership expiration date",
        },
      });
    }

    const member = await updateMember(
      id,
      parsed.data.membership_expires_at
    );

    if (!member) {
      return reply.code(404).send({
        error: {
          code: "member_not_found",
          message: `Member ${id} does not exist`,
        },
      });
    }

    return reply.code(200).send(member);
  });
}
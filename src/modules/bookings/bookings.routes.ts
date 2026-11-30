import { FastifyInstance } from "fastify";
import { z } from "zod";
import { getBookingById } from "./bookings.query";
import { getClassById } from "../bookings/bookings.query";
import {
  createBooking,
  cancelBooking,
  BookingError,
} from "./bookings.service";

const bookingSchema = z.object({
  member_id: z.string().min(1),
});

export async function bookingsRoutes(app: FastifyInstance) {
  app.post(
    "/classes/:class_id/bookings",
    async (request, reply) => {
      const { class_id } = request.params as {
        class_id: string;
      };

      const idempotencyKey =
        request.headers["idempotency-key"];

      if (
        typeof idempotencyKey !== "string" ||
        idempotencyKey.trim().length === 0 ||
        idempotencyKey.length > 255
      ) {
        return reply.code(400).send({
          error: {
            code: "invalid_request",
            message: "Idempotency-Key header is required",
          },
        });
      }

      const parsed = bookingSchema.safeParse(request.body);

      if (!parsed.success) {
        return reply.code(400).send({
          error: {
            code: "invalid_request",
            message: "Invalid booking request",
          },
        });
      }

      try {
        const result = await createBooking(
          class_id,
          parsed.data.member_id,
          idempotencyKey
        );

        return reply
          .code(result.statusCode)
          .send(result.body);
      } catch (error) {
        if (error instanceof BookingError) {
          return reply.code(error.statusCode).send({
            error: {
              code: error.errorCode,
              message: error.message,
            },
          });
        }

        throw error;
      }
    }
  );
  app.get("/classes/:class_id", async (request, reply) => {
  const { class_id } = request.params as {
    class_id: string;
  };

  const gymClass = await getClassById(class_id);

  if (!gymClass) {
    return reply.code(404).send({
      error: {
        code: "class_not_found",
        message: "Class not found",
      },
    });
  }

  return reply.code(200).send(gymClass);
});
app.get("/bookings/:booking_id", async (request, reply) => {
  const { booking_id } = request.params as {
    booking_id: string;
  };

  const booking = await getBookingById(booking_id);

  if (!booking) {
    return reply.code(404).send({
      error: {
        code: "booking_not_found",
        message: "Booking not found",
      },
    });
  }

  return reply.code(200).send(booking);
});
  app.delete(
  "/bookings/:booking_id",
  async (request, reply) => {
    const { booking_id } = request.params as {
      booking_id: string;
    };

    try {
      const result = await cancelBooking(booking_id);

      return reply.code(200).send(result);
    } catch (error) {
      if (error instanceof BookingError) {
        return reply.code(error.statusCode).send({
          error: {
            code: error.errorCode,
            message: error.message,
          },
        });
      }

      throw error;
    }
  }
);
}


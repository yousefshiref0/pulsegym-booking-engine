import { randomUUID } from "node:crypto";
import { eq, and, inArray, sql } from "drizzle-orm";

import { db } from "../../db";
import {
  members,
  classes,
  bookings,
  idempotencyRecords,
} from "../../db/schema";

type BookingResponse = {
  booking_id: string;
  class_id: string;
  member_id: string;
  status: "booked" | "waitlisted";
  waitlist_position?: number;
};

export class BookingError extends Error {
  constructor(
    public statusCode: number,
    public errorCode: string,
    message: string
  ) {
    super(message);
  }
}

export async function createBooking(
  classId: string,
  memberId: string,
  idempotencyKey: string
): Promise<{
  statusCode: number;
  body: BookingResponse;
}> {
  return db.transaction(async (tx) => {
    /*
     * Step 1: Reserve idempotency key.
     *
     * The unique primary key prevents two concurrent
     * requests from reserving the same key.
     */

    const insertedKey = await tx
      .insert(idempotencyRecords)
      .values({
        key: idempotencyKey,
        responseBody: {},
      })
      .onConflictDoNothing()
      .returning({ key: idempotencyRecords.key });

    if (insertedKey.length === 0) {
      const [existing] = await tx
        .select()
        .from(idempotencyRecords)
        .where(eq(idempotencyRecords.key, idempotencyKey));

      if (!existing) {
        throw new Error("Idempotency record not found");
      }

      return {
        statusCode: 200,
        body: existing.responseBody as BookingResponse,
      };
    }

    /*
     * Step 2: Lock the class.
     *
     * All booking requests for the same class
     * must pass through this lock.
     */

    const [gymClass] = await tx
      .select()
      .from(classes)
      .where(eq(classes.id, classId))
      .for("update");

    if (!gymClass) {
      throw new BookingError(
        404,
        "class_not_found",
        `Class ${classId} does not exist`
      );
    }

    /*
     * Step 3: Validate member.
     */

    const [member] = await tx
      .select()
      .from(members)
      .where(eq(members.id, memberId));

    if (!member) {
      throw new BookingError(
        404,
        "member_not_found",
        `Member ${memberId} does not exist`
      );
    }

    if (member.membershipExpiresAt.getTime() <= Date.now()) {
      throw new BookingError(
        403,
        "membership_inactive",
        "Membership is not active"
      );
    }

    /*
     * Step 4: Prevent duplicate active bookings.
     */

    const [activeBooking] = await tx
      .select({ id: bookings.id })
      .from(bookings)
      .where(
        and(
          eq(bookings.classId, classId),
          eq(bookings.memberId, memberId),
          inArray(bookings.status, ["booked", "waitlisted"])
        )
      )
      .limit(1);

    if (activeBooking) {
      throw new BookingError(
        409,
        "already_booked",
        "Member already has an active booking"
      );
    }

    /*
     * Step 5: Count confirmed bookings.
     */

    const [countResult] = await tx
      .select({
        count: sql<number>`count(*)::int`,
      })
      .from(bookings)
      .where(
        and(
          eq(bookings.classId, classId),
          eq(bookings.status, "booked")
        )
      );

    const bookedCount = countResult?.count ?? 0;

    const hasCapacity = bookedCount < gymClass.capacity;

    /*
     * Step 6: Determine FIFO sequence.
     *
     * This is calculated after acquiring the class lock.
     */

    const [sequenceResult] = await tx
      .select({
        nextSequence:
          sql<number>`(coalesce(max(${bookings.queueSequence}), 0) + 1)::bigint`,
      })
      .from(bookings)
      .where(eq(bookings.classId, classId));

    const nextSequence = Number(
      sequenceResult?.nextSequence ?? 1
    );

    const bookingId = randomUUID();

    const status = hasCapacity ? "booked" : "waitlisted";

    /*
     * Step 7: Insert booking.
     */

    await tx.insert(bookings).values({
      id: bookingId,
      classId,
      memberId,
      status,
      queueSequence: nextSequence,
    });

    /*
     * Step 8: Build response.
     */

    const response: BookingResponse = {
      booking_id: bookingId,
      class_id: classId,
      member_id: memberId,
      status,
    };

    if (status === "waitlisted") {
      const [positionResult] = await tx
        .select({
          count: sql<number>`count(*)::int`,
        })
        .from(bookings)
        .where(
          and(
            eq(bookings.classId, classId),
            eq(bookings.status, "waitlisted")
          )
        );

      response.waitlist_position = positionResult?.count ?? 1;
    }

    /*
     * Step 9: Save original response.
     */

    await tx
      .update(idempotencyRecords)
      .set({
        bookingId,
        responseBody: response,
      })
      .where(eq(idempotencyRecords.key, idempotencyKey));

    return {
      statusCode: 201,
      body: response,
    };
  });
}
export async function cancelBooking(bookingId: string) {
  return db.transaction(async (tx) => {
    const [bookingReference] = await tx
      .select({
        classId: bookings.classId,
      })
      .from(bookings)
      .where(eq(bookings.id, bookingId));

    if (!bookingReference) {
      throw new BookingError(
        404,
        "booking_not_found",
        `Booking ${bookingId} does not exist`
      );
    }

    await tx
      .select({ id: classes.id })
      .from(classes)
      .where(eq(classes.id, bookingReference.classId))
      .for("update");

    const [booking] = await tx
      .select()
      .from(bookings)
      .where(eq(bookings.id, bookingId))
      .for("update");

    if (!booking) {
      throw new BookingError(
        404,
        "booking_not_found",
        `Booking ${bookingId} does not exist`
      );
    }

    if (
      booking.status === "cancelled" ||
      booking.status === "skipped"
    ) {
      throw new BookingError(
        409,
        "already_cancelled",
        "Booking is already cancelled"
      );
    }

    await tx
      .update(bookings)
      .set({ status: "cancelled" })
      .where(eq(bookings.id, bookingId));

    let promotedBookingId: string | null = null;

    if (booking.status === "booked") {
      const waitlistedBookings = await tx
        .select({
          id: bookings.id,
          memberId: bookings.memberId,
          membershipExpiresAt: members.membershipExpiresAt,
        })
        .from(bookings)
        .innerJoin(
          members,
          eq(bookings.memberId, members.id)
        )
        .where(
          and(
            eq(bookings.classId, booking.classId),
            eq(bookings.status, "waitlisted")
          )
        )
        .orderBy(bookings.queueSequence);

      for (const candidate of waitlistedBookings) {
        if (
          candidate.membershipExpiresAt.getTime() <= Date.now()
        ) {
          await tx
            .update(bookings)
            .set({ status: "skipped" })
            .where(eq(bookings.id, candidate.id));

          continue;
        }

        await tx
          .update(bookings)
          .set({ status: "booked" })
          .where(eq(bookings.id, candidate.id));

        promotedBookingId = candidate.id;
        break;
      }
    }

    return {
      booking_id: bookingId,
      status: "cancelled" as const,
      promoted_booking_id: promotedBookingId,
    };
  });
}
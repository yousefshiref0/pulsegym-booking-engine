import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "../../db";
import { bookings, classes } from "../../db/schema";

export async function getBookingById(bookingId: string) {
  const [booking] = await db
    .select()
    .from(bookings)
    .where(eq(bookings.id, bookingId))
    .limit(1);

  if (!booking) return null;

  let waitlistPosition: number | null = null;

  if (booking.status === "waitlisted") {
    const [result] = await db
      .select({
        position: sql<number>`count(*)::int`,
      })
      .from(bookings)
      .where(
        and(
          eq(bookings.classId, booking.classId),
          eq(bookings.status, "waitlisted"),
          sql`${bookings.queueSequence} <= ${booking.queueSequence}`
        )
      );

    waitlistPosition = result.position;
  }

  return {
    booking_id: booking.id,
    class_id: booking.classId,
    member_id: booking.memberId,
    status: booking.status,
    waitlist_position: waitlistPosition,
  };
}

export async function getClassById(classId: string) {
  const [gymClass] = await db
    .select()
    .from(classes)
    .where(eq(classes.id, classId))
    .limit(1);

  if (!gymClass) return null;

  const classBookings = await db
    .select()
    .from(bookings)
    .where(eq(bookings.classId, classId))
    .orderBy(asc(bookings.queueSequence));

  const booked = classBookings.filter(
    (booking) => booking.status === "booked"
  );

  const waitlisted = classBookings.filter(
    (booking) => booking.status === "waitlisted"
  );

  return {
    id: gymClass.id,
    name: gymClass.name,
    capacity: gymClass.capacity,
    booked_count: booked.length,
    booked_member_ids: booked.map((booking) => booking.memberId),
    waitlist: waitlisted.map((booking, index) => ({
      booking_id: booking.id,
      member_id: booking.memberId,
      position: index + 1,
    })),
  };
}
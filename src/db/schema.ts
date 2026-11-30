import {
  pgTable,
  varchar,
  integer,
  timestamp,
  pgEnum,
  bigint,
  jsonb,
  uniqueIndex,
  index,
  check,
} from "drizzle-orm/pg-core";

import { sql } from "drizzle-orm";

export const bookingStatus = pgEnum("booking_status", [
  "booked",
  "waitlisted",
  "cancelled",
  "skipped",
]);

export const members = pgTable("members", {
  id: varchar("id", { length: 255 }).primaryKey(),

  name: varchar("name", { length: 255 }).notNull(),

  membershipExpiresAt: timestamp("membership_expires_at", {
    withTimezone: true,
    mode: "date",
  }).notNull(),
});

export const classes = pgTable(
  "classes",
  {
    id: varchar("id", { length: 255 }).primaryKey(),

    name: varchar("name", { length: 255 }).notNull(),

    capacity: integer("capacity").notNull(),

    startsAt: timestamp("starts_at", {
      withTimezone: true,
      mode: "date",
    }).notNull(),
  },
  (table) => [
    check("capacity_positive", sql`${table.capacity} >= 1`),
  ]
);

export const bookings = pgTable(
  "bookings",
  {
    id: varchar("id", { length: 255 }).primaryKey(),

    classId: varchar("class_id", { length: 255 })
      .notNull()
      .references(() => classes.id),

    memberId: varchar("member_id", { length: 255 })
      .notNull()
      .references(() => members.id),

    status: bookingStatus("status").notNull(),

    queueSequence: bigint("queue_sequence", {
      mode: "number",
    }).notNull(),

    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("unique_active_booking")
      .on(table.classId, table.memberId)
      .where(
        sql`${table.status} IN ('booked', 'waitlisted')`
      ),

    index("bookings_class_status_idx").on(
      table.classId,
      table.status
    ),

    index("bookings_waitlist_idx").on(
      table.classId,
      table.queueSequence
    ),
  ]
);

export const idempotencyRecords = pgTable(
  "idempotency_records",
  {
    key: varchar("key", { length: 255 }).primaryKey(),

    bookingId: varchar("booking_id", {
      length: 255,
    }).references(() => bookings.id),

    responseBody: jsonb("response_body").notNull(),

    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
  }
);
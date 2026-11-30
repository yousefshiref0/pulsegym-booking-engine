PulseGym Booking Engine

A concurrency-safe class booking API developed for the Creiden Tech Challenge.

Tech Stack

* Node.js 22 and TypeScript
* Fastify
* PostgreSQL 16
* Drizzle ORM
* Zod
* Docker Compose

Quick Start

Requirements: Docker and Docker Compose.

Run:

docker compose up --build

The application automatically starts PostgreSQL, waits for the database to become healthy, applies migrations, and starts the API on port 8080.

Health check:

curl http://localhost:8080/health

Expected response: {"status":"ok"}

Architecture

The application separates API routes, business logic, database queries, and schema definitions.

PostgreSQL stores members, classes, bookings, and idempotency records.

Database transactions and constraints maintain data consistency.

Concurrency Strategy

Booking operations run inside PostgreSQL transactions.

A row-level lock on the class record serializes booking decisions for the same class. Capacity is checked while holding this lock, preventing concurrent requests from exceeding the class capacity.

Cancellation uses the same locking strategy to ensure that cancelling a booking and promoting a waitlisted member happen atomically.

Idempotency

Every booking request requires an Idempotency-Key.

Keys are stored in PostgreSQL with their original successful responses.

Repeating a request with the same key returns HTTP 200 and the original response without creating another booking.

A database unique constraint coordinates simultaneous requests sharing the same key.

FIFO Waitlist

When a class reaches capacity, eligible members join a FIFO waitlist.

Waitlist positions are one-based and contiguous.

When a confirmed booking is cancelled, the system examines the waitlist in order, marks members with expired memberships as skipped, and promotes the first eligible member.

The entire operation executes inside one database transaction.

API Endpoints

Method	Endpoint	Description
GET	/health	Health check
POST	/admin/reset	Reset application data
POST	/members	Create member
PATCH	/members/:id	Update membership expiry
POST	/classes	Create class
GET	/classes/:class_id	Get class and waitlist
POST	/classes/:class_id/bookings	Create booking
GET	/bookings/:booking_id	Get booking
DELETE	/bookings/:booking_id	Cancel booking

Testing

Official Public Checker: 19/19 passed.

Run:

python3 check.py

Note: The checker resets the database.

Additional concurrency tests:

100 simultaneous booking requests, class capacity 10:

* Booked: 10
* Waitlisted: 90
* HTTP errors: 0
* Network errors: 0

100 simultaneous requests with the same idempotency key:

* HTTP 201: 1
* HTTP 200: 99
* Unique booking IDs: 1
* Network errors: 0

Test scripts:

* node stress.test.mjs
* node idempotency.test.mjs

These scripts require their respective test members and classes to be created beforehand.

The hidden concurrency tests are not included in the public checker.

Trade-offs and Improvements

Class-level row locking prioritizes correctness over maximum throughput for highly contested classes.

Potential improvements include automated integration tests, structured monitoring, and request tracing.

Production deployment would also require secure credentials, administrative access controls, and persistent database storage.

AI Usage

AI assistance was used for development guidance, code suggestions, debugging, and test planning.

The implementation was executed and validated locally using Docker, the official public checker, and additional concurrency tests.
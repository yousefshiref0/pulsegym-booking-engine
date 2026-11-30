const URL = "http://localhost:8080/classes/idempotency-test/bookings";
const TOTAL = 100;

async function main() {
  const start = performance.now();

  const requests = Array.from({ length: TOTAL }, () =>
    fetch(URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": "concurrent-idempotency-key-001",
      },
      body: JSON.stringify({
        member_id: "idempotency-member",
      }),
    }).then(async (response) => ({
      status: response.status,
      body: await response.json(),
    }))
  );

  const results = await Promise.allSettled(requests);

  const responses = results
    .filter((result) => result.status === "fulfilled")
    .map((result) => result.value);

  const networkErrors = results.filter(
    (result) => result.status === "rejected"
  );

  const created = responses.filter((r) => r.status === 201);
  const replayed = responses.filter((r) => r.status === 200);

  const bookingIds = new Set(
    responses.map((r) => r.body.booking_id)
  );

  const duration = performance.now() - start;

  console.log("\n===== CONCURRENT IDEMPOTENCY TEST =====");
  console.log("Total requests:", TOTAL);
  console.log("201 Created:", created.length);
  console.log("200 Replayed:", replayed.length);
  console.log("Unique booking IDs:", bookingIds.size);
  console.log("Network errors:", networkErrors.length);
  console.log("Duration:", duration.toFixed(2), "ms");

  const passed =
    created.length === 1 &&
    replayed.length === 99 &&
    bookingIds.size === 1 &&
    networkErrors.length === 0;

  console.log(passed ? "✅ TEST PASSED" : "❌ TEST FAILED");

  if (!passed) {
    console.log("Unexpected responses:", responses.filter(
      (r) => r.status !== 200 && r.status !== 201
    ).slice(0, 5));
  }
}

main().catch(console.error);
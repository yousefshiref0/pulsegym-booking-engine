const BASE_URL = "http://localhost:8080";
const TOTAL_REQUESTS = 100;

async function runTest() {
  const start = performance.now();

  const requests = Array.from(
    { length: TOTAL_REQUESTS },
    (_, index) => {
      const memberId = `stress-member-${index + 1}`;

      return fetch(`${BASE_URL}/classes/stress-test/bookings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": `stress-key-${index + 1}`,
        },
        body: JSON.stringify({
          member_id: memberId,
        }),
      }).then(async (response) => ({
        httpStatus: response.status,
        body: await response.json(),
      }));
    }
  );

  const results = await Promise.allSettled(requests);

  const successful = results
    .filter((result) => result.status === "fulfilled")
    .map((result) => result.value);

  const failed = results.filter(
    (result) => result.status === "rejected"
  );

  const booked = successful.filter(
    (result) => result.body.status === "booked"
  );

  const waitlisted = successful.filter(
    (result) => result.body.status === "waitlisted"
  );

  const errors = successful.filter(
    (result) => result.httpStatus !== 201
  );

  const duration = performance.now() - start;

  console.log("\n========== STRESS TEST RESULTS ==========");
  console.log("Total requests:", TOTAL_REQUESTS);
  console.log("Booked:", booked.length);
  console.log("Waitlisted:", waitlisted.length);
  console.log("HTTP errors:", errors.length);
  console.log("Network errors:", failed.length);
  console.log("Duration:", duration.toFixed(2), "ms");
  console.log("=========================================\n");

  if (errors.length > 0) {
    console.log("HTTP error samples:", errors.slice(0, 5));
  }

  if (failed.length > 0) {
    console.log("Network error samples:", failed.slice(0, 5));
  }

  const passed =
    booked.length === 10 &&
    waitlisted.length === 90 &&
    errors.length === 0 &&
    failed.length === 0;

  console.log(passed ? "✅ TEST PASSED" : "❌ TEST FAILED");
}

runTest().catch(console.error);
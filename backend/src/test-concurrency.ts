// Simple concurrency test script
// Run with: npx tsx src/test-concurrency.ts
// (after DB is up and schema pushed)

//This file is a simple test to prove that the booking logic does not allow double-booking under race conditions

import { TicketService } from "./services/ticket.service";

async function testConcurrency() {
  const service = new TicketService();
  const event = await service.seedDefaultEvent();
  const eventId = event.id;

  console.log("Testing concurrent bookings on VIP tier...");

  const concurrentRequests = 20;
  const quantityPerRequest = 3;

  const promises = Array.from({ length: concurrentRequests }, (_, i) =>
    service
      .bookTickets({
        eventId,
        userId: `user-${i}`,
        tier: "VIP",
        quantity: quantityPerRequest,
        idempotencyKey: `test-${Date.now()}-${i}`,
      })
      .catch((err) => ({ error: err.message })),
  );

  const results = await Promise.all(promises);

  const successes = results.filter((r) => !("error" in r));
  const failures = results.filter((r) => "error" in r);

  console.log(`Successes: ${successes.length}`);
  console.log(`Failures: ${failures.length}`);
  console.log("Sample failure:", failures[0]);

  const finalAvailability = await service.getAvailability(eventId);
  const vip = finalAvailability.find((t) => t.tier === "VIP");
  console.log("Final VIP available:", vip?.available);
}

testConcurrency().catch(console.error);

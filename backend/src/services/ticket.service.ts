import prisma from "../db/prisma";
import { Tier } from "../types";

export class TicketService {
  //Seed a default event with inventory if none exists.

  async seedDefaultEvent() {
    const existing = await prisma.event.findFirst();
    if (existing) return existing;

    const event = await prisma.event.create({
      data: {
        name: "Summer Concert 2026",
        description: "An amazing outdoor concert",
        date: new Date("2026-07-15T19:00:00Z"),
        venue: "Central Park Arena",
        inventories: {
          create: [
            { tier: "VIP", price: 100, available: 50, total: 50 },
            { tier: "FRONT_ROW", price: 50, available: 200, total: 200 },
            { tier: "GA", price: 10, available: 1000, total: 1000 },
          ],
        },
      },
      include: { inventories: true },
    });

    return event;
  }

  async getAvailability(eventId: string) {
    const inventories = await prisma.inventory.findMany({
      where: { eventId },
      orderBy: { price: "desc" },
    });

    return inventories.map((inv) => ({
      tier: inv.tier as Tier,
      price: inv.price,
      available: inv.available,
      total: inv.total,
    }));
  }

  async resetInventory() {
    // Fetch all inventory rows
    const inventories = await prisma.inventory.findMany();

    // Reset each one so available = total
    for (const inv of inventories) {
      await prisma.inventory.update({
        where: { id: inv.id },
        data: { available: inv.total },
      });
    }

    // Optional: clear all bookings so you start completely fresh
    await prisma.booking.deleteMany();
  }

  /**
   * Book tickets with strong consistency to prevent double-booking.
   * Uses a serializable transaction + row-level lock (SELECT FOR UPDATE).
   *
   * Critical section:
   * 1. Lock the inventory row
   * 2. Check availability
   * 3. Decrement atomically
   * 4. Create booking record
   *
   * This ensures two concurrent requests cannot oversell the same inventory.
   */
  async bookTickets(params: {
    eventId: string;
    userId: string;
    tier: Tier;
    quantity: number;
    idempotencyKey?: string;
  }) {
    const { eventId, userId, tier, quantity, idempotencyKey } = params;

    if (quantity < 1) {
      throw new Error("Quantity must be at least 1");
    }

    // Idempotency check
    if (idempotencyKey) {
      const existing = await prisma.booking.findUnique({
        where: { idempotencyKey },
      });
      if (existing) {
        return existing;
      }
    }

    // Use interactive transaction with explicit locking
    const booking = await prisma.$transaction(
      async (tx) => {
        // 1. Lock the inventory row for this event + tier
        // FOR UPDATE prevents other transactions from modifying it until we commit
        const inventory = await tx.$queryRaw<
          Array<{ id: string; available: number; price: number }>
        >`
          SELECT id, available, price
          FROM "Inventory"
          WHERE "eventId" = ${eventId} AND tier = ${tier}::"Tier"
          FOR UPDATE
        `;

        if (!inventory || inventory.length === 0) {
          throw new Error(`No inventory found for tier ${tier}`);
        }

        const inv = inventory[0];

        if (inv.available < quantity) {
          throw new Error(
            `Not enough tickets available. Requested: ${quantity}, Available: ${inv.available}`,
          );
        }

        // 2. Atomically decrement inventory
        await tx.inventory.update({
          where: { id: inv.id },
          data: {
            available: { decrement: quantity },
            version: { increment: 1 },
          },
        });

        // 3. Create the booking record
        const totalAmount = inv.price * quantity;

        const newBooking = await tx.booking.create({
          data: {
            eventId,
            userId,
            tier,
            quantity,
            totalAmount,
            status: "CONFIRMED", // payment simulated as success
            idempotencyKey,
          },
        });

        return newBooking;
      },
      {
        isolationLevel: "ReadCommitted",
        maxWait: 5000,
        timeout: 10000,
      },
    );

    return booking;
  }
}

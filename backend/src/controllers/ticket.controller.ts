import { Request, Response } from "express";
import { TicketService } from "../services/ticket.service";
import { z } from "zod";

const ticketService = new TicketService();

const bookSchema = z.object({
  eventId: z.string().uuid(),
  userId: z.string().min(1),
  tier: z.enum(["VIP", "FRONT_ROW", "GA"]),
  quantity: z.number().int().min(1).max(10),
  idempotencyKey: z.string().optional(),
});

export class TicketController {
  async getAvailability(req: Request, res: Response) {
    try {
      const { eventId } = req.params;

      // Ensure default event exists for demo
      const event = await ticketService.seedDefaultEvent();
      //   const targetEventId = eventId || event.id;
      // Normalize eventId to always be a string
      const targetEventId = Array.isArray(eventId)
        ? eventId[0]
        : eventId || event.id;

      const availability = await ticketService.getAvailability(targetEventId);

      res.json({
        eventId: targetEventId,
        tickets: availability,
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to fetch availability" });
    }
  }

  async bookTickets(req: Request, res: Response) {
    try {
      const parsed = bookSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.flatten() });
      }

      const booking = await ticketService.bookTickets(parsed.data);

      res.status(201).json({
        success: true,
        booking: {
          id: booking.id,
          eventId: booking.eventId,
          userId: booking.userId,
          tier: booking.tier,
          quantity: booking.quantity,
          totalAmount: booking.totalAmount,
          status: booking.status,
          createdAt: booking.createdAt,
        },
      });
    } catch (error: any) {
      console.error("Booking error:", error.message);

      if (error.message.includes("Not enough tickets")) {
        return res.status(409).json({ error: error.message });
      }
      if (error.message.includes("No inventory")) {
        return res.status(404).json({ error: error.message });
      }

      res.status(500).json({ error: "Booking failed" });
    }
  }

  async getEvent(req: Request, res: Response) {
    try {
      const event = await ticketService.seedDefaultEvent();
      res.json(event);
    } catch (error) {
      res.status(500).json({ error: "Failed to get event" });
    }
  }

  async reset(req: Request, res: Response) {
    try {
      await ticketService.resetInventory();
      res.json({ message: "Inventory and bookings have been reset" });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to reset inventory" });
    }
  }
}

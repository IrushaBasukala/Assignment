import { Router } from "express";
import { TicketController } from "../controllers/ticket.controller";

const router = Router();
const controller = new TicketController();

// GET /api/tickets/availability/:eventId?
router.get(
  "/availability/:eventId?",
  controller.getAvailability.bind(controller),
);

// GET /api/tickets/event (returns default event)
router.get("/event", controller.getEvent.bind(controller));
router.post("/reset", controller.reset.bind(controller));
// POST /api/tickets/book
router.post("/book", controller.bookTickets.bind(controller));

export default router;

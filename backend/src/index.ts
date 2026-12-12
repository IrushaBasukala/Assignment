import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import ticketRoutes from "./routes/ticket.routes";
import { TicketService } from "./services/ticket.service";
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Health check
app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.use("/api/tickets", ticketRoutes);
// Seed default data on startup
const ticketService = new TicketService();
ticketService.seedDefaultEvent().catch(console.error);

app.listen(PORT, () => {
  console.log(`Ticket booking API running on http://localhost:${PORT}`);
  console.log(`Health: http://localhost:${PORT}/health`);
  console.log(
    `Availability: http://localhost:${PORT}/api/tickets/availability`,
  );
});

export default app;

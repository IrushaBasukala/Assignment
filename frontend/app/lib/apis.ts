import api from "./axios";
import type { Event, Ticket } from "../types";

export const getEvent = async (): Promise<Event> => {
  const { data } = await api.get<Event>("/tickets/event");
  return data;
};

export const getAvailability = async (
  eventId?: string,
): Promise<{ eventId: string; tickets: Ticket[] }> => {
  const url = eventId
    ? `/tickets/availability/${eventId}`
    : "/tickets/availability";

  const { data } = await api.get(url);
  return data;
};

export const bookTickets = async (payload: {
  eventId: string;
  userId: string;
  tier: string;
  quantity: number;
  idempotencyKey?: string;
}) => {
  const { data } = await api.post("/tickets/book", payload);
  return data;
};

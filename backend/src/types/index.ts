export type Tier = "VIP" | "FRONT_ROW" | "GA";

export interface TicketAvailability {
  tier: Tier;
  price: number; // in dollars
  available: number;
  total: number;
}

export interface BookingRequest {
  eventId: string;
  userId: string; // mocked
  tier: Tier;
  quantity: number;
  idempotencyKey?: string;
}

export interface BookingResponse {
  id: string;
  eventId: string;
  userId: string;
  tier: Tier;
  quantity: number;
  totalAmount: number;
  status: string;
  createdAt: Date;
}

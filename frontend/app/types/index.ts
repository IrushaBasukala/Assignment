export type Tier = "VIP" | "FRONT_ROW" | "GA";

export interface Ticket {
  tier: Tier;
  price: number;
  available: number;
  total: number;
}

export interface Event {
  id: string;
  name: string;
  description?: string;
  date: string;
  venue: string;
}

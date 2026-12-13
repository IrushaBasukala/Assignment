"use client";

import { useEffect, useState } from "react";
import { getEvent, getAvailability, bookTickets } from "./lib/apis";
import type { Ticket, Event } from "./types";

const HomePage = () => {
  const [event, setEvent] = useState<Event | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState("");
  const [selectedTier, setSelectedTier] = useState<string>("GA");
  const [quantity, setQuantity] = useState(1);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Generate userId only on the client (avoids Math.random prerender error)
  useEffect(() => {
    setUserId(`user-${Math.floor(Math.random() * 10000)}`);
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const eventData = await getEvent();
      setEvent(eventData);

      const availability = await getAvailability(eventData.id);
      setTickets(availability.tickets || []);
    } catch (err) {
      console.error(err);
      setMessage({ type: "error", text: "Failed to load tickets" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!event || !userId) return;

    setBookingLoading(true);
    setMessage(null);

    try {
      const result = await bookTickets({
        eventId: event.id,
        userId,
        tier: selectedTier,
        quantity,
        idempotencyKey: `${userId}-${selectedTier}-${Date.now()}`,
      });

      setMessage({
        type: "success",
        text: `Successfully booked ${result.booking.quantity} ${result.booking.tier} ticket(s)! Total: $${result.booking.totalAmount}`,
      });

      await loadData();
    } catch (err: any) {
      setMessage({
        type: "error",
        text: err.response?.data?.error || err.message || "Booking failed",
      });
    } finally {
      setBookingLoading(false);
    }
  };

  const getTierLabel = (tier: string) => {
    switch (tier) {
      case "VIP":
        return "VIP";
      case "FRONT_ROW":
        return "Front Row";
      case "GA":
        return "General Admission";
      default:
        return tier;
    }
  };

  const getTierBorder = (tier: string) => {
    switch (tier) {
      case "VIP":
        return "border-l-4 border-purple-500";
      case "FRONT_ROW":
        return "border-l-4 border-blue-500";
      case "GA":
        return "border-l-4 border-emerald-500";
      default:
        return "";
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-500">Loading tickets...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-10 px-4">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold text-center text-gray-900">
          Ticket Booking
        </h1>
        {event && (
          <p className="text-center text-gray-500 mt-1 mb-8">
            {event.name} • {event.venue}
          </p>
        )}

        {/* Ticket Catalog */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">Available Tickets</h2>
          <div className="space-y-3">
            {tickets.map((ticket) => (
              <div
                key={ticket.tier}
                className={`flex items-center justify-between p-4 rounded-lg border border-gray-200 ${getTierBorder(
                  ticket.tier,
                )}`}
              >
                <div>
                  <h3 className="font-medium">{getTierLabel(ticket.tier)}</h3>
                  <p className="text-sm text-gray-600">${ticket.price}</p>
                </div>
                <div
                  className={`text-sm font-medium ${
                    ticket.available < 10
                      ? "text-amber-600"
                      : "text-emerald-600"
                  }`}
                >
                  {ticket.available} available
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Booking Form */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-semibold mb-4">Book Tickets</h2>
          <form onSubmit={handleBook} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                User ID (mocked)
              </label>
              <input
                type="text"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tier
              </label>
              <select
                value={selectedTier}
                onChange={(e) => setSelectedTier(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900"
              >
                {tickets.map((t) => (
                  <option key={t.tier} value={t.tier}>
                    {getTierLabel(t.tier)} - ${t.price}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Quantity
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900"
                required
              />
            </div>

            <button
              type="submit"
              disabled={bookingLoading || !userId}
              className="w-full bg-gray-900 text-white py-2.5 rounded-lg font-medium hover:bg-gray-800 disabled:bg-gray-400 disabled:cursor-not-allowed transition"
            >
              {bookingLoading ? "Booking..." : "Book Now"}
            </button>
          </form>

          {message && (
            <div
              className={`mt-4 p-3 rounded-lg text-sm ${
                message.type === "success"
                  ? "bg-emerald-50 text-emerald-800"
                  : "bg-red-50 text-red-800"
              }`}
            >
              {message.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default HomePage;

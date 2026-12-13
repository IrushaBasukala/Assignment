# Ticket Booking System

An end-to-end ticket booking application with a **Next.js + TypeScript** frontend and a **Node.js + TypeScript** backend. The system supports ticket tiers (VIP, Front Row, General Admission), prevents double-booking under concurrent load, and is designed with a global user base in mind (single currency display in USD).

Users are mocked (no authentication required). Payments are simulated.

## Tech Stack

| Layer       | Technology                                              |
|-------------|---------------------------------------------------------|
| Frontend    | Next.js 14 (App Router), React, TypeScript, Tailwind CSS, Axios |
| Backend     | Node.js, Express, TypeScript, Prisma                    |
| Database    | PostgreSQL                                              |
| Concurrency | Database transactions + row-level locking (`SELECT FOR UPDATE`) |

## Project Structure

```
.
├── backend/                 # Node.js + TypeScript API
│   ├── prisma/
│   │   └── schema.prisma
│   ├── src/
│   │   ├── index.ts
│   │   ├── db/
│   │   ├── services/
│   │   ├── controllers/
│   │   ├── routes/
│   │   └── types/
│   ├── package.json
│   └── .env
├── frontend/                # Next.js + TypeScript UI
│   ├── src/
│   │   ├── app/
│   │   ├── lib/
│   │   └── types/
│   ├── package.json
│   └── next.config.ts
└── README.md
```

## Prerequisites

- Node.js 18+
- PostgreSQL (running locally)
- npm

## Getting Started

### 1. Database

Create a PostgreSQL database named `ticket_booking`.

Using `psql` or pgAdmin:

```sql
CREATE DATABASE ticket_booking;
```

### 2. Backend

```bash
cd backend

# Install dependencies
npm install

# Configure environment
cp .env.example .env
```

Edit `.env` and set your connection string:

```env
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/ticket_booking?schema=public"
PORT=3001
```

Then:

```bash
# Generate Prisma client and create tables
npx prisma generate
npx prisma db push

# Start the server
npm run dev
```

Backend runs on **http://localhost:3001**

### 3. Frontend

```bash
cd frontend

# Install dependencies
npm install

# Start the dev server
npm run dev
```

Frontend runs on **http://localhost:3000**

The Next.js config proxies `/api/*` requests to the backend.

## API Endpoints

| Method | Endpoint                        | Description                          |
|--------|---------------------------------|--------------------------------------|
| GET    | `/api/tickets/event`            | Get (or seed) the default event      |
| GET    | `/api/tickets/availability`     | List available tickets by tier       |
| GET    | `/api/tickets/availability/:id` | Availability for a specific event    |
| POST   | `/api/tickets/book`             | Book tickets                         |
| POST   | `/api/tickets/reset`            | Reset inventory (for testing)        |

### Book Tickets Request

```json
{
  "eventId": "uuid",
  "userId": "user-123",
  "tier": "VIP",
  "quantity": 2,
  "idempotencyKey": "optional-unique-key"
}
```

## Architecture

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   Next.js + TS  │────▶│  Load Balancer   │────▶│  Node.js + TS   │
│   Frontend      │     │  (or API GW)     │     │  API Servers    │
│  (CDN-hosted)   │     └──────────────────┘     │  (stateless)    │
└─────────────────┘                              └────────┬────────┘
                                                           │
                         ┌─────────────────────────────────┼─────────────────────────────────┐
                         │                                 │                                 │
                         ▼                                 ▼                                 ▼
                  ┌──────────────┐                 ┌──────────────┐                 ┌──────────────┐
                  │   Postgres   │                 │    Redis     │                 │  (Optional)  │
                  │ (Primary +   │                 │  (Cache /    │                 │ Message Queue│
                  │  Read Replicas)│               │   Locks)     │                 │  for async   │
                  └──────────────┘                 └──────────────┘                 └──────────────┘
```

**Key design principles:**
- Stateless application servers for horizontal scaling
- Strong consistency for inventory decrements (critical for no double-booking)
- Idempotency keys on booking requests to handle retries safely

## Non-Functional Requirements

### Availability (99.99%)

Design intent for four nines (~52 minutes downtime per year). Full multi-region HA is not implemented, but the design supports it.

**How the design achieves it:**
- Stateless API servers behind a load balancer with health checks
- PostgreSQL primary + replicas in multiple availability zones with automatic failover
- Connection pooling (PgBouncer) to handle failover cleanly
- Graceful degradation: if Redis is unavailable, fall back to Postgres
- Rolling / blue-green deployments
- Path to multi-region: global database or single-writer region + read replicas, CDN for static assets, automated traffic shifting

**Trade-off:** Full multi-region is deferred because inventory consistency across regions is non-trivial. We prioritize consistency for bookings.

### Scalability (~1,000,000 DAU, peak ~50,000 concurrent)

**How the design achieves it:**
- Horizontal scaling of stateless Node.js API servers
- Read replicas for catalog and availability queries
- Redis caching for inventory counts and catalog metadata
- Connection pooling and proper indexing on inventory tables
- Rate limiting during ticket drops
- CDN for frontend static assets
- Optional queuing for extreme spikes (while keeping the booking path synchronous for latency)

**Trade-off:** Single-region primary is simpler and consistent but creates a latency floor for distant users. Heavy caching improves scale but requires careful invalidation.

### Performance (Booking p95 < 500ms)

**How the design achieves it:**
- Lean booking handler: validate → lock → decrement → create booking → return
- Short database transactions with indexes
- `SELECT ... FOR UPDATE` + atomic decrement
- Redis cache-aside for availability reads
- Node.js non-blocking I/O
- Payment simulation is in-process (no external network call)

**Expected latency breakdown (happy path):**
- Network + LB: 5–20 ms
- App processing: 5–15 ms
- Redis (if used): 1–5 ms
- Postgres transaction: 10–50 ms
- Total well under 500 ms

## Consistency & Concurrency

**Requirement:** Two users must not be able to book the same ticket at the same time.

**Approach:**

The booking service uses a Prisma interactive transaction with:

1. `SELECT ... FOR UPDATE` to lock the inventory row for the requested tier
2. Check that `available >= quantity`
3. Atomically decrement the available count
4. Create the booking record
5. Commit

Isolation level is set to `ReadCommitted` (Serializable caused excessive aborts under contention). The row lock is sufficient to prevent overselling.

**Idempotency:** Clients can send an `idempotencyKey`. If a booking with that key already exists, the existing booking is returned instead of creating a duplicate.

Comments in the code highlight the locking strategy in `ticket.service.ts`.


## Testing

A concurrency test script is included that fires many simultaneous booking requests against the same tier:

```bash
cd backend
npx tsx src/test-concurrency.ts
```





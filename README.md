# Order Execution Engine

A robust, backend order execution engine designed for high-throughput DEX trading simulations on Solana. It features smart routing, persistent queuing, and real-time WebSocket updates.

## 🚀 Features

-   **Smart DEX Routing**: Automatically finds the best price between simulated liquidity pools (Raydium vs Meteora).
-   **Resilient Queuing**: Uses **BullMQ** (Redis) to handle traffic spikes and manage concurrency (10 concurrent orders, rate-limited to 100/min).
-   **Real-time Updates**: Pushes live order status changes (`routing` -> `building` -> `submitted` -> `confirmed`) via WebSockets.
-   **Fault Tolerance**: Automatic retries for failed orders with exponential backoff.
-   **Modern Stack**: Built with **Fastify**, **Prisma 7** (PostgreSQL), and **TypeScript**.

## 🏗 Architecture

1.  **API Layer (Fastify)**: Receives order requests and serves WebSocket connections.
2.  **Persistence (Postgres + Prisma 7)**: Stores order history and status.
3.  **Queue (BullMQ + Redis)**: Decouples order ingestion from execution to prevent blocking.
4.  **Execution Worker**:
    *   **Routing**: Queries mock DEX prices.
    *   **Execution**: Simulates transaction building and submission.
    *   **State Management**: Updates Redis (Upstash) and Postgres at every step.

## 🛠 Setup & Installation

### Prerequisites
*   Node.js (v18+)
*   PostgreSQL (e.g., NeonDB, local)
*   Redis (e.g., Upstash, local)

### 1. Environment Variables
Create a `.env` file in the root directory:
```bash
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/mydb"

# Queue Redis (BullMQ requires persistent connection)
REDIS_URL="redis://localhost:6379"

# Cache/State Redis (Upstash HTTP for serverless compatibility)
UPSTASH_REDIS_REST_URL="https://your-upstash-instance.upstash.io"
UPSTASH_REDIS_REST_TOKEN="your_upstash_token"

# Server
PORT=3000
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Database Setup (Prisma 7)
This project uses the new Prisma 7 configuration format (`prisma.config.ts`).

```bash
# Generate Prisma Client
npx prisma generate

# Push schema to database
npx prisma db push
```

### 4. Run the App
```bash
# Development mode
npm run dev

# Production build
npm run build
npm start
```

## 🔗 API Endpoints & Testing

You can test the application using `curl`, Postman, or any HTTP client.

### 1. Execute Order (HTTP POST)
Submit a new order for execution.

**Endpoint:** `POST http://localhost:3000/api/orders/execute`

**Body:**
```json
{
  "tokenIn": "SOL",
  "tokenOut": "USDC",
  "amount": 1.5,
  "slippageTolerance": 0.5,
  "type": "MARKET"
}
```

**Example cURL:**
```bash
curl -X POST http://localhost:3000/api/orders/execute \
  -H "Content-Type: application/json" \
  -d '{"tokenIn": "SOL", "tokenOut": "USDC", "amount": 1.5, "slippageTolerance": 0.5}'
```

**Response:**
```json
{
  "orderId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "pending"
}
```

---

### 2. Monitor Order Status (WebSocket)
Connect to the WebSocket endpoint to receive real-time updates for a specific order.

**Endpoint:** `ws://localhost:3000/ws/orders/:orderId`

**Status Flow:**
1.  `PENDING`: Order received.
2.  `ROUTING`: Finding the best DEX price.
3.  `BUILDING`: Constructing the transaction.
4.  `SUBMITTED`: Transaction sent to the network.
5.  `CONFIRMED`: Transaction successful (includes `txHash`).

**JavaScript Client Example:**
```javascript
const orderId = "your-order-uuid";
const ws = new WebSocket(`ws://localhost:3000/ws/orders/${orderId}`);

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  console.log("Order Update:", data);
};
```

## 🧪 Running Tests
This project includes integration tests for the API, Queue, and DEX logic.

```bash
npm test
```

## 📂 Project Structure

*   `src/app.ts`: API routes and WebSocket setup.
*   `src/queue.ts`: BullMQ worker setup and order processing pipeline.
*   `src/dex.ts`: Mock DEX router logic (Raydium vs Meteora).
*   `src/prisma.ts`: Prisma Client instance (with `pg` adapter).
*   `prisma.config.ts`: Prisma 7 configuration.

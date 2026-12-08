# Task 9: AI-Powered Semantic Search & Vector Embedding Pipeline

E-commerce REST API (Express + TypeScript + Prisma) with semantic product search: users search in natural language (Arabic or English) and get products by meaning, not by exact keywords.

## Features

- Local multilingual embeddings with `@huggingface/transformers` (`multilingual-e5-small`), no API key and no cost
- Vectors stored in PostgreSQL with `pgvector` (`vector(384)` column)
- `GET /api/products/search` ranks products by cosine similarity
- Redis cache-aside for repeated queries (1 hour TTL)
- Embeddings are generated automatically when a product is created or updated
- Model is loaded once and warmed up at server start
- Earlier modules included: JWT auth + RBAC, Prisma, Redis rate limiting, multi-stage Docker, CI

## How it works

1. Product `name + description` is converted to a 384-number vector and saved with the product.
2. A search query is converted to a vector the same way.
3. PostgreSQL returns the closest products using cosine distance (`<=>`).
4. The result is cached in Redis, so the same query next time skips the model and the database.

## API

| Method | Endpoint                                     | Access | Description                                                       |
| ------ | -------------------------------------------- | ------ | ----------------------------------------------------------------- |
| GET    | `/api/products/search?q=warm jacket&limit=5` | Public | Semantic search (`limit` max 20, `q` max 200 chars)               |
| GET    | `/api/products`                              | Public | Paginated list                                                    |
| POST   | `/api/products`                              | Admin  | Create product (`name`, `price`, `stock`, optional `description`) |
| PUT    | `/api/products/:id`                          | Admin  | Update product (embedding is rebuilt)                             |
| DELETE | `/api/products/:id`                          | Admin  | Delete product                                                    |

Example response:

```json
{
  "query": "warm jacket",
  "count": 1,
  "results": [
    {
      "id": 10,
      "name": "Insulated Winter Jacket",
      "description": "Warm padded jacket with synthetic insulation",
      "price": "1500",
      "stock": 20,
      "similarity": 0.88
    }
  ]
}
```

## Run with Docker

```bash
cp .env.example .env   # set POSTGRES_PASSWORD, JWT_SECRET and DATABASE_URL
docker compose up --build
```

This starts PostgreSQL (pgvector), Redis, applies the migrations, and runs the API on `http://localhost:3000`. The first start downloads the model (about 120 MB).

## Local development

```bash
docker compose up -d db
npm install
npx prisma generate
npx prisma migrate dev
npm run dev
```

Redis is optional locally: if it is unavailable the API runs without cache.
To add sample products with embeddings: `npx tsx src/seed.ts`.

## Tests

```bash
npm test
```

The tests mock the model, Redis and the database, so they run fast in CI.

## Performance (measured locally, small catalog)

- Search without cache: about 86 ms
- Search with Redis cache: about 17 ms
- First request after a cold start is slow because the model loads, so it is loaded at startup.

## Known limitations

- Searching in Arabic for a product that only has an English description is weak. Write product descriptions in both languages for the best results.
- With a very small catalog, the lowest results can be loosely related, because search always returns the closest N products.

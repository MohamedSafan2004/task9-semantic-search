/// <reference types="jest" />
import request from "supertest";

process.env.JWT_SECRET = "test-secret";

// Fake everything that talks to the outside world
jest.mock("../src/config/redis", () => ({
  __esModule: true,
  default: { sendCommand: jest.fn() },
  connectRedis: jest.fn(),
}));

jest.mock("../src/prisma", () => ({ prisma: {} }));

jest.mock("../src/middleware/rateLimiter", () => ({
  loginLimiter: (_req: unknown, _res: unknown, next: () => void) => next(),
}));

jest.mock("../src/services/searchServices", () => ({
  searchProducts: jest.fn(),
}));

import app from "../src/app";
import { searchProducts } from "../src/services/searchServices";

beforeEach(() => {
  jest.resetAllMocks();
});

describe("GET /api/products/search", () => {
  it("returns 400 when q is missing", async () => {
    const res = await request(app).get("/api/products/search");

    expect(res.status).toBe(400);
    expect(searchProducts).not.toHaveBeenCalled();
  });

  it("returns 400 when q is longer than 200 characters", async () => {
    const res = await request(app)
      .get("/api/products/search")
      .query({ q: "a".repeat(201) });

    expect(res.status).toBe(400);
  });

  it("returns 200 with the results from the search service", async () => {
    jest.mocked(searchProducts).mockResolvedValue([
      {
        id: 1,
        name: "Insulated Winter Jacket",
        description: "Warm padded jacket",
        price: "1500",
        stock: 20,
        similarity: 0.89,
      },
    ]);

    const res = await request(app)
      .get("/api/products/search")
      .query({ q: "warm jacket" });

    expect(res.status).toBe(200);
    expect(res.body.query).toBe("warm jacket");
    expect(res.body.count).toBe(1);
    expect(searchProducts).toHaveBeenCalledWith("warm jacket", 5);
  });

  it("caps limit at 20", async () => {
    jest.mocked(searchProducts).mockResolvedValue([]);

    await request(app)
      .get("/api/products/search")
      .query({ q: "jacket", limit: 100 });

    expect(searchProducts).toHaveBeenCalledWith("jacket", 20);
  });
});

/// <reference types="jest" />

jest.mock("../src/config/redis", () => ({
  __esModule: true,
  default: { isReady: true, get: jest.fn(), setEx: jest.fn() },
}));

jest.mock("../src/prisma", () => ({ prisma: { $queryRaw: jest.fn() } }));

jest.mock("../src/services/embeddingServices", () => ({
  embedQuery: jest.fn(),
  toVectorLiteral: jest.fn(),
}));

import redisClinet from "../src/config/redis";
import { prisma } from "../src/prisma";
import { embedQuery, toVectorLiteral } from "../src/services/embeddingServices";
import { searchProducts } from "../src/services/searchServices";

const mockGet = redisClinet.get as unknown as jest.Mock;
const mockSetEx = redisClinet.setEx as unknown as jest.Mock;
const mockQueryRaw = prisma.$queryRaw as unknown as jest.Mock;

const rows = [
  {
    id: 1,
    name: "Insulated Winter Jacket",
    description: "Warm padded jacket",
    price: "1500",
    stock: 20,
    similarity: 0.89,
  },
];

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, "log").mockImplementation(() => {});
});

describe("searchProducts", () => {
  it("returns the cached result without using the model or the database", async () => {
    mockGet.mockResolvedValue(JSON.stringify(rows));

    const result = await searchProducts("warm jacket", 5);

    expect(result).toEqual(rows);
    expect(embedQuery).not.toHaveBeenCalled();
    expect(mockQueryRaw).not.toHaveBeenCalled();
  });

  it("on a cache miss it searches the database and caches for one hour", async () => {
    mockGet.mockResolvedValue(null);
    jest.mocked(embedQuery).mockResolvedValue([0.1, 0.2]);
    jest.mocked(toVectorLiteral).mockReturnValue("[0.1,0.2]");
    mockQueryRaw.mockResolvedValue(rows);

    const result = await searchProducts("warm jacket", 5);

    expect(result).toEqual(rows);
    expect(embedQuery).toHaveBeenCalledWith("warm jacket");
    expect(mockSetEx).toHaveBeenCalledWith(
      "products:search:5:warm jacket",
      3600,
      JSON.stringify(rows),
    );
  });

  it("uses the same cache key for the same query with different spaces and case", async () => {
    mockGet.mockResolvedValue(JSON.stringify(rows));

    await searchProducts("  Warm   JACKET ", 5);

    expect(mockGet).toHaveBeenCalledWith("products:search:5:warm jacket");
  });
});

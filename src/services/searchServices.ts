import { prisma } from "../prisma";
import redisClinet from "../config/redis";
import { embedQuery, toVectorLiteral } from "./embeddingServices";

const SEARCH_CACHE_TTL_SECONDS = 3600; // one hour

type SearchResult = {
  id: number;
  name: string;
  description: string;
  price: string | number;
  stock: number;
  similarity: number;
};

// same search with different spaces/case should share one cache key
const normalizeQuery = (query: string): string =>
  query.trim().toLowerCase().replace(/\s+/g, " ");

export const searchProducts = async (
  query: string,
  limit: number,
): Promise<SearchResult[]> => {
  const normalized = normalizeQuery(query);
  const cacheKey = `products:search:${limit}:${normalized}`;

  // 1. check the cache first
  if (redisClinet.isReady) {
    const cached = await redisClinet.get(cacheKey);
    if (cached) {
      console.log("search cache hit:", cacheKey);
      return JSON.parse(cached);
    }
  }
  console.log("search cache miss:", cacheKey);

  // 2. cache miss: turn the query into a vector and ask the database
  const vector = toVectorLiteral(await embedQuery(normalized));

  // <=> is pgvector's cosine distance (0 = same meaning),
  // so 1 - distance gives the similarity score
  const results = await prisma.$queryRaw<SearchResult[]>`
    SELECT "id", "name", "description", "price", "stock",
           1 - ("embedding" <=> ${vector}::vector) AS "similarity"
    FROM "Product"
    WHERE "embedding" IS NOT NULL
    ORDER BY "embedding" <=> ${vector}::vector
    LIMIT ${limit}
  `;

  // 3. save it in the cache for one hour
  if (redisClinet.isReady) {
    await redisClinet.setEx(
      cacheKey,
      SEARCH_CACHE_TTL_SECONDS,
      JSON.stringify(results),
    );
  }

  return results;
};

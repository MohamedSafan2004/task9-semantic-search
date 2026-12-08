import { prisma } from "../prisma";
import { Prisma } from "../generated/prisma/client";
import redisClinet from "../config/redis";
import { embedPassage, toVectorLiteral } from "./embeddingServices";

const CACHE_TTL__SECONDS = 3600; // one hour TTL ( Time-To-Live )

// delete every cached products list (all pages / searches)
export const invalidateProductsCache = async () => {
  if (!redisClinet.isReady) return;
  try {
    let cursor = "0";
    let deleted = 0;
    do {
      const reply = await redisClinet.scan(cursor, {
        MATCH: "products:*",
        COUNT: 100,
      });
      cursor = reply.cursor;
      if (reply.keys.length > 0) {
        await redisClinet.del(reply.keys);
        deleted += reply.keys.length;
      }
    } while (cursor !== "0");
    console.log(`cache invalidated: ${deleted} key(s) deleted`);
  } catch (err) {
    console.error("cache invalidation failed:", err);
  }
};

// build the embedding of a product and store it in the vector column
// (Prisma can't write the vector type, so we use raw SQL)
export const saveProductEmbedding = async (
  id: number,
  name: string,
  description: string,
) => {
  const vector = await embedPassage(`${name}. ${description}`);
  await prisma.$executeRaw`
    UPDATE "Product"
    SET "embedding" = ${toVectorLiteral(vector)}::vector
    WHERE "id" = ${id}
  `;
};

// a failed embedding must not break creating/updating the product itself
const tryToSaveEmbedding = async (
  id: number,
  name: string,
  description: string,
) => {
  try {
    await saveProductEmbedding(id, name, description);
  } catch (err) {
    console.error(`embedding failed for product ${id}:`, err);
  }
};

// Get products with pagination and optional name search

export const getProducts = async (
  page: number,
  limit: number,
  search?: string,
) => {
  const cacheKey = `products:list:${page}:${limit}:${search ?? ""}`;

  // check first if there is cache
  if (redisClinet.isReady) {
    const cached = await redisClinet.get(cacheKey);
    if (cached) {
      console.log("cache hit:", cacheKey);
      return JSON.parse(cached);
    }
  }

  //if cache miss : ask database
  console.log("cache Miss", cacheKey);

  const where: Prisma.ProductWhereInput = search
    ? { name: { contains: search, mode: "insensitive" } }
    : {};

  const [items, total] = await Promise.all([
    prisma.product.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { id: "asc" },
    }),
    prisma.product.count({ where }),
  ]);

  const result = { items, total, page, totalPages: Math.ceil(total / limit) };

  //store cache for 1 hour

  if (redisClinet.isReady) {
    await redisClinet.setEx(
      cacheKey,
      CACHE_TTL__SECONDS,
      JSON.stringify(result),
    );
  }

  return { items, total, page, totalPages: Math.ceil(total / limit) };
};

//create product
export const createProduct = async (
  name: string,
  price: number,
  stock: number,
  description: string,
) => {
  const prodact = await prisma.product.create({
    data: { name, description, price, stock },
  });

  await tryToSaveEmbedding(prodact.id, name, description);
  await invalidateProductsCache();
  return prodact;
};

//update product
export const updateProduct = async (
  id: number,
  name: string,
  price: number,
  stock: number,
  description: string,
) => {
  const product = await prisma.product.update({
    where: { id },
    data: {
      name,
      description,
      price,
      stock,
    },
  });

  // the text changed, so the old vector is wrong: build it again
  await tryToSaveEmbedding(id, name, description);

  //to update cache

  await invalidateProductsCache();
  return product;
};

// delete product

export const deleteProduct = async (id: number) => {
  const product = await prisma.product.delete({
    where: { id },
  });
  //update cache for validation
  await invalidateProductsCache();
  return product;
};

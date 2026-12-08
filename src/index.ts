import app from "./app";
import { connectRedis } from "./config/redis";
import { warmUpEmbeddingModel } from "./services/embeddingServices";

async function start() {
  try {
    await connectRedis();
  } catch (err) {
    console.error("Redis unavailable, running without cache");
  }
  try {
    await warmUpEmbeddingModel();
    console.log("embedding model ready");
  } catch (err) {
    console.error("Embedding model failed to load:", err);
  }
  app.listen(3000, () => {
    console.log("server is Running");
  });
}

start();

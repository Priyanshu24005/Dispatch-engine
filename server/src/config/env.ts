import "dotenv/config";

export const env = {
  port: Number(process.env.PORT ?? 3000),
  redisHost: process.env.REDIS_HOST ?? "localhost",
  redisPort: Number(process.env.REDIS_PORT ?? 6379),
  mongoUri:
    process.env.MONGO_URI ?? "mongodb://localhost:27017/dispatch_engine",
  staleAfterMs: Number(process.env.STALE_AFTER_MS ?? 30000),
  sweepIntervalMs: Number(process.env.SWEEP_INTERVAL_MS ?? 5000),
  dispatchIntervalMs: Number(process.env.DISPATCH_INTERVAL_MS ?? 200),
  dispatchBatchSize: Number(process.env.DISPATCH_BATCH_SIZE ?? 50),
  maxPickupKm: Number(process.env.MAX_PICKUP_KM ?? 3),
  maxActiveJobs: Number(process.env.MAX_ACTIVE_JOBS ?? 2),
  offerTimeoutMs: Number(process.env.OFFER_TIMEOUT_MS ?? 15000),
  retryIntervalMs: Number(process.env.RETRY_INTERVAL_MS ?? 2000),
  searchTimeoutMs: Number(process.env.SEARCH_TIMEOUT_MS ?? 60000),
};

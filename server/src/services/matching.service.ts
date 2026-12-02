import { redis } from "../config/redis.js";
import { env } from "../config/env.js";
import { LIVE_KEY } from "./location.service.js";
import { getRiderJobCount } from "./request.service.js";

// Returns the best rider id for a pickup point, or null if nobody fits
export async function findBestRider(
  pickupLat: number,
  pickupLng: number,
  skipRiders: string[],
) {
  // nearest riders inside the pickup limit, closest first, each with distance in km
  const found: any = await redis.geosearch(
    LIVE_KEY,
    "FROMLONLAT",
    pickupLng,
    pickupLat,
    "BYRADIUS",
    env.maxPickupKm,
    "km",
    "ASC",
    "COUNT",
    20,
    "WITHDIST",
  );

  let bestRiderId: string | null = null;
  let bestJobs = 0;

  for (const item of found) {
    const riderId = item[0];
    if (skipRiders.includes(riderId)) continue;
    const jobs = await getRiderJobCount(riderId);

    if (jobs >= env.maxActiveJobs) continue;

    // Riders come closest first, so on a tie the first one seen stays
    if (bestRiderId === null || jobs < bestJobs) {
      bestRiderId = riderId;
      bestJobs = jobs;
    }

    // A free rider can't be beaten, so stop looking
    if (bestJobs === 0) break;
  }

  return bestRiderId;
}

import { env } from "../config/env.js";
import { claimNextRequest } from "./request.service.js";
import { findBestRider } from "./matching.service.js";

let busy = false;

async function dispatchOnce() {
  // skip this round if the last one is still running
  if (busy) return;
  busy = true;

  try {
    for (let i = 0; i < env.dispatchBatchSize; i++) {
      const request = await claimNextRequest();
      if (!request) break;

      const riderId = await findBestRider(request.pickupLat, request.pickupLng);
      console.log("Request", request._id.toString(), "->", riderId ?? "no rider found");
    }
  } catch (error) {
    console.error("Dispatch error:", error);
  } finally {
    busy = false;
  }
}

export function startDispatchLoop() {
  setInterval(dispatchOnce, env.dispatchIntervalMs);
}
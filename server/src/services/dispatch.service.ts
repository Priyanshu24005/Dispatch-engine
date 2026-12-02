import { env } from "../config/env.js";
import { claimNextRequest, offerRequest } from "./request.service.js";
import { findBestRider } from "./matching.service.js";
import { sendToRider } from "../websocket/connections.js";

let busy = false;

async function dispatchOnce() {
  // skip this round if the last one is still running
  if (busy) return;
  busy = true;

  try {
    for (let i = 0; i < env.dispatchBatchSize; i++) {
      const request = await claimNextRequest();
      if (!request) break;

      const requestId = request._id.toString();
      const riderId = await findBestRider(
        request.pickupLat,
        request.pickupLng,
        request.triedRiders,
      );
      if (!riderId) {
        console.log("Request", requestId, "-> no rider found");
        continue;
      }

      const offered = await offerRequest(requestId, riderId);
      if (!offered) continue;

      const sent = sendToRider(riderId, {
        type: "offer",
        requestId,
        pickupLat: request.pickupLat,
        pickupLng: request.pickupLng,
        dropLat: request.dropLat,
        dropLng: request.dropLng,
        priority: request.priority,
        timeoutMs: env.offerTimeoutMs,
      });
      console.log(
        "Request",
        requestId,
        "offered to",
        riderId,
        sent ? "(sent)" : "(rider socket not found)",
      );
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

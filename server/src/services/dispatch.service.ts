import { env } from "../config/env.js";
import {
  claimNextRequest,
  offerRequest,
  declineOffer,
  getTimedOutOffers,
  getSearchingRequests,
  expireOldRequests,
} from "./request.service.js";
import { findBestRider } from "./matching.service.js";
import { sendToRider } from "../websocket/connections.js";

// Finds a rider for a SEARCHING request and sends the offer. Returns true if offered.
async function tryToOffer(request: any) {
  const requestId = request._id.toString();
  const riderId = await findBestRider(request.pickupLat, request.pickupLng, request.triedRiders);
  if (!riderId) return false;

  // returns null if the request changed in the meantime, so we do nothing
  const offered = await offerRequest(requestId, riderId);
  if (!offered) return false;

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
  console.log("Request", requestId, "offered to", riderId, sent ? "(sent)" : "(rider socket not found)");
  return true;
}

// Round 1: pick up new requests
let claiming = false;

async function claimRound() {
  // skip this round if the last one is still running
  if (claiming) return;
  claiming = true;

  try {
    for (let i = 0; i < env.dispatchBatchSize; i++) {
      const request = await claimNextRequest();
      if (!request) break;

      const offered = await tryToOffer(request);
      if (!offered) console.log("Request", request._id.toString(), "-> no rider found yet");
    }
  } catch (error) {
    console.error("Dispatch error:", error);
  } finally {
    claiming = false;
  }
}

// Round 2: handle late riders, give up on old requests, retry the rest
let retrying = false;

async function retryRound() {
  if (retrying) return;
  retrying = true;

  try {
    // 1. riders who did not answer in time lose the offer (same as a decline)
    const lateOffers = await getTimedOutOffers();
    for (const request of lateOffers) {
      const riderId = request.assignedRiderId;
      if (!riderId) continue;

      const requestId = request._id.toString();
      const back = await declineOffer(requestId, riderId);
      if (!back) continue;

      sendToRider(riderId, { type: "offer_expired", requestId });
      console.log("Offer for request", requestId, "timed out for", riderId);
    }

    // 2. give up on requests that waited too long
    const expiredCount = await expireOldRequests();
    if (expiredCount > 0) console.log("Expired requests:", expiredCount);

    // 3. try again for the rest
    const waiting = await getSearchingRequests();
    for (const request of waiting) {
      await tryToOffer(request);
    }
  } catch (error) {
    console.error("Retry error:", error);
  } finally {
    retrying = false;
  }
}

export function startDispatchLoop() {
  setInterval(claimRound, env.dispatchIntervalMs);
  setInterval(retryRound, env.retryIntervalMs);
}
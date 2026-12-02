import { DispatchRequest } from "../models/request.model.js";
import { canMove } from "../utils/request.states.js";
import { env } from "../config/env.js";

export async function createRequest(body: any) {
  const request = await DispatchRequest.create({
    pickupLat: body.pickupLat,
    pickupLng: body.pickupLng,
    dropLat: body.dropLat,
    dropLng: body.dropLng,
    receiverName: body.receiverName,
    receiverPhone: body.receiverPhone,
    priority: body.priority,
  });
  return request;
}

export async function getRequest(requestId: string) {
  return DispatchRequest.findById(requestId);
}

// Returns null if the move is not allowed or the status changed in between
export async function changeStatus(
  requestId: string,
  from: string,
  to: string,
) {
  if (!canMove(from, to)) return null;

  const filter: any = { _id: requestId, status: from };
  const update: any = { status: to };

  const updated = await DispatchRequest.findOneAndUpdate(filter, update, {
    returnDocument: "after",
  });
  return updated;
}

// Offered, accepted and in-progress jobs all count as busy
export async function getRiderJobCount(riderId: string) {
  const count = await DispatchRequest.countDocuments({
    assignedRiderId: riderId,
    status: { $in: ["OFFERED", "ACCEPTED", "IN_PROGRESS"] },
  });
  return count;
}

// Takes the oldest waiting request and moves it to SEARCHING.
// Sorting priority high to low puts "urgent" before "normal" (u comes after n).
export async function claimNextRequest() {
  const filter: any = { status: "CREATED" };
  const update: any = { status: "SEARCHING" };

    const claimed = await DispatchRequest.findOneAndUpdate(filter, update, {
    returnDocument: "after",
    sort: { priority: -1, createdAt: 1 },
  });
  return claimed;
}

// SEARCHING -> OFFERED, only if the request is still SEARCHING.
// Also saves which rider got the offer and when.
export async function offerRequest(requestId: string, riderId: string) {
  const filter: any = { _id: requestId, status: "SEARCHING" };
  const update: any = { status: "OFFERED", assignedRiderId: riderId, offeredAt: new Date() };

  const offered = await DispatchRequest.findOneAndUpdate(filter, update, { returnDocument: "after" });
  return offered;
}

// Rider said yes. Only works if this rider still holds the offer.
export async function acceptOffer(requestId: string, riderId: string) {
  const filter: any = { _id: requestId, status: "OFFERED", assignedRiderId: riderId };
  const update: any = { status: "ACCEPTED" };

  const accepted = await DispatchRequest.findOneAndUpdate(filter, update, { returnDocument: "after" });
  return accepted;
}

// Rider said no. Request goes back to SEARCHING and this rider is remembered
// so the same request is never offered to them again.
export async function declineOffer(requestId: string, riderId: string) {
  const filter: any = { _id: requestId, status: "OFFERED", assignedRiderId: riderId };
  const update: any = {
    status: "SEARCHING",
    assignedRiderId: null,
    offeredAt: null,
    $push: { triedRiders: riderId },
  };

  const declined = await DispatchRequest.findOneAndUpdate(filter, update, { returnDocument: "after" });
  return declined;
}

// Offers where the rider did not answer in time
export async function getTimedOutOffers() {
  const cutoff = new Date(Date.now() - env.offerTimeoutMs);
  const filter: any = { status: "OFFERED", offeredAt: { $lt: cutoff } };
  return DispatchRequest.find(filter).limit(env.dispatchBatchSize);
}

// Requests still looking for a rider, urgent first
export async function getSearchingRequests() {
  const filter: any = { status: "SEARCHING" };
  return DispatchRequest.find(filter).sort({ priority: -1, createdAt: 1 }).limit(env.dispatchBatchSize);
}

// SEARCHING -> EXPIRED for requests that waited too long. Returns how many.
export async function expireOldRequests() {
  const cutoff = new Date(Date.now() - env.searchTimeoutMs);
  const filter: any = { status: "SEARCHING", createdAt: { $lt: cutoff } };
  const update: any = { status: "EXPIRED" };

  const result = await DispatchRequest.updateMany(filter, update);
  return result.modifiedCount;
}
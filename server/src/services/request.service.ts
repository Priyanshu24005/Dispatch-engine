import { DispatchRequest } from "../models/request.model.js";
import { canMove } from "../utils/request.states.js";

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

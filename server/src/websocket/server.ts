import type { Server } from "node:http";
import { WebSocketServer } from "ws";
import { getRiderId } from "./identify.js";
import { addConnection, removeConnection } from "./connections.js";
import { parseLocationMessage } from "../validators/location.validator.js";
import { parseReplyMessage } from "../validators/reply.validator.js";
import { saveLocation } from "../services/location.service.js";
import { acceptOffer, declineOffer } from "../services/request.service.js";

export const attachWebSocket = (server: Server) => {
  const wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", (socket, request) => {
    const riderId = getRiderId(request);
    if (!riderId) {
      socket.close(4001, "riderId required");
      return;
    }
    console.log(`Rider connected: ${riderId}`);
    addConnection(riderId, socket);

    socket.on("message", async (data) => {
      const text = data.toString();

      const location = parseLocationMessage(text);
      if (location) {
        try {
          await saveLocation(riderId, location.lat, location.lng);
          socket.send(JSON.stringify({ type: "ack" }));
        } catch {
          socket.send(
            JSON.stringify({
              type: "error",
              message: "Could not save location",
            }),
          );
        }
        return;
      }

      const reply = parseReplyMessage(text);
      if (reply) {
        try {
          const result =
            reply.type === "accept"
              ? await acceptOffer(reply.requestId, riderId)
              : await declineOffer(reply.requestId, riderId);

          if (!result) {
            socket.send(
              JSON.stringify({
                type: "error",
                message: "Offer is no longer valid",
              }),
            );
            return;
          }
          const replyType = reply.type === "accept" ? "accepted" : "declined";
          socket.send(
            JSON.stringify({ type: replyType, requestId: reply.requestId }),
          );
        } catch {
          socket.send(
            JSON.stringify({ type: "error", message: "Could not save reply" }),
          );
        }
        return;
      }

      socket.send(
        JSON.stringify({ type: "error", message: "Invalid message" }),
      );
    });

    socket.on("close", () => {
      removeConnection(riderId, socket);
      console.log(`Rider disconnected: ${riderId}`);
    });
  });

  return wss;
};

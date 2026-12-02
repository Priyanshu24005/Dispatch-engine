import type { Server } from "node:http";
import { WebSocketServer } from "ws";
import { getRiderId } from "./identify.js";
import { parseLocationMessage } from "../validators/location.validator.js";
import { saveLocation } from "../services/location.service.js";
import { addConnection, removeConnection } from "./connections.js";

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
      const location = parseLocationMessage(data.toString());
      if (!location) {
        socket.send(JSON.stringify({ type: "error", message: "Invalid location message" }));
        return;
      }
      try {
        await saveLocation(riderId, location.lat, location.lng);
        socket.send(JSON.stringify({ type: "ack" }));
      } catch {
        socket.send(JSON.stringify({ type: "error", message: "Could not save location" }));
      }
    });

        socket.on("close", () => {
      removeConnection(riderId, socket);
      console.log(`Rider disconnected: ${riderId}`);
    });
  });

  return wss;
};
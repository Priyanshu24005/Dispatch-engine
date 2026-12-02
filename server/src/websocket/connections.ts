import type { WebSocket } from "ws";

const sockets = new Map<string, WebSocket>();

export const addConnection = (riderId: string, socket: WebSocket) => {
  sockets.set(riderId, socket);
};

// Only remove if this socket is still the saved one (the rider may have reconnected)
export const removeConnection = (riderId: string, socket: WebSocket) => {
  if (sockets.get(riderId) === socket) {
    sockets.delete(riderId);
  }
};

export const sendToRider = (riderId: string, message: object): boolean => {
  const socket = sockets.get(riderId);
  if (!socket || socket.readyState !== socket.OPEN) return false;
  socket.send(JSON.stringify(message));
  return true;
};
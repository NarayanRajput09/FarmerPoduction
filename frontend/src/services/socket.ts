import { io, Socket } from "socket.io-client";

let socketInstance: Socket | null = null;

function resolveSocketUrl(): string {
  const explicit = (import.meta.env.VITE_SOCKET_URL || "").trim();
  if (explicit) return explicit;

  const apiUrl = (import.meta.env.VITE_API_URL || "").trim();
  if (/^https?:\/\//i.test(apiUrl)) {
    try {
      return new URL(apiUrl).origin;
    } catch {
      // Fall back to current browser origin
    }
  }
  return window.location.origin;
}

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(resolveSocketUrl(), {
      path: "/socket.io",
      transports: ["websocket", "polling"],
      autoConnect: true,
    });
  }
  return socketInstance;
}

export function disconnectSocket(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}

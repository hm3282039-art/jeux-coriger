// Real-time layer (Socket.IO). Live match rooms + global "live" feed.
// Connection count drives the offline-pause behaviour of the supervisor.
import { Server } from 'socket.io';

export function createRealtime() {
  let io = null;
  let clientCount = 0;
  const countListeners = [];

  function attach(httpServer) {
    io = new Server(httpServer, { cors: { origin: '*', methods: ['GET', 'POST'] } });
    io.on('connection', (socket) => {
      clientCount += 1;
      notifyCount();
      socket.on('subscribe_match', (id) => { if (typeof id === 'number') socket.join(`match:${id}`); });
      socket.on('unsubscribe_match', (id) => { if (typeof id === 'number') socket.leave(`match:${id}`); });
      socket.on('subscribe_live', () => socket.join('live'));
      socket.on('unsubscribe_live', () => socket.leave('live'));
      socket.on('disconnect', () => { clientCount = Math.max(0, clientCount - 1); notifyCount(); });
    });
    return io;
  }

  function notifyCount() { countListeners.forEach((cb) => cb(clientCount)); }

  return {
    attach,
    onClientCountChange(cb) { countListeners.push(cb); },
    getClientCount() { return clientCount; },
    // Detail push to a single match room.
    emitMatch(matchId, payload) { if (io) io.to(`match:${matchId}`).emit('match_update', payload); },
    // Lightweight push to the global live feed.
    emitLive(payload) { if (io) io.to('live').emit('live_update', payload); },
    emitAdmin(payload) { if (io) io.emit('admin_update', payload); },
  };
}

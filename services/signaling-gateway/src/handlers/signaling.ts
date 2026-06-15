import { Socket, Server } from 'socket.io';
import { ClientToServerEvents, ServerToClientEvents } from '../types';

export const registerSignalingHandlers = (
  io: Server<ClientToServerEvents, ServerToClientEvents>,
  socket: Socket<ClientToServerEvents, ServerToClientEvents>
) => {
  // Join a specific study session room
  socket.on('join-session', (sessionId) => {
    if (!sessionId) return;
    
    socket.join(sessionId);
    console.log(`Socket ${socket.id} joined session room: ${sessionId}`);
    
    // Notify other peers in the same room that a new participant has joined
    socket.to(sessionId).emit('peer-joined', { peerId: socket.id });
  });

  // Relay WebRTC Handshake data (Offers, Answers, and ICE candidates)
  socket.on('signal', ({ targetId, signalData }) => {
    // Forward the signal data directly to the target peer
    io.to(targetId).emit('signal-relay', {
      senderId: socket.id,
      signalData
    });
  });
};
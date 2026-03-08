const rooms = new Map();
const socketToRoom = new Map();

function generateCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code;
  do {
    code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
  } while (rooms.has(code));
  return code;
}

function createRoom(hostSocketId, hostName) {
  const code = generateCode();
  const room = {
    code,
    host: hostSocketId,
    players: [{ id: hostSocketId, name: hostName }],
    game: null,
    started: false,
  };
  rooms.set(code, room);
  socketToRoom.set(hostSocketId, code);
  return room;
}

function joinRoom(code, socketId, playerName) {
  const room = rooms.get(code.toUpperCase());
  if (!room) return { error: 'Room not found' };
  if (room.started) return { error: 'Game already in progress' };
  if (room.players.length >= 5) return { error: 'Room is full (max 5 players)' };
  if (room.players.some(p => p.id === socketId)) return { error: 'Already in room' };

  room.players.push({ id: socketId, name: playerName });
  socketToRoom.set(socketId, code);
  return { room };
}

function leaveRoom(socketId) {
  const code = socketToRoom.get(socketId);
  if (!code) return null;

  const room = rooms.get(code);
  socketToRoom.delete(socketId);
  if (!room) return null;

  room.players = room.players.filter(p => p.id !== socketId);

  if (room.players.length === 0) {
    rooms.delete(code);
    return null;
  }

  // Transfer host if the host left
  if (room.host === socketId) {
    room.host = room.players[0].id;
  }

  return room;
}

function getRoomByCode(code) {
  return rooms.get(code.toUpperCase()) || null;
}

function getRoomBySocket(socketId) {
  const code = socketToRoom.get(socketId);
  return code ? rooms.get(code) : null;
}

function getPlayerIndex(room, socketId) {
  return room.players.findIndex(p => p.id === socketId);
}

module.exports = {
  createRoom,
  joinRoom,
  leaveRoom,
  getRoomByCode,
  getRoomBySocket,
  getPlayerIndex,
};

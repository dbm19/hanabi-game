const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const rooms = require('./room');
const game = require('./game');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, '..', 'public')));

const PORT = process.env.PORT || 3000;

function broadcastGameState(room) {
  const g = room.game;
  if (!g) return;

  if (g.gameOver) {
    const view = game.getGameOverView(g);
    for (const player of room.players) {
      view.myIndex = g.players.findIndex(p => p.id === player.id);
      io.to(player.id).emit('game-over', view);
    }
    return;
  }

  for (const player of room.players) {
    const idx = g.players.findIndex(p => p.id === player.id);
    if (idx !== -1) {
      io.to(player.id).emit('game-updated', game.getPlayerView(g, idx));
    }
  }
}

io.on('connection', (socket) => {
  console.log(`Player connected: ${socket.id}`);

  socket.on('create-room', ({ playerName }) => {
    if (!playerName || playerName.trim().length === 0) {
      socket.emit('error-msg', { message: 'Name is required' });
      return;
    }
    // Leave any existing room
    const existing = rooms.getRoomBySocket(socket.id);
    if (existing) rooms.leaveRoom(socket.id);

    const room = rooms.createRoom(socket.id, playerName.trim());
    socket.join(room.code);
    socket.emit('room-created', {
      code: room.code,
      players: room.players.map(p => ({ name: p.name, isHost: p.id === room.host })),
    });
  });

  socket.on('join-room', ({ code, playerName }) => {
    if (!playerName || playerName.trim().length === 0) {
      socket.emit('error-msg', { message: 'Name is required' });
      return;
    }
    if (!code || code.trim().length === 0) {
      socket.emit('error-msg', { message: 'Room code is required' });
      return;
    }

    const result = rooms.joinRoom(code.trim(), socket.id, playerName.trim());
    if (result.error) {
      socket.emit('error-msg', { message: result.error });
      return;
    }

    const room = result.room;
    socket.join(room.code);

    const playerList = room.players.map(p => ({ name: p.name, isHost: p.id === room.host }));
    io.to(room.code).emit('player-joined', { players: playerList });
    socket.emit('room-joined', { code: room.code, players: playerList });
  });

  socket.on('start-game', () => {
    const room = rooms.getRoomBySocket(socket.id);
    if (!room) {
      socket.emit('error-msg', { message: 'Not in a room' });
      return;
    }
    if (room.host !== socket.id) {
      socket.emit('error-msg', { message: 'Only the host can start the game' });
      return;
    }
    if (room.players.length < 2) {
      socket.emit('error-msg', { message: 'Need at least 2 players' });
      return;
    }
    if (room.started) {
      socket.emit('error-msg', { message: 'Game already started' });
      return;
    }

    room.game = game.createGame(room.players);
    room.started = true;

    broadcastGameState(room);
  });

  socket.on('give-clue', ({ targetPlayer, clueType, clueValue }) => {
    const room = rooms.getRoomBySocket(socket.id);
    if (!room || !room.game) {
      socket.emit('error-msg', { message: 'Not in a game. Try refreshing the page.' });
      return;
    }

    const playerIndex = rooms.getPlayerIndex(room, socket.id);
    const result = game.giveClue(room.game, playerIndex, targetPlayer, clueType, clueValue);

    if (result.error) {
      socket.emit('error-msg', { message: result.error });
      return;
    }

    broadcastGameState(room);
  });

  socket.on('play-card', ({ cardIndex }) => {
    const room = rooms.getRoomBySocket(socket.id);
    if (!room || !room.game) {
      socket.emit('error-msg', { message: 'Not in a game. Try refreshing the page.' });
      return;
    }

    const playerIndex = rooms.getPlayerIndex(room, socket.id);
    const result = game.playCard(room.game, playerIndex, cardIndex);

    if (result.error) {
      socket.emit('error-msg', { message: result.error });
      return;
    }

    broadcastGameState(room);
  });

  socket.on('discard-card', ({ cardIndex }) => {
    const room = rooms.getRoomBySocket(socket.id);
    if (!room || !room.game) {
      socket.emit('error-msg', { message: 'Not in a game. Try refreshing the page.' });
      return;
    }

    const playerIndex = rooms.getPlayerIndex(room, socket.id);
    const result = game.discardCard(room.game, playerIndex, cardIndex);

    if (result.error) {
      socket.emit('error-msg', { message: result.error });
      return;
    }

    broadcastGameState(room);
  });

  socket.on('disconnect', () => {
    console.log(`Player disconnected: ${socket.id}`);
    const room = rooms.leaveRoom(socket.id);
    if (room) {
      const playerList = room.players.map(p => ({ name: p.name, isHost: p.id === room.host }));
      io.to(room.code).emit('player-left', { players: playerList });

      if (room.started && room.game) {
        io.to(room.code).emit('player-disconnected', {
          message: 'A player has disconnected. The game is paused.',
        });
      }
    }
  });
});

server.listen(PORT, () => {
  console.log(`Hanabi server running on http://localhost:${PORT}`);
});

const socket = io();

let roomCode = null;
let isHost = false;
let gameState = null;
let selectedCard = null;

// === Lobby Events ===
document.getElementById('btn-create').addEventListener('click', () => {
  const name = document.getElementById('player-name').value.trim();
  if (!name) {
    Renderer.showError('Please enter your name');
    return;
  }
  socket.emit('create-room', { playerName: name });
});

document.getElementById('btn-join').addEventListener('click', () => {
  const name = document.getElementById('player-name').value.trim();
  const code = document.getElementById('room-code-input').value.trim();
  if (!name) {
    Renderer.showError('Please enter your name');
    return;
  }
  if (!code) {
    Renderer.showError('Please enter a room code');
    return;
  }
  socket.emit('join-room', { code, playerName: name });
});

document.getElementById('btn-start').addEventListener('click', () => {
  socket.emit('start-game');
});

document.getElementById('btn-play-card').addEventListener('click', () => {
  if (selectedCard !== null) {
    socket.emit('play-card', { cardIndex: selectedCard });
    selectedCard = null;
  }
});

document.getElementById('btn-discard-card').addEventListener('click', () => {
  if (selectedCard !== null) {
    socket.emit('discard-card', { cardIndex: selectedCard });
    selectedCard = null;
  }
});

document.getElementById('btn-new-game').addEventListener('click', () => {
  roomCode = null;
  isHost = false;
  gameState = null;
  selectedCard = null;
  Renderer.resetToLobby();
});

// Enter key on code input triggers join
document.getElementById('room-code-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') document.getElementById('btn-join').click();
});

document.getElementById('player-name').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') document.getElementById('btn-create').click();
});

// === Socket Events ===
socket.on('room-created', (data) => {
  roomCode = data.code;
  isHost = true;
  Renderer.showRoom(data.code, data.players, true);
});

socket.on('room-joined', (data) => {
  roomCode = data.code;
  Renderer.showRoom(data.code, data.players, isHost);
});

socket.on('player-joined', (data) => {
  Renderer.renderLobbyPlayers(data.players);
});

socket.on('player-left', (data) => {
  Renderer.renderLobbyPlayers(data.players);
});

socket.on('game-updated', (state) => {
  gameState = state;
  selectedCard = null;
  Renderer.hideDisconnect();

  if (!document.getElementById('game').classList.contains('active')) {
    Renderer.showGame(roomCode);
  }

  renderCurrentState();
});

socket.on('game-over', (state) => {
  gameState = state;
  selectedCard = null;

  if (!document.getElementById('game').classList.contains('active')) {
    Renderer.showGame(roomCode);
  }

  renderCurrentState();
  Renderer.renderGameOver(state);
});

socket.on('error-msg', (data) => {
  Renderer.showError(data.message);
});

socket.on('player-disconnected', (data) => {
  Renderer.showDisconnect(data.message);
});

// === Game Callbacks ===
function renderCurrentState() {
  if (!gameState) return;

  Renderer.renderGameState(gameState, {
    selectedCard,
    onSelectCard: (index) => {
      selectedCard = selectedCard === index ? null : index;
      renderCurrentState();
    },
    onSelectClueTarget: (targetIndex) => {
      if (gameState.clueTokens <= 0) return;
      if (gameState.currentPlayer !== gameState.myIndex) return;

      const targetHand = gameState.hands[targetIndex];
      const targetName = gameState.players[targetIndex].name;

      Renderer.renderClueModal(
        targetIndex,
        targetHand,
        targetName,
        (clueType, clueValue) => {
          socket.emit('give-clue', { targetPlayer: targetIndex, clueType, clueValue });
        },
        () => {
          // Cancel — do nothing
        }
      );
    },
  });
}

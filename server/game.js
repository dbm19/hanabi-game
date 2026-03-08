const COLORS = ['red', 'yellow', 'green', 'blue', 'white'];
const CARD_COUNTS = { 1: 3, 2: 2, 3: 2, 4: 2, 5: 1 };
const MAX_CLUES = 8;
const MAX_FUSES = 3;

function shuffle(array) {
  const a = [...array];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildDeck() {
  const deck = [];
  for (const color of COLORS) {
    for (const [num, count] of Object.entries(CARD_COUNTS)) {
      for (let i = 0; i < count; i++) {
        deck.push({ color, number: parseInt(num) });
      }
    }
  }
  return shuffle(deck);
}

function createGame(players) {
  const playerCount = players.length;
  const handSize = playerCount <= 3 ? 5 : 4;
  const deck = buildDeck();
  const hands = [];

  for (let i = 0; i < playerCount; i++) {
    const hand = [];
    for (let j = 0; j < handSize; j++) {
      hand.push({
        card: deck.pop(),
        clues: { colors: [], numbers: [] },
      });
    }
    hands.push(hand);
  }

  return {
    players: players.map(p => ({ id: p.id, name: p.name })),
    deck,
    hands,
    stacks: Object.fromEntries(COLORS.map(c => [c, 0])),
    discardPile: [],
    clueTokens: MAX_CLUES,
    fuseTokens: MAX_FUSES,
    currentPlayer: 0,
    turnCount: 0,
    lastRound: false,
    lastRoundTurnsLeft: null,
    gameOver: false,
    score: 0,
    actionLog: [],
  };
}

function giveClue(game, fromIndex, toIndex, clueType, clueValue) {
  if (game.gameOver) return { error: 'Game is over' };
  if (game.currentPlayer !== fromIndex) return { error: 'Not your turn' };
  if (fromIndex === toIndex) return { error: 'Cannot give clue to yourself' };
  if (game.clueTokens <= 0) return { error: 'No clue tokens remaining' };

  if (clueType === 'color' && !COLORS.includes(clueValue)) {
    return { error: 'Invalid color' };
  }
  if (clueType === 'number' && (clueValue < 1 || clueValue > 5)) {
    return { error: 'Invalid number' };
  }

  const hand = game.hands[toIndex];
  const matchingIndices = [];

  for (let i = 0; i < hand.length; i++) {
    const card = hand[i].card;
    if (clueType === 'color' && card.color === clueValue) {
      matchingIndices.push(i);
      if (!hand[i].clues.colors.includes(clueValue)) {
        hand[i].clues.colors.push(clueValue);
      }
    } else if (clueType === 'number' && card.number === clueValue) {
      matchingIndices.push(i);
      if (!hand[i].clues.numbers.includes(clueValue)) {
        hand[i].clues.numbers.push(clueValue);
      }
    }
  }

  if (matchingIndices.length === 0) {
    return { error: 'Clue must match at least one card' };
  }

  game.clueTokens--;

  const action = {
    type: 'clue',
    from: game.players[fromIndex].name,
    to: game.players[toIndex].name,
    clueType,
    clueValue,
    matchingIndices,
    count: matchingIndices.length,
  };
  game.actionLog.push(action);
  advanceTurn(game);

  return { success: true, action };
}

function playCard(game, playerIndex, cardIndex) {
  if (game.gameOver) return { error: 'Game is over' };
  if (game.currentPlayer !== playerIndex) return { error: 'Not your turn' };

  const hand = game.hands[playerIndex];
  if (cardIndex < 0 || cardIndex >= hand.length) return { error: 'Invalid card index' };

  const { card } = hand.splice(cardIndex, 1)[0];
  let success = false;
  let fuseLost = false;

  if (game.stacks[card.color] === card.number - 1) {
    game.stacks[card.color] = card.number;
    success = true;
    // Bonus: playing a 5 restores a clue token
    if (card.number === 5 && game.clueTokens < MAX_CLUES) {
      game.clueTokens++;
    }
  } else {
    game.fuseTokens--;
    fuseLost = true;
    game.discardPile.push(card);
  }

  drawCard(game, playerIndex);
  updateScore(game);

  const action = {
    type: 'play',
    player: game.players[playerIndex].name,
    card,
    success,
    fuseLost,
  };
  game.actionLog.push(action);

  checkGameOver(game);
  if (!game.gameOver) advanceTurn(game);

  return { success: true, action };
}

function discardCard(game, playerIndex, cardIndex) {
  if (game.gameOver) return { error: 'Game is over' };
  if (game.currentPlayer !== playerIndex) return { error: 'Not your turn' };
  if (game.clueTokens >= MAX_CLUES) return { error: 'Cannot discard at max clue tokens' };

  const hand = game.hands[playerIndex];
  if (cardIndex < 0 || cardIndex >= hand.length) return { error: 'Invalid card index' };

  const { card } = hand.splice(cardIndex, 1)[0];
  game.discardPile.push(card);
  game.clueTokens = Math.min(game.clueTokens + 1, MAX_CLUES);

  drawCard(game, playerIndex);

  const action = {
    type: 'discard',
    player: game.players[playerIndex].name,
    card,
  };
  game.actionLog.push(action);

  checkGameOver(game);
  if (!game.gameOver) advanceTurn(game);

  return { success: true, action };
}

function drawCard(game, playerIndex) {
  if (game.deck.length > 0) {
    game.hands[playerIndex].push({
      card: game.deck.pop(),
      clues: { colors: [], numbers: [] },
    });
  }

  // When deck empties, start last round
  if (game.deck.length === 0 && !game.lastRound) {
    game.lastRound = true;
    game.lastRoundTurnsLeft = game.players.length;
  }
}

function advanceTurn(game) {
  game.currentPlayer = (game.currentPlayer + 1) % game.players.length;
  game.turnCount++;

  if (game.lastRound) {
    game.lastRoundTurnsLeft--;
    if (game.lastRoundTurnsLeft <= 0) {
      game.gameOver = true;
    }
  }
}

function updateScore(game) {
  game.score = Object.values(game.stacks).reduce((sum, v) => sum + v, 0);
}

function checkGameOver(game) {
  // All fuses gone
  if (game.fuseTokens <= 0) {
    game.gameOver = true;
    game.score = 0;
    return;
  }
  // Perfect score
  if (game.score === 25) {
    game.gameOver = true;
    return;
  }
}

function getPlayerView(game, playerIndex) {
  const hands = game.hands.map((hand, i) => {
    if (i === playerIndex) {
      // Own hand: hide card details, show only clues
      return hand.map(h => ({
        card: null,
        clues: h.clues,
      }));
    }
    // Others' hands: show card details and clues
    return hand.map(h => ({
      card: h.card,
      clues: h.clues,
    }));
  });

  return {
    players: game.players,
    hands,
    stacks: game.stacks,
    discardPile: game.discardPile,
    clueTokens: game.clueTokens,
    fuseTokens: game.fuseTokens,
    currentPlayer: game.currentPlayer,
    turnCount: game.turnCount,
    lastRound: game.lastRound,
    lastRoundTurnsLeft: game.lastRoundTurnsLeft,
    gameOver: game.gameOver,
    score: game.score,
    deckSize: game.deck.length,
    actionLog: game.actionLog.slice(-10),
    myIndex: playerIndex,
  };
}

function getGameOverView(game) {
  // Reveal all hands at game end
  return {
    ...getPlayerView(game, -1),
    hands: game.hands.map(hand =>
      hand.map(h => ({ card: h.card, clues: h.clues }))
    ),
    result: game.score === 25 ? 'perfect' : game.fuseTokens <= 0 ? 'explosion' : 'finished',
  };
}

module.exports = {
  COLORS,
  createGame,
  giveClue,
  playCard,
  discardCard,
  getPlayerView,
  getGameOverView,
};

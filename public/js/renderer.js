const COLORS = ['red', 'yellow', 'green', 'blue', 'white'];
const COLOR_LABELS = { red: 'R', yellow: 'Y', green: 'G', blue: 'B', white: 'W' };

const Renderer = {
  renderLobbyPlayers(players) {
    const list = document.getElementById('player-list');
    list.innerHTML = '';
    players.forEach(p => {
      const item = document.createElement('div');
      item.className = 'player-item';
      item.innerHTML = `
        <span class="player-name">${esc(p.name)}</span>
        ${p.isHost ? '<span class="host-badge">Host</span>' : ''}
      `;
      list.appendChild(item);
    });
  },

  showRoom(code, players, isHost) {
    document.getElementById('lobby-join').classList.add('hidden');
    document.getElementById('lobby-room').classList.remove('hidden');
    document.getElementById('display-code').textContent = code;
    this.renderLobbyPlayers(players);

    const startBtn = document.getElementById('btn-start');
    const waitText = document.getElementById('waiting-text');
    if (isHost) {
      startBtn.classList.remove('hidden');
      waitText.classList.add('hidden');
    } else {
      startBtn.classList.add('hidden');
      waitText.classList.remove('hidden');
    }
  },

  showGame(roomCode) {
    document.getElementById('lobby').classList.remove('active');
    document.getElementById('game').classList.add('active');
    document.getElementById('game-room-code').textContent = roomCode;
  },

  renderGameState(state, callbacks) {
    this.renderTokens(state.clueTokens, state.fuseTokens);
    document.getElementById('score-value').textContent = state.score;
    document.getElementById('deck-value').textContent = state.deckSize;

    this.renderOtherPlayers(state, callbacks);
    this.renderPlayStacks(state.stacks);
    this.renderDiscardPile(state.discardPile);
    this.renderMyHand(state, callbacks);
    this.renderActionLog(state.actionLog);

    // Last round banner
    const banner = document.getElementById('last-round-banner');
    if (state.lastRound) {
      banner.classList.remove('hidden');
      document.getElementById('last-round-turns').textContent = state.lastRoundTurnsLeft;
    } else {
      banner.classList.add('hidden');
    }

    // My turn label
    const label = document.getElementById('my-hand-label');
    if (state.currentPlayer === state.myIndex) {
      label.textContent = 'Your Turn';
      label.classList.add('my-turn');
    } else {
      label.textContent = 'Your Hand';
      label.classList.remove('my-turn');
    }
  },

  renderTokens(clues, fuses) {
    const clueDots = document.querySelector('#clue-tokens .token-dots');
    const fuseDots = document.querySelector('#fuse-tokens .token-dots');

    clueDots.innerHTML = '';
    for (let i = 0; i < 8; i++) {
      const dot = document.createElement('div');
      dot.className = `token-dot clue${i >= clues ? ' empty' : ''}`;
      clueDots.appendChild(dot);
    }

    fuseDots.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const dot = document.createElement('div');
      dot.className = `token-dot fuse${i >= fuses ? ' empty' : ''}`;
      fuseDots.appendChild(dot);
    }
  },

  renderOtherPlayers(state, callbacks) {
    const container = document.getElementById('other-players');
    container.innerHTML = '';

    const isMyTurn = state.currentPlayer === state.myIndex;
    const canGiveClue = isMyTurn && state.clueTokens > 0;

    state.players.forEach((player, i) => {
      if (i === state.myIndex) return;

      const div = document.createElement('div');
      div.className = 'other-player';

      const nameEl = document.createElement('div');
      nameEl.className = 'other-player-name';
      if (state.currentPlayer === i) nameEl.classList.add('active-turn');
      if (canGiveClue) nameEl.classList.add('clue-target');
      nameEl.textContent = player.name;

      if (canGiveClue) {
        nameEl.addEventListener('click', () => callbacks.onSelectClueTarget(i));
      }

      const handEl = document.createElement('div');
      handEl.className = 'other-hand';

      const hand = state.hands[i];
      hand.forEach(h => {
        const card = this.createCard(h.card, h.clues, true);
        handEl.appendChild(card);
      });

      div.appendChild(nameEl);
      div.appendChild(handEl);
      container.appendChild(div);
    });
  },

  renderPlayStacks(stacks) {
    const container = document.getElementById('play-stacks');
    container.innerHTML = '';

    COLORS.forEach(color => {
      const stackDiv = document.createElement('div');
      stackDiv.className = 'stack';

      const cardDiv = document.createElement('div');
      const value = stacks[color];

      if (value === 0) {
        cardDiv.className = 'stack-card empty';
        cardDiv.textContent = color.charAt(0).toUpperCase();
      } else {
        cardDiv.className = `stack-card ${color}`;
        cardDiv.textContent = value;
      }

      const label = document.createElement('div');
      label.className = 'stack-label';
      label.textContent = color;

      stackDiv.appendChild(cardDiv);
      stackDiv.appendChild(label);
      container.appendChild(stackDiv);
    });
  },

  renderDiscardPile(discardPile) {
    const container = document.getElementById('discard-pile');
    container.innerHTML = '';

    if (discardPile.length === 0) {
      container.innerHTML = '<span style="color:var(--text-muted);font-size:0.75rem;">Empty</span>';
      return;
    }

    // Sort by color then number for readability
    const sorted = [...discardPile].sort((a, b) => {
      const ci = COLORS.indexOf(a.color) - COLORS.indexOf(b.color);
      return ci !== 0 ? ci : a.number - b.number;
    });

    sorted.forEach(card => {
      const mini = document.createElement('div');
      mini.className = `discard-mini ${card.color}`;
      mini.textContent = card.number;
      container.appendChild(mini);
    });
  },

  renderMyHand(state, callbacks) {
    const container = document.getElementById('my-hand');
    container.innerHTML = '';

    const hand = state.hands[state.myIndex];
    const isMyTurn = state.currentPlayer === state.myIndex;

    hand.forEach((h, i) => {
      const card = this.createFaceDownCard(h.clues, i, callbacks.selectedCard === i);

      if (isMyTurn) {
        card.addEventListener('click', () => callbacks.onSelectCard(i));
      }

      container.appendChild(card);
    });

    // Action buttons
    const playBtn = document.getElementById('btn-play-card');
    const discardBtn = document.getElementById('btn-discard-card');

    if (isMyTurn && callbacks.selectedCard !== null) {
      playBtn.disabled = false;
      discardBtn.disabled = state.clueTokens >= 8;
    } else {
      playBtn.disabled = true;
      discardBtn.disabled = true;
    }
  },

  renderActionLog(log) {
    const container = document.getElementById('log-entries');
    container.innerHTML = '';

    log.forEach(entry => {
      const div = document.createElement('div');
      div.className = 'log-entry';
      div.innerHTML = this.formatLogEntry(entry);
      container.appendChild(div);
    });

    container.scrollTop = container.scrollHeight;
  },

  formatLogEntry(entry) {
    if (entry.type === 'clue') {
      return `<strong>${esc(entry.from)}</strong> told <strong>${esc(entry.to)}</strong>: <span class="log-clue">${entry.clueType === 'color' ? entry.clueValue : '#' + entry.clueValue}</span> (${entry.count} card${entry.count > 1 ? 's' : ''})`;
    }
    if (entry.type === 'play') {
      const cardStr = `${entry.card.color} ${entry.card.number}`;
      if (entry.success) {
        return `<strong>${esc(entry.player)}</strong> played <span class="log-success">${cardStr}</span>`;
      }
      return `<strong>${esc(entry.player)}</strong> played <span class="log-fail">${cardStr}</span> (misfire!)`;
    }
    if (entry.type === 'discard') {
      return `<strong>${esc(entry.player)}</strong> discarded ${entry.card.color} ${entry.card.number}`;
    }
    return '';
  },

  createCard(card, clues, faceUp) {
    const el = document.createElement('div');
    el.className = `card face-up ${card.color}`;

    const num = document.createElement('div');
    num.className = 'card-number';
    num.textContent = card.number;
    el.appendChild(num);

    // Show clue chips on face-up cards
    if (clues && (clues.colors.length > 0 || clues.numbers.length > 0)) {
      const chips = document.createElement('div');
      chips.className = 'card-clues';
      clues.colors.forEach(c => {
        const chip = document.createElement('span');
        chip.className = 'clue-chip';
        chip.textContent = c.charAt(0).toUpperCase();
        chips.appendChild(chip);
      });
      clues.numbers.forEach(n => {
        const chip = document.createElement('span');
        chip.className = 'clue-chip';
        chip.textContent = '#' + n;
        chips.appendChild(chip);
      });
      el.appendChild(chips);
    }

    return el;
  },

  createFaceDownCard(clues, index, isSelected) {
    const el = document.createElement('div');
    el.className = `card face-down${isSelected ? ' selected' : ''}`;
    el.dataset.index = index;

    const info = document.createElement('div');
    info.className = 'card-clue-info';

    // Show known colors
    if (clues.colors.length > 0) {
      clues.colors.forEach(c => {
        const dot = document.createElement('div');
        dot.className = `card-clue-color ${c}`;
        info.appendChild(dot);
      });
    }

    // Show known numbers
    if (clues.numbers.length > 0) {
      const numStr = clues.numbers.map(n => n).join(', ');
      const span = document.createElement('span');
      span.textContent = numStr;
      span.style.fontWeight = '700';
      info.appendChild(span);
    }

    // If no clues, show "?"
    if (clues.colors.length === 0 && clues.numbers.length === 0) {
      const q = document.createElement('span');
      q.textContent = '?';
      q.style.fontSize = '1.4rem';
      info.appendChild(q);
    }

    el.appendChild(info);
    return el;
  },

  renderClueModal(targetIndex, targetHand, targetName, onSelectClue, onCancel) {
    const modal = document.getElementById('clue-modal');
    modal.classList.remove('hidden');
    document.getElementById('clue-target-name').textContent = targetName;

    // Determine which colors and numbers exist in the target's hand
    const colorsInHand = new Set();
    const numbersInHand = new Set();
    targetHand.forEach(h => {
      if (h.card) {
        colorsInHand.add(h.card.color);
        numbersInHand.add(h.card.number);
      }
    });

    // Color buttons
    const colorContainer = document.getElementById('clue-color-buttons');
    colorContainer.innerHTML = '';
    COLORS.forEach(color => {
      const btn = document.createElement('button');
      btn.className = `clue-btn color-btn ${color}`;
      btn.title = color;
      if (!colorsInHand.has(color)) {
        btn.classList.add('disabled');
      } else {
        btn.addEventListener('click', () => {
          modal.classList.add('hidden');
          onSelectClue('color', color);
        });
      }
      colorContainer.appendChild(btn);
    });

    // Number buttons
    const numberContainer = document.getElementById('clue-number-buttons');
    numberContainer.innerHTML = '';
    for (let n = 1; n <= 5; n++) {
      const btn = document.createElement('button');
      btn.className = 'clue-btn number-btn';
      btn.textContent = n;
      if (!numbersInHand.has(n)) {
        btn.classList.add('disabled');
      } else {
        btn.addEventListener('click', () => {
          modal.classList.add('hidden');
          onSelectClue('number', n);
        });
      }
      numberContainer.appendChild(btn);
    }

    // Cancel button
    document.getElementById('btn-cancel-clue').onclick = () => {
      modal.classList.add('hidden');
      onCancel();
    };
  },

  renderGameOver(state) {
    const overlay = document.getElementById('game-over');
    overlay.classList.remove('hidden');

    const title = document.getElementById('game-over-title');
    if (state.result === 'perfect') {
      title.textContent = 'Perfect Score!';
    } else if (state.result === 'explosion') {
      title.textContent = 'Boom! All fuses blown!';
    } else {
      title.textContent = 'Game Over';
    }

    document.getElementById('final-score').textContent = `${state.score} / 25`;

    const stacks = document.getElementById('final-stacks');
    stacks.innerHTML = '';
    COLORS.forEach(color => {
      const div = document.createElement('div');
      div.className = `final-stack ${color}`;
      div.textContent = state.stacks[color];
      stacks.appendChild(div);
    });
  },

  showError(msg) {
    const el = document.getElementById('error-message');
    el.textContent = msg;
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 4000);
  },

  showDisconnect(msg) {
    const overlay = document.getElementById('disconnect-overlay');
    document.getElementById('disconnect-message').textContent = msg;
    overlay.classList.remove('hidden');
  },

  hideDisconnect() {
    document.getElementById('disconnect-overlay').classList.add('hidden');
  },

  resetToLobby() {
    document.getElementById('game').classList.remove('active');
    document.getElementById('game-over').classList.add('hidden');
    document.getElementById('lobby').classList.add('active');
    document.getElementById('lobby-join').classList.remove('hidden');
    document.getElementById('lobby-room').classList.add('hidden');
    document.getElementById('disconnect-overlay').classList.add('hidden');
    document.getElementById('last-round-banner').classList.add('hidden');
    document.getElementById('clue-modal').classList.add('hidden');
  },
};

function esc(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

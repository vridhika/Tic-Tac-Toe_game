// Cached DOM elements
const gameDiv = document.getElementById('game');
const restartBtn = document.getElementById('restart');
const resetScoresBtn = document.getElementById('resetScores');
const undoBtn = document.getElementById('undo');
const playerXNameInput = document.getElementById('playerXName');
const playerONameInput = document.getElementById('playerOName');
const modeChoiceSelect = document.getElementById('mode-choice');
const difficultySelect = document.getElementById('difficulty-choice');
const boardSizeSelect = document.getElementById('board-size');
const scoreXSpan = document.getElementById('scoreX');
const scoreOSpan = document.getElementById('scoreO');
const scoreXLabel = document.getElementById('scoreXLabel');
const scoreOLabel = document.getElementById('scoreOLabel');
const statusDiv = document.getElementById('status');
const moveList = document.getElementById('moveList');
const turnEmoji = document.getElementById('turnEmoji');
const turnText = document.getElementById('turnText');
const turnIndicator = document.getElementById('turnIndicator');
const timerSection = document.getElementById('timerSection');
const turnTimerSpan = document.getElementById('turnTimer');
const playAgainModal = document.getElementById('playAgainModal');
const modalMessage = document.getElementById('modalMessage');
const modalPlayAgainBtn = document.getElementById('modalPlayAgainBtn');
const modalChangeModeBtn = document.getElementById('modalChangeModeBtn');
const themeToggleBtn = document.getElementById('themeToggle');
const confettiCanvas = document.getElementById('confetti');

let board = [];
let boardSize = 3;
let currentPlayer = 'X';
let gameActive = false;
let isAgainstComputer = false;
let difficultyLevel = 'easy'; 
let moveHistory = [];
let scores = {X: 0, O: 0};
let playerNames = {X: 'Player X', O: 'Player O'};
let theme = 'pastel';

let timerInterval = null;
const turnTimeLimit = 15; // seconds allowed per turn
let timeLeft = turnTimeLimit;

// Directions, winning combo length
const directions = [
  {r:0, c:1}, {r:1, c:0}, {r:1, c:1}, {r:1, c:-1}
];

// Initialization on page load and when settings change
function initGame() {
  boardSize = parseInt(boardSizeSelect.value);
  difficultyLevel = difficultySelect.value;
  isAgainstComputer = modeChoiceSelect.value === 'computer';

  // Update difficulty select enable if computer mode active
  difficultySelect.disabled = !isAgainstComputer;

  board = Array(boardSize*boardSize).fill('');
  currentPlayer = Math.random() < 0.5 ? 'X' : 'O';
  gameActive = true;
  moveHistory = [];

  playerNames.X = playerXNameInput.value.trim() || 'Player X';
  playerNames.O = playerONameInput.value.trim() || (isAgainstComputer ? 'Computer' : 'Player O');

  updateScoreLabels();
  updateScoresOnScreen();
  updateTurnIndicator();
  renderBoard();
  clearMoveHistory();
  updateStatus(`${emojiForPlayer(currentPlayer)} ${playerNames[currentPlayer]}'s turn`);

  if (isAgainstComputer && currentPlayer === 'O') {
    // If computer starts, computer moves after delay
    disableBoard();
    setTimeout(() => {
      computerMove();
      enableBoard();
      startTurnTimer();
    }, 800);
  } else {
    enableBoard();
    startTurnTimer();
  }
}

// Render the game board dynamic to boardSize, clearing old if needed
function renderBoard() {
  gameDiv.innerHTML = '';
  gameDiv.setAttribute('data-size', boardSize);
  gameDiv.style.gridTemplateColumns = `repeat(${boardSize}, 1fr)`;
  gameDiv.style.gridTemplateRows = `repeat(${boardSize}, 1fr)`;

  for (let i = 0; i < board.length; i++) {
    const cell = document.createElement('button');
    cell.classList.add('cell');
    cell.type = 'button';
    cell.dataset.index = i;
    cell.setAttribute('aria-label', `Cell ${i + 1}`);
    cell.textContent = board[i];
    cell.classList.toggle('disabled', !gameActive);
    cell.addEventListener('click', onCellClick);
    gameDiv.appendChild(cell);
  }
}

// Cell click handler
function onCellClick(e) {
  if (!gameActive) return;
  const idx = Number(e.target.dataset.index);
  if (board[idx] !== '') return;

  makeMove(idx, currentPlayer);
  
  if (!gameActive) {
    stopTurnTimer();
    return;
  }

  if (isAgainstComputer && currentPlayer === 'O') return; // wait for AI.

  startTurnTimer();
}

// Register a move:
function makeMove(idx, player, isUndo = false) {
  board[idx] = player;
  moveHistory.push({player, idx});
  updateBoardUI();
  addMoveHistoryEntry(player, idx);

  if (checkWin(idx, player)) {
    gameActive = false;
    incrementScore(player);
    showResultModal(`${emojiForPlayer(player)} ${playerNames[player]} wins! 🎉`);
    updateStatus(`${emojiForPlayer(player)} ${playerNames[player]} wins! 🎉`);
    confettiStart();
    disableBoard();
    return;
  }

  if (board.every(cell => cell !== '')) {
    gameActive = false;
    showResultModal(`🤝 It's a draw!`);
    updateStatus(`🤝 It's a draw!`);
    confettiStart();
    return;
  }

  // Switch player after valid move
  currentPlayer = player === 'X' ? 'O' : 'X';
  updateTurnIndicator();
  updateStatus(`${emojiForPlayer(currentPlayer)} ${playerNames[currentPlayer]}'s turn`);

  if (!isUndo && isAgainstComputer && currentPlayer === 'O') {
    disableBoard();
    setTimeout(() => {
      computerMove();
      enableBoard();
    }, 800);
  }
}

function updateBoardUI() {
  for (let i = 0; i < board.length; i++) {
    const cell = gameDiv.children[i];
    cell.textContent = board[i];
    cell.classList.remove('win', 'draw', 'disabled');
    if (!gameActive) cell.classList.add('disabled');
  }
}

// Add move to history list UI
function addMoveHistoryEntry(player, idx) {
  const row = Math.floor(idx / boardSize);
  const col = idx % boardSize;
  const moveItem = document.createElement('li');
  moveItem.textContent = `${emojiForPlayer(player)} ${playerNames[player]}: Row ${row + 1}, Col ${col + 1}`;
  moveList.appendChild(moveItem);
  moveList.scrollTop = moveList.scrollHeight;
}

// Clear move history UI
function clearMoveHistory() {
  moveList.innerHTML = '';
}

// Undo last move feature
function undoLastMove() {
  if (moveHistory.length === 0) return;
  if (!gameActive) return;

  stopTurnTimer();

  const lastMove = moveHistory.pop();
  board[lastMove.idx] = '';

  // Undo two moves if vs Computer (player and AI)
  if (isAgainstComputer) {
    if (moveHistory.length > 0) {
      const lastMove2 = moveHistory.pop();
      board[lastMove2.idx] = '';
    }
    currentPlayer = 'X';
  } else {
    currentPlayer = lastMove.player;
  }

  updateBoardUI();
  clearMoveHistory();
  moveHistory.forEach(mv => addMoveHistoryEntry(mv.player, mv.idx));
  updateTurnIndicator();
  updateStatus(`${emojiForPlayer(currentPlayer)} ${playerNames[currentPlayer]}'s turn`);
  enableBoard();
  startTurnTimer();
}

// Check if move at idx by player causes a win.
// Works for variable board sizes and requires N in a row = boardSize for win
function checkWin(idx, player) {
  const r = Math.floor(idx / boardSize);
  const c = idx % boardSize;

  for (const d of directions) {
    let count = 1;
    // check forward direction
    count += countDirection(r, c, d.r, d.c, player);
    // check backward direction
    count += countDirection(r, c, -d.r, -d.c, player);
    if (count >= boardSize) return true;
  }
  return false;
}

// Count continuous pieces in one direction
function countDirection(r, c, dr, dc, player) {
  let count = 0;
  let nr = r + dr;
  let nc = c + dc;

  while (nr >= 0 && nr < boardSize && nc >= 0 && nc < boardSize) {
    if (board[nr * boardSize + nc] !== player) break;
    count++;
    nr += dr;
    nc += dc;
  }
  return count;
}

// Scores management
function incrementScore(player) {
  scores[player]++;
  updateScoresOnScreen();
}

function updateScoresOnScreen() {
  scoreXSpan.textContent = scores.X;
  scoreOSpan.textContent = scores.O;
}

function updateScoreLabels() {
  scoreXLabel.textContent = playerNames.X;
  scoreOLabel.textContent = playerNames.O;
}

// Switch theme between pastel, dark, retro
function switchTheme() {
  if (theme === 'pastel') {
    theme = 'dark';
  } else if (theme === 'dark') {
    theme = 'retro';
  } else {
    theme = 'pastel';
  }
  document.documentElement.setAttribute('data-theme', theme);
}

// Turn emoji for player
function emojiForPlayer(player) {
  if (player === 'X') return '❌';
  else if (player === 'O') return isAgainstComputer ? '🤖' : '⭕';
  else return '⬜';
}

function updateTurnIndicator() {
  turnEmoji.textContent = emojiForPlayer(currentPlayer);
  turnText.textContent = `${playerNames[currentPlayer]}'s turn`;
}

// Status text update
function updateStatus(text) {
  statusDiv.textContent = text;
}

// Enable / Disable board interaction
function enableBoard() {
  Array.from(gameDiv.children).forEach(c => c.classList.remove('disabled'));
}
function disableBoard() {
  Array.from(gameDiv.children).forEach(c => c.classList.add('disabled'));
}

// Computer move according to difficulty
function computerMove() {
  if (!gameActive) return;

  let idx;
  switch (difficultyLevel) {
    case 'easy':
      idx = randomMove();
      break;
    case 'medium':
      idx = mediumMove();
      break;
    case 'unbeatable':
      idx = minimaxMove();
      break;
  }
  if (typeof idx !== "number" || idx === -1) {
    // fallback random
    idx = randomMove();
  }

  makeMove(idx, 'O');
}

// Easy random move for AI
function randomMove() {
  const emptyCells = board.map((val, i) => val === '' ? i : -1).filter(i => i !== -1);
  return emptyCells[Math.floor(Math.random() * emptyCells.length)];
}

// Medium AI blocks or wins if possible, else random
function mediumMove() {
  // Check possible winning moves
  let move = findWinningMove('O');
  if (move !== -1) return move;

  // Block opponent
  move = findWinningMove('X');
  if (move !== -1) return move;

  return randomMove();
}

// Returns index of winning/blocking move or -1 if none found
function findWinningMove(player) {
  for (let i=0; i<board.length; i++) {
    if (board[i] !== '') continue;
    board[i] = player;
    let win = checkWin(i, player);
    board[i] = '';
    if (win) return i;
  }
  return -1;
}

// Unbeatable AI with Minimax algorithm generalized for NxN
function minimaxMove() {
  const depthLimit = 6; // Limit depth for larger boards for performance
  let bestScore = -Infinity;
  let bestMove = -1;
  const availableMoves = board.map((val, i) => val === '' ? i : -1).filter(i => i !== -1);

  for (let move of availableMoves) {
    board[move] = 'O';
    const score = minimax(false, depthLimit - 1, -Infinity, Infinity);
    board[move] = '';
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  return bestMove;
}

function minimax(isMaximizing, depth, alpha, beta) {
  if (depth === 0 || !gameActive) return 0;

  // Check terminal conditions
  if (checkWinForMinimax('O')) return 10 + depth;
  if (checkWinForMinimax('X')) return -10 - depth;
  if (!board.includes('')) return 0; // draw

  const availableMoves = board.map((val, i) => val === '' ? i : -1).filter(i => i !== -1);

  if (isMaximizing) {
    let maxEval = -Infinity;
    for (let move of availableMoves) {
      board[move] = 'O';
      let evalScore = minimax(false, depth - 1, alpha, beta);
      board[move] = '';
      maxEval = Math.max(maxEval, evalScore);
      alpha = Math.max(alpha, evalScore);
      if(beta <= alpha) break; // beta cutoff
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (let move of availableMoves) {
      board[move] = 'X';
      let evalScore = minimax(true, depth - 1, alpha, beta);
      board[move] = '';
      minEval = Math.min(minEval, evalScore);
      beta = Math.min(beta, evalScore);
      if(beta <= alpha) break; // alpha cutoff
    }
    return minEval;
  }
}

function checkWinForMinimax(player) {
  for (let idx = 0; idx < board.length; idx++) {
    if (board[idx] === player && checkWin(idx, player)){
      return true;
    }
  }
  return false;
}

// Move timer management

function startTurnTimer() {
  stopTurnTimer();
  timeLeft = turnTimeLimit;
  turnTimerSpan.textContent = timeLeft;
  timerInterval = setInterval(() => {
    timeLeft--;
    turnTimerSpan.textContent = timeLeft;
    if (timeLeft <= 0) {
      clearInterval(timerInterval);
      onTurnTimeout();
    }
  }, 1000);
}

function stopTurnTimer() {
  if (timerInterval) clearInterval(timerInterval);
}

function onTurnTimeout() {
  updateStatus(`⏰ ${playerNames[currentPlayer]}'s turn timed out! Turn skipped.`);
  currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
  updateTurnIndicator();
  if (isAgainstComputer && currentPlayer === 'O') {
    disableBoard();
    setTimeout(() => {
      computerMove();
      enableBoard();
      startTurnTimer();
    }, 800);
  } else {
    startTurnTimer();
  }
}

// Reset scores
function resetScores() {
  scores = {X: 0, O: 0};
  updateScoresOnScreen();
}

// Show modal with "play again" or "change mode"
function showResultModal(message) {
  modalMessage.textContent = message;
  playAgainModal.showModal();
}

modalPlayAgainBtn.addEventListener('click', () => {
  playAgainModal.close();
  initGame();
});

modalChangeModeBtn.addEventListener('click', () => {
  playAgainModal.close();
  // Focus controls to allow changing mode and settings
  playerXNameInput.focus();
});

// Event listeners
restartBtn.addEventListener('click', () => {
  stopTurnTimer();
  initGame();
});

resetScoresBtn.addEventListener('click', resetScores);

undoBtn.addEventListener('click', undoLastMove);

modeChoiceSelect.addEventListener('change', () => {
  isAgainstComputer = modeChoiceSelect.value === 'computer';
  difficultySelect.disabled = !isAgainstComputer;
  playerONameInput.value = isAgainstComputer ? 'Computer' : 'Player O';
  initGame();
});

difficultySelect.addEventListener('change', () => {
  difficultyLevel = difficultySelect.value;
  initGame();
});

boardSizeSelect.addEventListener('change', () => {
  initGame();
});

playerXNameInput.addEventListener('input', () => {
  playerNames.X = playerXNameInput.value.trim() || 'Player X';
  updateScoreLabels();
  updateTurnIndicator();
});

playerONameInput.addEventListener('input', () => {
  playerNames.O = playerONameInput.value.trim() || (isAgainstComputer ? 'Computer' : 'Player O');
  updateScoreLabels();
  updateTurnIndicator();
});

themeToggleBtn.addEventListener('click', () => {
  switchTheme();
});

// Confetti animation adapted for win/draw celebration
function confettiStart() {
  confettiCanvas.style.display = 'block';
  const ctx = confettiCanvas.getContext('2d');
  confettiCanvas.width = window.innerWidth;
  confettiCanvas.height = window.innerHeight;

  let pieces = [];
  const colors = ['#e06ef7','#ff71ce','#7769e2','#7049f0','#fff'];
  for (let i=0; i<150; i++) {
    pieces.push({
      x: Math.random() * confettiCanvas.width,
      y: Math.random() * confettiCanvas.height - confettiCanvas.height,
      r: 4 + Math.random()* 6,
      d: Math.random()*10 + 3,
      c: colors[Math.floor(Math.random()*colors.length)],
      tilt: Math.random() * 10 - 10,
      tiltAngle: 0,
      tiltAngleInc: (Math.random() * 0.07) + 0.05
    });
  }

  function draw() {
    ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    pieces.forEach(p => {
      ctx.beginPath();
      ctx.lineWidth = p.r / 2;
      ctx.strokeStyle = p.c;
      ctx.moveTo(p.x + p.tilt + p.r / 2, p.y);
      ctx.lineTo(p.x + p.tilt, p.y + p.tilt + p.r / 2);
      ctx.stroke();
    });
  }

  function update() {
    pieces.forEach(p => {
      p.tiltAngle += p.tiltAngleInc;
      p.y += (Math.cos(p.d) + 3 + p.r / 2) / 2;
      p.x += Math.sin(p.d);
      p.tilt = Math.sin(p.tiltAngle) * 15;

      if (p.y > confettiCanvas.height) {
        p.x = Math.random() * confettiCanvas.width;
        p.y = -10;
        p.tiltAngle = 0;
      }
    });
  }

  let animationFrame;
  function animate() {
    draw();
    update();
    animationFrame = requestAnimationFrame(animate);
  }
  animate();

  setTimeout(() => {
    cancelAnimationFrame(animationFrame);
    ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    confettiCanvas.style.display = 'none';
  }, 3500);
}

// Initialize theme and game on page load
document.documentElement.setAttribute('data-theme', theme);

initGame();

// Accessibility: Keyboard shortcuts for undo, restart etc.
window.addEventListener('keydown', (e) => {
  if (e.key === 'z' && (e.metaKey || e.ctrlKey)) {
    // Ctrl+Z or Cmd+Z for undo
    undoLastMove();
  } else if (e.key === 'r' && (e.metaKey || e.ctrlKey)) {
    // Ctrl+R or Cmd+R for restart
    restartBtn.click();
  }
});

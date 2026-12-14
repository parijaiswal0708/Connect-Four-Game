const ROWS = 6;
const COLS = 7;

const HUMAN = 'red';
const BOT = 'yellow';

let board = [];
let currentPlayer = HUMAN;
let gameOver = false;
let botThinking = false;
let moveHistory = [];

let gameMode = 'two';
let difficulty = 'easy';

let scores = {
    red: 0,
    yellow: 0,
    draws: 0
};

let soundEnabled = true;
let audioContext = null;
let botTimer = null;
let toastTimer = null;

// ==========================================
// HTML ELEMENTS
// ==========================================

const homeScreen = document.getElementById('homeScreen');
const gameScreen = document.getElementById('gameScreen');
const gameBoard = document.getElementById('gameBoard');

const startBtn = document.getElementById('startBtn');
const soundBtn = document.getElementById('soundBtn');

const redScore = document.getElementById('redScore');
const yellowScore = document.getElementById('yellowScore');
const drawScore = document.getElementById('drawScore');

const turnToken = document.getElementById('turnToken');
const turnLabel = document.getElementById('turnLabel');
const turnText = document.getElementById('turnText');

const rulesModal = document.getElementById('rulesModal');
const resultModal = document.getElementById('resultModal');
const confirmModal = document.getElementById('confirmModal');

const botThinkingElement = document.getElementById('botThinking');
const toast = document.getElementById('toast');

// ==========================================
// GAME MODE AND DIFFICULTY
// ==========================================

document.querySelectorAll('.mode-card').forEach(button => {

    button.addEventListener('click', () => {

        gameMode = button.dataset.mode;

        document.querySelectorAll('.mode-card').forEach(card => {
            card.classList.remove('active');
            card.setAttribute('aria-pressed', 'false');
        });

        button.classList.add('active');
        button.setAttribute('aria-pressed', 'true');

        const difficultySection =
            document.getElementById('difficultySection');

        difficultySection.classList.toggle(
            'hidden',
            gameMode !== 'bot'
        );

    });

});

const difficultyDescriptions = {
    easy: 'Easy: A beginner-friendly opponent.',
    medium: 'Medium: Thinks ahead and blocks your threats.',
    hard: 'Hard: A strategic AI that searches deeper into future moves.'
};

document.querySelectorAll('.difficulty-btn').forEach(button => {

    button.addEventListener('click', () => {

        difficulty = button.dataset.level;

        document.querySelectorAll('.difficulty-btn').forEach(btn => {
            btn.classList.remove('active');
        });

        button.classList.add('active');

        document.getElementById('difficultyDescription')
            .textContent = difficultyDescriptions[difficulty];

    });

});

// ==========================================
// AUDIO SYSTEM
// ==========================================

function playSound(frequency = 400, duration = 0.12, type = 'sine') {

    if (!soundEnabled) return;

    try {

        const AudioClass =
            window.AudioContext || window.webkitAudioContext;

        if (!AudioClass) return;

        if (!audioContext) {
            audioContext = new AudioClass();
        }

        if (audioContext.state === 'suspended') {
            audioContext.resume();
        }

        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();

        oscillator.type = type;

        oscillator.frequency.setValueAtTime(
            frequency,
            audioContext.currentTime
        );

        gain.gain.setValueAtTime(
            0.12,
            audioContext.currentTime
        );

        gain.gain.exponentialRampToValueAtTime(
            0.001,
            audioContext.currentTime + duration
        );

        oscillator.connect(gain);
        gain.connect(audioContext.destination);

        oscillator.start();
        oscillator.stop(audioContext.currentTime + duration);

    } catch (error) {
        console.warn('Audio unavailable:', error);
    }

}

// ==========================================
// INITIALIZE GAME
// ==========================================

function initializeBoard() {

    clearTimeout(botTimer);

    board = Array.from(
        { length: ROWS },
        () => Array(COLS).fill(null)
    );

    moveHistory = [];

    currentPlayer = HUMAN;
    gameOver = false;
    botThinking = false;

    botThinkingElement.classList.add('hidden');

    renderBoard();
    updateTurn();
    updateControls();

}

// ==========================================
// RENDER GAME BOARD
// ==========================================

function renderBoard() {

    gameBoard.innerHTML = '';

    for (let row = 0; row < ROWS; row++) {

        for (let col = 0; col < COLS; col++) {

            const cell = document.createElement('button');

            cell.type = 'button';
            cell.className = 'cell';

            cell.dataset.row = row;
            cell.dataset.col = col;

            const value = board[row][col];

            cell.setAttribute(
                'aria-label',
                `Row ${row + 1}, column ${col + 1}, ${value || 'empty'}`
            );

            if (value) {
                cell.classList.add('filled', value);
            }

            cell.disabled = gameOver || botThinking;

            cell.addEventListener('click', () => {
                dropToken(col);
            });

            gameBoard.appendChild(cell);

        }

    }

}

// ==========================================
// GET AVAILABLE COLUMNS
// ==========================================

function getAvailableColumns(position = board) {

    const available = [];

    for (let col = 0; col < COLS; col++) {

        if (position[0][col] === null) {
            available.push(col);
        }

    }

    return available;

}

// ==========================================
// GET LOWEST EMPTY ROW
// ==========================================

function getAvailableRow(position, col) {

    for (let row = ROWS - 1; row >= 0; row--) {

        if (position[row][col] === null) {
            return row;
        }

    }

    return -1;

}

// ==========================================
// MAKE A MOVE
// ==========================================

function makeMove(col, player) {

    const row = getAvailableRow(board, col);

    if (row === -1) return false;

    board[row][col] = player;

    moveHistory.push({
        row,
        col,
        player
    });

    return true;

}

// ==========================================
// PLAYER MOVE
// ==========================================

function dropToken(col) {

    if (gameOver || botThinking) return;

    // Bot mode: human always plays red
    if (gameMode === 'bot' && currentPlayer !== HUMAN) {
        return;
    }

    const row = getAvailableRow(board, col);

    if (row === -1) {

        showToast('⚠️ This column is full!');
        playSound(180, 0.12, 'square');

        return;

    }

    makeMove(col, currentPlayer);

    renderBoard();
    playSound(420, 0.13);

    if (finishMove(row, col)) return;

    switchPlayer();

}

// ==========================================
// SWITCH PLAYER
// ==========================================

function switchPlayer() {

    currentPlayer =
        currentPlayer === 'red' ? 'yellow' : 'red';

    updateTurn();

    if (gameMode === 'bot' && currentPlayer === BOT) {

        updateControls();

        botThinking = true;
        botThinkingElement.classList.remove('hidden');

        renderBoard();

        // Small delay makes the AI feel like a real opponent
        botTimer = setTimeout(() => {
            makeBotMove();
        }, 650);

    } else {

        botThinking = false;
        botThinkingElement.classList.add('hidden');

        renderBoard();
        updateControls();

    }

}

// ==========================================
// FINISH MOVE
// ==========================================

function finishMove(row, col) {

    const winningCells = checkWinner(row, col);

    if (winningCells.length >= 4) {

        highlightWinningCells(winningCells);

        gameOver = true;
        botThinking = false;

        scores[currentPlayer]++;

        updateScores();
        updateControls();

        botThinkingElement.classList.add('hidden');

        playSound(660, 0.2);

        setTimeout(() => playSound(880, 0.3), 180);

        setTimeout(() => {

            const winnerName =
                gameMode === 'bot' && currentPlayer === BOT
                    ? 'AI BOT WINS!'
                    : gameMode === 'bot'
                        ? 'YOU WIN!'
                        : currentPlayer === HUMAN
                            ? 'PLAYER 1 WINS!'
                            : 'PLAYER 2 WINS!';

            showResult(
                winnerName,
                '🏆',
                'Amazing match! Four connected tokens. Congratulations!'
            );

            createConfetti();

        }, 600);

        return true;

    }

    // Draw detection
    if (getAvailableColumns().length === 0) {

        gameOver = true;
        botThinking = false;

        scores.draws++;

        updateScores();
        updateControls();

        botThinkingElement.classList.add('hidden');

        showResult(
            "IT'S A DRAW!",
            '🤝',
            'Great match! Both players played brilliantly.'
        );

        return true;

    }

    return false;

}

// ==========================================
// WINNER DETECTION
// ==========================================

function checkWinner(row, col) {

    const player = board[row][col];

    if (!player) return [];

    const directions = [
        [0, 1],   // Horizontal
        [1, 0],   // Vertical
        [1, 1],   // Diagonal down-right
        [1, -1]   // Diagonal down-left
    ];

    for (const [dr, dc] of directions) {

        const connected = [{ row, col }];

        // Forward direction
        let r = row + dr;
        let c = col + dc;

        while (
            r >= 0 && r < ROWS &&
            c >= 0 && c < COLS &&
            board[r][c] === player
        ) {

            connected.push({ row: r, col: c });

            r += dr;
            c += dc;

        }

        // Backward direction
        r = row - dr;
        c = col - dc;

        while (
            r >= 0 && r < ROWS &&
            c >= 0 && c < COLS &&
            board[r][c] === player
        ) {

            connected.push({ row: r, col: c });

            r -= dr;
            c -= dc;

        }

        if (connected.length >= 4) {
            return connected;
        }

    }

    return [];

}

// ==========================================
// WINNER DETECTION FOR AI SEARCH
// ==========================================

function hasWon(position, player) {

    // Horizontal
    for (let row = 0; row < ROWS; row++) {

        for (let col = 0; col <= COLS - 4; col++) {

            if (
                position[row][col] === player &&
                position[row][col + 1] === player &&
                position[row][col + 2] === player &&
                position[row][col + 3] === player
            ) return true;

        }

    }

    // Vertical
    for (let row = 0; row <= ROWS - 4; row++) {

        for (let col = 0; col < COLS; col++) {

            if (
                position[row][col] === player &&
                position[row + 1][col] === player &&
                position[row + 2][col] === player &&
                position[row + 3][col] === player
            ) return true;

        }

    }

    // Diagonal down-right
    for (let row = 0; row <= ROWS - 4; row++) {

        for (let col = 0; col <= COLS - 4; col++) {

            if (
                position[row][col] === player &&
                position[row + 1][col + 1] === player &&
                position[row + 2][col + 2] === player &&
                position[row + 3][col + 3] === player
            ) return true;

        }

    }

    // Diagonal up-right
    for (let row = 3; row < ROWS; row++) {

        for (let col = 0; col <= COLS - 4; col++) {

            if (
                position[row][col] === player &&
                position[row - 1][col + 1] === player &&
                position[row - 2][col + 2] === player &&
                position[row - 3][col + 3] === player
            ) return true;

        }

    }

    return false;

}

// ==========================================
// HIGHLIGHT WINNING TOKENS
// ==========================================

function highlightWinningCells(cells) {

    const allCells = document.querySelectorAll('.cell');

    cells.forEach(({ row, col }) => {

        const index = row * COLS + col;

        allCells[index].classList.add('winning');

    });

}

// ==========================================
// UPDATE TURN DISPLAY
// ==========================================

function updateTurn() {

    const isRed = currentPlayer === HUMAN;

    turnToken.className =
        'player-symbol ' +
        (isRed ? 'red-symbol' : 'yellow-symbol');

    if (gameMode === 'bot' && !isRed) {

        turnLabel.textContent = 'AI BOT IS PLAYING';
        turnText.textContent = '🤖 YELLOW BOT';

    } else if (isRed) {

        turnLabel.textContent = "PLAYER 1'S TURN";
        turnText.textContent = 'RED PLAYER';

    } else {

        turnLabel.textContent = "PLAYER 2'S TURN";
        turnText.textContent = 'YELLOW PLAYER';

    }

}

// ==========================================
// UPDATE SCOREBOARD
// ==========================================

function updateScores() {

    redScore.textContent = scores.red;
    yellowScore.textContent = scores.yellow;
    drawScore.textContent = scores.draws;

}

// ==========================================
// UPDATE BUTTON STATES
// ==========================================

function updateControls() {

    const undoButton = document.getElementById('undoBtn');

    undoButton.disabled =
        moveHistory.length === 0 ||
        gameOver ||
        botThinking;

}

// ==========================================
// AI BOT - MAIN FUNCTION
// ==========================================

function makeBotMove() {

    if (gameOver || currentPlayer !== BOT) return;

    const available = getAvailableColumns();

    if (available.length === 0) return;

    let selectedColumn;

    if (difficulty === 'easy') {

        selectedColumn = chooseEasyMove();

    } else if (difficulty === 'medium') {

        selectedColumn = chooseSmartMove(3);

    } else {

        selectedColumn = chooseSmartMove(5);

    }

    // Fallback
    if (
        selectedColumn === undefined ||
        !available.includes(selectedColumn)
    ) {

        selectedColumn =
            available[Math.floor(Math.random() * available.length)];

    }

    const row = getAvailableRow(board, selectedColumn);

    if (row === -1) return;

    makeMove(selectedColumn, BOT);

    botThinking = false;
    botThinkingElement.classList.add('hidden');

    renderBoard();

    playSound(500, 0.13);

    if (finishMove(row, selectedColumn)) return;

    currentPlayer = HUMAN;

    updateTurn();
    renderBoard();
    updateControls();

}

// ==========================================
// EASY AI
// ==========================================

function chooseEasyMove() {

    const available = getAvailableColumns();

    // First, take a winning move if available
    const winningMove = findImmediateWinningMove(BOT);

    if (winningMove !== null) {
        return winningMove;
    }

    // Sometimes block the player's immediate win
    const blockMove = findImmediateWinningMove(HUMAN);

    if (blockMove !== null && Math.random() < 0.65) {
        return blockMove;
    }

    // Prefer the center, but make occasional simpler moves
    const centerMoves = [3, 2, 4, 1, 5, 0, 6];

    const goodMoves = centerMoves.filter(col =>
        available.includes(col)
    );

    if (Math.random() < 0.7) {

        return goodMoves[
            Math.floor(Math.random() * Math.min(4, goodMoves.length))
        ];

    }

    return available[
        Math.floor(Math.random() * available.length)
    ];

}

// ==========================================
// FIND IMMEDIATE WINNING MOVE
// ==========================================

function findImmediateWinningMove(player) {

    const available = getAvailableColumns();

    for (const col of available) {

        const row = getAvailableRow(board, col);

        board[row][col] = player;

        const winning = hasWon(board, player);

        board[row][col] = null;

        if (winning) return col;

    }

    return null;

}

// ==========================================
// MEDIUM AND HARD AI
// MINIMAX WITH ALPHA-BETA PRUNING
// ==========================================

function chooseSmartMove(depth) {

    const validColumns = getOrderedColumns();

    let bestScore = -Infinity;
    let bestColumn = validColumns[0];

    let alpha = -Infinity;
    const beta = Infinity;

    for (const col of validColumns) {

        const row = getAvailableRow(board, col);

        board[row][col] = BOT;

        let score;

        if (hasWon(board, BOT)) {

            score = 100000;

        } else if (getAvailableColumns().length === 0) {

            score = 0;

        } else {

            score = minimax(
                depth - 1,
                alpha,
                beta,
                false
            );

        }

        board[row][col] = null;

        if (score > bestScore) {

            bestScore = score;
            bestColumn = col;

        }

        alpha = Math.max(alpha, bestScore);

    }

    return bestColumn;

}

// ==========================================
// ORDER MOVES CENTER FIRST
// ==========================================

function getOrderedColumns() {

    const centerOrder = [3, 2, 4, 1, 5, 0, 6];

    return centerOrder.filter(col =>
        board[0][col] === null
    );

}

// ==========================================
// MINIMAX SEARCH
// ==========================================

function minimax(depth, alpha, beta, maximizingPlayer) {

    const validColumns = getOrderedColumns();

    const botWon = hasWon(board, BOT);
    const humanWon = hasWon(board, HUMAN);

    if (botWon) return 100000 + depth;
    if (humanWon) return -100000 - depth;

    if (validColumns.length === 0) return 0;

    if (depth === 0) {
        return evaluateBoard();
    }

    if (maximizingPlayer) {

        let value = -Infinity;

        for (const col of validColumns) {

            const row = getAvailableRow(board, col);

            board[row][col] = BOT;

            const score = minimax(
                depth - 1,
                alpha,
                beta,
                false
            );

            board[row][col] = null;

            value = Math.max(value, score);
            alpha = Math.max(alpha, value);

            if (alpha >= beta) break;

        }

        return value;

    } else {

        let value = Infinity;

        for (const col of validColumns) {

            const row = getAvailableRow(board, col);

            board[row][col] = HUMAN;

            const score = minimax(
                depth - 1,
                alpha,
                beta,
                true
            );

            board[row][col] = null;

            value = Math.min(value, score);
            beta = Math.min(beta, value);

            if (alpha >= beta) break;

        }

        return value;

    }

}

// ==========================================
// EVALUATE BOARD POSITION
// ==========================================

function evaluateBoard() {

    let score = 0;

    // Center column preference
    for (let row = 0; row < ROWS; row++) {

        if (board[row][3] === BOT) score += 5;
        if (board[row][3] === HUMAN) score -= 5;

    }

    // Evaluate every group of four
    // Horizontal
    for (let row = 0; row < ROWS; row++) {

        for (let col = 0; col <= COLS - 4; col++) {

            const window = [
                board[row][col],
                board[row][col + 1],
                board[row][col + 2],
                board[row][col + 3]
            ];

            score += evaluateWindow(window);

        }

    }

    // Vertical
    for (let row = 0; row <= ROWS - 4; row++) {

        for (let col = 0; col < COLS; col++) {

            const window = [
                board[row][col],
                board[row + 1][col],
                board[row + 2][col],
                board[row + 3][col]
            ];

            score += evaluateWindow(window);

        }

    }

    // Diagonal down-right
    for (let row = 0; row <= ROWS - 4; row++) {

        for (let col = 0; col <= COLS - 4; col++) {

            const window = [
                board[row][col],
                board[row + 1][col + 1],
                board[row + 2][col + 2],
                board[row + 3][col + 3]
            ];

            score += evaluateWindow(window);

        }

    }

    // Diagonal up-right
    for (let row = 3; row < ROWS; row++) {

        for (let col = 0; col <= COLS - 4; col++) {

            const window = [
                board[row][col],
                board[row - 1][col + 1],
                board[row - 2][col + 2],
                board[row - 3][col + 3]
            ];

            score += evaluateWindow(window);

        }

    }

    return score;

}

// ==========================================
// EVALUATE A GROUP OF FOUR
// ==========================================

function evaluateWindow(window) {

    const botCount = window.filter(
        cell => cell === BOT
    ).length;

    const humanCount = window.filter(
        cell => cell === HUMAN
    ).length;

    const emptyCount = window.filter(
        cell => cell === null
    ).length;

    let score = 0;

    if (botCount === 4) score += 1000;
    else if (botCount === 3 && emptyCount === 1) score += 90;
    else if (botCount === 2 && emptyCount === 2) score += 12;

    if (humanCount === 3 && emptyCount === 1) score -= 110;
    else if (humanCount === 2 && emptyCount === 2) score -= 10;

    return score;

}

// ==========================================
// UNDO MOVE
// ==========================================

function undoMove() {

    if (gameOver || botThinking || moveHistory.length === 0) {
        return;
    }

    // In bot mode, undo both the bot and human moves
    const numberOfMoves =
        gameMode === 'bot' && moveHistory.length >= 2 ? 2 : 1;

    for (let i = 0; i < numberOfMoves; i++) {

        const lastMove = moveHistory.pop();

        if (!lastMove) break;

        board[lastMove.row][lastMove.col] = null;

    }

    currentPlayer = HUMAN;

    renderBoard();
    updateTurn();
    updateControls();

    playSound(300, 0.1);

    showToast('↶ Last move undone!');

}

// ==========================================
// RESTART ROUND
// ==========================================

function restartRound() {

    initializeBoard();

    closeModal(confirmModal);

    showToast('Game restarted! Scores are preserved.');

    playSound(400);

}

// ==========================================
// NEW GAME
// ==========================================

function newGame() {

    scores = {
        red: 0,
        yellow: 0,
        draws: 0
    };

    updateScores();

    initializeBoard();

    closeModal(resultModal);
    closeModal(confirmModal);

    showToast('New game started!');

}

// ==========================================
// SHOW RESULT
// ==========================================

function showResult(title, icon, message) {

    document.getElementById('resultTitle').textContent = title;

    document.getElementById('resultIcon').textContent = icon;

    document.getElementById('resultMessage').textContent = message;

    openModal(resultModal);

}

// ==========================================
// MODAL FUNCTIONS
// ==========================================

function openModal(modal) {
    modal.classList.add('active');
}

function closeModal(modal) {
    modal.classList.remove('active');
}

// ==========================================
// TOAST MESSAGE
// ==========================================

function showToast(message) {

    toast.textContent = message;

    toast.classList.add('show');

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove('show');
    }, 2200);

}

// ==========================================
// START GAME
// ==========================================

function startGame() {

    clearTimeout(botTimer);

    closeModal(rulesModal);
    closeModal(resultModal);
    closeModal(confirmModal);

    homeScreen.classList.add('hidden');
    gameScreen.classList.remove('hidden');

    // Set player labels
    document.getElementById('redPlayerLabel').textContent =
        'PLAYER 1';

    document.getElementById('yellowPlayerLabel').textContent =
        gameMode === 'bot' ? 'AI BOT' : 'PLAYER 2';

    document.getElementById('gameModeText').textContent =
        gameMode === 'bot'
            ? `Single Player • ${difficulty.toUpperCase()} AI`
            : 'Two Players • Challenge your friend!';

    initializeBoard();

    playSound(500, 0.15);

}

// ==========================================
// GO HOME
// ==========================================

function goHome() {

    clearTimeout(botTimer);

    botThinking = false;
    gameOver = true;

    botThinkingElement.classList.add('hidden');

    gameScreen.classList.add('hidden');
    homeScreen.classList.remove('hidden');

    closeModal(resultModal);
    closeModal(confirmModal);
    closeModal(rulesModal);

    playSound(350);

}

// ==========================================
// CONFETTI CELEBRATION
// ==========================================

function createConfetti() {

    const colors = [
        '#ff426d',
        '#ffdc42',
        '#29d9ff',
        '#9b5cff',
        '#ffffff'
    ];

    for (let i = 0; i < 90; i++) {

        const piece = document.createElement('div');

        piece.style.position = 'fixed';
        piece.style.left = Math.random() * 100 + 'vw';
        piece.style.top = '-15px';

        piece.style.width = '8px';
        piece.style.height = '12px';

        piece.style.background =
            colors[Math.floor(Math.random() * colors.length)];

        piece.style.borderRadius = '2px';
        piece.style.zIndex = '40';
        piece.style.pointerEvents = 'none';

        document.body.appendChild(piece);

        const duration = 1800 + Math.random() * 1800;

        const animation = piece.animate(
            [
                {
                    transform: 'translateY(0) rotate(0deg)',
                    opacity: 1
                },
                {
                    transform: `translate(${Math.random() * 160 - 80}px, 105vh) rotate(${Math.random() * 900}deg)`,
                    opacity: 0.1
                }
            ],
            {
                duration,
                easing: 'ease-in',
                fill: 'forwards'
            }
        );

        animation.onfinish = () => piece.remove();

    }

}

// ==========================================
// EVENT LISTENERS
// ==========================================

startBtn.addEventListener('click', startGame);

document.getElementById('rulesBtn').addEventListener('click', () => {
    openModal(rulesModal);
});

document.getElementById('closeRules').addEventListener('click', () => {
    closeModal(rulesModal);
});

document.getElementById('modalStart').addEventListener('click', startGame);

document.getElementById('undoBtn').addEventListener('click', undoMove);

document.getElementById('restartBtn').addEventListener('click', () => {

    if (moveHistory.length === 0) {
        showToast('No moves to restart!');
        return;
    }

    openModal(confirmModal);

});

document.getElementById('confirmRestart').addEventListener(
    'click',
    restartRound
);

document.getElementById('cancelRestart').addEventListener(
    'click',
    () => closeModal(confirmModal)
);

document.getElementById('newGameBtn').addEventListener(
    'click',
    newGame
);

document.getElementById('homeBtn').addEventListener('click', goHome);

document.getElementById('brandHome').addEventListener('click', event => {
    event.preventDefault();
    goHome();
});

document.getElementById('playAgainBtn').addEventListener('click', () => {

    closeModal(resultModal);
    initializeBoard();

    playSound(500);

});

document.getElementById('resultHomeBtn').addEventListener(
    'click',
    goHome
);

// SOUND CONTROL
soundBtn.addEventListener('click', () => {

    soundEnabled = !soundEnabled;

    soundBtn.textContent = soundEnabled ? '🔊' : '🔇';

    soundBtn.setAttribute(
        'aria-label',
        soundEnabled ? 'Turn sound off' : 'Turn sound on'
    );

    if (soundEnabled) playSound(500);

    showToast(
        soundEnabled ? 'Sound enabled 🔊' : 'Sound muted 🔇'
    );

});

// CLOSE MODALS BY CLICKING OUTSIDE
[rulesModal, confirmModal].forEach(modal => {

    modal.addEventListener('click', event => {

        if (event.target === modal) {
            closeModal(modal);
        }

    });

});

// ==========================================
// INITIAL SETUP
// ==========================================

updateScores();
initializeBoard();

console.log('Connect Four with AI Bot loaded successfully! 🤖');

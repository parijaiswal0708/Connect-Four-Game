const ROWS = 6;
const COLS = 7;
let board = [];
let currentPlayer = 'red';
let gameOver = false;
let moveHistory = [];
let scores = {
    red: 0,
    yellow: 0,
    draws: 0
};

let soundEnabled = true;
let audioContext = null;

// HTML ELEMENTS
const homeScreen = document.getElementById('homeScreen');
const gameScreen = document.getElementById('gameScreen');
const gameBoard = document.getElementById('gameBoard');

const startBtn = document.getElementById('startBtn');
const rulesBtn = document.getElementById('rulesBtn');
const soundBtn = document.getElementById('soundBtn');

const turnToken = document.getElementById('turnToken');
const turnLabel = document.getElementById('turnLabel');
const turnText = document.getElementById('turnText');

const redScore = document.getElementById('redScore');
const yellowScore = document.getElementById('yellowScore');
const drawScore = document.getElementById('drawScore');

const rulesModal = document.getElementById('rulesModal');
const resultModal = document.getElementById('resultModal');
const confirmModal = document.getElementById('confirmModal');

const toast = document.getElementById('toast');

// AUDIO
function playSound(frequency = 400, duration = 0.12, type = 'sine') {
    if (!soundEnabled) return;

    try {
        const AudioContextClass =
            window.AudioContext || window.webkitAudioContext;

        if (!AudioContextClass) return;

        if (!audioContext) {
            audioContext = new AudioContextClass();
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

        gain.gain.setValueAtTime(0.12, audioContext.currentTime);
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

// INITIALIZE BOARD
function initializeBoard() {
    board = Array.from(
        { length: ROWS },
        () => Array(COLS).fill(null)
    );

    moveHistory = [];
    currentPlayer = 'red';
    gameOver = false;

    renderBoard();
    updateTurn();
    updateControls();
}

// CREATE BOARD CELLS
function renderBoard() {
    gameBoard.innerHTML = '';

    for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {

            const cell = document.createElement('button');

            cell.type = 'button';
            cell.className = 'cell';
            cell.dataset.row = row;
            cell.dataset.col = col;

            cell.setAttribute(
                'aria-label',
                `Row ${row + 1}, column ${col + 1}, ${
                    board[row][col] || 'empty'
                }`
            );

            if (board[row][col]) {
                cell.classList.add('filled', board[row][col]);
            }

            cell.addEventListener('click', () => {
                dropToken(col);
            });

            gameBoard.appendChild(cell);
        }
    }
}

// DROP TOKEN
function dropToken(col) {
    if (gameOver) return;

    // Find the lowest empty position
    let row = -1;

    for (let r = ROWS - 1; r >= 0; r--) {
        if (board[r][col] === null) {
            row = r;
            break;
        }
    }
    if (row === -1) {
        showToast('⚠️ This column is full!');
        playSound(180, 0.12, 'square');
        return;
    }

    // Save move for undo
    moveHistory.push({
        row,
        col,
        player: currentPlayer
    });
    board[row][col] = currentPlayer;
    renderBoard();
    playSound(420, 0.13, 'sine');

    // Check winner
    const winningCells = checkWinner(row, col);

    if (winningCells.length > 0) {
        highlightWinningCells(winningCells);

        scores[currentPlayer]++;
        updateScores();

        gameOver = true;
        updateControls();

        playSound(660, 0.2);
        setTimeout(() => playSound(880, 0.3), 180);

        setTimeout(() => {
            showResult(
                currentPlayer === 'red' ? 'RED PLAYER WINS!' : 'YELLOW PLAYER WINS!',
                '🏆',
                'Amazing! You connected four tokens. Congratulations!'
            );
            createConfetti();
        }, 600);

        return;
    }

    // Check draw
    const isDraw = board.every(row => row.every(cell => cell !== null));

    if (isDraw) {
        gameOver = true;
        scores.draws++;

        updateScores();
        updateControls();

        showResult(
            "IT'S A DRAW!",
            '🤝',
            'Great match! Both players played brilliantly.'
        );

        return;
    }

    // Switch player
    currentPlayer = currentPlayer === 'red' ? 'yellow' : 'red';

    updateTurn();
    updateControls();
}

// WINNER DETECTION
function checkWinner(row, col) {
    const player = board[row][col];

    const directions = [
        [0, 1],   // Horizontal
        [1, 0],   // Vertical
        [1, 1],   // Diagonal down-right
        [1, -1]   // Diagonal down-left
    ];

    for (const [dr, dc] of directions) {

        let connected = [{ row, col }];

        // Check forward direction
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

        // Check backward direction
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

// HIGHLIGHT WINNING TOKENS
function highlightWinningCells(cells) {
    const allCells = document.querySelectorAll('.cell');

    cells.forEach(({ row, col }) => {
        const index = row * COLS + col;
        allCells[index].classList.add('winning');
    });
}

// UPDATE TURN
function updateTurn() {
    const isRed = currentPlayer === 'red';

    turnToken.className =
        'player-symbol ' + (isRed ? 'red-symbol' : 'yellow-symbol');

    turnLabel.textContent = isRed
        ? "PLAYER 1'S TURN"
        : "PLAYER 2'S TURN";

    turnText.textContent = isRed
        ? 'RED PLAYER'
        : 'YELLOW PLAYER';
}

// UPDATE SCORES
function updateScores() {
    redScore.textContent = scores.red;
    yellowScore.textContent = scores.yellow;
    drawScore.textContent = scores.draws;
}

// UPDATE BUTTON STATES
function updateControls() {
    document.getElementById('undoBtn').disabled =
        moveHistory.length === 0 || gameOver;
}

// UNDO MOVE
function undoMove() {
    if (gameOver || moveHistory.length === 0) {
        showToast('No move available to undo!');
        return;
    }

    const lastMove = moveHistory.pop();

    board[lastMove.row][lastMove.col] = null;
    currentPlayer = lastMove.player;

    renderBoard();
    updateTurn();
    updateControls();

    playSound(300, 0.1);
    showToast('↶ Last move undone!');
}

// RESTART ROUND
function restartRound() {
    initializeBoard();
    closeModal(confirmModal);
    showToast('Game restarted! Scores are محفوظ.');
    playSound(400);
}

// NEW GAME - RESET SCORES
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

// SHOW RESULT
function showResult(title, icon, message) {
    document.getElementById('resultTitle').textContent = title;
    document.getElementById('resultIcon').textContent = icon;
    document.getElementById('resultMessage').textContent = message;

    openModal(resultModal);
}

// MODAL FUNCTIONS
function openModal(modal) {
    modal.classList.add('active');
}

function closeModal(modal) {
    modal.classList.remove('active');
}

// TOAST MESSAGE
let toastTimer;

function showToast(message) {
    toast.textContent = message;
    toast.classList.add('show');

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove('show');
    }, 2200);
}

// START GAME
function startGame() {
    closeModal(rulesModal);
    closeModal(resultModal);

    homeScreen.classList.add('hidden');
    gameScreen.classList.remove('hidden');

    initializeBoard();
    playSound(500, 0.15);
}

// GO HOME
function goHome() {
    gameScreen.classList.add('hidden');
    homeScreen.classList.remove('hidden');

    closeModal(resultModal);
    closeModal(confirmModal);
    playSound(350);
}

// CONFETTI EFFECT
function createConfetti() {
    const colors = ['#ff426d', '#ffdc42', '#29d9ff', '#9b5cff', '#ffffff'];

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

        const animation = piece.animate([
            {
                transform: 'translateY(0) rotate(0deg)',
                opacity: 1
            },
            {
                transform: `translate(${Math.random() * 160 - 80}px, 105vh) rotate(${Math.random() * 900}deg)`,
                opacity: 0.1
            }
        ], {
            duration,
            easing: 'ease-in',
            fill: 'forwards'
        });

        animation.onfinish = () => piece.remove();
    }
}

// BUTTON EVENT LISTENERS

startBtn.addEventListener('click', startGame);

rulesBtn.addEventListener('click', () => {
    openModal(rulesModal);
});

document.getElementById('closeRules').addEventListener('click', () => {
    closeModal(rulesModal);
});

document.getElementById('modalStart').addEventListener('click', startGame);

document.getElementById('undoBtn').addEventListener('click', undoMove);

document.getElementById('restartBtn').addEventListener('click', () => {
    if (gameOver && moveHistory.length === 0) return;
    openModal(confirmModal);
});

document.getElementById('confirmRestart').addEventListener('click', restartRound);

document.getElementById('cancelRestart').addEventListener('click', () => {
    closeModal(confirmModal);
});

document.getElementById('newGameBtn').addEventListener('click', () => {
    newGame();
});

document.getElementById('homeBtn').addEventListener('click', goHome);

document.getElementById('brandHome').addEventListener('click', (event) => {
    event.preventDefault();
    goHome();
});

document.getElementById('playAgainBtn').addEventListener('click', () => {
    closeModal(resultModal);
    initializeBoard();
    playSound(500);
});

document.getElementById('resultHomeBtn').addEventListener('click', goHome);

// SOUND TOGGLE
soundBtn.addEventListener('click', () => {
    soundEnabled = !soundEnabled;

    soundBtn.textContent = soundEnabled ? '🔊' : '🔇';
    soundBtn.setAttribute(
        'aria-label',
        soundEnabled ? 'Turn sound off' : 'Turn sound on'
    );

    if (soundEnabled) playSound(500);
    showToast(soundEnabled ? 'Sound enabled 🔊' : 'Sound muted 🔇');
});
[rulesModal, confirmModal].forEach(modal => {
    modal.addEventListener('click', event => {
        if (event.target === modal) {
            closeModal(modal);
        }
    });
});
updateScores();
initializeBoard();
console.log('🎮 Connect Four Game Loaded Successfully!');
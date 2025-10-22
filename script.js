(function() {
    'use strict';

    // Game constants
    const GRID_SIZE = 20;
    const CANVAS_SIZE = 400;
    const INITIAL_SPEED = 150;
    const SPEED_INCREMENT = 10;
    const POINTS_PER_FOOD = 10;
    const LEVEL_UP_THRESHOLD = 5;

    // Game state
    let gameState = {
        snake: [{ x: 10, y: 10 }],
        direction: { x: 0, y: 0 },
        nextDirection: { x: 0, y: 0 },
        food: { x: 15, y: 15 },
        score: 0,
        highScore: 0,
        level: 1,
        speed: INITIAL_SPEED,
        isPaused: false,
        isGameOver: false,
        isMuted: false,
        isMinimalTheme: false,
        lastTime: 0,
        accumulator: 0
    };

    // DOM elements
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    const currentScoreEl = document.getElementById('currentScore');
    const highScoreEl = document.getElementById('highScore');
    const currentLevelEl = document.getElementById('currentLevel');
    const finalScoreEl = document.getElementById('finalScore');

    // Overlays
    const startOverlay = document.getElementById('startOverlay');
    const pauseOverlay = document.getElementById('pauseOverlay');
    const gameOverOverlay = document.getElementById('gameOverOverlay');

    // Buttons
    const startBtn = document.getElementById('startBtn');
    const resumeBtn = document.getElementById('resumeBtn');
    const restartBtn = document.getElementById('restartBtn');
    const pauseBtn = document.getElementById('pauseBtn');
    const resetBtn = document.getElementById('resetBtn');
    const themeBtn = document.getElementById('themeBtn');
    const muteBtn = document.getElementById('muteBtn');

    // Mobile controls
    const upBtn = document.getElementById('upBtn');
    const downBtn = document.getElementById('downBtn');
    const leftBtn = document.getElementById('leftBtn');
    const rightBtn = document.getElementById('rightBtn');

    // Touch controls
    let touchStartX = 0;
    let touchStartY = 0;

    // Sound effects
    const sounds = {
        eat: createSound(200, 0.1, 'sine'),
        crash: createSound(100, 0.3, 'sawtooth')
    };

    function createSound(frequency, duration, type) {
        return function() {
            if (gameState.isMuted) return;
            
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            oscillator.frequency.value = frequency;
            oscillator.type = type;
            
            gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);
            
            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + duration);
        };
    }

    function init() {
        loadHighScore();
        setupEventListeners();
        updateUI();
        showOverlay('start');
        gameLoop();
    }

    function setupEventListeners() {
        // Keyboard controls
        document.addEventListener('keydown', handleKeyPress);
        
        // Button controls
        startBtn.addEventListener('click', startGame);
        resumeBtn.addEventListener('click', togglePause);
        restartBtn.addEventListener('click', resetGame);
        pauseBtn.addEventListener('click', togglePause);
        resetBtn.addEventListener('click', resetGame);
        themeBtn.addEventListener('click', toggleTheme);
        muteBtn.addEventListener('click', toggleMute);

        // Mobile controls
        upBtn.addEventListener('click', () => changeDirection(0, -1));
        downBtn.addEventListener('click', () => changeDirection(0, 1));
        leftBtn.addEventListener('click', () => changeDirection(-1, 0));
        rightBtn.addEventListener('click', () => changeDirection(1, 0));

        // Touch controls
        canvas.addEventListener('touchstart', handleTouchStart, { passive: false });
        canvas.addEventListener('touchend', handleTouchEnd, { passive: false });
        
        // Prevent scrolling on touch
        document.addEventListener('touchmove', (e) => {
            if (e.target === canvas) {
                e.preventDefault();
            }
        }, { passive: false });
    }

    function handleKeyPress(e) {
        switch(e.code) {
            case 'ArrowUp':
            case 'KeyW':
                e.preventDefault();
                changeDirection(0, -1);
                break;
            case 'ArrowDown':
            case 'KeyS':
                e.preventDefault();
                changeDirection(0, 1);
                break;
            case 'ArrowLeft':
            case 'KeyA':
                e.preventDefault();
                changeDirection(-1, 0);
                break;
            case 'ArrowRight':
            case 'KeyD':
                e.preventDefault();
                changeDirection(1, 0);
                break;
            case 'Space':
                e.preventDefault();
                if (gameState.isGameOver) {
                    resetGame();
                } else if (!gameState.direction.x && !gameState.direction.y) {
                    startGame();
                } else {
                    togglePause();
                }
                break;
            case 'KeyP':
                e.preventDefault();
                togglePause();
                break;
            case 'KeyR':
                e.preventDefault();
                resetGame();
                break;
            case 'KeyT':
                e.preventDefault();
                toggleTheme();
                break;
            case 'KeyM':
                e.preventDefault();
                toggleMute();
                break;
        }
    }

    function handleTouchStart(e) {
        e.preventDefault();
        const touch = e.touches[0];
        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
    }

    function handleTouchEnd(e) {
        e.preventDefault();
        const touch = e.changedTouches[0];
        const deltaX = touch.clientX - touchStartX;
        const deltaY = touch.clientY - touchStartY;
        const minSwipeDistance = 30;

        if (Math.abs(deltaX) > Math.abs(deltaY)) {
            // Horizontal swipe
            if (Math.abs(deltaX) > minSwipeDistance) {
                changeDirection(deltaX > 0 ? 1 : -1, 0);
            }
        } else {
            // Vertical swipe
            if (Math.abs(deltaY) > minSwipeDistance) {
                changeDirection(0, deltaY > 0 ? 1 : -1);
            }
        }
    }

    function changeDirection(x, y) {
        // Prevent 180-degree turns
        if (gameState.direction.x === -x && gameState.direction.y === -y) {
            return;
        }
        gameState.nextDirection = { x, y };
    }

    function startGame() {
        if (gameState.isGameOver) {
            resetGame();
        }
        gameState.direction = gameState.nextDirection;
        hideOverlays();
        gameState.isPaused = false;
        gameState.isGameOver = false;
    }

    function togglePause() {
        if (gameState.isGameOver) return;
        
        gameState.isPaused = !gameState.isPaused;
        if (gameState.isPaused) {
            showOverlay('pause');
        } else {
            hideOverlays();
        }
    }

    function resetGame() {
        gameState.snake = [{ x: 10, y: 10 }];
        gameState.direction = { x: 0, y: 0 };
        gameState.nextDirection = { x: 0, y: 0 };
        gameState.score = 0;
        gameState.level = 1;
        gameState.speed = INITIAL_SPEED;
        gameState.isPaused = false;
        gameState.isGameOver = false;
        spawnFood();
        updateUI();
        showOverlay('start');
    }

    function gameOver() {
        gameState.isGameOver = true;
        gameState.isPaused = true;
        sounds.crash();
        
        if (gameState.score > gameState.highScore) {
            gameState.highScore = gameState.score;
            saveHighScore();
        }
        
        finalScoreEl.textContent = gameState.score;
        updateUI();
        showOverlay('gameOver');
    }

    function spawnFood() {
        let newFood;
        do {
            newFood = {
                x: Math.floor(Math.random() * GRID_SIZE),
                y: Math.floor(Math.random() * GRID_SIZE)
            };
        } while (gameState.snake.some(segment => segment.x === newFood.x && segment.y === newFood.y));
        
        gameState.food = newFood;
    }

    function update(deltaTime) {
        if (gameState.isPaused || gameState.isGameOver) return;

        gameState.accumulator += deltaTime;
        
        if (gameState.accumulator >= gameState.speed) {
            gameState.accumulator = 0;
            
            // Update direction
            gameState.direction = { ...gameState.nextDirection };
            
            if (gameState.direction.x === 0 && gameState.direction.y === 0) return;

            // Move snake
            const head = { ...gameState.snake[0] };
            head.x += gameState.direction.x;
            head.y += gameState.direction.y;

            // Check collisions
            if (head.x < 0 || head.x >= GRID_SIZE || head.y < 0 || head.y >= GRID_SIZE) {
                gameOver();
                return;
            }

            if (gameState.snake.some(segment => segment.x === head.x && segment.y === head.y)) {
                gameOver();
                return;
            }

            gameState.snake.unshift(head);

            // Check food collision
            if (head.x === gameState.food.x && head.y === gameState.food.y) {
                gameState.score += POINTS_PER_FOOD;
                sounds.eat();
                spawnFood();
                
                // Level up
                if (gameState.score % (LEVEL_UP_THRESHOLD * POINTS_PER_FOOD) === 0) {
                    gameState.level++;
                    gameState.speed = Math.max(50, gameState.speed - SPEED_INCREMENT);
                }
                
                updateUI();
            } else {
                gameState.snake.pop();
            }
        }
    }

    function render() {
        // Clear canvas
        ctx.fillStyle = '#0b0f19';
        ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

        // Draw grid
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 1;
        for (let i = 0; i <= GRID_SIZE; i++) {
            const pos = (i * CANVAS_SIZE) / GRID_SIZE;
            ctx.beginPath();
            ctx.moveTo(pos, 0);
            ctx.lineTo(pos, CANVAS_SIZE);
            ctx.stroke();
            
            ctx.beginPath();
            ctx.moveTo(0, pos);
            ctx.lineTo(CANVAS_SIZE, pos);
            ctx.stroke();
        }

        // Draw food
        const cellSize = CANVAS_SIZE / GRID_SIZE;
        const foodX = gameState.food.x * cellSize;
        const foodY = gameState.food.y * cellSize;
        
        ctx.fillStyle = '#ff3d81';
        ctx.shadowColor = '#ff3d81';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(foodX + cellSize/2, foodY + cellSize/2, cellSize/3, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Draw snake
        gameState.snake.forEach((segment, index) => {
            const x = segment.x * cellSize;
            const y = segment.y * cellSize;
            
            if (index === 0) {
                // Head
                ctx.fillStyle = '#00e5ff';
                ctx.shadowColor = '#00e5ff';
                ctx.shadowBlur = 15;
            } else {
                // Body
                const alpha = 1 - (index / gameState.snake.length) * 0.5;
                ctx.fillStyle = `rgba(0, 229, 255, ${alpha})`;
                ctx.shadowColor = 'rgba(0, 229, 255, 0.3)';
                ctx.shadowBlur = 5;
            }
            
            ctx.fillRect(x + 2, y + 2, cellSize - 4, cellSize - 4);
        });
        ctx.shadowBlur = 0;
    }

    function gameLoop(currentTime = 0) {
        const deltaTime = currentTime - gameState.lastTime;
        gameState.lastTime = currentTime;

        update(deltaTime);
        render();

        requestAnimationFrame(gameLoop);
    }

    function showOverlay(type) {
        hideOverlays();
        switch(type) {
            case 'start':
                startOverlay.classList.add('active');
                break;
            case 'pause':
                pauseOverlay.classList.add('active');
                break;
            case 'gameOver':
                gameOverOverlay.classList.add('active');
                break;
        }
    }

    function hideOverlays() {
        startOverlay.classList.remove('active');
        pauseOverlay.classList.remove('active');
        gameOverOverlay.classList.remove('active');
    }

    function updateUI() {
        currentScoreEl.textContent = gameState.score;
        highScoreEl.textContent = gameState.highScore;
        currentLevelEl.textContent = gameState.level;
        
        pauseBtn.textContent = gameState.isPaused ? 'Continuar' : 'Pausa';
        muteBtn.textContent = gameState.isMuted ? 'Unmute' : 'Mute';
        themeBtn.textContent = gameState.isMinimalTheme ? 'Neón' : 'Minimal';
    }

    function toggleTheme() {
        gameState.isMinimalTheme = !gameState.isMinimalTheme;
        document.body.classList.toggle('minimal-theme', gameState.isMinimalTheme);
        updateUI();
    }

    function toggleMute() {
        gameState.isMuted = !gameState.isMuted;
        updateUI();
    }

    function saveHighScore() {
        localStorage.setItem('snakeHighScore', gameState.highScore.toString());
    }

    function loadHighScore() {
        const saved = localStorage.getItem('snakeHighScore');
        if (saved) {
            gameState.highScore = parseInt(saved, 10);
        }
    }

    // Initialize game when DOM is loaded
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();


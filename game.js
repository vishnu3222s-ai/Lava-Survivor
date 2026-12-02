const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreDisplay = document.getElementById("score");
const timerDisplay = document.getElementById("timer");
const levelDisplay = document.getElementById("level");

const overlay = document.getElementById("gameOverlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayMessage = document.getElementById("overlayMessage");
const startBtn = document.getElementById("startBtn");

let gameRunning = false;
let gameStarted = false;
let score = 0;
let time = 0;
let level = 1;
let lavaHeight = 35;
let lavaSpeed = 0.13;
let animationId;
let lastTime = 0;
let timerInterval;

const keys = {
    left: false,
    right: false
};

const player = {
    x: 100,
    y: 400,
    width: 32,
    height: 42,
    speed: 5,
    velocityY: 0,
    gravity: 0.55,
    jumpPower: -12,
    grounded: false
};

let platforms = [];
let blockers = [];

function createPlatforms() {
    platforms = [
        {x: 0, y: 510, width: 900, height: 40},
        {x: 100, y: 420, width: 150, height: 15},
        {x: 320, y: 350, width: 140, height: 15},
        {x: 550, y: 280, width: 150, height: 15},
        {x: 330, y: 210, width: 130, height: 15},
        {x: 650, y: 140, width: 150, height: 15}
    ];

    blockers = level === 2 ? [
        {x: 250, y: 385, width: 35, height: 35, speed: 2, min: 200, max: 450, direction: 1},
        {x: 600, y: 245, width: 35, height: 35, speed: 2.5, min: 500, max: 750, direction: 1}
    ] : [];
}

function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, 550);
    gradient.addColorStop(0, "#11152d");
    gradient.addColorStop(1, "#34213a");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 900, 550);

    for (let i = 0; i < 35; i++) {
        ctx.fillStyle = "#ffffff";
        ctx.globalAlpha = 0.35;
        ctx.fillRect((i * 137) % 900, (i * 79) % 500, 2, 2);
    }

    ctx.globalAlpha = 1;
}

function drawPlatforms() {
    platforms.forEach(platform => {
        ctx.fillStyle = "#62677d";
        ctx.fillRect(
            platform.x,
            platform.y,
            platform.width,
            platform.height
        );

        ctx.fillStyle = "#a9b3c9";
        ctx.fillRect(
            platform.x,
            platform.y,
            platform.width,
            5
        );
    });
}

function drawPlayer() {
    ctx.fillStyle = "#28d7ff";
    ctx.fillRect(player.x, player.y, player.width, player.height);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(player.x + 19, player.y + 9, 6, 6);

    ctx.fillStyle = "#111111";
    ctx.fillRect(player.x + 21, player.y + 11, 3, 3);

    ctx.fillStyle = "#155a9b";
    ctx.fillRect(player.x + 4, player.y + 30, 24, 12);
}

function drawLava() {
    const lavaY = canvas.height - lavaHeight;

    ctx.fillStyle = "#ff3900";
    ctx.fillRect(0, lavaY, 900, lavaHeight);

    ctx.fillStyle = "#ff9a00";

    for (let i = 0; i < 900; i += 40) {
        const wave = Math.sin(i * 0.04 + time * 0.1) * 5;

        ctx.fillRect(
            i,
            lavaY + wave,
            35,
            8
        );
    }
}

function drawBlockers() {
    blockers.forEach(blocker => {
        ctx.fillStyle = "#ff3333";
        ctx.fillRect(
            blocker.x,
            blocker.y,
            blocker.width,
            blocker.height
        );
    });
}

function updatePlayer() {
    if (keys.left) player.x -= player.speed;
    if (keys.right) player.x += player.speed;

    player.x = Math.max(0, Math.min(900 - player.width, player.x));

    player.velocityY += player.gravity;
    player.y += player.velocityY;

    player.grounded = false;

    platforms.forEach(platform => {
        const wasAbove =
            player.y + player.height - player.velocityY <= platform.y;

        if (
            wasAbove &&
            player.x + player.width > platform.x &&
            player.x < platform.x + platform.width &&
            player.y + player.height >= platform.y &&
            player.y + player.height <= platform.y + 20 &&
            player.velocityY >= 0
        ) {
            player.y = platform.y - player.height;
            player.velocityY = 0;
            player.grounded = true;
        }
    });

    if (player.y > canvas.height + 50) {
        endGame(false);
    }
}

function updateBlockers() {
    blockers.forEach(blocker => {
        blocker.x += blocker.speed * blocker.direction;

        if (blocker.x > blocker.max || blocker.x < blocker.min) {
            blocker.direction *= -1;
        }

        if (
            player.x < blocker.x + blocker.width &&
            player.x + player.width > blocker.x &&
            player.y < blocker.y + blocker.height &&
            player.y + player.height > blocker.y
        ) {
            endGame(false);
        }
    });
}

function jump() {
    if (gameRunning && player.grounded) {
        player.velocityY = player.jumpPower;
        player.grounded = false;
    }
}

function updateLava(deltaTime) {
    lavaHeight += lavaSpeed * deltaTime / 16.67;

    const lavaY = canvas.height - lavaHeight;

    if (player.y + player.height >= lavaY) {
        endGame(false);
    }
}

function updateLevel() {
    if (time >= 30 && level === 1) {
        level = 2;
        levelDisplay.textContent = level;
        lavaSpeed = 0.22;
        createPlatforms();
    }

    if (time >= 65) {
        endGame(true);
    }
}

function draw() {
    drawBackground();
    drawPlatforms();
    drawBlockers();
    drawPlayer();
    drawLava();
}

function gameLoop(timestamp) {
    if (!gameRunning) return;

    const deltaTime = lastTime
        ? Math.min(timestamp - lastTime, 50)
        : 16.67;

    lastTime = timestamp;

    updatePlayer();
    updateBlockers();
    updateLava(deltaTime);
    updateLevel();

    score = Math.floor(time * 10);
    scoreDisplay.textContent = score;

    draw();

    if (gameRunning) {
        animationId = requestAnimationFrame(gameLoop);
    }
}

function startGame() {
    cancelAnimationFrame(animationId);
    clearInterval(timerInterval);

    score = 0;
    time = 0;
    level = 1;
    lavaHeight = 35;
    lavaSpeed = 0.13;

    player.x = 100;
    player.y = 350;
    player.velocityY = 0;
    player.grounded = false;

    keys.left = false;
    keys.right = false;

    scoreDisplay.textContent = 0;
    timerDisplay.textContent = 0;
    levelDisplay.textContent = 1;

    createPlatforms();

    gameRunning = true;
    gameStarted = true;
    lastTime = 0;

    overlay.style.display = "none";

    timerInterval = setInterval(() => {
        if (!gameRunning) return;

        time++;
        timerDisplay.textContent = time;
    }, 1000);

    draw();
    animationId = requestAnimationFrame(gameLoop);
}

function endGame(won) {
    if (!gameRunning) return;

    gameRunning = false;
    clearInterval(timerInterval);
    cancelAnimationFrame(animationId);

    overlay.style.display = "flex";

    if (won) {
        overlayTitle.textContent = "🏆 YOU WIN!";
        overlayMessage.textContent =
            "Amazing! You survived both levels!";
    } else {
        overlayTitle.textContent = "🔥 GAME OVER";
        overlayMessage.textContent =
            "The lava caught you! Try again.";
    }

    startBtn.textContent = "PLAY AGAIN";
}

document.addEventListener("keydown", event => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", " "].includes(event.key)) {
        event.preventDefault();
    }

    if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") {
        keys.left = true;
    }

    if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") {
        keys.right = true;
    }

    if (
        event.key === " " ||
        event.key === "ArrowUp" ||
        event.key.toLowerCase() === "w"
    ) {
        jump();
    }
});

document.addEventListener("keyup", event => {
    if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") {
        keys.left = false;
    }

    if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") {
        keys.right = false;
    }
});

function setupTouchButton(id, key) {
    const button = document.getElementById(id);

    button.addEventListener("pointerdown", event => {
        event.preventDefault();

        if (key === "jump") {
            jump();
        } else {
            keys[key] = true;
        }
    });

    ["pointerup", "pointerleave", "pointercancel"].forEach(type => {
        button.addEventListener(type, () => {
            if (key !== "jump") {
                keys[key] = false;
            }
        });
    });
}

setupTouchButton("leftBtn", "left");
setupTouchButton("rightBtn", "right");
setupTouchButton("jumpBtn", "jump");

startBtn.addEventListener("click", startGame);

document.getElementById("restartBtn")
    .addEventListener("click", startGame);

draw();
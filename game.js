const GameState = Object.freeze({
  START: "START",
  LEVEL_1: "LEVEL_1",
  LEVEL_2: "LEVEL_2",
  WIN: "WIN",
  LOSE: "LOSE",
});

const transitions = {
  [GameState.START]: [GameState.LEVEL_1],
  [GameState.LEVEL_1]: [GameState.LEVEL_2, GameState.WIN, GameState.LOSE, GameState.START],
  [GameState.LEVEL_2]: [GameState.WIN, GameState.LOSE, GameState.START],
  [GameState.WIN]: [GameState.START],
  [GameState.LOSE]: [GameState.START],
};

const canvas = document.querySelector(".game-canvas");
const context = canvas.getContext("2d");

if (!context) {
  throw new Error("Unable to initialize the game canvas.");
}

const player = {
  position: { x: 166, y: 520 },
  size: { width: 28, height: 44 },
  velocity: { x: 0, y: 0 },
  grounded: true,
  airborne: false,
};

const level1LavaRiseSpeed = 2;
const level2LavaRiseSpeed = 14;
const level2Duration = 25;
const level1JumpSpeed = 420;
const level2JumpSpeed = 370;
const lava = {
  initialSurfaceY: canvas.height - 20,
  surfaceY: canvas.height - 20,
  riseSpeed: level1LavaRiseSpeed,
  elapsed: 0,
};

const heldKeys = new Set();
const movementKeys = new Set(["KeyA", "KeyD", "ArrowLeft", "ArrowRight"]);
const jumpKeys = new Set(["KeyW", "ArrowUp", "Space"]);
const moveSpeed = 220;
const gravity = 1100;
const terminalVelocity = 700;
const groundY = canvas.height - 76;
const PlatformType = Object.freeze({
  STATIC: "static",
  ONE_WAY: "one-way",
  GOAL: "goal",
});
const level1Platforms = [
  { id: "ground", type: PlatformType.STATIC, x: 56, y: groundY, width: 248, height: 12 },
  { id: "ledge-1", type: PlatformType.ONE_WAY, x: 64, y: 508, width: 150, height: 10 },
  { id: "ledge-2", type: PlatformType.ONE_WAY, x: 146, y: 452, width: 150, height: 10 },
  { id: "ledge-3", type: PlatformType.ONE_WAY, x: 64, y: 396, width: 150, height: 10 },
  { id: "ledge-4", type: PlatformType.ONE_WAY, x: 146, y: 340, width: 150, height: 10 },
  { id: "ledge-5", type: PlatformType.ONE_WAY, x: 64, y: 284, width: 150, height: 10 },
  { id: "ledge-6", type: PlatformType.ONE_WAY, x: 146, y: 228, width: 150, height: 10 },
  { id: "ledge-7", type: PlatformType.ONE_WAY, x: 64, y: 172, width: 150, height: 10 },
  { id: "summit", type: PlatformType.GOAL, x: 124, y: 116, width: 112, height: 12 },
];
const level2Platforms = [
  { id: "ground", type: PlatformType.STATIC, x: 56, y: groundY, width: 248, height: 12 },
  { id: "ledge-1", type: PlatformType.ONE_WAY, x: 126, y: 514, width: 86, height: 10 },
  { id: "ledge-2", type: PlatformType.ONE_WAY, x: 196, y: 464, width: 72, height: 10 },
  { id: "ledge-3", type: PlatformType.ONE_WAY, x: 96, y: 414, width: 72, height: 10 },
  { id: "ledge-4", type: PlatformType.ONE_WAY, x: 196, y: 364, width: 72, height: 10 },
  { id: "ledge-5", type: PlatformType.ONE_WAY, x: 96, y: 314, width: 72, height: 10 },
  { id: "ledge-6", type: PlatformType.ONE_WAY, x: 196, y: 264, width: 72, height: 10 },
  { id: "ledge-7", type: PlatformType.ONE_WAY, x: 96, y: 214, width: 72, height: 10 },
  { id: "ledge-8", type: PlatformType.ONE_WAY, x: 196, y: 164, width: 72, height: 10 },
  { id: "summit", type: PlatformType.GOAL, x: 140, y: 114, width: 80, height: 12 },
];
const movingBlocks = [
  {
    id: "swinging-stone",
    initialX: 72,
    x: 72,
    y: 250,
    width: 38,
    height: 24,
    minX: 72,
    maxX: 122,
    speed: 72,
    direction: 1,
  },
];
const restartButton = { x: 260, y: 10, width: 90, height: 40 };
const dropThroughKeys = new Set(["KeyS", "ArrowDown"]);
let jumpRequested = false;
let dropRequested = false;
let dropThroughTimer = 0;
let standingPlatform = level1Platforms[0];
let level2TimeRemaining = level2Duration;
let maxAltitude = 0;
let survivalTime = 0;
let currentLevel = GameState.LEVEL_1;
let restartHovered = false;

let state = GameState.START;
let stateTime = 0;
let lastFrameTime = null;
let deltaTime = 0;

function getCurrentPlatforms() {
  return state === GameState.LEVEL_2 ? level2Platforms : level1Platforms;
}

function resetPlayer(startPlatform = level1Platforms[0]) {
  player.position.x = startPlatform.x + (startPlatform.width - player.size.width) / 2;
  player.position.y = startPlatform.y - player.size.height;
  player.velocity.x = 0;
  player.velocity.y = 0;
  player.grounded = true;
  player.airborne = false;
  standingPlatform = startPlatform;
  jumpRequested = false;
  dropRequested = false;
  dropThroughTimer = 0;
  maxAltitude = 0;
  survivalTime = 0;
  lava.surfaceY = lava.initialSurfaceY;
  lava.riseSpeed = level1LavaRiseSpeed;
  lava.elapsed = 0;
  level2TimeRemaining = level2Duration;
  for (const block of movingBlocks) {
    block.x = block.initialX;
    block.direction = 1;
  }
  heldKeys.clear();
}

function transitionTo(nextState) {
  if (!transitions[state].includes(nextState)) {
    return;
  }

  if (nextState === GameState.LEVEL_2) {
    resetPlayer(level2Platforms[0]);
    currentLevel = GameState.LEVEL_2;
  } else if (nextState === GameState.LEVEL_1 || nextState === GameState.START) {
    currentLevel = GameState.LEVEL_1;
  }
  state = nextState;
  stateTime = 0;
  if (nextState === GameState.LEVEL_2) {
    level2TimeRemaining = level2Duration;
    lava.riseSpeed = level2LavaRiseSpeed;
  } else if (nextState === GameState.LEVEL_1 || nextState === GameState.START) {
    lava.riseSpeed = level1LavaRiseSpeed;
  }
}

function restartRun() {
  resetPlayer(level1Platforms[0]);
  if (state !== GameState.START) {
    transitionTo(GameState.START);
  }
}

function getCanvasPoint(event) {
  const bounds = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - bounds.left) * canvas.width / bounds.width,
    y: (event.clientY - bounds.top) * canvas.height / bounds.height,
  };
}

function isRestartButtonAt(point) {
  return (
    point.x >= restartButton.x &&
    point.x <= restartButton.x + restartButton.width &&
    point.y >= restartButton.y &&
    point.y <= restartButton.y + restartButton.height
  );
}

function handleCanvasClick(event) {
  if (isRestartButtonAt(getCanvasPoint(event))) {
    restartRun();
    return;
  }
  handleInput(event);
}

function handleCanvasPointerMove(event) {
  restartHovered = isRestartButtonAt(getCanvasPoint(event));
  canvas.style.cursor = restartHovered ? "pointer" : "default";
}

function handleInput(event) {
  if (event.type === "keydown" && event.key === "Escape" && !event.repeat) {
    transitionTo(GameState.LOSE);
    return;
  }

  if (event.type === "keydown" && (event.key !== "Enter" || event.repeat)) {
    return;
  }

  if (state === GameState.START) {
    transitionTo(GameState.LEVEL_1);
  } else if (state === GameState.LEVEL_1) {
    transitionTo(GameState.LEVEL_2);
  } else if (state === GameState.LEVEL_2) {
    return;
  } else {
    resetPlayer();
    transitionTo(GameState.START);
  }
}

function handleKeyDown(event) {
  if (
    movementKeys.has(event.code) ||
    jumpKeys.has(event.code) ||
    dropThroughKeys.has(event.code)
  ) {
    event.preventDefault();
    if (!heldKeys.has(event.code)) {
      if (
        jumpKeys.has(event.code) &&
        (state === GameState.LEVEL_1 || state === GameState.LEVEL_2)
      ) {
        jumpRequested = true;
      } else if (
        dropThroughKeys.has(event.code) &&
        (state === GameState.LEVEL_1 || state === GameState.LEVEL_2) &&
        standingPlatform?.type === PlatformType.ONE_WAY
      ) {
        dropRequested = true;
      }
    }
    heldKeys.add(event.code);
    return;
  }

  handleInput(event);
}

function handleKeyUp(event) {
  heldKeys.delete(event.code);
}

function clearHeldKeys() {
  heldKeys.clear();
  jumpRequested = false;
  dropRequested = false;
}

function landOnPlatform(platform) {
  player.position.y = platform.y - player.size.height;
  player.velocity.y = 0;
  player.grounded = true;
  player.airborne = false;
  standingPlatform = platform;

  if (platform.type === PlatformType.GOAL) {
    transitionTo(GameState.WIN);
  }
}

function getLandingContact(previousPosition, platform) {
  const previousBottom = previousPosition.y + player.size.height;
  const currentBottom = player.position.y + player.size.height;

  if (
    currentBottom < previousBottom ||
    previousBottom > platform.y ||
    currentBottom < platform.y
  ) {
    return null;
  }

  if (previousBottom === platform.y) {
    const overlapsX =
      player.position.x < platform.x + platform.width &&
      player.position.x + player.size.width > platform.x;
    return overlapsX ? player.position.x : null;
  }

  const impactTime = (platform.y - previousBottom) / (currentBottom - previousBottom);
  const impactX =
    previousPosition.x + (player.position.x - previousPosition.x) * impactTime;
  const overlapsAtImpact =
    impactX < platform.x + platform.width &&
    impactX + player.size.width > platform.x;

  return overlapsAtImpact ? impactX : null;
}

function resolvePlatformCollisions(previousPosition) {
  const previousTop = previousPosition.y;
  const currentTop = player.position.y;

  for (const platform of getCurrentPlatforms()) {
    const landingX = getLandingContact(previousPosition, platform);
    const overlapsX =
      player.position.x < platform.x + platform.width &&
      player.position.x + player.size.width > platform.x;

    if (platform.type !== PlatformType.STATIC) {
      if (dropThroughTimer === 0 && landingX !== null) {
        if (
          player.position.x + player.size.width <= platform.x ||
          player.position.x >= platform.x + platform.width
        ) {
          player.position.x = landingX;
        }
        landOnPlatform(platform);
        return;
      }
      continue;
    }

    if (landingX !== null) {
      if (
        player.position.x + player.size.width <= platform.x ||
        player.position.x >= platform.x + platform.width
      ) {
        player.position.x = landingX;
      }
      landOnPlatform(platform);
      return;
    }

    const overlapsY =
      player.position.y < platform.y + platform.height &&
      player.position.y + player.size.height > platform.y;
    if (!overlapsX || !overlapsY) {
      continue;
    }

    if (player.velocity.y < 0 && previousTop >= platform.y + platform.height) {
      player.position.y = platform.y + platform.height;
      player.velocity.y = 0;
      standingPlatform = null;
      return;
    }

    if (player.velocity.x > 0 && previousPosition.x + player.size.width <= platform.x) {
      player.position.x = platform.x - player.size.width;
      player.velocity.x = 0;
    } else if (
      player.velocity.x < 0 &&
      previousPosition.x >= platform.x + platform.width
    ) {
      player.position.x = platform.x + platform.width;
      player.velocity.x = 0;
    }
  }
}

function updateMovingBlocks(frameDelta) {
  for (const block of movingBlocks) {
    const nextX = block.x + block.speed * block.direction * frameDelta;
    if (nextX > block.maxX) {
      block.x = block.maxX;
      block.direction = -1;
    } else if (nextX < block.minX) {
      block.x = block.minX;
      block.direction = 1;
    } else {
      block.x = nextX;
    }
  }
}

function playerIntersectsMovingBlock() {
  return movingBlocks.some((block) =>
    player.position.x < block.x + block.width &&
    player.position.x + player.size.width > block.x &&
    player.position.y < block.y + block.height &&
    player.position.y + player.size.height > block.y
  );
}

function update(frameDelta) {
  stateTime += frameDelta;

  if (state !== GameState.LEVEL_1 && state !== GameState.LEVEL_2) {
    player.velocity.x = 0;
    return;
  }

  survivalTime += frameDelta;
  lava.surfaceY -= lava.riseSpeed * frameDelta;
  lava.elapsed += frameDelta;
  if (state === GameState.LEVEL_2) {
    level2TimeRemaining = Math.max(0, level2TimeRemaining - frameDelta);
    updateMovingBlocks(frameDelta);
    if (level2TimeRemaining === 0) {
      transitionTo(GameState.LOSE);
      return;
    }
  }

  const movingLeft = heldKeys.has("KeyA") || heldKeys.has("ArrowLeft");
  const movingRight = heldKeys.has("KeyD") || heldKeys.has("ArrowRight");
  player.velocity.x = (Number(movingRight) - Number(movingLeft)) * moveSpeed;

  const previousPosition = { ...player.position };
  if (jumpRequested && player.grounded) {
    player.velocity.y = -(
      state === GameState.LEVEL_2 ? level2JumpSpeed : level1JumpSpeed
    );
    player.grounded = false;
    player.airborne = true;
    standingPlatform = null;
  } else if (
    dropRequested &&
    player.grounded &&
    standingPlatform?.type === PlatformType.ONE_WAY
  ) {
    player.position.y += 4;
    player.velocity.y = 100;
    player.grounded = false;
    player.airborne = true;
    standingPlatform = null;
    dropThroughTimer = 0.2;
  }
  jumpRequested = false;
  dropRequested = false;
  dropThroughTimer = Math.max(0, dropThroughTimer - frameDelta);

  player.grounded = false;
  player.airborne = true;
  standingPlatform = null;
  player.position.x += player.velocity.x * frameDelta;
  player.velocity.y = Math.min(
    player.velocity.y + gravity * frameDelta,
    terminalVelocity,
  );
  player.position.y += player.velocity.y * frameDelta;

  const minX = 60;
  const maxX = canvas.width - minX - player.size.width;
  player.position.x = Math.max(minX, Math.min(maxX, player.position.x));

  if (playerIntersectsLava()) {
    transitionTo(GameState.LOSE);
    return;
  }

  if (state === GameState.LEVEL_2 && playerIntersectsMovingBlock()) {
    transitionTo(GameState.LOSE);
    return;
  }

  resolvePlatformCollisions(previousPosition);
  const altitude = Math.max(
    0,
    groundY - player.position.y - player.size.height,
  );
  maxAltitude = Math.max(maxAltitude, altitude);
}

function drawWall(points, color) {
  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);
  for (let index = 1; index < points.length; index += 1) {
    context.lineTo(points[index][0], points[index][1]);
  }
  context.closePath();
  context.fillStyle = color;
  context.fill();
}

function drawCavern() {
  const background = context.createLinearGradient(0, 0, 0, canvas.height);
  background.addColorStop(0, "#17141b");
  background.addColorStop(0.48, "#090d13");
  background.addColorStop(1, "#241015");
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);

  drawWall(
    [[0, 0], [84, 0], [67, 82], [76, 158], [55, 246], [68, 332], [53, 420], [65, 518], [54, 640], [0, 640]],
    "#211b20",
  );
  drawWall(
    [[360, 0], [276, 0], [293, 82], [284, 158], [305, 246], [292, 332], [307, 420], [295, 518], [306, 640], [360, 640]],
    "#211b20",
  );

  const rockFacets = [
    { points: [[0, 0], [84, 0], [58, 112], [0, 158]], color: "#30252a" },
    { points: [[0, 158], [58, 112], [76, 246], [0, 310]], color: "#19181e" },
    { points: [[0, 310], [76, 246], [53, 420], [0, 475]], color: "#2a2024" },
    { points: [[0, 475], [53, 420], [65, 518], [54, 640], [0, 640]], color: "#18171d" },
    { points: [[360, 0], [276, 0], [302, 112], [360, 158]], color: "#30252a" },
    { points: [[360, 158], [302, 112], [284, 246], [360, 310]], color: "#19181e" },
    { points: [[360, 310], [284, 246], [307, 420], [360, 475]], color: "#2a2024" },
    { points: [[360, 475], [307, 420], [295, 518], [306, 640], [360, 640]], color: "#18171d" },
  ];
  for (const facet of rockFacets) {
    drawWall(facet.points, facet.color);
  }

  context.save();
  context.beginPath();
  context.moveTo(180, 84);
  context.lineTo(56, 640);
  context.lineTo(304, 640);
  context.closePath();
  context.clip();

  context.strokeStyle = "rgba(255, 119, 70, 0.13)";
  context.lineWidth = 1;
  const gridBottom = canvas.height;
  for (const x of [56, 87, 118, 149, 180, 211, 242, 273, 304]) {
    context.beginPath();
    context.moveTo(180, 84);
    context.lineTo(x, gridBottom);
    context.stroke();
  }

  for (const progress of [0.04, 0.09, 0.16, 0.25, 0.36, 0.49, 0.64, 0.81, 1]) {
    const y = 84 + (gridBottom - 84) * progress * progress;
    const halfWidth = 124 * progress * progress;
    context.beginPath();
    context.moveTo(180 - halfWidth, y);
    context.lineTo(180 + halfWidth, y);
    context.stroke();
  }
  context.restore();

  for (const edgeX of [56, 304]) {
    context.shadowColor = "#ff542e";
    context.shadowBlur = 12;
    context.strokeStyle = "rgba(255, 84, 46, 0.65)";
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(edgeX, 0);
    context.lineTo(edgeX, canvas.height);
    context.stroke();
  }
  context.shadowBlur = 0;
  context.strokeStyle = "rgba(255, 210, 145, 0.78)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(56, 0);
  context.lineTo(56, canvas.height);
  context.moveTo(304, 0);
  context.lineTo(304, canvas.height);
  context.stroke();
}

function drawPlatforms() {
  for (const platform of getCurrentPlatforms()) {
    const isGoal = platform.type === PlatformType.GOAL;
    const isOneWay = platform.type === PlatformType.ONE_WAY;
    context.save();
    if (isGoal) {
      context.shadowColor = "#ffb24c";
      context.shadowBlur = 14;
    }
    context.fillStyle = isGoal ? "#58382c" : isOneWay ? "#392b30" : "#34313a";
    context.fillRect(platform.x, platform.y, platform.width, platform.height);
    context.fillStyle = isGoal ? "#ffc56b" : isOneWay ? "#e68a50" : "#a86a4c";
    context.fillRect(platform.x, platform.y, platform.width, 3);
    context.restore();
  }
}

function drawMovingBlocks() {
  if (state !== GameState.LEVEL_2) {
    return;
  }

  for (const block of movingBlocks) {
    const stone = context.createLinearGradient(block.x, block.y, block.x, block.y + block.height);
    stone.addColorStop(0, "#82746c");
    stone.addColorStop(0.18, "#4d4749");
    stone.addColorStop(1, "#292930");

    context.save();
    context.shadowColor = "rgba(255, 91, 48, 0.55)";
    context.shadowBlur = 9;
    context.fillStyle = stone;
    context.fillRect(block.x, block.y, block.width, block.height);
    context.shadowBlur = 0;
    context.strokeStyle = "#bba18a";
    context.lineWidth = 2;
    context.strokeRect(block.x + 1, block.y + 1, block.width - 2, block.height - 2);

    context.strokeStyle = "#201e25";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(block.x + 12, block.y + 3);
    context.lineTo(block.x + 17, block.y + 10);
    context.lineTo(block.x + 13, block.y + 17);
    context.moveTo(block.x + 29, block.y + 5);
    context.lineTo(block.x + 25, block.y + 12);
    context.lineTo(block.x + 31, block.y + 19);
    context.stroke();
    context.restore();
  }
}

function getLavaSurfaceY(x) {
  return lava.surfaceY +
    Math.sin(x * 0.035 + lava.elapsed * 2.2) * 3 +
    Math.sin(x * 0.075 - lava.elapsed * 1.4) * 1.5;
}

function getLavaClearance() {
  const left = player.position.x;
  const right = left + player.size.width;
  let highestSurfaceY = Infinity;

  for (let x = left; x < right; x += 4) {
    highestSurfaceY = Math.min(highestSurfaceY, getLavaSurfaceY(x));
  }
  highestSurfaceY = Math.min(highestSurfaceY, getLavaSurfaceY(right));

  return highestSurfaceY - (player.position.y + player.size.height);
}

function playerIntersectsLava() {
  return getLavaClearance() <= 0;
}

function drawLava() {
  const traceSurface = () => {
    context.beginPath();
    for (let x = 0; x <= canvas.width; x += 12) {
      const y = getLavaSurfaceY(x);
      if (x === 0) {
        context.moveTo(x, y);
      } else {
        context.lineTo(x, y);
      }
    }
  };

  context.save();
  traceSurface();
  context.lineTo(canvas.width, canvas.height);
  context.lineTo(0, canvas.height);
  context.closePath();

  const glow = context.createLinearGradient(0, lava.surfaceY - 12, 0, canvas.height);
  glow.addColorStop(0, "#ffb04a");
  glow.addColorStop(0.08, "#ff642b");
  glow.addColorStop(0.42, "#c52c1e");
  glow.addColorStop(1, "#57111d");
  context.fillStyle = glow;
  context.fill();

  traceSurface();
  context.strokeStyle = "#ffb65c";
  context.lineWidth = 2;
  context.shadowColor = "#ff542e";
  context.shadowBlur = 16;
  context.stroke();
  context.restore();
}

function drawPlayer() {
  const { x, y } = player.position;
  const { width, height } = player.size;

  context.save();
  context.translate(x, y);

  context.fillStyle = "rgba(255, 91, 43, 0.2)";
  context.shadowColor = "#ff572f";
  context.shadowBlur = 12;
  context.beginPath();
  context.ellipse(width / 2, height + 5, 16, 4, 0, 0, Math.PI * 2);
  context.fill();
  context.shadowBlur = 0;

  context.fillStyle = "#15151b";
  context.fillRect(4, 35, 9, 8);
  context.fillRect(16, 35, 9, 8);
  context.fillStyle = "#e75b36";
  context.fillRect(4, 40, 10, 3);
  context.fillRect(16, 40, 10, 3);

  context.fillStyle = "#30333b";
  context.beginPath();
  context.moveTo(7, 16);
  context.lineTo(21, 16);
  context.lineTo(24, 35);
  context.lineTo(16, 38);
  context.lineTo(5, 35);
  context.closePath();
  context.fill();

  context.fillStyle = "#a84230";
  context.fillRect(3, 19, 5, 13);
  context.fillRect(20, 19, 5, 13);
  context.fillStyle = "#f08343";
  context.fillRect(5, 27, 3, 4);
  context.fillRect(20, 27, 3, 4);

  context.fillStyle = "#f08343";
  context.beginPath();
  context.arc(width / 2, 10, 9, Math.PI, 0);
  context.lineTo(width / 2 + 9, 12);
  context.lineTo(width / 2 - 9, 12);
  context.closePath();
  context.fill();
  context.fillStyle = "#24252c";
  context.fillRect(6, 10, 16, 8);
  context.fillStyle = "#ffca76";
  context.fillRect(9, 12, 10, 3);

  context.fillStyle = "#f2a04f";
  context.fillRect(13, 20, 3, 10);
  context.restore();
}

function drawHud() {
  context.save();
  context.fillStyle = "rgba(14, 12, 18, 0.88)";
  context.strokeStyle = "rgba(255, 190, 123, 0.55)";
  context.lineWidth = 1;
  context.fillRect(10, 10, 238, 50);
  context.strokeRect(10, 10, 238, 50);

  context.textAlign = "left";
  context.font = "bold 12px system-ui, sans-serif";
  context.fillStyle = "#ffe1b5";
  context.fillText(currentLevel.replace("_", " "), 18, 28);
  context.font = "11px system-ui, sans-serif";
  context.fillStyle = currentLevel === GameState.LEVEL_2 &&
      level2TimeRemaining <= 10
    ? "#ff7652"
    : "#fff";
  context.fillText(
    currentLevel === GameState.LEVEL_2
      ? `TIME ${Math.ceil(level2TimeRemaining)}s`
      : `SURV ${Math.floor(survivalTime)}s`,
    18,
    48,
  );

  context.textAlign = "right";
  context.fillStyle = "#fff";
  context.fillText(`ALT ${Math.floor(maxAltitude)}px`, 238, 48);

  context.fillStyle = restartHovered ? "#f28a4b" : "#7f3b35";
  context.strokeStyle = restartHovered ? "#ffd28c" : "#d37a54";
  context.fillRect(
    restartButton.x,
    restartButton.y,
    restartButton.width,
    restartButton.height,
  );
  context.strokeRect(
    restartButton.x,
    restartButton.y,
    restartButton.width,
    restartButton.height,
  );
  context.textAlign = "center";
  context.font = "bold 12px system-ui, sans-serif";
  context.fillStyle = "#fff";
  context.fillText(
    "RESTART",
    restartButton.x + restartButton.width / 2,
    restartButton.y + 25,
  );

  const lavaClearance = getLavaClearance();
  if (
    (state === GameState.LEVEL_1 || state === GameState.LEVEL_2) &&
    lavaClearance <= 48
  ) {
    context.fillStyle = lavaClearance <= 20 ? "#ff573d" : "#ffbd62";
    context.font = "bold 13px system-ui, sans-serif";
    context.shadowColor = "#8c1f16";
    context.shadowBlur = 8;
    context.fillText("LAVA NEAR", canvas.width / 2, 82);
  }
  context.restore();
}

function render() {
  context.clearRect(0, 0, canvas.width, canvas.height);
  drawCavern();
  drawPlatforms();
  drawMovingBlocks();
  drawPlayer();
  drawLava();
  drawHud();

  context.textAlign = "center";
  context.fillStyle = "#fff";
  context.font = "bold 28px system-ui, sans-serif";
  context.shadowColor = "#000";
  context.shadowBlur = 8;
  context.fillText(state.replace("_", " "), canvas.width / 2, canvas.height / 2);

  context.font = "16px system-ui, sans-serif";
  const prompt = state === GameState.LOSE || state === GameState.WIN
    ? "Press Enter to restart"
    : state === GameState.START
      ? "Press Enter to begin"
      : state === GameState.LEVEL_1
        ? "Press Enter for Level 2"
        : "Reach the summit before time runs out";
  context.fillText(prompt, canvas.width / 2, canvas.height / 2 + 36);
  context.font = "11px system-ui, sans-serif";
  context.fillStyle = "rgba(255, 255, 255, 0.75)";
  context.fillText(
    "A/D or arrows move | W/Up/Space jump | S/Down drop",
    canvas.width / 2,
    canvas.height / 2 + 62,
  );
  context.shadowBlur = 0;
}

function frame(timestamp) {
  deltaTime = lastFrameTime === null
    ? 0
    : Math.min((timestamp - lastFrameTime) / 1000, 0.1);
  lastFrameTime = timestamp;

  update(deltaTime);
  render();
  requestAnimationFrame(frame);
}

document.addEventListener("keydown", handleKeyDown);
document.addEventListener("keyup", handleKeyUp);
window.addEventListener("blur", clearHeldKeys);
canvas.addEventListener("click", handleCanvasClick);
canvas.addEventListener("pointermove", handleCanvasPointerMove);
canvas.addEventListener("pointerleave", () => {
  restartHovered = false;
  canvas.style.cursor = "default";
});
requestAnimationFrame(frame);

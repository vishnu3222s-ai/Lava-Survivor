const GameState = Object.freeze({
  START: "START",
  LEVEL_1: "LEVEL_1",
  LEVEL_2: "LEVEL_2",
  WIN: "WIN",
  LOSE: "LOSE",
});

const transitions = {
  [GameState.START]: [GameState.LEVEL_1],
  [GameState.LEVEL_1]: [GameState.LEVEL_2, GameState.LOSE],
  [GameState.LEVEL_2]: [GameState.WIN, GameState.LOSE],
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

const heldKeys = new Set();
const movementKeys = new Set(["KeyA", "KeyD", "ArrowLeft", "ArrowRight"]);
const jumpKeys = new Set(["KeyW", "ArrowUp", "Space"]);
const moveSpeed = 220;
const gravity = 1100;
const jumpSpeed = 420;
const terminalVelocity = 700;
const groundY = canvas.height - 76;
let jumpRequested = false;

let state = GameState.START;
let stateTime = 0;
let lastFrameTime = null;
let deltaTime = 0;

function transitionTo(nextState) {
  if (!transitions[state].includes(nextState)) {
    return;
  }

  state = nextState;
  stateTime = 0;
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
    transitionTo(GameState.WIN);
  } else {
    transitionTo(GameState.START);
  }
}

function handleKeyDown(event) {
  if (movementKeys.has(event.code) || jumpKeys.has(event.code)) {
    event.preventDefault();
    if (
      !heldKeys.has(event.code) &&
      jumpKeys.has(event.code) &&
      (state === GameState.LEVEL_1 || state === GameState.LEVEL_2)
    ) {
      jumpRequested = true;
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
}

function update(frameDelta) {
  stateTime += frameDelta;

  if (state !== GameState.LEVEL_1 && state !== GameState.LEVEL_2) {
    player.velocity.x = 0;
    return;
  }

  const movingLeft = heldKeys.has("KeyA") || heldKeys.has("ArrowLeft");
  const movingRight = heldKeys.has("KeyD") || heldKeys.has("ArrowRight");
  player.velocity.x = (Number(movingRight) - Number(movingLeft)) * moveSpeed;

  if (jumpRequested && player.grounded) {
    player.velocity.y = -jumpSpeed;
    player.grounded = false;
    player.airborne = true;
  }
  jumpRequested = false;

  player.position.x += player.velocity.x * frameDelta;
  player.velocity.y = Math.min(
    player.velocity.y + gravity * frameDelta,
    terminalVelocity,
  );
  player.position.y += player.velocity.y * frameDelta;

  const minX = 60;
  const maxX = canvas.width - minX - player.size.width;
  player.position.x = Math.max(minX, Math.min(maxX, player.position.x));

  const floor = groundY - player.size.height;
  if (player.position.y >= floor) {
    player.position.y = floor;
    player.velocity.y = 0;
    player.grounded = true;
    player.airborne = false;
  }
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

function render() {
  context.clearRect(0, 0, canvas.width, canvas.height);
  drawCavern();
  drawPlayer();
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
      : "Press Enter to continue";
  context.fillText(prompt, canvas.width / 2, canvas.height / 2 + 36);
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
canvas.addEventListener("click", handleInput);
requestAnimationFrame(frame);

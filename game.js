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
  if (event.type === "keydown" && event.key === "Escape") {
    transitionTo(GameState.LOSE);
    return;
  }

  if (
    event.type === "keydown" &&
    event.key !== "Enter" &&
    event.code !== "Space"
  ) {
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

function update(frameDelta) {
  stateTime += frameDelta;
}

function render() {
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#222";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.textAlign = "center";
  context.fillStyle = "#fff";
  context.font = "bold 28px system-ui, sans-serif";
  context.fillText(state.replace("_", " "), canvas.width / 2, canvas.height / 2);

  context.font = "16px system-ui, sans-serif";
  const prompt = state === GameState.LOSE || state === GameState.WIN
    ? "Press Enter to restart"
    : state === GameState.START
      ? "Press Enter to begin"
      : "Press Enter to continue";
  context.fillText(prompt, canvas.width / 2, canvas.height / 2 + 36);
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

document.addEventListener("keydown", handleInput);
canvas.addEventListener("click", handleInput);
requestAnimationFrame(frame);

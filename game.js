const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreboard = document.getElementById("scoreboard");
const message = document.getElementById("message");
const startBtn = document.getElementById("startBtn");
const resetBtn = document.getElementById("resetBtn");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const ROUND_SECONDS = 120;
const SNACK_COUNT = 22;
const CACTUS_COUNT = 9;

const keys = new Set();
let snacks = [];
let cacti = [];
let running = false;
let ended = false;
let lastTime = 0;
let timeLeft = ROUND_SECONDS;
let snackPulse = 0;
let gameClock = 0;

const players = [
  {
    id: "capybara",
    name: "Capybara",
    color: "#9c6d4a",
    dark: "#5d3d2a",
    keys: { up: "w", down: "s", left: "a", right: "d" },
    x: 130,
    y: 130,
    radius: 27,
    speed: 185,
    score: 0,
    vx: 0,
    vy: 0,
    slowAura: 84,
  },
  {
    id: "anteater",
    name: "Anteater",
    color: "#d8c1a3",
    dark: "#51483e",
    keys: { up: "i", down: "k", left: "j", right: "l" },
    x: WIDTH - 130,
    y: 130,
    radius: 25,
    speed: 198,
    score: 0,
    vx: 0,
    vy: 0,
    grabBonus: 18,
  },
  {
    id: "armadillo",
    name: "Armadillo",
    color: "#b78966",
    dark: "#694932",
    keys: { up: "arrowup", down: "arrowdown", left: "arrowleft", right: "arrowright" },
    x: 130,
    y: HEIGHT - 130,
    radius: 26,
    speed: 164,
    score: 0,
    vx: 0,
    vy: 0,
    armor: true,
    growthRate: 0.78,
  },
  {
    id: "rabbit",
    name: "Large Rabbit",
    color: "#f0eee4",
    dark: "#9c827b",
    keys: { up: "t", down: "g", left: "f", right: "h" },
    x: WIDTH - 130,
    y: HEIGHT - 130,
    radius: 29,
    speed: 225,
    score: 0,
    vx: 0,
    vy: 0,
    hop: 1,
  },
];

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function getPlayerScale(player) {
  return 1 + player.score * 0.035 * (player.growthRate || 1);
}

function getPlayerRadius(player) {
  return player.radius * getPlayerScale(player);
}

function clampWithLargeRadius(value, min, max) {
  if (min > max) return (min + max) / 2;
  return Math.max(min, Math.min(max, value));
}

function spawnSnack() {
  const golden = Math.random() < 0.18;
  return {
    x: randomBetween(58, WIDTH - 58),
    y: randomBetween(70, HEIGHT - 58),
    radius: golden ? 15 : 11,
    value: golden ? 3 : 1,
    color: golden ? "#f2b735" : "#ff6f61",
  };
}

function resetWorld() {
  players[0].x = 130;
  players[0].y = 130;
  players[1].x = WIDTH - 130;
  players[1].y = 130;
  players[2].x = 130;
  players[2].y = HEIGHT - 130;
  players[3].x = WIDTH - 130;
  players[3].y = HEIGHT - 130;

  players.forEach((player) => {
    player.score = 0;
    player.vx = 0;
    player.vy = 0;
    player.eliminated = false;
  });

  snacks = Array.from({ length: SNACK_COUNT }, spawnSnack);
  cacti = Array.from({ length: CACTUS_COUNT }, () => ({
    x: randomBetween(90, WIDTH - 90),
    y: randomBetween(100, HEIGHT - 90),
    radius: randomBetween(24, 36),
  }));

  timeLeft = ROUND_SECONDS;
  gameClock = 0;
  ended = false;
  updateScoreboard();
}

function startRound() {
  resetWorld();
  running = true;
  message.classList.add("hidden");
  lastTime = performance.now();
}

function endRound() {
  running = false;
  ended = true;
  const survivors = players.filter((player) => !player.eliminated);
  if (survivors.length === 1) {
    message.textContent = `${survivors[0].name} wins by being the last animal standing!`;
    message.classList.remove("hidden");
    return;
  }

  const scoringPlayers = survivors.length ? survivors : players;
  const highScore = Math.max(...scoringPlayers.map((player) => player.score));
  const winners = scoringPlayers.filter((player) => player.score === highScore).map((player) => player.name);
  message.textContent = highScore === 0 ? "No snacks claimed. Start again!" : `${winners.join(" + ")} win with ${highScore}!`;
  message.classList.remove("hidden");
}

function updateScoreboard() {
  scoreboard.innerHTML = players
    .map(
      (player) => `
        <div class="score-card" style="border-color: ${player.color}">
          <strong>${player.name}</strong>
          <span>${player.eliminated ? "OUT" : player.score}</span>
        </div>
      `
    )
    .join("");
}

function handleMovement(player, dt) {
  if (player.eliminated) return;

  const bodyRadius = getPlayerRadius(player);
  let dx = 0;
  let dy = 0;
  if (keys.has(player.keys.up)) dy -= 1;
  if (keys.has(player.keys.down)) dy += 1;
  if (keys.has(player.keys.left)) dx -= 1;
  if (keys.has(player.keys.right)) dx += 1;

  if (dx !== 0 || dy !== 0) {
    const length = Math.hypot(dx, dy);
    dx /= length;
    dy /= length;
  }

  let speed = player.speed;

  if (player.id !== "capybara") {
    const capybara = players[0];
    if (distance(player, capybara) < capybara.slowAura && capybara.score > 0) {
      speed *= 0.82;
    }
  }

  for (const cactus of cacti) {
    const hit = Math.hypot(player.x - cactus.x, player.y - cactus.y) < bodyRadius + cactus.radius;
    if (hit) {
      speed *= player.armor ? 0.68 : 0.48;
    }
  }

  player.vx = dx * speed;
  player.vy = dy * speed;
  player.x = clampWithLargeRadius(player.x + player.vx * dt, bodyRadius, WIDTH - bodyRadius);
  player.y = clampWithLargeRadius(player.y + player.vy * dt, bodyRadius + 18, HEIGHT - bodyRadius);
}

function collectSnacks() {
  for (const player of players) {
    if (player.eliminated) continue;

    const reach = getPlayerRadius(player) + 8 + (player.grabBonus || 0);
    for (let i = snacks.length - 1; i >= 0; i -= 1) {
      if (Math.hypot(player.x - snacks[i].x, player.y - snacks[i].y) < reach + snacks[i].radius) {
        player.score += snacks[i].value;
        snacks.splice(i, 1, spawnSnack());
      }
    }
  }
}

function eliminatePlayer(player) {
  player.vx = 0;
  player.vy = 0;
  player.eliminated = true;
}

function eatSmallerPlayers() {
  for (const hunter of players) {
    if (hunter.eliminated) continue;

    const hunterRadius = getPlayerRadius(hunter);
    for (const prey of players) {
      if (prey.eliminated) continue;
      if (hunter === prey) continue;

      const preyRadius = getPlayerRadius(prey);
      const largeEnough = hunterRadius > preyRadius * 1.28 + 8;
      const closeEnough = Math.hypot(hunter.x - prey.x, hunter.y - prey.y) < hunterRadius * 0.62 + preyRadius * 0.45;

      if (largeEnough && closeEnough) {
        const eatBonus = Math.max(4, Math.ceil(prey.score * 0.65) + 2);
        hunter.score += hunter.id === "armadillo" ? Math.ceil(eatBonus * 0.75) : eatBonus;
        eliminatePlayer(prey);
      }
    }
  }
}

function drawMeadow() {
  const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  gradient.addColorStop(0, "#91cf75");
  gradient.addColorStop(1, "#5fa65a");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.fillStyle = "rgba(255,255,255,0.26)";
  for (let x = 28; x < WIDTH; x += 92) {
    for (let y = 46; y < HEIGHT; y += 78) {
      ctx.beginPath();
      ctx.ellipse(x, y, 12, 4, -0.55, 0, Math.PI * 2);
      ctx.ellipse(x + 14, y + 5, 10, 3, 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = "rgba(73, 95, 45, 0.17)";
  ctx.fillRect(0, 0, WIDTH, 54);
  ctx.fillStyle = "#fff7da";
  ctx.font = "900 24px Inter, system-ui, sans-serif";
  ctx.fillText(`Time ${Math.ceil(timeLeft)}`, 24, 36);
}

function drawCactus(cactus) {
  ctx.save();
  ctx.translate(cactus.x, cactus.y);
  ctx.fillStyle = "#377c55";
  ctx.strokeStyle = "#21543a";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 5, cactus.radius * 0.52, cactus.radius, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-cactus.radius * 0.62, 0, cactus.radius * 0.25, cactus.radius * 0.54, -0.35, 0, Math.PI * 2);
  ctx.ellipse(cactus.radius * 0.62, -4, cactus.radius * 0.25, cactus.radius * 0.5, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 8, -cactus.radius * 0.5);
    ctx.lineTo(i * 8 - 5, -cactus.radius * 0.5 - 6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSnack(snack) {
  snackPulse += 0.003;
  const glow = Math.sin(snackPulse + snack.x) * 2;
  ctx.save();
  ctx.translate(snack.x, snack.y);
  ctx.fillStyle = snack.color;
  ctx.shadowColor = snack.color;
  ctx.shadowBlur = snack.value === 3 ? 18 : 10;
  ctx.beginPath();
  ctx.arc(0, 0, snack.radius + glow, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.beginPath();
  ctx.arc(-snack.radius * 0.35, -snack.radius * 0.35, snack.radius * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLegs(color, dark, positions) {
  ctx.fillStyle = color;
  ctx.strokeStyle = dark;
  ctx.lineWidth = 3;
  for (const leg of positions) {
    ctx.beginPath();
    ctx.roundRect(leg.x, leg.y, leg.w, leg.h, 5);
    ctx.fill();
    ctx.stroke();
  }
}

function drawEye(x, y) {
  ctx.fillStyle = "#151515";
  ctx.beginPath();
  ctx.arc(x, y, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.arc(x + 1, y - 1, 1.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawCapybara(player) {
  drawLegs(player.color, player.dark, [
    { x: -26, y: 16, w: 10, h: 19 },
    { x: 9, y: 15, w: 10, h: 20 },
  ]);

  ctx.fillStyle = player.color;
  ctx.strokeStyle = player.dark;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(-5, 7, 38, 24, 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(29, -4, 22, 18, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#7a5135";
  ctx.beginPath();
  ctx.arc(15, -19, 5, 0, Math.PI * 2);
  ctx.arc(35, -19, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#4f3325";
  ctx.beginPath();
  ctx.ellipse(45, 0, 7, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  drawEye(32, -9);
}

function drawAnteater(player) {
  drawLegs(player.color, player.dark, [
    { x: -24, y: 14, w: 9, h: 21 },
    { x: 11, y: 13, w: 9, h: 22 },
  ]);

  ctx.fillStyle = "#b89f80";
  ctx.strokeStyle = player.dark;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(-7, 5, 36, 22, -0.02, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#4f453b";
  ctx.beginPath();
  ctx.moveTo(-26, -9);
  ctx.quadraticCurveTo(4, -2, 28, 21);
  ctx.lineTo(7, 25);
  ctx.quadraticCurveTo(-15, 10, -34, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#d8c1a3";
  ctx.strokeStyle = player.dark;
  ctx.beginPath();
  ctx.moveTo(18, -9);
  ctx.quadraticCurveTo(54, -17, 78, 1);
  ctx.quadraticCurveTo(52, 16, 18, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#31302d";
  ctx.beginPath();
  ctx.ellipse(78, 2, 5, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#d85561";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(78, 6);
  ctx.quadraticCurveTo(98, 12, 103, -1);
  ctx.stroke();

  ctx.fillStyle = "#5b5147";
  ctx.strokeStyle = player.dark;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-34, -6);
  ctx.quadraticCurveTo(-64, -25, -74, 2);
  ctx.quadraticCurveTo(-55, 28, -26, 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  drawEye(38, -6);
}

function drawArmadillo(player) {
  drawLegs("#8f6047", player.dark, [
    { x: -25, y: 16, w: 9, h: 18 },
    { x: 10, y: 16, w: 9, h: 18 },
  ]);

  ctx.fillStyle = "#b78966";
  ctx.strokeStyle = player.dark;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(-2, 4, 39, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "rgba(92, 58, 39, 0.22)";
  ctx.beginPath();
  ctx.ellipse(-7, 1, 31, 19, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(72, 45, 30, 0.68)";
  ctx.lineWidth = 3;
  for (let x = -27; x <= 21; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, -17);
    ctx.quadraticCurveTo(x + 6, 3, x, 23);
    ctx.stroke();
  }

  ctx.fillStyle = "#a57554";
  ctx.strokeStyle = player.dark;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(34, -3, 18, 14, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-39, 3);
  ctx.quadraticCurveTo(-62, 15, -66, 34);
  ctx.stroke();

  ctx.fillStyle = "#7c4f37";
  ctx.beginPath();
  ctx.arc(27, -16, 5, 0, Math.PI * 2);
  ctx.fill();
  drawEye(39, -7);
}

function drawRabbit(player) {
  ctx.fillStyle = player.color;
  ctx.strokeStyle = player.dark;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(-12, -43, 9, 36, -0.22, 0, Math.PI * 2);
  ctx.ellipse(11, -45, 9, 38, 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#e9b7b1";
  ctx.beginPath();
  ctx.ellipse(-12, -43, 4, 25, -0.22, 0, Math.PI * 2);
  ctx.ellipse(11, -45, 4, 26, 0.22, 0, Math.PI * 2);
  ctx.fill();

  drawLegs(player.color, player.dark, [
    { x: -31, y: 16, w: 22, h: 12 },
    { x: 7, y: 17, w: 23, h: 11 },
  ]);

  ctx.fillStyle = player.color;
  ctx.strokeStyle = player.dark;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(-7, 8, 37, 26, -0.02, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(26, -8, 22, 19, 0.03, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(-39, 5, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#d99b9a";
  ctx.beginPath();
  ctx.ellipse(44, -3, 5, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  drawEye(32, -12);
}

function drawAnimal(player) {
  if (player.eliminated) return;

  const facing = player.vx < -5 ? -1 : player.vx > 5 ? 1 : 1;
  const scale = getPlayerScale(player);
  const bodyRadius = getPlayerRadius(player);

  ctx.save();
  ctx.translate(player.x, player.y);

  if (player.id === "capybara" && player.score > 0) {
    ctx.fillStyle = "rgba(83, 184, 189, 0.18)";
    ctx.beginPath();
    ctx.arc(0, 0, player.slowAura + (scale - 1) * 24, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.scale(facing * scale, scale);
  if (player.id === "capybara") drawCapybara(player);
  if (player.id === "anteater") drawAnteater(player);
  if (player.id === "armadillo") drawArmadillo(player);
  if (player.id === "rabbit") drawRabbit(player);
  ctx.restore();

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.fillStyle = player.dark;
  ctx.font = "900 15px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(player.name, 0, bodyRadius + 30);
  ctx.restore();
}

function update(dt) {
  if (!running) return;
  gameClock += dt;
  timeLeft -= dt;
  if (timeLeft <= 0) {
    timeLeft = 0;
    endRound();
    return;
  }

  players.forEach((player) => handleMovement(player, dt));
  collectSnacks();
  eatSmallerPlayers();
  if (players.filter((player) => !player.eliminated).length <= 1) {
    endRound();
  }
  updateScoreboard();
}

function draw() {
  drawMeadow();
  cacti.forEach(drawCactus);
  snacks.forEach(drawSnack);
  players.forEach(drawAnimal);

  if (!running && !ended) {
    message.textContent = "Press Start Round";
    message.classList.remove("hidden");
  }
}

function frame(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000 || 0);
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener("keydown", (event) => {
  keys.add(event.key.toLowerCase());
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(event.key)) {
    event.preventDefault();
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

startBtn.addEventListener("click", startRound);
resetBtn.addEventListener("click", () => {
  resetWorld();
  running = false;
  message.textContent = "Press Start Round";
  message.classList.remove("hidden");
  draw();
});

resetWorld();
requestAnimationFrame(frame);

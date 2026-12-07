const SIZE = 20;       // מספר המשבצות בכל צד
const CELL = 20;       // גודל משבצת בפיקסלים
const START_DELAY = 150;
const MIN_DELAY = 70;

const ctx = document.getElementById("game").getContext("2d");
const overlay = document.getElementById("overlay");
const message = document.getElementById("message");
const startButton = document.getElementById("start");
const scoreText = document.getElementById("score");
const bestText = document.getElementById("best");

const DIRS = {
  up:    { x: 0,  y: -1 },
  down:  { x: 0,  y: 1 },
  left:  { x: -1, y: 0 },
  right: { x: 1,  y: 0 }
};

// לפי המקש הפיזי, כך ש-WASD עובד גם כשהמקלדת בעברית
const KEYS = {
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right"
};

let snake, dir, queue, food, bonus, score, eaten, timer;
let state = "ready"; // ready / playing / paused / over
let best = 0;

// השמירה בדפדפן עלולה להיות חסומה, והמשחק צריך לעבוד גם בלעדיה
try { best = Number(localStorage.getItem("snakeBest")) || 0; } catch (e) {}
bestText.textContent = best;

function reset() {
  snake = [{ x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }];
  dir = DIRS.right;
  queue = [];
  bonus = null;
  score = 0;
  eaten = 0;
  food = freeCell();
  scoreText.textContent = score;
}

function same(a, b) {
  return a && b && a.x === b.x && a.y === b.y;
}

// משבצת אקראית שאין בה נחש או נקודה. מחזיר null אם הלוח מלא
function freeCell() {
  const free = [];
  for (let x = 0; x < SIZE; x++) {
    for (let y = 0; y < SIZE; y++) {
      const cell = { x, y };
      if (!snake.some(part => same(part, cell)) && !same(food, cell) && !same(bonus, cell)) {
        free.push(cell);
      }
    }
  }
  return free.length ? free[Math.floor(Math.random() * free.length)] : null;
}

function turn(name) {
  if (state !== "playing") return;
  const next = DIRS[name];
  const last = queue.length ? queue[queue.length - 1] : dir;
  // אי אפשר להסתובב לאחור או לחזור על אותו כיוון
  const sameAxis = (next.x !== 0) === (last.x !== 0);
  if (!sameAxis && queue.length < 2) queue.push(next);
}

function step() {
  if (queue.length) dir = queue.shift();
  const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

  const ateFood = same(head, food);
  const ateBonus = same(head, bonus);
  // אם הנחש לא אוכל, הזנב זז ולכן מותר להיכנס למקומו
  const body = ateFood || ateBonus ? snake : snake.slice(0, -1);
  const hitWall = head.x < 0 || head.y < 0 || head.x >= SIZE || head.y >= SIZE;

  if (hitWall || body.some(part => same(part, head))) {
    end("המשחק נגמר!");
    return;
  }

  snake.unshift(head);
  if (!ateFood && !ateBonus) snake.pop();

  if (bonus && !ateBonus && --bonus.life <= 0) bonus = null;

  if (ateBonus) {
    addScore(5);
    bonus = null;
  }

  if (ateFood) {
    addScore(1);
    eaten++;
    food = null;
    food = freeCell();
    // כל 5 נקודות רגילות מופיע כוכב בונוס
    if (eaten % 1 === 0 && !bonus) {
      const cell = freeCell();
      if (cell) bonus = { ...cell, life: 40 };
    }
  }

  if (!food) {
    food = freeCell();
    if (!food && !bonus) {
      draw();
      end("ניצחתם! 🏆");
      return;
    }
  }

  draw();
  schedule();
}

function addScore(points) {
  score += points;
  scoreText.textContent = score;
  if (score > best) {
    best = score;
    bestText.textContent = best;
    try { localStorage.setItem("snakeBest", best); } catch (e) {}
  }
}

// ככל שאוכלים יותר, הנחש מהיר יותר
function schedule() {
  clearTimeout(timer);
  timer = setTimeout(step, Math.max(MIN_DELAY, START_DELAY - eaten * 3));
}

function circle(cell, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cell.x * CELL + CELL / 2, cell.y * CELL + CELL / 2, radius, 0, Math.PI * 2);
  ctx.fill();
}

function draw() {
  ctx.clearRect(0, 0, SIZE * CELL, SIZE * CELL);

  if (food) circle(food, 7, "#ff6b6b");

  // הכוכב מהבהב כשהוא עומד להיעלם
  if (bonus && (bonus.life > 12 || bonus.life % 2 === 0)) {
    ctx.fillStyle = "#ffd43b";
    ctx.font = "22px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("★", bonus.x * CELL + CELL / 2, bonus.y * CELL + CELL / 2 + 1);
  }

  snake.forEach((part, i) => {
    ctx.fillStyle = i === 0 ? "#95f9c3" : "#40c074";
    ctx.beginPath();
    ctx.roundRect(part.x * CELL + 1, part.y * CELL + 1, CELL - 2, CELL - 2, 6);
    ctx.fill();
  });

  // עיניים בצד שאליו הנחש מתקדם
  const cx = snake[0].x * CELL + CELL / 2 + dir.x * 3;
  const cy = snake[0].y * CELL + CELL / 2 + dir.y * 3;
  ctx.fillStyle = "#030b12";
  [-1, 1].forEach(side => {
    ctx.beginPath();
    ctx.arc(cx + dir.y * side * 4, cy + dir.x * side * 4, 2.2, 0, Math.PI * 2);
    ctx.fill();
  });
}

function showOverlay(text, buttonText) {
  message.textContent = text;
  startButton.textContent = buttonText;
  overlay.hidden = false;
}

function start() {
  if (state !== "paused") reset();
  state = "playing";
  overlay.hidden = true;
  startButton.blur();
  draw();
  schedule();
}

function pause() {
  if (state !== "playing") return;
  state = "paused";
  clearTimeout(timer);
  showOverlay("המשחק מושהה", "המשך");
}

function end(title) {
  state = "over";
  clearTimeout(timer);
  showOverlay(title + " הניקוד שלכם: " + score, "שחקו שוב");
}

startButton.addEventListener("click", start);

document.addEventListener("keydown", event => {
  if (KEYS[event.code]) {
    event.preventDefault();
    turn(KEYS[event.code]);
  } else if (event.code === "Space") {
    event.preventDefault();
    if (event.repeat) return;
    if (state === "playing") pause();
    else start();
  }
});

document.querySelectorAll(".pad button").forEach(button => {
  button.addEventListener("pointerdown", () => turn(button.dataset.dir));
});

// החלקת אצבע על הלוח
let touchStart = null;
const canvas = ctx.canvas;
canvas.addEventListener("pointerdown", e => { touchStart = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener("pointerup", e => {
  if (!touchStart) return;
  const dx = e.clientX - touchStart.x;
  const dy = e.clientY - touchStart.y;
  touchStart = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
  if (Math.abs(dx) > Math.abs(dy)) turn(dx > 0 ? "right" : "left");
  else turn(dy > 0 ? "down" : "up");
});

// מעבר ללשונית אחרת משהה את המשחק
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });

reset();
draw();

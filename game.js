const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const GRAVITY = 0.3;
const FRICTION = 0.98;
const TOP_LINE = 80; // 게임 오버 라인

// 과일 반지름 (판정 범위)
const FRUITS = [
  { r: 15 }, { r: 22 }, { r: 30 }, { r: 40 },
  { r: 55 }, { r: 70 }, { r: 90 },
  { r: 110 }, { r: 135 }, { r: 160 }
];

// 이미지 매핑
const FRUIT_IMAGES_SRC = [
  "fruit_0_0.png", // 체리
  "fruit_0_1.png", // 딸기
  "fruit_0_2.png", // 레몬
  "fruit_1_0.png", // 사과
  "fruit_1_1.png", // 청사과
  "fruit_1_2.png", // 오렌지
  "fruit_2_0.png", // 배
  "fruit_2_1.png", // 복숭아
  "fruit_2_2.png"  // 수박
];

const FRUIT_IMAGES = FRUIT_IMAGES_SRC.map(src => {
  const img = new Image();
  img.src = src;
  return img;
});

let fruits = [];
let current, next;
let gameOver = false;
let score = 0;
let highScore = parseInt(localStorage.getItem("highScore")) || 0;
let outOfBoundsTimer = 0;
let lastTime = performance.now();

const sounds = {
  drop: new Audio("https://actions.google.com/sounds/v1/cartoon/wood_plank_flicks.ogg"),
  merge: new Audio("https://actions.google.com/sounds/v1/cartoon/pop.ogg"),
  gameover: new Audio("https://actions.google.com/sounds/v1/cartoon/clang_and_wobble.ogg")
};

function getRandomLevel() {
  let rand = Math.random();
  if (rand < 0.5) return 0;
  if (rand < 0.75) return 1;
  if (rand < 0.9) return 2;
  if (rand < 0.98) return 3;
  return 4;
}

// 과일 생성
function spawnFruit() {
  let level = getRandomLevel();
  return {
    x: canvas.width / 2,
    y: 30,
    vx: 0,
    vy: 0,
    level: level,
    r: FRUITS[level].r,
    image: FRUIT_IMAGES[level],
    isDropping: false,
    angle: 0,
    angularVelocity: (Math.random() - 0.5) * 0.05
  };
}

// 초기화
function init() {
  score = 0;
  fruits = [];
  gameOver = false;
  outOfBoundsTimer = 0;
  current = spawnFruit();
  next = spawnFruit();
  lastTime = performance.now();
  update();
}

// 과일 드롭
function dropFruit() {
  if (!current.isDropping) {
    current.isDropping = true;
    fruits.push(current);
    sounds.drop.currentTime = 0;
    sounds.drop.play();
    current = next;
    current.x = canvas.width / 2;
    current.y = 30;
    current.isDropping = false;
    next = spawnFruit();
  }
}

// 과일 그리기 (보정 적용)
function drawFruit(f) {
  ctx.save();
  ctx.translate(f.x, f.y);

  // y축 보정값 (이미지가 공중에 뜨는 현상 방지)
  let offsetY = f.r * 0.15; // 필요에 따라 0.1 ~ 0.2 값 조정 가능

  ctx.rotate(f.angle);
  ctx.drawImage(f.image, -f.r, -f.r + offsetY, f.r * 2, f.r * 2);
  ctx.restore();
}

// 메인 루프
function update() {
  let now = performance.now();
  let delta = now - lastTime;
  lastTime = now;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 게임 오버 라인
  ctx.strokeStyle = "red";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, TOP_LINE);
  ctx.lineTo(canvas.width, TOP_LINE);
  ctx.stroke();

  // 게임 오버 화면
  if (gameOver) {
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#fff";
    ctx.font = "36px Arial";
    ctx.fillText("GAME OVER", canvas.width / 2 - 110, canvas.height / 2 - 20);
    ctx.font = "20px Arial";
    ctx.fillText("점수: " + score, canvas.width / 2 - 50, canvas.height / 2 + 20);
    ctx.fillText("클릭/탭 → 다시 시작", canvas.width / 2 - 100, canvas.height / 2 + 60);
    return;
  }

  // 현재 과일
  if (!current.isDropping) {
    drawFruit(current);
  }

  let anyOutOfBounds = false;

  // 물리 업데이트
  for (let f of fruits) {
    f.vy += GRAVITY;
    f.x += f.vx;
    f.y += f.vy;

    f.angle += f.angularVelocity;
    f.angularVelocity *= 0.99;

    // 벽 충돌
    if (f.x - f.r < 0) { f.x = f.r; f.vx *= -0; f.angularVelocity *= -1; }
    if (f.x + f.r > canvas.width) { f.x = canvas.width - f.r; f.vx *= -0; f.angularVelocity *= -1; }

    // 바닥 충돌
    if (f.y + f.r > canvas.height) {
      f.y = canvas.height - f.r;
      f.vy *= -0.3;
      f.vx *= FRICTION;
      f.angularVelocity *= 0.95;
    }

    if (f.y - f.r <= TOP_LINE) {
      anyOutOfBounds = true;
    }
  }

  // 게임 오버 판정
  if (anyOutOfBounds) {
    outOfBoundsTimer += delta;
    if (outOfBoundsTimer >= 3000) {
      gameOver = true;
      sounds.gameover.play();
    }
  } else {
    outOfBoundsTimer = 0;
  }

  // 충돌 & 합체
  for (let i = 0; i < fruits.length; i++) {
    for (let j = i + 1; j < fruits.length; j++) {
      let a = fruits[i], b = fruits[j];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let dist = Math.sqrt(dx * dx + dy * dy);
      let minDist = a.r + b.r;

      if (dist < minDist) {
        let overlap = (minDist - dist) / 2;
        let nx = dx / dist;
        let ny = dy / dist;

        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;

        a.angularVelocity += (a.vx - b.vx) * 0.002;
        b.angularVelocity += (b.vx - a.vx) * 0.002;

        // 같은 레벨 → 합체
        if (a.level === b.level) {
          let newLevel = a.level + 1;
          if (newLevel < FRUITS.length) {
            let newFruit = {
              x: (a.x + b.x) / 2,
              y: (a.y + b.y) / 2,
              vx: (a.vx + b.vx) / 2,
              vy: (a.vy + b.vy) / 2,
              level: newLevel,
              r: FRUITS[newLevel].r,
              image: FRUIT_IMAGES[newLevel],
              isDropping: true,
              angle: 0,
              angularVelocity: (Math.random() - 0.5) * 0.05
            };
            fruits.splice(j, 1);
            fruits.splice(i, 1);
            fruits.push(newFruit);

            score += (newLevel * 10);
            if (score > highScore) {
              highScore = score;
              localStorage.setItem("highScore", highScore);
            }

            sounds.merge.currentTime = 0;
            sounds.merge.play();
          }
        }
      }
    }
  }

  // 과일 그리기
  for (let f of fruits) {
    drawFruit(f);
  }

  // UI
  ctx.fillStyle = "#000";
  ctx.font = "16px Arial";
  ctx.fillText("다음 과일:", canvas.width - 110, 20);
  drawFruit({ ...next, x: canvas.width - 60, y: 60 });

  ctx.fillStyle = "#000";
  ctx.font = "18px Arial";
  ctx.fillText("점수: " + score, 20, 30);
  ctx.fillText("최고점수: " + highScore, 20, 55);

  requestAnimationFrame(update);
}

// 이벤트
canvas.addEventListener("click", () => gameOver ? init() : dropFruit());
canvas.addEventListener("touchstart", e => { e.preventDefault(); gameOver ? init() : dropFruit(); });

canvas.addEventListener("mousemove", e => {
  if (!current.isDropping && !gameOver) {
    let rect = canvas.getBoundingClientRect();
    let mouseX = e.clientX - rect.left;
    current.x = Math.max(current.r, Math.min(canvas.width - current.r, mouseX));
  }
});
canvas.addEventListener("touchmove", e => {
  if (!current.isDropping && !gameOver) {
    let rect = canvas.getBoundingClientRect();
    let touchX = e.touches[0].clientX - rect.left;
    current.x = Math.max(current.r, Math.min(canvas.width - current.r, touchX));
  }
});

init();

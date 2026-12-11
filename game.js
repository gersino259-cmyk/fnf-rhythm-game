const lanes = [...document.querySelectorAll(".lane")];
const startButton = document.getElementById("startButton");
const scoreEl = document.getElementById("score");
const comboEl = document.getElementById("combo");
const judgementEl = document.getElementById("judgement");
const healthFill = document.getElementById("healthFill");
const playerCharacter = document.getElementById("playerCharacter");

const keyMap = ["ArrowLeft", "ArrowDown", "ArrowUp", "ArrowRight"];
const keyAlternatives = ["d", "f", "j", "k"];
const colors = ["#37dafa", "#ff4db8", "#78ff9a", "#a66cff"];

let notes = [];
let score = 0;
let combo = 0;
let health = 50;
let running = false;
let startTime = 0;
let animationId = 0;
let nextSpawn = 0;
let audioContext;

const chart = [
  [0, 1.8], [1, 2.25], [2, 2.7], [3, 3.15],
  [0, 3.6], [2, 3.6], [1, 4.05], [3, 4.05],
  [0, 4.95], [1, 5.4], [2, 5.85], [3, 6.3],
  [3, 6.75], [2, 7.2], [1, 7.65], [0, 8.1],
  [0, 9], [1, 9.45], [1, 9.9], [2, 10.35],
  [2, 10.8], [3, 11.25], [0, 11.7], [3, 12.15]
];

function formatScore(value) {
  return String(value).padStart(6, "0");
}

function updateHealth() {
  healthFill.style.width = `${health}%`;
  healthFill.style.marginLeft = `${100 - health}%`;
}

function showJudgement(text, color) {
  judgementEl.textContent = text;
  judgementEl.style.color = color;
  judgementEl.classList.remove("pop");
  void judgementEl.offsetWidth;
  judgementEl.classList.add("pop");
}

function playTone(lane, strong = false) {
  if (!audioContext) return;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = strong ? "square" : "triangle";
  oscillator.frequency.value = [220, 277, 330, 415][lane];
  gain.gain.setValueAtTime(strong ? 0.08 : 0.035, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.12);
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + 0.12);
}

function createNote(lane, hitTime) {
  const element = document.createElement("div");
  element.className = "note";
  lanes[lane].appendChild(element);
  notes.push({ lane, hitTime, element, hit: false, missed: false });
}

function startGame() {
  cancelAnimationFrame(animationId);
  audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
  audioContext.resume();
  notes.forEach(note => note.element.remove());
  notes = [];
  score = 0;
  combo = 0;
  health = 50;
  running = true;
  nextSpawn = 0;
  startTime = performance.now();
  scoreEl.textContent = "000000";
  comboEl.textContent = "0";
  updateHealth();
  showJudgement("GO!", "#78ff9a");
  startButton.disabled = true;
  startButton.textContent = "Lied speelt";
  animationId = requestAnimationFrame(update);
}

function update(now) {
  if (!running) return;
  const elapsed = (now - startTime) / 1000;

  while (nextSpawn < chart.length && chart[nextSpawn][1] - 1.8 <= elapsed) {
    const [lane, hitTime] = chart[nextSpawn];
    createNote(lane, hitTime);
    nextSpawn++;
  }

  for (const note of notes) {
    if (note.hit || note.missed) continue;
    const travel = note.hitTime - elapsed;
    const laneHeight = lanes[note.lane].clientHeight;
    const y = laneHeight - 78 - ((travel / 1.8) * (laneHeight - 120));

    note.element.style.top = `${y}px`;

    if (elapsed - note.hitTime > 0.18) {
      note.missed = true;
      note.element.remove();
      combo = 0;
      health = Math.max(0, health - 8);
      comboEl.textContent = "0";
      updateHealth();
      showJudgement("MISS", "#ff4b72");
      if (health === 0) endGame(false);
    }
  }

  notes = notes.filter(note => !note.hit && !note.missed);

  if (elapsed > 13) endGame(true);
  if (running) animationId = requestAnimationFrame(update);
}

function endGame(won) {
  running = false;
  cancelAnimationFrame(animationId);
  showJudgement(won ? "VICTORY!" : "GAME OVER", won ? "#78ff9a" : "#ff4b72");
  startButton.disabled = false;
  startButton.textContent = "Opnieuw spelen";
  if (audioContext) {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = "sawtooth";
    oscillator.frequency.value = won ? 440 : 110;
    gain.gain.setValueAtTime(0.07, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.5);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.5);
  }
}

function hitLane(lane) {
  if (!running) return;
  const elapsed = (performance.now() - startTime) / 1000;
  lanes[lane].classList.add("hit");
  setTimeout(() => lanes[lane].classList.remove("hit"), 90);
  playerCharacter.classList.remove("hit");
  void playerCharacter.offsetWidth;
  playerCharacter.classList.add("hit");
  setTimeout(() => playerCharacter.classList.remove("hit"), 150);

  let closest = null;
  let closestDistance = Infinity;
  for (const note of notes) {
    if (note.hit || note.missed || note.lane !== lane) continue;
    const distance = Math.abs(elapsed - note.hitTime);
    if (distance < closestDistance) {
      closest = note;
      closestDistance = distance;
    }
  }

  if (!closest || closestDistance > 0.18) {
    combo = 0;
    health = Math.max(0, health - 4);
    comboEl.textContent = "0";
    updateHealth();
    showJudgement("MISS", "#ff4b72");
    playTone(lane);
    return;
  }

  closest.hit = true;
  closest.element.remove();
  combo++;

  let judgement;
  let points;
  if (closestDistance < 0.055) {
    judgement = "SICK!";
    points = 350;
  } else if (closestDistance < 0.115) {
    judgement = "GOOD";
    points = 220;
  } else {
    judgement = "OK";
    points = 100;
  }

  score += points + combo * 10;
  health = Math.min(100, health + 3);
  scoreEl.textContent = formatScore(score);
  comboEl.textContent = String(combo);
  updateHealth();
  showJudgement(judgement, colors[lane]);
  playTone(lane, closestDistance < 0.055);
}

startButton.addEventListener("click", startGame);

window.addEventListener("keydown", event => {
  if (event.repeat) return;
  let lane = keyMap.indexOf(event.key);
  if (lane === -1) lane = keyAlternatives.indexOf(event.key.toLowerCase());
  if (lane !== -1) {
    event.preventDefault();
    hitLane(lane);
  }
});

const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");

const gravity = 0.9;
const flight = 32;
let queued = 0;
let spawnAt = 60;
let streak = 0;
const groundY = 400
const player = {
    x: 100,
    y: 100,
    size: 30,
    velocityY: 0,
    color:  "#00F5FF",
    grounded: false
};
let obstacles = [];
const speed = 6;
const audio = document.getElementById("audio");
const music = document.getElementById("music");
const restart = document.getElementById("restart")

let analyser;
let dataArray;
let bass = 0;
let score = 0;
let ticks = 0;
let previousBass = 0;
let lastBonus = 0;
let running = false;
let lastFrame = 0;
let accumulator = 0;

function drawPlayer() {
    ctx.fillStyle = player.color;
    ctx.shadowColor = "#00c8ff";
    ctx.shadowBlur = 20;
    ctx.fillRect(player.x, player.y, player.size, player.size);
    ctx.shadowBlur = 0;
}

function updatePlayer() {
    if (queued && player.grounded) {
        const next = obstacles.find(o => !o.passed);
        if (next) next.perfect = Math.abs(zone(next) - player.x - player.size / 2) <= 12;
        player.velocityY = -gravity * (flight + 1) / 2;
        player.grounded = false;
        queued = 0;
    }
    if (queued) queued--;
    player.velocityY += gravity;
    player.y += player.velocityY;
    if (player.y + player.size >= groundY - 0.001) {
        player.y = groundY - player.size;
        player.velocityY = 0;
        player.grounded = true;
    }
}

// Align the obstacle center with the runner at the apex.
function zone(o) {
    return o.x + o.width / 2 - speed * flight / 2;
}

function drawTrack() {
    ctx.fillStyle = "#130d32";
    ctx.fillRect(0, groundY, canvas.width, canvas.height - groundY);
    ctx.fillStyle = "#9D4EDD";
    ctx.fillRect(0, groundY, canvas.width, 5);
    for (const o of obstacles) {
        const top = groundY - o.height;
        ctx.fillStyle = "#ff326b";
        ctx.fillRect(o.x, top, o.width, o.height);
        ctx.fillStyle = "#ffcbd9";
        ctx.fillRect(o.x, top, o.width, 4);
        ctx.globalAlpha = Math.max(0, 1 - ticks / 2700);
        ctx.fillStyle = "#00F5FF";
        ctx.fillRect(zone(o) - 12, groundY, 24, 10);
        ctx.globalAlpha = 1;
    }
}

function updateTrack() {
    if (ticks >= spawnAt) {
        const level = Math.min(1, ticks / 3600);
        obstacles.push({
            x: canvas.width,
            width: 26 + Math.round(20 * level),
            height: 28 + Math.round(38 * bass / 255)
        });
        spawnAt = ticks + Math.round(72 - 30 * level + Math.random() * 18);
    }
    for (const o of obstacles) {
        o.x -= speed;
        if (o.passed) continue;
        if (o.x + o.width <= player.x) {
            o.passed = true;
            streak = o.perfect ? streak + 1 : 0;
            score += 10 + 5 * Math.min(streak, 5);
        } else if (o.x < player.x + player.size &&
                   player.y + player.size > groundY - o.height) {
            return true;
        }
    }
    obstacles = obstacles.filter(o => o.x + o.width > 0);
    return false;
}

function playerInput() {
    document.addEventListener("keydown", (event) => {
        if (running && event.code === "Space" && !event.repeat) {
            event.preventDefault();
            queued = 6;
        }
    })
    canvas.addEventListener("pointerdown", () => {
        if (running) queued = 6;
    })
}

function drawSpectrum() {
    analyser.getByteFrequencyData(dataArray);
    bass = (dataArray[1] + dataArray[2] + dataArray[3]) / 3;
    const barWidth = canvas.width / 80;
    for (let i = 0; i < 80; i++) {
        const height = dataArray[i] * 1.5;
        ctx.fillStyle = `hsla(${180 + bass / 2 + i}, 90%, 55%, 0.4)`;
        ctx.fillRect(
            i * barWidth,
            canvas.height - height,
            barWidth - 3,
            height
        );
    }
}

const label = document.getElementById("status");
let context;

function gameLoop(now) {
    accumulator += Math.max(0, Math.min(now - lastFrame, 100));
    lastFrame = now;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawSpectrum();

    let hit = false;
    while (accumulator >= 1000 / 60) {
        accumulator -= 1000 / 60;
        updatePlayer();
        ticks++;
        hit = updateTrack();
        if (hit) break;
        if (ticks % 6 === 0) score++;
    }

    if (bass > 190 && previousBass <= 190 && ticks - lastBonus >= 24) {
        score += 25;
        lastBonus = ticks;
    }
    previousBass = bass;
    drawTrack();
    drawPlayer();
    ctx.fillStyle = "white";
    ctx.font = "bold 26px Arial";
    ctx.textAlign = "left";
    ctx.fillText("SCORE  " + score, 24, 42);
    if (streak) ctx.fillText("PERFECT ×" + streak, 750, 42);
    if (ticks < 300) ctx.fillText("Jump over red • Cyan = perfect", 300, 90);
    if (ticks - lastBonus < 20) ctx.fillText("+25", 24, 76);

    if (hit) {
        running = false;
        audio.pause();
        ctx.fillStyle = "#06031ccc";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "white";
        ctx.font = "48px Arial";
        ctx.textAlign = "center";
        ctx.fillText("GAME OVER", 500, 230);
        ctx.font = "26px Arial";
        ctx.fillText("Score: " + score, 500, 280);
        restart.hidden = music.hidden = false;
        return;
    }
    requestAnimationFrame(gameLoop);
}

async function startGame() {
    restart.hidden = music.hidden = true;
    try {
        if (!context) {
            context = new AudioContext();
            analyser = context.createAnalyser();
            analyser.fftSize = 1024;
            dataArray = new Uint8Array(analyser.frequencyBinCount);
            context.createMediaElementSource(audio).connect(analyser);
            analyser.connect(context.destination);
        }
        audio.currentTime = 0;
        await Promise.all([context.resume(), audio.play()]);
    } catch {
        audio.pause();
        label.textContent = "Playback failed. Choose another MP3 or WAV.";
        music.hidden = false;
        return;
    }

    Object.assign(player, { y: 100, velocityY: 0, grounded: false });
    obstacles = [];
    spawnAt = 60;
    queued = streak = 0;
    ticks = score = accumulator = previousBass = 0;
    lastBonus = -30;
    running = true;
    lastFrame = performance.now();
    requestAnimationFrame(gameLoop);
}

music.onchange = () => {
    const file = music.files[0];
    if (!file) return;
    if (audio.src) URL.revokeObjectURL(audio.src);
    audio.src = URL.createObjectURL(file);
    label.textContent = file.name;
    music.value = "";
    startGame();
};
restart.onclick = startGame;
playerInput();
drawTrack();
player.y = groundY - player.size;
drawPlayer();
const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");

const gravity = 0.6;
const groundY = 400
const player = {
    x: 100,
    y: 100,
    size: 30,
    velocityY: 0,
    color:  "#00F5FF",
    grounded: false
};

function drawPlayer() {
    ctx.fillStyle = player.color;
    ctx.shadowColor = "#00c8ff";
    ctx.shadowBlur = 20;
    ctx.fillRect(player.x, player.y, player.size, player.size);
    ctx.shadowBlur = 0;
}

function updatePlayer() {
    player.velocityY += gravity;
    player.y += player.velocityY;
    if (player.y + player.size >= groundY) {
        player.y = groundY - player.size;
        player.velocityY = 0;
        player.grounded = true;
    }
}

function jump() {
    if (player.grounded) {
        player.velocityY = -12;
        player.grounded = false;
    }
}

function playerInput() {
    document.addEventListener("keydown", () => {
        if (event.code === "Space") {
            jump()
        }
    })
    canvas.addEventListener("click", () => {
        jump()
    })
}

function gameLoop() {
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    updatePlayer()

    drawPlayer();

    requestAnimationFrame(gameLoop);
}

playerInput()
gameLoop();
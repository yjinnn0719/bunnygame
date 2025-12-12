// ===== 게임 설정 =====
const CONFIG = {
    CANVAS_WIDTH: 800,
    CANVAS_HEIGHT: 400,
    GRAVITY: 0.55,
    JUMP_FORCE: -13,
    DOUBLE_JUMP_FORCE: -11,
    SLIDE_DURATION: 500, // ms
    GROUND_Y: 320,
    INITIAL_SPEED: 3.2,
    SPEED_INCREMENT: 0.0005,
    MAX_SPEED: 12,
    OBSTACLE_SPAWN_INTERVAL: 1500, // ms
    MIN_OBSTACLE_DISTANCE: 300
};

// ===== 게임 상태 =====
const GameState = {
    START: 'start',
    PLAYING: 'playing',
    GAME_OVER: 'gameOver'
};

// ===== 게임 변수 =====
let canvas, ctx;
let gameState = GameState.START;
let score = 0;
let bestScore = 0;
let obstaclesDodged = 0;
let gameSpeed = CONFIG.INITIAL_SPEED;
let lastObstacleTime = 0;
let animationId;
let slideKeyHeld = false;

// ===== 플레이어 클래스 =====
class Player {
    constructor() {
        this.width = 60;
        this.height = 60;
        this.x = 100;
        this.y = CONFIG.GROUND_Y - this.height;
        this.velocityY = 0;
        this.isJumping = false;
        this.canDoubleJump = false;
        this.isSliding = false;
        this.slideEndTime = 0;

        // 토끼 이미지 로드
        this.image = new Image();
        this.image.src = 'assets/bunny.png';
    }

    jump() {
        if (!this.isJumping) {
            // 첫 번째 점프
            this.velocityY = CONFIG.JUMP_FORCE;
            this.isJumping = true;
            this.canDoubleJump = true;
        } else if (this.canDoubleJump) {
            // 더블 점프
            this.velocityY = CONFIG.DOUBLE_JUMP_FORCE;
            this.canDoubleJump = false;
        }
    }

    slide() {
        if (!this.isSliding && !this.isJumping) {
            this.isSliding = true;
            this.slideEndTime = Date.now() + CONFIG.SLIDE_DURATION;
        }
    }

    update() {
        // 슬라이딩 체크: 키를 누르고 있으면 자동으로 일어나지 않음
        if (this.isSliding && Date.now() > this.slideEndTime && !slideKeyHeld) {
            this.isSliding = false;
        }

        // 중력 적용
        this.velocityY += CONFIG.GRAVITY;
        this.y += this.velocityY;

        // 바닥 충돌
        const groundY = CONFIG.GROUND_Y - this.height;
        if (this.y >= groundY) {
            this.y = groundY;
            this.velocityY = 0;
            // 착지 시 점프 상태 초기화
            this.isJumping = false;
            this.canDoubleJump = false;

            // 사용자가 화살표 아래를 누르고 있으면 착지 즉시 슬라이드 시작
            if (slideKeyHeld && !this.isSliding) {
                this.slide();
            }
        }
    }

    draw() {
        ctx.save();

        // 이미지 스무딩 비활성화 (픽셀 아트 화질 개선)
        ctx.imageSmoothingEnabled = false;

        // 슬라이딩 시 눌린 그래픽
        if (this.isSliding) {
            if (this.image.complete) {
                // 토끼 이미지를 눌린 모양으로 변형 (높이 줄이고 폭 늘림)
                ctx.drawImage(
                    this.image,
                    this.x - 5,
                    this.y + 25,
                    this.width + 10,
                    this.height - 20
                );
            } else {
                ctx.fillStyle = '#ff6b9d';
                ctx.fillRect(this.x, this.y + 20, this.width, this.height - 20);
            }
        } else {
            // 토끼 이미지 그리기 (화질 개선)
            if (this.image.complete) {
                // 더 부드러운 렌더링을 위해 약간 큰 크기로 그리기
                ctx.drawImage(this.image, this.x, this.y, this.width, this.height);
            } else {
                // 이미지 로딩 전 임시 사각형
                ctx.fillStyle = '#ff6b9d';
                ctx.fillRect(this.x, this.y, this.width, this.height);
            }
        }

        ctx.restore();
    }

    getHitbox() {
        if (this.isSliding) {
            return {
                x: this.x + 5,
                y: this.y + 25,
                width: this.width - 10,
                height: this.height - 25
            };
        }
        return {
            x: this.x + 5,
            y: this.y + 5,
            width: this.width - 10,
            height: this.height - 10
        };
    }
}

// ===== 장애물 클래스 =====
class Obstacle {
    constructor(type) {
        this.type = type; // 'ground' or 'air'
        this.width = 40;
        this.height = type === 'ground' ? 60 : 40;
        this.x = CONFIG.CANVAS_WIDTH;
        this.y = type === 'ground'
            ? CONFIG.GROUND_Y - this.height
            : CONFIG.GROUND_Y - 80; // 낮춰서 점프 없이도 닿을 수 있게
        this.passed = false;

        // 색상 설정
        this.color = type === 'ground' ? '#8b4513' : '#4169e1';
    }

    update() {
        this.x -= gameSpeed;
    }

    draw() {
        ctx.save();

        if (this.type === 'ground') {
            // 바닥 장애물 - 진한 초록색 벌레 아이콘 (🐛)
            // 몸통
            ctx.fillStyle = '#4caf50';
            ctx.fillRect(this.x + 5, this.y + 20, 30, 35);

            // 더듬이
            ctx.strokeStyle = '#388e3c';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(this.x + 12, this.y + 20);
            ctx.lineTo(this.x + 8, this.y + 10);
            ctx.moveTo(this.x + 28, this.y + 20);
            ctx.lineTo(this.x + 32, this.y + 10);
            ctx.stroke();

            // 다리
            for (let i = 0; i < 3; i++) {
                const legY = this.y + 30 + i * 10;
                ctx.beginPath();
                ctx.moveTo(this.x + 5, legY);
                ctx.lineTo(this.x, legY + 5);
                ctx.moveTo(this.x + 35, legY);
                ctx.lineTo(this.x + 40, legY + 5);
                ctx.stroke();
            }

            // "BUG" 텍스트
            ctx.fillStyle = '#1b5e20';
            ctx.font = 'bold 8px Arial';
            ctx.fillText('BUG', this.x + 8, this.y + 42);
        } else {
            // 공중 장애물 - 빨간 글씨 ERROR
            // 먼저 흰색 테두리 그리기
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3;
            ctx.font = 'bold 16px Arial';
            ctx.strokeText('ERROR', this.x, this.y + 25);

            // 그 위에 빨간 글씨
            ctx.fillStyle = '#f44336';
            ctx.fillText('ERROR', this.x, this.y + 25);
        }

        ctx.restore();
    }

    isOffScreen() {
        return this.x + this.width < 0;
    }

    getHitbox() {
        return {
            x: this.x,
            y: this.y,
            width: this.width,
            height: this.height
        };
    }
}

// ===== 배경 클래스 =====
class Background {
    constructor() {
        this.x1 = 0;
        this.x2 = CONFIG.CANVAS_WIDTH;
        this.cloudX = [];

        // 빌딩 위치 초기화
        for (let i = 0; i < 5; i++) {
            this.cloudX.push(Math.random() * CONFIG.CANVAS_WIDTH);
        }

        // 구름 초기화
        this.clouds = [];
        for (let i = 0; i < 3; i++) {
            this.clouds.push({
                x: Math.random() * CONFIG.CANVAS_WIDTH,
                y: 30 + Math.random() * 100,
                size: 30 + Math.random() * 20
            });
        }

        // 새 초기화
        this.birds = [];
        for (let i = 0; i < 2; i++) {
            this.birds.push({
                x: Math.random() * CONFIG.CANVAS_WIDTH,
                y: 50 + Math.random() * 80,
                wingUp: Math.random() > 0.5
            });
        }
    }

    update() {
        // 바닥 스크롤
        this.x1 -= gameSpeed;
        this.x2 -= gameSpeed;

        if (this.x1 <= -CONFIG.CANVAS_WIDTH) {
            this.x1 = CONFIG.CANVAS_WIDTH;
        }
        if (this.x2 <= -CONFIG.CANVAS_WIDTH) {
            this.x2 = CONFIG.CANVAS_WIDTH;
        }

        // 빌딩 이동
        for (let i = 0; i < this.cloudX.length; i++) {
            this.cloudX[i] -= gameSpeed * 0.3;
            if (this.cloudX[i] < -100) {
                this.cloudX[i] = CONFIG.CANVAS_WIDTH + 100;
            }
        }

        // 구름 이동
        for (let i = 0; i < this.clouds.length; i++) {
            this.clouds[i].x -= gameSpeed * 0.2;
            if (this.clouds[i].x < -100) {
                this.clouds[i].x = CONFIG.CANVAS_WIDTH + 100;
            }
        }

        // 새 이동 및 날개짓
        for (let i = 0; i < this.birds.length; i++) {
            this.birds[i].x -= gameSpeed * 0.5;
            if (this.birds[i].x < -50) {
                this.birds[i].x = CONFIG.CANVAS_WIDTH + 50;
            }
            // 날개짓 애니메이션
            if (Math.random() > 0.9) {
                this.birds[i].wingUp = !this.birds[i].wingUp;
            }
        }
    }

    draw() {
        // 도시 하늘 배경
        const gradient = ctx.createLinearGradient(0, 0, 0, CONFIG.CANVAS_HEIGHT);
        gradient.addColorStop(0, '#87ceeb');
        gradient.addColorStop(1, '#b0c4de');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

        // 구름 그리기
        for (let i = 0; i < this.clouds.length; i++) {
            this.drawCloud(this.clouds[i].x, this.clouds[i].y, this.clouds[i].size);
        }

        // 새 그리기
        for (let i = 0; i < this.birds.length; i++) {
            this.drawBird(this.birds[i].x, this.birds[i].y, this.birds[i].wingUp);
        }

        // 빌딩들
        for (let i = 0; i < this.cloudX.length; i++) {
            const x = this.cloudX[i];
            const buildingHeight = 100 + (i * 30);
            this.drawBuilding(x, CONFIG.GROUND_Y - buildingHeight, 80, buildingHeight);
        }

        // 사무실 바닥 (카펫)
        ctx.fillStyle = '#5c6bc0';
        ctx.fillRect(0, CONFIG.GROUND_Y, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT - CONFIG.GROUND_Y);
    }

    drawBuilding(x, y, width, height) {
        // 빌딩 본체
        ctx.fillStyle = '#546e7a';
        ctx.fillRect(x, y, width, height);

        // 빌딩 테두리
        ctx.strokeStyle = '#37474f';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, width, height);

        // 창문들 (4x4 그리드)
        ctx.fillStyle = '#ffd54f';
        const windowSize = 8;
        const windowGap = 12;
        for (let row = 0; row < 4; row++) {
            for (let col = 0; col < 4; col++) {
                const wx = x + 10 + col * windowGap;
                const wy = y + 10 + row * windowGap;
                if (wy + windowSize < y + height) {
                    ctx.fillRect(wx, wy, windowSize, windowSize);
                }
            }
        }
    }

    drawCloud(x, y, size) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.beginPath();
        ctx.arc(x, y, size * 0.6, 0, Math.PI * 2);
        ctx.arc(x + size * 0.6, y, size * 0.8, 0, Math.PI * 2);
        ctx.arc(x + size * 1.2, y, size * 0.6, 0, Math.PI * 2);
        ctx.fill();
    }

    drawBird(x, y, wingUp) {
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 2;
        ctx.beginPath();

        if (wingUp) {
            // 날개 위로
            ctx.moveTo(x - 10, y);
            ctx.quadraticCurveTo(x - 5, y - 8, x, y);
            ctx.quadraticCurveTo(x + 5, y - 8, x + 10, y);
        } else {
            // 날개 아래로
            ctx.moveTo(x - 10, y);
            ctx.quadraticCurveTo(x - 5, y + 3, x, y);
            ctx.quadraticCurveTo(x + 5, y + 3, x + 10, y);
        }

        ctx.stroke();
    }
}

// ===== 게임 객체 =====
let player;
let obstacles = [];
let background;

// ===== 충돌 감지 =====
function checkCollision(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
        rect1.x + rect1.width > rect2.x &&
        rect1.y < rect2.y + rect2.height &&
        rect1.y + rect1.height > rect2.y;
}

// ===== 런타임 에러 핸들러 =====
function initErrorHandler() {
    // 화면 상단에 에러 배너를 추가
    const errBanner = document.createElement('div');
    errBanner.id = 'jsErrorBanner';
    errBanner.style.position = 'fixed';
    errBanner.style.left = '0';
    errBanner.style.right = '0';
    errBanner.style.top = '0';
    errBanner.style.background = 'rgba(255,0,0,0.9)';
    errBanner.style.color = '#fff';
    errBanner.style.padding = '8px 12px';
    errBanner.style.fontFamily = 'monospace';
    errBanner.style.fontSize = '12px';
    errBanner.style.zIndex = '9999';
    errBanner.style.display = 'none';
    document.body.appendChild(errBanner);

    window.addEventListener('error', (ev) => {
        const msg = ev && ev.message ? ev.message : String(ev);
        errBanner.textContent = 'Runtime Error: ' + msg;
        errBanner.style.display = 'block';
        console.error(ev.error || ev.message || ev);
    });

    window.addEventListener('unhandledrejection', (ev) => {
        const reason = ev && ev.reason ? ev.reason : String(ev);
        errBanner.textContent = 'Unhandled Rejection: ' + reason;
        errBanner.style.display = 'block';
        console.error('UnhandledRejection', ev);
    });
}

// ===== 장애물 생성 =====
function spawnObstacle() {
    const now = Date.now();
    if (now - lastObstacleTime > CONFIG.OBSTACLE_SPAWN_INTERVAL) {
        const type = Math.random() > 0.6 ? 'air' : 'ground';
        obstacles.push(new Obstacle(type));
        lastObstacleTime = now;
    }
}

// ===== 게임 초기화 =====
function initGame() {
    player = new Player();
    obstacles = [];
    background = new Background();
    score = 0;
    obstaclesDodged = 0;
    gameSpeed = CONFIG.INITIAL_SPEED;
    lastObstacleTime = Date.now();
}

// ===== 게임 시작 =====
function startGame() {
    gameState = GameState.PLAYING;
    document.getElementById('startScreen').classList.add('hidden');
    document.getElementById('gameOverScreen').classList.add('hidden');
    initGame();
    gameLoop();
}

// ===== 게임 오버 =====
function gameOver() {
    gameState = GameState.GAME_OVER;

    // 최고 점수 업데이트
    if (score > bestScore) {
        bestScore = score;
        localStorage.setItem('bunnyRunnerBestScore', bestScore);
    }

    // UI 업데이트
    document.getElementById('finalScore').textContent = Math.floor(score);
    document.getElementById('finalBestScore').textContent = Math.floor(bestScore);
    document.getElementById('obstaclesDodged').textContent = obstaclesDodged;
    document.getElementById('gameOverScreen').classList.remove('hidden');

    cancelAnimationFrame(animationId);
}

// ===== 게임 루프 =====
function gameLoop() {
    if (gameState !== GameState.PLAYING) return;

    // 업데이트
    player.update();
    background.update();

    // 장애물 생성
    spawnObstacle();

    // 장애물 업데이트 및 충돌 체크
    for (let i = obstacles.length - 1; i >= 0; i--) {
        obstacles[i].update();

        // 충돌 감지
        if (checkCollision(player.getHitbox(), obstacles[i].getHitbox())) {
            gameOver();
            return;
        }

        // 장애물 통과 점수
        if (!obstacles[i].passed && obstacles[i].x + obstacles[i].width < player.x) {
            obstacles[i].passed = true;
            obstaclesDodged++;
        }

        // 화면 밖 장애물 제거
        if (obstacles[i].isOffScreen()) {
            obstacles.splice(i, 1);
        }
    }

    // 점수 및 속도 증가
    score += 0.1;
    gameSpeed = Math.min(CONFIG.INITIAL_SPEED + score * CONFIG.SPEED_INCREMENT, CONFIG.MAX_SPEED);

    // 그리기
    background.draw();
    player.draw();
    obstacles.forEach(obstacle => obstacle.draw());

    // UI 업데이트
    document.getElementById('currentScore').textContent = Math.floor(score);
    document.getElementById('bestScore').textContent = Math.floor(bestScore);

    animationId = requestAnimationFrame(gameLoop);
}

// ===== 이벤트 리스너 =====
document.addEventListener('DOMContentLoaded', () => {
    // Canvas 설정
    canvas = document.getElementById('gameCanvas');
    ctx = canvas.getContext('2d');
    canvas.width = CONFIG.CANVAS_WIDTH;
    canvas.height = CONFIG.CANVAS_HEIGHT;

    // 최고 점수 로드
    bestScore = parseInt(localStorage.getItem('bunnyRunnerBestScore')) || 0;
    document.getElementById('bestScore').textContent = bestScore;

    // 버튼 이벤트
    document.getElementById('startButton').addEventListener('click', startGame);
    document.getElementById('restartButton').addEventListener('click', startGame);

    // 키보드 입력
    document.addEventListener('keydown', (e) => {
        if (gameState !== GameState.PLAYING) return;

        if (e.code === 'Space') {
            e.preventDefault();
            player.jump();
        } else if (e.code === 'ArrowDown') {
            e.preventDefault();
            // 키를 누르고 있는 동안 슬라이드 유지
            slideKeyHeld = true;
            player.slide();
        }
    });

    // 키를 떼었을 때 슬라이드 종료
    document.addEventListener('keyup', (e) => {
        if (gameState !== GameState.PLAYING) return;

        if (e.code === 'ArrowDown') {
            e.preventDefault();
            slideKeyHeld = false;
            if (player && player.isSliding) {
                player.isSliding = false;
            }
        }
    });

    // 마우스/터치 입력 (점프)
    canvas.addEventListener('click', () => {
        if (gameState === GameState.PLAYING) {
            player.jump();
        }
    });

    canvas.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (gameState === GameState.PLAYING) {
            player.jump();
        }
    });
});

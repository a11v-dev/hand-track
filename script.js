const video = document.querySelector("#cameraFeed");
const canvas = document.querySelector("#motionCanvas");
const ctx = canvas.getContext("2d");
const fallbackHand = document.querySelector("#fallbackHand");
const startButton = document.querySelector("#startButton");
const stopButton = document.querySelector("#stopButton");
const mirrorToggle = document.querySelector("#mirrorToggle");
const speedControl = document.querySelector("#speedControl");
const statusText = document.querySelector("#statusText");

let stream = null;
let animationFrame = 0;
let lastFrame = null;
let particles = [];
let tick = 0;
const sampleSize = 72;
const sampler = document.createElement("canvas");
const samplerCtx = sampler.getContext("2d", { willReadFrequently: true });
sampler.width = sampleSize;
sampler.height = sampleSize;

function setStatus(message) {
  statusText.textContent = message;
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * ratio));
  canvas.height = Math.max(1, Math.floor(rect.height * ratio));
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function applyMirrorState() {
  const mirrored = mirrorToggle.checked;
  video.classList.toggle("mirrored", mirrored);
  canvas.classList.toggle("mirrored", mirrored);
}

async function startCamera() {
  try {
    setStatus("Requesting camera access");
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user",
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    });

    video.srcObject = stream;
    await video.play();

    video.classList.add("active");
    fallbackHand.classList.add("hidden");
    startButton.disabled = true;
    stopButton.disabled = false;
    setStatus("Show your hand in the frame");
    resizeCanvas();
    animate();
  } catch (error) {
    setStatus("Camera blocked or unavailable");
    console.error(error);
  }
}

function stopCamera() {
  if (stream) {
    stream.getTracks().forEach((track) => track.stop());
  }

  stream = null;
  cancelAnimationFrame(animationFrame);
  animationFrame = 0;
  lastFrame = null;
  particles = [];
  video.srcObject = null;
  video.classList.remove("active");
  fallbackHand.classList.remove("hidden");
  startButton.disabled = false;
  stopButton.disabled = true;
  clearCanvas();
  setStatus("Camera stopped");
}

function clearCanvas() {
  const rect = canvas.getBoundingClientRect();
  ctx.clearRect(0, 0, rect.width, rect.height);
}

function sampleMotion(width, height) {
  samplerCtx.drawImage(video, 0, 0, sampleSize, sampleSize);

  const frame = samplerCtx.getImageData(0, 0, sampleSize, sampleSize).data;
  if (!lastFrame) {
    lastFrame = frame;
    return;
  }

  for (let y = 4; y < sampleSize; y += 8) {
    for (let x = 4; x < sampleSize; x += 8) {
      const i = (y * sampleSize + x) * 4;
      const delta =
        Math.abs(frame[i] - lastFrame[i]) +
        Math.abs(frame[i + 1] - lastFrame[i + 1]) +
        Math.abs(frame[i + 2] - lastFrame[i + 2]);

      if (delta > 72 && particles.length < 220) {
        particles.push({
          x: (x / sampleSize) * width,
          y: (y / sampleSize) * height,
          vx: (Math.random() - 0.5) * 1.6,
          vy: (Math.random() - 0.5) * 1.6,
          life: 1,
          size: 2 + Math.random() * 3,
        });
      }
    }
  }

  lastFrame = frame;
}

function drawCameraOverlay(width, height, speed) {
  tick += 0.018 * speed;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  const centerX = width / 2 + Math.sin(tick * 1.3) * width * 0.06;
  const centerY = height / 2 + Math.cos(tick) * height * 0.05;
  const radius = Math.min(width, height) * (0.17 + Math.sin(tick * 1.8) * 0.015);

  ctx.strokeStyle = "rgba(106, 228, 196, 0.58)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, tick * 2, tick * 2 + Math.PI * 1.35);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 204, 102, 0.72)";
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius + 18, -tick * 2, -tick * 2 + Math.PI * 0.7);
  ctx.stroke();

  ctx.restore();
}

function drawParticles(speed) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  particles = particles.filter((particle) => particle.life > 0.02);

  for (const particle of particles) {
    particle.x += particle.vx * speed;
    particle.y += particle.vy * speed;
    particle.life -= 0.014 * speed;

    ctx.fillStyle = `rgba(106, 228, 196, ${particle.life})`;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size * particle.life, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function animate() {
  const rect = canvas.getBoundingClientRect();
  const speed = Number(speedControl.value);

  ctx.clearRect(0, 0, rect.width, rect.height);
  document.documentElement.style.setProperty("--speed", speed);

  if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
    sampleMotion(rect.width, rect.height);
  }

  drawParticles(speed);
  drawCameraOverlay(rect.width, rect.height, speed);
  animationFrame = requestAnimationFrame(animate);
}

startButton.addEventListener("click", startCamera);
stopButton.addEventListener("click", stopCamera);
mirrorToggle.addEventListener("change", applyMirrorState);
speedControl.addEventListener("input", () => {
  document.documentElement.style.setProperty("--speed", speedControl.value);
});
window.addEventListener("resize", resizeCanvas);

resizeCanvas();
applyMirrorState();

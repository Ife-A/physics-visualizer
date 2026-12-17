// projectile.js
// This file makes projectile.html come alive.
// Read it top to bottom. It has 5 parts:
//   1. Grab the things on the page
//   2. The physics (the formulas)
//   3. Converting meters to pixels
//   4. Drawing
//   5. Animation and reacting to sliders

// ---------- 1. GRAB THINGS ON THE PAGE ----------
// document.getElementById("speed") finds the element with id="speed" in the HTML.
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");   // "ctx" is the pen we draw with

const speedSlider   = document.getElementById("speed");
const angleSlider   = document.getElementById("angle");
const gravitySlider = document.getElementById("gravity");
const arrowsBox     = document.getElementById("showArrows");
const launchButton  = document.getElementById("launch");

// Variables the animation needs to remember between frames
let t = 0;               // how many seconds have passed since launch
let flying = false;      // is the ball currently moving?
let lastStamp = null;    // the clock reading from the previous frame

// ---------- 2. THE PHYSICS ----------
// Everything here comes from two ideas:
//   Horizontal: no force, so velocity is constant.    x = vx * t
//   Vertical:   gravity pulls down at g.              y = vy * t - (1/2) * g * t^2
// where vx = v0 * cos(angle) and vy = v0 * sin(angle) are the launch velocity split into parts.

function getSettings() {
  return {
    v0: Number(speedSlider.value),                       // launch speed in m/s
    angle: Number(angleSlider.value) * Math.PI / 180,    // degrees -> radians (JS trig uses radians)
    g: Number(gravitySlider.value),                      // gravity in m/s^2
  };
}

// Position at time t
function position(t, s) {
  const vx = s.v0 * Math.cos(s.angle);
  const vy = s.v0 * Math.sin(s.angle);
  return {
    x: vx * t,
    y: vy * t - 0.5 * s.g * t * t,
  };
}

// Velocity at time t
function velocity(t, s) {
  return {
    vx: s.v0 * Math.cos(s.angle),          // never changes
    vy: s.v0 * Math.sin(s.angle) - s.g * t, // gravity reduces it steadily
  };
}

// Summary numbers for the whole flight (ball lands when y returns to 0)
function flightStats(s) {
  const vx = s.v0 * Math.cos(s.angle);
  const vy = s.v0 * Math.sin(s.angle);
  const flightTime = 2 * vy / s.g;          // up takes vy/g, down takes the same
  return {
    flightTime: flightTime,
    range: vx * flightTime,
    maxHeight: (vy * vy) / (2 * s.g),
  };
}

// ---------- 3. METERS -> PIXELS ----------
// The canvas is measured in pixels, the physics in meters. We pick a scale so the
// whole flight always fits on screen. Pixel y grows DOWNWARD, physics y grows UP,
// so we flip it.
const PAD = 40;

function makeScale(stats) {
  const W = canvas.width, H = canvas.height;
  const scaleX = (W - 2 * PAD) / stats.range;
  const scaleY = (H - 2 * PAD) / stats.maxHeight;
  return Math.min(scaleX, scaleY);     // use the tighter one so nothing gets cut off
}

function toPixels(x, y, scale) {
  return {
    px: PAD + x * scale,
    py: canvas.height - PAD - y * scale,
  };
}

// ---------- 4. DRAWING ----------
function draw() {
  const s = getSettings();
  const stats = flightStats(s);
  const scale = makeScale(stats);
  const W = canvas.width, H = canvas.height;

  ctx.clearRect(0, 0, W, H);   // wipe the board

  // Ground line
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, H - PAD);
  ctx.lineTo(W, H - PAD);
  ctx.stroke();

  // Predicted path as a dotted line: sample the formula at 100 points in time
  ctx.strokeStyle = "#334155";
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  for (let i = 0; i <= 100; i++) {
    const time = stats.flightTime * i / 100;
    const p = position(time, s);
    const { px, py } = toPixels(p.x, p.y, scale);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // The trail the ball has actually traveled so far
  ctx.strokeStyle = "#7dd3fc";
  ctx.lineWidth = 3;
  ctx.beginPath();
  const steps = 100;
  for (let i = 0; i <= steps; i++) {
    const time = t * i / steps;
    const p = position(time, s);
    const { px, py } = toPixels(p.x, p.y, scale);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // The ball
  const now = position(t, s);
  const ball = toPixels(now.x, Math.max(now.y, 0), scale);
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.arc(ball.px, ball.py, 8, 0, Math.PI * 2);
  ctx.fill();

  // Velocity arrows (green = horizontal, orange = vertical)
  if (arrowsBox.checked) {
    const v = velocity(t, s);
    const k = 4;  // pixels per (m/s): purely for looks
    drawArrow(ball.px, ball.py, ball.px + v.vx * k, ball.py, "#4ade80");
    drawArrow(ball.px, ball.py, ball.px, ball.py - v.vy * k, "#fb923c");  // minus: pixel y is flipped
  }

  updateReadouts(s, stats);
}

function drawArrow(x1, y1, x2, y2, color) {
  if (Math.hypot(x2 - x1, y2 - y1) < 3) return;   // too tiny to draw
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  // little triangle at the tip
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - 10 * Math.cos(angle - 0.4), y2 - 10 * Math.sin(angle - 0.4));
  ctx.lineTo(x2 - 10 * Math.cos(angle + 0.4), y2 - 10 * Math.sin(angle + 0.4));
  ctx.closePath();
  ctx.fill();
}

function setText(id, text) {
  document.getElementById(id).textContent = text;
}

function updateReadouts(s, stats) {
  const p = position(t, s);
  const v = velocity(t, s);
  setText("rTime", t.toFixed(2) + " s");
  setText("rX", p.x.toFixed(1) + " m");
  setText("rY", Math.max(p.y, 0).toFixed(1) + " m");
  setText("rVx", v.vx.toFixed(1) + " m/s");
  setText("rVy", v.vy.toFixed(1) + " m/s");

  setText("pTime", stats.flightTime.toFixed(2) + " s");
  setText("pRange", stats.range.toFixed(1) + " m");
  setText("pHeight", stats.maxHeight.toFixed(1) + " m");

  setText("speedLabel", s.v0 + " m/s");
  setText("angleLabel", angleSlider.value + "\u00B0");
  setText("gravityLabel", s.g.toFixed(1) + " m/s\u00B2");
}

// ---------- 5. ANIMATION AND SLIDERS ----------
// requestAnimationFrame asks the browser: "call this function before the next screen refresh."
// That happens about 60 times a second, which makes smooth motion.
function frame(stamp) {
  if (!flying) return;

  if (lastStamp !== null) {
    const dt = (stamp - lastStamp) / 1000;   // seconds since last frame
    t += dt;
  }
  lastStamp = stamp;

  const stats = flightStats(getSettings());
  if (t >= stats.flightTime) {   // landed
    t = stats.flightTime;
    flying = false;
  }

  draw();
  if (flying) requestAnimationFrame(frame);
}

function launch() {
  t = 0;
  lastStamp = null;
  flying = true;
  requestAnimationFrame(frame);
}

// When a slider moves, reset the ball to the start and redraw.
function onSliderChange() {
  flying = false;
  t = 0;
  draw();
}

launchButton.addEventListener("click", launch);
speedSlider.addEventListener("input", onSliderChange);
angleSlider.addEventListener("input", onSliderChange);
gravitySlider.addEventListener("input", onSliderChange);
arrowsBox.addEventListener("change", draw);

draw();   // draw once when the page first loads

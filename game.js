"use strict";

const canvas = document.getElementById("game-canvas");
const context = canvas.getContext("2d");
const audio = window.gameAudio;
const pauseButton = document.getElementById("game-pause");
const progressAutosaveInput = document.getElementById("progress-autosave");
const saveProgressButton = document.getElementById("save-progress");
const loadProgressButton = document.getElementById("load-progress");
const deleteProgressButton = document.getElementById("delete-progress");
const progressStatus = document.getElementById("progress-status");
const progressStorageKey = "chronide-clepsydra-progress";

const waterMechanism = {
  levels: [0.28, 0.48],
  targetLevel: 0.7,
  valve: 0,
  flowRate: 0.038,
  elapsed: 0,
  status: "running",
};
const siphonKeys = new Set();
const ringKeys = new Set();
const ringDialCenters = [374, 426, 478];
const ringDialY = 401;
let valvePointerActive = false;
let draggedRingIndex = -1;
let dragAngle = 0;
let dragTimestamp = 0;
let activePointerId = -1;
const ringMechanism = {
  targetAngle: 0,
  coupling: 2.1,
  damping: 0.65,
  tolerance: 0.18,
  gateDuration: 3,
  gateRemaining: 0,
  gateArmed: true,
  rings: [
    { angle: 1.7, startAngle: 1.7, velocity: 0, radius: 1, inertia: 1 },
    { angle: 2.9, startAngle: 2.9, velocity: 0, radius: 1.2, inertia: 1.44 },
    { angle: 4.1, startAngle: 4.1, velocity: 0, radius: 0.9, inertia: 0.81 },
  ],
};
const tutorial = {
  stage: "intro",
  hazardBaseline: 0,
};
const finalChallenge = {
  status: "locked",
  level: 1,
  maxLevel: 3,
  duration: 45,
  remaining: 45,
  hitPenalty: 4,
  failureReason: "",
};
const gameFeedback = {
  message: "",
  duration: 1.8,
  remaining: 0,
};
const marginaliaHazards = {
  elapsed: 0,
  progress: 0,
  hits: 0,
  graceTimer: 0,
  hazards: [
    {
      x: 820,
      startX: 820,
      baseY: 416,
      speed: -54,
      startSpeed: -54,
      minX: 96,
      maxX: 864,
      amplitude: 8,
      phase: 0.6,
      unlockAt: 0.08,
      opacity: 0,
      radius: 15,
    },
    {
      x: 140,
      startX: 140,
      baseY: 346,
      speed: 68,
      startSpeed: 68,
      minX: 96,
      maxX: 864,
      amplitude: 17,
      phase: 2.4,
      unlockAt: 0.42,
      opacity: 0,
      radius: 14,
    },
    {
      x: 790,
      startX: 790,
      baseY: 420,
      speed: -82,
      startSpeed: -82,
      minX: 96,
      maxX: 864,
      amplitude: 5,
      phase: 4.1,
      unlockAt: 0.76,
      opacity: 0,
      radius: 15,
    },
  ],
};

function drawScene() {
  const width = canvas.width;
  const height = canvas.height;
  const parchment = context.createLinearGradient(0, 0, width, height);
  parchment.addColorStop(0, "#b99e68");
  parchment.addColorStop(0.18, "#dec78f");
  parchment.addColorStop(0.5, "#cdb67d");
  parchment.addColorStop(0.82, "#d4bd82");
  parchment.addColorStop(1, "#a98a55");
  context.fillStyle = parchment;
  context.fillRect(0, 0, width, height);

  const agedEdges = context.createRadialGradient(
    width * 0.5,
    height * 0.48,
    height * 0.18,
    width * 0.5,
    height * 0.48,
    width * 0.7,
  );
  agedEdges.addColorStop(0, "rgba(255, 242, 194, 0)");
  agedEdges.addColorStop(1, "rgba(76, 47, 26, 0.3)");
  context.fillStyle = agedEdges;
  context.fillRect(0, 0, width, height);

  context.save();
  let grainSeed = 1287;
  context.globalAlpha = 0.13;
  context.fillStyle = "#3d2c1d";
  context.strokeStyle = "#f4e3b2";
  context.lineWidth = 0.7;
  for (let i = 0; i < 250; i++) {
    grainSeed = (grainSeed * 16807) % 2147483647;
    const x = (grainSeed / 2147483647) * width;
    grainSeed = (grainSeed * 16807) % 2147483647;
    const y = (grainSeed / 2147483647) * height;
    const length = 2 + (grainSeed % 15);
    if (i % 3 === 0) {
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + length, y + 0.5);
      context.stroke();
    } else {
      context.beginPath();
      context.arc(x, y, 0.7 + (grainSeed % 12) / 10, 0, Math.PI * 2);
      context.fill();
    }
  }
  context.restore();

  const ink = "#26343a";
  const red = "#7a3329";
  const gold = "#b69a52";

  context.strokeStyle = "#744f32";
  context.lineWidth = 18;
  context.strokeRect(9, 9, width - 18, height - 18);
  context.strokeStyle = "#d8c58f";
  context.lineWidth = 9;
  context.strokeRect(18, 18, width - 36, height - 36);
  context.strokeStyle = "#633f2c";
  context.lineWidth = 2;
  context.strokeRect(31, 31, width - 62, height - 62);

  context.save();
  context.fillStyle = gold;
  for (let x = 43; x < width - 42; x += 18) {
    context.beginPath();
    context.arc(x, 31, 1.5, 0, Math.PI * 2);
    context.arc(x, height - 31, 1.5, 0, Math.PI * 2);
    context.fill();
  }
  for (let y = 43; y < height - 42; y += 18) {
    context.beginPath();
    context.arc(31, y, 1.5, 0, Math.PI * 2);
    context.arc(width - 31, y, 1.5, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();

  context.save();
  context.strokeStyle = red;
  context.lineWidth = 1.5;
  for (let x = 70; x <= width - 70; x += 70) {
    for (const y of [31, height - 31]) {
      context.save();
      context.translate(x, y);
      context.rotate(Math.PI / 4);
      context.strokeRect(-3, -3, 6, 6);
      context.restore();
    }
  }
  context.restore();

  function drawCorner(cx, cy, sx, sy) {
    context.save();
    context.translate(cx, cy);
    context.scale(sx, sy);
    context.strokeStyle = red;
    context.fillStyle = red;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(0, 68);
    context.bezierCurveTo(18, 50, 14, 22, 66, 0);
    context.bezierCurveTo(42, 16, 38, 42, 68, 68);
    context.stroke();
    context.beginPath();
    context.arc(32, 32, 9, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.arc(32, 32, 3, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  drawCorner(48, 48, 1, 1);
  drawCorner(width - 48, 48, -1, 1);
  drawCorner(48, height - 48, 1, -1);
  drawCorner(width - 48, height - 48, -1, -1);

  context.fillStyle = ink;
  context.textAlign = "center";
  context.font = "24px Georgia, serif";
  context.fillText("CHRONIDE  CLEPSYDRA", width * 0.5, 82);
  context.font = "italic 13px Georgia, serif";
  context.fillStyle = red;
  context.fillText("Liber horarum & aquarum", width * 0.5, 104);

  context.strokeStyle = gold;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(330, 118);
  context.quadraticCurveTo(width * 0.5, 132, 630, 118);
  context.stroke();

  function drawIlluminatedStar(cx, cy, radius) {
    context.save();
    context.translate(cx, cy);
    context.strokeStyle = gold;
    context.fillStyle = "rgba(182, 154, 82, 0.2)";
    context.lineWidth = 1.5;
    context.beginPath();
    for (let i = 0; i < 24; i++) {
      const angle = (i * Math.PI) / 12;
      const r = i % 2 === 0 ? radius : radius * 0.72;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
    context.stroke();
    context.fillStyle = red;
    context.beginPath();
    context.arc(0, 0, radius * 0.32, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "#e0c47c";
    context.lineWidth = 1;
    context.beginPath();
    context.arc(0, 0, radius * 0.2, 0, Math.PI * 2);
    context.stroke();
    context.restore();
  }

  drawIlluminatedStar(width * 0.5, 154, 25);

  function drawAncientGlyph(x, y, symbol) {
    context.save();
    context.translate(x, y);
    context.strokeStyle = "#79533a";
    context.fillStyle = "#b69a52";
    context.lineWidth = 1.2;
    context.beginPath();
    context.arc(0, 0, 7, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.arc(0, 0, 4.5, 0, Math.PI * 2);
    context.stroke();

    if (symbol === "sun") {
      context.beginPath();
      context.arc(0, 0, 2, 0, Math.PI * 2);
      context.fill();
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4;
        context.beginPath();
        context.moveTo(Math.cos(angle) * 5, Math.sin(angle) * 5);
        context.lineTo(Math.cos(angle) * 8.5, Math.sin(angle) * 8.5);
        context.stroke();
      }
    } else if (symbol === "hourglass") {
      context.beginPath();
      context.moveTo(-3, -3);
      context.lineTo(3, -3);
      context.lineTo(-2, 0);
      context.lineTo(3, 3);
      context.lineTo(-3, 3);
      context.stroke();
    } else {
      context.beginPath();
      context.moveTo(-4, -2);
      context.quadraticCurveTo(-2, -4, 0, -2);
      context.quadraticCurveTo(2, 0, 4, -2);
      context.moveTo(-4, 2);
      context.quadraticCurveTo(-2, 0, 0, 2);
      context.quadraticCurveTo(2, 4, 4, 2);
      context.stroke();
    }
    context.restore();
  }

  for (const sideX of [40, width - 40]) {
    drawAncientGlyph(sideX, 220, "sun");
    drawAncientGlyph(sideX, 276, "hourglass");
    drawAncientGlyph(sideX, 332, "water");
  }

  context.save();
  context.strokeStyle = "rgba(122, 51, 41, 0.24)";
  context.fillStyle = "rgba(38, 52, 58, 0.28)";
  context.lineWidth = 1;
  for (let side = 0; side < 2; side++) {
    const x = side === 0 ? 56 : width - 56;
    for (let row = 0; row < 5; row++) {
      const y = 202 + row * 22;
      context.beginPath();
      context.moveTo(x, y);
      context.quadraticCurveTo(x + (side === 0 ? 8 : -8), y - 4, x + (side === 0 ? 16 : -16), y);
      context.stroke();
      context.beginPath();
      context.arc(x + (side === 0 ? 19 : -19), y, 1.3, 0, Math.PI * 2);
      context.fill();
    }
  }
  context.restore();

  function drawSeal(x, y, radius) {
    context.save();
    context.translate(x, y);
    context.fillStyle = "#6e2d27";
    context.strokeStyle = "#54251f";
    context.lineWidth = 2;
    for (const offset of [-11, 11]) {
      context.beginPath();
      context.moveTo(offset - 5, radius - 4);
      context.lineTo(offset - 7, radius + 24);
      context.lineTo(offset, radius + 19);
      context.lineTo(offset + 7, radius + 24);
      context.lineTo(offset + 5, radius - 4);
      context.closePath();
      context.fill();
      context.stroke();
      context.strokeStyle = "#bd8a55";
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(offset, radius);
      context.lineTo(offset, radius + 17);
      context.stroke();
      context.strokeStyle = "#54251f";
      context.lineWidth = 2;
    }

    const wax = context.createRadialGradient(-radius * 0.35, -radius * 0.45, 2, 0, 0, radius);
    wax.addColorStop(0, "#b65a40");
    wax.addColorStop(0.58, "#913d31");
    wax.addColorStop(1, "#642920");
    context.fillStyle = wax;
    context.beginPath();
    for (let i = 0; i < 32; i++) {
      const angle = (i * Math.PI) / 16;
      const edge = radius * (i % 2 === 0 ? 1 : 0.94);
      const px = Math.cos(angle) * edge;
      const py = Math.sin(angle) * edge;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
    context.stroke();
    context.strokeStyle = "#d4b578";
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, 0, radius - 8, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = "rgba(244, 211, 151, 0.65)";
    context.lineWidth = 1;
    context.beginPath();
    context.arc(-1, -1, radius - 12, Math.PI * 1.05, Math.PI * 1.8);
    context.stroke();
    context.fillStyle = "#d0ad73";
    context.beginPath();
    for (let i = 0; i < 16; i++) {
      const angle = i * Math.PI / 8;
      const r = i % 2 === 0 ? radius - 15 : radius - 20;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.stroke();
    context.fillStyle = "#d6bb7e";
    context.font = "bold 29px Georgia, serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("C", 0, 1);
    context.fillStyle = "rgba(65, 33, 27, 0.7)";
    context.font = "bold 29px Georgia, serif";
    context.fillText("C", 1.5, 3);
    context.fillStyle = "#e5cc91";
    context.font = "bold 29px Georgia, serif";
    context.fillText("C", 0, 1);
    context.restore();
  }

  drawSeal(112, 132, 38);
  drawSeal(width - 112, 132, 38);

  function drawLeafSprig(x, y, flip = 1) {
    context.save();
    context.translate(x, y);
    context.scale(flip, 1);
    context.strokeStyle = "#4d6349";
    context.fillStyle = "#596d50";
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(0, 75);
    context.quadraticCurveTo(48, 40, 92, 5);
    context.stroke();
    for (let i = 0; i < 6; i++) {
      const px = 12 + i * 13;
      const py = 68 - i * 11;
      context.beginPath();
      context.ellipse(px, py, 13, 5, -0.55, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.ellipse(px + 8, py - 7, 11, 4, 0.55, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  drawLeafSprig(76, 360);
  drawLeafSprig(width - 76, 360, -1);

  function drawVessel(x, y, scale = 1, waterLevel = 0.4) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.strokeStyle = "#26343a";
    context.lineWidth = 4;

    function vesselShape() {
      context.beginPath();
      context.moveTo(-22, -66);
      context.lineTo(22, -66);
      context.bezierCurveTo(20, -34, 25, -9, 34, 32);
      context.quadraticCurveTo(38, 48, 20, 54);
      context.quadraticCurveTo(0, 61, -20, 54);
      context.quadraticCurveTo(-38, 48, -34, 32);
      context.bezierCurveTo(-25, -9, -20, -34, -22, -66);
      context.closePath();
    }

    const ceramic = context.createLinearGradient(-34, 0, 34, 0);
    ceramic.addColorStop(0, "#897347");
    ceramic.addColorStop(0.28, "#c8b276");
    ceramic.addColorStop(0.72, "#b9a268");
    ceramic.addColorStop(1, "#75603d");
    context.fillStyle = ceramic;
    vesselShape();
    context.fill();
    context.stroke();

    context.save();
    vesselShape();
    context.clip();
    const water = context.createLinearGradient(0, 4, 0, 48);
    water.addColorStop(0, "rgba(78, 111, 111, 0.8)");
    water.addColorStop(1, "rgba(38, 70, 76, 0.94)");
    context.fillStyle = water;
    const surfaceY = 38 - waterLevel * 82;
    context.beginPath();
    context.moveTo(-40, surfaceY);
    context.quadraticCurveTo(-18, surfaceY - 3, 0, surfaceY);
    context.quadraticCurveTo(18, surfaceY + 3, 40, surfaceY - 1);
    context.lineTo(42, 64);
    context.lineTo(-42, 64);
    context.closePath();
    context.fill();
    context.strokeStyle = "rgba(224, 204, 148, 0.8)";
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(-24, surfaceY);
    context.quadraticCurveTo(0, surfaceY - 3, 24, surfaceY);
    context.stroke();
    context.restore();

    context.strokeStyle = "#26343a";
    context.lineWidth = 4;
    vesselShape();
    context.stroke();
    context.fillStyle = "#d1bd82";
    context.beginPath();
    context.ellipse(0, -66, 23, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    context.strokeStyle = "#814234";
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(0, 35, 29, 10, 0, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.arc(0, 35, 7, 0, Math.PI * 2);
    context.stroke();

    context.strokeStyle = "rgba(48, 55, 48, 0.7)";
    context.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) {
      const tickY = -30 + i * 10;
      const tickX = i < 2 ? 19 : 21 + (i - 2) * 2;
      context.beginPath();
      context.moveTo(tickX, tickY);
      context.lineTo(tickX + 5, tickY);
      context.stroke();
    }

    context.strokeStyle = "rgba(241, 220, 166, 0.7)";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-14, -52);
    context.quadraticCurveTo(-12, -25, -22, 4);
    context.stroke();

    context.fillStyle = "#b69a52";
    context.beginPath();
    context.arc(0, -3, 5, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "#814234";
    context.lineWidth = 1.5;
    context.stroke();
    context.restore();
  }

  drawVessel(260, 388, 1, waterMechanism.levels[0]);
  drawVessel(width - 260, 388, 1, waterMechanism.levels[1]);

  function drawClepsydra(x, y) {
    context.save();
    context.translate(x, y);

    context.strokeStyle = "#70512e";
    context.fillStyle = "#b69a52";
    context.lineWidth = 4;
    context.fillRect(-49, -61, 8, 120);
    context.fillRect(41, -61, 8, 120);
    context.strokeRect(-49, -61, 8, 120);
    context.strokeRect(41, -61, 8, 120);

    context.fillStyle = "#d1b56c";
    context.fillRect(-55, -65, 110, 7);
    context.fillRect(-55, 58, 110, 8);
    context.strokeStyle = "#65432b";
    context.lineWidth = 2;
    context.strokeRect(-55, -65, 110, 7);
    context.strokeRect(-55, 58, 110, 8);

    for (let i = 0; i < 8; i++) {
      const tickY = -48 + i * 13;
      context.strokeStyle = i % 2 === 0 ? "#f0d58b" : "#805438";
      context.lineWidth = i % 2 === 0 ? 2 : 1;
      context.beginPath();
      context.moveTo(-38, tickY);
      context.lineTo(-30, tickY);
      context.stroke();
    }

    context.strokeStyle = "#26343a";
    context.lineWidth = 3;
    context.fillStyle = "rgba(185, 218, 204, 0.22)";
    context.beginPath();
    context.moveTo(-22, -54);
    context.bezierCurveTo(-21, -22, -34, -11, -9, -2);
    context.quadraticCurveTo(0, 2, 9, -2);
    context.bezierCurveTo(34, -11, 21, -22, 22, -54);
    context.lineTo(-22, -54);
    context.closePath();
    context.fill();
    context.stroke();
    context.beginPath();
    context.moveTo(-9, 2);
    context.bezierCurveTo(-34, 13, -21, 24, -22, 54);
    context.lineTo(22, 54);
    context.bezierCurveTo(21, 24, 34, 13, 9, 2);
    context.quadraticCurveTo(0, -2, -9, 2);
    context.closePath();
    context.fill();
    context.stroke();

    context.save();
    context.beginPath();
    context.moveTo(-20, -48);
    context.bezierCurveTo(-18, -22, -29, -13, -7, -4);
    context.quadraticCurveTo(0, -1, 7, -4);
    context.bezierCurveTo(29, -13, 18, -22, 20, -48);
    context.lineTo(-20, -48);
    context.closePath();
    context.clip();
    context.fillStyle = "rgba(67, 117, 119, 0.78)";
    context.beginPath();
    context.moveTo(-30, -21);
    context.quadraticCurveTo(-12, -25, 0, -20);
    context.quadraticCurveTo(12, -15, 30, -21);
    context.lineTo(30, 0);
    context.lineTo(-30, 0);
    context.closePath();
    context.fill();
    context.restore();

    context.save();
    context.beginPath();
    context.moveTo(-8, 3);
    context.quadraticCurveTo(0, 7, 8, 3);
    context.bezierCurveTo(28, 13, 18, 23, 20, 49);
    context.lineTo(-20, 49);
    context.bezierCurveTo(-18, 23, -28, 13, -8, 3);
    context.closePath();
    context.clip();
    context.fillStyle = "rgba(67, 117, 119, 0.58)";
    context.fillRect(-28, 29, 56, 24);
    context.restore();

    context.fillStyle = "#397276";
    context.beginPath();
    context.moveTo(0, -2);
    context.bezierCurveTo(7, 6, 5, 10, 0, 13);
    context.bezierCurveTo(-5, 10, -7, 6, 0, -2);
    context.fill();
    context.strokeStyle = "#d8c077";
    context.lineWidth = 1.5;
    context.stroke();

    for (const gearX of [-53, 53]) {
      context.fillStyle = "#9c4937";
      context.strokeStyle = "#65432b";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(gearX, 0, 9, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      context.strokeStyle = "#e0c47c";
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(gearX, 0, 4, 0, Math.PI * 2);
      context.stroke();
      for (let tooth = 0; tooth < 8; tooth++) {
        const angle = (tooth * Math.PI) / 4;
        context.beginPath();
        context.moveTo(gearX + Math.cos(angle) * 9, Math.sin(angle) * 9);
        context.lineTo(gearX + Math.cos(angle) * 12, Math.sin(angle) * 12);
        context.stroke();
      }
    }
    context.restore();
  }

  drawClepsydra(width * 0.5, 267);

}

const platforms = [
  { x: 70, y: 476, width: 820, height: 18 },
  { x: 135, y: 390, width: 170, height: 14 },
  { x: 395, y: 350, width: 170, height: 14 },
  { x: 655, y: 390, width: 170, height: 14 },
];

const player = {
  x: 100,
  y: 428,
  width: 30,
  height: 48,
  velocityX: 0,
  velocityY: 0,
  grounded: true,
  facing: 1,
};

const keys = new Set();
const acceleration = 980;
const maxSpeed = 260;
const friction = 0.82;
const gravity = 1450;
const jumpSpeed = 560;
const terminalFallSpeed = 900;
const jumpBufferDuration = 0.12;
const coyoteTimeDuration = 0.1;
const jumpCodes = ["ArrowUp", "KeyW", "Space"];
const ringControlKeys = ["KeyJ", "KeyK", "KeyL"];
const ringTorqueDirections = [1, -1, 1];
let jumpBufferTimer = 0;
let coyoteTimer = 0;
let footstepTimer = 0;
let gamePaused = false;
let progressExists = false;
let progressIsValid = false;
let lastAutosaveTime = 0;

function canPauseGame() {
  return (
    tutorial.stage !== "intro" &&
    finalChallenge.status !== "won" &&
    finalChallenge.status !== "failed"
  );
}

function updatePauseButton() {
  const disabled = !gamePaused && !canPauseGame();
  const pressed = String(gamePaused);
  const text = gamePaused ? "RESUME" : "PAUSE";
  if (pauseButton.disabled !== disabled) pauseButton.disabled = disabled;
  if (pauseButton.getAttribute("aria-pressed") !== pressed) {
    pauseButton.setAttribute("aria-pressed", pressed);
  }
  if (pauseButton.textContent !== text) pauseButton.textContent = text;
}

function setGamePaused(paused) {
  if (paused === gamePaused || (paused && !canPauseGame())) return;

  if (paused && activePointerId !== -1) {
    const pointerId = activePointerId;
    activePointerId = -1;
    if (canvas.hasPointerCapture(pointerId)) {
      canvas.releasePointerCapture(pointerId);
    }
  }
  gamePaused = paused;
  keys.clear();
  siphonKeys.clear();
  ringKeys.clear();
  valvePointerActive = false;
  draggedRingIndex = -1;
  jumpBufferTimer = 0;
  updatePauseButton();

  if (gamePaused) {
    audio.pause();
    if (progressAutosaveInput.checked) saveProgress(true);
  } else {
    audio.resume();
  }
}

pauseButton.addEventListener("click", () => {
  setGamePaused(!gamePaused);
  if (!gamePaused) canvas.focus({ preventScroll: true });
});

function isProgressObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isProgressNumber(value, minimum, maximum) {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= minimum &&
    value <= maximum
  );
}

function isValidProgress(progress) {
  if (
    !isProgressObject(progress) ||
    progress.version !== 1 ||
    typeof progress.savedAt !== "string" ||
    !Number.isFinite(Date.parse(progress.savedAt))
  ) {
    return false;
  }

  const {
    tutorial: savedTutorial,
    water,
    rings,
    challenge,
    hazards,
    player: savedPlayer,
  } = progress;
  const validStages = ["water", "rings", "gate", "complete"];
  const validWaterStatuses = ["running", "balanced", "overflow"];
  const validChallengeStatuses = ["locked", "playing", "won", "failed"];

  return (
    isProgressObject(savedTutorial) &&
    validStages.includes(savedTutorial.stage) &&
    isProgressNumber(savedTutorial.hazardBaseline, 0, 1) &&
    isProgressObject(water) &&
    Array.isArray(water.levels) &&
    water.levels.length === 2 &&
    water.levels.every((level) => isProgressNumber(level, 0, 1.5)) &&
    isProgressNumber(water.valve, -1, 1) &&
    isProgressNumber(water.flowRate, 0, 1) &&
    isProgressNumber(water.elapsed, 0, 1e9) &&
    validWaterStatuses.includes(water.status) &&
    isProgressObject(rings) &&
    isProgressNumber(rings.gateRemaining, 0, ringMechanism.gateDuration) &&
    typeof rings.gateArmed === "boolean" &&
    Array.isArray(rings.rings) &&
    rings.rings.length === ringMechanism.rings.length &&
    rings.rings.every(
      (ring) =>
        isProgressObject(ring) &&
        isProgressNumber(ring.angle, -1e7, 1e7) &&
        isProgressNumber(ring.velocity, -1e4, 1e4),
    ) &&
    isProgressObject(challenge) &&
    validChallengeStatuses.includes(challenge.status) &&
    Number.isInteger(challenge.level) &&
    challenge.level >= 1 &&
    challenge.level <= finalChallenge.maxLevel &&
    isProgressNumber(challenge.duration, 35, 45) &&
    isProgressNumber(challenge.remaining, 0, challenge.duration) &&
    isProgressNumber(challenge.hitPenalty, 1, 100) &&
    typeof challenge.failureReason === "string" &&
    challenge.failureReason.length <= 100 &&
    isProgressObject(hazards) &&
    isProgressNumber(hazards.elapsed, 0, 1e9) &&
    isProgressNumber(hazards.progress, 0, 1) &&
    Number.isInteger(hazards.hits) &&
    hazards.hits >= 0 &&
    hazards.hits <= 1e6 &&
    isProgressNumber(hazards.graceTimer, 0, 10) &&
    Array.isArray(hazards.items) &&
    hazards.items.length === marginaliaHazards.hazards.length &&
    hazards.items.every(
      (hazard) =>
        isProgressObject(hazard) &&
        isProgressNumber(hazard.x, 0, canvas.width) &&
        isProgressNumber(hazard.speed, -1e3, 1e3) &&
        isProgressNumber(hazard.y, 0, canvas.height) &&
        isProgressNumber(hazard.opacity, 0, 1),
    ) &&
    isProgressObject(savedPlayer) &&
    isProgressNumber(savedPlayer.x, -100, canvas.width + 100) &&
    isProgressNumber(savedPlayer.y, -1e3, canvas.height + 200) &&
    isProgressNumber(savedPlayer.velocityX, -1e4, 1e4) &&
    isProgressNumber(savedPlayer.velocityY, -1e4, 1e4) &&
    typeof savedPlayer.grounded === "boolean" &&
    (savedPlayer.facing === -1 || savedPlayer.facing === 1)
  );
}

function readProgressSlot() {
  let serialized;
  try {
    serialized = window.localStorage.getItem(progressStorageKey);
  } catch (error) {
    return {
      exists: false,
      valid: false,
      progress: null,
      error: `Could not read saved progress: ${error.message}`,
    };
  }

  if (serialized === null) {
    return { exists: false, valid: false, progress: null, error: "" };
  }

  try {
    const progress = JSON.parse(serialized);
    if (!isValidProgress(progress)) {
      return {
        exists: true,
        valid: false,
        progress: null,
        error: "Saved progress is damaged or incompatible.",
      };
    }
    return { exists: true, valid: true, progress, error: "" };
  } catch (error) {
    return {
      exists: true,
      valid: false,
      progress: null,
      error: `Could not read saved progress: ${error.message}`,
    };
  }
}

function canSaveProgress() {
  return tutorial.stage !== "intro";
}

function updateProgressControls() {
  const saveDisabled = !canSaveProgress();
  const loadDisabled = !progressIsValid;
  const deleteDisabled = !progressExists;
  if (saveProgressButton.disabled !== saveDisabled) {
    saveProgressButton.disabled = saveDisabled;
  }
  if (loadProgressButton.disabled !== loadDisabled) {
    loadProgressButton.disabled = loadDisabled;
  }
  if (deleteProgressButton.disabled !== deleteDisabled) {
    deleteProgressButton.disabled = deleteDisabled;
  }
}

function refreshProgressAvailability() {
  const slot = readProgressSlot();
  progressExists = slot.exists;
  progressIsValid = slot.valid;
  if (slot.error) {
    progressStatus.textContent = slot.error;
  } else if (slot.valid) {
    progressStatus.textContent =
      `Saved progress found (${new Date(slot.progress.savedAt).toLocaleString()}).`;
  } else {
    progressStatus.textContent = "No saved progress yet.";
  }
  updateProgressControls();
}

function createProgressSnapshot(savedAt) {
  return {
    version: 1,
    savedAt,
    tutorial: {
      stage: tutorial.stage,
      hazardBaseline: tutorial.hazardBaseline,
    },
    water: {
      levels: [...waterMechanism.levels],
      valve: waterMechanism.valve,
      flowRate: waterMechanism.flowRate,
      elapsed: waterMechanism.elapsed,
      status: waterMechanism.status,
    },
    rings: {
      gateRemaining: ringMechanism.gateRemaining,
      gateArmed: ringMechanism.gateArmed,
      rings: ringMechanism.rings.map(({ angle, velocity }) => ({
        angle,
        velocity,
      })),
    },
    challenge: {
      status: finalChallenge.status,
      level: finalChallenge.level,
      duration: finalChallenge.duration,
      remaining: finalChallenge.remaining,
      hitPenalty: finalChallenge.hitPenalty,
      failureReason: finalChallenge.failureReason,
    },
    hazards: {
      elapsed: marginaliaHazards.elapsed,
      progress: marginaliaHazards.progress,
      hits: marginaliaHazards.hits,
      graceTimer: marginaliaHazards.graceTimer,
      items: marginaliaHazards.hazards.map(
        ({ x, speed, y, baseY, opacity }) => ({
          x,
          speed,
          y: Number.isFinite(y) ? y : baseY,
          opacity,
        }),
      ),
    },
    player: {
      x: player.x,
      y: player.y,
      velocityX: player.velocityX,
      velocityY: player.velocityY,
      grounded: player.grounded,
      facing: player.facing,
    },
  };
}

function saveProgress(isAutosave = false) {
  if (!canSaveProgress()) {
    progressStatus.textContent = "Begin a lesson before saving progress.";
    return false;
  }

  const savedAt = new Date().toISOString();
  const snapshot = createProgressSnapshot(savedAt);
  if (!isValidProgress(snapshot)) {
    progressStatus.textContent = "Current game state cannot be saved safely.";
    return false;
  }
  try {
    window.localStorage.setItem(progressStorageKey, JSON.stringify(snapshot));
    progressExists = true;
    progressIsValid = true;
    lastAutosaveTime = performance.now();
    progressStatus.textContent =
      `${isAutosave ? "Auto-saved" : "Progress saved"} at ${new Date(savedAt).toLocaleTimeString()}.`;
    updateProgressControls();
    return true;
  } catch (error) {
    progressStatus.textContent = `Could not save progress: ${error.message}`;
    return false;
  }
}

function loadProgress() {
  const slot = readProgressSlot();
  progressExists = slot.exists;
  progressIsValid = slot.valid;
  if (!slot.valid) {
    progressStatus.textContent = slot.error || "No saved progress to load.";
    updateProgressControls();
    return;
  }
  if (canSaveProgress() && !window.confirm("Load saved progress?")) {
    return;
  }

  const saved = slot.progress;
  let savePreservationError = "";
  try {
    window.localStorage.setItem(progressStorageKey, JSON.stringify(saved));
  } catch (error) {
    savePreservationError =
      `Progress loaded, but the save could not be preserved: ${error.message}`;
  }
  waterMechanism.levels = [...saved.water.levels];
  waterMechanism.valve = saved.water.valve;
  waterMechanism.flowRate = saved.water.flowRate;
  waterMechanism.elapsed = saved.water.elapsed;
  waterMechanism.status = saved.water.status;

  ringMechanism.gateRemaining = saved.rings.gateRemaining;
  ringMechanism.gateArmed = saved.rings.gateArmed;
  ringMechanism.rings.forEach((ring, index) => {
    ring.angle = saved.rings.rings[index].angle;
    ring.velocity = saved.rings.rings[index].velocity;
  });

  tutorial.stage = saved.tutorial.stage;
  tutorial.hazardBaseline = saved.tutorial.hazardBaseline;
  finalChallenge.status = saved.challenge.status;
  finalChallenge.level = saved.challenge.level;
  finalChallenge.duration = saved.challenge.duration;
  finalChallenge.remaining = saved.challenge.remaining;
  finalChallenge.hitPenalty = saved.challenge.hitPenalty;
  finalChallenge.failureReason = saved.challenge.failureReason;

  marginaliaHazards.elapsed = saved.hazards.elapsed;
  marginaliaHazards.progress = saved.hazards.progress;
  marginaliaHazards.hits = saved.hazards.hits;
  marginaliaHazards.graceTimer = saved.hazards.graceTimer;
  marginaliaHazards.hazards.forEach((hazard, index) => {
    const savedHazard = saved.hazards.items[index];
    hazard.x = savedHazard.x;
    hazard.speed = savedHazard.speed;
    hazard.y = savedHazard.y;
    hazard.opacity = savedHazard.opacity;
  });

  player.x = saved.player.x;
  player.y = saved.player.y;
  player.velocityX = saved.player.velocityX;
  player.velocityY = saved.player.velocityY;
  player.grounded = saved.player.grounded;
  player.facing = saved.player.facing;

  keys.clear();
  siphonKeys.clear();
  ringKeys.clear();
  valvePointerActive = false;
  draggedRingIndex = -1;
  activePointerId = -1;
  jumpBufferTimer = 0;
  coyoteTimer = player.grounded ? coyoteTimeDuration : 0;
  footstepTimer = 0;
  gameFeedback.message = "";
  gameFeedback.remaining = 0;
  gamePaused = gamePaused && canPauseGame();
  updatePauseButton();
  lastAutosaveTime = performance.now();
  progressStatus.textContent =
    savePreservationError ||
    `Progress loaded from ${new Date(saved.savedAt).toLocaleString()}.`;
  showGameFeedback("PROGRESS LOADED");
  updateProgressControls();

  if (gamePaused) audio.pause();
  else {
    audio.resume();
    canvas.focus({ preventScroll: true });
  }
}

function deleteSavedProgress() {
  if (!progressExists) return;
  const autosaveEnabled = progressAutosaveInput.checked;
  const message = autosaveEnabled
    ? "Delete saved progress and turn off auto-save?"
    : "Delete saved game progress?";
  if (!window.confirm(message)) return;

  if (autosaveEnabled) {
    progressAutosaveInput.checked = false;
    progressAutosaveInput.dispatchEvent(
      new Event("change", { bubbles: true }),
    );
  }
  try {
    window.localStorage.removeItem(progressStorageKey);
    progressExists = false;
    progressIsValid = false;
    progressStatus.textContent = "Saved progress deleted.";
    updateProgressControls();
  } catch (error) {
    progressStatus.textContent = `Could not delete saved progress: ${error.message}`;
  }
}

function updateAutosave(currentTime) {
  if (
    !progressAutosaveInput.checked ||
    gamePaused ||
    !canSaveProgress() ||
    currentTime - lastAutosaveTime < 10000
  ) {
    return;
  }
  lastAutosaveTime = currentTime;
  saveProgress(true);
}

saveProgressButton.addEventListener("click", () => saveProgress());
loadProgressButton.addEventListener("click", loadProgress);
deleteProgressButton.addEventListener("click", deleteSavedProgress);
progressAutosaveInput.addEventListener("change", () => {
  if (progressAutosaveInput.checked && canSaveProgress()) {
    saveProgress(true);
  }
});
window.addEventListener("pagehide", () => {
  if (progressAutosaveInput.checked && canSaveProgress()) {
    saveProgress(true);
  }
});

function showGameFeedback(message) {
  gameFeedback.message = message;
  gameFeedback.remaining = gameFeedback.duration;
}

function restartCurrentGame() {
  audio.play("restart");
  keys.clear();
  siphonKeys.clear();
  ringKeys.clear();
  valvePointerActive = false;
  draggedRingIndex = -1;
  activePointerId = -1;

  if (tutorial.stage === "complete" && finalChallenge.status !== "locked") {
    if (
      finalChallenge.status === "won" &&
      finalChallenge.level === finalChallenge.maxLevel
    ) {
      finalChallenge.level = 1;
    }
    startFinalChallenge();
    showGameFeedback(`LEVEL ${finalChallenge.level} RESTARTED`);
    return;
  }

  const restartLesson = tutorial.stage !== "intro";
  resetWaterMechanism();
  resetPuzzleRings();
  resetMarginaliaHazards();
  tutorial.stage = restartLesson ? "water" : "intro";
  tutorial.hazardBaseline = 0;
  finalChallenge.status = "locked";
  finalChallenge.remaining = finalChallenge.duration;
  finalChallenge.failureReason = "";
  resetPlayer();
  if (restartLesson) showGameFeedback("LESSON RESTARTED");
}

window.addEventListener("keydown", (event) => {
  if (event.code === "KeyP" || event.code === "Escape") {
    event.preventDefault();
    if (!event.repeat) setGamePaused(!gamePaused);
    return;
  }
  if (
    gamePaused ||
    (event.target instanceof Element &&
      event.target.closest(".game-controls"))
  ) {
    return;
  }
  if (
    [
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
      "KeyA",
      "KeyD",
      "KeyW",
      "Space",
      "KeyQ",
      "KeyE",
      "Enter",
      "KeyR",
      ...ringControlKeys,
    ].includes(event.code)
  ) {
    event.preventDefault();
  }
  keys.add(event.code);
  if (event.code === "KeyQ" || event.code === "KeyE") {
    siphonKeys.add(event.code);
    if (!event.repeat) audio.play("water");
  }
  if (ringControlKeys.includes(event.code)) {
    ringKeys.add(event.code);
    if (!event.repeat) audio.play("gear");
  }
  if (event.code === "Enter" && !event.repeat) {
    if (tutorial.stage === "intro") {
      tutorial.stage = "water";
      audio.play("start");
      if (progressAutosaveInput.checked) saveProgress(true);
    } else if (
      tutorial.stage === "complete" &&
      finalChallenge.status === "won"
    ) {
      advanceFinalLevel();
    }
  }
  if (event.code === "KeyR" && !event.repeat) {
    restartCurrentGame();
  }
  if (jumpCodes.includes(event.code) && !event.repeat) {
    jumpBufferTimer = jumpBufferDuration;
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.code);
  siphonKeys.delete(event.code);
  ringKeys.delete(event.code);
});

window.addEventListener("blur", () => {
  keys.clear();
  siphonKeys.clear();
  ringKeys.clear();
  valvePointerActive = false;
  draggedRingIndex = -1;
  activePointerId = -1;
  setGamePaused(true);
  if (!gamePaused) audio.pause();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    setGamePaused(true);
    if (!gamePaused) audio.pause();
  }
});

function getCanvasPoint(event) {
  const bounds = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - bounds.left) / bounds.width) * canvas.width,
    y: ((event.clientY - bounds.top) / bounds.height) * canvas.height,
  };
}

function setValveFromPoint(point) {
  waterMechanism.valve = Math.max(
    -1,
    Math.min(1, ((point.x - 374) / 212) * 2 - 1),
  );
}

function getDialAngle(point, ringIndex) {
  return Math.atan2(
    point.x - ringDialCenters[ringIndex],
    ringDialY - point.y,
  );
}

canvas.addEventListener("pointerdown", (event) => {
  if (gamePaused) return;
  if (event.button !== 0) return;
  event.preventDefault();
  const point = getCanvasPoint(event);

  if (
    tutorial.stage === "intro" &&
    point.x >= 300 &&
    point.x <= 660 &&
    point.y >= 345 &&
    point.y <= 382
  ) {
    tutorial.stage = "water";
    audio.play("start");
    if (progressAutosaveInput.checked) saveProgress(true);
    return;
  }

  if (
    tutorial.stage === "complete" &&
    point.x >= 280 &&
    point.x <= 680 &&
    point.y >= 310 &&
    point.y <= 346
  ) {
    if (finalChallenge.status === "won") {
      if (finalChallenge.level < finalChallenge.maxLevel) {
        advanceFinalLevel();
      } else {
        restartCurrentGame();
      }
    } else if (finalChallenge.status === "failed") {
      restartCurrentGame();
    }
    return;
  }

  if (
    tutorial.stage === "water" ||
    finalChallenge.status === "playing"
  ) {
    if (
      waterMechanism.status === "running" &&
      point.x >= 370 &&
      point.x <= 590 &&
      point.y >= 464 &&
      point.y <= 494
    ) {
      valvePointerActive = true;
      activePointerId = event.pointerId;
      setValveFromPoint(point);
      audio.play("water");
      canvas.setPointerCapture(event.pointerId);
      return;
    }
  }

  if (
    tutorial.stage !== "rings" &&
    tutorial.stage !== "gate" &&
    finalChallenge.status !== "playing"
  ) {
    return;
  }

  for (let i = 0; i < ringDialCenters.length; i++) {
    const offsetX = point.x - ringDialCenters[i];
    const offsetY = point.y - ringDialY;
    if (offsetX * offsetX + offsetY * offsetY > 20 * 20) continue;

    draggedRingIndex = i;
    activePointerId = event.pointerId;
    dragAngle = getDialAngle(point, i);
    dragTimestamp = event.timeStamp;
    ringMechanism.rings[i].angle = dragAngle;
    ringMechanism.rings[i].velocity = 0;
    audio.play("gear");
    canvas.setPointerCapture(event.pointerId);
    return;
  }
});

canvas.addEventListener("pointermove", (event) => {
  if (event.pointerId !== activePointerId) return;
  const point = getCanvasPoint(event);

  if (valvePointerActive) {
    setValveFromPoint(point);
    return;
  }
  if (draggedRingIndex < 0) return;

  const angle = getDialAngle(point, draggedRingIndex);
  const difference = Math.atan2(
    Math.sin(angle - dragAngle),
    Math.cos(angle - dragAngle),
  );
  const elapsed = Math.max(0.016, (event.timeStamp - dragTimestamp) / 1000);
  const ring = ringMechanism.rings[draggedRingIndex];
  ring.angle += difference;
  ring.velocity = Math.max(-8, Math.min(8, difference / elapsed));
  dragAngle = angle;
  dragTimestamp = event.timeStamp;
});

function finishPointerInput(event) {
  if (event.pointerId !== activePointerId) return;
  valvePointerActive = false;
  draggedRingIndex = -1;
  activePointerId = -1;
}

canvas.addEventListener("pointerup", finishPointerInput);
canvas.addEventListener("pointercancel", finishPointerInput);

function resetPlayer() {
  player.x = 100;
  player.y = 428;
  player.velocityX = 0;
  player.velocityY = 0;
  player.grounded = true;
  jumpBufferTimer = 0;
  coyoteTimer = coyoteTimeDuration;
}

function resetWaterMechanism() {
  waterMechanism.levels[0] = 0.28;
  waterMechanism.levels[1] = 0.48;
  waterMechanism.valve = 0;
  waterMechanism.flowRate = 0.038;
  waterMechanism.elapsed = 0;
  waterMechanism.status = "running";
}

function resetPuzzleRings() {
  for (const ring of ringMechanism.rings) {
    ring.angle = ring.startAngle;
    ring.velocity = 0;
  }
  ringMechanism.gateRemaining = 0;
  ringMechanism.gateArmed = true;
}

function resetMarginaliaHazards() {
  marginaliaHazards.elapsed = 0;
  marginaliaHazards.progress = 0;
  marginaliaHazards.hits = 0;
  marginaliaHazards.graceTimer = 0;
  for (const hazard of marginaliaHazards.hazards) {
    hazard.x = hazard.startX;
    hazard.speed = hazard.startSpeed;
    hazard.y = hazard.baseY;
    hazard.opacity = 0;
  }
}

function startFinalChallenge() {
  tutorial.stage = "complete";
  tutorial.hazardBaseline = 0;
  finalChallenge.duration = Math.max(
    35,
    45 - (finalChallenge.level - 1) * 5,
  );
  finalChallenge.hitPenalty = 4 + finalChallenge.level - 1;
  resetWaterMechanism();
  waterMechanism.levels[0] = 0.32;
  waterMechanism.levels[1] = 0.43;
  waterMechanism.flowRate = 0.052 + (finalChallenge.level - 1) * 0.004;
  resetPuzzleRings();
  resetMarginaliaHazards();
  finalChallenge.status = "playing";
  finalChallenge.remaining = finalChallenge.duration;
  finalChallenge.failureReason = "";
  resetPlayer();
}

function advanceFinalLevel() {
  if (
    finalChallenge.status !== "won" ||
    finalChallenge.level >= finalChallenge.maxLevel
  ) {
    return;
  }
  finalChallenge.level++;
  startFinalChallenge();
  audio.play("level");
  showGameFeedback(`LEVEL ${finalChallenge.level} UNSEALED`);
}

function getPuzzleProgress() {
  const averageLevel =
    (waterMechanism.levels[0] + waterMechanism.levels[1]) / 2;
  const waterProgress = Math.max(
    0,
    Math.min(1, (averageLevel - 0.38) / 0.34),
  );
  const furthestRingTurn = Math.max(
    ...ringMechanism.rings.map((ring) =>
      Math.abs(ring.angle - ring.startAngle),
    ),
  );
  const ringProgress = Math.min(1, furthestRingTurn / (Math.PI * 2));
  return Math.max(waterProgress, ringProgress);
}

function updateWaterMechanism(deltaTime) {
  if (
    tutorial.stage === "intro" ||
    finalChallenge.status === "won" ||
    finalChallenge.status === "failed"
  ) {
    return;
  }
  if (waterMechanism.status !== "running") return;

  const steering =
    Number(siphonKeys.has("KeyE")) - Number(siphonKeys.has("KeyQ"));
  waterMechanism.valve = Math.max(
    -1,
    Math.min(1, waterMechanism.valve + steering * deltaTime * 1.25),
  );
  waterMechanism.elapsed += deltaTime;

  const leftShare = (1 - waterMechanism.valve) / 2;
  waterMechanism.levels[0] +=
    waterMechanism.flowRate * leftShare * deltaTime;
  waterMechanism.levels[1] +=
    waterMechanism.flowRate * (1 - leftShare) * deltaTime;

  if (waterMechanism.levels.some((level) => level >= 0.9)) {
    waterMechanism.status = "overflow";
    if (finalChallenge.status !== "playing") audio.play("lose");
  } else if (
    waterMechanism.levels.every(
      (level) =>
        level >= waterMechanism.targetLevel - 0.015 &&
        level <= waterMechanism.targetLevel + 0.05,
    )
  ) {
    waterMechanism.status = "balanced";
    audio.play("balance");
    if (tutorial.stage === "water") {
      tutorial.stage = "rings";
    }
  }
}

function updatePuzzleRings(deltaTime) {
  if (
    tutorial.stage === "intro" ||
    tutorial.stage === "water" ||
    finalChallenge.status === "won" ||
    finalChallenge.status === "failed"
  ) {
    return;
  }

  for (let i = 0; i < ringMechanism.rings.length; i++) {
    const ring = ringMechanism.rings[i];
    if (ringKeys.has(ringControlKeys[i])) {
      ring.velocity += ringTorqueDirections[i] * 3.4 * deltaTime;
    }
  }

  for (let i = 0; i < ringMechanism.rings.length - 1; i++) {
    const first = ringMechanism.rings[i];
    const second = ringMechanism.rings[i + 1];
    const meshSpeed = first.velocity * first.radius + second.velocity * second.radius;
    const transferredImpulse = meshSpeed * ringMechanism.coupling * deltaTime;
    first.velocity -=
      (transferredImpulse * first.radius) / first.inertia;
    second.velocity -=
      (transferredImpulse * second.radius) / second.inertia;
  }

  const damping = Math.exp(-ringMechanism.damping * deltaTime);
  for (const ring of ringMechanism.rings) {
    ring.velocity *= damping;
    ring.angle += ring.velocity * deltaTime;
  }

  const aligned = ringMechanism.rings.every((ring) => {
    const difference = Math.atan2(
      Math.sin(ring.angle - ringMechanism.targetAngle),
      Math.cos(ring.angle - ringMechanism.targetAngle),
    );
    return Math.abs(difference) <= ringMechanism.tolerance;
  });

  if (ringMechanism.gateRemaining > 0) {
    ringMechanism.gateRemaining = Math.max(
      0,
      ringMechanism.gateRemaining - deltaTime,
    );
  } else if (aligned && ringMechanism.gateArmed) {
    ringMechanism.gateRemaining = ringMechanism.gateDuration;
    ringMechanism.gateArmed = false;
    audio.play("gate");
  } else if (!aligned) {
    ringMechanism.gateArmed = true;
  }

  if (tutorial.stage === "rings" && ringMechanism.gateRemaining > 0) {
    tutorial.stage = "gate";
    tutorial.hazardBaseline = getPuzzleProgress();
  }
  if (tutorial.stage === "gate" && ringMechanism.gateRemaining === 0) {
    tutorial.stage = "complete";
    startFinalChallenge();
    showGameFeedback("LEVEL 1 CHALLENGE BEGINS");
  }
}

function updateMarginaliaHazards(deltaTime) {
  if (
    tutorial.stage !== "complete" ||
    finalChallenge.status !== "playing"
  ) {
    marginaliaHazards.progress = 0;
    for (const hazard of marginaliaHazards.hazards) {
      hazard.opacity = 0;
    }
    return;
  }

  marginaliaHazards.elapsed += deltaTime;
  marginaliaHazards.graceTimer = Math.max(
    0,
    marginaliaHazards.graceTimer - deltaTime,
  );

  const puzzleProgress = Math.max(
    0,
    getPuzzleProgress() - tutorial.hazardBaseline,
  );
  const timeProgress = Math.min(1, marginaliaHazards.elapsed / 12);
  marginaliaHazards.progress = Math.max(
    marginaliaHazards.progress,
    puzzleProgress,
    timeProgress,
  );

  const pressure =
    1 - finalChallenge.remaining / finalChallenge.duration;
  const hazardEscalation = 0.45 + (finalChallenge.level - 1) * 0.15;
  for (const hazard of marginaliaHazards.hazards) {
    hazard.speed =
      Math.sign(hazard.speed) *
      Math.abs(hazard.startSpeed) *
      (1 + pressure * hazardEscalation);
    hazard.x += hazard.speed * deltaTime;
    if (hazard.x < hazard.minX) {
      hazard.x = hazard.minX;
      hazard.speed = Math.abs(hazard.speed);
    } else if (hazard.x > hazard.maxX) {
      hazard.x = hazard.maxX;
      hazard.speed = -Math.abs(hazard.speed);
    }

    hazard.y =
      hazard.baseY +
      Math.sin(marginaliaHazards.elapsed * 2 + hazard.phase) *
        hazard.amplitude;
    const activation = Math.max(
      0,
      Math.min(1, (marginaliaHazards.progress - hazard.unlockAt) / 0.14),
    );
    const fade =
      (Math.sin(
        marginaliaHazards.elapsed *
          (2.4 + pressure + (finalChallenge.level - 1) * 0.15) +
          hazard.phase,
      ) +
        1) /
      2;
    hazard.opacity = activation * fade;
  }
}

function updateFinalChallenge(deltaTime) {
  if (finalChallenge.status !== "playing") return;

  const previousStatus = finalChallenge.status;
  finalChallenge.remaining = Math.max(
    0,
    finalChallenge.remaining - deltaTime,
  );
  if (waterMechanism.status === "overflow") {
    finalChallenge.status = "failed";
    finalChallenge.failureReason = "VESSEL OVERFLOW";
  } else if (
    waterMechanism.status === "balanced" &&
    ringMechanism.gateRemaining > 0
  ) {
    finalChallenge.status = "won";
  } else if (finalChallenge.remaining === 0) {
    finalChallenge.status = "failed";
    finalChallenge.failureReason = "TIME EXPIRED";
  }
  if (finalChallenge.status !== previousStatus) {
    audio.play(finalChallenge.status === "won" ? "win" : "lose");
  }
}

function collideWithMarginalia() {
  if (
    finalChallenge.status !== "playing" ||
    marginaliaHazards.graceTimer > 0
  ) {
    return;
  }

  for (const hazard of marginaliaHazards.hazards) {
    if (hazard.opacity < 0.68) continue;

    const nearestX = Math.max(
      player.x,
      Math.min(hazard.x, player.x + player.width),
    );
    const nearestY = Math.max(
      player.y,
      Math.min(hazard.y, player.y + player.height),
    );
    const offsetX = hazard.x - nearestX;
    const offsetY = hazard.y - nearestY;
    if (
      offsetX * offsetX + offsetY * offsetY <
      hazard.radius * hazard.radius
    ) {
      marginaliaHazards.hits++;
      finalChallenge.remaining = Math.max(
        0,
        finalChallenge.remaining - finalChallenge.hitPenalty,
      );
      if (finalChallenge.remaining === 0) {
        finalChallenge.status = "failed";
        finalChallenge.failureReason = "INK STAIN";
        audio.play("lose");
      }
      marginaliaHazards.graceTimer = 1.25;
      audio.play("hit");
      resetPlayer();
      return;
    }
  }
}

function updatePlayer(deltaTime) {
  if (
    tutorial.stage === "intro" ||
    finalChallenge.status === "won" ||
    finalChallenge.status === "failed"
  ) {
    return;
  }

  const movingLeft = keys.has("ArrowLeft") || keys.has("KeyA");
  const movingRight = keys.has("ArrowRight") || keys.has("KeyD");

  if (movingLeft) {
    player.velocityX -= acceleration * deltaTime;
    player.facing = -1;
  }
  if (movingRight) {
    player.velocityX += acceleration * deltaTime;
    player.facing = 1;
  }
  if (!movingLeft && !movingRight) {
    player.velocityX *= Math.pow(friction, deltaTime * 60);
  }

  player.velocityX = Math.max(-maxSpeed, Math.min(maxSpeed, player.velocityX));

  const wasGrounded = player.grounded;
  jumpBufferTimer = Math.max(0, jumpBufferTimer - deltaTime);
  if (player.grounded) {
    coyoteTimer = coyoteTimeDuration;
  } else {
    coyoteTimer = Math.max(0, coyoteTimer - deltaTime);
  }

  if (jumpBufferTimer > 0 && (player.grounded || coyoteTimer > 0)) {
    player.velocityY = -jumpSpeed;
    player.grounded = false;
    audio.play("jump");
    jumpBufferTimer = 0;
    coyoteTimer = 0;
  }

  const previousY = player.y;
  const jumpHeld = jumpCodes.some((code) => keys.has(code));
  const gravityScale =
    player.velocityY < 0 ? (jumpHeld ? 0.58 : 2.1) : 1.65;
  player.velocityY = Math.min(
    terminalFallSpeed,
    player.velocityY + gravity * gravityScale * deltaTime,
  );

  player.x += player.velocityX * deltaTime;
  player.y += player.velocityY * deltaTime;

  if (player.x < 45) {
    player.x = 45;
    player.velocityX = 0;
  }
  if (player.x + player.width > canvas.width - 45) {
    player.x = canvas.width - 45 - player.width;
    player.velocityX = 0;
  }

  player.grounded = false;
  for (const platform of platforms) {
    const overlapsHorizontally =
      player.x + player.width > platform.x &&
      player.x < platform.x + platform.width;
    if (!overlapsHorizontally) continue;

    const previousBottom = previousY + player.height;
    const currentBottom = player.y + player.height;
    if (
      player.velocityY >= 0 &&
      previousBottom <= platform.y &&
      currentBottom >= platform.y
    ) {
      player.y = platform.y - player.height;
      player.velocityY = 0;
      player.grounded = true;
      coyoteTimer = coyoteTimeDuration;
      if (!wasGrounded) audio.play("land");
    } else if (
      player.velocityY < 0 &&
      previousY >= platform.y + platform.height &&
      player.y <= platform.y + platform.height
    ) {
      player.y = platform.y + platform.height;
      player.velocityY = 0;
    }
  }

  if (player.y > canvas.height + 80) {
    audio.play("fall");
    resetPlayer();
  }
  collideWithMarginalia();

  if (player.grounded && Math.abs(player.velocityX) > 65) {
    footstepTimer -= deltaTime;
    if (footstepTimer <= 0) {
      audio.play("step");
      footstepTimer = 0.34;
    }
  } else {
    footstepTimer = Math.min(footstepTimer, 0.08);
  }
}

function drawPlatforms() {
  for (const platform of platforms) {
    context.fillStyle = "#65543a";
    context.fillRect(platform.x, platform.y, platform.width, platform.height);
    context.fillStyle = "#d0b979";
    context.fillRect(platform.x + 3, platform.y + 3, platform.width - 6, 4);
    context.fillStyle = "#3e3225";
    context.fillRect(platform.x, platform.y + platform.height - 4, platform.width, 4);
  }
}

function drawPlayer() {
  if (
    marginaliaHazards.graceTimer > 0 &&
    Math.floor(marginaliaHazards.elapsed * 12) % 2 === 0
  ) {
    return;
  }

  context.save();
  context.translate(
    player.x + player.width / 2,
    player.y + player.height / 2,
  );
  context.scale(player.facing, 1);

  context.fillStyle = "rgba(57, 39, 27, 0.22)";
  context.beginPath();
  context.ellipse(0, 22, 12, 3, 0, 0, Math.PI * 2);
  context.fill();

  context.strokeStyle = "#1f3031";
  context.lineWidth = 1.5;
  context.fillStyle = "#344d4a";
  context.beginPath();
  context.moveTo(-8, -8);
  context.quadraticCurveTo(-13, -4, -13, 9);
  context.lineTo(-11, 18);
  context.quadraticCurveTo(0, 22, 12, 17);
  context.lineTo(10, -7);
  context.quadraticCurveTo(0, -13, -8, -8);
  context.closePath();
  context.fill();
  context.stroke();

  context.fillStyle = "#3e342b";
  context.beginPath();
  context.moveTo(-8, 13);
  context.lineTo(-7, 20);
  context.quadraticCurveTo(-3, 22, 0, 20);
  context.lineTo(0, 13);
  context.closePath();
  context.fill();
  context.beginPath();
  context.moveTo(2, 13);
  context.lineTo(2, 20);
  context.quadraticCurveTo(6, 22, 10, 19);
  context.lineTo(9, 13);
  context.closePath();
  context.fill();

  context.fillStyle = "#633d2c";
  context.strokeStyle = "#302a23";
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(-9, 18);
  context.quadraticCurveTo(-4, 17, 0, 20);
  context.lineTo(0, 23);
  context.quadraticCurveTo(-5, 24, -10, 22);
  context.closePath();
  context.fill();
  context.stroke();
  context.beginPath();
  context.moveTo(2, 20);
  context.quadraticCurveTo(7, 17, 11, 18);
  context.lineTo(14, 22);
  context.quadraticCurveTo(8, 24, 2, 23);
  context.closePath();
  context.fill();
  context.stroke();

  const tunic = context.createLinearGradient(-9, 0, 9, 0);
  tunic.addColorStop(0, "#6b302b");
  tunic.addColorStop(0.5, "#984736");
  tunic.addColorStop(1, "#642d29");
  context.fillStyle = tunic;
  context.strokeStyle = "#3b2b26";
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(-7, -9);
  context.lineTo(-10, -3);
  context.lineTo(-8, 11);
  context.quadraticCurveTo(0, 15, 8, 11);
  context.lineTo(10, -3);
  context.lineTo(6, -9);
  context.closePath();
  context.fill();
  context.stroke();

  context.strokeStyle = "#d1b56c";
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(-7, 9);
  context.quadraticCurveTo(0, 12, 7, 9);
  context.stroke();

  context.fillStyle = "#d1b56c";
  context.fillRect(-8, 3, 16, 2);
  context.fillStyle = "#473528";
  context.fillRect(-2, 2, 4, 4);
  context.fillStyle = "#e3c67d";
  context.fillRect(-1, 3, 2, 2);

  context.strokeStyle = "#344d4a";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(-8, -6);
  context.lineTo(-12, 4);
  context.moveTo(8, -6);
  context.lineTo(11, 2);
  context.stroke();

  context.fillStyle = "#c69d69";
  context.strokeStyle = "#514030";
  context.lineWidth = 1.2;
  context.beginPath();
  context.ellipse(0, -14, 6, 8, 0, 0, Math.PI * 2);
  context.fill();
  context.stroke();

  context.fillStyle = "#26343a";
  context.beginPath();
  context.moveTo(-7, -15);
  context.quadraticCurveTo(-8, -24, 0, -25);
  context.quadraticCurveTo(8, -24, 7, -15);
  context.lineTo(4, -18);
  context.quadraticCurveTo(0, -20, -4, -17);
  context.closePath();
  context.fill();
  context.stroke();

  context.fillStyle = "#2b2924";
  context.fillRect(2, -15, 1.5, 1.5);
  context.strokeStyle = "#7a3329";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(-6, -8);
  context.lineTo(0, -5);
  context.lineTo(7, -8);
  context.stroke();
  context.strokeStyle = "#d1b56c";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(-5, -7);
  context.lineTo(0, -4);
  context.lineTo(6, -7);
  context.stroke();

  context.strokeStyle = "#795838";
  context.lineWidth = 2.5;
  context.beginPath();
  context.moveTo(12, 20);
  context.lineTo(14, -21);
  context.stroke();
  context.fillStyle = "#b69a52";
  context.beginPath();
  context.arc(14, -22, 3, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#563d2d";
  context.lineWidth = 1;
  context.stroke();
  context.fillStyle = "#7a3329";
  context.beginPath();
  context.arc(14, -22, 1, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#76543a";
  context.strokeStyle = "#3d3026";
  context.lineWidth = 1;
  context.beginPath();
  context.rect(7, 1, 7, 9);
  context.fill();
  context.stroke();
  context.fillStyle = "#d1b56c";
  context.fillRect(8, 3, 5, 1);
  context.restore();
}

function drawSiphons() {
  context.save();
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = "#55402b";
  context.lineWidth = 9;
  context.beginPath();
  context.moveTo(480, 323);
  context.lineTo(480, 346);
  context.moveTo(480, 346);
  context.lineTo(260, 346);
  context.lineTo(260, 322);
  context.moveTo(480, 346);
  context.lineTo(700, 346);
  context.lineTo(700, 322);
  context.stroke();
  context.strokeStyle = "#c5a45d";
  context.lineWidth = 5;
  context.stroke();
  context.strokeStyle = "#477a7b";
  context.lineWidth = 2;
  context.stroke();

  if (waterMechanism.status === "running") {
    for (let i = 0; i < 2; i++) {
      const share =
        i === 0
          ? (1 - waterMechanism.valve) / 2
          : (1 + waterMechanism.valve) / 2;
      if (share < 0.04) continue;

      const level = waterMechanism.levels[i];
      const surfaceY = 388 + 38 - level * 82;
      const phase =
        (waterMechanism.elapsed * (1.1 + share * 1.6) + i * 0.43) % 1;
      const dropY = 323 + phase * Math.max(4, surfaceY - 325);
      const x = i === 0 ? 260 : 700;
      context.fillStyle = "#477a7b";
      context.beginPath();
      context.ellipse(x, dropY, 2.2, 4, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = "rgba(228, 218, 179, 0.75)";
      context.lineWidth = 0.8;
      context.stroke();
    }
  }
  context.restore();
}

function drawMarginaliaHazards() {
  for (const hazard of marginaliaHazards.hazards) {
    if (hazard.opacity < 0.04) continue;

    context.save();
    context.globalAlpha = hazard.opacity;
    context.translate(hazard.x, hazard.y);
    context.rotate(Math.sin(marginaliaHazards.elapsed + hazard.phase) * 0.2);
    context.strokeStyle = "#392b27";
    context.fillStyle = "#392b27";
    context.lineWidth = 2.2;
    context.lineCap = "round";
    context.lineJoin = "round";

    context.beginPath();
    context.moveTo(-11, 7);
    context.bezierCurveTo(-16, -3, -11, -14, -4, -11);
    context.bezierCurveTo(4, -8, 4, 1, -2, 2);
    context.bezierCurveTo(-8, 4, -5, 11, 2, 9);
    context.bezierCurveTo(11, 7, 12, -3, 7, -9);
    context.stroke();

    context.lineWidth = 1.4;
    context.beginPath();
    context.moveTo(-8, -8);
    context.lineTo(-13, -13);
    context.moveTo(-3, -10);
    context.lineTo(-4, -16);
    context.moveTo(6, -7);
    context.lineTo(12, -11);
    context.moveTo(7, 6);
    context.lineTo(13, 9);
    context.stroke();

    context.beginPath();
    context.arc(2, -4, 1.4, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }
}

function drawPuzzleRings() {
  const ringCenters = ringDialCenters;
  const ringY = ringDialY;
  const gateOpen = ringMechanism.gateRemaining > 0;

  context.save();
  context.fillStyle = "rgba(48, 42, 33, 0.96)";
  context.strokeStyle = "#b69a52";
  context.lineWidth = 1.5;
  context.fillRect(344, 371, 278, 56);
  context.strokeRect(344, 371, 278, 56);

  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  context.fillStyle = "#e4d3a6";
  context.font = "bold 9px Georgia, serif";
  const lessonHeading =
    tutorial.stage === "water"
      ? "LESSON 1: MATCH THE VESSEL MARKS"
      : tutorial.stage === "rings"
        ? "LESSON 2: ALIGN THE GOLD NOTCHES"
        : tutorial.stage === "gate"
          ? "LESSON 3: WATCH THE GATE TIMER"
          : finalChallenge.status === "playing"
          ? `FINAL ${finalChallenge.level}/${finalChallenge.maxLevel}: BALANCE + OPEN GATE`
            : finalChallenge.status === "won"
            ? finalChallenge.level === finalChallenge.maxLevel
              ? "ALL SEALS HOLD"
              : `LEVEL ${finalChallenge.level} COMPLETE - ENTER NEXT`
            : finalChallenge.status === "failed"
              ? `LEVEL ${finalChallenge.level} FAILED - CLICK TO RETRY`
              : "INK MARGINALIA ACTIVE";
  context.fillText(lessonHeading, 429, 383);
  context.fillStyle = gateOpen ? "#d9c77f" : "#c5a45d";
  context.fillText("GATE", 588, 383);

  context.strokeStyle = "rgba(197, 164, 93, 0.8)";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(ringCenters[0] + 14, ringY);
  context.lineTo(ringCenters[1] - 14, ringY);
  context.moveTo(ringCenters[1] + 14, ringY);
  context.lineTo(ringCenters[2] - 14, ringY);
  context.stroke();

  for (let i = 0; i < ringMechanism.rings.length; i++) {
    const ring = ringMechanism.rings[i];
    const x = ringCenters[i];
    const difference = Math.atan2(
      Math.sin(ring.angle - ringMechanism.targetAngle),
      Math.cos(ring.angle - ringMechanism.targetAngle),
    );
    const aligned = Math.abs(difference) <= ringMechanism.tolerance;

    context.fillStyle = "rgba(34, 43, 41, 0.92)";
    context.strokeStyle = aligned ? "#e5bf70" : "#c5a45d";
    context.lineWidth = aligned ? 2 : 1.5;
    context.beginPath();
    context.arc(x, ringY, 12, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    context.save();
    context.translate(x, ringY);
    context.rotate(ring.angle);
    context.strokeStyle = "#d7c58d";
    context.lineWidth = 2;
    for (let tooth = 0; tooth < 8; tooth++) {
      const angle = (tooth * Math.PI) / 4;
      context.beginPath();
      context.moveTo(Math.cos(angle) * 9, Math.sin(angle) * 9);
      context.lineTo(Math.cos(angle) * 14, Math.sin(angle) * 14);
      context.stroke();
    }
    context.fillStyle = "#6b9b91";
    context.beginPath();
    context.arc(0, -7, 3, 0, Math.PI * 2);
    context.fill();
    context.restore();

    context.fillStyle = "#e5bf70";
    context.beginPath();
    context.arc(x, ringY - 14, 2, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#d7c58d";
    context.font = "8px Georgia, serif";
    context.fillText(["J / DRAG", "K / DRAG", "L / DRAG"][i], x, 422);
  }

  context.strokeStyle = "#d7c58d";
  context.lineWidth = 2;
  context.strokeRect(575, 389, 26, 22);
  context.fillStyle = gateOpen
    ? "rgba(71, 122, 123, 0.7)"
    : "rgba(112, 52, 41, 0.45)";
  context.fillRect(578, 392, 20, 16);
  context.strokeStyle = "#c5a45d";
  context.lineWidth = 2;
  for (let bar = 0; bar < 3; bar++) {
    const barX = 581 + bar * 7;
    const lift = gateOpen ? 12 : 0;
    context.beginPath();
    context.moveTo(barX, 408 - lift);
    context.lineTo(barX, 393 - lift);
    context.stroke();
  }
  context.fillStyle = "#d7c58d";
  context.font = "8px Georgia, serif";
  context.fillText(
    gateOpen
      ? `${ringMechanism.gateRemaining.toFixed(1)}s`
      : "SEALED",
    588,
    422,
  );
  context.restore();
}

function drawMechanismHud() {
  const left = waterMechanism.levels[0];
  const right = waterMechanism.levels[1];
  const leftDeficit = Math.max(0, waterMechanism.targetLevel - left);
  const rightDeficit = Math.max(0, waterMechanism.targetLevel - right);
  const totalDeficit = leftDeficit + rightDeficit;
  const targetValve =
    totalDeficit > 0 ? (rightDeficit - leftDeficit) / totalDeficit : 0;

  context.save();
  context.fillStyle = "rgba(48, 42, 33, 0.91)";
  context.strokeStyle = "#b69a52";
  context.lineWidth = 2;
  context.fillRect(70, 440, 820, 88);
  context.strokeRect(70, 440, 820, 88);

  function drawLevelMeter(x, label, level) {
    context.textAlign = "left";
    context.textBaseline = "alphabetic";
    context.fillStyle = "#e4d3a6";
    context.font = "bold 12px Georgia, serif";
    context.fillText(
      `${label} VESSEL  ${Math.round(level * 100)}%`,
      x,
      460,
    );
    context.fillStyle = "rgba(220, 207, 165, 0.24)";
    context.fillRect(x, 469, 210, 12);
    context.fillStyle = "#4b8080";
    context.fillRect(x, 469, 210 * Math.min(1, level), 12);
    context.strokeStyle = "#d7c58d";
    context.lineWidth = 1;
    context.strokeRect(x, 469, 210, 12);
    const targetX = x + 210 * waterMechanism.targetLevel;
    context.strokeStyle = "#e5bf70";
    context.beginPath();
    context.moveTo(targetX, 466);
    context.lineTo(targetX, 484);
    context.stroke();
    context.textAlign = "right";
    context.fillStyle = "#d7c58d";
    context.font = "10px Georgia, serif";
    context.fillText("MARK", x + 210, 496);
  }

  drawLevelMeter(88, "LEFT", left);
  drawLevelMeter(662, "RIGHT", right);

  const meterStart = 374;
  const meterWidth = 212;
  const meterY = 474;
  context.textAlign = "center";
  context.fillStyle = "#e4d3a6";
  context.font = "bold 12px Georgia, serif";
  context.fillText("SIPHON BALANCE", 480, 460);
  context.fillStyle = "rgba(220, 207, 165, 0.24)";
  context.fillRect(meterStart, meterY, meterWidth, 10);
  context.fillStyle = "#477a7b";
  context.fillRect(
    meterStart + meterWidth / 2,
    meterY,
    (meterWidth * waterMechanism.valve) / 2,
    10,
  );
  context.strokeStyle = "#d7c58d";
  context.lineWidth = 1;
  context.strokeRect(meterStart, meterY, meterWidth, 10);
  for (const value of [-1, 0, 1]) {
    const tickX = meterStart + ((value + 1) / 2) * meterWidth;
    context.beginPath();
    context.moveTo(tickX, meterY + 10);
    context.lineTo(tickX, meterY + 14);
    context.stroke();
  }

  const targetX = meterStart + ((targetValve + 1) / 2) * meterWidth;
  const valveX =
    meterStart + ((waterMechanism.valve + 1) / 2) * meterWidth;
  context.strokeStyle = "#e5bf70";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(targetX, meterY - 4);
  context.lineTo(targetX, meterY + 14);
  context.stroke();
  context.fillStyle = "#a74b39";
  context.beginPath();
  context.moveTo(valveX, meterY - 3);
  context.lineTo(valveX - 4, meterY - 9);
  context.lineTo(valveX + 4, meterY - 9);
  context.closePath();
  context.fill();

  context.fillStyle = "#d7c58d";
  context.font = "10px Georgia, serif";
  context.textAlign = "left";
  context.fillText("Q / METER LEFT", meterStart, 507);
  context.textAlign = "right";
  context.fillText("METER RIGHT / E", meterStart + meterWidth, 507);

  context.textAlign = "center";
  context.font = "bold 11px Georgia, serif";
  let statusText;
  if (tutorial.stage === "water") {
    statusText =
      waterMechanism.status === "overflow"
        ? "OVERFLOW - R RESTARTS THE LESSON"
        : "LESSON 1/3 - Q/E OR METER TO BALANCE - R RESTART";
  } else if (tutorial.stage === "rings") {
    statusText = "LESSON 2/3 - J/K/L OR DRAG TO ALIGN - R RESTART";
  } else if (tutorial.stage === "gate") {
    statusText = `LESSON 3/3 - GATE ${ringMechanism.gateRemaining.toFixed(1)}s - R RESTART`;
  } else if (tutorial.stage === "complete") {
    if (finalChallenge.status === "playing") {
      statusText = `LEVEL ${finalChallenge.level}/${finalChallenge.maxLevel} - ${finalChallenge.remaining.toFixed(1)}s - BALANCE + OPEN GATE - INK ${marginaliaHazards.hits} - R RESTART`;
    } else if (finalChallenge.status === "won") {
      statusText =
        finalChallenge.level === finalChallenge.maxLevel
          ? "ALL LEVELS WON - R RESTARTS FROM LEVEL 1"
          : `LEVEL ${finalChallenge.level} WON - ENTER NEXT / R REPLAY`;
    } else {
      statusText = `LEVEL ${finalChallenge.level} LOST: ${finalChallenge.failureReason} - R RETRY`;
    }
  } else {
    statusText = "SAFE LESSON - ENTER BEGINS - R RESTART";
  }
  context.fillStyle =
    finalChallenge.status === "failed" ||
    (tutorial.stage !== "complete" && waterMechanism.status === "overflow")
      ? "#e28c70"
      : finalChallenge.status === "won"
        ? "#d9c77f"
        : finalChallenge.status === "playing" &&
            finalChallenge.remaining < 10
          ? "#e28c70"
          : tutorial.stage === "complete"
            ? "#d9c77f"
            : "#e4d3a6";
  context.fillText(statusText, 480, 519);
  context.restore();
}

function drawTutorialOverlay() {
  if (tutorial.stage !== "intro") return;

  context.save();
  context.fillStyle = "rgba(22, 20, 17, 0.62)";
  context.fillRect(32, 32, canvas.width - 64, canvas.height - 64);
  context.fillStyle = "rgba(45, 39, 31, 0.97)";
  context.strokeStyle = "#b69a52";
  context.lineWidth = 3;
  context.fillRect(185, 143, 590, 250);
  context.strokeRect(185, 143, 590, 250);
  context.strokeStyle = "rgba(215, 197, 141, 0.72)";
  context.lineWidth = 1;
  context.strokeRect(195, 153, 570, 230);

  context.textAlign = "center";
  context.fillStyle = "#e5bf70";
  context.font = "bold 21px Georgia, serif";
  context.fillText("A QUIET ROOM FOR THE HOURS", 480, 184);
  context.fillStyle = "#e4d3a6";
  context.font = "italic 13px Georgia, serif";
  context.fillText(
    "Learn the seals before the marginalia wakes.",
    480,
    208,
  );

  context.textAlign = "left";
  context.fillStyle = "#e4d3a6";
  context.font = "12px Georgia, serif";
  context.fillText(
    "1. WATER  Hold Q/E or click the meter to steer levels onto gold marks.",
    221,
    240,
  );
  context.fillText(
    "2. GEARS  Hold J/K/L or drag the dials; coupled rings share momentum.",
    221,
    270,
  );
  context.fillText(
    "3. GATE  Align all blue pointers with gold notches to open the gate.",
    221,
    300,
  );
  context.fillStyle = "#d7c58d";
  context.font = "italic 12px Georgia, serif";
  context.fillText(
    "The gate stays open for 3 seconds. Hazards wait until the lesson ends.",
    221,
    329,
  );
  context.textAlign = "center";
  context.fillStyle = "#e5bf70";
  context.font = "bold 13px Georgia, serif";
  context.fillText("PRESS ENTER OR CLICK HERE TO BEGIN", 480, 365);
  context.restore();
}

function drawFinalOverlay() {
  if (
    finalChallenge.status !== "won" &&
    finalChallenge.status !== "failed"
  ) {
    return;
  }

  context.save();
  context.fillStyle = "rgba(22, 20, 17, 0.62)";
  context.fillRect(32, 32, canvas.width - 64, canvas.height - 64);
  context.fillStyle = "rgba(45, 39, 31, 0.97)";
  context.strokeStyle =
    finalChallenge.status === "won" ? "#d9c77f" : "#b65a40";
  context.lineWidth = 3;
  context.fillRect(230, 178, 500, 184);
  context.strokeRect(230, 178, 500, 184);

  context.textAlign = "center";
  context.fillStyle =
    finalChallenge.status === "won" ? "#e5bf70" : "#e28c70";
  context.font = "bold 22px Georgia, serif";
  context.fillText(
    finalChallenge.status === "won"
      ? finalChallenge.level === finalChallenge.maxLevel
        ? "ALL SEALS HOLD"
        : `LEVEL ${finalChallenge.level} COMPLETE`
      : finalChallenge.failureReason,
    480,
    220,
  );
  context.fillStyle = "#e4d3a6";
  context.font = "14px Georgia, serif";
  context.fillText(
    finalChallenge.status === "won"
      ? finalChallenge.level === finalChallenge.maxLevel
        ? "The vessels are balanced and the final gate is open."
        : "The next seal tightens the clock and quickens the ink."
      : "Balance the water and catch the gate before time runs out.",
    480,
    252,
  );
  context.fillStyle = "#d7c58d";
  context.font = "italic 12px Georgia, serif";
  context.fillText(
    `Ink strikes: ${marginaliaHazards.hits}  |  Each strike costs ${finalChallenge.hitPenalty} seconds.`,
    480,
    282,
  );
  context.fillStyle = "#e5bf70";
  context.font = "bold 13px Georgia, serif";
  context.fillText(
    finalChallenge.status === "failed"
      ? "PRESS R OR CLICK TO RETRY NOW"
      : finalChallenge.level === finalChallenge.maxLevel
        ? "PRESS R OR CLICK TO PLAY AGAIN"
        : "ENTER/CLICK NEXT  |  R REPLAY LEVEL",
    480,
    328,
  );
  context.restore();
}

function updateGameFeedback(deltaTime) {
  gameFeedback.remaining = Math.max(
    0,
    gameFeedback.remaining - deltaTime,
  );
}

function drawGameFeedback() {
  if (gameFeedback.remaining === 0) return;

  context.save();
  context.globalAlpha = Math.min(1, gameFeedback.remaining / 0.24);
  context.fillStyle = "rgba(45, 39, 31, 0.96)";
  context.strokeStyle = "#e5bf70";
  context.lineWidth = 2;
  context.fillRect(700, 320, 220, 38);
  context.strokeRect(700, 320, 220, 38);
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "#f0d58b";
  context.font = "bold 12px Georgia, serif";
  context.fillText(gameFeedback.message, 810, 339);
  context.restore();
}

function drawPauseOverlay() {
  if (!gamePaused) return;

  context.save();
  context.fillStyle = "rgba(22, 20, 17, 0.62)";
  context.fillRect(32, 32, canvas.width - 64, canvas.height - 64);
  context.fillStyle = "rgba(45, 39, 31, 0.97)";
  context.strokeStyle = "#b69a52";
  context.lineWidth = 3;
  context.fillRect(305, 205, 350, 130);
  context.strokeRect(305, 205, 350, 130);
  context.textAlign = "center";
  context.fillStyle = "#e5bf70";
  context.font = "bold 23px Georgia, serif";
  context.fillText("GAME PAUSED", 480, 252);
  context.fillStyle = "#e4d3a6";
  context.font = "13px Georgia, serif";
  context.fillText("Press P or Esc, or select RESUME to continue.", 480, 287);
  context.restore();
}

let previousTime = 0;

function gameLoop(currentTime) {
  const deltaTime = Math.min((currentTime - previousTime) / 1000 || 0, 1 / 30);
  previousTime = currentTime;

  if (!gamePaused) {
    updateGameFeedback(deltaTime);
    updateWaterMechanism(deltaTime);
    updatePuzzleRings(deltaTime);
    updateFinalChallenge(deltaTime);
    updateMarginaliaHazards(deltaTime);
    updatePlayer(deltaTime);
  }
  updatePauseButton();
  updateProgressControls();
  updateAutosave(currentTime);
  drawScene();
  drawSiphons();
  drawPlatforms();
  drawMarginaliaHazards();
  drawPlayer();
  drawPuzzleRings();
  drawMechanismHud();
  drawTutorialOverlay();
  drawFinalOverlay();
  drawGameFeedback();
  drawPauseOverlay();

  requestAnimationFrame(gameLoop);
}

drawScene();
drawSiphons();
drawPuzzleRings();
drawMechanismHud();
drawTutorialOverlay();
drawFinalOverlay();
refreshProgressAvailability();
updatePauseButton();
updateProgressControls();
requestAnimationFrame(gameLoop);

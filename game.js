"use strict";

const canvas = document.getElementById("game-canvas");
const context = canvas.getContext("2d");

function drawScene() {
  const width = canvas.width;
  const height = canvas.height;

  const sky = context.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#1a2630");
  sky.addColorStop(0.68, "#4b4b43");
  sky.addColorStop(1, "#16191a");
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);

  context.fillStyle = "rgba(214, 201, 160, 0.12)";
  context.beginPath();
  context.arc(width * 0.5, height * 0.31, 76, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#242a2b";
  context.beginPath();
  context.moveTo(0, height * 0.72);
  context.lineTo(width * 0.16, height * 0.56);
  context.lineTo(width * 0.31, height * 0.7);
  context.lineTo(width * 0.48, height * 0.52);
  context.lineTo(width * 0.67, height * 0.71);
  context.lineTo(width * 0.82, height * 0.58);
  context.lineTo(width, height * 0.75);
  context.lineTo(width, height);
  context.lineTo(0, height);
  context.closePath();
  context.fill();

  context.fillStyle = "#111719";
  context.fillRect(0, height * 0.76, width, height * 0.24);

  context.fillStyle = "#d4c9a1";
  context.font = "28px Georgia, serif";
  context.textAlign = "center";
  context.fillText("CHRONIDE CLEPSYDRA", width * 0.5, height * 0.18);

  context.font = "14px Georgia, serif";
  context.fillStyle = "rgba(212, 201, 161, 0.72)";
  context.fillText("The hour has not yet begun", width * 0.5, height * 0.24);
}

drawScene();

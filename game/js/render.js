/* render.js — every painted pixel: sky, isles, captains, HUD, screens. */
"use strict";
var GC = window.GC || (window.GC = {});
GC.buttons = [];

var INK = "#16233f", PARCH = "#f7ead0", GOLD = "#f4d68d";

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
GC.roundRect = rr;

function label(ctx, text, x, y, size, color, align, weight) {
  ctx.font = (weight || "bold") + " " + size + "px Georgia, serif";
  ctx.textAlign = align || "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color || INK;
  ctx.fillText(text, x, y);
}
GC.label = label;

function panel(ctx, x, y, w, h, fill) {
  ctx.save();
  ctx.shadowColor = "rgba(8,16,40,0.45)";
  ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill || "rgba(247,234,208,0.96)";
  ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, 14);
  ctx.strokeStyle = "rgba(122,84,32,0.85)"; ctx.lineWidth = 2; ctx.stroke();
  rr(ctx, x + 5, y + 5, w - 10, h - 10, 10);
  ctx.strokeStyle = "rgba(122,84,32,0.35)"; ctx.lineWidth = 1; ctx.stroke();
}
GC.panel = panel;

function drawButton(ctx, id, x, y, w, h, text, enabled, accent) {
  GC.buttons.push({ id: id, x: x, y: y, w: w, h: h, enabled: !!enabled });
  ctx.save();
  if (!enabled) ctx.globalAlpha = 0.45;
  rr(ctx, x, y, w, h, 10);
  var g = ctx.createLinearGradient(x, y, x, y + h);
  if (accent) { g.addColorStop(0, "#c94f38"); g.addColorStop(1, "#9c3524"); }
  else { g.addColorStop(0, "#33507e"); g.addColorStop(1, "#21365c"); }
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6; ctx.stroke();
  label(ctx, text, x + w / 2, y + h / 2 + 1, 16, "#fff7e0", "center");
  ctx.restore();
}
GC.drawButton = drawButton;

/* ---------- sky, clouds, far isles ---------- */
function drawSky(ctx, t) {
  var g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, "#27406e");
  g.addColorStop(0.38, "#4a74a8");
  g.addColorStop(0.72, "#8fc0dd");
  g.addColorStop(1, "#d9ecf5");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 720);
  /* low sun with halo */
  var sun = ctx.createRadialGradient(1130, 96, 8, 1130, 96, 190);
  sun.addColorStop(0, "rgba(255,236,180,0.95)");
  sun.addColorStop(0.25, "rgba(255,214,140,0.45)");
  sun.addColorStop(1, "rgba(255,214,140,0)");
  ctx.fillStyle = sun;
  ctx.fillRect(900, 0, 380, 320);
  ctx.beginPath(); ctx.arc(1130, 96, 34, 0, 6.29);
  ctx.fillStyle = "#fff3cf"; ctx.fill();
  /* distant floating isles */
  for (var i = 0; i < 9; i++) {
    var ix = (i * 173 + 60) % 1280, iy = 90 + (i * 67) % 470;
    var iw = 60 + (i % 3) * 34;
    ctx.save();
    ctx.globalAlpha = 0.30;
    ctx.fillStyle = "#33507e";
    ctx.beginPath();
    ctx.ellipse(ix, iy, iw / 2, 9, 0, 0, 6.29); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(ix - iw / 2 + 8, iy + 4);
    ctx.lineTo(ix + iw / 2 - 8, iy + 4);
    ctx.lineTo(ix, iy + 42 + (i % 3) * 12);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  /* drifting clouds, two depths */
  for (var c = 0; c < 14; c++) {
    var speed = c % 2 ? 0.006 : 0.003;
    var cx = ((c * 211 + t * speed) % 1420) - 70;
    var cy = 40 + (c * 53) % 640;
    var s = 0.7 + (c % 4) * 0.28;
    ctx.save();
    ctx.globalAlpha = c % 2 ? 0.5 : 0.32;
    ctx.fillStyle = "#ffffff";
    var blobs = [[0, 0, 46], [38, 6, 34], [-40, 8, 32], [8, -14, 30]];
    for (var b = 0; b < blobs.length; b++) {
      ctx.beginPath();
      ctx.ellipse(cx + blobs[b][0] * s, cy + blobs[b][1] * s, blobs[b][2] * s, blobs[b][2] * 0.42 * s, 0, 0, 6.29);
      ctx.fill();
    }
    ctx.restore();
  }
}

/* ---------- board tiles ---------- */
var TILE_FACE = {
  ".": ["#79b657", "#6aa84e"], ",": ["#d9b878", "#cda964"],
  "^": ["#9aa3b5", "#868fa3"], "=": ["#b0814f", "#9c6f40"],
  "o": ["#8fae62", "#7d9c54"], "*": ["#6fb7a5", "#5da893"],
  "s": ["#cbb7dd", "#b9a3cf"]
};

function drawTile(ctx, state, x, y, t) {
  var ch = GC.terrainAt(state, x, y);
  var px = GC.BOARD_X + x * GC.TILE, py = GC.BOARD_Y + y * GC.TILE;
  var T = GC.TILE;
  if (ch === "~") {
    /* void: open sky, a slow swirl, falling pebbles */
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px + T / 2, py + T / 2, 12 + 5 * Math.sin(t / 700 + x + y), t / 900, t / 900 + 4.2);
    ctx.stroke();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = "#5a6d8f";
    for (var i = 0; i < 3; i++) {
      var fx = px + 12 + GC.tileHash(x, y, i) * 40;
      var fy = py + ((GC.tileHash(y, x, i) * 64 + t / 28) % 64);
      ctx.fillRect(fx, fy, 3, 3);
    }
    ctx.restore();
    return;
  }
  /* cliff side under the tile face gives the floating-isle read */
  ctx.fillStyle = "#6d5136";
  ctx.beginPath();
  ctx.moveTo(px + 3, py + T - 8);
  ctx.lineTo(px + T - 3, py + T - 8);
  ctx.lineTo(px + T / 2 + 6, py + T + 13);
  ctx.lineTo(px + T / 2 - 10, py + T + 9);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.beginPath();
  ctx.moveTo(px + T / 2, py + T - 8);
  ctx.lineTo(px + T - 3, py + T - 8);
  ctx.lineTo(px + T / 2 + 6, py + T + 13);
  ctx.closePath(); ctx.fill();

  var face = TILE_FACE[ch] || TILE_FACE["."];
  var checker = (x + y) % 2 === 0;
  rr(ctx, px + 1.5, py + 1.5, T - 3, T - 3, 7);
  ctx.fillStyle = checker ? face[0] : face[1];
  ctx.fill();
  ctx.strokeStyle = "rgba(38,54,32,0.45)"; ctx.lineWidth = 1; ctx.stroke();
  /* painted detail: grass tufts, pebbles, plank lines */
  ctx.save();
  rr(ctx, px + 1.5, py + 1.5, T - 3, T - 3, 7); ctx.clip();
  if (ch === "." || ch === "o") {
    ctx.strokeStyle = "rgba(46,94,40,0.7)"; ctx.lineWidth = 1.6;
    for (var gI = 0; gI < 4; gI++) {
      var gx = px + 8 + GC.tileHash(x, y, gI + 9) * 48;
      var gy = py + 14 + GC.tileHash(y, x, gI + 4) * 40;
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 2, gy - 6);
      ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 4, gy - 7);
      ctx.stroke();
    }
  }
  if (ch === "=") {
    ctx.strokeStyle = "rgba(70,44,20,0.8)"; ctx.lineWidth = 2;
    for (var p = 1; p < 4; p++) {
      ctx.beginPath();
      ctx.moveTo(px + 3, py + p * 16); ctx.lineTo(px + T - 3, py + p * 16);
      ctx.stroke();
    }
    ctx.strokeStyle = "#e8d9ae"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(px + 5, py + 3); ctx.lineTo(px + 5, py + T - 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px + T - 5, py + 3); ctx.lineTo(px + T - 5, py + T - 3); ctx.stroke();
  }
  if (ch === "^") {
    ctx.fillStyle = "#78839a";
    ctx.beginPath();
    ctx.moveTo(px + 10, py + T - 8); ctx.lineTo(px + T / 2, py + 8); ctx.lineTo(px + T - 10, py + T - 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#aeb8cc";
    ctx.beginPath();
    ctx.moveTo(px + T / 2, py + 8); ctx.lineTo(px + T - 10, py + T - 8); ctx.lineTo(px + T / 2, py + T - 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(px + T / 2 - 7, py + 20); ctx.lineTo(px + T / 2, py + 8); ctx.lineTo(px + T / 2 + 7, py + 20);
    ctx.lineTo(px + T / 2 + 2, py + 16); ctx.lineTo(px + T / 2 - 2, py + 21);
    ctx.closePath(); ctx.fill();
    /* little pennant streaming with the wind */
    var w = GC.WIND_DIRS[state.wind.dir];
    ctx.strokeStyle = "#4a3826"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + T / 2, py + 8); ctx.lineTo(px + T / 2, py - 4); ctx.stroke();
    ctx.fillStyle = "#e8574a";
    ctx.beginPath();
    ctx.moveTo(px + T / 2, py - 4);
    ctx.lineTo(px + T / 2 + w.dx * 15, py - 1 + w.dy * 7);
    ctx.lineTo(px + T / 2, py + 3);
    ctx.closePath(); ctx.fill();
  }
  if (ch === "o") {
    var rocks = [[22, 40, 17], [42, 34, 13], [33, 24, 11]];
    for (var rI = 0; rI < rocks.length; rI++) {
      ctx.beginPath();
      ctx.arc(px + rocks[rI][0], py + rocks[rI][1], rocks[rI][2], 0, 6.29);
      ctx.fillStyle = rI % 2 ? "#7e8898" : "#98a2b2"; ctx.fill();
      ctx.strokeStyle = "rgba(40,48,64,0.6)"; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.beginPath();
      ctx.arc(px + rocks[rI][0] - 5, py + rocks[rI][1] - 6, rocks[rI][2] * 0.4, 0, 6.29);
      ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fill();
    }
    label(ctx, "COVER", px + T / 2, py + T - 8, 9, "rgba(255,255,255,0.9)", "center");
  }
  if (ch === "*") {
    ctx.save();
    ctx.translate(px + T / 2, py + T / 2);
    ctx.rotate(t / 420 + x);
    ctx.strokeStyle = "rgba(255,255,255,0.95)"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
    for (var arm = 0; arm < 3; arm++) {
      ctx.rotate(2.094);
      ctx.beginPath(); ctx.arc(0, 0, 15, 0.2, 1.7); ctx.stroke();
    }
    ctx.restore();
    ctx.beginPath(); ctx.arc(px + T / 2, py + T / 2, 5, 0, 6.29);
    ctx.fillStyle = "#eafff8"; ctx.fill();
  }
  if (ch === "s") {
    ctx.fillStyle = "#8d76b8";
    rr(ctx, px + 20, py + 12, 24, 38, 9); ctx.fill();
    ctx.strokeStyle = "#5e4a86"; ctx.lineWidth = 2; ctx.stroke();
    label(ctx, "✚", px + T / 2, py + 30, 20, "#ffffff", "center");
    label(ctx, "+2 HP", px + T / 2, py + T - 8, 9, "#3d2c5e", "center");
  }
  ctx.restore();
}

function tileOverlay(ctx, x, y, fill, stroke) {
  var px = GC.BOARD_X + x * GC.TILE, py = GC.BOARD_Y + y * GC.TILE;
  rr(ctx, px + 3, py + 3, GC.TILE - 6, GC.TILE - 6, 8);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2.2; ctx.stroke(); }
}

/* ---------- unit figures: one silhouette per class ---------- */
function drawUnitFigure(ctx, u, cx, cy, s, t) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  var bob = Math.sin(t / 480 + u.bobSeed) * 1.6;
  ctx.translate(0, bob);
  var dark = u.team === "enemy";
  /* cloak / body */
  ctx.fillStyle = u.color;
  ctx.strokeStyle = "rgba(20,26,44,0.75)"; ctx.lineWidth = 1.8;
  ctx.beginPath();
  if (u.shape === "brute" || u.shape === "boss") {
    ctx.moveTo(-17, 18); ctx.lineTo(-14, -8); ctx.quadraticCurveTo(0, -17, 14, -8);
    ctx.lineTo(17, 18); ctx.closePath();
  } else if (u.shape === "staff") {
    ctx.moveTo(-12, 19); ctx.lineTo(-6, -12); ctx.lineTo(6, -12); ctx.lineTo(12, 19); ctx.closePath();
  } else {
    ctx.moveTo(-11, 19); ctx.quadraticCurveTo(-13, -4, -6, -11);
    ctx.lineTo(7, -11); ctx.quadraticCurveTo(13, -2, 11, 19); ctx.closePath();
  }
  ctx.fill(); ctx.stroke();
  /* sash */
  ctx.strokeStyle = u.trim; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(-8, 8); ctx.lineTo(9, -3); ctx.stroke();
  /* head */
  ctx.beginPath(); ctx.arc(0, -17, 8, 0, 6.29);
  ctx.fillStyle = dark ? "#c9a189" : "#f2c894"; ctx.fill();
  ctx.strokeStyle = "rgba(20,26,44,0.6)"; ctx.lineWidth = 1.3; ctx.stroke();
  /* eyes */
  ctx.fillStyle = "#22304f";
  ctx.fillRect(-4.4, -18.4, 2.2, 2.6); ctx.fillRect(2.2, -18.4, 2.2, 2.6);

  if (u.shape === "blade") {
    ctx.fillStyle = u.trim;
    ctx.beginPath(); ctx.moveTo(-9, -21); ctx.lineTo(0, -31); ctx.lineTo(9, -21); ctx.lineTo(5, -19); ctx.lineTo(-5, -19);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    /* raised cutlass */
    ctx.strokeStyle = "#e9eef5"; ctx.lineWidth = 3.6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(11, -4); ctx.lineTo(24, -22); ctx.stroke();
    ctx.strokeStyle = "#7a5420"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(8, -1); ctx.lineTo(13, -7); ctx.stroke();
  } else if (u.shape === "bow") {
    ctx.fillStyle = "#2e6b45";
    ctx.beginPath(); ctx.arc(0, -19, 9.5, Math.PI, 0); ctx.lineTo(9.5, -13); ctx.lineTo(-9.5, -13);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#6d4a26"; ctx.lineWidth = 3; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(15, -4, 15, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = "#f5f0dc"; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(15 + 15 * Math.cos(-1.25), -4 + 15 * Math.sin(-1.25));
    ctx.lineTo(15 + 15 * Math.cos(1.25), -4 + 15 * Math.sin(1.25));
    ctx.stroke();
    ctx.strokeStyle = "#e9eef5"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(6, -4); ctx.lineTo(26, -4); ctx.stroke();
  } else if (u.shape === "staff") {
    ctx.fillStyle = u.color;
    ctx.beginPath(); ctx.moveTo(-11, -20); ctx.lineTo(2, -38); ctx.lineTo(11, -20); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = u.trim;
    ctx.beginPath(); ctx.ellipse(0, -20, 13, 3.6, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "#5b4632"; ctx.lineWidth = 3; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(14, 16); ctx.lineTo(17, -20); ctx.stroke();
    var glow = ctx.createRadialGradient(17, -25, 1, 17, -25, 13);
    glow.addColorStop(0, "rgba(190,227,255,0.95)");
    glow.addColorStop(1, "rgba(120,90,230,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(17, -25, 13, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#bfe3ff";
    ctx.beginPath(); ctx.arc(17, -25, 5.4, 0, 6.29); ctx.fill();
  } else if (u.shape === "shield") {
    ctx.fillStyle = "#dcecf7";
    ctx.beginPath(); ctx.arc(0, -19, 9.5, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#2f8fc4";
    ctx.beginPath();
    ctx.moveTo(-19, -8); ctx.lineTo(-6, -12); ctx.lineTo(-6, 6);
    ctx.quadraticCurveTo(-6, 15, -12.5, 19);
    ctx.quadraticCurveTo(-19, 15, -19, 6);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
    label(ctx, "✚", -12.5, 1, 15, "#ffffff", "center");
  } else if (u.shape === "hook") {
    ctx.fillStyle = "#8a5a24";
    ctx.beginPath(); ctx.ellipse(0, -22, 12, 4.4, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -23, 7.6, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#e8d9ae"; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(10, -2); ctx.quadraticCurveTo(24, -14, 20, -26); ctx.stroke();
    ctx.strokeStyle = "#cfd8e4"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(19, -28, 6, 0.4, 4.4); ctx.stroke();
  } else if (u.shape === "brute") {
    ctx.fillStyle = "#4a3566";
    ctx.beginPath(); ctx.arc(-10, -24, 5, 0, 6.29); ctx.arc(10, -24, 5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "#cfd8e4"; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(15, 2); ctx.lineTo(27, -14); ctx.stroke();
    ctx.fillStyle = "#8e9bb0";
    rr(ctx, 20, -24, 15, 12, 3); ctx.fill(); ctx.stroke();
  } else if (u.shape === "boss") {
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(-11, -22); ctx.lineTo(-11, -34); ctx.lineTo(-5, -27); ctx.lineTo(0, -37);
    ctx.lineTo(5, -27); ctx.lineTo(11, -34); ctx.lineTo(11, -22); ctx.closePath();
    ctx.fill(); ctx.strokeStyle = "#8a6a1e"; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.strokeStyle = "#2c1c3d"; ctx.lineWidth = 4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(16, 14); ctx.lineTo(20, -18); ctx.stroke();
    var storm = ctx.createRadialGradient(20, -25, 1, 20, -25, 16);
    storm.addColorStop(0, "rgba(255,209,102,0.95)");
    storm.addColorStop(1, "rgba(123,92,214,0)");
    ctx.fillStyle = storm;
    ctx.beginPath(); ctx.arc(20, -25, 16, 0, 6.29); ctx.fill();
    label(ctx, "⚡", 20, -25, 15, "#fff7e0", "center");
  }
  ctx.restore();
}
GC.drawUnitFigure = drawUnitFigure;

function drawUnit(ctx, state, u, t) {
  var cx = u.px, cy = u.py + 4;
  /* shadow + team ring */
  ctx.save();
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 21, 7, 0, 0, 6.29);
  ctx.fillStyle = "rgba(20,34,24,0.35)"; ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx, cy + 23, 23, 8.5, 0, 0, 6.29);
  ctx.strokeStyle = u.team === "player" ? "#2f9e5f" : "#d64541";
  ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(cx, cy + 23, 23, 8.5, 0, 0, 6.29);
  ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 1; ctx.stroke();
  if (u.acted && u.team === "player") ctx.globalAlpha = 0.55;
  if (u.flash > 0) { ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t / 24); }
  drawUnitFigure(ctx, u, cx, cy, u.shape === "boss" ? 1.18 : 1, t);
  ctx.restore();
  if (u.shield > 0) {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy - 4, 31, 0, 6.29);
    ctx.strokeStyle = "rgba(140,220,255,0.9)"; ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 5]); ctx.stroke();
    ctx.restore();
  }
  /* name + HP bar */
  var bw = 52, bx = cx - bw / 2, by = cy - 46;
  ctx.fillStyle = "rgba(18,28,50,0.78)";
  rr(ctx, bx - 14, by - 13, bw + 28, 25, 6); ctx.fill();
  label(ctx, u.name, cx, by - 6, 10.5, "#ffffff", "center");
  ctx.fillStyle = "#3a2027"; ctx.fillRect(bx, by + 2, bw, 6);
  var frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? "#57c96b" : frac > 0.25 ? "#f2b544" : "#e8574a";
  ctx.fillRect(bx, by + 2, bw * frac, 6);
  if (u.shield > 0) { ctx.fillStyle = "#8cdcff"; ctx.fillRect(bx, by + 2, Math.min(bw, u.shield * 3), 2.4); }
  label(ctx, u.hp + "/" + u.maxHp, cx + bw / 2 + 3, by + 5, 9, "#ffffff", "left");
  if (u.cd > 0 && u.team === "player") {
    ctx.beginPath(); ctx.arc(cx + 24, cy + 14, 9, 0, 6.29);
    ctx.fillStyle = "#33507e"; ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.4; ctx.stroke();
    label(ctx, "⏳" + u.cd, cx + 24, cy + 14.5, 9.5, "#ffffff", "center");
  }
  if (u.acted && u.team === "player") label(ctx, "✓", cx - 25, cy + 14, 17, "#bff0cd", "center");
}

/* ---------- top bar: initiative + wind compass ---------- */
function drawTopBar(ctx, state, t) {
  panel(ctx, 18, 12, 1244, 88, "rgba(24,38,70,0.94)");
  label(ctx, "GALECHART", 40, 40, 27, GOLD, "left");
  label(ctx, "Captains of the Shattered Sky", 40, 68, 13.5, "#cfe0f5", "left", "italic bold");
  var mission = GC.MISSIONS[state.missionIdx];
  label(ctx, mission ? mission.short : "", 40, 88, 11.5, "#9fc0e8", "left");

  /* initiative chips */
  label(ctx, "TURN ORDER", 300, 30, 11, "#9fc0e8", "left");
  var order = GC.initiativeOrder(state);
  var chipW = 52;
  for (var i = 0; i < order.length && i < 11; i++) {
    var u = order[i], cx = 300 + i * (chipW + 6), cy = 42;
    var active = (state.phase === "player" && u.team === "player" && !u.acted) ||
                 (state.phase === "enemy" && u.team === "enemy");
    rr(ctx, cx, cy, chipW, 50, 9);
    ctx.fillStyle = u.team === "player" ? "rgba(47,158,95,0.28)" : "rgba(214,69,65,0.30)";
    ctx.fill();
    ctx.strokeStyle = active ? GOLD : "rgba(255,255,255,0.35)";
    ctx.lineWidth = active ? 2.6 : 1.2; ctx.stroke();
    drawUnitFigure(ctx, u, cx + chipW / 2, cy + 24, 0.52, t);
    label(ctx, u.name.slice(0, 7), cx + chipW / 2, cy + 43, 9.5, "#ffffff", "center");
    if (u.acted && u.team === "player") label(ctx, "✓", cx + chipW - 8, cy + 9, 13, "#bff0cd", "center");
  }

  /* wind compass */
  var wx = 1012, wy = 56;
  ctx.beginPath(); ctx.arc(wx, wy, 37, 0, 6.29);
  ctx.fillStyle = "rgba(247,234,208,0.97)"; ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4; ctx.stroke();
  label(ctx, "N", wx, wy - 28, 10, INK, "center");
  label(ctx, "S", wx, wy + 29, 10, INK, "center");
  label(ctx, "W", wx - 28, wy, 10, INK, "center");
  label(ctx, "E", wx + 28, wy, 10, INK, "center");
  var w = GC.WIND_DIRS[state.wind.dir];
  ctx.save();
  ctx.translate(wx, wy);
  ctx.rotate(Math.atan2(w.dy, w.dx));
  ctx.fillStyle = "#c94f38";
  ctx.beginPath();
  ctx.moveTo(24, 0); ctx.lineTo(6, -8); ctx.lineTo(6, -3); ctx.lineTo(-20, -3);
  ctx.lineTo(-20, 3); ctx.lineTo(6, 3); ctx.lineTo(6, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  label(ctx, "WIND " + w.arrow + " " + w.name, 1062, 38, 17, "#ffffff", "left");
  label(ctx, "Strength " + state.wind.str + " · downwind +" + (8 + state.wind.str * 4) + "% hit", 1062, 60, 12.5, "#cfe0f5", "left");
  label(ctx, "shoves +1 tile downwind", 1062, 78, 12.5, "#cfe0f5", "left");

  /* round / phase badge */
  var phaseText = state.phase === "player" ? "YOUR PHASE" : state.phase === "enemy" ? "ENEMY PHASE" : "…";
  rr(ctx, 1062, 84, 0, 0, 1);
  label(ctx, "Round " + state.round + " · " + phaseText, 1240, 92, 12, state.phase === "player" ? "#bff0cd" : "#ffb3ab", "right");
}

/* ---------- right-hand panel ---------- */
function selectedUnit(state) {
  for (var i = 0; i < state.units.length; i++) if (state.units[i].id === state.selId) return state.units[i];
  return null;
}
GC.selectedUnit = selectedUnit;

function drawForecast(ctx, state, fc, x, y, w) {
  panel(ctx, x, y, w, 252, "rgba(255,248,230,0.98)");
  label(ctx, "⚔ DAMAGE FORECAST", x + 18, y + 24, 17, "#9c3524", "left");
  var a = fc.attacker, d = fc.defender;
  drawUnitFigure(ctx, a, x + 52, y + 76, 0.95, 0);
  label(ctx, a.name, x + 52, y + 108, 13, INK, "center");
  label(ctx, a.title, x + 52, y + 124, 10.5, "#6b5a3e", "center");
  label(ctx, "➜", x + w / 2, y + 72, 30, "#c94f38", "center");
  drawUnitFigure(ctx, d, x + w - 52, y + 76, 0.95, 0);
  label(ctx, d.name, x + w - 52, y + 108, 13, INK, "center");
  label(ctx, d.title, x + w - 52, y + 124, 10.5, "#6b5a3e", "center");

  var midX = x + w / 2;
  label(ctx, fc.hit + "% HIT", midX, y + 112, 24, fc.hit >= 75 ? "#2e7d46" : fc.hit >= 50 ? "#b97a16" : "#c0392b", "center");
  label(ctx, fc.dmg + " DAMAGE", midX, y + 138, 19, INK, "center");
  var line = y + 160;
  if (fc.pushTiles > 0) {
    var arrow = fc.pushVec.dx === 1 ? "→" : fc.pushVec.dx === -1 ? "←" : fc.pushVec.dy === 1 ? "↓" : "↑";
    var pushText = "Shove " + arrow + " " + fc.pushTiles + " tile" + (fc.pushTiles > 1 ? "s" : "") +
      (fc.pushResult && fc.pushResult.fell ? " — INTO THE VOID!" : "");
    label(ctx, pushText, midX, line, 14.5, fc.pushResult && fc.pushResult.fell ? "#c0392b" : "#33507e", "center");
    line += 20;
  }
  if (fc.counter) {
    label(ctx, "Counter: " + fc.counter.hit + "% for " + fc.counter.dmg, midX, line, 13, "#8a5a24", "center");
    line += 19;
  } else {
    label(ctx, "No counter-attack", midX, line, 13, "#2e7d46", "center");
    line += 19;
  }
  for (var i = 0; i < fc.notes.length && i < 3; i++) {
    label(ctx, "• " + fc.notes[i], x + 18, line + 4, 12.5, "#4a3d28", "left", "normal");
    line += 17;
  }
  var after = d.hp - fc.dmg;
  var verdict = after <= 0 ? "LETHAL if it lands — " + d.name + " falls!"
    : d.name + " would be left on " + after + " HP" + (d.shield ? " (shield first)" : "") + ".";
  label(ctx, verdict, midX, y + 234, 14, after <= 0 ? "#c0392b" : "#33507e", "center");
}

function drawUnitCard(ctx, state, u, x, y, w) {
  panel(ctx, x, y, w, 252, "rgba(255,248,230,0.98)");
  if (!u) {
    label(ctx, "Select a captain", x + 18, y + 30, 19, INK, "left");
    label(ctx, "Blue tiles = move · red ring = attack range", x + 18, y + 60, 14, "#4a3d28", "left", "normal");
    label(ctx, "Click an enemy in range to preview damage.", x + 18, y + 84, 14, "#4a3d28", "left", "normal");
    label(ctx, "Shove foes into void gaps — the sky is a weapon.", x + 18, y + 108, 14, "#4a3d28", "left", "normal");
    label(ctx, "Wind changes every round. Shoot downwind,", x + 18, y + 140, 14, "#4a3d28", "left", "normal");
    label(ctx, "stand upwind of ledges, and hold the spires.", x + 18, y + 162, 14, "#4a3d28", "left", "normal");
    return;
  }
  drawUnitFigure(ctx, u, x + 56, y + 66, 1.25, 0);
  label(ctx, u.name === u.title ? u.title : u.name + " — " + u.title, x + 104, y + 32, 20, INK, "left");
  var cls = GC.CLASSES[u.kind];
  var threat = {
    corsair: "Shoves captains toward the nearest ledge.",
    sniper: "Long range — deadliest shooting downwind.",
    brute: "Slow, huge, shoves 2 tiles. Do not stand by void.",
    acolyte: "Void magic at range 3, with a shove attached.",
    wardenBoss: "Marks a 3×3 tempest each round, then detonates it."
  };
  label(ctx, cls ? cls.blurb : (threat[u.kind] || ""), x + 104, y + 56, 12.5, "#6b5a3e", "left", "italic normal");
  var stats = "HP " + u.hp + "/" + u.maxHp + (u.shield ? "  (+shield " + u.shield + ")" : "") +
    "   Move " + u.move + "   Range " + u.rng[0] + "–" + u.rng[1] +
    "   Dmg " + u.dmg + "   Hit " + u.hit + "%";
  label(ctx, stats, x + 18, y + 112, 15, INK, "left");
  /* hp bar */
  ctx.fillStyle = "#d8c9a8"; rr(ctx, x + 18, y + 126, w - 36, 12, 6); ctx.fill();
  ctx.fillStyle = u.hp / u.maxHp > 0.4 ? "#57c96b" : "#e8574a";
  rr(ctx, x + 18, y + 126, (w - 36) * Math.max(0, u.hp / u.maxHp), 12, 6); ctx.fill();
  if (cls) {
    label(ctx, "✦ " + cls.ability + (u.cd > 0 ? "  (ready in " + u.cd + ")" : "  READY"), x + 18, y + 162, 16, u.cd > 0 ? "#8a7a5c" : "#7b3fa0", "left");
    label(ctx, cls.abilityText, x + 18, y + 186, 13.5, "#4a3d28", "left", "normal");
  }
  var terr = GC.terrainInfo(state, u.x, u.y);
  label(ctx, "Standing on: " + terr.name + (terr.elev ? " (+10% hit, +1 range)" : "") +
    (GC.hasCover(state, u) ? " · sheltered by cover rock" : ""), x + 18, y + 216, 13, "#33507e", "left", "normal");
  var statusLine = u.team === "enemy" ? "Hollow Fleet — it acts on the enemy phase. Shove it into the void!"
    : u.acted ? "✓ Has acted this round"
    : u.moved ? "Moved — strike, use ability, or Wait (U = undo move)"
    : "Ready: click a blue tile to move";
  label(ctx, statusLine, x + 18, y + 238, 13, "#6b5a3e", "left", "normal");
}

function drawSidePanel(ctx, state, t) {
  var x = 692, w = 554;
  var mission = GC.MISSIONS[state.missionIdx];
  panel(ctx, x, 116, w, 62, "rgba(24,38,70,0.94)");
  label(ctx, "🎯 " + (mission ? mission.objective : ""), x + 16, 138, 15.5, "#ffffff", "left");
  var foes = state.units.filter(function (u) { return u.team === "enemy" && u.hp > 0; }).length;
  var crew = state.units.filter(function (u) { return u.team === "player" && u.hp > 0; }).length;
  label(ctx, "Captains aloft: " + crew + "/5    Hollow Fleet left: " + foes +
    (state.bossMark ? "    ⚠ TEMPEST MARKED — move out!" : ""), x + 16, 162, 13, state.bossMark ? "#ffb3ab" : "#cfe0f5", "left");

  if (state.mode === "forecast" && state.forecast) {
    drawForecast(ctx, state, state.forecast, x, 188, w);
  } else {
    drawUnitCard(ctx, state, selectedUnit(state), x, 188, w);
  }

  /* action buttons */
  var sel = selectedUnit(state);
  var by = 452;
  if (state.mode === "forecast") {
    drawButton(ctx, "confirm", x, by, 268, 46, "⚔ CONFIRM ATTACK  (Enter)", true, true);
    drawButton(ctx, "cancel", x + 286, by, 268, 46, "✕ Cancel  (Esc)", true, false);
  } else if (state.mode === "ability") {
    drawButton(ctx, "cancel", x, by, 268, 46, "✕ Cancel ability  (Esc)", true, false);
    drawButton(ctx, "wait", x + 286, by, 268, 46, "Choose a glowing target…", false, false);
  } else {
    var canAct = state.phase === "player" && sel && !sel.acted;
    drawButton(ctx, "ability", x, by, 268, 46,
      sel && sel.ability ? "✦ " + sel.ability + (sel.cd > 0 ? " (" + sel.cd + ")" : "") : "✦ Ability",
      canAct && sel.cd <= 0, false);
    drawButton(ctx, "wait", x + 286, by, 268, 46, "⏸ Wait  (W)", canAct, false);
  }
  drawButton(ctx, "undo", x, by + 56, 176, 42, "↩ Undo move (U)", state.phase === "player" && !!state.undoInfo, false);
  drawButton(ctx, "end", x + 189, by + 56, 176, 42, "⏭ End Turn (E)", state.phase === "player", true);
  drawButton(ctx, "mute", x + 378, by + 56, 84, 42, state.muted ? "♪ OFF" : "♪ ON", true, false);
  drawButton(ctx, "help", x + 470, by + 56, 84, 42, "? Help", true, false);

  /* battle log */
  panel(ctx, x, 562, w, 66, "rgba(24,38,70,0.88)");
  var lines = state.log.slice(-3);
  for (var i = 0; i < lines.length; i++) {
    label(ctx, lines[i], x + 14, 578 + i * 19, 12.5, i === lines.length - 1 ? "#ffffff" : "#a9c2e2", "left", "normal");
  }
}

/* ---------- overlays & screens ---------- */
function drawBanner(ctx, state, t) {
  if (!state.banner || t > state.banner.until) return;
  var remain = state.banner.until - t;
  ctx.save();
  ctx.globalAlpha = Math.min(1, remain / 350);
  panel(ctx, 240, 300, 800, 104, "rgba(24,38,70,0.95)");
  label(ctx, state.banner.text, 640, 336, 36, GOLD, "center");
  if (state.banner.sub) label(ctx, state.banner.sub, 640, 374, 17, "#eaf3ff", "center", "normal");
  ctx.restore();
}

function drawHelp(ctx) {
  ctx.fillStyle = "rgba(10,18,38,0.72)";
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 290, 92, 700, 536, "rgba(255,248,230,0.99)");
  label(ctx, "HOW TO CAPTAIN", 640, 132, 30, "#9c3524", "center");
  var rows = [
    "🖱 Click a captain → blue tiles are moves, red ring is attack range.",
    "⚔ Click an enemy in range → damage forecast → CONFIRM ATTACK.",
    "🌬 WIND (top right) turns each round: ranged shots hit harder",
    "      downwind, weaker upwind; shoves travel +1 tile downwind.",
    "🕳 Shove or drag enemies into VOID gaps for a fatal fall.",
    "⛰ High spires: +10% hit, +1 range.  🪨 Cover rocks: −20% to be shot.",
    "🌀 Storm vents shove you with the wind if you end a move there.",
    "✚ Shrine stones heal 2 HP at round start. Bridges are chokepoints.",
    "✦ Each captain has an ability on cooldown — combine them:",
    "      Ropehook drags, Skyblade shoves, Tempest clears clusters.",
    "⌨ Arrows move cursor · Enter select/confirm · Tab next captain",
    "      U undo move · W wait · E end turn · M mute · H help · Esc cancel",
    "🏆 Win by defeating every Hollow Fleet foe. Lose if all captains fall."
  ];
  for (var i = 0; i < rows.length; i++) {
    label(ctx, rows[i], 340, 178 + i * 30, 16.5, INK, "left", "normal");
  }
  drawButton(ctx, "closeHelp", 520, 560, 240, 46, "Back to battle", true, true);
}

function drawTitle(ctx, state, t) {
  drawSky(ctx, t);
  /* hero isle with the crew posed */
  panel(ctx, 150, 54, 980, 612, "rgba(24,38,70,0.92)");
  label(ctx, "GALECHART", 640, 122, 64, GOLD, "center");
  label(ctx, "Captains of the Shattered Sky", 640, 166, 25, "#eaf3ff", "center", "italic bold");
  label(ctx, "Turn-based tactics where the WIND is a weapon: shoot downwind, shove foes into the void,", 640, 200, 15.5, "#cfe0f5", "center", "normal");
  label(ctx, "hold the spires, and read each round's turning gale before you commit.", 640, 222, 15.5, "#cfe0f5", "center", "normal");

  /* crew roster */
  for (var i = 0; i < GC.PLAYER_ROSTER.length; i++) {
    var entry = GC.PLAYER_ROSTER[i], cls = GC.CLASSES[entry.cls];
    var cx = 262 + i * 189, cy = 300;
    rr(ctx, cx - 86, cy - 58, 172, 148, 12);
    ctx.fillStyle = "rgba(247,234,208,0.96)"; ctx.fill();
    ctx.strokeStyle = cls.color; ctx.lineWidth = 3; ctx.stroke();
    var ghost = { team: "player", shape: cls.shape, color: cls.color, trim: cls.trim, bobSeed: i * 1.3 };
    drawUnitFigure(ctx, ghost, cx, cy - 6, 1.15, t);
    label(ctx, entry.name, cx, cy + 40, 16, INK, "center");
    label(ctx, cls.title, cx, cy + 60, 12, "#6b5a3e", "center");
    label(ctx, "✦ " + cls.ability, cx, cy + 78, 11.5, "#7b3fa0", "center");
  }

  /* mission select */
  label(ctx, "CHOOSE YOUR CHART", 640, 438, 16, "#9fc0e8", "center");
  for (var m = 0; m < GC.MISSIONS.length; m++) {
    var mx = 232 + m * 288, my = 458;
    var unlocked = m <= state.unlocked;
    GC.buttons.push({ id: "mission" + m, x: mx, y: my, w: 272, h: 118, enabled: unlocked });
    rr(ctx, mx, my, 272, 118, 14);
    var g = ctx.createLinearGradient(mx, my, mx, my + 118);
    if (unlocked) { g.addColorStop(0, "#f7ead0"); g.addColorStop(1, "#ecd9ae"); }
    else { g.addColorStop(0, "#5a6d8f"); g.addColorStop(1, "#43536f"); }
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.2; ctx.stroke();
    label(ctx, (unlocked ? "⛵ " : "🔒 ") + GC.MISSIONS[m].short, mx + 136, my + 30, 18, unlocked ? INK : "#d7e3f2", "center");
    var words = GC.MISSIONS[m].objective.split(" ");
    var line1 = "", line2 = "";
    for (var wi = 0; wi < words.length; wi++) {
      if ((line1 + words[wi]).length < 34) line1 += words[wi] + " ";
      else line2 += words[wi] + " ";
    }
    label(ctx, line1.trim(), mx + 136, my + 60, 12.5, unlocked ? "#4a3d28" : "#b9c9de", "center", "normal");
    label(ctx, line2.trim(), mx + 136, my + 79, 12.5, unlocked ? "#4a3d28" : "#b9c9de", "center", "normal");
    label(ctx, state.cleared[m] ? "✓ CLEARED" : "Mission " + (m + 1) + " of 3", mx + 136, my + 102, 12, state.cleared[m] ? "#2e7d46" : "#8a6a1e", "center");
  }
  label(ctx, "Mouse + keyboard · H for help · M to mute · fully offline", 640, 612, 13.5, "#9fc0e8", "center", "normal");
  drawButton(ctx, "help", 1086, 596, 84, 40, "? Help", true, false);
}

function drawBoon(ctx, state, t) {
  drawSky(ctx, t);
  panel(ctx, 170, 84, 940, 552, "rgba(24,38,70,0.94)");
  label(ctx, "🏆 " + GC.MISSIONS[state.missionIdx].short + " — CLEARED!", 640, 150, 36, GOLD, "center");
  label(ctx, "The crew sails on. Choose one boon to carry into the next chart:", 640, 192, 17, "#eaf3ff", "center", "normal");
  var choices = state.boonChoices || [];
  for (var i = 0; i < choices.length; i++) {
    var bx = 226 + i * 296, by = 240;
    GC.buttons.push({ id: "boon" + i, x: bx, y: by, w: 272, h: 250, enabled: true });
    rr(ctx, bx, by, 272, 250, 16);
    var g = ctx.createLinearGradient(bx, by, bx, by + 250);
    g.addColorStop(0, "#fff8e6"); g.addColorStop(1, "#f0dcb2");
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.stroke();
    label(ctx, choices[i].icon, bx + 136, by + 62, 52, INK, "center");
    label(ctx, choices[i].title, bx + 136, by + 122, 20, "#9c3524", "center");
    var words = choices[i].text.split(" "), l1 = "", l2 = "", l3 = "";
    for (var wi = 0; wi < words.length; wi++) {
      if ((l1 + words[wi]).length < 26) l1 += words[wi] + " ";
      else if ((l2 + words[wi]).length < 26) l2 += words[wi] + " ";
      else l3 += words[wi] + " ";
    }
    label(ctx, l1.trim(), bx + 136, by + 158, 14.5, "#4a3d28", "center", "normal");
    label(ctx, l2.trim(), bx + 136, by + 180, 14.5, "#4a3d28", "center", "normal");
    label(ctx, l3.trim(), bx + 136, by + 202, 14.5, "#4a3d28", "center", "normal");
    label(ctx, "Press " + (i + 1) + " or click", bx + 136, by + 230, 12, "#8a6a1e", "center");
  }
  label(ctx, "Boons so far: " + (state.boons.length ? state.boons.map(function (b) { return b.title; }).join(" · ") : "none yet"), 640, 548, 14.5, "#cfe0f5", "center", "normal");
  label(ctx, "Crew HP carries over — the Windwarden's mend matters.", 640, 578, 13.5, "#9fc0e8", "center", "normal");
}

function drawEndScreen(ctx, state, t, won) {
  drawSky(ctx, t);
  panel(ctx, 260, 110, 760, 500, "rgba(24,38,70,0.94)");
  label(ctx, won ? "🌅 THE SKY IS OURS" : "🌧 THE CREW FALLS", 640, 196, 44, won ? GOLD : "#ffb3ab", "center");
  label(ctx, won ? "The Tempest Warden's crown shatters over a calm dawn." : "The Hollow Fleet keeps the bridges… this time.", 640, 240, 17, "#eaf3ff", "center", "normal");
  label(ctx, won ? "Every chart is clear. The Shattered Sky sails free." : "Re-chart the wind and try the mission again.", 640, 266, 17, "#eaf3ff", "center", "normal");
  /* surviving crew / fallen silhouettes */
  var crew = state.units.filter(function (u) { return u.team === "player"; });
  for (var i = 0; i < crew.length; i++) {
    var cx = 420 + i * 110;
    ctx.save();
    if (crew[i].hp <= 0) ctx.globalAlpha = 0.35;
    drawUnitFigure(ctx, crew[i], cx, 348, 1.2, t);
    ctx.restore();
    label(ctx, crew[i].name, cx, 392, 14, "#ffffff", "center");
    label(ctx, crew[i].hp > 0 ? crew[i].hp + " HP" : "fallen", cx, 412, 12, crew[i].hp > 0 ? "#bff0cd" : "#ffb3ab", "center");
  }
  var s = state.stats;
  label(ctx, "Rounds sailed: " + s.rounds + "    Foes defeated: " + s.kills +
    "    Void falls dealt: " + s.falls + "    Captains lost: " + s.lost, 640, 462, 16, "#cfe0f5", "center");
  if (state.boons.length) {
    label(ctx, "Boons carried: " + state.boons.map(function (b) { return b.title; }).join(" · "), 640, 492, 14, "#9fc0e8", "center", "normal");
  }
  if (won) {
    drawButton(ctx, "title", 440, 524, 400, 52, "⛵ Back to the charts", true, true);
  } else {
    drawButton(ctx, "retry", 340, 524, 290, 52, "↻ Retry mission", true, true);
    drawButton(ctx, "title", 650, 524, 290, 52, "Back to the charts", true, false);
  }
}

/* ---------- the battle scene ---------- */
function drawBattle(ctx, state, t) {
  drawSky(ctx, t);
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  /* board backing shadow */
  rr(ctx, GC.BOARD_X - 12, GC.BOARD_Y - 12, GC.COLS * GC.TILE + 24, GC.ROWS * GC.TILE + 34, 18);
  ctx.fillStyle = "rgba(16,28,56,0.42)"; ctx.fill();

  var y, x;
  for (y = 0; y < GC.ROWS; y++) for (x = 0; x < GC.COLS; x++) drawTile(ctx, state, x, y, t);

  var sel = selectedUnit(state);
  /* attack-range ring first (never hides the board) */
  if (sel && state.phase === "player" && !sel.acted && state.mode !== "ability") {
    var ring = GC.attackRangeTiles(state, sel);
    for (var ri = 0; ri < ring.length; ri++) {
      tileOverlay(ctx, ring[ri].x, ring[ri].y, "rgba(214,69,65,0.20)", null);
    }
  }
  /* boss telegraph */
  if (state.bossMark) {
    for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
      var bx = state.bossMark.x + dx, by = state.bossMark.y + dy;
      if (!GC.inBounds(bx, by)) continue;
      var pulse = 0.30 + 0.14 * Math.sin(t / 180);
      tileOverlay(ctx, bx, by, "rgba(160,60,220," + pulse + ")", "rgba(220,160,255,0.95)");
    }
    var bc = GC.tileCenter(state.bossMark.x, state.bossMark.y);
    label(ctx, "⚡", bc.px, bc.py - 4, 30, "#ffffff", "center");
    label(ctx, "TEMPEST", bc.px, bc.py + 20, 11, "#ffffff", "center");
  }
  /* move overlay */
  if (sel && state.phase === "player" && !sel.acted && !sel.moved &&
      (state.mode === "idle" || state.mode === "forecast")) {
    var reach = GC.reachableTiles(state, sel);
    for (var key in reach.dist) {
      var parts = key.split(","), tx = +parts[0], ty = +parts[1];
      if (tx === sel.x && ty === sel.y) continue;
      tileOverlay(ctx, tx, ty, "rgba(64,140,255,0.42)", "rgba(190,225,255,0.95)");
      var c = GC.tileCenter(tx, ty);
      ctx.beginPath(); ctx.arc(c.px, c.py, 4, 0, 6.29);
      ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.fill();
    }
    /* path preview to hovered tile */
    if (state.hover && reach.dist[GC.tileKey(state.hover.x, state.hover.y)] !== undefined) {
      var path = GC.pathTo(reach, sel, state.hover.x, state.hover.y);
      ctx.save();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 4; ctx.lineCap = "round";
      ctx.setLineDash([2, 9]);
      ctx.beginPath();
      for (var pi = 0; pi < path.length; pi++) {
        var pc = GC.tileCenter(path[pi].x, path[pi].y);
        if (pi === 0) ctx.moveTo(pc.px, pc.py); else ctx.lineTo(pc.px, pc.py);
      }
      ctx.stroke();
      ctx.restore();
    }
  }
  /* ability targeting overlay */
  if (state.mode === "ability" && state.abilityTiles) {
    for (var ai = 0; ai < state.abilityTiles.length; ai++) {
      var at = state.abilityTiles[ai];
      tileOverlay(ctx, at.x, at.y, "rgba(160,90,230,0.40)", "rgba(230,200,255,0.98)");
    }
    if (state.hover && sel && sel.kind === "stormcaller") {
      for (var hy = -1; hy <= 1; hy++) for (var hx = -1; hx <= 1; hx++) {
        if (GC.inBounds(state.hover.x + hx, state.hover.y + hy)) {
          tileOverlay(ctx, state.hover.x + hx, state.hover.y + hy, "rgba(255,209,102,0.35)", "#ffd166");
        }
      }
    }
  }
  /* forecast: target ring + shove arrow */
  if (state.mode === "forecast" && state.forecast) {
    var fc = state.forecast, dc = GC.tileCenter(fc.defender.x, fc.defender.y);
    ctx.save();
    ctx.beginPath(); ctx.arc(dc.px, dc.py, 30 + 3 * Math.sin(t / 160), 0, 6.29);
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3.4; ctx.stroke();
    if (fc.pushTiles > 0) {
      var ex = dc.px + fc.pushVec.dx * GC.TILE * Math.min(2, fc.pushTiles);
      var ey = dc.py + fc.pushVec.dy * GC.TILE * Math.min(2, fc.pushTiles);
      ctx.strokeStyle = fc.pushResult && fc.pushResult.fell ? "#ff5a4a" : "#ffd166";
      ctx.lineWidth = 5; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(dc.px, dc.py); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(Math.atan2(fc.pushVec.dy, fc.pushVec.dx));
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-6, -9); ctx.lineTo(-6, 9); ctx.closePath(); ctx.fill();
      ctx.restore();
      if (fc.pushResult && fc.pushResult.fell) label(ctx, "VOID!", ex, ey - 24, 16, "#ff8a7a", "center");
    }
    ctx.restore();
  }
  /* cursor */
  if (state.cursor && state.phase === "player") {
    var ccx = GC.BOARD_X + state.cursor.x * GC.TILE, ccy = GC.BOARD_Y + state.cursor.y * GC.TILE;
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.6;
    var L = 14, T2 = GC.TILE;
    var corners = [[ccx + 2, ccy + 2, 1, 1], [ccx + T2 - 2, ccy + 2, -1, 1],
                   [ccx + 2, ccy + T2 - 2, 1, -1], [ccx + T2 - 2, ccy + T2 - 2, -1, -1]];
    for (var ci = 0; ci < 4; ci++) {
      ctx.beginPath();
      ctx.moveTo(corners[ci][0] + corners[ci][2] * L, corners[ci][1]);
      ctx.lineTo(corners[ci][0], corners[ci][1]);
      ctx.lineTo(corners[ci][0], corners[ci][1] + corners[ci][3] * L);
      ctx.stroke();
    }
  }
  /* selected ring */
  if (sel && sel.hp > 0) {
    ctx.beginPath();
    ctx.ellipse(sel.px, sel.py + 27, 27 + 2 * Math.sin(t / 200), 10, 0, 0, 6.29);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3.4; ctx.stroke();
  }

  var sorted = state.units.filter(function (u) { return u.hp > 0; })
    .sort(function (a, b) { return a.py - b.py; });
  for (var ui = 0; ui < sorted.length; ui++) drawUnit(ctx, state, sorted[ui], t);

  /* particles */
  for (var ppi = 0; ppi < state.particles.length; ppi++) {
    var p = state.particles[ppi];
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - (t - p.t0) / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
    ctx.restore();
  }
  /* floating combat text */
  for (var fi = 0; fi < state.floaters.length; fi++) {
    var f = state.floaters[fi], age = t - f.t0;
    if (age < 0 || age > 1600) continue;
    ctx.save();
    ctx.globalAlpha = age < 1100 ? 1 : 1 - (age - 1100) / 500;
    ctx.font = "bold " + (f.size || 21) + "px Georgia, serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = 4; ctx.strokeStyle = "rgba(16,28,56,0.85)";
    var fy = f.y - age * 0.028;
    ctx.strokeText(f.text, f.x, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, fy);
    ctx.restore();
  }
  ctx.restore();

  drawTopBar(ctx, state, t);
  drawSidePanel(ctx, state, t);

  /* bottom strip: legend + controls */
  panel(ctx, 18, 640, 1244, 66, "rgba(24,38,70,0.90)");
  label(ctx, "🟦 move   🟥 attack range   🕳 void = fatal fall   ⛰ spire +range   🪨 cover   🌀 vent shoves   ✚ shrine heals   🌉 bridge", 40, 662, 14.5, "#eaf3ff", "left", "normal");
  label(ctx, "Click captain → move → click enemy → confirm forecast   ·   Tab next · U undo · W wait · E end turn · H help · M mute", 40, 688, 13.5, "#9fc0e8", "left", "normal");
  label(ctx, state.phase === "enemy" ? "Hollow Fleet is moving…" : "Your move, Captain.", 1240, 675, 15, GOLD, "right");
}

GC.Render = {
  draw: function (ctx, state, t) {
    GC.buttons = [];
    if (state.screen === "title") drawTitle(ctx, state, t);
    else if (state.screen === "boon") drawBoon(ctx, state, t);
    else if (state.screen === "victory") drawEndScreen(ctx, state, t, true);
    else if (state.screen === "defeat") drawEndScreen(ctx, state, t, false);
    else drawBattle(ctx, state, t);
    if (state.screen === "battle") drawBanner(ctx, state, t);
    if (state.help) drawHelp(ctx);
  }
};

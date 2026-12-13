/* board.js — sky-island grid, terrain rules, wind, pathfinding. */
"use strict";
var GC = window.GC || (window.GC = {});

GC.COLS = 10;
GC.ROWS = 8;
GC.TILE = 64;
GC.BOARD_X = 34;
GC.BOARD_Y = 116;

/* Terrain legend for mission maps:
   . grass isle   , dry isle    ^ high spire (elevation)
   ~ void gap     = rope bridge o cover rock (blocks, shelters neighbours)
   * storm vent   s shrine stone (heals 2 HP at round start)            */
GC.TERRAIN = {
  ".": { name: "Grass Isle", passable: true, cost: 1, elev: 0 },
  ",": { name: "Dry Isle", passable: true, cost: 1, elev: 0 },
  "^": { name: "High Spire", passable: true, cost: 2, elev: 1 },
  "~": { name: "Void Gap", passable: false, cost: 99, elev: 0 },
  "=": { name: "Rope Bridge", passable: true, cost: 1, elev: 0 },
  "o": { name: "Cover Rock", passable: false, cost: 99, elev: 0 },
  "*": { name: "Storm Vent", passable: true, cost: 1, elev: 0 },
  "s": { name: "Shrine Stone", passable: true, cost: 1, elev: 0 }
};

GC.WIND_DIRS = [
  { dx: 1, dy: 0, arrow: "→", name: "East" },
  { dx: 0, dy: 1, arrow: "↓", name: "South" },
  { dx: -1, dy: 0, arrow: "←", name: "West" },
  { dx: 0, dy: -1, arrow: "↑", name: "North" }
];

function tileKey(x, y) { return x + "," + y; }
GC.tileKey = tileKey;

GC.inBounds = function (x, y) {
  return x >= 0 && y >= 0 && x < GC.COLS && y < GC.ROWS;
};

GC.terrainAt = function (state, x, y) {
  if (!GC.inBounds(x, y)) return "~";
  return state.grid[y].charAt(x);
};

GC.terrainInfo = function (state, x, y) {
  return GC.TERRAIN[GC.terrainAt(state, x, y)] || GC.TERRAIN["."];
};

GC.isVoid = function (state, x, y) {
  return GC.terrainAt(state, x, y) === "~";
};

GC.unitAt = function (state, x, y) {
  for (var i = 0; i < state.units.length; i++) {
    var u = state.units[i];
    if (u.hp > 0 && u.x === x && u.y === y) return u;
  }
  return null;
};

GC.manhattan = function (ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
};

/* Dijkstra over terrain costs; occupied tiles block, allies may be passed. */
GC.reachableTiles = function (state, unit) {
  var dist = {}, prev = {}, open = [{ x: unit.x, y: unit.y, d: 0 }];
  dist[tileKey(unit.x, unit.y)] = 0;
  while (open.length) {
    var best = 0;
    for (var i = 1; i < open.length; i++) if (open[i].d < open[best].d) best = i;
    var cur = open.splice(best, 1)[0];
    if (cur.d > dist[tileKey(cur.x, cur.y)]) continue;
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (var k = 0; k < 4; k++) {
      var nx = cur.x + dirs[k][0], ny = cur.y + dirs[k][1];
      if (!GC.inBounds(nx, ny)) continue;
      var info = GC.terrainInfo(state, nx, ny);
      if (!info.passable) continue;
      var occ = GC.unitAt(state, nx, ny);
      if (occ && occ.team !== unit.team) continue;
      var nd = cur.d + info.cost;
      if (nd > unit.move) continue;
      var key = tileKey(nx, ny);
      if (dist[key] === undefined || nd < dist[key]) {
        dist[key] = nd;
        prev[key] = tileKey(cur.x, cur.y);
        open.push({ x: nx, y: ny, d: nd });
      }
    }
  }
  /* cannot stop on an occupied tile */
  var out = {};
  for (var key2 in dist) {
    var parts = key2.split(","), tx = +parts[0], ty = +parts[1];
    var occ2 = GC.unitAt(state, tx, ty);
    if (occ2 && occ2 !== unit) continue;
    out[key2] = dist[key2];
  }
  return { dist: out, prev: prev };
};

GC.pathTo = function (reach, unit, tx, ty) {
  var path = [], key = tileKey(tx, ty), guard = 0;
  while (key && guard++ < 64) {
    var p = key.split(",");
    path.unshift({ x: +p[0], y: +p[1] });
    if (+p[0] === unit.x && +p[1] === unit.y) break;
    key = reach.prev[key];
  }
  return path;
};

/* Every tile a unit could strike from where it stands (range ring). */
GC.attackRangeTiles = function (state, unit) {
  var tiles = [], bonus = GC.terrainInfo(state, unit.x, unit.y).elev && unit.rng[1] > 1 ? 1 : 0;
  for (var y = 0; y < GC.ROWS; y++) {
    for (var x = 0; x < GC.COLS; x++) {
      var d = GC.manhattan(unit.x, unit.y, x, y);
      if (d >= unit.rng[0] && d <= unit.rng[1] + bonus) tiles.push({ x: x, y: y });
    }
  }
  return tiles;
};

GC.canStrike = function (state, attacker, defender) {
  var bonus = GC.terrainInfo(state, attacker.x, attacker.y).elev && attacker.rng[1] > 1 ? 1 : 0;
  var d = GC.manhattan(attacker.x, attacker.y, defender.x, defender.y);
  return d >= attacker.rng[0] && d <= attacker.rng[1] + bonus;
};

/* How the wind treats a shot: +1 downwind, -1 upwind, 0 across. */
GC.windAlignment = function (state, fromX, fromY, toX, toY) {
  var w = GC.WIND_DIRS[state.wind.dir];
  var dx = Math.sign(toX - fromX), dy = Math.sign(toY - fromY);
  var dot = dx * w.dx + dy * w.dy;
  if (dot > 0 && Math.abs(toX - fromX) >= Math.abs(toY - fromY) && w.dx !== 0) return 1;
  if (dot > 0 && Math.abs(toY - fromY) > Math.abs(toX - fromX) && w.dy !== 0) return 1;
  if (dot < 0 && Math.abs(toX - fromX) >= Math.abs(toY - fromY) && w.dx !== 0) return -1;
  if (dot < 0 && Math.abs(toY - fromY) > Math.abs(toX - fromX) && w.dy !== 0) return -1;
  return 0;
};

/* Push direction away from an attacker, along the dominant axis. */
GC.pushVector = function (fromX, fromY, toX, toY) {
  var dx = toX - fromX, dy = toY - fromY;
  if (Math.abs(dx) >= Math.abs(dy)) return { dx: Math.sign(dx) || 1, dy: 0 };
  return { dx: 0, dy: Math.sign(dy) || 1 };
};

/* Where a shove ends: tiles travelled, void fall, or a blocked slam. */
GC.simulatePush = function (state, unit, vec, tiles) {
  var x = unit.x, y = unit.y, steps = 0;
  for (var i = 0; i < tiles; i++) {
    var nx = x + vec.dx, ny = y + vec.dy;
    if (!GC.inBounds(nx, ny) || GC.isVoid(state, nx, ny)) {
      return { x: nx, y: ny, steps: steps, fell: true, slammed: false };
    }
    if (!GC.terrainInfo(state, nx, ny).passable || GC.unitAt(state, nx, ny)) {
      return { x: x, y: y, steps: steps, fell: false, slammed: steps < tiles };
    }
    x = nx; y = ny; steps++;
  }
  return { x: x, y: y, steps: steps, fell: false, slammed: false };
};

GC.hasCover = function (state, unit) {
  var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (var i = 0; i < 4; i++) {
    if (GC.terrainAt(state, unit.x + dirs[i][0], unit.y + dirs[i][1]) === "o") return true;
  }
  return false;
};

/* Deterministic per-tile hash so painted detail never flickers. */
GC.tileHash = function (x, y, salt) {
  var h = (x * 374761393 + y * 668265263 + (salt || 0) * 974634211) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
};

GC.tileCenter = function (x, y) {
  return {
    px: GC.BOARD_X + x * GC.TILE + GC.TILE / 2,
    py: GC.BOARD_Y + y * GC.TILE + GC.TILE / 2
  };
};

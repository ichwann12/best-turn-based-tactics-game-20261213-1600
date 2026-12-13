/* ai.js — Hollow Fleet brains: hunt the wounded, use the void. */
"use strict";
var GC = window.GC || (window.GC = {});

/* Score one destination tile for one enemy eyeing one captain. */
GC.scoreEnemyTile = function (state, enemy, dest, target) {
  var score = 0;
  var ghost = { x: dest.x, y: dest.y, rng: enemy.rng };
  var d = GC.manhattan(dest.x, dest.y, target.x, target.y);
  var bonus = GC.terrainInfo(state, dest.x, dest.y).elev && enemy.rng[1] > 1 ? 1 : 0;
  var canHit = d >= enemy.rng[0] && d <= enemy.rng[1] + bonus;
  if (canHit) {
    score += 100;
    var savedX = enemy.x, savedY = enemy.y;
    enemy.x = dest.x; enemy.y = dest.y;
    var fc = GC.forecastAttack(state, enemy, target, {});
    enemy.x = savedX; enemy.y = savedY;
    score += fc.hit * 0.4 + fc.dmg * 3;
    if (fc.dmg >= target.hp + target.shield) score += 160;      /* finish them */
    if (fc.pushResult && fc.pushResult.fell) score += 220;      /* into the sky! */
    else if (fc.pushTiles > 0) score += fc.pushTiles * 12;
    if (fc.counter) score -= fc.counter.dmg * 2;
  } else {
    score -= d * 9;                                              /* close the gap */
  }
  if (GC.terrainInfo(state, dest.x, dest.y).elev) score += 14;   /* take the spire */
  if (enemy.rng[1] > 1 && GC.hasCover(state, ghost)) score += 10;
  /* do not loiter on a ledge a Skyblade can shove you off */
  var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (var i = 0; i < 4; i++) {
    if (GC.isVoid(state, dest.x + dirs[i][0], dest.y + dirs[i][1])) score -= 16;
  }
  if (GC.terrainAt(state, dest.x, dest.y) === "*") score -= 22;  /* vents shove */
  score += GC.tileHash(dest.x, dest.y, enemy.id) * 4;            /* break ties */
  return score;
};

/* Plan a full enemy activation: where to go, whom to strike. */
GC.planEnemyTurn = function (state, enemy) {
  var players = state.units.filter(function (u) { return u.team === "player" && u.hp > 0; });
  if (!players.length) return null;
  var reach = GC.reachableTiles(state, enemy);
  var best = null;
  for (var key in reach.dist) {
    var parts = key.split(","), dest = { x: +parts[0], y: +parts[1] };
    for (var i = 0; i < players.length; i++) {
      var target = players[i];
      var score = GC.scoreEnemyTile(state, enemy, dest, target);
      score += (1 - target.hp / target.maxHp) * 45;              /* focus the wounded */
      if (target.kind === "warden") score += 12;                 /* silence the healer */
      if (!best || score > best.score) {
        best = { dest: dest, target: target, score: score };
      }
    }
  }
  if (!best) return null;
  var path = GC.pathTo(reach, enemy, best.dest.x, best.dest.y);
  var savedX = enemy.x, savedY = enemy.y;
  enemy.x = best.dest.x; enemy.y = best.dest.y;
  var canHit = GC.canStrike(state, enemy, best.target);
  enemy.x = savedX; enemy.y = savedY;
  return { path: path, dest: best.dest, target: canHit ? best.target : null };
};

/* The Tempest Warden paints its storm where captains cluster. */
GC.planBossTelegraph = function (state) {
  var players = state.units.filter(function (u) { return u.team === "player" && u.hp > 0; });
  var best = null;
  for (var cy = 0; cy < GC.ROWS; cy++) {
    for (var cx = 0; cx < GC.COLS; cx++) {
      var caught = 0, wounded = 0;
      for (var i = 0; i < players.length; i++) {
        if (Math.abs(players[i].x - cx) <= 1 && Math.abs(players[i].y - cy) <= 1) {
          caught++;
          wounded += 1 - players[i].hp / players[i].maxHp;
        }
      }
      var score = caught * 10 + wounded * 4 + GC.tileHash(cx, cy, state.round) * 2;
      if (caught > 0 && (!best || score > best.score)) best = { x: cx, y: cy, score: score };
    }
  }
  return best ? { x: best.x, y: best.y } : null;
};

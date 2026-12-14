/* game.js — Galechart state, turn flow, combat resolution, campaign. */
"use strict";
var GC = window.GC || (window.GC = {});

var SHOT = null;
try {
  var params = new URLSearchParams(window.location.search);
  SHOT = params.get("shot");
} catch (e) { SHOT = null; }

GC.Game = {
  canvas: null,
  ctx: null,
  animQueue: [],
  animCurrent: null,
  state: null,

  now: function () {
    return SHOT ? 12000 : performance.now();
  },

  freshState: function () {
    return {
      screen: "title", missionIdx: 0, grid: GC.MISSIONS[0].grid.slice(),
      units: [], round: 1, phase: "player",
      wind: { dir: 0, str: 1 }, selId: null,
      cursor: { x: 1, y: 4 }, hover: null,
      mode: "idle", forecast: null, abilityTiles: null,
      log: [], floaters: [], particles: [], shake: 0,
      banner: null, bossMark: null, undoInfo: null,
      help: false, muted: false,
      unlocked: 0, cleared: [false, false, false],
      boons: [], boonChoices: null,
      mods: { hp: 0, move: 0, dmg: 0, hit: 0, cdBonus: 0 },
      crewHp: {},
      stats: { rounds: 0, kills: 0, falls: 0, lost: 0 }
    };
  },

  log: function (text) {
    this.state.log.push(text);
    if (this.state.log.length > 30) this.state.log.shift();
  },

  floater: function (x, y, text, color, size) {
    var c = GC.tileCenter(x, y);
    this.state.floaters.push({
      x: c.px, y: c.py - 34, text: text, color: color || "#ffffff",
      size: size || 21, t0: this.now()
    });
  },

  burst: function (x, y, color, count) {
    var c = GC.tileCenter(x, y);
    for (var i = 0; i < (count || 14); i++) {
      var ang = Math.random() * 6.28, sp = 0.03 + Math.random() * 0.11;
      this.state.particles.push({
        x: c.px, y: c.py - 8,
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 0.05,
        r: 2 + Math.random() * 3.4, color: color,
        t0: this.now(), life: 520 + Math.random() * 380
      });
    }
  },

  banner: function (text, sub, ms) {
    this.state.banner = { text: text, sub: sub || "", until: this.now() + (ms || 1500) };
  },

  /* ---------- animation queue ---------- */
  busy: function () { return !!this.animCurrent || this.animQueue.length > 0; },

  enqueue: function (step) { this.animQueue.push(step); },

  tween: function (dur, tick, done) {
    this.enqueue({ dur: SHOT ? 1 : dur, tick: tick, done: done, start: null });
  },

  pause: function (ms, done) { this.tween(ms, function () {}, done); },

  updateAnims: function (t) {
    if (!this.animCurrent && this.animQueue.length) {
      this.animCurrent = this.animQueue.shift();
      this.animCurrent.start = t;
      if (this.animCurrent.begin) this.animCurrent.begin();
    }
    var cur = this.animCurrent;
    if (cur) {
      var k = Math.min(1, (t - cur.start) / Math.max(1, cur.dur));
      if (cur.tick) cur.tick(k);
      if (k >= 1) {
        this.animCurrent = null;
        if (cur.done) cur.done();
      }
    }
    var s = this.state;
    s.particles = s.particles.filter(function (p) { return t - p.t0 < p.life; });
    for (var i = 0; i < s.particles.length; i++) {
      s.particles[i].x += s.particles[i].vx * 16;
      s.particles[i].y += s.particles[i].vy * 16;
      s.particles[i].vy += 0.0022;
    }
    s.floaters = s.floaters.filter(function (f) { return t - f.t0 < 1700; });
    if (s.shake > 0) s.shake = Math.max(0, s.shake - 0.55);
    for (var j = 0; j < s.units.length; j++) {
      if (s.units[j].flash > 0) s.units[j].flash--;
    }
  },

  /* ---------- mission setup ---------- */
  startMission: function (idx, continuing) {
    var s = this.state, mission = GC.MISSIONS[idx];
    s.missionIdx = idx;
    s.grid = mission.grid.slice();
    s.units = [];
    s.round = 1;
    s.phase = "player";
    s.wind = { dir: mission.wind.dir, str: mission.wind.str };
    s.mode = "idle"; s.forecast = null; s.abilityTiles = null;
    s.undoInfo = null; s.floaters = []; s.particles = []; s.log = [];
    s.screen = "battle";
    if (!continuing) {
      s.mods = { hp: 0, move: 0, dmg: 0, hit: 0, cdBonus: 0 };
      s.boons = []; s.crewHp = {};
      s.stats = { rounds: 0, kills: 0, falls: 0, lost: 0 };
    }
    for (var i = 0; i < GC.PLAYER_ROSTER.length; i++) {
      var entry = GC.PLAYER_ROSTER[i], pos = mission.players[i];
      var u = GC.makeUnit("player", entry.cls, entry.name, pos[0], pos[1], s.mods);
      if (continuing && s.crewHp[entry.cls] !== undefined) {
        u.hp = Math.max(1, Math.min(u.maxHp, s.crewHp[entry.cls]));
      }
      s.units.push(u);
    }
    for (var e = 0; e < mission.enemies.length; e++) {
      var spec = mission.enemies[e];
      s.units.push(GC.makeUnit("enemy", spec[0], null, spec[1], spec[2], null));
    }
    s.bossMark = this.bossAlive() ? GC.planBossTelegraph(s) : null;
    this.log("» " + mission.name);
    this.log(mission.briefing);
    var w = GC.WIND_DIRS[s.wind.dir];
    this.log("Wind — Wind blows " + w.arrow + " " + w.name + ", strength " + s.wind.str + ". Shoot downwind!");
    if (s.bossMark) this.log("⚠ The Tempest Warden marks a patch of sky — do not end there!");
    /* mission intro card: objective, briefing and the opening gale in one read */
    this.banner(mission.name,
      mission.objective + "  ·  Wind " + w.arrow + " " + w.name + " " + s.wind.str, 2600);
    this.log("🎯 " + mission.objective + " — shove foes into the void, hold the spires.");
    var first = s.units.filter(function (u) { return u.team === "player"; })[0];
    this.selectUnit(first);
    GC.Audio.turn();
  },

  bossAlive: function () {
    return this.state.units.some(function (u) { return u.kind === "wardenBoss" && u.hp > 0; });
  },

  selectUnit: function (u) {
    if (!u) return;
    this.state.selId = u.id;
    this.state.cursor = { x: u.x, y: u.y };
    if (this.state.mode !== "forecast") this.state.mode = "idle";
    this.state.abilityTiles = null;
  },

  selected: function () { return GC.selectedUnit(this.state); },

  selectNextCaptain: function () {
    var s = this.state;
    var ready = s.units.filter(function (u) { return u.team === "player" && u.hp > 0 && !u.acted; });
    if (!ready.length) return;
    var idx = 0;
    for (var i = 0; i < ready.length; i++) if (ready[i].id === s.selId) idx = i + 1;
    this.selectUnit(ready[idx % ready.length]);
    GC.Audio.select();
  },

  /* ---------- player actions ---------- */
  clickTile: function (x, y) {
    var s = this.state;
    if (s.screen !== "battle" || s.phase !== "player" || this.busy() || s.help) return;
    s.cursor = { x: x, y: y };
    var clicked = GC.unitAt(s, x, y);
    var sel = this.selected();

    if (s.mode === "forecast") {
      if (clicked && s.forecast && clicked.id === s.forecast.defender.id) this.confirmForecast();
      else { s.mode = "idle"; s.forecast = null; }
      return;
    }
    if (s.mode === "ability") { this.useAbilityAt(x, y); return; }

    if (clicked && clicked.team === "player") {
      if (!clicked.acted) { this.selectUnit(clicked); GC.Audio.select(); }
      else this.log(clicked.name + " has already acted this round.");
      return;
    }
    if (!sel || sel.acted) return;

    if (clicked && clicked.team === "enemy") {
      if (GC.canStrike(s, sel, clicked)) {
        s.forecast = GC.forecastAttack(s, sel, clicked, {});
        s.mode = "forecast";
        GC.Audio.select();
      } else {
        var d = GC.manhattan(sel.x, sel.y, clicked.x, clicked.y);
        this.log(clicked.name + " is " + d + " tiles away — " + sel.name +
          " strikes at range " + sel.rng[0] + "–" + sel.rng[1] + ". Move closer" +
          (sel.rng[1] > 1 ? " or take a spire (+1 range)." : "."));
        this.floater(clicked.x, clicked.y, "OUT OF RANGE", "#ffd166", 16);
      }
      return;
    }
    if (!sel.moved) {
      var reach = GC.reachableTiles(s, sel);
      if (reach.dist[GC.tileKey(x, y)] !== undefined && !(x === sel.x && y === sel.y)) {
        var path = GC.pathTo(reach, sel, x, y);
        s.undoInfo = { unitId: sel.id, x: sel.x, y: sel.y };
        sel.moved = true;
        this.animateMove(sel, path, function () { GC.Game.afterMove(sel); });
      }
    }
  },

  afterMove: function (unit) {
    var s = this.state;
    var ch = GC.terrainAt(s, unit.x, unit.y);
    if (ch === "*") {
      var w = GC.WIND_DIRS[s.wind.dir];
      var nx = unit.x + w.dx, ny = unit.y + w.dy;
      this.log("» A storm vent catches " + unit.name + " — shoved " + w.arrow + " by the wind!");
      this.floater(unit.x, unit.y, "VENT SHOVE " + w.arrow, "#bfe3ff", 17);
      if (!GC.inBounds(nx, ny) || GC.isVoid(s, nx, ny)) {
        this.killUnit(unit, true);
        this.checkBattleEnd();
        return;
      }
      if (GC.terrainInfo(s, nx, ny).passable && !GC.unitAt(s, nx, ny)) {
        var from = { x: unit.px, y: unit.py };
        unit.x = nx; unit.y = ny;
        var to = GC.tileCenter(nx, ny);
        this.tween(240, function (k) {
          unit.px = from.x + (to.px - from.x) * k;
          unit.py = from.y + (to.py - from.y) * k - Math.sin(k * Math.PI) * 16;
        });
      }
    } else if (ch === "^") {
      this.floater(unit.x, unit.y, "HIGH GROUND +10%", "#ffffff", 15);
    } else if (ch === "s") {
      this.floater(unit.x, unit.y, "SHRINE +2 HP/ROUND", "#e4d4ff", 15);
    }
  },

  animateMove: function (unit, path, done) {
    if (path.length <= 1) { if (done) done(); return; }
    GC.Audio.move();
    var points = path.map(function (p) { return GC.tileCenter(p.x, p.y); });
    var total = points.length - 1;
    var self = this;
    this.tween(total * 150, function (k) {
      var seg = Math.min(total - 1, Math.floor(k * total));
      var local = k * total - seg;
      var a = points[seg], b = points[seg + 1];
      unit.px = a.px + (b.px - a.px) * local;
      unit.py = a.py + (b.py - a.py) * local - Math.sin(local * Math.PI) * 7;
    }, function () {
      var end = path[path.length - 1];
      unit.x = end.x; unit.y = end.y;
      var c = GC.tileCenter(end.x, end.y);
      unit.px = c.px; unit.py = c.py;
      if (done) done();
      void self;
    });
  },

  undoMove: function () {
    var s = this.state;
    if (!s.undoInfo || this.busy() || s.phase !== "player") return;
    var unit = null;
    for (var i = 0; i < s.units.length; i++) if (s.units[i].id === s.undoInfo.unitId) unit = s.units[i];
    if (!unit || unit.acted) return;
    unit.x = s.undoInfo.x; unit.y = s.undoInfo.y;
    var c = GC.tileCenter(unit.x, unit.y);
    unit.px = c.px; unit.py = c.py;
    unit.moved = false;
    s.undoInfo = null;
    s.mode = "idle"; s.forecast = null;
    this.selectUnit(unit);
    this.log("↩ " + unit.name + " steps back. No harm, no foul.");
    GC.Audio.select();
  },

  waitUnit: function () {
    var sel = this.selected();
    if (!sel || sel.acted || this.state.phase !== "player" || this.busy()) return;
    sel.acted = true;
    this.state.undoInfo = null;
    this.state.mode = "idle"; this.state.forecast = null;
    this.log("» " + sel.name + " holds position, watching the wind.");
    this.selectNextCaptain();
  },

  /* ---------- abilities ---------- */
  abilityTargets: function (unit) {
    var s = this.state, tiles = [];
    var i, u, d;
    if (unit.kind === "skyblade") {
      for (i = 0; i < s.units.length; i++) {
        u = s.units[i];
        if (u.team === "enemy" && u.hp > 0 && GC.manhattan(unit.x, unit.y, u.x, u.y) === 1) {
          tiles.push({ x: u.x, y: u.y });
        }
      }
    } else if (unit.kind === "archer") {
      for (i = 0; i < s.units.length; i++) {
        u = s.units[i];
        d = GC.manhattan(unit.x, unit.y, u.x, u.y);
        if (u.team === "enemy" && u.hp > 0 && d >= 2 && d <= 5) tiles.push({ x: u.x, y: u.y });
      }
    } else if (unit.kind === "stormcaller") {
      for (var y = 0; y < GC.ROWS; y++) for (var x = 0; x < GC.COLS; x++) {
        if (GC.manhattan(unit.x, unit.y, x, y) <= 3 && !GC.isVoid(s, x, y)) tiles.push({ x: x, y: y });
      }
    } else if (unit.kind === "warden") {
      for (i = 0; i < s.units.length; i++) {
        u = s.units[i];
        if (u.team === "player" && u.hp > 0 && GC.manhattan(unit.x, unit.y, u.x, u.y) <= 3) {
          tiles.push({ x: u.x, y: u.y });
        }
      }
    } else if (unit.kind === "raider") {
      for (i = 0; i < s.units.length; i++) {
        u = s.units[i];
        d = GC.manhattan(unit.x, unit.y, u.x, u.y);
        if (u.team === "enemy" && u.hp > 0 && d >= 2 && d <= 3) tiles.push({ x: u.x, y: u.y });
      }
    }
    return tiles;
  },

  beginAbility: function () {
    var s = this.state, sel = this.selected();
    if (!sel || sel.acted || sel.cd > 0 || s.phase !== "player" || this.busy()) return;
    var tiles = this.abilityTargets(sel);
    if (!tiles.length) {
      this.log("✦ " + sel.ability + " has no valid target from here — reposition first.");
      this.floater(sel.x, sel.y, "NO TARGET", "#ffd166", 16);
      return;
    }
    s.mode = "ability";
    s.abilityTiles = tiles;
    this.log("✦ " + sel.name + " readies " + sel.ability + " — choose a glowing target.");
    GC.Audio.select();
  },

  spendAbility: function (unit) {
    unit.cd = Math.max(1, unit.cdMax - this.state.mods.cdBonus);
    unit.acted = true;
    this.state.undoInfo = null;
    this.state.mode = "idle";
    this.state.abilityTiles = null;
    this.state.forecast = null;
  },

  useAbilityAt: function (x, y) {
    var s = this.state, sel = this.selected();
    if (!sel) return;
    var valid = (s.abilityTiles || []).some(function (t) { return t.x === x && t.y === y; });
    if (!valid) { s.mode = "idle"; s.abilityTiles = null; return; }
    var target = GC.unitAt(s, x, y);
    var self = this;

    if (sel.kind === "skyblade" && target) {
      s.forecast = GC.forecastAttack(s, sel, target, { push: 2, dmgBonus: 2, ability: true });
      s.mode = "forecast";
      return;
    }
    if (sel.kind === "archer" && target) {
      s.forecast = GC.forecastAttack(s, sel, target,
        { push: 1, dmgBonus: 2, ignoreCover: true, ranged: true, ability: true });
      s.mode = "forecast";
      return;
    }
    if (sel.kind === "stormcaller") {
      this.spendAbility(sel);
      GC.Audio.lightning();
      s.shake = 7;
      this.log("⚡ " + sel.name + " calls Chain Tempest down on the marked patch!");
      var victims = s.units.filter(function (u) {
        return u.team === "enemy" && u.hp > 0 && Math.abs(u.x - x) <= 1 && Math.abs(u.y - y) <= 1;
      });
      this.burst(x, y, "#bfe3ff", 30);
      this.floater(x, y, "⚡ CHAIN TEMPEST", "#d9c7ff", 22);
      this.pause(420, function () {
        victims.forEach(function (v) { self.applyDamage(v, 6, sel, "tempest"); });
        self.afterAction(sel);
      });
      return;
    }
    if (sel.kind === "warden" && target) {
      this.spendAbility(sel);
      GC.Audio.heal();
      var healed = Math.min(9, target.maxHp - target.hp);
      target.hp += healed;
      target.shield = Math.max(target.shield, 6);
      this.burst(target.x, target.y, "#8cdcff", 18);
      this.floater(target.x, target.y, "+" + healed + " HP · SHIELD 6", "#a8ecff", 19);
      this.log("✚ Mira's Aegis Mend restores " + target.name + " (+" + healed + " HP, shield 6).");
      this.pause(380, function () { self.afterAction(sel); });
      return;
    }
    if (sel.kind === "raider" && target) {
      this.spendAbility(sel);
      GC.Audio.attack();
      var vec = GC.pushVector(target.x, target.y, sel.x, sel.y);
      var result = GC.simulatePush(s, target, vec, 2);
      this.log("» Juno's skyhook bites — " + target.name + " is dragged toward the edge!");
      this.floater(target.x, target.y, "HOOKED!", "#ffd166", 20);
      var from = { x: target.px, y: target.py };
      var toTile = result.fell ? { x: result.x, y: result.y } : { x: result.x, y: result.y };
      var to = GC.tileCenter(toTile.x, toTile.y);
      this.tween(380, function (k) {
        target.px = from.x + (to.px - from.x) * k;
        target.py = from.y + (to.py - from.y) * k - Math.sin(k * Math.PI) * 20;
      }, function () {
        if (result.fell) {
          self.killUnit(target, true);
        } else {
          target.x = result.x; target.y = result.y;
          target.px = to.px; target.py = to.py;
          self.applyDamage(target, 4, sel, "hook");
        }
        self.afterAction(sel);
      });
      return;
    }
    s.mode = "idle"; s.abilityTiles = null;
  },

  /* ---------- combat ---------- */
  confirmForecast: function () {
    var s = this.state, fc = s.forecast;
    if (!fc || this.busy()) return;
    s.mode = "idle"; s.forecast = null;
    var attacker = fc.attacker;
    if (fc.ability) this.spendAbility(attacker);
    else { attacker.acted = true; s.undoInfo = null; }
    this.resolveAttack(fc, function () { GC.Game.afterAction(attacker); });
  },

  resolveAttack: function (fc, done) {
    var s = this.state, a = fc.attacker, d = fc.defender, self = this;
    GC.Audio.attack();
    var home = { x: a.px, y: a.py };
    var dc = GC.tileCenter(d.x, d.y);
    var lunge = a.rng[1] > 1 ? 0.12 : 0.42;
    this.tween(300, function (k) {
      var t = k < 0.5 ? k * 2 : (1 - k) * 2;
      a.px = home.x + (dc.px - home.x) * lunge * t;
      a.py = home.y + (dc.py - home.y) * lunge * t - Math.sin(t * Math.PI) * 10;
    }, function () {
      a.px = home.x; a.py = home.y;
      var roll = Math.random() * 100;
      if (roll >= fc.hit) {
        GC.Audio.miss();
        var why = fc.notes.length ? fc.notes[0] : "the wind";
        self.floater(d.x, d.y, "MISS!", "#ffffff", 23);
        self.log("» " + a.name + " misses " + d.name + " (" + fc.hit + "% — " + why + ").");
        self.pause(360, function () { if (done) done(); });
        return;
      }
      GC.Audio.hit();
      s.shake = Math.max(s.shake, 4);
      d.flash = 8;
      self.burst(d.x, d.y, "#ffd166", 16);
      var align = GC.windAlignment(s, a.x, a.y, d.x, d.y);
      var tag = a.rng[1] > 1 && align > 0 ? " DOWNWIND!" : a.rng[1] > 1 && align < 0 ? " upwind" : "";
      self.floater(d.x, d.y, "-" + fc.dmg + tag, tag ? "#ffe08a" : "#ffffff", 23);
      self.log("⚔ " + a.name + " hits " + d.name + " for " + fc.dmg + tag.toLowerCase() + ".");
      self.applyDamage(d, fc.dmg, a, "strike");
      var finish = function () {
        if (fc.counter && d.hp > 0 && a.hp > 0 && Math.random() * 100 < fc.counter.hit) {
          self.pause(260, function () {
            GC.Audio.hit();
            a.flash = 8;
            self.floater(a.x, a.y, "COUNTER -" + fc.counter.dmg, "#ffb3ab", 18);
            self.log("↩ " + d.name + " counters " + a.name + " for " + fc.counter.dmg + ".");
            self.applyDamage(a, fc.counter.dmg, d, "counter");
            self.pause(340, function () { if (done) done(); });
          });
        } else {
          if (fc.counter && d.hp > 0) {
            self.floater(a.x, a.y, "counter misses", "#cfe0f5", 14);
          }
          self.pause(320, function () { if (done) done(); });
        }
      };
      if (d.hp > 0 && fc.pushTiles > 0 && fc.pushResult) {
        self.animatePush(d, fc.pushVec, fc.pushTiles, fc.pushResult, finish);
      } else {
        finish();
      }
    });
  },

  animatePush: function (unit, vec, tiles, result, done) {
    var self = this;
    var from = { x: unit.px, y: unit.py };
    var to = GC.tileCenter(result.x, result.y);
    this.tween(340, function (k) {
      unit.px = from.x + (to.px - from.x) * k;
      unit.py = from.y + (to.py - from.y) * k - Math.sin(k * Math.PI) * 14;
    }, function () {
      if (result.fell) {
        self.killUnit(unit, true);
      } else {
        unit.x = result.x; unit.y = result.y;
        unit.px = to.px; unit.py = to.py;
        if (result.slammed) {
          self.floater(unit.x, unit.y, "SLAM -2", "#ffd166", 18);
          self.log("✕ " + unit.name + " slams into an obstacle (+2 damage).");
          self.applyDamage(unit, 2, null, "slam");
        } else if (result.steps > 0) {
          self.log("Wind — " + unit.name + " is shoved " + result.steps + " tile" + (result.steps > 1 ? "s" : "") + ".");
        }
      }
      if (done) done();
    });
  },

  applyDamage: function (unit, dmg, source, kind) {
    if (unit.hp <= 0) return;
    var remaining = dmg;
    if (unit.shield > 0) {
      var absorbed = Math.min(unit.shield, remaining);
      unit.shield -= absorbed;
      remaining -= absorbed;
      if (absorbed > 0) this.floater(unit.x, unit.y, "shield -" + absorbed, "#8cdcff", 15);
    }
    unit.hp -= remaining;
    if (unit.hp <= 0) this.killUnit(unit, false, source);
    void kind;
  },

  killUnit: function (unit, fell, source) {
    var s = this.state;
    if (unit.hp <= 0 && unit.dead) return;
    unit.hp = 0;
    unit.dead = true;
    if (fell) {
      GC.Audio.fall();
      this.floater(unit.x, unit.y, "✕ FELL INTO THE SKY!", "#ff8a7a", 20);
      this.log("✕ " + unit.name + " falls into the Shattered Sky!");
      if (unit.team === "enemy") s.stats.falls++;
    } else {
      this.burst(unit.x, unit.y, unit.team === "player" ? "#ffb3ab" : "#ffd166", 22);
      this.log((unit.team === "player" ? "✕ " : "✕ ") + unit.name + " is defeated!");
    }
    if (unit.team === "enemy") s.stats.kills++;
    else s.stats.lost++;
    if (s.selId === unit.id) s.selId = null;
    void source;
  },

  afterAction: function (unit) {
    if (this.checkBattleEnd()) return;
    if (this.state.phase === "player") {
      var ready = this.state.units.filter(function (u) {
        return u.team === "player" && u.hp > 0 && !u.acted;
      });
      if (ready.length) {
        if (!unit || unit.acted || unit.hp <= 0) this.selectUnit(ready[0]);
      } else {
        this.log("All captains have acted — press End Turn (E).");
      }
    }
  },

  checkBattleEnd: function () {
    var s = this.state;
    if (s.screen !== "battle") return true;
    var foes = s.units.filter(function (u) { return u.team === "enemy" && u.hp > 0; }).length;
    var crew = s.units.filter(function (u) { return u.team === "player" && u.hp > 0; }).length;
    if (crew === 0) {
      s.screen = "defeat";
      GC.Audio.defeat();
      return true;
    }
    if (foes === 0) {
      s.cleared[s.missionIdx] = true;
      s.unlocked = Math.max(s.unlocked, Math.min(2, s.missionIdx + 1));
      s.units.forEach(function (u) {
        if (u.team === "player") s.crewHp[u.kind] = Math.max(1, u.hp);
      });
      GC.Audio.victory();
      if (s.missionIdx >= 2) {
        s.screen = "victory";
      } else {
        s.boonChoices = GC.boonChoicesFor(s.missionIdx);
        s.screen = "boon";
      }
      return true;
    }
    return false;
  },

  /* ---------- enemy phase & rounds ---------- */
  endTurn: function () {
    var s = this.state;
    if (s.screen !== "battle" || s.phase !== "player" || this.busy()) return;
    s.mode = "idle"; s.forecast = null; s.abilityTiles = null; s.undoInfo = null;
    s.phase = "enemy";
    s.stats.rounds = Math.max(s.stats.rounds, s.round);
    this.banner("ENEMY PHASE", "The Hollow Fleet rides the wind…", 1300);
    GC.Audio.turn();
    var self = this;
    this.pause(650, function () { self.detonateBossMark(function () { self.enemyPhase(0); }); });
  },

  detonateBossMark: function (done) {
    var s = this.state;
    if (!s.bossMark || !this.bossAlive()) { s.bossMark = null; done(); return; }
    var mark = s.bossMark;
    s.bossMark = null;
    GC.Audio.lightning();
    s.shake = 10;
    this.burst(mark.x, mark.y, "#d9c7ff", 36);
    this.floater(mark.x, mark.y, "⚡ TEMPEST STRIKES!", "#e4d4ff", 24);
    this.log("⚡ The marked tempest crashes down!");
    var self = this;
    this.pause(480, function () {
      s.units.filter(function (u) {
        return u.team === "player" && u.hp > 0 &&
          Math.abs(u.x - mark.x) <= 1 && Math.abs(u.y - mark.y) <= 1;
      }).forEach(function (u) {
        self.floater(u.x, u.y, "-9 TEMPEST", "#e4d4ff", 20);
        self.applyDamage(u, 9, null, "tempest");
      });
      if (self.checkBattleEnd()) return;
      done();
    });
  },

  enemyPhase: function (index) {
    var s = this.state, self = this;
    if (s.screen !== "battle") return;
    var enemies = s.units.filter(function (u) { return u.team === "enemy" && u.hp > 0; });
    if (index >= enemies.length) { this.newRound(); return; }
    var enemy = enemies[index];
    s.selId = enemy.id;
    var plan = GC.planEnemyTurn(s, enemy);
    if (!plan) { this.enemyPhase(index + 1); return; }
    this.animateMove(enemy, plan.path, function () {
      self.afterMove(enemy);
      self.pause(220, function () {
        if (enemy.hp <= 0) { self.enemyPhase(index + 1); return; }
        if (plan.target && plan.target.hp > 0 && GC.canStrike(s, enemy, plan.target)) {
          var fc = GC.forecastAttack(s, enemy, plan.target, {});
          self.resolveAttack(fc, function () {
            if (self.checkBattleEnd()) return;
            self.enemyPhase(index + 1);
          });
        } else {
          self.enemyPhase(index + 1);
        }
      });
    });
  },

  newRound: function () {
    var s = this.state;
    if (this.checkBattleEnd()) return;
    s.round++;
    s.phase = "player";
    /* the gale turns: mostly veers one point, sometimes reverses */
    var veer = Math.random() < 0.22 ? 2 : (Math.random() < 0.5 ? 1 : 3);
    s.wind.dir = (s.wind.dir + veer) % 4;
    s.wind.str = Math.random() < 0.45 ? 2 : 1;
    var w = GC.WIND_DIRS[s.wind.dir];
    s.units.forEach(function (u) {
      u.acted = false; u.moved = false;
      if (u.cd > 0) u.cd--;
      if (u.hp > 0 && GC.terrainAt(s, u.x, u.y) === "s") {
        u.hp = Math.min(u.maxHp, u.hp + 2);
        GC.Game.floater(u.x, u.y, "+2 SHRINE", "#e4d4ff", 15);
      }
    });
    s.bossMark = this.bossAlive() ? GC.planBossTelegraph(s) : null;
    this.banner("ROUND " + s.round + " — YOUR PHASE",
      "Wind turns " + w.arrow + " " + w.name + " (strength " + s.wind.str + ")" +
      (s.bossMark ? " · ⚠ tempest marked!" : ""), 1600);
    this.log("Wind — Round " + s.round + ": wind now blows " + w.arrow + " " + w.name +
      ", strength " + s.wind.str + ".");
    if (s.bossMark) this.log("⚠ The Tempest Warden marks a new patch — move out of it!");
    GC.Audio.turn();
    var first = s.units.filter(function (u) { return u.team === "player" && u.hp > 0; })[0];
    this.selectUnit(first);
  },

  /* ---------- buttons & campaign ---------- */
  pressButton: function (id) {
    var s = this.state;
    if (id === "help") { s.help = true; return; }
    if (id === "closeHelp") { s.help = false; return; }
    if (id === "mute") {
      s.muted = !s.muted;
      GC.Audio.muted = s.muted;
      return;
    }
    if (s.help) return;
    if (id.indexOf("mission") === 0) {
      var idx = +id.slice(7);
      if (idx <= s.unlocked) {
        GC.Audio.ensure();
        this.startMission(idx, idx > 0 && s.cleared[idx - 1]);
      }
      return;
    }
    if (id.indexOf("boon") === 0) {
      var choice = (s.boonChoices || [])[+id.slice(4)];
      if (choice) this.applyBoon(choice);
      return;
    }
    if (id === "title") { s.screen = "title"; return; }
    if (id === "retry") { this.startMission(s.missionIdx, s.missionIdx > 0); return; }
    if (s.screen !== "battle") return;
    if (id === "confirm") this.confirmForecast();
    else if (id === "cancel") { s.mode = "idle"; s.forecast = null; s.abilityTiles = null; }
    else if (id === "ability") this.beginAbility();
    else if (id === "wait") this.waitUnit();
    else if (id === "undo") this.undoMove();
    else if (id === "end") this.endTurn();
  },

  applyBoon: function (boon) {
    var s = this.state;
    s.boons.push(boon);
    if (boon.id === "hull") { s.mods.hp += 4; }
    else if (boon.id === "sails") { s.mods.move += 1; }
    else if (boon.id === "charts") { s.mods.hit += 8; }
    else if (boon.id === "powder") { s.mods.dmg += 2; }
    else if (boon.id === "rigging") { s.mods.cdBonus += 1; }
    else if (boon.id === "feast") {
      for (var k in s.crewHp) s.crewHp[k] = 999;
    }
    if (boon.id === "hull") {
      for (var k2 in s.crewHp) s.crewHp[k2] += 4;
    }
    GC.Audio.heal();
    this.startMission(s.missionIdx + 1, true);
    this.log("✦ Boon carried: " + boon.title + " — " + boon.text);
  },

  /* ---------- screenshot demo states (real game states, posed) ---------- */
  setupShot: function (shot) {
    var s = this.state;
    if (shot === "cover") {
      this.startMission(1, false);
      s.round = 3;
      s.wind = { dir: 0, str: 2 };
      s.stats = { rounds: 3, kills: 1, falls: 1, lost: 0 };
      var byKind = {};
      s.units.forEach(function (u) { byKind[u.team + ":" + u.kind] = u; });
      /* the signature play, posed mid-decision: Vessa's Gust Slash shoves a
         corsair east, the wind adds a tile, and the void does the rest */
      var vessa = byKind["player:skyblade"];
      this.place(vessa, 2, 3);
      this.place(byKind["player:archer"], 1, 0);       /* Pell on the spire */
      this.place(byKind["player:stormcaller"], 2, 5);  /* Odran on the spire */
      this.place(byKind["player:warden"], 1, 4);
      byKind["player:warden"].shield = 6;
      this.place(byKind["player:raider"], 3, 6);
      var corsair = s.units.filter(function (u) { return u.kind === "corsair"; })[0];
      this.place(corsair, 3, 3);
      corsair.hp = 11;
      var brute = byKind["enemy:brute"];
      this.place(brute, 8, 5); brute.hp = 24;
      var sniper = s.units.filter(function (u) { return u.kind === "sniper"; })[0];
      this.place(sniper, 8, 2); sniper.hp = 14;
      var acolyte = byKind["enemy:acolyte"];
      this.place(acolyte, 7, 4);
      vessa.hp = 19;
      s.log = [
        "✕ Juno dragged a corsair off the market isle!",
        "Wind — Round 3: wind blows → East, strength 2.",
        "» Vessa's Gust Slash lines up the void shove…"
      ];
      s.banner = null;
      this.selectUnit(vessa);
      s.forecast = GC.forecastAttack(s, vessa, corsair, { push: 2, dmgBonus: 2, ability: true });
      s.mode = "forecast";
      s.cursor = { x: 3, y: 3 };
      this.floater(8, 5, "-10 SLAM", "#ffd166", 19);
      this.floater(3, 6, "HOOK READY", "#ffe08a", 15);
    } else if (shot === "boss") {
      this.startMission(2, true);
      s.round = 4;
      s.wind = { dir: 2, str: 2 };
      s.cleared = [true, true, false];
      s.unlocked = 2;
      s.boons = [GC.BOONS[0], GC.BOONS[2]];
      var kinds = {};
      s.units.forEach(function (u) { kinds[u.team + ":" + u.kind] = u; });
      this.place(kinds["player:skyblade"], 3, 4);
      this.place(kinds["player:archer"], 3, 3);
      this.place(kinds["player:stormcaller"], 1, 5);
      this.place(kinds["player:warden"], 2, 5);
      this.place(kinds["player:raider"], 5, 3);
      kinds["player:skyblade"].hp = 15;
      kinds["player:stormcaller"].hp = 9;
      var boss = kinds["enemy:wardenBoss"];
      this.place(boss, 7, 3);
      boss.hp = 38;
      s.bossMark = { x: 2, y: 4 };
      s.phase = "enemy";
      s.mode = "idle";
      s.selId = boss.id;
      s.log = [
        "⚡ The Tempest Warden marks the captains' cluster!",
        "Wind — Wind blows ← West, strength 2 — shoot west, hard.",
        "⚠ Move out of the violet patch before it detonates!"
      ];
      s.banner = null;
      this.floater(7, 3, "TEMPEST WARDEN", "#e4d4ff", 18);
    } else if (shot === "boon") {
      s.cleared = [true, false, false];
      s.unlocked = 1;
      s.missionIdx = 0;
      s.boons = [];
      s.boonChoices = GC.boonChoicesFor(0);
      s.screen = "boon";
      s.stats = { rounds: 5, kills: 5, falls: 2, lost: 0 };
    } else if (shot === "victory") {
      this.startMission(2, true);
      s.cleared = [true, true, true];
      s.unlocked = 2;
      s.boons = [GC.BOONS[0], GC.BOONS[3]];
      s.stats = { rounds: 14, kills: 17, falls: 5, lost: 1 };
      var hpLeft = { skyblade: 14, archer: 18, stormcaller: 0, warden: 11, raider: 16 };
      s.units.forEach(function (u) {
        if (u.team === "player") { u.hp = hpLeft[u.kind]; u.dead = u.hp <= 0; }
        else u.hp = 0;
      });
      s.screen = "victory";
      s.banner = null;
    }
  },

  place: function (unit, x, y) {
    unit.x = x; unit.y = y;
    var c = GC.tileCenter(x, y);
    unit.px = c.px; unit.py = c.py;
  },

  init: function () {
    this.canvas = document.getElementById("game-canvas");
    this.ctx = this.canvas.getContext("2d");
    this.state = this.freshState();
    var fallback = document.getElementById("fallback");
    if (fallback) fallback.style.display = "none";
    if (SHOT) this.setupShot(SHOT);
    var self = this;
    function frame() {
      var t = self.now();
      if (!SHOT) self.updateAnims(t);
      GC.Render.draw(self.ctx, self.state, t);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", function () { GC.Game.init(); });
} else {
  GC.Game.init();
}

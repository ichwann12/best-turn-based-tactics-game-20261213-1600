/* units.js — captain classes, enemy kinds, and the damage forecast. */
"use strict";
var GC = window.GC || (window.GC = {});

/* Five captains, five silhouettes, five ways to weaponise the wind. */
GC.CLASSES = {
  skyblade: {
    title: "Skyblade", glyph: "S", hp: 26, move: 5, rng: [1, 1], dmg: 9, hit: 90, spd: 8,
    color: "#e8574a", trim: "#ffd166", shape: "blade",
    ability: "Gust Slash", cdMax: 2,
    abilityText: "Adjacent strike, shoves 2 tiles (+1 downwind).",
    blurb: "Duelist of the rope bridges. Every cut ends in a gust."
  },
  archer: {
    title: "Gale Archer", glyph: "A", hp: 18, move: 4, rng: [2, 4], dmg: 8, hit: 82, spd: 7,
    color: "#3fae6a", trim: "#e9f7c9", shape: "bow",
    ability: "Piercing Gale", cdMax: 3,
    abilityText: "Range 2–5 shot that ignores cover and shoves 1.",
    blurb: "Reads the wind like sheet music. Downwind, she never misses."
  },
  stormcaller: {
    title: "Stormcaller", glyph: "T", hp: 16, move: 4, rng: [1, 3], dmg: 7, hit: 85, spd: 5,
    color: "#7b5cd6", trim: "#bfe3ff", shape: "staff",
    ability: "Chain Tempest", cdMax: 3,
    abilityText: "Lightning on a 3×3 patch within range 3. 6 damage.",
    blurb: "Bottled thunder, uncorked politely over enemy formations."
  },
  warden: {
    title: "Windwarden", glyph: "W", hp: 22, move: 4, rng: [1, 2], dmg: 5, hit: 88, spd: 6,
    color: "#2f8fc4", trim: "#ffffff", shape: "shield",
    ability: "Aegis Mend", cdMax: 2,
    abilityText: "Heal an ally 9 HP and grant a 6 HP wind shield.",
    blurb: "Keeps captains aloft: mends, shields, and holds the line."
  },
  raider: {
    title: "Ropehook Raider", glyph: "R", hp: 20, move: 6, rng: [1, 1], dmg: 7, hit: 88, spd: 9,
    color: "#e08a2e", trim: "#5b3a1e", shape: "hook",
    ability: "Skyhook Pull", cdMax: 2,
    abilityText: "Hook an enemy within 3 and drag it 2 tiles toward you.",
    blurb: "Drags foes to the edge, then lets the sky finish the job."
  }
};

/* The Hollow Fleet: same sky, worse manners. */
GC.ENEMIES = {
  corsair: {
    title: "Hollow Corsair", glyph: "c", hp: 18, move: 5, rng: [1, 1], dmg: 7, hit: 84, spd: 6,
    color: "#8c4a56", trim: "#d9c7a7", shape: "blade", push: 1
  },
  sniper: {
    title: "Crosswind Sniper", glyph: "x", hp: 14, move: 4, rng: [2, 4], dmg: 7, hit: 80, spd: 5,
    color: "#5d6b8a", trim: "#f2d492", shape: "bow", push: 0
  },
  brute: {
    title: "Ballast Brute", glyph: "B", hp: 34, move: 3, rng: [1, 1], dmg: 11, hit: 78, spd: 3,
    color: "#6b4a8c", trim: "#ffb3c1", shape: "brute", push: 2
  },
  acolyte: {
    title: "Void Acolyte", glyph: "v", hp: 15, move: 4, rng: [1, 3], dmg: 6, hit: 84, spd: 6,
    color: "#3d7a7a", trim: "#c9f2e4", shape: "staff", push: 1
  },
  wardenBoss: {
    title: "Tempest Warden", glyph: "Ω", hp: 52, move: 3, rng: [1, 3], dmg: 10, hit: 86, spd: 4,
    color: "#40284f", trim: "#ffd166", shape: "boss", push: 2
  }
};

GC.PLAYER_ROSTER = [
  { cls: "skyblade", name: "Vessa" },
  { cls: "archer", name: "Pell" },
  { cls: "stormcaller", name: "Odran" },
  { cls: "warden", name: "Mira" },
  { cls: "raider", name: "Juno" }
];

var nextUnitId = 1;
GC.makeUnit = function (team, kind, name, x, y, mods) {
  var base = team === "player" ? GC.CLASSES[kind] : GC.ENEMIES[kind];
  var u = {
    id: nextUnitId++, team: team, kind: kind, name: name || base.title,
    title: base.title, glyph: base.glyph, shape: base.shape,
    color: base.color, trim: base.trim,
    x: x, y: y, px: 0, py: 0,
    maxHp: base.hp + (mods && mods.hp ? mods.hp : 0),
    move: base.move + (mods && mods.move ? mods.move : 0),
    rng: base.rng.slice(), dmg: base.dmg + (mods && mods.dmg ? mods.dmg : 0),
    hit: base.hit + (mods && mods.hit ? mods.hit : 0),
    spd: base.spd, push: base.push || 0,
    ability: base.ability || null, cdMax: base.cdMax || 0, cd: 0,
    shield: 0, acted: false, moved: false, flash: 0, bobSeed: Math.random() * 6.28
  };
  u.hp = u.maxHp;
  var c = GC.tileCenter(x, y);
  u.px = c.px; u.py = c.py;
  return u;
};

/* The forecast panel's brain: every modifier named, nothing hidden. */
GC.forecastAttack = function (state, attacker, defender, opts) {
  opts = opts || {};
  var notes = [];
  var hit = attacker.hit;
  var dmg = attacker.dmg + (opts.dmgBonus || 0);
  var ranged = attacker.rng[1] > 1 || opts.ranged;
  var align = GC.windAlignment(state, attacker.x, attacker.y, defender.x, defender.y);
  var w = GC.WIND_DIRS[state.wind.dir];
  if (ranged && align > 0) {
    hit += 8 + state.wind.str * 4; dmg += state.wind.str;
    notes.push("Downwind " + w.arrow + "  +" + (8 + state.wind.str * 4) + "% hit, +" + state.wind.str + " dmg");
  } else if (ranged && align < 0) {
    hit -= 10 + state.wind.str * 4; dmg = Math.max(1, dmg - state.wind.str);
    notes.push("Upwind " + w.arrow + "  −" + (10 + state.wind.str * 4) + "% hit, −" + state.wind.str + " dmg");
  } else if (ranged) {
    notes.push("Crosswind — no wind modifier");
  }
  if (GC.terrainInfo(state, attacker.x, attacker.y).elev) {
    hit += 10; notes.push("High spire  +10% hit" + (ranged ? ", +1 range" : ""));
  }
  if (GC.terrainInfo(state, defender.x, defender.y).elev && !GC.terrainInfo(state, attacker.x, attacker.y).elev) {
    hit -= 10; notes.push("Target on high ground  −10% hit");
  }
  if (ranged && GC.hasCover(state, defender) && !opts.ignoreCover) {
    hit -= 20; notes.push("Cover rock shelters target  −20% hit");
  }
  if (opts.ignoreCover) notes.push("Piercing Gale ignores cover");
  if (defender.shield > 0) notes.push("Wind shield absorbs " + defender.shield + " first");
  hit = Math.max(5, Math.min(100, hit));

  var pushTiles = opts.push !== undefined ? opts.push : attacker.push;
  var vec = GC.pushVector(attacker.x, attacker.y, defender.x, defender.y);
  var windBoost = 0;
  if (pushTiles > 0 && vec.dx === w.dx && vec.dy === w.dy) {
    windBoost = 1;
    notes.push("Shove rides the wind  +1 tile");
  }
  var pushResult = pushTiles > 0
    ? GC.simulatePush(state, defender, vec, pushTiles + windBoost)
    : null;
  if (pushResult && pushResult.fell) notes.push("⚠ Shoved into the VOID — fatal fall!");
  else if (pushResult && pushResult.slammed) notes.push("Shove slams into an obstacle  +2 dmg");

  var counter = null;
  if (!opts.noCounter && defender.hp - dmg > 0 && GC.canStrike(state, defender, attacker)) {
    counter = { dmg: Math.max(1, Math.floor(defender.dmg / 2)), hit: Math.min(95, defender.hit) };
  }
  return {
    attacker: attacker, defender: defender, hit: hit, dmg: dmg,
    notes: notes, counter: counter, pushTiles: pushTiles + windBoost,
    pushVec: vec, pushResult: pushResult, ability: !!opts.ability
  };
};

/* Initiative order for the top bar: speed first, captains win ties. */
GC.initiativeOrder = function (state) {
  return state.units.filter(function (u) { return u.hp > 0; }).slice().sort(function (a, b) {
    if (b.spd !== a.spd) return b.spd - a.spd;
    if (a.team !== b.team) return a.team === "player" ? -1 : 1;
    return a.id - b.id;
  });
};

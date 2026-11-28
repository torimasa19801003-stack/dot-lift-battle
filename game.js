'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
ctx.imageSmoothingEnabled = false;

const W = canvas.width, H = canvas.height;
const box = { x: 285, y: 405, s: 330 };
const player = { x: 450, y: 570, r: 8, hp: 99, poison: 0, inv: 0, xHit: false };
const keys = new Set();
let mode = 'menu';
let elapsed = 0;
let turnTime = 0;
let attackType = 0;
let projectiles = [];
let lifts = [];
let warnings = [];
let shieldFlash = 0;

const attacks = [
  '横追尾レーザー', '縦追尾レーザー', '扇状槍', '床突き槍',
  '落下槍', '波状弾幕', 'リフト追撃槍'
];

addEventListener('keydown', e => {
  keys.add(e.key.toLower);
  if (e.key === 'Enter' && mode === 'menu') startTurn();
  if (e.key === 'Enter' && mode === 'over') location.reload();
});
addEventListener('keyup', e => keys.delete(e.key.toLower));

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function inBox(x, y, pad = 0) { return x > box.x + pad && x < box.x + box.s - pad && y > box.y + pad && y < box.y + box.s - pad; }

function startTurn() {
  projectiles = []; lifts = []; warnings = [];
  attackType = attackType % attacks.length;
  turnTime = 0;
  mode = 'battle';
  player.x = box.x + box.s / 2;
  player.y = box.y + box.s - 30;
  setupAttack();
}

function setupAttack() {
  if (attackType === 0) {
    warnings.push({ type: 'lane', y: box.y + 70, t: 1.2 });
  } else if (attackType === 1) {
    warnings.push({ type: 'lane', x: box.x + box.s / 2, t: 1.2 });
  } else if (attackType === 2) {
    warnings.push({ type: 'fan', t: 1.1 });
  } else if (attackType === 3) {
    for (let i = 0; i < 5; i++) warnings.push({ type: 'floor', x: box.x + 35 + i * 62, t: 1.0 + i * 0.06 });
  } else if (attackType === 4) {
    for (let i = 0; i < 7; i++) warnings.push({ type: 'drop', x: box.x + 20 + i * 46, t: 0.8 + i * 0.08 });
  } else if (attackType === 5) {
    warnings.push({ type: 'wave', t: 0.9 });
  } else {
    lifts = [
      { x: box.x + 15, y: box.y + 120, w: 58, h: 16, vx: 105, vy: 0 },
      { x: box.x + box.s - 73, y: box.y + 210, w: 58, h: 16, vx: -105, vy: 0 }
    ];
  }
}

function spawnLaser(type) {
  if (type === 0) {
    projectiles.push({ type: 'spear', x: box.x - 10, y: box.y + 70, vx: 220, vy: 0, seek: 28, r: 7, life: 3 });
  } else if (type === 1) {
    projectiles.push({ type: 'spear', x: box.x + box.s / 2, y: box.y - 10, vx: 0, vy: 220, seek: 28, r: 7, life: 3 });
  }
}

function update(dt) {
  elapsed += dt;
  if (mode !== 'battle') return;
  turnTime += dt;
  player.inv = Math.max(0, player.inv - dt);

  let speed = keys.has('shift') ? 132 : 180;
  let dx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
  let dy = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
  if (dx && dy) { dx *= .707; dy *= .707; }
  player.x += dx * speed * dt;
  player.y += dy * speed * dt;
  player.x = clamp(player.x, box.x + 10, box.x + box.s - 10);
  player.y = clamp(player.y, box.y + 10, box.y + box.s - 10);

  for (const w of warnings) {
    w.t -= dt;
    if (w.t > 0) continue;
    if (w.done) continue;
    w.done = true;
    if (w.type === 'lane') {
      const vertical = w.x !== undefined;
      if (vertical) projectiles.push({ type: 'laser', x: w.x, y: box.y, vx: 0, vy: 0, w: 18, h: box.s, r: 9, life: .42, poison: 0 });
      else projectiles.push({ type: 'laser', x: box.x, y: w.y, vx: 0, vy: 0, w: box.s, h: 18, r: 9, life: .42, poison: 0 });
    } else if (w.type === 'fan') {
      for (let i = -4; i <= 4; i++) {
        const a = Math.PI * .5 + i * .12;
        projectiles.push({ type: 'spear', x: box.x + box.s / 2, y: box.y - 10, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, seek: 22, r: 7, life: 3, poison: i % 2 === 0 ? 3 : 0 });
      }
    } else if (w.type === 'floor') {
      projectiles.push({ type: 'spear', x: w.x, y: box.y + box.s - 8, vx: 0, vy: -260, seek: 12, r: 7, life: 1.7, poison: 2 });
    } else if (w.type === 'drop') {
      projectiles.push({ type: 'spear', x: w.x, y: box.y - 5, vx: 0, vy: 250, seek: 18, r: 7, life: 2, poison: 2 });
    } else if (w.type === 'wave') {
      projectiles.push({ type: 'wave', x: box.x - 10, y: box.y + box.s / 2, vx: 210, vy: 0, baseY: box.y + box.s / 2, seek: 30, r: 7, life: 3, phase: turnTime, poison: 2 });
    }
  }

  if (attackType === 0 && turnTime % 0.55 < dt) spawnLaser(0);
  if (attackType === 1 && turnTime % 0.55 < dt) spawnLaser(1);

  if (attackType === 6) {
    lifts.forEach(l => {
      l.x += l.vx * dt;
      if (l.x < box.x + 8 || l.x + l.w > box.x + box.s - 8) l.vx *= -1;
      if (turnTime % .85 < dt) {
        const y = l.y + l.h / 2;
        projectiles.push({ type: 'spear', x: box.x - 8, y, vx: 215, vy: (player.y - y) * .22, seek: 42, r: 7, life: 3.2, poison: 3 });
        projectiles.push({ type: 'spear', x: box.x + box.s + 8, y, vx: -215, vy: (player.y - y) * .22, seek: 42, r: 7, life: 3.2, poison: 3 });
      }
    });
  }

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;
    if (p.type === 'laser') {
      // Laser remains as a transient hit zone.
    } else {
      const dx = player.x - p.x, dy = player.y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      const seek = p.seek * dt;
      p.vx += dx / len * seek;
      p.vy += dy / len * seek;
      const vlen = Math.hypot(p.vx, p.vy) || 1;
      p.vx = p.vx / vlen * clamp(vlen, 120, 300);
      p.vy = p.vy / vlen * clamp(vlen, 120, 300);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.type === 'wave') p.y = p.baseY + Math.sin(p.x * .032 + p.phase) * 48;
    }

    if (p.life <= 0) { projectiles.splice(i, 1); continue; }
    let hit = p.type === 'laser'
      ? p.x < player.x && p.x + p.w > player.x && p.y < player.y && p.y + p.h > player.y
      : Math.hypot(p.x - player.x, p.y - player.y) < p.r + player.r;
    if (hit) damage(p.poison || 0);
  }

  lifts.forEach(l => {
    if (player.x > l.x && player.x < l.x + l.w && player.y > l.y && player.y < l.y + l.h) damage(2);
  });

  if (player.poison > 0) {
    player.poisonTimer = (player.poisonTimer || 0) + dt;
    if (player.poisonTimer >= 1.1) {
      player.poisonTimer = 0;
      applyPoisonTick();
    }
  }

  if (turnTime > 9.5) {
    mode = 'menu';
    attackType = (attackType + 1) % attacks.length;
  }
}

function damage(normal) {
  if (player.inv > 0) return;
  player.inv = .15;
  const poisonUsed = Math.min(player.poison, normal);
  player.poison -= poisonUsed;
  const hpLoss = normal - poisonUsed;
  player.hp = Math.max(0, player.hp - hpLoss);
  if (hpLoss > 0) shieldFlash = .12;
  if (player.hp <= 0) mode = 'over';
}

function applyPoisonTick() {
  if (player.poison > 0) {
    player.poison -= 1;
  } else {
    player.hp = Math.max(0, player.hp - 1);
  }
  if (player.hp <= 0) mode = 'over';
}

function drawPixelEnemy() {
  ctx.save();
  ctx.translate(450, 215);

  // Fan of original spears behind the character.
  ctx.strokeStyle = '#8798c7'; ctx.lineWidth = 5;
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 8, -15);
    ctx.lineTo(i * 24, -155);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i * 24 - 10, -155);
    ctx.lineTo(i * 24, -174);
    ctx.lineTo(i * 24 + 10, -155);
    ctx.fillStyle = '#d5defa'; ctx.fill();
  }

  // Head.
  ctx.fillStyle = '#c5b8d2'; ctx.fillRect(-30, -92, 60, 54);
  ctx.fillStyle = '#6a6178'; ctx.fillRect(-30, -92, 60, 14);
  ctx.fillStyle = '#101522'; ctx.fillRect(-20, -66, 10, 8); ctx.fillRect(10, -66, 10, 8);

  // Hoodie/hood.
  ctx.fillStyle = '#604f82'; ctx.fillRect(-43, -38, 86, 82);
  ctx.fillStyle = '#7c66a7'; ctx.fillRect(-52, -24, 104, 20);
  ctx.fillRect(-48, 42, 96, 24);
  ctx.fillStyle = '#8b74b5'; ctx.fillRect(-58, -18, 16, 62); ctx.fillRect(42, -18, 16, 62);
  ctx.fillStyle = '#d7cfeb'; ctx.fillRect(-8, -32, 3, 18); ctx.fillRect(5, -32, 3, 18);
  ctx.fillStyle = '#3e3557'; ctx.fillRect(-24, 38, 48, 8);
  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#080a16'; ctx.fillRect(0, 0, W, H);
  drawPixelEnemy();

  ctx.strokeStyle = '#fff'; ctx.lineWidth = 5;
  ctx.strokeRect(box.x, box.y, box.s, box.s);

  warnings.forEach(w => {
    if (w.done) return;
    ctx.fillStyle = 'rgba(255, 85, 95, .32)';
    if (w.type === 'lane' && w.x !== undefined) ctx.fillRect(w.x - 9, box.y, 18, box.s);
    else if (w.type === 'lane') ctx.fillRect(box.x, w.y - 9, box.s, 18);
    else if (w.type === 'floor') ctx.fillRect(w.x - 14, box.y + box.s - 35, 28, 35);
    else if (w.type === 'drop') ctx.fillRect(w.x - 14, box.y, 28, 40);
  });

  lifts.forEach(l => { ctx.fillStyle = '#68718f'; ctx.fillRect(l.x, l.y, l.w, l.h); ctx.fillStyle = '#b8c2dc'; ctx.fillRect(l.x, l.y, l.w, 4); });

  projectiles.forEach(p => {
    ctx.fillStyle = p.poison ? '#d18cff' : '#f4f4ff';
    if (p.type === 'laser') ctx.fillRect(p.x, p.y, p.w, p.h);
    else { ctx.beginPath(); ctx.moveTo(p.x - 9, p.y); ctx.lineTo(p.x + 9, p.y); ctx.lineTo(p.x, p.y - 18); ctx.closePath(); ctx.fill(); }
  });

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = shieldFlash > 0 ? '#fff' : '#ff4f68';
  ctx.fillRect(-player.r, -player.r, player.r * 2, player.r * 2);
  ctx.restore();

  ctx.fillStyle = '#fff'; ctx.font = '18px monospace';
  ctx.fillText('HP  ' + player.hp + ' / 99', box.x - 35, box.y - 18);
  if (player.poison > 0) ctx.fillStyle = '#c56cff';
  ctx.fillText(player.poison > 0 ? '毒  ' + player.poison : '', box.x + 200, box.y - 18);

  ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  if (mode === 'menu') {
    ctx.font = '24px monospace'; ctx.fillText('ENTERで攻撃開始', W / 2, 690);
  } else if (mode === 'battle') {
    ctx.font = '16px monospace'; ctx.fillText(attacks[attackType], W / 2, 60);
  } else if (mode === 'over') {
    ctx.font = '28px monospace'; ctx.fillText('GAME OVER', W / 2, 690);
  }
  ctx.textAlign = 'start';
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(.033, (now - last) / 1000);
  last = now;
  update(dt);
  shieldFlash = Math.max(0, shieldFlash - dt);
  draw();
  statusEl.textContent = mode === 'battle' ? attacks[attackType] : '待機中';
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

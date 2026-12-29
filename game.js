const c = document.getElementById('c'), ctx = c.getContext('2d');
let W, H, cam = {x: 0, y: 0}, race = 'human', gold = 250, wood = 150, food = 1, maxFood = 5;
let eGold = 300, eWood = 200, eFood = 1, eMaxFood = 5;
let units = [], blds = [], trees = [], mines = [], sel = null, buildMode = null, over = false;
let drag = false, sx = 0, sy = 0, moved = false;

const CFG = {
  human: {
    name: 'Альянс', col: '#3b82f6',
    th: 'Ратуша', farm: 'Ферма', bar: 'Казармы', twr: 'Башня',
    wrk: 'Крестьянин', mel: 'Пехотинец', rng: 'Стрелок', hero: 'Паладин'
  },
  orc: {
    name: 'Орда', col: '#ef4444',
    th: 'Дом Вождей', farm: 'Логово', bar: 'Бараки', twr: 'Вышка',
    wrk: 'Раб', mel: 'Бугай', rng: 'Охотник', hero: 'Мастер Клинка'
  }
};

function resize() { W = c.width = c.clientWidth; H = c.height = c.clientHeight; }
window.addEventListener('resize', resize);
resize();

function init(r) {
  race = r;
  document.getElementById('menu').classList.add('hid');
  document.getElementById('rtag').innerText = CFG[r].name;
  let er = r === 'human' ? 'orc' : 'human';

  mines.push({x: 150, y: 350, g: 5000}, {x: 1350, y: 1150, g: 5000});

  for (let i = 0; i < 45; i++) {
    let tx = 200 + Math.random() * 1100, ty = 150 + Math.random() * 1200;
    if (Math.hypot(tx - 250, ty - 250) > 180 && Math.hypot(tx - 1250, ty - 1250) > 180) {
      trees.push({x: tx, y: ty, w: 150});
    }
  }

  blds.push({id: Math.random(), side: 'p', race: r, type: 'th', x: 250, y: 220, hp: 1000, maxHp: 1000, r: 34});
  spawnUnit('p', r, 'wrk', 250, 290);

  blds.push({id: Math.random(), side: 'e', race: er, type: 'th', x: 1250, y: 1250, hp: 1000, maxHp: 1000, r: 34});
  spawnUnit('e', er, 'wrk', 1200, 1180);

  updateUI();
  requestAnimationFrame(loop);
  setInterval(aiTick, 2500);
}

function spawnUnit(side, r, type, x, y) {
  let stats = {
    wrk: {hp: 80, dmg: 6, rng: 25, spd: 1.8},
    mel: {hp: 180, dmg: 18, rng: 28, spd: 1.6},
    rng: {hp: 120, dmg: 22, rng: 130, spd: 1.7},
    hero: {hp: 380, dmg: 40, rng: 32, spd: 2.0}
  }[type];
  units.push({
    id: Math.random(), side: side, race: r, type: type, x: x, y: y,
    hp: stats.hp, maxHp: stats.hp, dmg: stats.dmg, rng: stats.rng, spd: stats.spd,
    tx: x, ty: y, target: null, state: 'idle', cargo: 0, cargoType: null, cd: 0, r: type === 'hero' ? 16 : 12
  });
}

c.addEventListener('pointerdown', function(e) {
  drag = true; moved = false; sx = e.clientX; sy = e.clientY;
});

c.addEventListener('pointermove', function(e) {
  if (!drag) return;
  let dx = e.clientX - sx, dy = e.clientY - sy;
  if (Math.hypot(dx, dy) > 6) moved = true;
  if (moved) {
    cam.x = Math.max(0, Math.min(1500 - W, cam.x - dx));
    cam.y = Math.max(0, Math.min(1500 - H, cam.y - dy));
    sx = e.clientX; sy = e.clientY;
  }
});

c.addEventListener('pointerup', function(e) {
  drag = false;
  if (!moved) handleTap(e.clientX + cam.x, e.clientY - 38 + cam.y);
});

function handleTap(wx, wy) {
  if (over) return;
  if (buildMode && sel && sel.type === 'wrk') {
    let cost = {farm:, bar:, twr: [90, 50]}[buildMode];
    if (gold >= cost[0] && wood >= cost[1]) {
      gold -= cost[0]; wood -= cost[1];
      let hp = buildMode === 'farm' ? 300 : (buildMode === 'twr' ? 450 : 600);
      blds.push({id: Math.random(), side: 'p', race: race, type: buildMode, x: wx, y: wy, hp: hp, maxHp: hp, r: buildMode === 'farm' ? 22 : 28, cd: 0});
      if (buildMode === 'farm') maxFood += 5;
      sel.tx = wx; sel.ty = wy; sel.state = 'move';
    }
    buildMode = null; updateUI(); return;
  }

  let clicked = units.concat(blds).find(o => Math.hypot(o.x - wx, o.y - wy) <= o.r + 12);
  let mine = mines.find(m => Math.hypot(m.x - wx, m.y - wy) <= 35 && m.g > 0);
  let tree = trees.find(t => Math.hypot(t.x - wx, t.y - wy) <= 22 && t.w > 0);

  if (clicked && clicked.side === 'p') {
    sel = clicked; buildMode = null; updateUI(); return;
  }

  if (sel && sel.side === 'p' && sel.spd) {
    if (clicked && clicked.side === 'e') {
      sel.target = clicked; sel.state = 'attack';
    } else if (sel.type === 'wrk' && mine) {
      sel.target = mine; sel.state = 'mine';
    } else if (sel.type === 'wrk' && tree) {
      sel.target = tree; sel.state = 'chop';
    } else {
      sel.target = null; sel.tx = wx; sel.ty = wy; sel.state = 'move';
    }
  } else {
    sel = null; updateUI();
  }
}

function cmd(action) {
  if (!sel || over) return;
  if (action.startsWith('build_')) {
    buildMode = action.replace('build_', '');
    document.getElementById('uhp').innerText = 'Тапни на карту для постройки!';
    return;
  }
  if (action === 'all_atk') {
    let eb = blds.find(b => b.side === 'e') || units.find(u => u.side === 'e');
    if (eb) units.filter(u => u.side === 'p' && u.type !== 'wrk').forEach(u => { u.target = eb; u.state = 'attack'; });
    return;
  }
  let costs = {wrk:, mel:, rng:, hero: [220, 100, 2]}[action];
  if (costs && gold >= costs[0] && wood >= costs[1] && food + costs[2] <= maxFood) {
    gold -= costs[0]; wood -= costs[1]; food += costs[2];
    spawnUnit('p', race, action, sel.x, sel.y + 45);
    updateUI();
  }
}

function updateUI() {
  document.getElementById('g').innerText = gold;
  document.getElementById('w').innerText = wood;
  document.getElementById('f').innerText = food + '/' + maxFood;
  let btns = document.getElementById('btns');
  btns.innerHTML = '';

  if (!sel || sel.hp <= 0) {
    sel = null;
    document.getElementById('uname').innerText = 'Ничего не выбрано';
    document.getElementById('uhp').innerText = 'Свайп - камера, тап - выбор';
    btns.innerHTML = '<button class="b" onclick="cmd(\'all_atk\')">⚔️ ВСЯ АРМИЯ В АТАКУ</button>';
    return;
  }

  let cfg = CFG[sel.race];
  document.getElementById('uname').innerText = cfg[sel.type];
  document.getElementById('uhp').innerText = 'HP: ' + Math.ceil(sel.hp) + '/' + sel.maxHp;

  if (sel.type === 'th') {
    btns.innerHTML = '<button class="b" onclick="cmd(\'wrk\')">Нанять: ' + cfg.wrk + '<span>💰50 🍖1</span></button>' +
                     '<button class="b" onclick="cmd(\'hero\')">Герой: ' + cfg.hero + '<span>💰220 🌲100 🍖2</span></button>';
  } else if (sel.type === 'bar') {
    btns.innerHTML = '<button class="b" onclick="cmd(\'mel\')">' + cfg.mel + '<span>💰80 🌲20 🍖1</span></button>' +
                     '<button class="b" onclick="cmd(\'rng\')">' + cfg.rng + '<span>💰100 🌲40 🍖1</span></button>';
  } else if (sel.type === 'wrk') {
    btns.innerHTML = '<button class="b" onclick="cmd(\'build_farm\')">Построить: ' + cfg.farm + '<span>💰60 🌲20 (+5🍖)</span></button>' +
                     '<button class="b" onclick="cmd(\'build_bar\')">Построить: ' + cfg.bar + '<span>💰120 🌲60</span></button>' +
                     '<button class="b" onclick="cmd(\'build_twr\')">Построить: ' + cfg.twr + '<span>💰90 🌲50</span></button>';
  } else {
    btns.innerHTML = '<button class="b" onclick="cmd(\'all_atk\')">⚔️ ВСЯ АРМИЯ В АТАКУ</button>';
  }
}

function loop() {
  if (over) return;
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  for (let i = 0; i <= 1500; i += 100) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 1500); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(1500, i); ctx.stroke();
  }

  mines.forEach(m => {
    if (m.g <= 0) return;
    ctx.fillStyle = '#eab308'; ctx.beginPath(); ctx.arc(m.x, m.y, 26, 0, 7); ctx.fill();
    ctx.fillStyle = '#000'; ctx.font = 'bold 11px sans-serif'; ctx.fillText('💰' + m.g, m.x - 20, m.y + 4);
  });

  trees.forEach(t => {
    if (t.w <= 0) return;
    ctx.fillStyle = '#14532d'; ctx.beginPath(); ctx.arc(t.x, t.y, 16, 0, 7); ctx.fill();
    ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(t.x - 3, t.y - 3, 11, 0, 7); ctx.fill();
  });

  blds.forEach(b => {
    ctx.fillStyle = CFG[b.race].col;
    ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
    ctx.strokeStyle = sel === b ? '#fff' : '#000'; ctx.lineWidth = 2;
    ctx.strokeRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
    drawHP(b.x, b.y - b.r - 8, b.hp, b.maxHp, b.r * 2);

    if (b.type === 'twr') {
      if (b.cd > 0) b.cd--;
      let foe = units.find(u => u.side !== b.side && Math.hypot(u.x - b.x, u.y - b.y) < 180);
      if (foe && b.cd <= 0) {
        foe.hp -= 20; b.cd = 50;
        ctx.strokeStyle = '#ff0'; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(foe.x, foe.y); ctx.stroke();
      }
    }
  });

  units.forEach(u => {
    if (u.cd > 0) u.cd--;
    let th = blds.find(b => b.side === u.side && b.type === 'th');

    if (u.state === 'move') {
      moveTo(u, u.tx, u.ty, 4);
    } else if (u.state === 'mine' || u.state === 'chop') {
      let res = u.target;
      if (!res || (res.g !== undefined && res.g <= 0) || (res.w !== undefined && res.w <= 0)) {
        u.state = 'idle';
      } else if (moveTo(u, res.x, res.y, 32) && u.cd <= 0) {
        u.cd = 45;
        if (u.state === 'mine') { res.g -= 10; u.cargo = 10; u.cargoType = 'g'; }
        else { res.w -= 10; u.cargo = 10; u.cargoType = 'w'; }
        u.state = 'return';
      }
    } else if (u.state === 'return' && th) {
      if (moveTo(u, th.x, th.y, 42)) {
        if (u.side === 'p') {
          if (u.cargoType === 'g') gold += u.cargo; else wood += u.cargo;
          updateUI();
        } else {
          if (u.cargoType === 'g') eGold += u.cargo; else eWood += u.cargo;
        }
        u.cargo = 0; u.state = u.cargoType === 'g' ? 'mine' : 'chop';
      }
    } else if (u.state === 'attack') {
      if (!u.target || u.target.hp <= 0) {
        u.target = units.find(x => x.side !== u.side && Math.hypot(x.x - u.x, x.y - u.y) < 220) || blds.find(x => x.side !== u.side);
        if (!u.target) u.state = 'idle';
      } else if (moveTo(u, u.target.x, u.target.y, u.rng + (u.target.r || 12)) && u.cd <= 0) {
        u.target.hp -= u.dmg; u.cd = 45;

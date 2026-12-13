import { DungeonMap } from './map.js';
import { Player } from './player.js';
import { AimSystem } from './weapon.js';
import { BulletManager } from './bullet.js';
import { EnemyManager } from './enemy.js';
import { LootManager } from './loot.js';
import { Boss } from './boss.js';
import { GameHUD, ScreenManager } from './ui.js';
import { BuffManager } from './buff.js';
import { HERO_LIST } from './heroes.js';
import { assets } from './assets.js';
import { audioManager } from './audio.js';
import { vfxManager } from './vfx.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

ctx.imageSmoothingEnabled = false;

const GAME_STATES = Object.freeze({
  MENU: 'MENU',
  HERO_SELECT: 'HERO_SELECT',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  BUFF_SELECT: 'BUFF_SELECT',
  VICTORY: 'VICTORY',
  GAME_OVER: 'GAME_OVER',
});

const ROOM_CONFIGS = [
  {
    label: '1-1',
    waves: [
      { melee: 2, ranged: 1, bomber: 1, elites: 0 },
      { melee: 2, ranged: 2, bomber: 1, elites: 0 },
    ],
  },
  {
    label: '1-2',
    waves: [
      { melee: 2, ranged: 2, bomber: 1, elites: 1 },
      { melee: 2, ranged: 2, bomber: 2, elites: 1 },
    ],
  },
  {
    label: '1-3',
    waves: [
      { melee: 3, ranged: 2, bomber: 2, elites: 1 },
      { melee: 3, ranged: 3, bomber: 2, elites: 2 },
    ],
  },
  {
    label: '1-4 BOSS',
    waves: [],
  },
];

const BLOCKED_KEYS_WHEN_NOT_PLAYING = new Set([
  'Space',
  'KeyQ',
  'KeyE',
  'KeyT',
]);

const map = new DungeonMap();
const buffManager = new BuffManager();
const player = new Player(128, 288, canvas, buffManager);
const aimSystem = new AimSystem(canvas);
const bulletManager = new BulletManager();
const enemyManager = new EnemyManager();
const lootManager = new LootManager();
const hud = new GameHUD();

let gameState = GAME_STATES.MENU;
let selectedHeroId = 'knight';
let runTime = 0;
let enemiesDefeated = 0;
let bossDefeatCounted = false;

let currentRoomIndex = 0;
let currentWaveIndex = 0;
let roomCleared = false;
let roomBannerText = '';
let roomBannerTimer = 0;
let toastMessage = '';
let toastTimer = 0;

let boss = null;
let victoryDelayTimer = 0;
let pendingNextRoomIndex = null;
let currentBuffChoices = [];
let lastTime = null;

const screenManager = new ScreenManager({
  onStart: () => openHeroSelect(),
  onHeroBack: () => openMainMenu(),
  onHeroConfirm: () => startNewGame(selectedHeroId),
  onResume: () => togglePause(),
  onRestart: () => startNewGame(selectedHeroId),
  onMainMenu: () => openMainMenu(),
});

function showToast(message, duration = 2.0) {
  toastMessage = message;
  toastTimer = duration;
}

/**
 * Đẩy lùi quái thường ra xa tâm nổ TNT mà không đẩy kẹt vào tường/cột đá.
 * @param {object} enemy
 * @param {number} pushX
 * @param {number} pushY
 */
function applySafeExplosionKnockback(enemy, pushX, pushY) {
  if (!enemy || !enemy.active) {
    return;
  }

  const width = enemy.width ?? 22;
  const height = enemy.height ?? 22;
  const halfW = width / 2;
  const halfH = height / 2;
  const eps = 0.001;
  const collides = (cx, cy) =>
    map.isSolidAt(cx - halfW, cy - halfH) ||
    map.isSolidAt(cx + halfW - eps, cy - halfH) ||
    map.isSolidAt(cx - halfW, cy + halfH - eps) ||
    map.isSolidAt(cx + halfW - eps, cy + halfH - eps);

  const steps = 4;
  const stepX = pushX / steps;
  const stepY = pushY / steps;

  for (let i = 0; i < steps; i += 1) {
    if (stepX !== 0) {
      const nextX = Math.max(44, Math.min(916, enemy.x + stepX));
      if (!collides(nextX, enemy.y)) {
        enemy.x = nextX;
      }
    }
    if (stepY !== 0) {
      const nextY = Math.max(44, Math.min(532, enemy.y + stepY));
      if (!collides(enemy.x, nextY)) {
        enemy.y = nextY;
      }
    }
  }
}

/**
 * Xử lý khi thùng gỗ bị phá vỡ: nổ mảnh gỗ nâu và tung tỉ lệ rớt Xu / Ngọc / Bình máu.
 * @param {number} x
 * @param {number} y
 */
function handleCrateBreak(x, y) {
  vfxManager.spawnBurst(x, y, '#a1887f', 10, 145, 0.35);
  vfxManager.spawnBurst(x, y, '#6d4c41', 6, 105, 0.28);
  vfxManager.addShake(2, 0.08);
  audioManager.play('hit', { volume: 0.45, pitch: 0.72, minInterval: 0.03 });

  const roll = Math.random();
  if (roll < 0.45) {
    const coinCount = Math.random() < 0.5 ? 1 : 2;
    lootManager.spawnGoldCoins(x, y, coinCount);
  } else if (roll < 0.75) {
    const orbCount = Math.random() < 0.5 ? 1 : 2;
    lootManager.spawnEnergyOrbs(x, y, orbCount);
  } else if (roll < 0.9) {
    lootManager.spawnHealthPotion(x, y);
  }
}

/**
 * Xử lý khi thùng thuốc nổ TNT phát nổ: gây sát thương diện rộng, xóa đạn địch và kích nổ dây chuyền.
 * @param {number} x
 * @param {number} y
 */
function handleTntExplode(x, y) {
  const explosionRadius = 110;

  vfxManager.spawnExplosionRing(x, y, explosionRadius, '#ff7043', 0.34);
  vfxManager.spawnBurst(x, y, '#ff5722', 18, 220, 0.45);
  vfxManager.spawnBurst(x, y, '#ffd54f', 12, 160, 0.35);
  vfxManager.addShake(9.5, 0.3);
  audioManager.play('explosion', {
    volume: 0.65,
    pitch: 0.78,
    minInterval: 0.04,
  });

  // 1. Gây 18 sát thương lên quái thường & Boss trong bán kính 110px
  for (const enemy of enemyManager.getActiveEnemies()) {
    const dx = enemy.x - x;
    const dy = enemy.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist <= explosionRadius) {
      enemy.takeDamage(18);
      vfxManager.spawnFloatingText(
        enemy.x,
        enemy.y - 20,
        '-18!',
        '#ff7043',
        17,
      );
      if (enemy.active && dist > 0.0001) {
        applySafeExplosionKnockback(
          enemy,
          (dx / dist) * 20,
          (dy / dist) * 20,
        );
      }
    }
  }

  if (boss && boss.active) {
    const distToBoss = Math.hypot(boss.x - x, boss.y - y);
    if (distToBoss <= explosionRadius + (boss.radius ?? 28) * 0.5) {
      boss.takeDamage(18);
      vfxManager.spawnFloatingText(
        boss.x,
        boss.y - 30,
        '-18!',
        '#ff7043',
        17,
      );
    }
  }

  // 2. Xóa sạch toàn bộ đạn phe địch trong bán kính 115px thành hạt sáng
  for (const bullet of bulletManager.bullets) {
    if (!bullet || !bullet.active || bullet.owner !== 'enemy') {
      continue;
    }
    if (Math.hypot(bullet.x - x, bullet.y - y) <= 115) {
      bullet.active = false;
      vfxManager.spawnBurst(bullet.x, bullet.y, '#ffd54f', 4, 100, 0.18);
    }
  }

  // 3. Nếu người chơi đứng quá sát tâm nổ (< 72px) và không đang Lướt thì mất 1 giáp/máu
  if (player && player.hp > 0 && !player.isDashing) {
    if (Math.hypot(player.x - x, player.y - y) < 72) {
      player.takeDamage(1);
    }
  }

  // 4. Kích nổ dây chuyền các thùng gỗ & thùng TNT lân cận
  map.damageDestructiblesInRadius(x, y, 105, 10, mapCallbacks);
}

const mapCallbacks = {
  onCrateBreak: handleCrateBreak,
  onTntExplode: handleTntExplode,
};

function getWaveStatusText() {
  if (currentRoomIndex === 3) {
    return boss && boss.active ? 'ĐANG ĐẤU BOSS' : 'ĐÃ HẠ BOSS';
  }
  if (roomCleared) {
    return 'ĐÃ DỌN SẠCH';
  }
  const totalWaves = ROOM_CONFIGS[currentRoomIndex].waves.length;
  const remaining = enemyManager.getRemainingCount();
  return `Đợt ${currentWaveIndex + 1}/${totalWaves} • Quái: ${remaining}`;
}

/**
 * Nạp bố cục phòng mới, đặt người chơi về điểm xuất phát và khởi động quái hoặc Boss.
 * @param {number} roomIndex
 */
function startRoom(roomIndex) {
  const safeIndex = Math.max(0, Math.min(ROOM_CONFIGS.length - 1, roomIndex));
  const roomConfig = ROOM_CONFIGS[safeIndex];

  currentRoomIndex = safeIndex;
  currentWaveIndex = 0;
  boss = null;
  bossDefeatCounted = false;
  victoryDelayTimer = 0;

  map.loadRoom(safeIndex);

  player.x = 128;
  player.y = 288;
  player.isDashing = false;
  player.dashTimer = 0;
  player.dashTrail = [];

  bulletManager.clear();
  enemyManager.clearAll();
  lootManager.clearAll();
  vfxManager.clear();
  aimSystem.lockedTarget = null;

  if (safeIndex === 3) {
    roomCleared = false;
    map.isLocked = true;
    boss = new Boss(720, 288);
    roomBannerText = 'PHÒNG 1-4: VUA HẦM NGỤC';
    roomBannerTimer = 2.0;
  } else {
    roomBannerText = `PHÒNG ${roomConfig.label}`;
    roomBannerTimer = 1.8;

    roomCleared = false;
    map.isLocked = true;
    const firstWave = roomConfig.waves[0];
    enemyManager.spawnWave(map, player, firstWave);
  }
}

/**
 * Mở màn hình chọn 1 trong 3 Anh hùng trước khi vào Phòng 1-1.
 */
function openHeroSelect() {
  player.resetInputs();
  player.inputEnabled = false;
  gameState = GAME_STATES.HERO_SELECT;
  screenManager.renderHeroSelect(selectedHeroId, (heroId) => {
    selectedHeroId = heroId;
    screenManager.updateSelectedHero(selectedHeroId);
    audioManager.play('pickup', { volume: 0.3, pitch: 1.25, minInterval: 0 });
  });
  screenManager.showScreen(GAME_STATES.HERO_SELECT);
}

/**
 * Bắt đầu một lượt chơi mới từ Phòng 1-1 với Anh hùng đã chọn và đặt lại toàn bộ chỉ số + thống kê.
 * @param {string} [heroId=selectedHeroId]
 */
function startNewGame(heroId = selectedHeroId) {
  selectedHeroId = heroId || selectedHeroId || 'knight';
  buffManager.reset();
  pendingNextRoomIndex = null;
  currentBuffChoices = [];
  screenManager.hideBuffSelect();

  player.setHero(selectedHeroId);
  player.resetInputs();
  player.inputEnabled = true;
  aimSystem.lockedTarget = null;

  runTime = 0;
  enemiesDefeated = 0;
  bossDefeatCounted = false;
  victoryDelayTimer = 0;
  toastMessage = '';
  toastTimer = 0;

  startRoom(0);
  vfxManager.clear();

  gameState = GAME_STATES.PLAYING;
  lastTime = performance.now();
  screenManager.showScreen(GAME_STATES.PLAYING);
}

/**
 * Quay lại Start Menu và dựng sẵn nền phòng hầm ngục sạch đẹp phía sau.
 */
function openMainMenu() {
  buffManager.reset();
  pendingNextRoomIndex = null;
  currentBuffChoices = [];
  screenManager.hideBuffSelect();

  player.setHero(selectedHeroId);
  player.resetInputs();
  player.x = 128;
  player.y = 288;
  player.inputEnabled = false;

  runTime = 0;
  enemiesDefeated = 0;
  currentRoomIndex = 0;
  currentWaveIndex = 0;
  roomCleared = false;
  roomBannerText = '';
  roomBannerTimer = 0;
  toastMessage = '';
  toastTimer = 0;

  boss = null;
  bossDefeatCounted = false;
  victoryDelayTimer = 0;

  map.loadRoom(0);
  map.isLocked = false;
  bulletManager.clear();
  enemyManager.clearAll();
  lootManager.clearAll();
  vfxManager.clear();
  aimSystem.lockedTarget = null;

  gameState = GAME_STATES.MENU;
  screenManager.showScreen(GAME_STATES.MENU);
}

/**
 * Tự động tạm dừng khi người chơi chuyển tab hoặc rời focus cửa sổ lúc đang chơi.
 */
function autoPauseIfPlaying() {
  if (gameState !== GAME_STATES.PLAYING) {
    return;
  }
  player.resetInputs();
  player.inputEnabled = false;
  gameState = GAME_STATES.PAUSED;
  screenManager.showScreen(GAME_STATES.PAUSED);
}

/**
 * Chuyển đổi qua lại giữa đang chơi (PLAYING) và tạm dừng (PAUSED) bằng phím Esc hoặc nút Resume.
 */
function togglePause() {
  if (gameState === GAME_STATES.PLAYING) {
    autoPauseIfPlaying();
  } else if (gameState === GAME_STATES.PAUSED) {
    player.inputEnabled = true;
    gameState = GAME_STATES.PLAYING;
    lastTime = performance.now();
    screenManager.showScreen(GAME_STATES.PLAYING);
  }
}

/**
 * Mở màn hình chọn 1 trong 3 Buff Roguelike trước khi bước sang phòng tiếp theo.
 * @param {number} nextRoomIndex
 */
function openBuffSelect(nextRoomIndex) {
  const choices = buffManager.getRandomChoices(3);
  if (choices.length === 0) {
    startRoom(nextRoomIndex);
    return;
  }

  pendingNextRoomIndex = nextRoomIndex;
  currentBuffChoices = choices;
  player.resetInputs();
  player.inputEnabled = false;
  gameState = GAME_STATES.BUFF_SELECT;
  screenManager.showBuffSelect(choices, (selectedBuff) => {
    selectBuff(selectedBuff);
  });
}

/**
 * Áp dụng Buff được chọn, ẩn bảng chọn Buff và chuyển sang phòng kế tiếp.
 * @param {object} selectedBuff
 */
function selectBuff(selectedBuff) {
  if (gameState !== GAME_STATES.BUFF_SELECT || !selectedBuff) {
    return;
  }

  buffManager.addBuff(selectedBuff.id, player);
  audioManager.play('chest', { volume: 0.5, pitch: 1.25, minInterval: 0 });

  const targetRoom = pendingNextRoomIndex;
  pendingNextRoomIndex = null;
  currentBuffChoices = [];
  screenManager.hideBuffSelect();

  player.inputEnabled = true;
  gameState = GAME_STATES.PLAYING;
  lastTime = performance.now();

  if (typeof targetRoom === 'number') {
    startRoom(targetRoom);
  }
  showToast(`Đã nhận Buff: ${selectedBuff.name}!`, 2.4);
}

player.inputEnabled = false;

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      autoPauseIfPlaying();
    }
  });
}

const muteBtn =
  typeof document !== 'undefined' ? document.getElementById('btn-mute') : null;

function updateMuteButton() {
  if (!muteBtn) {
    return;
  }
  const muted = audioManager.getMuted();
  muteBtn.textContent = muted ? '🔇 [M]' : '🔊 [M]';
  muteBtn.classList.toggle('muted', muted);
}

updateMuteButton();

if (muteBtn) {
  muteBtn.addEventListener('click', () => {
    audioManager.unlock();
    audioManager.toggleMute();
    updateMuteButton();
    muteBtn.blur();
  });
}

if (typeof window !== 'undefined') {
  window.addEventListener('blur', autoPauseIfPlaying);

  // Chặn các phím gameplay (Space, Q, E, T) ở pha capture khi không ở trạng thái PLAYING
  window.addEventListener(
    'keydown',
    (e) => {
      if (
        gameState !== GAME_STATES.PLAYING &&
        BLOCKED_KEYS_WHEN_NOT_PLAYING.has(e.code)
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyM' && !e.repeat) {
      e.preventDefault();
      audioManager.unlock();
      audioManager.toggleMute();
      updateMuteButton();
      return;
    }

    if (e.code === 'Escape' && !e.repeat) {
      if (gameState === GAME_STATES.HERO_SELECT) {
        e.preventDefault();
        openMainMenu();
      } else if (
        gameState === GAME_STATES.PLAYING ||
        gameState === GAME_STATES.PAUSED
      ) {
        e.preventDefault();
        togglePause();
      }
      return;
    }

    if (e.code === 'Enter' && !e.repeat) {
      if (gameState === GAME_STATES.MENU) {
        e.preventDefault();
        openHeroSelect();
      } else if (gameState === GAME_STATES.HERO_SELECT) {
        e.preventDefault();
        startNewGame(selectedHeroId);
      } else if (
        gameState === GAME_STATES.VICTORY ||
        gameState === GAME_STATES.GAME_OVER
      ) {
        e.preventDefault();
        startNewGame(selectedHeroId);
      }
      return;
    }

    if (
      gameState === GAME_STATES.HERO_SELECT &&
      !e.repeat &&
      (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3')
    ) {
      e.preventDefault();
      const heroIndex = Number(e.code.replace('Digit', '')) - 1;
      const hero = HERO_LIST[heroIndex];
      if (hero) {
        selectedHeroId = hero.id;
        screenManager.updateSelectedHero(selectedHeroId);
        audioManager.play('pickup', { volume: 0.3, pitch: 1.25, minInterval: 0 });
      }
      return;
    }

    if (
      gameState === GAME_STATES.BUFF_SELECT &&
      !e.repeat &&
      (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3')
    ) {
      e.preventDefault();
      const choiceIndex = Number(e.code.replace('Digit', '')) - 1;
      const chosen = currentBuffChoices[choiceIndex];
      if (chosen) {
        selectBuff(chosen);
      }
      return;
    }

    if (
      e.code === 'KeyE' &&
      !e.repeat &&
      gameState === GAME_STATES.PLAYING &&
      player.hp > 0
    ) {
      const result = lootManager.tryInteract(player);
      if (result) {
        if (result.type === 'portal') {
          if (currentRoomIndex < 3 && currentRoomIndex + 1 < ROOM_CONFIGS.length) {
            openBuffSelect(currentRoomIndex + 1);
          }
        } else if (result.message) {
          showToast(result.message);
        }
      }
    }
  });
}

function gameLoop(timestamp) {
  if (lastTime === null) {
    lastTime = timestamp;
  }

  const dt = Math.max(0, Math.min((timestamp - lastTime) / 1000, 0.05));
  lastTime = timestamp;

  if (gameState === GAME_STATES.PLAYING) {
    runTime += dt;
    roomBannerTimer = Math.max(0, roomBannerTimer - dt);
    toastTimer = Math.max(0, toastTimer - dt);
    map.update(dt);

    const activeTargets = [...enemyManager.getActiveEnemies()];
    if (boss && boss.active) {
      activeTargets.push(boss);
    }

    player.update(dt, map, bulletManager, activeTargets, mapCallbacks);

    const aliveTargets = activeTargets.filter((target) => target.active);
    aimSystem.update(player, aliveTargets);
    player.aimAngle = aimSystem.aimAngle;

    bulletManager.update(dt, map, aliveTargets, player, mapCallbacks);
    enemyManager.update(dt, map, player, bulletManager, (deadEnemy) => {
      enemiesDefeated += 1;
      if (deadEnemy.isElite) {
        const orbCount = 3 + Math.floor(Math.random() * 2);
        const coinCount = 3 + Math.floor(Math.random() * 2);
        lootManager.spawnEnergyOrbs(deadEnemy.x, deadEnemy.y, orbCount);
        lootManager.spawnGoldCoins(deadEnemy.x, deadEnemy.y, coinCount);
        if (Math.random() < 0.35) {
          lootManager.spawnHealthPotion(deadEnemy.x, deadEnemy.y);
        }
        vfxManager.spawnFloatingText(
          deadEnemy.x,
          deadEnemy.y - 26,
          'HẠ TINH ANH!',
          '#ce93d8',
          14,
        );
        vfxManager.spawnBurst(deadEnemy.x, deadEnemy.y, '#ce93d8', 12, 165, 0.36);
        vfxManager.spawnBurst(deadEnemy.x, deadEnemy.y, '#ffd54f', 10, 140, 0.32);
      } else {
        const orbCount = Math.random() < 0.5 ? 2 : 3;
        const coinCount = 1 + Math.floor(Math.random() * 2);
        lootManager.spawnEnergyOrbs(deadEnemy.x, deadEnemy.y, orbCount);
        lootManager.spawnGoldCoins(deadEnemy.x, deadEnemy.y, coinCount);
      }
    });

    if (boss !== null) {
      boss.update(dt, map, player, bulletManager, (x, y, count) => {
        lootManager.spawnEnergyOrbs(x, y, count);
        lootManager.spawnGoldCoins(x, y, 3);
      });

      if (!boss.active) {
        if (!bossDefeatCounted) {
          bossDefeatCounted = true;
          enemiesDefeated += 1;
          lootManager.spawnGoldCoins(boss.x, boss.y, 8);
        }
        if (!roomCleared) {
          roomCleared = true;
          map.isLocked = false;
          bulletManager.bullets = bulletManager.bullets.filter(
            (bullet) => bullet.owner !== 'enemy',
          );
        }
        victoryDelayTimer += dt;
      }
    }

    lootManager.update(dt, player);
    vfxManager.update(dt);

    const roomConfig = ROOM_CONFIGS[currentRoomIndex];
    if (
      !roomCleared &&
      roomConfig.waves.length > 0 &&
      !enemyManager.hasEnemiesOrPending()
    ) {
      if (currentWaveIndex + 1 < roomConfig.waves.length) {
        currentWaveIndex += 1;
        const nextWave = roomConfig.waves[currentWaveIndex];
        enemyManager.spawnWave(map, player, nextWave);
      } else {
        roomCleared = true;
        map.isLocked = false;
        const nextRoomLabel = ROOM_CONFIGS[currentRoomIndex + 1]?.label ?? '';
        lootManager.spawnRoomRewards(currentRoomIndex, nextRoomLabel, player);
      }
    }

    // Kiểm tra điều kiện kết thúc trận: Gục ngã (Game Over) hoặc Hạ Boss xong (Victory)
    if (player.hp <= 0) {
      player.resetInputs();
      player.inputEnabled = false;
      gameState = GAME_STATES.GAME_OVER;
      audioManager.play('hurt', { volume: 0.6, pitch: 0.6, minInterval: 0 });
      screenManager.showScreen(GAME_STATES.GAME_OVER, {
        heroName: player.hero?.name ?? 'Hiệp Sĩ',
        roomLabel: ROOM_CONFIGS[currentRoomIndex].label,
        kills: enemiesDefeated,
        time: runTime,
      });
    } else if (boss && !boss.active && victoryDelayTimer >= 1.1) {
      player.resetInputs();
      player.inputEnabled = false;
      gameState = GAME_STATES.VICTORY;
      audioManager.play('chest', { volume: 0.6, pitch: 1.35, minInterval: 0 });
      screenManager.showScreen(GAME_STATES.VICTORY, {
        heroName: player.hero?.name ?? 'Hiệp Sĩ',
        time: runTime,
        kills: enemiesDefeated,
        weaponName:
          player.weaponSystem.getCurrentWeapon()?.name ?? 'Súng Lục',
      });
    }
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#121218';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (gameState === GAME_STATES.MENU || gameState === GAME_STATES.HERO_SELECT) {
    map.draw(ctx);
  } else {
    const shake = vfxManager.getShakeOffset();

    ctx.save();
    ctx.translate(shake.x, shake.y);

    map.draw(ctx);
    lootManager.draw(ctx, player);
    enemyManager.draw(ctx);
    if (boss) {
      boss.draw(ctx);
    }
    bulletManager.draw(ctx);
    player.draw(ctx);
    vfxManager.drawWorld(ctx);

    if (gameState === GAME_STATES.PLAYING) {
      aimSystem.draw(ctx, player);
    }

    ctx.restore();

    vfxManager.drawScreenOverlay(ctx, canvas.width, canvas.height);
    hud.draw(ctx, {
      player,
      aimSystem,
      activeBuffs: buffManager.activeBuffs,
      currentRoomIndex,
      roomLabel: ROOM_CONFIGS[currentRoomIndex].label,
      waveText: getWaveStatusText(),
      roomCleared,
      boss,
      roomBannerText,
      roomBannerTimer,
      toastMessage,
      toastTimer,
    });
  }

  requestAnimationFrame(gameLoop);
}

function drawLoadingScreen() {
  ctx.fillStyle = '#121218';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#a8b0c4';
  ctx.fillText('Đang tải đồ họa hầm ngục...', canvas.width / 2, canvas.height / 2);
  ctx.restore();
}

async function init() {
  screenManager.showScreen(GAME_STATES.PLAYING);
  drawLoadingScreen();
  await Promise.all([assets.loadAll(), audioManager.loadAll()]);
  openMainMenu();
  requestAnimationFrame(gameLoop);
}

init();

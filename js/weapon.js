// Quản lý vũ khí, ngắm bắn, tiêu hao năng lượng và chuyển đổi giữa 2 vũ khí.

import { audioManager } from './audio.js';
import { vfxManager } from './vfx.js';

/**
 * Hệ thống ngắm bắn hỗ trợ ngắm chuột thủ công và tự khóa mục tiêu gần nhất (Auto-Aim).
 */
export class AimSystem {
  /**
   * @param {HTMLCanvasElement} canvas Canvas chính của game để quy đổi tọa độ chuột.
   */
  constructor(canvas) {
    this.canvas = canvas;
    const width = canvas?.width ?? 960;
    const height = canvas?.height ?? 576;

    this.mouseX = width / 2;
    this.mouseY = height / 2;

    // Mặc định tắt Auto-Aim để người chơi tự ngắm bằng chuột
    this.autoAim = false;
    this.autoAimRange = 360;
    this.lockedTarget = null;
    this.aimAngle = 0;

    this.#bindEvents();
  }

  /**
   * Cập nhật mục tiêu khóa (nếu bật Auto-Aim) và góc ngắm hiện tại từ phía player.
   * @param {{ x: number, y: number }} player
   * @param {Array<{ x: number, y: number, radius?: number, alive?: boolean }>} [targets=[]]
   */
  update(player, targets = []) {
    if (this.autoAim && Array.isArray(targets) && targets.length > 0) {
      let nearestTarget = null;
      let nearestDist = this.autoAimRange;

      for (const target of targets) {
        if (!target || target.alive === false) {
          continue;
        }
        const dist = Math.hypot(target.x - player.x, target.y - player.y);
        if (dist <= nearestDist) {
          nearestDist = dist;
          nearestTarget = target;
        }
      }

      if (nearestTarget !== null) {
        this.lockedTarget = nearestTarget;
        this.aimAngle = Math.atan2(
          nearestTarget.y - player.y,
          nearestTarget.x - player.x,
        );
        return;
      }
    }

    this.lockedTarget = null;
    this.aimAngle = Math.atan2(this.mouseY - player.y, this.mouseX - player.x);
  }

  /**
   * Vẽ khung khóa mục tiêu hoặc tâm ngắm chữ thập theo chuột.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, y: number }} player
   */
  draw(ctx, player) {
    if (this.lockedTarget !== null) {
      this.#drawLockOn(ctx, player, this.lockedTarget);
    } else {
      this.#drawCrosshair(ctx, this.mouseX, this.mouseY);
    }
  }

  #bindEvents() {
    if (this.canvas && typeof this.canvas.addEventListener === 'function') {
      this.canvas.addEventListener('mousemove', (e) => {
        const rect = this.canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) {
          return;
        }
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        const rawX = (e.clientX - rect.left) * scaleX;
        const rawY = (e.clientY - rect.top) * scaleY;
        this.mouseX = Math.max(0, Math.min(this.canvas.width, rawX));
        this.mouseY = Math.max(0, Math.min(this.canvas.height, rawY));
      });
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', (e) => {
        if (e.code === 'KeyT' && !e.repeat) {
          this.autoAim = !this.autoAim;
        }
      });
    }
  }

  #drawLockOn(ctx, player, target) {
    // Đường ngắm nét đứt mảnh, rất mờ nối từ nhân vật đến mục tiêu bị khóa
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 82, 82, 0.25)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.restore();

    // Khung khóa 4 góc vuông kiểu Soul Knight co giãn nhẹ theo thời gian
    const now =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    const pulse = Math.sin(now * 0.008) * 3;
    const half = (target.radius ?? 14) + 5 + pulse;
    const arm = 7;

    const left = Math.round(target.x - half);
    const right = Math.round(target.x + half);
    const top = Math.round(target.y - half);
    const bottom = Math.round(target.y + half);

    const drawCorners = (strokeStyle, lineWidth) => {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      // Góc trên-trái
      ctx.moveTo(left, top + arm);
      ctx.lineTo(left, top);
      ctx.lineTo(left + arm, top);
      // Góc trên-phải
      ctx.moveTo(right - arm, top);
      ctx.lineTo(right, top);
      ctx.lineTo(right, top + arm);
      // Góc dưới-trái
      ctx.moveTo(left, bottom - arm);
      ctx.lineTo(left, bottom);
      ctx.lineTo(left + arm, bottom);
      // Góc dưới-phải
      ctx.moveTo(right - arm, bottom);
      ctx.lineTo(right, bottom);
      ctx.lineTo(right, bottom - arm);
      ctx.stroke();
    };

    ctx.save();
    drawCorners('rgba(30, 0, 0, 0.7)', 4);
    drawCorners('#ff3b3b', 2);
    ctx.restore();
  }

  #drawCrosshair(ctx, x, y) {
    const cx = Math.round(x);
    const cy = Math.round(y);

    ctx.save();
    // Viền tối tạo độ tương phản rõ nét trên nền tối
    ctx.fillStyle = '#141824';
    ctx.fillRect(cx - 2, cy - 2, 4, 4);
    ctx.fillRect(cx - 2, cy - 9, 4, 6);
    ctx.fillRect(cx - 2, cy + 3, 4, 6);
    ctx.fillRect(cx - 9, cy - 2, 6, 4);
    ctx.fillRect(cx + 3, cy - 2, 6, 4);

    // Chữ thập pixel màu trắng ở bên trong
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 1, cy - 1, 2, 2);
    ctx.fillRect(cx - 1, cy - 8, 2, 4);
    ctx.fillRect(cx - 1, cy + 4, 2, 4);
    ctx.fillRect(cx - 8, cy - 1, 4, 2);
    ctx.fillRect(cx + 4, cy - 1, 4, 2);
    ctx.restore();
  }
}

/**
 * Cấu hình 5 bậc phẩm chất vũ khí chuẩn Soul Knight.
 */
export const RARITY_CONFIG = Object.freeze({
  common: Object.freeze({
    label: 'Thường',
    color: '#eceff1',
    border: '#90a4ae',
    glow: 'rgba(236, 239, 241, 0.25)',
  }),
  uncommon: Object.freeze({
    label: 'Tốt',
    color: '#66bb6a',
    border: '#43a047',
    glow: 'rgba(102, 187, 106, 0.35)',
  }),
  rare: Object.freeze({
    label: 'Hiếm',
    color: '#42a5f5',
    border: '#1e88e5',
    glow: 'rgba(66, 165, 245, 0.40)',
  }),
  epic: Object.freeze({
    label: 'Sử Thi',
    color: '#ce93d8',
    border: '#ab47bc',
    glow: 'rgba(206, 147, 216, 0.45)',
  }),
  legendary: Object.freeze({
    label: 'Huyền Thoại',
    color: '#ffa726',
    border: '#ff6f00',
    glow: 'rgba(255, 167, 38, 0.55)',
  }),
});

/**
 * Chuẩn hóa độ lệch góc về khoảng [0, PI].
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
function normalizeAngleDiff(a, b) {
  let diff = a - b;
  while (diff > Math.PI) {
    diff -= Math.PI * 2;
  }
  while (diff < -Math.PI) {
    diff += Math.PI * 2;
  }
  return Math.abs(diff);
}

/**
 * Đẩy lùi mục tiêu an toàn theo từng bước nhỏ, kiểm tra 4 góc hitbox để không kẹt vào tường/cột đá.
 * @param {object} target
 * @param {number} pushX
 * @param {number} pushY
 * @param {import('./map.js').DungeonMap | null} map
 */
function applySafeKnockback(target, pushX, pushY, map) {
  if (!target || !map) {
    return;
  }

  const width = target.width ?? 22;
  const height = target.height ?? 22;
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
      const nextX = Math.max(44, Math.min(916, target.x + stepX));
      if (!collides(nextX, target.y)) {
        target.x = nextX;
      }
    }
    if (stepY !== 0) {
      const nextY = Math.max(44, Math.min(532, target.y + stepY));
      if (!collides(target.x, nextY)) {
        target.y = nextY;
      }
    }
  }
}

/**
 * Cấu hình các vũ khí trong game (khởi đầu và rơi từ Rương vũ khí).
 */
export const WEAPONS = Object.freeze({
  pistol: Object.freeze({
    id: 'pistol',
    name: 'Súng Lục',
    type: 'ranged',
    rarity: 'common',
    energyCost: 0,
    fireRate: 0.25,
    bulletCount: 1,
    spread: 0.04,
    bulletSpeed: 540,
    bulletRadius: 4,
    damage: 3,
    critChance: 0.12,
    bulletColor: '#ffeb3b',
    bodyColor: '#b0bec5',
    barrelLength: 16,
  }),
  shotgun: Object.freeze({
    id: 'shotgun',
    name: 'Shotgun',
    type: 'ranged',
    rarity: 'uncommon',
    energyCost: 3,
    fireRate: 0.65,
    bulletCount: 5,
    spread: 0.38,
    bulletSpeed: 480,
    bulletRadius: 4,
    damage: 2,
    critChance: 0.15,
    bulletColor: '#ff9800',
    bodyColor: '#8d6e63',
    barrelLength: 22,
  }),
  smg: Object.freeze({
    id: 'smg',
    name: 'Tiểu Liên',
    type: 'ranged',
    rarity: 'rare',
    energyCost: 1,
    fireRate: 0.11,
    bulletCount: 1,
    spread: 0.12,
    bulletSpeed: 580,
    bulletRadius: 3.5,
    damage: 2,
    critChance: 0.12,
    bulletColor: '#4dd0e1',
    bodyColor: '#546e7a',
    barrelLength: 20,
  }),
  staff: Object.freeze({
    id: 'staff',
    name: 'Pháp Trượng',
    type: 'ranged',
    rarity: 'epic',
    energyCost: 4,
    fireRate: 0.55,
    bulletCount: 3,
    spread: 0.28,
    bulletSpeed: 450,
    bulletRadius: 6,
    damage: 5,
    critChance: 0.2,
    bulletColor: '#e040fb',
    bodyColor: '#7b1fa2',
    barrelLength: 24,
  }),
  knight_sword: Object.freeze({
    id: 'knight_sword',
    name: 'Kiếm Hiệp Sĩ',
    type: 'melee',
    rarity: 'uncommon',
    spriteKey: 'weapon_knight_sword',
    energyCost: 0,
    fireRate: 0.36,
    damage: 6,
    critChance: 0.25,
    meleeRange: 56,
    meleeArc: Math.PI * 0.85,
    knockback: 90,
    slashColor: '#e0f7fa',
    bulletColor: '#e0f7fa',
    bodyColor: '#b0bec5',
    barrelLength: 22,
  }),
  war_hammer: Object.freeze({
    id: 'war_hammer',
    name: 'Búa Chiến',
    type: 'melee',
    rarity: 'epic',
    spriteKey: 'weapon_war_hammer',
    energyCost: 2,
    fireRate: 0.65,
    damage: 11,
    critChance: 0.3,
    meleeRange: 66,
    meleeArc: Math.PI * 1.15,
    knockback: 180,
    slashColor: '#ce93d8',
    bulletColor: '#ce93d8',
    bodyColor: '#7e57c2',
    barrelLength: 24,
  }),
  flame_blade: Object.freeze({
    id: 'flame_blade',
    name: 'Liệt Hỏa Kiếm',
    type: 'melee',
    rarity: 'legendary',
    spriteKey: 'weapon_flame_blade',
    energyCost: 1,
    fireRate: 0.34,
    damage: 8,
    critChance: 0.35,
    meleeRange: 62,
    meleeArc: Math.PI * 0.95,
    knockback: 110,
    slashColor: '#ffb74d',
    bulletColor: '#ff9800',
    bodyColor: '#ff7043',
    barrelLength: 24,
  }),
});

/**
 * Hệ thống quản lý 2 ô vũ khí, tốc độ bắn, tiêu hao năng lượng và sinh đạn.
 */
export class WeaponSystem {
  /**
   * @param {Array<object>} [weapons=[WEAPONS.pistol, WEAPONS.shotgun]]
   */
  constructor(weapons = [WEAPONS.pistol, WEAPONS.shotgun]) {
    this.weapons = weapons.slice(0, 2);
    this.currentIndex = 0;
    this.cooldown = 0;
    this.outOfEnergyTimer = 0;
    this.switchFlashTimer = 0;
    this.recoilTimer = 0;
    this.recoilOffset = 0;

    // Trạng thái chém cận chiến & vệt lưỡi liềm
    this.activeSlashes = [];
    this.swingDir = 1;
    this.swingAnimTimer = 0;
    this.swingAnimDuration = 0.16;
  }

  /**
   * Trả về cấu hình vũ khí đang cầm ở ô hiện tại.
   * @returns {object}
   */
  getCurrentWeapon() {
    return this.weapons[this.currentIndex];
  }

  /**
   * Kiểm tra xem người chơi có đang mang vũ khí có mã weaponId hay không.
   * @param {string} weaponId
   * @returns {boolean}
   */
  hasWeapon(weaponId) {
    return this.weapons.some((weapon) => weapon && weapon.id === weaponId);
  }

  /**
   * Thay thế khẩu súng ở ô đang cầm bằng newWeapon và trả về khẩu súng cũ.
   * @param {object} newWeapon
   * @returns {object | null}
   */
  swapCurrentWeapon(newWeapon) {
    if (!newWeapon) {
      return null;
    }

    const oldWeapon = this.weapons[this.currentIndex] ?? null;
    this.weapons[this.currentIndex] = newWeapon;
    this.cooldown = 0;
    this.switchFlashTimer = 0.18;
    this.outOfEnergyTimer = 0;
    this.recoilOffset = 0;
    this.swingAnimTimer = 0;
    return oldWeapon;
  }

  /**
   * Đưa kho vũ khí về danh sách vũ khí khởi đầu của Anh hùng đang chọn, ô đang cầm = 0.
   * @param {string[]} [weaponIds=['pistol', 'shotgun']]
   */
  resetWeapons(weaponIds = ['pistol', 'shotgun']) {
    const resolved = Array.isArray(weaponIds)
      ? weaponIds.map((id) => WEAPONS[id]).filter(Boolean).slice(0, 2)
      : [];
    this.weapons =
      resolved.length > 0 ? resolved : [WEAPONS.pistol, WEAPONS.shotgun];
    this.currentIndex = 0;
    this.cooldown = 0;
    this.outOfEnergyTimer = 0;
    this.switchFlashTimer = 0;
    this.recoilTimer = 0;
    this.recoilOffset = 0;
    this.activeSlashes = [];
    this.swingDir = 1;
    this.swingAnimTimer = 0;
  }

  /**
   * Đổi qua lại giữa ô vũ khí 0 và ô 1, đặt lại nhẹ hiệu ứng chuyển súng.
   * @returns {object}
   */
  switchWeapon() {
    if (this.weapons.length > 1) {
      this.currentIndex = this.currentIndex === 0 ? 1 : 0;
    }
    this.switchFlashTimer = 0.15;
    this.outOfEnergyTimer = 0;
    this.swingAnimTimer = 0;
    return this.getCurrentWeapon();
  }

  /**
   * Giảm dần thời gian hồi bắn, cập nhật nhát chém cận chiến và xử lý va chạm quái/đạn.
   * @param {number} dt
   * @param {object | null} [player=null]
   * @param {import('./bullet.js').BulletManager | null} [bulletManager=null]
   * @param {Array<object>} [targets=[]]
   * @param {import('./map.js').DungeonMap | null} [map=null]
   * @param {{ onCrateBreak?: (x: number, y: number) => void, onTntExplode?: (x: number, y: number, map: object) => void }} [mapCallbacks={}]
   */
  update(
    dt,
    player = null,
    bulletManager = null,
    targets = [],
    map = null,
    mapCallbacks = {},
  ) {
    if (dt <= 0) {
      return;
    }

    this.cooldown = Math.max(0, this.cooldown - dt);
    this.outOfEnergyTimer = Math.max(0, this.outOfEnergyTimer - dt);
    this.switchFlashTimer = Math.max(0, this.switchFlashTimer - dt);
    this.recoilTimer = Math.max(0, this.recoilTimer - dt);
    this.recoilOffset = Math.max(0, this.recoilOffset - 45 * dt);
    this.swingAnimTimer = Math.max(0, this.swingAnimTimer - dt);

    for (const slash of this.activeSlashes) {
      slash.life -= dt;
      if (slash.life > 0.03 && player) {
        this.#processSlashHits(
          slash,
          player,
          bulletManager,
          targets,
          map,
          mapCallbacks,
        );
      }
    }

    this.activeSlashes = this.activeSlashes.filter((slash) => slash.life > 0);
  }

  /**
   * Kiểm tra hồi chiêu và năng lượng để bắn đạn hoặc vung vũ khí cận chiến theo aimAngle.
   * @param {{ x: number, y: number, energy: number, buffManager?: object | null }} player
   * @param {number} aimAngle
   * @param {import('./bullet.js').BulletManager} bulletManager
   * @param {Array<object>} [targets=[]]
   * @param {import('./map.js').DungeonMap | null} [map=null]
   * @param {{ onCrateBreak?: (x: number, y: number) => void, onTntExplode?: (x: number, y: number, map: object) => void }} [mapCallbacks={}]
   * @returns {boolean}
   */
  tryFire(
    player,
    aimAngle,
    bulletManager,
    targets = [],
    map = null,
    mapCallbacks = {},
  ) {
    if (this.cooldown > 0) {
      return false;
    }

    const weapon = this.getCurrentWeapon();
    if (!weapon) {
      return false;
    }

    if (weapon.type !== 'melee' && !bulletManager) {
      return false;
    }

    if (player.energy < weapon.energyCost) {
      this.outOfEnergyTimer = 0.8;
      return false;
    }

    const hasFireRate = Boolean(player.buffManager?.hasBuff('fire_rate'));
    const hasShotgunPlus = Boolean(player.buffManager?.hasBuff('shotgun_plus'));
    const hasBounce = Boolean(player.buffManager?.hasBuff('bounce'));
    const forceCrit = Boolean(player.guaranteedCritTimer > 0);
    const isDualWield = Boolean(player.dualWieldTimer > 0);

    player.energy = Math.max(0, player.energy - weapon.energyCost);
    let nextCooldown = hasFireRate ? weapon.fireRate * 0.78 : weapon.fireRate;
    if (weapon.type === 'melee' && isDualWield) {
      nextCooldown *= 0.75;
    }
    this.cooldown = nextCooldown;
    this.recoilTimer = 0.08;

    const bulletOptions = hasBounce ? { bouncesLeft: 1 } : {};
    const perpX = -Math.sin(aimAngle);
    const perpY = Math.cos(aimAngle);
    const barrelOffsets = isDualWield ? [-9, 9] : [0];

    if (weapon.type === 'melee') {
      const damage = hasShotgunPlus ? weapon.damage + 2 : weapon.damage;
      const baseRange = weapon.meleeRange ?? 56;
      const baseArc = weapon.meleeArc ?? Math.PI * 0.85;
      const slash = {
        angle: aimAngle,
        range: baseRange,
        arc: baseArc,
        color: weapon.slashColor ?? '#e0f7fa',
        damage,
        critChance: weapon.critChance ?? 0.25,
        knockback: weapon.knockback ?? 90,
        dir: this.swingDir,
        forceCrit,
        life: 0.15,
        maxLife: 0.15,
        hitTargets: new Set(),
        clearedBulletsCount: 0,
      };

      this.activeSlashes.push(slash);
      this.#processSlashHits(
        slash,
        player,
        bulletManager,
        targets,
        map,
        mapCallbacks,
      );

      if (isDualWield) {
        const secondSlash = {
          angle: aimAngle,
          range: baseRange + 4,
          arc: Math.min(Math.PI * 1.5, baseArc * 1.15),
          color: weapon.slashColor ?? '#e0f7fa',
          damage,
          critChance: weapon.critChance ?? 0.25,
          knockback: weapon.knockback ?? 90,
          dir: -this.swingDir,
          forceCrit,
          life: 0.15,
          maxLife: 0.15,
          hitTargets: new Set(),
          clearedBulletsCount: 0,
        };
        this.activeSlashes.push(secondSlash);
        this.#processSlashHits(
          secondSlash,
          player,
          bulletManager,
          targets,
          map,
          mapCallbacks,
        );
      }

      this.swingDir *= -1;
      this.swingAnimTimer = this.swingAnimDuration;

      audioManager.play('dash', {
        volume: 0.38,
        pitch: weapon.id === 'war_hammer' ? 0.72 : 1.35,
      });

      if (weapon.id === 'war_hammer') {
        vfxManager.addShake(4.0, 0.12);
      } else {
        vfxManager.addShake(1.5, 0.06);
      }

      if (weapon.id === 'flame_blade' && bulletManager) {
        const waveCount = hasShotgunPlus ? 3 : 1;
        const waveSpread = 0.34;
        const startAngle =
          waveCount > 1 ? aimAngle - waveSpread / 2 : aimAngle;
        const step = waveCount > 1 ? waveSpread / (waveCount - 1) : 0;

        for (const offset of barrelOffsets) {
          const muzzleX =
            player.x + Math.cos(aimAngle) * weapon.barrelLength + perpX * offset;
          const muzzleY =
            player.y + Math.sin(aimAngle) * weapon.barrelLength + perpY * offset;

          for (let i = 0; i < waveCount; i += 1) {
            const angle = startAngle + step * i;
            const isCrit =
              forceCrit || Math.random() < (weapon.critChance ?? 0.35);
            const waveDamage = isCrit ? 10 : 5;
            bulletManager.spawn(
              muzzleX,
              muzzleY,
              angle,
              440,
              waveDamage,
              7,
              '#ff9800',
              'player',
              { ...bulletOptions, isCrit },
            );
          }
          vfxManager.spawnMuzzleFlash(muzzleX, muzzleY, aimAngle, '#ffb74d', 12);
        }
      }

      if (forceCrit) {
        player.guaranteedCritTimer = 0;
      }

      return true;
    }

    const critChance = weapon.critChance ?? 0.1;
    let firstMuzzleX = player.x + Math.cos(aimAngle) * weapon.barrelLength;
    let firstMuzzleY = player.y + Math.sin(aimAngle) * weapon.barrelLength;

    for (let bIdx = 0; bIdx < barrelOffsets.length; bIdx += 1) {
      const offset = barrelOffsets[bIdx];
      const muzzleX =
        player.x + Math.cos(aimAngle) * weapon.barrelLength + perpX * offset;
      const muzzleY =
        player.y + Math.sin(aimAngle) * weapon.barrelLength + perpY * offset;
      if (bIdx === 0) {
        firstMuzzleX = muzzleX;
        firstMuzzleY = muzzleY;
      }

      if (weapon.bulletCount > 1) {
        const bulletCount = hasShotgunPlus
          ? weapon.bulletCount + 2
          : weapon.bulletCount;
        const spread = hasShotgunPlus ? weapon.spread * 1.15 : weapon.spread;
        const step = spread / (bulletCount - 1);
        const startAngle = aimAngle - spread / 2;
        for (let i = 0; i < bulletCount; i++) {
          const angle = startAngle + step * i;
          const isCrit = forceCrit || Math.random() < critChance;
          const finalDamage = isCrit ? weapon.damage * 2 : weapon.damage;
          bulletManager.spawn(
            muzzleX,
            muzzleY,
            angle,
            weapon.bulletSpeed,
            finalDamage,
            weapon.bulletRadius,
            weapon.bulletColor,
            'player',
            { ...bulletOptions, isCrit },
          );
        }
      } else {
        const baseDamage = hasShotgunPlus ? weapon.damage + 1 : weapon.damage;
        const isCrit = forceCrit || Math.random() < critChance;
        const finalDamage = isCrit ? baseDamage * 2 : baseDamage;
        const angle = aimAngle + (Math.random() - 0.5) * weapon.spread;
        bulletManager.spawn(
          muzzleX,
          muzzleY,
          angle,
          weapon.bulletSpeed,
          finalDamage,
          weapon.bulletRadius,
          weapon.bulletColor,
          'player',
          { ...bulletOptions, isCrit },
        );
      }

      if (weapon.id === 'pistol') {
        vfxManager.spawnMuzzleFlash(muzzleX, muzzleY, aimAngle, '#fff59d', 9);
      } else if (weapon.id === 'smg') {
        vfxManager.spawnMuzzleFlash(muzzleX, muzzleY, aimAngle, '#80deea', 8);
      } else if (weapon.id === 'shotgun') {
        vfxManager.spawnMuzzleFlash(muzzleX, muzzleY, aimAngle, '#ffb74d', 15);
      } else if (weapon.id === 'staff') {
        vfxManager.spawnMuzzleFlash(muzzleX, muzzleY, aimAngle, '#ea80fc', 13);
      }
    }

    if (forceCrit) {
      player.guaranteedCritTimer = 0;
    }

    if (weapon.id === 'pistol') {
      this.recoilOffset = 4;
      vfxManager.addShake(1.2, 0.06);
      audioManager.play('shoot', { volume: 0.4, pitch: 1.0 });
    } else if (weapon.id === 'smg') {
      this.recoilOffset = 3;
      vfxManager.addShake(1.0, 0.05);
      audioManager.play('shoot', { volume: 0.32, pitch: 1.22, minInterval: 0.04 });
    } else if (weapon.id === 'shotgun') {
      this.recoilOffset = 7.5;
      vfxManager.addShake(4.2, 0.12);
      audioManager.play('shotgun', { volume: 0.55, pitch: 0.92 });
    } else if (weapon.id === 'staff') {
      this.recoilOffset = 5;
      vfxManager.addShake(2.5, 0.09);
      audioManager.play('shotgun', { volume: 0.45, pitch: 1.35 });
    }

    void firstMuzzleX;
    void firstMuzzleY;
    return true;
  }

  /**
   * Vẽ các vệt chém hình lưỡi liềm sắc nét xoay quanh vị trí người chơi.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, y: number }} player
   */
  drawSlashes(ctx, player) {
    if (!ctx || !player || this.activeSlashes.length === 0) {
      return;
    }

    ctx.save();
    for (const slash of this.activeSlashes) {
      const ratio = Math.max(0, Math.min(1, slash.life / slash.maxLife));
      const startAngle = slash.angle - slash.arc / 2;
      const endAngle = slash.angle + slash.arc / 2;
      const outerR = slash.range;
      const innerR = Math.max(12, outerR - 18);

      // Lưỡi liềm bán trong suốt
      ctx.globalAlpha = ratio * 0.42;
      ctx.fillStyle = slash.color;
      ctx.beginPath();
      ctx.arc(player.x, player.y, outerR, startAngle, endAngle);
      ctx.arc(player.x, player.y, innerR, endAngle, startAngle, true);
      ctx.closePath();
      ctx.fill();

      // Viền cung ngoài theo màu đặc trưng vũ khí
      ctx.globalAlpha = ratio * 0.95;
      ctx.strokeStyle = slash.color;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(player.x, player.y, outerR - 2, startAngle, endAngle);
      ctx.stroke();

      // Lõi trắng sáng bên trong vệt chém
      ctx.globalAlpha = ratio;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(
        player.x,
        player.y,
        outerR - 6,
        startAngle + 0.08,
        endAngle - 0.08,
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  #processSlashHits(
    slash,
    player,
    bulletManager,
    targets,
    map,
    mapCallbacks = {},
  ) {
    // a) Gây sát thương quái thường & Boss trong vùng quét
    if (Array.isArray(targets)) {
      for (const target of targets) {
        if (!target || target.active === false || slash.hitTargets.has(target)) {
          continue;
        }
        const targetRadius = target.radius ?? 12;
        const dx = target.x - player.x;
        const dy = target.y - player.y;
        const dist = Math.hypot(dx, dy);

        if (dist > slash.range + targetRadius) {
          continue;
        }

        const angleToTarget = Math.atan2(dy, dx);
        const withinArc =
          dist <= targetRadius + 8 ||
          normalizeAngleDiff(angleToTarget, slash.angle) <= slash.arc / 2;
        if (!withinArc) {
          continue;
        }

        slash.hitTargets.add(target);

        const isCrit =
          Boolean(slash.forceCrit) || Math.random() < (slash.critChance ?? 0.25);
        const dmg = isCrit ? slash.damage * 2 : slash.damage;

        if (typeof target.takeDamage === 'function') {
          target.takeDamage(dmg);
        } else {
          target.hitFlashTimer = 0.12;
        }

        // Đẩy nhẹ quái thường (không đẩy Boss) có kiểm tra va chạm tường/cột đá
        const isBoss = Boolean(target.isBoss || 'isEnraged' in target);
        if (!isBoss && slash.knockback > 0 && map && dist > 0.0001) {
          const pushDist = Math.min(18, Math.max(10, slash.knockback * 0.12));
          applySafeKnockback(
            target,
            (dx / dist) * pushDist,
            (dy / dist) * pushDist,
            map,
          );
        }

        if (isCrit) {
          audioManager.play('hit', {
            volume: 0.48,
            pitch: 1.4,
            minInterval: 0.03,
          });
          vfxManager.spawnFloatingText(
            target.x,
            target.y - 20,
            `-${dmg}!`,
            '#ffab00',
            16,
          );
          vfxManager.spawnBurst(target.x, target.y, '#ffd54f', 7, 130, 0.22);
        } else {
          audioManager.play('hit', {
            volume: 0.36,
            pitch: 1.1,
            minInterval: 0.03,
          });
          vfxManager.spawnFloatingText(
            target.x,
            target.y - 18,
            `-${dmg}`,
            '#fff8e1',
            13,
          );
          vfxManager.spawnBurst(target.x, target.y, slash.color, 5, 95, 0.18);
        }
      }
    }

    // b) Chém tan đạn phe địch (kể cả đạn thường & đạn đuổi Boss)
    if (bulletManager && Array.isArray(bulletManager.bullets)) {
      for (const bullet of bulletManager.bullets) {
        if (!bullet || !bullet.active || bullet.owner !== 'enemy') {
          continue;
        }
        const bulletRadius = bullet.radius ?? 5;
        const dx = bullet.x - player.x;
        const dy = bullet.y - player.y;
        const dist = Math.hypot(dx, dy);

        if (dist > slash.range + bulletRadius + 8) {
          continue;
        }

        const angleToBullet = Math.atan2(dy, dx);
        const withinArc =
          dist <= bulletRadius + 8 ||
          normalizeAngleDiff(angleToBullet, slash.angle) <=
            slash.arc / 2 + 0.18;
        if (!withinArc) {
          continue;
        }

        bullet.active = false;
        vfxManager.spawnBurst(bullet.x, bullet.y, '#80deea', 4, 110, 0.2);
        audioManager.play('hit', {
          volume: 0.28,
          pitch: 1.65,
          minInterval: 0.04,
        });

        slash.clearedBulletsCount += 1;
        if (slash.clearedBulletsCount === 1) {
          vfxManager.spawnFloatingText(
            player.x,
            player.y - 26,
            'CHẶN ĐẠN!',
            '#80deea',
            11,
          );
        }
      }
    }

    // c) Chém vỡ thùng gỗ & kích nổ thùng TNT trong vùng quét cận chiến
    if (map && typeof map.damageDestructiblesInArc === 'function') {
      map.damageDestructiblesInArc(
        player.x,
        player.y,
        slash.angle,
        slash.range,
        slash.arc,
        slash.damage,
        slash.hitTargets,
        mapCallbacks,
      );
    }
  }
}

/**
 * Vẽ các vũ khí (súng bắn xa và vũ khí cận chiến) theo phong cách Pixel Art từ gốc tay cầm (0, 0) hướng +X.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} weapon
 * @param {import('./assets.js').AssetManager | null} [assets=null]
 */
export function drawPixelWeapon(ctx, weapon, assets = null) {
  if (!ctx || !weapon) {
    return;
  }

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  if (weapon.type === 'melee') {
    const sprite = weapon.spriteKey ? assets?.get?.(weapon.spriteKey) : null;
    if (sprite) {
      const imgW = sprite.naturalWidth || sprite.width || 10;
      const imgH = sprite.naturalHeight || sprite.height || 29;
      const scale = weapon.id === 'war_hammer' ? 1.3 : 1.4;
      const drawW = Math.round(imgW * scale);
      const drawH = Math.round(imgH * scale);

      // Sprite kiếm/búa dựng đứng (mũi hướng -Y), xoay +90 độ để hướng +X và neo chuôi gần (0, 0)
      ctx.save();
      ctx.translate(4, 0);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(
        sprite,
        -Math.round(drawW / 2),
        -Math.round(drawH * 0.84),
        drawW,
        drawH,
      );
      ctx.restore();

      if (weapon.id === 'flame_blade') {
        ctx.fillStyle = 'rgba(255, 167, 38, 0.35)';
        ctx.fillRect(24, -4, 12, 8);
        ctx.fillStyle = '#fff59d';
        ctx.fillRect(30, -2, 4, 4);
      }
    } else if (weapon.id === 'war_hammer') {
      // Dự phòng Búa Chiến pixel art
      ctx.fillStyle = '#141622';
      ctx.fillRect(-4, -2, 24, 4);
      ctx.fillRect(18, -10, 12, 20);
      ctx.fillStyle = '#6d4c41';
      ctx.fillRect(-2, -1, 20, 2);
      ctx.fillStyle = '#7e57c2';
      ctx.fillRect(20, -8, 8, 16);
      ctx.fillStyle = '#ce93d8';
      ctx.fillRect(20, -8, 4, 14);
    } else if (weapon.id === 'flame_blade') {
      // Dự phòng Liệt Hỏa Kiếm pixel art
      ctx.fillStyle = '#141622';
      ctx.fillRect(-4, -2, 8, 4);
      ctx.fillRect(4, -7, 4, 14);
      ctx.fillRect(8, -4, 24, 8);
      ctx.fillStyle = '#8d6e63';
      ctx.fillRect(-2, -1, 6, 2);
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(5, -5, 2, 10);
      ctx.fillStyle = '#ff7043';
      ctx.fillRect(8, -2, 22, 4);
      ctx.fillStyle = '#ffb74d';
      ctx.fillRect(10, -2, 18, 2);
    } else {
      // Dự phòng Kiếm Hiệp Sĩ pixel art
      ctx.fillStyle = '#141622';
      ctx.fillRect(-4, -2, 8, 4);
      ctx.fillRect(4, -6, 4, 12);
      ctx.fillRect(8, -3, 20, 6);
      ctx.fillStyle = '#546e7a';
      ctx.fillRect(-2, -1, 6, 2);
      ctx.fillStyle = '#cfd8dc';
      ctx.fillRect(5, -4, 2, 8);
      ctx.fillStyle = '#eceff1';
      ctx.fillRect(8, -2, 18, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(8, -2, 16, 2);
    }
  } else if (weapon.id === 'shotgun') {
    // Shotgun: báng gỗ nâu ấm + thân máy + nòng dài thép tối + ốp tay bơm
    // Viền tối #141622
    ctx.fillStyle = '#141622';
    ctx.fillRect(-4, -2, 8, 8);
    ctx.fillRect(2, -6, 22, 8);
    ctx.fillRect(10, 2, 10, 4);

    // Báng gỗ nâu ấm có mảng sáng tối
    ctx.fillStyle = '#6d4c41';
    ctx.fillRect(-2, 0, 6, 4);
    ctx.fillStyle = '#a1887f';
    ctx.fillRect(-2, 0, 5, 2);

    // Thân súng & nòng thép dài
    ctx.fillStyle = '#455a64';
    ctx.fillRect(4, -4, 18, 4);
    ctx.fillStyle = '#90a4ae';
    ctx.fillRect(6, -4, 16, 2);
    ctx.fillStyle = '#263238';
    ctx.fillRect(6, -2, 4, 2);

    // Ốp lót tay bơm bằng gỗ nâu
    ctx.fillStyle = '#8d6e63';
    ctx.fillRect(12, 0, 6, 4);
    ctx.fillStyle = '#bcaaa4';
    ctx.fillRect(12, 0, 6, 2);
  } else if (weapon.id === 'smg') {
    // Tiểu Liên: thân vuông gọn xanh xám quân đội + băng đạn dọc nhô xuống + đầu nòng ngắn
    ctx.fillStyle = '#141622';
    ctx.fillRect(-2, -6, 18, 10);
    ctx.fillRect(0, 2, 6, 6);
    ctx.fillRect(8, 2, 6, 8);
    ctx.fillRect(16, -4, 6, 6);

    // Tay cầm & băng đạn dọc nhô xuống
    ctx.fillStyle = '#37474f';
    ctx.fillRect(2, 2, 2, 4);
    ctx.fillStyle = '#263238';
    ctx.fillRect(10, 2, 2, 6);

    // Thân chính vuông gọn xanh xám quân đội
    ctx.fillStyle = '#546e7a';
    ctx.fillRect(0, -4, 14, 6);
    ctx.fillStyle = '#90a4ae';
    ctx.fillRect(0, -4, 12, 2);

    // Đầu nòng ngắn + điểm sáng cyan
    ctx.fillStyle = '#37474f';
    ctx.fillRect(14, -2, 6, 2);
    ctx.fillStyle = '#4dd0e1';
    ctx.fillRect(18, -2, 2, 2);
  } else if (weapon.id === 'staff') {
    const staffImg = assets?.get?.('weapon_staff');
    if (staffImg) {
      const imgW = staffImg.naturalWidth || staffImg.width || 8;
      const imgH = staffImg.naturalHeight || staffImg.height || 30;
      const scale = 1.4;
      const drawW = Math.round(imgW * scale);
      const drawH = Math.round(imgH * scale);

      // Ảnh gốc dựng đứng (đỉnh hướng -Y), xoay +90 độ để hướng ngang +X từ gốc cầm tay
      ctx.save();
      ctx.translate(10, 0);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(
        staffImg,
        -Math.round(drawW / 2),
        -Math.round(drawH * 0.65),
        drawW,
        drawH,
      );
      ctx.restore();

      // Ánh pha lê tím nhẹ hòa hợp màu đạn Pháp Trượng
      ctx.fillStyle = 'rgba(224, 64, 251, 0.35)';
      ctx.fillRect(22, -4, 6, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(24, -2, 2, 2);
    } else {
      // Trượng gỗ tím gắn viên pha lê #e040fb lõi trắng lấp lánh
      ctx.fillStyle = '#141622';
      ctx.fillRect(-4, -3, 22, 6);
      ctx.fillRect(16, -6, 10, 12);

      // Thân trượng gỗ tím + vòng cổ vàng
      ctx.fillStyle = '#6a1b9a';
      ctx.fillRect(-2, -1, 18, 2);
      ctx.fillStyle = '#ce93d8';
      ctx.fillRect(-2, -1, 14, 1);
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(14, -2, 2, 4);

      // Viên pha lê tím sáng #e040fb có lõi trắng
      ctx.fillStyle = '#e040fb';
      ctx.fillRect(18, -4, 6, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(20, -2, 2, 4);
    }
  } else {
    // Súng Lục (pistol): nhỏ gọn, thân thép bạc sáng, khe đẩy đạn, báng xám đậm
    ctx.fillStyle = '#141622';
    ctx.fillRect(0, 0, 6, 8);
    ctx.fillRect(0, -6, 16, 8);

    // Báng súng xám đậm
    ctx.fillStyle = '#455a64';
    ctx.fillRect(2, 0, 2, 6);

    // Thân thép bạc sáng
    ctx.fillStyle = '#b0bec5';
    ctx.fillRect(2, -4, 12, 4);
    ctx.fillStyle = '#eceff1';
    ctx.fillRect(2, -4, 12, 2);

    // Khe đẩy đạn & rãnh dưới nòng
    ctx.fillStyle = '#37474f';
    ctx.fillRect(6, -4, 4, 2);
    ctx.fillStyle = '#78909c';
    ctx.fillRect(4, -2, 8, 2);
  }

  ctx.restore();
}

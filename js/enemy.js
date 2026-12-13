// Quản lý kẻ địch thường, Boss, hành vi chiến đấu và vật phẩm rơi ra.

import { assets } from './assets.js';
import { audioManager } from './audio.js';
import { vfxManager } from './vfx.js';
import { TILE_TYPES } from './map.js';

const ENEMY_CONFIG = Object.freeze({
  melee: Object.freeze({
    maxHp: 14,
    speed: 110,
    color: '#e53935',
    width: 22,
    height: 22,
    radius: 12,
  }),
  ranged: Object.freeze({
    maxHp: 10,
    speed: 75,
    color: '#ab47bc',
    width: 22,
    height: 22,
    radius: 12,
  }),
  bomber: Object.freeze({
    maxHp: 11,
    speed: 138,
    color: '#ff7043',
    width: 20,
    height: 20,
    radius: 11,
  }),
});

/**
 * Kiểm tra 4 góc hitbox của một thực thể có chạm ô cứng trên bản đồ hay không.
 * @param {number} cx
 * @param {number} cy
 * @param {number} width
 * @param {number} height
 * @param {import('./map.js').DungeonMap} map
 * @returns {boolean}
 */
function collidesRectWithMap(cx, cy, width, height, map) {
  const halfW = width / 2;
  const halfH = height / 2;
  const eps = 0.001;

  const left = cx - halfW;
  const right = cx + halfW - eps;
  const top = cy - halfH;
  const bottom = cy + halfH - eps;

  return (
    map.isSolidAt(left, top) ||
    map.isSolidAt(right, top) ||
    map.isSolidAt(left, bottom) ||
    map.isSolidAt(right, bottom)
  );
}

/**
 * Đại diện cho quái vật (Cận chiến hoặc Đánh xa) trong phòng hầm ngục.
 */
export class Enemy {
  #onDeath = null;
  #deathHandled = false;

  /**
   * @param {number} x
   * @param {number} y
   * @param {'melee' | 'ranged' | 'bomber'} [type='melee']
   * @param {boolean | ((enemy: Enemy) => void) | null} [isEliteOrOnDeath=false]
   * @param {((enemy: Enemy) => void) | null} [onDeath=null]
   */
  constructor(x, y, type = 'melee', isEliteOrOnDeath = false, onDeath = null) {
    const resolvedType =
      type === 'ranged' || type === 'bomber' ? type : 'melee';
    const config = ENEMY_CONFIG[resolvedType] ?? ENEMY_CONFIG.melee;
    const isElite =
      typeof isEliteOrOnDeath === 'boolean' ? isEliteOrOnDeath : false;
    const deathCb =
      typeof isEliteOrOnDeath === 'function' ? isEliteOrOnDeath : onDeath;

    this.x = x;
    this.y = y;
    this.type = resolvedType;
    this.isElite = isElite;
    this.width = isElite ? 28 : config.width;
    this.height = isElite ? 28 : config.height;
    this.radius = isElite ? 16 : config.radius;
    this.spriteScale = isElite ? 2.5 : 2.0;

    this.maxHp = isElite ? Math.round(config.maxHp * 2.0) : config.maxHp;
    this.hp = this.maxHp;
    this.speed = isElite ? Math.round(config.speed * 1.08) : config.speed;

    this.active = true;
    this.hitFlashTimer = 0;
    this.stunTimer = 0;
    this.attackCooldown =
      this.type === 'ranged' ? 0.9 + Math.random() * 0.9 : 0;

    // Thuộc tính kích ngòi của Quái Cảm tử (Bomber)
    this.fuseTimer = 0;
    this.fuseDuration = 0.55;
    this.isFusing = false;
    this.hasExploded = false;

    this.aimAngle = 0;
    this.chargeRatio = 0;
    this.deathNotified = false;

    // Hoạt ảnh Pixel Art lệch pha ngẫu nhiên giữa các quái
    this.animTimer = Math.random() * 0.5;
    this.animFrame = Math.floor(Math.random() * 4);
    this.facingX = 1;
    this.isMoving = false;

    this.#onDeath = deathCb;
  }

  /**
   * Gây sát thương cho quái, bật nhấp nháy trắng và xử lý khi hết máu.
   * @param {number} amount
   */
  takeDamage(amount) {
    if (!this.active || amount <= 0) {
      return;
    }

    this.hp = Math.max(0, this.hp - amount);
    this.hitFlashTimer = 0.12;

    if (this.hp <= 0) {
      this.active = false;
      this.markDeathHandled();
    }
  }

  /**
   * Làm Choáng quái trong duration giây: đứng yên, không bắn và không gây sát thương chạm.
   * @param {number} duration
   */
  applyStun(duration) {
    if (!this.active || duration <= 0) {
      return;
    }
    this.stunTimer = Math.max(this.stunTimer, duration);
    this.chargeRatio = 0;
    this.isMoving = false;
  }

  /**
   * Kích nổ Quái Cảm tử: tạo vòng sóng nổ, tỏa chùm đạn đỏ tròn xung quanh và gây sát thương cận tâm.
   * @param {object | null} [player=null]
   * @param {import('./bullet.js').BulletManager | null} [bulletManager=null]
   */
  explode(player = null, bulletManager = null) {
    if (this.hasExploded) {
      return;
    }
    this.hasExploded = true;

    const ringRadius = this.isElite ? 72 : 56;
    vfxManager.spawnExplosionRing(this.x, this.y, ringRadius, '#ff7043', 0.28);
    vfxManager.spawnBurst(this.x, this.y, '#ff7043', 14, 175, 0.35);
    vfxManager.addShake(this.isElite ? 5.5 : 3.5, 0.14);
    audioManager.play('hit', {
      volume: 0.45,
      pitch: 0.65,
      minInterval: 0.03,
    });

    if (bulletManager) {
      const bulletCount = this.isElite ? 8 : 6;
      const baseAngle = Math.random() * Math.PI * 2;
      const step = (Math.PI * 2) / bulletCount;
      for (let i = 0; i < bulletCount; i += 1) {
        const angle = baseAngle + step * i;
        bulletManager.spawn(
          this.x + Math.cos(angle) * 8,
          this.y + Math.sin(angle) * 8,
          angle,
          185,
          1,
          5,
          '#ff3b3b',
          'enemy',
        );
      }
    }

    if (player && player.hp > 0 && !player.isDashing) {
      const blastDamageRadius = this.isElite ? 52 : 42;
      if (Math.hypot(player.x - this.x, player.y - this.y) < blastDamageRadius) {
        player.takeDamage?.(1);
      }
    }
  }

  /**
   * Đánh dấu và kích hoạt callback sinh hạt pixel khi quái bị hạ gục (chỉ gọi một lần).
   * @returns {boolean}
   */
  markDeathHandled() {
    if (this.#deathHandled) {
      return false;
    }
    this.#deathHandled = true;
    audioManager.play('explosion', { volume: 0.4, pitch: 1.25 });
    vfxManager.addShake(2.2, 0.08);
    this.#onDeath?.(this);
    return true;
  }

  /**
   * Cập nhật AI di chuyển/tấn công, tách quái và va chạm trượt tường theo từng trục.
   * @param {number} dt
   * @param {import('./map.js').DungeonMap} map
   * @param {object} player
   * @param {import('./bullet.js').BulletManager} bulletManager
   * @param {Enemy[]} [allEnemies=[]]
   */
  update(dt, map, player, bulletManager, allEnemies = []) {
    if (!this.active || dt <= 0) {
      return;
    }

    this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);

    if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - dt);
      this.isMoving = false;
      this.chargeRatio = 0;
      return;
    }

    this.attackCooldown = Math.max(0, this.attackCooldown - dt);

    const prevX = this.x;
    const prevY = this.y;
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 0.0001) {
      this.aimAngle = Math.atan2(dy, dx);
      this.facingX = dx >= 0 ? 1 : -1;
    }

    let vx = 0;
    let vy = 0;

    if (this.type === 'melee') {
      this.chargeRatio = 0;
      if (dist > 1) {
        vx = (dx / dist) * this.speed;
        vy = (dy / dist) * this.speed;
      }
    } else if (this.type === 'bomber') {
      this.chargeRatio = 0;
      if (!this.isFusing && dist < 54) {
        this.isFusing = true;
        this.fuseTimer = this.fuseDuration;
      }

      if (this.isFusing) {
        this.fuseTimer -= dt;
        if (this.fuseTimer <= 0) {
          this.explode(player, bulletManager);
          this.hp = 0;
          this.active = false;
          this.markDeathHandled();
          return;
        }
        if (dist > 1) {
          const slowSpeed = this.speed * 0.35;
          vx = (dx / dist) * slowSpeed;
          vy = (dy / dist) * slowSpeed;
        }
      } else if (dist > 1) {
        vx = (dx / dist) * this.speed;
        vy = (dy / dist) * this.speed;
      }
    } else {
      // Quái đánh xa giữ khoảng cách chiến đấu 190px - 270px
      if (dist > 270) {
        vx = (dx / dist) * this.speed;
        vy = (dy / dist) * this.speed;
      } else if (dist < 190) {
        if (dist > 0.0001) {
          vx = -(dx / dist) * (this.speed * 0.75);
          vy = -(dy / dist) * (this.speed * 0.75);
        } else {
          vx = this.speed * 0.75;
        }
      }

      if (dist <= 380) {
        // Nháy đốm sáng năng lượng trong 0.35s cuối trước khi bắn
        this.chargeRatio =
          this.attackCooldown <= 0.35
            ? Math.min(1, Math.max(0, 1 - this.attackCooldown / 0.35))
            : 0;

        if (this.attackCooldown <= 0 && bulletManager) {
          const staffTipDist = 16;
          const spawnX = this.x + Math.cos(this.aimAngle) * staffTipDist;
          const spawnY = this.y + Math.sin(this.aimAngle) * staffTipDist;
          const offsets = this.isElite ? [-0.22, 0, 0.22] : [0];
          for (const offset of offsets) {
            bulletManager.spawn(
              spawnX,
              spawnY,
              this.aimAngle + offset,
              220,
              1,
              5,
              '#ff3b3b',
              'enemy',
            );
          }
          this.attackCooldown = 1.8 + Math.random() * 0.4;
          this.chargeRatio = 0;
        }
      } else {
        this.chargeRatio = 0;
      }
    }

    // Giới hạn lực đẩy tách và chia nhỏ bước di chuyển để tránh quái bị đẩy xuyên tường
    const sep = this.#computeSeparation(allEnemies);
    const totalX = (vx + sep.x) * dt;
    const totalY = (vy + sep.y) * dt;
    const maxAxisStep = Math.max(Math.abs(totalX), Math.abs(totalY));
    const substeps = Math.max(1, Math.min(4, Math.ceil(maxAxisStep / 10)));
    const stepX = totalX / substeps;
    const stepY = totalY / substeps;

    for (let s = 0; s < substeps; s += 1) {
      if (stepX !== 0) {
        this.#moveAxis('x', stepX, map);
      }
      if (stepY !== 0) {
        this.#moveAxis('y', stepY, map);
      }
    }

    // Chốt tọa độ trong vùng sàn an toàn để không bị đẩy ra ngoài tường viền
    const minCoord = 32 + this.width / 2;
    this.x = Math.max(minCoord, Math.min(960 - minCoord, this.x));
    this.y = Math.max(minCoord, Math.min(576 - minCoord, this.y));

    this.isMoving = Math.hypot(this.x - prevX, this.y - prevY) > 0.25;
    const frameDuration = this.isMoving ? 0.11 : 0.17;
    this.animTimer += dt;
    while (this.animTimer >= frameDuration) {
      this.animTimer -= frameDuration;
      this.animFrame = (this.animFrame + 1) % 4;
    }

    // Kiểm tra đòn cận chiến sau khi đã cập nhật vị trí trượt tường
    if (this.type === 'melee') {
      const updatedDist = Math.hypot(player.x - this.x, player.y - this.y);
      if (updatedDist < this.radius + 12 && this.attackCooldown <= 0) {
        const contactDamage = this.isElite ? 2 : 1;
        if (player.takeDamage?.(contactDamage)) {
          this.attackCooldown = 0.8;
        }
      }
    }
  }

  /**
   * Vẽ quái cận chiến/đánh xa bằng sprite hoạt ảnh Pixel Art và thanh máu nhỏ phía trên đầu.
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    if (!this.active) {
      return;
    }

    const drawX = Math.round(this.x);
    const drawY = Math.round(this.y);
    const left = drawX - Math.floor(this.width / 2);
    const top = drawY - Math.floor(this.height / 2);
    const feetY = this.y + this.height / 2 + 3;
    const isFlashing = this.hitFlashTimer > 0;

    ctx.save();

    // Bóng tròn mờ dưới chân quái
    ctx.fillStyle = 'rgba(0, 0, 0, 0.40)';
    ctx.beginPath();
    ctx.ellipse(
      drawX,
      this.y + this.height / 2 + 2,
      this.isElite ? 14 : 11,
      this.isElite ? 5.5 : 4.5,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // Vòng hào quang tím-vàng nhấp nháy dưới chân Quái Tinh anh (Elite)
    if (this.isElite) {
      const now =
        typeof performance !== 'undefined' ? performance.now() : Date.now();
      const pulse = 0.55 + Math.sin(now * 0.01) * 0.3;
      ctx.strokeStyle = `rgba(206, 147, 216, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(drawX, feetY - 2, 17, 6.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(drawX, feetY - 2, 19, 7.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Vòng cảnh báo đỏ mở rộng dưới chân Quái Cảm tử khi đang kích ngòi
    if (this.type === 'bomber' && this.isFusing) {
      const fuseProgress =
        1 - Math.max(0, Math.min(1, this.fuseTimer / this.fuseDuration));
      const warnR = 14 + fuseProgress * (this.isElite ? 40 : 28);
      ctx.fillStyle = 'rgba(255, 61, 0, 0.18)';
      ctx.beginPath();
      ctx.arc(drawX, drawY, warnR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle =
        Math.floor(this.fuseTimer * 22) % 2 === 0 ? '#ff3d00' : '#ffeb3b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(drawX, drawY, warnR, 0, Math.PI * 2);
      ctx.stroke();
    }

    const prefix =
      this.type === 'ranged'
        ? this.isMoving
          ? 'ranged_run'
          : 'ranged_idle'
        : this.type === 'bomber'
          ? this.isMoving
            ? 'bomber_run'
            : 'bomber_idle'
          : this.isMoving
            ? 'melee_run'
            : 'melee_idle';
    const frameImg = assets.getAnimFrame(prefix, this.animFrame);

    let tintColor = null;
    if (!isFlashing) {
      if (this.type === 'bomber' && this.isFusing) {
        tintColor =
          Math.floor(this.fuseTimer * 24) % 2 === 0 ? '#ff3d00' : '#ffffff';
      } else if (
        this.stunTimer > 0 &&
        Math.floor(this.stunTimer * 12) % 2 === 0
      ) {
        tintColor = '#80d8ff';
      }
    }

    if (frameImg) {
      assets.drawSprite(ctx, frameImg, this.x, feetY, this.spriteScale, {
        flipX: this.facingX < 0,
        flashWhite: isFlashing,
        tintColor,
      });

      // Đốm sáng năng lượng tím-đỏ lóe lên phía hướng về player ~0.35s trước khi quái đánh xa bắn
      if (this.type === 'ranged' && this.chargeRatio > 0) {
        const orbX = this.x + Math.cos(this.aimAngle) * 14;
        const orbY = this.y + Math.sin(this.aimAngle) * 14;

        ctx.fillStyle =
          this.chargeRatio > 0.55
            ? 'rgba(255, 82, 82, 0.85)'
            : 'rgba(224, 64, 251, 0.72)';
        ctx.beginPath();
        ctx.arc(orbX, orbY, 3.5 + this.chargeRatio * 3.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = this.chargeRatio > 0.45 ? '#ffffff' : '#ff80ab';
        ctx.beginPath();
        ctx.arc(orbX, orbY, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      if (this.isElite || (this.hp < this.maxHp && this.hp > 0)) {
        const spriteHeadTop = Math.round(
          feetY - (this.isElite ? 48 : 40),
        );
        this.#drawHealthBar(ctx, drawX, spriteHeadTop);
      }
    } else {
      if (this.type === 'melee') {
        this.#drawMeleeBody(ctx, drawX, drawY, left, top, isFlashing);
      } else if (this.type === 'bomber') {
        this.#drawBomberBody(ctx, drawX, drawY, left, top, isFlashing);
      } else {
        this.#drawRangedBody(ctx, drawX, drawY, left, top, isFlashing);
      }

      if (this.isElite || (this.hp < this.maxHp && this.hp > 0)) {
        this.#drawHealthBar(ctx, drawX, top);
      }
    }

    if (this.stunTimer > 0) {
      const stunTop = frameImg ? Math.round(feetY - 46) : top - 8;
      const blink = Math.floor(this.stunTimer * 14) % 2 === 0;
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#0c0e16';
      ctx.fillText('⚡', drawX + 1, stunTop - 5);
      ctx.fillStyle = blink ? '#fff176' : '#80d8ff';
      ctx.fillText('⚡', drawX, stunTop - 6);
    }

    ctx.restore();
  }

  #drawMeleeBody(ctx, drawX, drawY, left, top, isFlashing) {
    // Khối thân vuông bo góc nhẹ (cắt 1px ở 4 góc)
    ctx.fillStyle = '#3d0e0e';
    ctx.fillRect(left + 1, top, this.width - 2, this.height);
    ctx.fillRect(left, top + 1, this.width, this.height - 2);

    ctx.fillStyle = isFlashing ? '#ffffff' : '#e53935';
    ctx.fillRect(left + 2, top + 2, this.width - 4, this.height - 4);

    if (!isFlashing) {
      ctx.fillStyle = '#ff6f60';
      ctx.fillRect(left + 3, top + 2, this.width - 6, 3);
      ctx.fillStyle = '#b71c1c';
      ctx.fillRect(left + 2, top + 15, this.width - 4, 5);
    }

    // Hai mắt vàng giận dữ nhìn hướng về phía player
    const lookX = Math.cos(this.aimAngle) >= 0 ? 1 : -1;
    const lookY = Math.round(Math.sin(this.aimAngle));
    const eyeBaseX = drawX + lookX * 2;
    const eyeY = drawY - 2 + lookY;

    ctx.fillStyle = '#2b0909';
    ctx.fillRect(eyeBaseX - 6, eyeY - 2, 5, 2);
    ctx.fillRect(eyeBaseX + 1, eyeY - 2, 5, 2);

    ctx.fillStyle = '#ffeb3b';
    ctx.fillRect(eyeBaseX - 5, eyeY, 3, 3);
    ctx.fillRect(eyeBaseX + 2, eyeY, 3, 3);
  }

  #drawRangedBody(ctx, drawX, drawY, left, top, isFlashing) {
    // Thân áo choàng màu tím có mũ trùm
    ctx.fillStyle = '#2a0f33';
    ctx.fillRect(left + 1, top, this.width - 2, this.height);
    ctx.fillRect(left, top + 1, this.width, this.height - 2);

    ctx.fillStyle = isFlashing ? '#ffffff' : '#ab47bc';
    ctx.fillRect(left + 2, top + 2, this.width - 4, this.height - 4);

    if (!isFlashing) {
      ctx.fillStyle = '#ce93d8';
      ctx.fillRect(left + 3, top + 2, this.width - 6, 3);
      ctx.fillStyle = '#7b1fa2';
      ctx.fillRect(left + 2, top + 14, this.width - 4, 6);
    }

    // Mắt phát sáng bên trong mũ trùm
    const lookX = Math.cos(this.aimAngle) >= 0 ? 2 : -2;
    ctx.fillStyle = '#1e0826';
    ctx.fillRect(drawX - 6 + lookX * 0.5, top + 6, 12, 6);
    ctx.fillStyle = '#ff80ab';
    ctx.fillRect(drawX - 4 + lookX, top + 8, 2, 2);
    ctx.fillRect(drawX + 2 + lookX, top + 8, 2, 2);

    // Cây trượng nhỏ xoay về phía player và nháy sáng trước lúc bắn
    ctx.save();
    ctx.translate(drawX, drawY + 2);
    ctx.rotate(this.aimAngle);

    ctx.fillStyle = '#3e2723';
    ctx.fillRect(6, -1, 12, 3);
    ctx.fillStyle = '#8d6e63';
    ctx.fillRect(6, -1, 11, 2);

    if (this.chargeRatio > 0) {
      ctx.fillStyle =
        this.chargeRatio > 0.5 ? '#ffffff' : 'rgba(255, 82, 82, 0.85)';
      ctx.beginPath();
      ctx.arc(19, 0, 4 + this.chargeRatio * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#4a148c';
    ctx.beginPath();
    ctx.arc(19, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = this.chargeRatio > 0.35 ? '#ffffff' : '#ff5252';
    ctx.beginPath();
    ctx.arc(19, 0, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  #drawBomberBody(ctx, drawX, drawY, left, top, isFlashing) {
    const fuseFlash =
      this.isFusing && Math.floor(this.fuseTimer * 24) % 2 === 0;
    ctx.fillStyle = '#2d1208';
    ctx.fillRect(left + 1, top, this.width - 2, this.height);
    ctx.fillRect(left, top + 1, this.width, this.height - 2);

    ctx.fillStyle = isFlashing
      ? '#ffffff'
      : fuseFlash
        ? '#ff3d00'
        : '#ff7043';
    ctx.fillRect(left + 2, top + 2, this.width - 4, this.height - 4);

    if (!isFlashing) {
      ctx.fillStyle = '#ffab91';
      ctx.fillRect(left + 3, top + 2, this.width - 6, 3);
      ctx.fillStyle = '#263238';
      ctx.fillRect(drawX - 4, top - 3, 8, 4);
      ctx.fillStyle = fuseFlash ? '#ffeb3b' : '#ff5722';
      ctx.fillRect(drawX - 1, top - 5, 2, 3);
    }
  }

  #drawHealthBar(ctx, drawX, top) {
    const barWidth = this.isElite ? 36 : 24;
    const barHeight = this.isElite ? 5 : 4;
    const barX = drawX - barWidth / 2;
    const barY = top - 8;
    const ratio = Math.max(0, Math.min(1, this.hp / this.maxHp));

    ctx.fillStyle = this.isElite ? '#ce93d8' : '#141824';
    ctx.fillRect(barX - 1, barY - 1, barWidth + 2, barHeight + 2);
    ctx.fillStyle = '#2d1b20';
    ctx.fillRect(barX, barY, barWidth, barHeight);
    ctx.fillStyle = this.isElite ? '#ab47bc' : '#ff5252';
    ctx.fillRect(barX, barY, Math.round(barWidth * ratio), barHeight);

    if (this.isElite) {
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#141824';
      ctx.fillText('★', barX - 2, barY + barHeight / 2 + 1);
      ctx.fillStyle = '#ffd54f';
      ctx.fillText('★', barX - 3, barY + barHeight / 2);
    }
  }

  #computeSeparation(allEnemies) {
    let sepX = 0;
    let sepY = 0;

    for (const other of allEnemies) {
      if (!other || other === this || !other.active) {
        continue;
      }
      const ox = this.x - other.x;
      const oy = this.y - other.y;
      const od = Math.hypot(ox, oy);
      const minDist = this.radius + (other.radius ?? 12) + 4;

      if (od < minDist) {
        const push = ((minDist - od) / minDist) * 140;
        if (od > 0.0001) {
          sepX += (ox / od) * push;
          sepY += (oy / od) * push;
        } else {
          sepX += push;
        }
      }
    }

    const sepLen = Math.hypot(sepX, sepY);
    const maxSep = 160;
    if (sepLen > maxSep) {
      const scale = maxSep / sepLen;
      sepX *= scale;
      sepY *= scale;
    }

    return { x: sepX, y: sepY };
  }

  #moveAxis(axis, delta, map) {
    const isX = axis === 'x';
    const half = (isX ? this.width : this.height) / 2;
    const newPos = this[axis] + delta;
    const testX = isX ? newPos : this.x;
    const testY = isX ? this.y : newPos;

    if (!collidesRectWithMap(testX, testY, this.width, this.height, map)) {
      this[axis] = newPos;
      return;
    }

    const eps = 0.001;
    const tileIndex =
      delta > 0
        ? Math.floor((newPos + half - eps) / map.tileSize)
        : Math.floor((newPos - half) / map.tileSize);
    const snappedPos =
      delta > 0
        ? tileIndex * map.tileSize - half
        : (tileIndex + 1) * map.tileSize + half;

    const snapX = isX ? snappedPos : this.x;
    const snapY = isX ? this.y : snappedPos;
    if (!collidesRectWithMap(snapX, snapY, this.width, this.height, map)) {
      this[axis] = snappedPos;
    }
  }
}

/**
 * Quản lý bầy quái trong phòng, cảnh báo trước khi sinh đợt quái và hiệu ứng hạt khi quái bị hạ.
 */
export class EnemyManager {
  constructor() {
    this.enemies = [];
    this.pendingSpawns = [];
    this.deathParticles = [];
  }

  /**
   * Lên lịch sinh đợt quái theo cấu hình { melee, ranged, bomber, elites } hoặc tham số số cũ.
   * @param {import('./map.js').DungeonMap} map
   * @param {{ x: number, y: number }} player
   * @param {number | { melee?: number, ranged?: number, bomber?: number, elites?: number }} [waveConfigOrMelee=2]
   * @param {number} [rangedCount=1]
   */
  spawnWave(map, player, waveConfigOrMelee = 2, rangedCount = 1) {
    let melee = 0;
    let ranged = 0;
    let bomber = 0;
    let elites = 0;

    if (typeof waveConfigOrMelee === 'object' && waveConfigOrMelee !== null) {
      melee = waveConfigOrMelee.melee ?? 0;
      ranged = waveConfigOrMelee.ranged ?? 0;
      bomber = waveConfigOrMelee.bomber ?? 0;
      elites = waveConfigOrMelee.elites ?? 0;
    } else {
      melee = waveConfigOrMelee ?? 0;
      ranged = rangedCount ?? 0;
    }

    const waveSpecs = [];
    for (let i = 0; i < melee; i += 1) {
      waveSpecs.push({ type: 'melee', isElite: false });
    }
    for (let i = 0; i < ranged; i += 1) {
      waveSpecs.push({ type: 'ranged', isElite: false });
    }
    for (let i = 0; i < bomber; i += 1) {
      waveSpecs.push({ type: 'bomber', isElite: false });
    }

    // Xáo trộn Fisher-Yates và chọn ngẫu nhiên đúng elites con làm Quái Tinh anh
    for (let i = waveSpecs.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [waveSpecs[i], waveSpecs[j]] = [waveSpecs[j], waveSpecs[i]];
    }
    const safeElites = Math.min(elites, waveSpecs.length);
    for (let i = 0; i < safeElites; i += 1) {
      waveSpecs[i].isElite = true;
    }

    for (const spec of waveSpecs) {
      const pos = this.#findValidSpawnPoint(map, player, spec.isElite);
      if (pos) {
        this.pendingSpawns.push({
          x: pos.x,
          y: pos.y,
          type: spec.type,
          isElite: spec.isElite,
          timer: 0.85,
          duration: 0.85,
        });
      }
    }
  }

  /**
   * Trả về danh sách quái còn sống để AimSystem và BulletManager sử dụng.
   * @returns {Enemy[]}
   */
  getActiveEnemies() {
    return this.enemies.filter((enemy) => enemy.active);
  }

  /**
   * Kiểm tra xem vẫn còn quái sống hoặc còn quái đang chờ xuất hiện (pendingSpawns).
   * @returns {boolean}
   */
  hasEnemiesOrPending() {
    return (
      this.pendingSpawns.length > 0 ||
      this.enemies.some((enemy) => enemy.active)
    );
  }

  /**
   * Tổng số quái hiện còn (gồm đang sống và sắp xuất hiện).
   * @returns {number}
   */
  getRemainingCount() {
    return this.getActiveEnemies().length + this.pendingSpawns.length;
  }

  /**
   * Xóa sạch toàn bộ quái, điểm cảnh báo và hạt vỡ tan khi chuyển phòng hoặc chơi lại.
   */
  clearAll() {
    this.enemies = [];
    this.pendingSpawns = [];
    this.deathParticles = [];
  }

  /**
   * Cập nhật hàng chờ cảnh báo sinh quái, toàn bộ quái còn sống và hiệu ứng hạt khi quái chết.
   * @param {number} dt
   * @param {import('./map.js').DungeonMap} map
   * @param {object} player
   * @param {import('./bullet.js').BulletManager} bulletManager
   * @param {((enemy: Enemy) => void) | null} [onEnemyDeath=null]
   */
  update(dt, map, player, bulletManager, onEnemyDeath = null) {
    if (dt > 0 && this.pendingSpawns.length > 0) {
      const remainingPending = [];
      for (const pending of this.pendingSpawns) {
        pending.timer -= dt;
        if (pending.timer <= 0) {
          this.enemies.push(
            new Enemy(
              pending.x,
              pending.y,
              pending.type,
              Boolean(pending.isElite),
              (deadEnemy) => this.#spawnDeathParticles(deadEnemy),
            ),
          );
        } else {
          remainingPending.push(pending);
        }
      }
      this.pendingSpawns = remainingPending;
    }

    const activeEnemies = this.getActiveEnemies();

    for (const enemy of activeEnemies) {
      enemy.update(dt, map, player, bulletManager, activeEnemies);
    }

    for (const enemy of this.enemies) {
      if (!enemy.active || enemy.hp <= 0) {
        enemy.active = false;
        if (enemy.type === 'bomber' && !enemy.hasExploded) {
          enemy.explode(player, bulletManager);
        }
        enemy.markDeathHandled();
        if (!enemy.deathNotified) {
          enemy.deathNotified = true;
          onEnemyDeath?.(enemy);
        }
      }
    }

    if (dt > 0) {
      for (const particle of this.deathParticles) {
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.timer -= dt;
      }
    }

    this.enemies = this.enemies.filter((enemy) => enemy.active);
    this.deathParticles = this.deathParticles.filter(
      (particle) => particle.timer > 0,
    );
  }

  /**
   * Vẽ cảnh báo sắp sinh quái, toàn bộ quái còn sống và hạt hiệu ứng khi quái vỡ tan.
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    this.#drawPendingSpawns(ctx);

    for (const enemy of this.enemies) {
      enemy.draw(ctx);
    }

    if (this.deathParticles.length === 0) {
      return;
    }

    ctx.save();
    for (const particle of this.deathParticles) {
      ctx.globalAlpha = Math.max(0, particle.timer / particle.duration);
      ctx.fillStyle = particle.color;
      ctx.fillRect(
        Math.round(particle.x) - particle.size / 2,
        Math.round(particle.y) - particle.size / 2,
        particle.size,
        particle.size,
      );
    }
    ctx.restore();
  }

  #drawPendingSpawns(ctx) {
    if (this.pendingSpawns.length === 0) {
      return;
    }

    ctx.save();
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const pending of this.pendingSpawns) {
      const progress = Math.max(
        0,
        Math.min(1, 1 - pending.timer / pending.duration),
      );
      const blink = Math.floor(pending.timer * 14) % 2 === 0;
      const isElite = Boolean(pending.isElite);
      const radius = (isElite ? 17 : 13) + Math.sin(progress * Math.PI) * 3;

      if (isElite) {
        ctx.fillStyle = blink
          ? 'rgba(206, 147, 216, 0.30)'
          : 'rgba(171, 71, 188, 0.14)';
        ctx.beginPath();
        ctx.arc(pending.x, pending.y, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = blink ? '#ce93d8' : '#ffd54f';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(pending.x, pending.y, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = blink ? '#ffd54f' : '#ce93d8';
        ctx.fillText('★!', pending.x, pending.y + 1);
      } else {
        ctx.fillStyle = blink
          ? 'rgba(255, 59, 59, 0.25)'
          : 'rgba(255, 59, 59, 0.12)';
        ctx.beginPath();
        ctx.arc(pending.x, pending.y, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = blink ? '#ff5252' : '#d32f2f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pending.x, pending.y, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = blink ? '#ff8a80' : '#ff3b3b';
        ctx.fillText('!', pending.x, pending.y + 1);
      }
    }

    ctx.restore();
  }

  #findValidSpawnPoint(map, player, isElite = false) {
    const margin = map.tileSize * 1.5;
    const minX = margin;
    const maxX = map.cols * map.tileSize - margin;
    const minY = margin;
    const maxY = map.rows * map.tileSize - margin;

    for (let attempt = 0; attempt < 200; attempt++) {
      const x = minX + Math.random() * (maxX - minX);
      const y = minY + Math.random() * (maxY - minY);
      if (this.#isSpawnPositionValid(x, y, map, player, isElite)) {
        return { x, y };
      }
    }

    // Dự phòng quét tuần tự các tâm ô sàn trống nếu ngẫu nhiên trùng quá nhiều
    for (let row = 1; row < map.rows - 1; row++) {
      for (let col = 1; col < map.cols - 1; col++) {
        const x = col * map.tileSize + map.tileSize / 2;
        const y = row * map.tileSize + map.tileSize / 2;
        if (this.#isSpawnPositionValid(x, y, map, player, isElite)) {
          return { x, y };
        }
      }
    }

    return null;
  }

  #isSpawnPositionValid(x, y, map, player, isElite = false) {
    const boxSize = isElite ? 28 : 22;
    if (collidesRectWithMap(x, y, boxSize, boxSize, map)) {
      return false;
    }
    if (
      typeof map.getTileAt === 'function' &&
      map.getTileAt(x, y) === TILE_TYPES.SPIKES
    ) {
      return false;
    }
    if (Math.hypot(x - player.x, y - player.y) < 180) {
      return false;
    }
    for (const existing of this.enemies) {
      if (Math.hypot(x - existing.x, y - existing.y) < 36) {
        return false;
      }
    }
    for (const pending of this.pendingSpawns) {
      if (Math.hypot(x - pending.x, y - pending.y) < 36) {
        return false;
      }
    }
    return true;
  }

  #spawnDeathParticles(enemy) {
    const baseColor =
      ENEMY_CONFIG[enemy.type]?.color ?? ENEMY_CONFIG.melee.color;
    const accentColor =
      enemy.type === 'ranged'
        ? '#e1bee7'
        : enemy.type === 'bomber'
          ? '#ffd54f'
          : '#ffab91';
    const particleCount = enemy.isElite ? 16 : 10;

    for (let i = 0; i < particleCount; i++) {
      const angle =
        (Math.PI * 2 * i) / particleCount + (Math.random() - 0.5) * 0.45;
      const speed = 55 + Math.random() * 85;
      const duration = 0.25 + Math.random() * 0.15;

      this.deathParticles.push({
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: i % 3 === 0 ? 4 : 3,
        color: i % 2 === 0 ? baseColor : accentColor,
        duration,
        timer: duration,
      });
    }
  }
}

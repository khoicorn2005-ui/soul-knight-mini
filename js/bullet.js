// Quản lý đạn của người chơi và kẻ địch, chuyển động và xử lý va chạm.

import { audioManager } from './audio.js';
import { vfxManager } from './vfx.js';

const CANVAS_WIDTH = 960;
const CANVAS_HEIGHT = 576;

/**
 * Đại diện cho một viên đạn bay thẳng trên bản đồ.
 */
export class Bullet {
  /**
   * @param {number} x
   * @param {number} y
   * @param {number} vx
   * @param {number} vy
   * @param {number} radius
   * @param {number} damage
   * @param {string} color
   * @param {'player' | 'enemy'} [owner='player']
   * @param {{ homing?: boolean, turnSpeed?: number, homingDuration?: number, speed?: number, bouncesLeft?: number, isCrit?: boolean }} [options={}]
   */
  constructor(x, y, vx, vy, radius, damage, color, owner = 'player', options = {}) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.radius = radius;
    this.damage = damage;
    this.color = color;
    this.owner = owner;
    this.active = true;

    this.homing = Boolean(options?.homing);
    this.turnSpeed = options?.turnSpeed || 1.6;
    this.homingTimer = options?.homingDuration || 2.2;
    this.speed = options?.speed ?? Math.hypot(vx, vy);
    this.bouncesLeft = Math.max(0, options?.bouncesLeft ?? 0);
    this.isCrit = Boolean(options?.isCrit);
  }

  /**
   * Di chuyển đạn theo vận tốc (hỗ trợ xoay dần nếu là đạn đuổi) và kiểm tra va chạm.
   * @param {number} dt
   * @param {import('./map.js').DungeonMap} map
   * @param {Array<object>} [enemies=[]]
   * @param {object | null} [player=null]
   * @param {{ onCrateBreak?: (x: number, y: number) => void, onTntExplode?: (x: number, y: number, map: object) => void }} [mapCallbacks={}]
   * @returns {{ x: number, y: number, color: string, isTargetHit: boolean } | null}
   */
  update(dt, map, enemies = [], player = null, mapCallbacks = {}) {
    if (!this.active || dt <= 0) {
      return null;
    }

    // Kiểm tra ngay điểm xuất phát đề phòng đầu nòng súng/trượng sát tường hoặc vật cản
    if (map && map.isSolidAt(this.x, this.y)) {
      this.active = false;
      if (this.owner === 'player') {
        if (map.isDestructibleAt?.(this.x, this.y)) {
          map.damageDestructibleAt(this.x, this.y, this.damage, mapCallbacks);
        }
        audioManager.play('hit', { volume: 0.22, pitch: 0.8, minInterval: 0.05 });
      } else if (map.getDestructibleAt?.(this.x, this.y)?.type === 'crate') {
        map.damageDestructibleAt(this.x, this.y, 1, mapCallbacks);
      }
      return { x: this.x, y: this.y, color: this.color, isTargetHit: false };
    }

    if (
      this.owner === 'enemy' &&
      this.homing &&
      this.homingTimer > 0 &&
      player &&
      player.hp > 0
    ) {
      this.homingTimer = Math.max(0, this.homingTimer - dt);

      const currentAngle = Math.atan2(this.vy, this.vx);
      const targetAngle = Math.atan2(player.y - this.y, player.x - this.x);
      let diff = targetAngle - currentAngle;
      while (diff > Math.PI) {
        diff -= Math.PI * 2;
      }
      while (diff < -Math.PI) {
        diff += Math.PI * 2;
      }

      const maxTurn = this.turnSpeed * dt;
      const clampedDiff = Math.max(-maxTurn, Math.min(maxTurn, diff));
      const newAngle = currentAngle + clampedDiff;
      this.vx = Math.cos(newAngle) * this.speed;
      this.vy = Math.sin(newAngle) * this.speed;
    }

    const moveDist = Math.hypot(this.vx * dt, this.vy * dt);
    const maxStep = Math.max(4, this.radius);
    const steps = Math.max(1, Math.min(8, Math.ceil(moveDist / maxStep)));
    const stepDt = dt / steps;

    for (let s = 0; s < steps; s += 1) {
      const prevX = this.x;
      const prevY = this.y;
      const nextX = prevX + this.vx * stepDt;
      const nextY = prevY + this.vy * stepDt;

      const hitSolid = Boolean(map && map.isSolidAt(nextX, nextY));
      const outOfBounds =
        nextX < 0 ||
        nextX > CANVAS_WIDTH ||
        nextY < 0 ||
        nextY > CANVAS_HEIGHT;

      if (hitSolid) {
        if (this.owner === 'player' && this.bouncesLeft > 0) {
          const hitX = map.isSolidAt(nextX, prevY);
          const hitY = map.isSolidAt(prevX, nextY);
          if (map.isDestructibleAt?.(nextX, nextY)) {
            map.damageDestructibleAt(nextX, nextY, this.damage, mapCallbacks);
          }
          if (hitX) {
            this.vx = -this.vx;
          }
          if (hitY) {
            this.vy = -this.vy;
          }
          if (!hitX && !hitY) {
            this.vx = -this.vx;
            this.vy = -this.vy;
          }
          this.bouncesLeft -= 1;

          const bouncedX = prevX + this.vx * stepDt;
          const bouncedY = prevY + this.vy * stepDt;
          if (!map.isSolidAt(bouncedX, bouncedY)) {
            this.x = bouncedX;
            this.y = bouncedY;
          } else {
            this.x = prevX;
            this.y = prevY;
          }

          vfxManager.spawnBurst(nextX, nextY, this.color, 4, 80, 0.16);
          audioManager.play('hit', { volume: 0.18, pitch: 1.35, minInterval: 0.04 });
        } else {
          if (this.owner === 'player') {
            if (map.isDestructibleAt?.(nextX, nextY)) {
              map.damageDestructibleAt(nextX, nextY, this.damage, mapCallbacks);
            }
            audioManager.play('hit', { volume: 0.22, pitch: 0.8, minInterval: 0.05 });
          } else if (map.getDestructibleAt?.(nextX, nextY)?.type === 'crate') {
            // Đạn quái chỉ làm vỡ nhẹ thùng gỗ, không tự kích nổ thùng TNT
            map.damageDestructibleAt(nextX, nextY, 1, mapCallbacks);
          }
          this.x = nextX;
          this.y = nextY;
          this.active = false;
          return { x: this.x, y: this.y, color: this.color, isTargetHit: false };
        }
      } else if (outOfBounds) {
        this.x = nextX;
        this.y = nextY;
        this.active = false;
        return { x: this.x, y: this.y, color: this.color, isTargetHit: false };
      } else {
        this.x = nextX;
        this.y = nextY;
      }

      if (this.owner === 'player') {
        for (const enemy of enemies) {
          if (!enemy || enemy.active === false) {
            continue;
          }
          const enemyRadius = enemy.radius ?? 12;
          const dist = Math.hypot(enemy.x - this.x, enemy.y - this.y);
          if (dist < this.radius + enemyRadius) {
            this.active = false;
            if (typeof enemy.takeDamage === 'function') {
              enemy.takeDamage(this.damage);
            } else {
              enemy.hitFlashTimer = 0.12;
            }
            if (this.isCrit) {
              audioManager.play('hit', {
                volume: 0.45,
                pitch: 1.38,
                minInterval: 0.04,
              });
              vfxManager.spawnFloatingText(
                enemy.x,
                enemy.y - 20,
                `-${this.damage}!`,
                '#ffab00',
                16,
              );
              vfxManager.spawnBurst(this.x, this.y, '#ffd54f', 7, 125, 0.22);
            } else {
              audioManager.play('hit', {
                volume: 0.35,
                pitch: 1.15,
                minInterval: 0.04,
              });
              vfxManager.spawnFloatingText(
                enemy.x,
                enemy.y - 18,
                `-${this.damage}`,
                this.damage >= 4 ? '#ffd54f' : '#ffffff',
                this.damage >= 4 ? 14 : 12,
              );
              vfxManager.spawnBurst(this.x, this.y, this.color, 4, 90, 0.18);
            }
            return { x: this.x, y: this.y, color: this.color, isTargetHit: true };
          }
        }
      } else if (this.owner === 'enemy' && player && !player.isDashing) {
        const playerRadius =
          player.radius ??
          Math.min(player.width ?? 22, player.height ?? 22) / 2;
        const dist = Math.hypot(player.x - this.x, player.y - this.y);
        if (dist < this.radius + playerRadius) {
          this.active = false;
          if (typeof player.takeDamage === 'function') {
            player.takeDamage(this.damage);
          } else {
            player.triggerHitFlash?.();
          }
          return {
            x: this.x,
            y: this.y,
            color: this.homing ? '#ff6d00' : '#ff3b3b',
            isTargetHit: true,
          };
        }
      }
    }

    return null;
  }
}

/**
 * Quản lý danh sách đạn đang bay và các hiệu ứng tia lửa va chạm.
 */
export class BulletManager {
  constructor() {
    this.bullets = [];
    this.impacts = [];
  }

  /**
   * Xóa sạch toàn bộ đạn và tia lửa hiện có trên sân.
   */
  clear() {
    this.bullets = [];
    this.impacts = [];
  }

  /**
   * Sinh một viên đạn mới tại tọa độ (x, y) bay theo góc angle.
   * @param {number} x
   * @param {number} y
   * @param {number} angle
   * @param {number} speed
   * @param {number} damage
   * @param {number} radius
   * @param {string} color
   * @param {'player' | 'enemy'} [owner='player']
   * @param {{ homing?: boolean, turnSpeed?: number, homingDuration?: number, bouncesLeft?: number, isCrit?: boolean }} [options={}]
   */
  spawn(x, y, angle, speed, damage, radius, color, owner = 'player', options = {}) {
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;
    this.bullets.push(
      new Bullet(x, y, vx, vy, radius, damage, color, owner, {
        ...options,
        speed,
      }),
    );
  }

  /**
   * Cập nhật toàn bộ đạn/hiệu ứng và dọn bỏ các phần tử không còn active.
   * @param {number} dt
   * @param {import('./map.js').DungeonMap} map
   * @param {Array<object>} [enemies=[]]
   * @param {object | null} [player=null]
   * @param {{ onCrateBreak?: (x: number, y: number) => void, onTntExplode?: (x: number, y: number, map: object) => void }} [mapCallbacks={}]
   */
  update(dt, map, enemies = [], player = null, mapCallbacks = {}) {
    for (const bullet of this.bullets) {
      const impact = bullet.update(dt, map, enemies, player, mapCallbacks);
      if (impact) {
        this.#spawnImpact(impact.x, impact.y, impact.color, impact.isTargetHit);
      }
    }

    if (dt > 0) {
      for (const impact of this.impacts) {
        impact.timer -= dt;
        for (const spark of impact.sparks) {
          spark.x += spark.vx * dt;
          spark.y += spark.vy * dt;
        }
        if (impact.timer <= 0) {
          impact.active = false;
        }
      }
    }

    this.bullets = this.bullets.filter((bullet) => bullet.active);
    this.impacts = this.impacts.filter((impact) => impact.active);
  }

  /**
   * Vẽ đạn sắc nét (phân biệt rõ đạn người chơi và đạn đỏ của quái) cùng hiệu ứng tia lửa va chạm.
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    ctx.save();

    for (const bullet of this.bullets) {
      if (bullet.owner === 'enemy' && bullet.homing) {
        // Đạn đuổi: hào quang cam, viền tím đậm #6a1b9a, thân cam rực #ff6d00 và lõi vàng sáng
        ctx.fillStyle = 'rgba(255, 109, 0, 0.28)';
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.radius + 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#6a1b9a';
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.radius + 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ff6d00';
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffee58';
        ctx.beginPath();
        ctx.arc(
          bullet.x,
          bullet.y,
          Math.max(2, bullet.radius * 0.48),
          0,
          Math.PI * 2,
        );
        ctx.fill();
      } else if (bullet.owner === 'enemy') {
        // Đạn phe quái: viền tối, thân đỏ tươi và lõi trắng sáng kiểu Soul Knight
        ctx.fillStyle = '#2b0909';
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.radius + 1.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = bullet.color || '#ff3b3b';
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ff8a80';
        ctx.beginPath();
        ctx.arc(
          bullet.x,
          bullet.y,
          Math.max(2, bullet.radius * 0.65),
          0,
          Math.PI * 2,
        );
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(
          bullet.x,
          bullet.y,
          Math.max(1.5, bullet.radius * 0.4),
          0,
          Math.PI * 2,
        );
        ctx.fill();
      } else {
        // Đạn phe người chơi: sáng rực ánh vàng nếu là đạn Chí mạng (Crit)
        const drawRadius = bullet.isCrit ? bullet.radius + 1 : bullet.radius;

        if (bullet.isCrit) {
          ctx.fillStyle = 'rgba(255, 213, 79, 0.35)';
          ctx.beginPath();
          ctx.arc(bullet.x, bullet.y, drawRadius + 3, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = bullet.isCrit ? '#ffd54f' : '#141824';
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, drawRadius + 1.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = bullet.color;
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, drawRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(
          bullet.x - 0.5,
          bullet.y - 0.5,
          Math.max(1.5, drawRadius * 0.4),
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }

    for (const impact of this.impacts) {
      const alpha = Math.max(0, impact.timer / impact.duration);
      const progress = 1 - alpha;

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = impact.isTargetHit ? '#ffffff' : impact.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(impact.x, impact.y, 3 + progress * 9, 0, Math.PI * 2);
      ctx.stroke();

      for (const spark of impact.sparks) {
        ctx.fillStyle = spark.core ? '#ffffff' : impact.color;
        ctx.fillRect(Math.round(spark.x) - 1, Math.round(spark.y) - 1, 2, 2);
      }
    }

    ctx.restore();
  }

  #spawnImpact(x, y, color, isTargetHit) {
    const duration = 0.18;
    const sparkCount = 5;
    const sparks = [];

    for (let i = 0; i < sparkCount; i++) {
      const angle = (Math.PI * 2 * i) / sparkCount + (Math.random() - 0.5) * 0.4;
      const speed = 45 + Math.random() * 45;
      sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        core: i % 2 === 0,
      });
    }

    this.impacts.push({
      x,
      y,
      color,
      isTargetHit,
      duration,
      timer: duration,
      sparks,
      active: true,
    });
  }
}

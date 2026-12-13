// Quản lý nhân vật người chơi: di chuyển 8 hướng, lướt né (dash), HP, giáp (shield) và năng lượng.

import { WeaponSystem, drawPixelWeapon } from './weapon.js';
import { getHeroById } from './heroes.js';
import { assets } from './assets.js';
import { audioManager } from './audio.js';
import { vfxManager } from './vfx.js';

const MOVEMENT_CODES = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

const ARROW_CODES = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

/**
 * Đại diện cho nhân vật người chơi với cơ chế di chuyển 8 hướng, trượt tường, giáp tự hồi và lướt né.
 */
export class Player {
  #aimAngle = 0;

  /**
   * @param {number} [x=480] Tọa độ tâm theo trục X (mặc định chính giữa canvas 960px).
   * @param {number} [y=288] Tọa độ tâm theo trục Y (mặc định chính giữa canvas 576px).
   * @param {HTMLCanvasElement | null} [canvas=null] Canvas để lắng nghe chuột bắn và cuộn đổi súng.
   * @param {import('./buff.js').BuffManager | null} [buffManager=null]
   */
  constructor(x = 960 / 2, y = 576 / 2, canvas = null, buffManager = null) {
    this.x = x;
    this.y = y;
    this.canvas = canvas;
    this.buffManager = buffManager;
    this.hero = getHeroById('knight');

    // Hitbox nhỏ hơn ô gạch 32px để dễ lách qua khe hở giữa các cột/thùng
    this.width = 22;
    this.height = 22;
    this.baseSpeed = this.hero.speed;
    this.speed = this.baseSpeed;

    // Chỉ số cơ bản theo Anh hùng đang chọn
    this.maxHp = this.hero.maxHp;
    this.hp = this.maxHp;
    this.maxShield = this.hero.maxShield;
    this.shield = this.maxShield;
    this.maxEnergy = this.hero.maxEnergy;
    this.energy = this.maxEnergy;
    this.gold = 0;

    this.facingX = 1;
    this.aimAngle = 0;
    this.keys = new Set();
    this.isFiring = false;

    // Bộ đếm sát thương, bất tử ngắn và tự hồi giáp sau 4 giây
    this.hitFlashTimer = 0;
    this.invulnerableTimer = 0;
    this.shieldRegenDelay = 0;
    this.shieldRegenTick = 0;
    this.shieldRegenFlash = 0;

    // Kỹ năng chủ động theo Anh hùng (phím Space)
    this.skillCooldown = 0;
    this.skillMaxCooldown = this.hero.skill.cooldown;
    this.dualWieldTimer = 0;
    this.dualWieldDuration = this.hero.skill.duration || 4.5;
    this.guaranteedCritTimer = 0;
    this.skillRequested = false;

    // Kỹ năng Lướt (Dành cho Rogue - Lộn Nhào)
    this.isDashing = false;
    this.dashTimer = 0;
    this.dashDuration = 0.18;
    this.dashSpeed = 580;
    this.dashCooldown = 0;
    this.dashMaxCooldown = 1.5;
    this.dashDirX = 0;
    this.dashDirY = 0;
    this.dashTrail = [];

    // Hoạt ảnh Pixel Art (idle / run 4 khung hình)
    this.animTimer = 0;
    this.animFrame = 0;
    this.isMoving = false;

    this.inputEnabled = true;
    this.weaponSystem = new WeaponSystem();
    this.weaponSystem.resetWeapons(this.hero.startWeapons);

    this.#bindInputEvents();
  }

  /** @returns {number} */
  get aimAngle() {
    return this.#aimAngle;
  }

  /**
   * Cập nhật góc ngắm và tự động xoay hướng nhìn nhân vật theo hướng chĩa súng.
   * @param {number} angle
   */
  set aimAngle(angle) {
    this.#aimAngle = angle;
    this.facingX = Math.cos(angle) >= 0 ? 1 : -1;
  }

  /**
   * Đổi Anh hùng hiện tại và nạp lại toàn bộ chỉ số gốc + vũ khí khởi đầu của Anh hùng đó.
   * @param {string} heroId
   * @returns {object}
   */
  setHero(heroId) {
    this.hero = getHeroById(heroId);
    this.resetStats();
    this.weaponSystem.resetWeapons(this.hero.startWeapons);
    return this.hero;
  }

  /**
   * Gắn BuffManager cho người chơi.
   * @param {import('./buff.js').BuffManager | null} buffManager
   */
  setBuffManager(buffManager) {
    this.buffManager = buffManager;
  }

  /**
   * Kiểm tra người chơi có đang sở hữu Buff có mã id hay không.
   * @param {string} id
   * @returns {boolean}
   */
  hasBuff(id) {
    return Boolean(this.buffManager && this.buffManager.hasBuff(id));
  }

  /**
   * Tốc độ di chuyển thực tế sau khi tính Buff 'swift_dash'.
   * @returns {number}
   */
  getMoveSpeed() {
    const base = this.baseSpeed ?? this.speed;
    return this.hasBuff('swift_dash') ? base * 1.15 : base;
  }

  /**
   * Thời gian hồi chiêu Kỹ năng [Space] tối đa sau khi tính Buff 'swift_dash'.
   * @returns {number}
   */
  getSkillMaxCooldown() {
    return this.hasBuff('swift_dash')
      ? this.skillMaxCooldown * 0.7
      : this.skillMaxCooldown;
  }

  /**
   * Thời gian hồi chiêu Lướt tối đa (alias tương thích ngược tới getSkillMaxCooldown).
   * @returns {number}
   */
  getDashMaxCooldown() {
    return this.getSkillMaxCooldown();
  }

  /**
   * Thời gian chờ tự hồi Giáp sau khi tính Buff 'fast_shield'.
   * @returns {number}
   */
  getShieldRegenDelayMax() {
    return this.hasBuff('fast_shield') ? 2.5 : 4.0;
  }

  /**
   * Kích hoạt nhấp nháy báo hiệu nhân vật vừa bị quái chạm hoặc trúng đạn.
   */
  triggerHitFlash() {
    this.hitFlashTimer = 0.18;
  }

  /**
   * Nhận sát thương chuẩn Soul Knight: trừ Giáp trước, phần dư trừ vào Máu.
   * @param {number} [amount=1]
   * @returns {boolean} True nếu sát thương được áp dụng.
   */
  takeDamage(amount = 1) {
    if (
      this.isDashing ||
      this.invulnerableTimer > 0 ||
      this.hp <= 0 ||
      amount <= 0
    ) {
      return false;
    }

    const hadShield = this.shield > 0;
    const prevHp = this.hp;
    const hasBlueShield = this.hasBuff('blue_shield');
    let blockedOverflow = false;

    if (this.shield >= amount) {
      this.shield -= amount;
    } else if (hadShield && hasBlueShield) {
      this.shield = 0;
      blockedOverflow = true;
    } else {
      const overflow = amount - this.shield;
      this.shield = 0;
      this.hp = Math.max(0, this.hp - overflow);
    }

    if (hadShield && this.shield === 0) {
      audioManager.play('hurt', { volume: 0.65, pitch: 0.72 });
      vfxManager.addShake(7, 0.22);
      vfxManager.spawnBurst(this.x, this.y, '#81d4fa', 14, 170, 0.4);
      vfxManager.spawnFloatingText(
        this.x,
        this.y - 24,
        blockedOverflow ? 'CHẶN SÁT THƯƠNG!' : 'VỠ GIÁP!',
        blockedOverflow ? '#64b5f6' : '#81d4fa',
        13,
      );
      vfxManager.triggerDamageFlash('rgba(129, 212, 250, 0.35)', 0.25);
    } else if (this.hp < prevHp) {
      audioManager.play('hurt', { volume: 0.45, pitch: 1.0 });
      vfxManager.addShake(6, 0.18);
      vfxManager.spawnFloatingText(
        this.x,
        this.y - 22,
        `-${amount}`,
        '#ef5350',
        14,
      );
      vfxManager.triggerDamageFlash('rgba(239, 83, 80, 0.42)', 0.25);
    } else {
      audioManager.play('hurt', { volume: 0.45, pitch: 1.0 });
      vfxManager.addShake(3, 0.1);
    }

    this.invulnerableTimer =
      hadShield && this.shield === 0 && hasBlueShield ? 0.8 : 0.6;
    this.hitFlashTimer = 0.18;
    this.shieldRegenDelay = this.getShieldRegenDelayMax();
    this.shieldRegenTick = 0;
    return true;
  }

  /**
   * Cộng thêm năng lượng cho người chơi (nhặt từ Ngọc năng lượng), không vượt quá maxEnergy.
   * @param {number} amount
   */
  addEnergy(amount) {
    if (amount <= 0) {
      return;
    }
    this.energy = Math.min(this.maxEnergy, this.energy + amount);
  }

  /**
   * Cộng thêm Xu vàng cho người chơi.
   * @param {number} amount
   */
  addGold(amount) {
    if (amount <= 0) {
      return;
    }
    this.gold += amount;
  }

  /**
   * Tiêu hao Xu vàng nếu đủ số dư.
   * @param {number} amount
   * @returns {boolean} True nếu đủ xu và đã trừ thành công.
   */
  spendGold(amount) {
    if (amount <= 0 || this.gold < amount) {
      return false;
    }
    this.gold -= amount;
    return true;
  }

  /**
   * Hồi máu cho người chơi (không vượt quá maxHp) và trả về lượng máu thực tế đã hồi.
   * @param {number} amount
   * @returns {number}
   */
  heal(amount) {
    if (amount <= 0 || this.hp <= 0 || this.hp >= this.maxHp) {
      return 0;
    }
    const prevHp = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    return this.hp - prevHp;
  }

  /**
   * Khôi phục toàn bộ chỉ số theo Anh hùng đang chọn và đặt lại các bộ đếm về trạng thái ban đầu.
   */
  resetStats() {
    const hero = this.hero ?? getHeroById('knight');
    this.maxHp = hero.maxHp;
    this.hp = this.maxHp;
    this.maxShield = hero.maxShield;
    this.shield = this.maxShield;
    this.maxEnergy = hero.maxEnergy;
    this.energy = this.maxEnergy;
    this.baseSpeed = hero.speed;
    this.speed = hero.speed;
    this.skillMaxCooldown = hero.skill.cooldown;
    this.dualWieldDuration = hero.skill.duration || 4.5;
    this.gold = 0;

    this.hitFlashTimer = 0;
    this.invulnerableTimer = 0;
    this.shieldRegenDelay = 0;
    this.shieldRegenTick = 0;
    this.shieldRegenFlash = 0;

    this.skillCooldown = 0;
    this.dualWieldTimer = 0;
    this.guaranteedCritTimer = 0;
    this.skillRequested = false;

    this.isDashing = false;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashDirX = 0;
    this.dashDirY = 0;
    this.dashTrail = [];

    this.isFiring = false;
    this.animTimer = 0;
    this.animFrame = 0;
    this.isMoving = false;
    this.weaponSystem.cooldown = 0;
    this.weaponSystem.outOfEnergyTimer = 0;
    this.weaponSystem.recoilOffset = 0;
    this.weaponSystem.swingAnimTimer = 0;
  }

  /**
   * Đặt sạch trạng thái mọi phím di chuyển đang nhấn và trạng thái giữ chuột bắn súng.
   */
  resetInputs() {
    this.keys.clear();
    this.isFiring = false;
    this.skillRequested = false;
  }

  /**
   * Kích hoạt kỹ năng chủ động [Space] riêng biệt của từng Anh hùng.
   * @param {Array<object>} [targets=[]]
   * @param {import('./map.js').DungeonMap | null} [map=null]
   * @returns {boolean} True nếu kỹ năng được kích hoạt thành công.
   */
  activateSkill(targets = [], map = null) {
    void map;
    if (this.hp <= 0 || this.skillCooldown > 0 || this.isDashing) {
      return false;
    }

    const skillId = this.hero?.skill?.id ?? 'dual_wield';
    const effectiveCooldown = this.getSkillMaxCooldown();

    if (skillId === 'dual_wield') {
      this.dualWieldTimer = this.hero.skill.duration || 4.5;
      this.skillCooldown = effectiveCooldown;
      vfxManager.spawnBurst(this.x, this.y, '#ffb74d', 14, 150, 0.35);
      vfxManager.spawnFloatingText(
        this.x,
        this.y - 26,
        'SONG THỦ!',
        '#ffd54f',
        15,
      );
      vfxManager.addShake(3.5, 0.14);
      audioManager.play('chest', { volume: 0.48, pitch: 1.25, minInterval: 0 });
      return true;
    }

    if (skillId === 'dash') {
      this.#startDash();
      this.skillCooldown = effectiveCooldown;
      this.dashCooldown = effectiveCooldown;
      this.guaranteedCritTimer = 1.8;
      return true;
    }

    if (skillId === 'chain_lightning') {
      const aliveTargets = Array.isArray(targets)
        ? targets.filter((t) => t && t.active !== false)
        : [];
      const hitList = [];
      const hitSet = new Set();

      // Mục tiêu đầu tiên trong bán kính 300px quanh Pháp Sư
      let anchorX = this.x;
      let anchorY = this.y;
      let maxJumpDist = 300;

      for (let jump = 0; jump < 4; jump += 1) {
        let nearest = null;
        let nearestDist = maxJumpDist;
        for (const candidate of aliveTargets) {
          if (hitSet.has(candidate)) {
            continue;
          }
          const d = Math.hypot(candidate.x - anchorX, candidate.y - anchorY);
          if (d <= nearestDist) {
            nearestDist = d;
            nearest = candidate;
          }
        }
        if (!nearest) {
          break;
        }
        hitSet.add(nearest);
        hitList.push(nearest);
        anchorX = nearest.x;
        anchorY = nearest.y;
        maxJumpDist = 220;
      }

      if (hitList.length === 0) {
        vfxManager.spawnFloatingText(
          this.x,
          this.y - 24,
          'Không có mục tiêu!',
          '#b0bec5',
          12,
        );
        return false;
      }

      this.skillCooldown = effectiveCooldown;
      const dmg = this.hasBuff('shotgun_plus') ? 10 : 8;
      const hitPoints = [];

      for (const target of hitList) {
        hitPoints.push({ x: target.x, y: target.y });
        if (typeof target.takeDamage === 'function') {
          target.takeDamage(dmg);
        }
        if (target.active !== false && typeof target.applyStun === 'function') {
          target.applyStun(1.2);
        }
        vfxManager.spawnFloatingText(
          target.x,
          target.y - 20,
          `-${dmg}⚡`,
          '#80d8ff',
          15,
        );
        vfxManager.spawnBurst(target.x, target.y, '#80d8ff', 8, 130, 0.28);
      }

      vfxManager.spawnLightningChain(
        [{ x: this.x, y: this.y }, ...hitPoints],
        '#80d8ff',
        0.3,
      );
      vfxManager.addShake(4.5, 0.16);
      audioManager.play('shotgun', { volume: 0.5, pitch: 1.65, minInterval: 0 });
      return true;
    }

    return false;
  }

  /**
   * Cập nhật vị trí nhân vật, kỹ năng Lướt, tự hồi Giáp và bắn/chém vũ khí.
   * @param {number} dt Thời gian trôi qua giữa hai khung hình (giây).
   * @param {import('./map.js').DungeonMap} map Bản đồ hiện tại.
   * @param {import('./bullet.js').BulletManager | null} [bulletManager=null]
   * @param {Array<object>} [targets=[]] Danh sách quái/Boss hiện còn sống cho vũ khí cận chiến.
   * @param {{ onCrateBreak?: (x: number, y: number) => void, onTntExplode?: (x: number, y: number, map: object) => void }} [mapCallbacks={}]
   */
  update(dt, map, bulletManager = null, targets = [], mapCallbacks = {}) {
    if (dt <= 0) {
      return;
    }

    this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    this.invulnerableTimer = Math.max(0, this.invulnerableTimer - dt);
    this.shieldRegenFlash = Math.max(0, this.shieldRegenFlash - dt);
    this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    this.dashCooldown = this.skillCooldown;
    this.dualWieldTimer = Math.max(0, this.dualWieldTimer - dt);
    this.guaranteedCritTimer = Math.max(0, this.guaranteedCritTimer - dt);

    if (this.skillRequested) {
      this.skillRequested = false;
      this.activateSkill(targets, map);
    }

    // Làm mờ dần và xóa các bóng mờ vệt lướt cũ
    for (const ghost of this.dashTrail) {
      ghost.alpha -= dt * 4.5;
    }
    this.dashTrail = this.dashTrail.filter((ghost) => ghost.alpha > 0);

    if (this.hp <= 0) {
      this.isDashing = false;
      this.isFiring = false;
      return;
    }

    // Tự hồi Giáp: chờ 4.0s sau đòn đánh cuối, sau đó hồi +1 mỗi 1.0s
    if (this.shield < this.maxShield) {
      if (this.shieldRegenDelay > 0) {
        this.shieldRegenDelay = Math.max(0, this.shieldRegenDelay - dt);
      } else {
        this.shieldRegenTick += dt;
        while (this.shieldRegenTick >= 1.0 && this.shield < this.maxShield) {
          this.shield = Math.min(this.maxShield, this.shield + 1);
          this.shieldRegenTick -= 1.0;
          this.shieldRegenFlash = 0.25;
          audioManager.play('pickup', { volume: 0.22, pitch: 1.45 });
          vfxManager.spawnFloatingText(
            this.x,
            this.y - 22,
            '+1 SH',
            '#81d4fa',
            11,
          );
        }
        if (this.shield >= this.maxShield) {
          this.shieldRegenTick = 0;
        }
      }
    } else {
      this.shieldRegenTick = 0;
    }

    if (this.isDashing) {
      const dashDt = Math.min(dt, this.dashTimer);
      this.dashTrail.push({
        x: this.x,
        y: this.y,
        flipX: this.facingX < 0,
        animFrame: this.animFrame,
        isMoving: true,
        alpha: 0.65,
      });

      this.#moveDash(
        this.dashDirX * this.dashSpeed * dashDt,
        this.dashDirY * this.dashSpeed * dashDt,
        map,
      );

      this.isMoving = true;
      this.dashTimer -= dt;
      if (this.dashTimer <= 0) {
        this.dashTimer = 0;
        this.isDashing = false;
      }
    } else {
      this.isMoving = this.#updateNormalMovement(dt, map);
    }

    // Chốt tọa độ trong vùng sàn chơi an toàn (bên trong tường viền)
    this.x = Math.max(44, Math.min(916, this.x));
    this.y = Math.max(44, Math.min(532, this.y));

    // Kiểm tra va chạm Bẫy gai sàn đang trồi (lướt bất tử sẽ vượt qua an toàn)
    if (
      !this.isDashing &&
      this.invulnerableTimer <= 0 &&
      this.hp > 0 &&
      map?.isSpikeActiveAt?.(this.x, this.y + 4)
    ) {
      if (this.takeDamage(1)) {
        vfxManager.spawnFloatingText(
          this.x,
          this.y - 34,
          'BẪY GAI!',
          '#ff8a65',
          11,
        );
      }
    }

    const frameDuration = this.isMoving ? 0.085 : 0.14;
    this.animTimer += dt;
    while (this.animTimer >= frameDuration) {
      this.animTimer -= frameDuration;
      this.animFrame = (this.animFrame + 1) % 4;
    }

    this.weaponSystem.update(dt, this, bulletManager, targets, map, mapCallbacks);
    if (this.isFiring && bulletManager) {
      this.weaponSystem.tryFire(
        this,
        this.#aimAngle,
        bulletManager,
        targets,
        map,
        mapCallbacks,
      );
    }
  }

  /**
   * Vẽ vệt lướt, bóng chân, hoạt ảnh Hiệp sĩ, vũ khí xoay theo hướng ngắm và hiệu ứng trạng thái.
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    this.#drawDashTrail(ctx);

    const drawX = Math.round(this.x);
    const drawY = Math.round(this.y);
    const left = drawX - Math.floor(this.width / 2);
    const top = drawY - Math.floor(this.height / 2);
    const feetY = this.y + this.height / 2 + 3;

    let alpha = 1;
    if (this.isDashing) {
      // Hơi sáng rực và bán trong suốt nhẹ để báo trạng thái bất tử khi lướt
      alpha = 0.85;
    } else if (
      this.invulnerableTimer > 0 &&
      this.hitFlashTimer <= 0 &&
      Math.floor(this.invulnerableTimer * 18) % 2 === 0
    ) {
      alpha = 0.45;
    }

    ctx.save();

    // Hào quang vàng cam nhấp nháy dưới chân Knight khi đang bật Song Thủ
    if (this.dualWieldTimer > 0) {
      const pulse = 0.35 + Math.sin(this.dualWieldTimer * 16) * 0.18;
      ctx.fillStyle = `rgba(255, 183, 77, ${pulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(drawX, this.y + this.height / 2 + 2, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(drawX, this.y + this.height / 2 + 2, 16, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Bóng tròn tối bán trong suốt ngay dưới chân nhân vật
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(drawX, this.y + this.height / 2 + 2, 11, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const framePrefix = this.isMoving
      ? this.hero.spriteRunPrefix
      : this.hero.spriteIdlePrefix;
    const frameImg = assets.getAnimFrame(framePrefix, this.animFrame);

    if (frameImg) {
      assets.drawSprite(ctx, frameImg, this.x, feetY, 2, {
        flipX: this.facingX < 0,
        alpha,
        flashWhite: this.hitFlashTimer > 0,
      });
    } else {
      // Dự phòng hình khối cũ nếu chưa có sprite
      ctx.globalAlpha = alpha;
      const crestX = this.facingX > 0 ? left + 5 : left + 9;
      ctx.fillStyle = this.isDashing ? '#80d8ff' : '#ff5252';
      ctx.fillRect(crestX, top - 2, 8, 3);

      ctx.fillStyle = this.hitFlashTimer > 0 ? '#7f1d1d' : '#142433';
      ctx.fillRect(left, top, this.width, this.height);

      if (this.hitFlashTimer > 0) {
        ctx.fillStyle = this.hitFlashTimer > 0.09 ? '#ffffff' : '#ffcdd2';
        ctx.fillRect(left + 2, top + 2, this.width - 4, this.height - 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(left + 3, top + 2, this.width - 6, 3);
        ctx.fillStyle = '#ff8a80';
        ctx.fillRect(left + 2, top + 14, this.width - 4, 6);
      } else if (this.isDashing) {
        ctx.fillStyle = '#80d8ff';
        ctx.fillRect(left + 2, top + 2, this.width - 4, this.height - 4);
        ctx.fillStyle = '#e1f5fe';
        ctx.fillRect(left + 3, top + 2, this.width - 6, 4);
        ctx.fillStyle = '#29b6f6';
        ctx.fillRect(left + 2, top + 14, this.width - 4, 6);
      } else {
        ctx.fillStyle = '#4fc3f7';
        ctx.fillRect(left + 2, top + 2, this.width - 4, this.height - 4);
        ctx.fillStyle = '#b3e5fc';
        ctx.fillRect(left + 3, top + 2, this.width - 6, 3);
        ctx.fillStyle = '#2980b9';
        ctx.fillRect(left + 2, top + 14, this.width - 4, 6);
      }

      const visorX = this.facingX > 0 ? left + 7 : left + 3;
      ctx.fillStyle = '#1a2634';
      ctx.fillRect(visorX, top + 6, 12, 6);

      const eyeOffset = this.facingX > 0 ? 2 : 0;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(visorX + 2 + eyeOffset, top + 8, 2, 3);
      ctx.fillRect(visorX + 6 + eyeOffset, top + 8, 2, 3);
    }

    ctx.globalAlpha = alpha;
    this.#drawWeapon(ctx, drawX, drawY);

    if (this.guaranteedCritTimer > 0) {
      const blink = Math.floor(this.guaranteedCritTimer * 14) % 2 === 0;
      const sx = Math.round(drawX + this.facingX * 10);
      const sy = Math.round(drawY - 16);
      ctx.fillStyle = blink ? '#ffab00' : '#ffd54f';
      ctx.fillRect(sx - 4, sy - 1, 8, 2);
      ctx.fillRect(sx - 1, sy - 4, 2, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - 1, sy - 1, 2, 2);
    }

    ctx.restore();

    this.weaponSystem.drawSlashes(ctx, this);

    if (this.shieldRegenFlash > 0) {
      this.#drawShieldRegenRing(ctx, drawX, drawY);
    }

    if (this.weaponSystem.outOfEnergyTimer > 0) {
      this.#drawOutOfEnergyWarning(ctx, drawX, frameImg ? drawY - 26 : top);
    }
  }

  #drawDashTrail(ctx) {
    if (this.dashTrail.length === 0) {
      return;
    }

    for (const ghost of this.dashTrail) {
      const ghostPrefix = ghost.isMoving
        ? this.hero.spriteRunPrefix
        : this.hero.spriteIdlePrefix;
      const ghostImg = assets.getAnimFrame(ghostPrefix, ghost.animFrame ?? 0);

      if (ghostImg) {
        assets.drawSprite(
          ctx,
          ghostImg,
          ghost.x,
          ghost.y + this.height / 2 + 3,
          2,
          {
            flipX: Boolean(ghost.flipX),
            alpha: Math.max(0, ghost.alpha),
            tintColor: '#4dd0e1',
          },
        );
      } else {
        const gx = Math.round(ghost.x);
        const gy = Math.round(ghost.y);
        const gLeft = gx - Math.floor(this.width / 2);
        const gTop = gy - Math.floor(this.height / 2);

        ctx.save();
        ctx.globalAlpha = Math.max(0, ghost.alpha);
        ctx.fillStyle = '#4fc3f7';
        ctx.fillRect(gLeft + 1, gTop + 1, this.width - 2, this.height - 2);
        ctx.fillStyle = '#b3e5fc';
        ctx.fillRect(gLeft + 3, gTop + 2, this.width - 6, 4);
        ctx.restore();
      }
    }
  }

  #drawShieldRegenRing(ctx, drawX, drawY) {
    const progress = 1 - this.shieldRegenFlash / 0.25;
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.shieldRegenFlash / 0.25);
    ctx.strokeStyle = '#81d4fa';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(drawX, drawY, 15 + progress * 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  #drawWeapon(ctx, drawX, drawY) {
    const weapon = this.weaponSystem.getCurrentWeapon();
    const handX = drawX + Math.cos(this.#aimAngle) * 3;
    const handY = drawY + 4 + Math.sin(this.#aimAngle) * 2;
    const offsets = this.dualWieldTimer > 0 ? [-7, 7] : [0];
    const perpX = -Math.sin(this.#aimAngle);
    const perpY = Math.cos(this.#aimAngle);

    for (const offset of offsets) {
      ctx.save();
      ctx.translate(handX + perpX * offset, handY + perpY * offset);
      ctx.rotate(this.#aimAngle);
      if (Math.cos(this.#aimAngle) < 0) {
        ctx.scale(1, -1);
      }

      if (weapon?.type === 'melee') {
        const swingTimer = this.weaponSystem.swingAnimTimer ?? 0;
        const swingDuration = this.weaponSystem.swingAnimDuration || 0.16;
        const activeDir = -(this.weaponSystem.swingDir || 1);
        if (swingTimer > 0) {
          const progress =
            1 - Math.max(0, Math.min(1, swingTimer / swingDuration));
          const eased = 1 - (1 - progress) * (1 - progress);
          const sweepAngle = (-0.95 + eased * 1.9) * activeDir;
          ctx.rotate(sweepAngle);
        } else {
          // Tư thế thủ hơi nghiêng nhẹ trước khi vung kiếm/búa
          ctx.rotate(-0.35 * (this.weaponSystem.swingDir || 1));
        }
      } else {
        const recoilOffset = this.weaponSystem.recoilOffset ?? 0;
        if (recoilOffset > 0) {
          ctx.translate(-recoilOffset, 0);
        }
      }

      drawPixelWeapon(ctx, weapon, assets);
      ctx.restore();
    }
  }

  #drawOutOfEnergyWarning(ctx, drawX, top) {
    ctx.save();
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.fillText('Hết năng lượng!', drawX + 1, top - 5);
    ctx.fillStyle = '#ff8a80';
    ctx.fillText('Hết năng lượng!', drawX, top - 6);
    ctx.restore();
  }

  #bindInputEvents() {
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', (e) => {
        if (!this.inputEnabled) {
          return;
        }
        if (ARROW_CODES.has(e.code)) {
          e.preventDefault();
        }
        if (MOVEMENT_CODES.has(e.code)) {
          this.keys.add(e.code);
        }
        if (e.code === 'Space') {
          e.preventDefault();
          if (!e.repeat && this.hp > 0) {
            this.skillRequested = true;
          }
        }
        if (e.code === 'KeyQ' && !e.repeat && this.hp > 0) {
          this.weaponSystem.switchWeapon();
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.code);
      });

      window.addEventListener('mouseup', (e) => {
        if (e.button === 0) {
          this.isFiring = false;
        }
      });

      // Xóa trạng thái phím và ngừng bắn khi mất tiêu điểm cửa sổ
      window.addEventListener('blur', () => {
        this.keys.clear();
        this.isFiring = false;
      });
    }

    if (this.canvas && typeof this.canvas.addEventListener === 'function') {
      this.canvas.addEventListener('mousedown', (e) => {
        if (this.inputEnabled && e.button === 0 && this.hp > 0) {
          this.isFiring = true;
        }
      });

      this.canvas.addEventListener('mouseup', (e) => {
        if (e.button === 0) {
          this.isFiring = false;
        }
      });

      this.canvas.addEventListener(
        'wheel',
        (e) => {
          e.preventDefault();
          if (this.inputEnabled && this.hp > 0) {
            this.weaponSystem.switchWeapon();
          }
        },
        { passive: false },
      );
    }
  }

  #startDash() {
    let dirX = 0;
    let dirY = 0;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) {
      dirX -= 1;
    }
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) {
      dirX += 1;
    }
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) {
      dirY -= 1;
    }
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
      dirY += 1;
    }

    if (dirX !== 0 || dirY !== 0) {
      const length = Math.hypot(dirX, dirY);
      this.dashDirX = dirX / length;
      this.dashDirY = dirY / length;
    } else {
      this.dashDirX = Math.cos(this.#aimAngle);
      this.dashDirY = Math.sin(this.#aimAngle);
    }

    this.isDashing = true;
    this.dashTimer = this.dashDuration;
    this.dashCooldown = this.getDashMaxCooldown();
    audioManager.play('dash', { volume: 0.45 });
    vfxManager.spawnBurst(this.x, this.y + 10, '#cfd8dc', 6, 85, 0.25);
    this.dashTrail.push({
      x: this.x,
      y: this.y,
      flipX: this.facingX < 0,
      animFrame: this.animFrame,
      isMoving: true,
      alpha: 0.65,
    });
  }

  #updateNormalMovement(dt, map) {
    let dx = 0;
    let dy = 0;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) {
      dx -= 1;
    }
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) {
      dx += 1;
    }
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) {
      dy -= 1;
    }
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
      dy += 1;
    }

    if (dx === 0 && dy === 0) {
      return false;
    }

    // Chuẩn hóa vector khi đi chéo để tốc độ không vượt quá tốc độ đi thẳng
    if (dx !== 0 && dy !== 0) {
      const length = Math.hypot(dx, dy);
      dx /= length;
      dy /= length;
    }

    const moveSpeed = this.getMoveSpeed();
    const stepX = dx * moveSpeed * dt;
    const stepY = dy * moveSpeed * dt;

    if (stepX !== 0) {
      this.#moveAxis('x', stepX, map);
    }
    if (stepY !== 0) {
      this.#moveAxis('y', stepY, map);
    }
    return true;
  }

  #moveDash(totalDx, totalDy, map) {
    // Chia nhỏ bước lướt (tối đa 10px mỗi bước) để tuyệt đối không xuyên tường/cột đá
    const distance = Math.hypot(totalDx, totalDy);
    const steps = Math.max(1, Math.ceil(distance / 10));
    const stepX = totalDx / steps;
    const stepY = totalDy / steps;

    for (let i = 0; i < steps; i++) {
      if (stepX !== 0) {
        this.#moveAxis('x', stepX, map);
      }
      if (stepY !== 0) {
        this.#moveAxis('y', stepY, map);
      }
    }
  }

  #moveAxis(axis, delta, map) {
    const isX = axis === 'x';
    const half = (isX ? this.width : this.height) / 2;
    const newPos = this[axis] + delta;
    const testX = isX ? newPos : this.x;
    const testY = isX ? this.y : newPos;

    if (!this.#collidesAt(testX, testY, map)) {
      this[axis] = newPos;
      return;
    }

    // Áp sát mép ô cứng để trượt tường mượt và không bị hở khe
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
    if (!this.#collidesAt(snapX, snapY, map)) {
      this[axis] = snappedPos;
    }
  }

  #collidesAt(cx, cy, map) {
    const halfW = this.width / 2;
    const halfH = this.height / 2;
    // Thu hẹp 0.001px ở cạnh phải/dưới để hitbox áp sát mép ô không kích hoạt va chạm giả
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
}

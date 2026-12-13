// Quản lý vật phẩm rơi từ quái (Ngọc năng lượng), Rương vũ khí và Cổng dịch chuyển sang phòng tiếp theo.

import { WEAPONS, RARITY_CONFIG, drawPixelWeapon } from './weapon.js';
import { assets } from './assets.js';
import { audioManager } from './audio.js';
import { vfxManager } from './vfx.js';

const ROOM_INNER_MIN_X = 38;
const ROOM_INNER_MAX_X = 960 - 38;
const ROOM_INNER_MIN_Y = 38;
const ROOM_INNER_MAX_Y = 576 - 38;

/**
 * Vẽ hộp gợi ý phím tương tác [E] nổi phía trên vật thể.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {string} text
 * @param {string} [borderColor='#ffd54f']
 * @param {string} [textColor='#fffde7']
 */
function drawPromptBadge(
  ctx,
  x,
  y,
  text,
  borderColor = '#ffd54f',
  textColor = '#fffde7',
) {
  ctx.save();
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const textWidth = ctx.measureText
    ? ctx.measureText(text).width
    : text.length * 6.5;
  const width = Math.ceil(textWidth) + 14;
  const height = 20;
  const bx = Math.round(x - width / 2);
  const by = Math.round(y - height / 2);

  ctx.fillStyle = 'rgba(12, 14, 22, 0.88)';
  ctx.fillRect(bx, by, width, height);

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1;
  ctx.strokeRect(bx + 0.5, by + 0.5, width - 1, height - 1);

  ctx.fillStyle = textColor;
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

/**
 * Vẽ vũ khí đang trưng bày phía trên Rương đã mở bằng drawPixelWeapon kèm vầng hào quang phẩm chất.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 * @param {object} weapon
 * @param {number} [floatTime=0]
 */
function drawFloatingWeaponIcon(ctx, cx, cy, weapon, floatTime = 0) {
  const rarityInfo = RARITY_CONFIG[weapon?.rarity] ?? RARITY_CONFIG.common;
  const pulse = 1 + Math.sin(floatTime * 5) * 0.14;

  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));

  // Hào quang phát sáng bồng bềnh theo màu phẩm chất của vũ khí
  ctx.fillStyle = rarityInfo.glow;
  ctx.beginPath();
  ctx.arc(0, 0, 17 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = rarityInfo.color;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 15 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Căn giữa ngang vũ khí dựa theo chiều dài nòng/lưỡi
  const centerOffset = weapon.type === 'melee' ? -15 : -10;
  ctx.translate(centerOffset, 0);
  drawPixelWeapon(ctx, weapon, assets);

  ctx.restore();
}

/**
 * Ngọc năng lượng xanh dương rơi ra khi quái bị tiêu diệt, tự hút vào người chơi khi lại gần.
 */
export class EnergyOrb {
  /**
   * @param {number} x
   * @param {number} y
   */
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.energyValue = 8;
    this.active = true;
    this.magnetRange = 120;
    this.pickupRange = 20;
    this.scatterTimer = 0.25;
    this.pulsePhase = Math.random() * Math.PI * 2;

    const angle = Math.random() * Math.PI * 2;
    const speed = 70 + Math.random() * 70;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
  }

  /**
   * Cập nhật hiệu ứng văng, lực hút về phía player và kiểm tra nhặt ngọc.
   * @param {number} dt
   * @param {object} player
   * @returns {boolean} True nếu ngọc vừa được nhặt ở frame này.
   */
  update(dt, player) {
    if (!this.active || dt <= 0) {
      return false;
    }

    this.pulsePhase += dt * 7;

    if (this.scatterTimer > 0) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      const damping = Math.exp(-10 * dt);
      this.vx *= damping;
      this.vy *= damping;
      this.scatterTimer = Math.max(0, this.scatterTimer - dt);
      if (this.scatterTimer <= 0) {
        this.vx = 0;
        this.vy = 0;
      }
      this.x = Math.max(ROOM_INNER_MIN_X, Math.min(ROOM_INNER_MAX_X, this.x));
      this.y = Math.max(ROOM_INNER_MIN_Y, Math.min(ROOM_INNER_MAX_Y, this.y));
    }

    if (player && player.hp > 0) {
      const hasMagnet = Boolean(
        player.buffManager && player.buffManager.hasBuff('magnet_energy'),
      );
      const effectiveMagnetRange = hasMagnet
        ? this.magnetRange * 2
        : this.magnetRange;
      const energyGain = hasMagnet
        ? this.energyValue + 4
        : this.energyValue;

      const dx = player.x - this.x;
      const dy = player.y - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist < this.pickupRange) {
        if (typeof player.addEnergy === 'function') {
          player.addEnergy(energyGain);
        } else {
          player.energy = Math.min(
            player.maxEnergy ?? 100,
            (player.energy ?? 0) + energyGain,
          );
        }
        this.active = false;
        audioManager.play('pickup', { volume: 0.35, pitch: 1.1, minInterval: 0.04 });
        vfxManager.spawnFloatingText(
          player.x,
          player.y - 20,
          `+${energyGain} EN`,
          '#4fc3f7',
          11,
        );
        return true;
      }

      if (dist < effectiveMagnetRange && dist > 0.0001) {
        const pullSpeed = 200 + (1 - dist / effectiveMagnetRange) * 260;
        this.x += (dx / dist) * pullSpeed * dt;
        this.y += (dy / dist) * pullSpeed * dt;
      }
    }

    return false;
  }

  /**
   * Vẽ viên ngọc hình thoi xanh lam sáng (#29b6f6) có lõi trắng và nhấp nháy nhẹ.
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    if (!this.active) {
      return;
    }

    const pulse = 0.8 + Math.sin(this.pulsePhase) * 0.2;
    const drawX = Math.round(this.x);
    const drawY = Math.round(this.y);
    const radius = 5 + Math.sin(this.pulsePhase) * 0.6;

    ctx.save();

    // Quầng sáng xanh lam mờ xung quanh ngọc
    ctx.globalAlpha = 0.25 * pulse;
    ctx.fillStyle = '#29b6f6';
    ctx.beginPath();
    ctx.arc(drawX, drawY, radius + 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Viên ngọc hình thoi viền tối + thân #29b6f6
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0d2638';
    ctx.beginPath();
    ctx.moveTo(drawX, drawY - radius - 1.5);
    ctx.lineTo(drawX + radius + 1.5, drawY);
    ctx.lineTo(drawX, drawY + radius + 1.5);
    ctx.lineTo(drawX - radius - 1.5, drawY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#29b6f6';
    ctx.beginPath();
    ctx.moveTo(drawX, drawY - radius);
    ctx.lineTo(drawX + radius, drawY);
    ctx.lineTo(drawX, drawY + radius);
    ctx.lineTo(drawX - radius, drawY);
    ctx.closePath();
    ctx.fill();

    // Lõi trắng nhấp nháy nhẹ
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(drawX, drawY - 2.5);
    ctx.lineTo(drawX + 2.5, drawY);
    ctx.lineTo(drawX, drawY + 2.5);
    ctx.lineTo(drawX - 2.5, drawY);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}

/**
 * Rương vũ khí xuất hiện ở giữa phòng sau khi dọn sạch phòng 1-1, 1-2, 1-3.
 */
export class WeaponChest {
  /**
   * @param {number} [x=480]
   * @param {number} [y=288]
   * @param {number} [roomIndex=0]
   */
  constructor(x = 480, y = 288, roomIndex = 0) {
    this.x = x;
    this.y = y;
    this.roomIndex = roomIndex;
    this.state = 'closed';
    this.weapon = null;
    this.interactRadius = 60;
    this.floatTime = 0;
  }

  /**
   * Kiểm tra người chơi có đứng trong phạm vi tương tác với rương (< 60px).
   * @param {{ x: number, y: number } | null} player
   * @returns {boolean}
   */
  isPlayerInRange(player) {
    return Boolean(
      player && Math.hypot(player.x - this.x, player.y - this.y) < this.interactRadius,
    );
  }

  /**
   * Mở rương để sinh vũ khí mới hoặc đổi vũ khí đang trưng bày với ô súng hiện tại của người chơi.
   * @param {object} player
   * @returns {{ type: string, weapon: object, previousWeapon?: object | null, message: string } | null}
   */
  interact(player) {
    if (!player || !player.weaponSystem) {
      return null;
    }

    if (this.state === 'closed') {
      const candidates = [
        WEAPONS.knight_sword,
        WEAPONS.smg,
        WEAPONS.staff,
        WEAPONS.war_hammer,
        WEAPONS.flame_blade,
      ];
      const unowned = candidates.filter(
        (weapon) => !player.weaponSystem.hasWeapon(weapon.id),
      );
      const pool = unowned.length > 0 ? unowned : candidates;
      this.weapon = this.#pickWeightedWeapon(pool);
      this.state = 'opened';
      audioManager.play('chest', { volume: 0.5, pitch: 1.0 });

      const rarityInfo = RARITY_CONFIG[this.weapon.rarity] ?? RARITY_CONFIG.common;
      return {
        type: 'chest_open',
        weapon: this.weapon,
        message: `Mở rương: ${this.weapon.name} [${rarityInfo.label} • ${this.weapon.energyCost} EN]!`,
      };
    }

    if (this.state === 'opened' && this.weapon) {
      const equippedWeapon = this.weapon;
      const oldWeapon = player.weaponSystem.swapCurrentWeapon(equippedWeapon);
      this.weapon = oldWeapon;
      audioManager.play('chest', { volume: 0.5, pitch: 1.0 });

      const rarityInfo =
        RARITY_CONFIG[equippedWeapon.rarity] ?? RARITY_CONFIG.common;
      return {
        type: 'weapon_swap',
        weapon: equippedWeapon,
        previousWeapon: oldWeapon,
        message: `Đã trang bị: ${equippedWeapon.name} [${rarityInfo.label}]!`,
      };
    }

    return null;
  }

  /**
   * @param {number} dt
   */
  update(dt) {
    if (dt > 0) {
      this.floatTime += dt;
    }
  }

  /**
   * Vẽ rương (đóng hoặc đã mở kèm vũ khí nổi bên trên) và nhãn gợi ý phím [E].
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} player
   */
  draw(ctx, player) {
    const drawX = Math.round(this.x);
    const drawY = Math.round(this.y);
    const width = 32;
    const height = 24;
    const left = drawX - width / 2;
    const top = drawY - height / 2;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // Bóng đổ tròn mờ dưới chân rương
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(drawX, top + height + 1, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    const chestImg =
      this.state === 'closed'
        ? assets.get('chest_closed')
        : assets.get('chest_open');

    if (chestImg) {
      // Phóng chẵn 2x từ sprite 16x16 lên 32x32 giữ nguyên nét pixel sắc cạnh
      ctx.drawImage(chestImg, drawX - 16, drawY - 16, 32, 32);
      if (this.state === 'opened' && this.weapon) {
        const floatY = top - 16 + Math.sin(this.floatTime * 4) * 3.5;
        drawFloatingWeaponIcon(ctx, drawX, floatY, this.weapon, this.floatTime);
      }
    } else if (this.state === 'closed') {
      // Dự phòng khối màu khi ảnh chưa sẵn sàng
      ctx.fillStyle = '#241409';
      ctx.fillRect(left, top, width, height);

      ctx.fillStyle = '#8d5524';
      ctx.fillRect(left + 2, top + 2, width - 4, height - 4);
      ctx.fillStyle = '#b6783d';
      ctx.fillRect(left + 2, top + 2, width - 4, 8);

      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(left + 2, top + 9, width - 4, 2);
      ctx.fillRect(left + 6, top + 2, 2, height - 4);
      ctx.fillRect(left + width - 8, top + 2, 2, height - 4);

      ctx.fillStyle = '#5d4037';
      ctx.fillRect(drawX - 4, top + 7, 8, 8);
      ctx.fillStyle = '#ffca28';
      ctx.fillRect(drawX - 3, top + 8, 6, 6);
    } else {
      // Dự phòng rương mở
      ctx.fillStyle = '#241409';
      ctx.fillRect(left, top - 8, width, 11);
      ctx.fillStyle = '#a46831';
      ctx.fillRect(left + 2, top - 6, width - 4, 7);
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(left + 2, top - 6, width - 4, 2);

      ctx.fillStyle = '#241409';
      ctx.fillRect(left, top + 3, width, height - 3);
      ctx.fillStyle = '#3e2723';
      ctx.fillRect(left + 2, top + 5, width - 4, 5);
      ctx.fillStyle = '#8d5524';
      ctx.fillRect(left + 2, top + 10, width - 4, height - 12);
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(left + 6, top + 10, 2, height - 12);
      ctx.fillRect(left + width - 8, top + 10, 2, height - 12);

      if (this.weapon) {
        const floatY = top - 16 + Math.sin(this.floatTime * 4) * 3.5;
        drawFloatingWeaponIcon(ctx, drawX, floatY, this.weapon, this.floatTime);
      }
    }

    ctx.restore();

    if (this.isPlayerInRange(player)) {
      if (this.state === 'closed') {
        drawPromptBadge(ctx, drawX, top - 18, '[E] Mở rương', '#ffd54f');
      } else if (this.weapon) {
        const rarityInfo =
          RARITY_CONFIG[this.weapon.rarity] ?? RARITY_CONFIG.common;
        drawPromptBadge(
          ctx,
          drawX,
          top - 36,
          `[E] Đổi: ${this.weapon.name} [${rarityInfo.label} • ${this.weapon.energyCost} EN]`,
          rarityInfo.border,
          rarityInfo.color,
        );
      }
    }
  }

  #pickWeightedWeapon(pool) {
    const floorBonus = Math.max(0, this.roomIndex);
    const weightsByRarity = {
      common: 26,
      uncommon: 28,
      rare: 26,
      epic: 14 + floorBonus * 6,
      legendary: 6 + floorBonus * 5,
    };

    let totalWeight = 0;
    const weighted = pool.map((weapon) => {
      const weight = weightsByRarity[weapon.rarity] ?? 20;
      totalWeight += weight;
      return { weapon, weight };
    });

    let roll = Math.random() * totalWeight;
    for (const entry of weighted) {
      roll -= entry.weight;
      if (roll <= 0) {
        return entry.weapon;
      }
    }
    return pool[pool.length - 1];
  }
}

/**
 * Cổng dịch chuyển xoáy năng lượng tím-xanh ở bên phải phòng để sang phòng kế tiếp.
 */
export class Portal {
  /**
   * @param {number} [x=832]
   * @param {number} [y=288]
   * @param {string} [nextRoomLabel='']
   */
  constructor(x = 832, y = 288, nextRoomLabel = '') {
    this.x = x;
    this.y = y;
    this.nextRoomLabel = nextRoomLabel;
    this.interactRadius = 42;
    this.time = 0;
  }

  /**
   * Kiểm tra người chơi có đứng đủ gần cổng dịch chuyển (< 42px).
   * @param {{ x: number, y: number } | null} player
   * @returns {boolean}
   */
  isPlayerInRange(player) {
    return Boolean(
      player && Math.hypot(player.x - this.x, player.y - this.y) < this.interactRadius,
    );
  }

  /**
   * @param {number} dt
   */
  update(dt) {
    if (dt > 0) {
      this.time += dt;
    }
  }

  /**
   * Vẽ vòng xoáy năng lượng nhiều lớp màu tím-xanh xoay mượt theo thời gian và nhãn [E].
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} player
   */
  draw(ctx, player) {
    const drawX = Math.round(this.x);
    const drawY = Math.round(this.y);
    const pulse = 1 + Math.sin(this.time * 4) * 0.06;

    ctx.save();

    // Hào quang nền tím-xanh bên dưới cổng
    ctx.fillStyle = 'rgba(124, 77, 255, 0.22)';
    ctx.beginPath();
    ctx.arc(drawX, drawY, 30 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(41, 182, 246, 0.2)';
    ctx.beginPath();
    ctx.arc(drawX, drawY, 22 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Các lớp vòng xoáy xoay ngược chiều nhau theo thời gian
    const layers = [
      { radius: 24, speed: 2.2, color: '#ab47bc', width: 3 },
      { radius: 18, speed: -3.2, color: '#7c4dff', width: 3 },
      { radius: 12, speed: 4.5, color: '#29b6f6', width: 2.5 },
    ];

    for (const layer of layers) {
      const baseAngle = this.time * layer.speed;
      ctx.strokeStyle = layer.color;
      ctx.lineWidth = layer.width;
      for (let i = 0; i < 2; i++) {
        const start = baseAngle + i * Math.PI;
        ctx.beginPath();
        ctx.arc(drawX, drawY, layer.radius * pulse, start, start + Math.PI * 0.68);
        ctx.stroke();
      }
    }

    // Tâm cổng xoáy sáng rực
    ctx.fillStyle = '#80d8ff';
    ctx.beginPath();
    ctx.arc(drawX, drawY, 7 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(drawX, drawY, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    if (this.isPlayerInRange(player)) {
      const label = this.nextRoomLabel
        ? `[E] Sang phòng ${this.nextRoomLabel}`
        : '[E] Vào cổng';
      drawPromptBadge(ctx, drawX, drawY - 40, label, '#80d8ff');
    }
  }
}

/**
 * Đồng xu vàng rơi từ quái, Boss và thùng gỗ, tự hút vào người chơi khi lại gần.
 */
export class GoldCoin {
  /**
   * @param {number} x
   * @param {number} y
   */
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.value = 1;
    this.active = true;
    this.magnetRange = 120;
    this.pickupRange = 20;
    this.scatterTimer = 0.25;
    this.animTimer = Math.random() * 0.4;
    this.animFrame = Math.floor(Math.random() * 4);

    const angle = Math.random() * Math.PI * 2;
    const speed = 65 + Math.random() * 75;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
  }

  /**
   * Cập nhật hiệu ứng văng, xoay 4 khung hình, lực hút và nhặt xu.
   * @param {number} dt
   * @param {object} player
   * @returns {boolean} True nếu đồng xu vừa được nhặt.
   */
  update(dt, player) {
    if (!this.active || dt <= 0) {
      return false;
    }

    this.animTimer += dt;
    while (this.animTimer >= 0.11) {
      this.animTimer -= 0.11;
      this.animFrame = (this.animFrame + 1) % 4;
    }

    if (this.scatterTimer > 0) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      const damping = Math.exp(-10 * dt);
      this.vx *= damping;
      this.vy *= damping;
      this.scatterTimer = Math.max(0, this.scatterTimer - dt);
      if (this.scatterTimer <= 0) {
        this.vx = 0;
        this.vy = 0;
      }
      this.x = Math.max(ROOM_INNER_MIN_X, Math.min(ROOM_INNER_MAX_X, this.x));
      this.y = Math.max(ROOM_INNER_MIN_Y, Math.min(ROOM_INNER_MAX_Y, this.y));
    }

    if (player && player.hp > 0) {
      const hasMagnet = Boolean(
        player.buffManager && player.buffManager.hasBuff('magnet_energy'),
      );
      const effectiveMagnetRange = hasMagnet
        ? this.magnetRange * 2
        : this.magnetRange;

      const dx = player.x - this.x;
      const dy = player.y - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist < this.pickupRange) {
        if (typeof player.addGold === 'function') {
          player.addGold(this.value);
        } else {
          player.gold = (player.gold ?? 0) + this.value;
        }
        this.active = false;
        audioManager.play('pickup', {
          volume: 0.35,
          pitch: 1.35,
          minInterval: 0.04,
        });
        vfxManager.spawnFloatingText(
          player.x,
          player.y - 22,
          '+1 XU',
          '#ffd54f',
          11,
        );
        return true;
      }

      if (dist < effectiveMagnetRange && dist > 0.0001) {
        const pullSpeed = 210 + (1 - dist / effectiveMagnetRange) * 260;
        this.x += (dx / dist) * pullSpeed * dt;
        this.y += (dy / dist) * pullSpeed * dt;
      }
    }

    return false;
  }

  /**
   * Vẽ đồng xu vàng bằng sprite hoạt ảnh 4 khung hình hoặc hình tròn pixel dự phòng.
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    if (!this.active) {
      return;
    }

    const drawX = Math.round(this.x);
    const drawY = Math.round(this.y);
    const coinImg = assets.getAnimFrame('coin', this.animFrame);

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(drawX, drawY + 7, 6, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (coinImg) {
      const scale = 2;
      const drawW = (coinImg.naturalWidth || coinImg.width || 6) * scale;
      const drawH = (coinImg.naturalHeight || coinImg.height || 7) * scale;
      ctx.drawImage(
        coinImg,
        Math.round(drawX - drawW / 2),
        Math.round(drawY - drawH / 2),
        drawW,
        drawH,
      );
    } else {
      ctx.fillStyle = '#e65100';
      ctx.beginPath();
      ctx.arc(drawX, drawY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.arc(drawX, drawY, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff9c4';
      ctx.fillRect(drawX - 1, drawY - 2, 2, 4);
    }

    ctx.restore();
  }
}

/**
 * Bình hồi máu (+2 HP) rơi từ thùng gỗ, chỉ tự nhặt khi người chơi bị mất máu.
 */
export class HealthPotion {
  /**
   * @param {number} x
   * @param {number} y
   */
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.healAmount = 2;
    this.pickupRange = 28;
    this.active = true;
    this.floatTime = Math.random() * Math.PI * 2;
    this.showFullHint = false;
  }

  /**
   * Cập nhật hiệu ứng bồng bềnh và tự động hồi máu khi player lại gần và bị thương.
   * @param {number} dt
   * @param {object} player
   * @returns {boolean} True nếu bình máu đã được nhặt.
   */
  update(dt, player) {
    if (!this.active || dt <= 0) {
      return false;
    }

    this.floatTime += dt * 4;
    this.showFullHint = false;

    if (player && player.hp > 0) {
      const dist = Math.hypot(player.x - this.x, player.y - this.y);
      if (dist < this.pickupRange) {
        if (player.hp < player.maxHp) {
          const healed =
            typeof player.heal === 'function'
              ? player.heal(this.healAmount)
              : Math.min(player.maxHp - player.hp, this.healAmount);
          if (typeof player.heal !== 'function') {
            player.hp = Math.min(player.maxHp, player.hp + this.healAmount);
          }

          this.active = false;
          audioManager.play('pickup', {
            volume: 0.45,
            pitch: 1.25,
            minInterval: 0.04,
          });
          vfxManager.spawnBurst(this.x, this.y, '#66bb6a', 10, 130, 0.3);
          vfxManager.spawnFloatingText(
            player.x,
            player.y - 24,
            `+${healed} HP`,
            '#66bb6a',
            13,
          );
          return true;
        }
        this.showFullHint = true;
      }
    }

    return false;
  }

  /**
   * Vẽ bình máu đỏ bằng sprite flask_red (1.5x) kèm dòng gợi ý "HP đầy" nếu đã đầy máu.
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    if (!this.active) {
      return;
    }

    const drawX = Math.round(this.x);
    const bobOffset = Math.sin(this.floatTime) * 2.5;
    const drawY = Math.round(this.y + bobOffset);
    const flaskImg = assets.get('flask_red');

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(drawX, Math.round(this.y) + 10, 8, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    if (flaskImg) {
      const w = Math.round((flaskImg.naturalWidth || flaskImg.width || 16) * 1.5);
      const h = Math.round((flaskImg.naturalHeight || flaskImg.height || 16) * 1.5);
      ctx.drawImage(
        flaskImg,
        Math.round(drawX - w / 2),
        Math.round(drawY - h / 2),
        w,
        h,
      );
    } else {
      ctx.fillStyle = '#141824';
      ctx.fillRect(drawX - 7, drawY - 8, 14, 16);
      ctx.fillStyle = '#8d6e63';
      ctx.fillRect(drawX - 3, drawY - 10, 6, 3);
      ctx.fillStyle = '#e53935';
      ctx.fillRect(drawX - 5, drawY - 4, 10, 10);
      ctx.fillStyle = '#ff8a80';
      ctx.fillRect(drawX - 3, drawY - 2, 3, 5);
    }

    if (this.showFullHint) {
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = '#0d0f18';
      ctx.fillText('HP đầy', drawX + 1, drawY - 14);
      ctx.fillStyle = '#b0bec5';
      ctx.fillText('HP đầy', drawX, drawY - 15);
    }

    ctx.restore();
  }
}

/**
 * Máy bán hàng tự động xuất hiện sau khi dọn sạch phòng 1-1, 1-2, 1-3 (bán Bình Máu hoặc Quay Vũ Khí Hiếm).
 */
export class VendingMachine {
  /**
   * @param {number} [x=160]
   * @param {number} [y=288]
   * @param {'heal' | 'weapon'} [type='heal']
   */
  constructor(x = 160, y = 288, type = 'heal') {
    this.x = x;
    this.y = y;
    this.type = type === 'weapon' ? 'weapon' : 'heal';
    this.cost = this.type === 'heal' ? 12 : 18;
    this.stock = this.type === 'heal' ? 2 : 1;
    this.interactRadius = 60;
    this.droppedWeapon = null;
    this.floatTime = 0;
  }

  /**
   * Kiểm tra người chơi có đứng trong phạm vi tương tác với máy bán hàng (< 60px).
   * @param {{ x: number, y: number } | null} player
   * @returns {boolean}
   */
  isPlayerInRange(player) {
    return Boolean(
      player && Math.hypot(player.x - this.x, player.y - this.y) < this.interactRadius,
    );
  }

  /**
   * Xử lý bấm phím [E] mua Bình Máu hoặc quay/đổi Vũ Khí Hiếm.
   * @param {object} player
   * @returns {{ type: string, message: string, [key: string]: any } | null}
   */
  interact(player) {
    if (!player) {
      return null;
    }

    if (this.type === 'weapon' && this.stock <= 0) {
      if (this.droppedWeapon && player.weaponSystem) {
        const equippedWeapon = this.droppedWeapon;
        const oldWeapon = player.weaponSystem.swapCurrentWeapon(equippedWeapon);
        this.droppedWeapon = oldWeapon;
        audioManager.play('chest', { volume: 0.5, pitch: 1.05 });

        const rarityInfo =
          RARITY_CONFIG[equippedWeapon.rarity] ?? RARITY_CONFIG.common;
        return {
          type: 'weapon_swap',
          weapon: equippedWeapon,
          previousWeapon: oldWeapon,
          message: `Đã trang bị: ${equippedWeapon.name} [${rarityInfo.label}]!`,
        };
      }
      return {
        type: 'vending_empty',
        message: 'Máy bán hàng đã hết hàng!',
      };
    }

    if (this.stock <= 0) {
      return {
        type: 'vending_empty',
        message: 'Máy bán hàng đã hết hàng!',
      };
    }

    if (this.type === 'heal' && player.hp >= player.maxHp) {
      audioManager.play('hit', { volume: 0.25, pitch: 0.75 });
      return {
        type: 'vending_full_hp',
        message: 'Máu của bạn đã đầy!',
      };
    }

    const playerGold = player.gold ?? 0;
    if (playerGold < this.cost) {
      audioManager.play('hit', { volume: 0.3, pitch: 0.65 });
      return {
        type: 'vending_no_gold',
        message: `Không đủ Xu! Cần ${this.cost} Xu.`,
      };
    }

    if (typeof player.spendGold === 'function') {
      player.spendGold(this.cost);
    } else {
      player.gold = playerGold - this.cost;
    }

    this.stock -= 1;

    if (this.type === 'heal') {
      const healed =
        typeof player.heal === 'function'
          ? player.heal(2)
          : Math.min(player.maxHp - player.hp, 2);
      if (typeof player.heal !== 'function') {
        player.hp = Math.min(player.maxHp, player.hp + 2);
      }

      audioManager.play('pickup', { volume: 0.5, pitch: 1.25 });
      vfxManager.spawnBurst(player.x, player.y, '#66bb6a', 12, 140, 0.32);
      vfxManager.spawnFloatingText(
        player.x,
        player.y - 24,
        `+${healed || 2} HP`,
        '#66bb6a',
        13,
      );
      return {
        type: 'vending_heal',
        message: 'Đã mua Bình Máu (+2 HP)!',
      };
    }

    // Quay Vũ Khí Hiếm (Hiếm / Sử Thi / Huyền Thoại)
    const candidates = [
      WEAPONS.smg,
      WEAPONS.staff,
      WEAPONS.war_hammer,
      WEAPONS.flame_blade,
    ];
    const unowned = candidates.filter(
      (weapon) => !player.weaponSystem?.hasWeapon(weapon.id),
    );
    const pool = unowned.length > 0 ? unowned : candidates;
    const rolled = pool[Math.floor(Math.random() * pool.length)];

    this.droppedWeapon = rolled;
    audioManager.play('chest', { volume: 0.55, pitch: 1.15 });
    vfxManager.spawnBurst(this.x, this.y - 18, '#ffd54f', 12, 140, 0.35);

    const rarityInfo = RARITY_CONFIG[rolled.rarity] ?? RARITY_CONFIG.rare;
    return {
      type: 'vending_weapon',
      weapon: rolled,
      message: `Đã quay ra: ${rolled.name} [${rarityInfo.label}]! Nhấn [E] để trang bị`,
    };
  }

  /**
   * @param {number} dt
   */
  update(dt) {
    if (dt > 0) {
      this.floatTime += dt;
    }
  }

  /**
   * Vẽ máy bán hàng tự động retro pixel, vũ khí quay được (nếu có) và nhãn phím [E].
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} player
   */
  draw(ctx, player) {
    const drawX = Math.round(this.x);
    const drawY = Math.round(this.y);
    const width = 30;
    const height = 40;
    const left = drawX - width / 2;
    const top = drawY - height / 2 - 4;
    const isHeal = this.type === 'heal';
    const isSoldOut = this.stock <= 0;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // Bóng đổ dưới chân máy
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(drawX, top + height + 1, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Khung viền tối thân máy
    ctx.fillStyle = '#121521';
    ctx.fillRect(left, top, width, height);

    // Thân máy chính: Đỏ-trắng (Hồi Máu) hoặc Xanh dương-vàng (Vũ Khí)
    ctx.fillStyle = isSoldOut
      ? '#2b3040'
      : isHeal
        ? '#c62828'
        : '#1565c0';
    ctx.fillRect(left + 2, top + 2, width - 4, height - 4);

    // Mảng sáng bên trái tạo khối 3D pixel
    ctx.fillStyle = isSoldOut
      ? '#3a4154'
      : isHeal
        ? '#ef5350'
        : '#42a5f5';
    ctx.fillRect(left + 2, top + 2, 7, height - 4);

    // Nóc máy & viền trang trí
    ctx.fillStyle = isSoldOut
      ? '#495066'
      : isHeal
        ? '#eceff1'
        : '#ffd54f';
    ctx.fillRect(left + 2, top + 2, width - 4, 4);

    // Ô kính trưng bày
    ctx.fillStyle = '#0e131f';
    ctx.fillRect(left + 5, top + 9, width - 10, 15);
    ctx.fillStyle = isSoldOut
      ? '#1b2030'
      : isHeal
        ? '#263238'
        : '#10243d';
    ctx.fillRect(left + 6, top + 10, width - 12, 13);

    if (!isSoldOut) {
      if (isHeal) {
        // Biểu tượng chữ thập/bình máu trong ô kính
        ctx.fillStyle = '#ff5252';
        ctx.fillRect(drawX - 1, top + 12, 2, 9);
        ctx.fillRect(drawX - 4, top + 15, 8, 3);
      } else {
        // Biểu tượng kiếm/ngọc vàng trong ô kính
        ctx.fillStyle = '#ffd54f';
        ctx.fillRect(drawX - 4, top + 15, 8, 2);
        ctx.fillRect(drawX - 1, top + 12, 2, 8);
      }
    }

    // Đèn trạng thái (xanh lá sáng khi còn hàng, tắt tối khi hết hàng)
    ctx.fillStyle = isSoldOut ? '#37474f' : '#69f0ae';
    ctx.fillRect(left + width - 8, top + 27, 4, 4);

    // Khe nhận hàng dưới đáy máy
    ctx.fillStyle = '#0c0e16';
    ctx.fillRect(left + 6, top + 28, 12, 7);

    // Nếu vừa quay ra vũ khí hiếm, vẽ vũ khí nổi bồng bềnh phía trên máy
    if (this.type === 'weapon' && this.droppedWeapon) {
      const floatY = top - 16 + Math.sin(this.floatTime * 4) * 3.5;
      drawFloatingWeaponIcon(
        ctx,
        drawX,
        floatY,
        this.droppedWeapon,
        this.floatTime,
      );
    }

    ctx.restore();

    if (this.isPlayerInRange(player)) {
      if (this.type === 'weapon' && this.droppedWeapon) {
        const rarityInfo =
          RARITY_CONFIG[this.droppedWeapon.rarity] ?? RARITY_CONFIG.rare;
        drawPromptBadge(
          ctx,
          drawX,
          top - 36,
          `[E] Đổi: ${this.droppedWeapon.name} [${rarityInfo.label} • ${this.droppedWeapon.energyCost} EN]`,
          rarityInfo.border,
          rarityInfo.color,
        );
      } else if (isSoldOut) {
        drawPromptBadge(
          ctx,
          drawX,
          top - 16,
          'Đã hết hàng',
          '#546e7a',
          '#b0bec5',
        );
      } else {
        const canAfford = (player?.gold ?? 0) >= this.cost;
        const promptColor = canAfford ? '#66bb6a' : '#ff8a80';
        const promptBorder = canAfford ? '#66bb6a' : '#e57373';
        const label = isHeal
          ? `[E] Mua Bình Máu (+2 HP) • ${this.cost} Xu`
          : `[E] Quay Vũ Khí Hiếm • ${this.cost} Xu`;
        drawPromptBadge(
          ctx,
          drawX,
          top - 16,
          label,
          promptBorder,
          promptColor,
        );
      }
    }
  }
}

/**
 * Quản lý toàn bộ Ngọc năng lượng, Xu vàng, Bình máu, Máy bán hàng, Rương vũ khí và Cổng dịch chuyển.
 */
export class LootManager {
  constructor() {
    this.energyOrbs = [];
    this.goldCoins = [];
    this.healthPotions = [];
    this.pickupSparks = [];
    this.weaponChest = null;
    this.vendingMachine = null;
    this.portal = null;
  }

  /**
   * Sinh count viên Ngọc năng lượng tại vị trí chỉ định.
   * @param {number} x
   * @param {number} y
   * @param {number} [count=2]
   */
  spawnEnergyOrbs(x, y, count = 2) {
    for (let i = 0; i < count; i++) {
      this.energyOrbs.push(new EnergyOrb(x, y));
    }
  }

  /**
   * Sinh count đồng Xu vàng tại vị trí chỉ định.
   * @param {number} x
   * @param {number} y
   * @param {number} [count=1]
   */
  spawnGoldCoins(x, y, count = 1) {
    for (let i = 0; i < count; i += 1) {
      this.goldCoins.push(new GoldCoin(x, y));
    }
  }

  /**
   * Sinh 1 Bình hồi máu (+2 HP) tại vị trí chỉ định.
   * @param {number} x
   * @param {number} y
   */
  spawnHealthPotion(x, y) {
    this.healthPotions.push(new HealthPotion(x, y));
  }

  /**
   * Sinh phần thưởng cuối phòng: Máy bán hàng bên trái (160, 288), Rương giữa phòng (480, 288) và Cổng bên phải (832, 288).
   * @param {number} roomIndex
   * @param {string} nextRoomLabel
   * @param {object} player
   */
  spawnRoomRewards(roomIndex, nextRoomLabel, player) {
    if (roomIndex < 3) {
      const needHeal = Boolean(player && player.hp <= player.maxHp - 2);
      const healChance = needHeal ? 0.65 : 0.5;
      const machineType = Math.random() < healChance ? 'heal' : 'weapon';
      this.vendingMachine = new VendingMachine(160, 288, machineType);
      this.weaponChest = new WeaponChest(480, 288, roomIndex);
    }
    if (nextRoomLabel) {
      this.portal = new Portal(832, 288, nextRoomLabel);
    }
  }

  /**
   * Xóa sạch vật phẩm, tia sáng, máy bán hàng, rương và cổng khi chuyển phòng hoặc chơi lại.
   */
  clearAll() {
    this.energyOrbs = [];
    this.goldCoins = [];
    this.healthPotions = [];
    this.pickupSparks = [];
    this.weaponChest = null;
    this.vendingMachine = null;
    this.portal = null;
  }

  /**
   * Xử lý tương tác phím [E] theo thứ tự ưu tiên vật thể gần người chơi nhất.
   * @param {object} player
   * @returns {{ type: string, [key: string]: any } | null}
   */
  tryInteract(player) {
    if (!player) {
      return null;
    }

    const candidates = [];
    if (this.vendingMachine && this.vendingMachine.isPlayerInRange(player)) {
      candidates.push({
        dist: Math.hypot(
          player.x - this.vendingMachine.x,
          player.y - this.vendingMachine.y,
        ),
        run: () => this.vendingMachine.interact(player),
      });
    }
    if (this.weaponChest && this.weaponChest.isPlayerInRange(player)) {
      candidates.push({
        dist: Math.hypot(
          player.x - this.weaponChest.x,
          player.y - this.weaponChest.y,
        ),
        run: () => this.weaponChest.interact(player),
      });
    }
    if (this.portal && this.portal.isPlayerInRange(player)) {
      candidates.push({
        dist: Math.hypot(player.x - this.portal.x, player.y - this.portal.y),
        run: () => {
          audioManager.play('chest', { volume: 0.55, pitch: 1.28 });
          return {
            type: 'portal',
            nextRoomLabel: this.portal.nextRoomLabel,
          };
        },
      });
    }

    if (candidates.length === 0) {
      return null;
    }

    candidates.sort((a, b) => a.dist - b.dist);
    return candidates[0].run();
  }

  /**
   * Cập nhật chuyển động ngọc năng lượng, xu vàng, bình máu, tia sáng, máy bán hàng, rương và cổng.
   * @param {number} dt
   * @param {object} player
   */
  update(dt, player) {
    for (const orb of this.energyOrbs) {
      const collected = orb.update(dt, player);
      if (collected) {
        this.#spawnPickupSparks(orb.x, orb.y);
      }
    }
    this.energyOrbs = this.energyOrbs.filter((orb) => orb.active);

    for (const coin of this.goldCoins) {
      const collected = coin.update(dt, player);
      if (collected) {
        this.#spawnPickupSparks(coin.x, coin.y, '#ffd54f');
      }
    }
    this.goldCoins = this.goldCoins.filter((coin) => coin.active);

    for (const potion of this.healthPotions) {
      potion.update(dt, player);
    }
    this.healthPotions = this.healthPotions.filter((potion) => potion.active);

    if (dt > 0) {
      for (const spark of this.pickupSparks) {
        spark.x += spark.vx * dt;
        spark.y += spark.vy * dt;
        spark.timer -= dt;
      }
      this.pickupSparks = this.pickupSparks.filter((spark) => spark.timer > 0);
    }

    this.vendingMachine?.update(dt);
    this.weaponChest?.update(dt);
    this.portal?.update(dt);
  }

  /**
   * Vẽ cổng dịch chuyển, máy bán hàng, rương vũ khí, bình máu, ngọc năng lượng, xu vàng và tia sáng nhặt đồ.
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} player
   */
  draw(ctx, player) {
    this.portal?.draw(ctx, player);
    this.vendingMachine?.draw(ctx, player);
    this.weaponChest?.draw(ctx, player);

    for (const potion of this.healthPotions) {
      potion.draw(ctx);
    }

    for (const orb of this.energyOrbs) {
      orb.draw(ctx);
    }

    for (const coin of this.goldCoins) {
      coin.draw(ctx);
    }

    if (this.pickupSparks.length > 0) {
      ctx.save();
      for (const spark of this.pickupSparks) {
        ctx.globalAlpha = Math.max(0, spark.timer / spark.duration);
        ctx.fillStyle = spark.color;
        ctx.fillRect(
          Math.round(spark.x) - 1,
          Math.round(spark.y) - 1,
          3,
          3,
        );
      }
      ctx.restore();
    }
  }

  #spawnPickupSparks(x, y, accentColor = '#80d8ff') {
    const count = 6;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 40 + Math.random() * 55;
      const duration = 0.22;
      this.pickupSparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: i % 2 === 0 ? accentColor : '#ffffff',
        duration,
        timer: duration,
      });
    }
  }
}

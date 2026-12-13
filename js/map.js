// Quản lý bản đồ, lưới gạch 30x18 (32x32px), 4 bố cục phòng chơi, vật cản và cổng tường phải.

import { assets } from './assets.js';

export const TILE_SIZE = 32;
export const MAP_COLS = 30;
export const MAP_ROWS = 18;

export const TILE_TYPES = Object.freeze({
  FLOOR: 0,
  WALL: 1,
  PILLAR: 2,
  CRATE: 3,
  TNT: 4,
  SPIKES: 5,
});

const FLOOR_VARIANT_KEYS = [
  'floor_2',
  'floor_3',
  'floor_4',
  'floor_5',
  'floor_6',
  'floor_7',
  'floor_8',
];

// Mảng 4 bố cục phòng hầm ngục chuẩn 18 hàng × 30 cột.
// Luôn giữ trống (0) tại 3 vùng bắt buộc:
// - Vùng xuất hiện người chơi bên trái: cột 2..5, hàng 7..10
// - Vùng đặt Rương vũ khí giữa phòng: cột 13..16, hàng 7..10
// - Vùng đặt Cổng dịch chuyển bên phải: cột 24..27, hàng 7..10
export const ROOM_LAYOUTS = [
  // Phòng 0 (1-1): Bố cục cân đối, thoáng dễ làm quen (cột đá và thùng gỗ đối xứng)
  [
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], // 0
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 1
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 2
    [1,0,0,3,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,3,0,0,1], // 3
    [1,0,0,3,0,0,0,0,2,2,0,0,0,0,0,4,0,0,0,0,2,2,0,0,0,0,3,0,0,1], // 4
    [1,0,0,0,0,0,0,0,2,2,0,0,0,0,0,0,0,0,0,0,2,2,0,0,0,0,0,0,0,1], // 5
    [1,0,0,0,0,0,0,0,0,0,0,0,5,5,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 6
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 7
    [1,0,0,0,0,0,0,0,0,0,4,0,0,0,0,0,0,0,0,3,0,0,0,0,0,0,0,0,0,1], // 8
    [1,0,0,0,0,0,0,0,0,0,3,0,0,0,0,0,0,0,0,4,0,0,0,0,0,0,0,0,0,1], // 9
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 10
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,5,0,0,0,0,0,0,0,0,0,0,0,1], // 11
    [1,0,0,0,0,0,0,0,2,2,0,0,0,0,0,0,0,0,0,0,2,2,0,0,0,0,0,0,0,1], // 12
    [1,0,0,3,0,0,0,0,2,2,0,0,0,0,0,0,0,0,0,0,2,2,0,0,0,0,3,0,0,1], // 13
    [1,0,0,3,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,3,0,0,1], // 14
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 15
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 16
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], // 17
  ],

  // Phòng 1 (1-2): Cụm cột đá tạo hành lang che chắn ở trung tâm và thùng gỗ hai bên
  [
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], // 0
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 1
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 2
    [1,0,0,0,3,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,3,0,0,0,1], // 3
    [1,0,0,0,3,0,0,0,0,0,0,0,2,2,2,2,2,2,0,0,0,0,0,0,0,3,0,0,0,1], // 4
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 5
    [1,0,0,0,0,0,4,0,0,0,2,0,0,0,5,5,0,0,0,2,0,0,0,3,0,0,0,0,0,1], // 6
    [1,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,1], // 7
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 8
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 9
    [1,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,1], // 10
    [1,0,0,0,0,0,3,0,0,0,2,0,0,0,5,5,0,0,0,2,0,0,0,4,0,0,0,0,0,1], // 11
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 12
    [1,0,0,0,3,0,0,0,0,0,0,0,2,2,2,2,2,2,0,0,0,0,0,0,0,3,0,0,0,1], // 13
    [1,0,0,0,3,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,3,0,0,0,1], // 14
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 15
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 16
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], // 17
  ],

  // Phòng 2 (1-3): Bố cục 4 góc phòng thủ + vật cản rải đều cho giao tranh đông quái
  [
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], // 0
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 1
    [1,0,0,0,0,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,0,0,0,0,0,1], // 2
    [1,0,0,2,3,0,0,0,0,0,0,2,0,0,0,0,0,0,2,0,0,0,0,0,0,3,2,0,0,1], // 3
    [1,0,0,3,0,0,0,0,0,0,0,2,0,0,0,0,0,0,2,0,0,0,0,0,0,0,3,0,0,1], // 4
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,4,3,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 5
    [1,0,0,0,0,0,0,0,0,5,0,0,0,0,5,0,0,0,0,0,5,0,0,0,0,0,0,0,0,1], // 6
    [1,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,1], // 7
    [1,0,0,0,0,0,0,0,0,0,4,0,0,0,0,0,0,0,0,4,0,0,0,0,0,0,0,0,0,1], // 8
    [1,0,0,0,0,0,0,0,0,0,3,0,0,0,0,0,0,0,0,3,0,0,0,0,0,0,0,0,0,1], // 9
    [1,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,1], // 10
    [1,0,0,0,0,0,0,0,0,5,0,0,0,0,0,5,0,0,0,0,5,0,0,0,0,0,0,0,0,1], // 11
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,3,3,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 12
    [1,0,0,3,0,0,0,0,0,0,0,2,0,0,0,0,0,0,2,0,0,0,0,0,0,0,3,0,0,1], // 13
    [1,0,0,2,3,0,0,0,0,0,0,2,0,0,0,0,0,0,2,0,0,0,0,0,0,3,2,0,0,1], // 14
    [1,0,0,0,0,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,0,0,0,0,0,1], // 15
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 16
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], // 17
  ],

  // Phòng 3 (1-4 BOSS): Đấu trường rộng thoáng, chỉ 4 cột đá nhỏ đặt lệch gần 4 góc để né đạn Boss
  [
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], // 0
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 1
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 2
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 3
    [1,0,0,0,0,0,2,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,2,0,0,0,0,0,1], // 4
    [1,0,0,0,0,0,2,2,0,0,0,0,4,0,0,0,0,0,0,0,0,0,2,2,0,0,0,0,0,1], // 5
    [1,0,0,0,0,0,0,0,0,0,0,5,0,0,0,0,0,0,5,0,0,0,0,0,0,0,0,0,0,1], // 6
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 7
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 8
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 9
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 10
    [1,0,0,0,0,0,0,0,0,0,0,5,0,0,0,0,0,0,5,0,0,0,0,0,0,0,0,0,0,1], // 11
    [1,0,0,0,0,0,2,2,0,0,0,0,0,0,0,0,0,4,0,0,0,0,2,2,0,0,0,0,0,1], // 12
    [1,0,0,0,0,0,2,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,2,0,0,0,0,0,1], // 13
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 14
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 15
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], // 16
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1], // 17
  ],
];

export const roomLayout = ROOM_LAYOUTS[0];

/**
 * Băm tọa độ ô cố định thành số nguyên dương để chọn biến thể gạch không nhấp nháy.
 * @param {number} col
 * @param {number} row
 * @returns {number}
 */
function hashTile(col, row) {
  return (Math.imul(col + 11, 73856093) ^ Math.imul(row + 19, 19349663)) >>> 0;
}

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
 * Đại diện cho bản đồ tilemap của 1 phòng hầm ngục, quản lý vật thể phá hủy được (thùng gỗ, TNT) và va chạm.
 */
export class DungeonMap {
  /**
   * @param {number | number[][]} [layoutOrIndex=0] Chỉ số phòng trong ROOM_LAYOUTS hoặc mảng bố cục tùy chỉnh.
   */
  constructor(layoutOrIndex = 0) {
    this.tileSize = TILE_SIZE;
    this.currentRoomIndex = 0;
    this.isLocked = true;
    this.destructibles = new Map();
    this.grid = [];
    this.layout = this.grid;
    this.animTime = 0;
    this.spikeTimer = 0;

    if (Array.isArray(layoutOrIndex)) {
      this.grid = layoutOrIndex.map((row) => row.slice());
      this.layout = this.grid;
      this.rows = this.grid.length;
      this.cols = this.grid[0]?.length ?? 0;
      this.#rebuildDestructibles();
    } else {
      this.loadRoom(layoutOrIndex);
    }
  }

  /**
   * Nạp và sao chép sâu bố cục phòng theo chỉ số trong ROOM_LAYOUTS để phá hủy thùng không làm hỏng dữ liệu gốc.
   * @param {number} index
   */
  loadRoom(index) {
    const safeIndex = Math.max(0, Math.min(ROOM_LAYOUTS.length - 1, index));
    this.currentRoomIndex = safeIndex;
    this.grid = ROOM_LAYOUTS[safeIndex].map((row) => row.slice());
    this.layout = this.grid;
    this.rows = this.grid.length;
    this.cols = this.grid[0]?.length ?? 0;
    this.spikeTimer = 0;
    this.#rebuildDestructibles();
  }

  /**
   * Cập nhật thời gian nhấp nháy bị trúng đạn của các vật thể phá hủy, tia lửa ngòi TNT và chu kỳ Bẫy gai.
   * @param {number} dt
   */
  update(dt) {
    if (dt <= 0) {
      return;
    }
    this.animTime += dt;
    if (this.isLocked) {
      this.spikeTimer = (this.spikeTimer + dt) % 4.3;
    } else {
      this.spikeTimer = 0;
    }
    for (const obj of this.destructibles.values()) {
      if (obj.hitFlashTimer > 0) {
        obj.hitFlashTimer = Math.max(0, obj.hitFlashTimer - dt);
      }
    }
  }

  /**
   * Lấy mã loại ô gạch tại tọa độ pixel (x, y).
   * @param {number} x
   * @param {number} y
   * @returns {number}
   */
  getTileAt(x, y) {
    const col = Math.floor(x / this.tileSize);
    const row = Math.floor(y / this.tileSize);
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) {
      return TILE_TYPES.WALL;
    }
    return this.grid[row][col];
  }

  /**
   * Kiểm tra ô tại tọa độ (x, y) có phải Bẫy gai đang trồi nguy hiểm (Pha 2: >= 2.9s) khi phòng đang khóa hay không.
   * @param {number} x
   * @param {number} y
   * @returns {boolean}
   */
  isSpikeActiveAt(x, y) {
    if (!this.isLocked || this.spikeTimer < 2.9) {
      return false;
    }
    return this.getTileAt(x, y) === TILE_TYPES.SPIKES;
  }

  /**
   * Lấy đối tượng vật thể phá hủy tại tọa độ (x, y), hoặc null nếu không có.
   * @param {number} x
   * @param {number} y
   * @returns {object | null}
   */
  getDestructibleAt(x, y) {
    const col = Math.floor(x / this.tileSize);
    const row = Math.floor(y / this.tileSize);
    return this.destructibles.get(`${col},${row}`) ?? null;
  }

  /**
   * Kiểm tra tại tọa độ (x, y) có thùng gỗ hoặc thùng TNT hay không.
   * @param {number} x
   * @param {number} y
   * @returns {boolean}
   */
  isDestructibleAt(x, y) {
    return this.getDestructibleAt(x, y) !== null;
  }

  /**
   * Gây sát thương lên vật thể phá hủy tại tọa độ (x, y) và phá hủy nếu hết HP.
   * @param {number} x
   * @param {number} y
   * @param {number} damage
   * @param {{ onCrateBreak?: (x: number, y: number) => void, onTntExplode?: (x: number, y: number, map: DungeonMap) => void }} [callbacks={}]
   * @returns {boolean}
   */
  damageDestructibleAt(x, y, damage, callbacks = {}) {
    if (damage <= 0) {
      return false;
    }
    const obj = this.getDestructibleAt(x, y);
    if (!obj || obj.exploded) {
      return false;
    }

    obj.hp -= damage;
    obj.hitFlashTimer = 0.1;

    if (obj.hp <= 0) {
      this.destroyDestructible(obj, callbacks);
    }
    return true;
  }

  /**
   * Phá hủy vật thể (biến thành ô sàn 0) và gọi callback tương ứng (chống nổ lặp vô hạn).
   * @param {object} obj
   * @param {{ onCrateBreak?: (x: number, y: number) => void, onTntExplode?: (x: number, y: number, map: DungeonMap) => void }} [callbacks={}]
   * @returns {boolean}
   */
  destroyDestructible(obj, callbacks = {}) {
    if (!obj || obj.exploded) {
      return false;
    }

    obj.exploded = true;
    this.destructibles.delete(`${obj.col},${obj.row}`);
    if (
      obj.row >= 0 &&
      obj.row < this.rows &&
      obj.col >= 0 &&
      obj.col < this.cols
    ) {
      this.grid[obj.row][obj.col] = TILE_TYPES.FLOOR;
    }

    if (obj.type === 'crate') {
      callbacks.onCrateBreak?.(obj.x, obj.y);
    } else if (obj.type === 'tnt') {
      callbacks.onTntExplode?.(obj.x, obj.y, this);
    }
    return true;
  }

  /**
   * Gây sát thương các vật thể phá hủy nằm trong vùng quét hình quạt của vũ khí cận chiến.
   * @param {number} originX
   * @param {number} originY
   * @param {number} angle
   * @param {number} range
   * @param {number} arc
   * @param {number} damage
   * @param {Set<any>} hitSet
   * @param {{ onCrateBreak?: (x: number, y: number) => void, onTntExplode?: (x: number, y: number, map: DungeonMap) => void }} [callbacks={}]
   */
  damageDestructiblesInArc(
    originX,
    originY,
    angle,
    range,
    arc,
    damage,
    hitSet,
    callbacks = {},
  ) {
    if (damage <= 0 || this.destructibles.size === 0) {
      return;
    }

    const entries = Array.from(this.destructibles.entries());
    for (const [key, obj] of entries) {
      if (!obj || obj.exploded || hitSet?.has(key)) {
        continue;
      }

      const dx = obj.x - originX;
      const dy = obj.y - originY;
      const dist = Math.hypot(dx, dy);
      if (dist > range + 16) {
        continue;
      }

      const angleToObj = Math.atan2(dy, dx);
      const withinArc =
        dist <= 22 || normalizeAngleDiff(angleToObj, angle) <= arc / 2 + 0.12;
      if (!withinArc) {
        continue;
      }

      hitSet?.add(key);
      obj.hp -= damage;
      obj.hitFlashTimer = 0.1;
      if (obj.hp <= 0) {
        this.destroyDestructible(obj, callbacks);
      }
    }
  }

  /**
   * Gây sát thương diện rộng cho các thùng gỗ & TNT trong bán kính vụ nổ (hỗ trợ nổ dây chuyền).
   * @param {number} cx
   * @param {number} cy
   * @param {number} radius
   * @param {number} damage
   * @param {{ onCrateBreak?: (x: number, y: number) => void, onTntExplode?: (x: number, y: number, map: DungeonMap) => void }} [callbacks={}]
   */
  damageDestructiblesInRadius(cx, cy, radius, damage, callbacks = {}) {
    if (damage <= 0 || this.destructibles.size === 0) {
      return;
    }

    const snapshot = Array.from(this.destructibles.values());
    for (const obj of snapshot) {
      if (!obj || obj.exploded) {
        continue;
      }
      const dist = Math.hypot(obj.x - cx, obj.y - cy);
      if (dist <= radius + 16) {
        obj.hp -= damage;
        obj.hitFlashTimer = 0.1;
        if (obj.hp <= 0) {
          this.destroyDestructible(obj, callbacks);
        }
      }
    }
  }

  #rebuildDestructibles() {
    this.destructibles.clear();
    for (let row = 0; row < this.rows; row += 1) {
      for (let col = 0; col < this.cols; col += 1) {
        const tile = this.grid[row][col];
        if (tile === TILE_TYPES.CRATE || tile === TILE_TYPES.TNT) {
          const isTnt = tile === TILE_TYPES.TNT;
          const maxHp = isTnt ? 4 : 6;
          this.destructibles.set(`${col},${row}`, {
            col,
            row,
            x: col * this.tileSize + this.tileSize / 2,
            y: row * this.tileSize + this.tileSize / 2,
            type: isTnt ? 'tnt' : 'crate',
            hp: maxHp,
            maxHp,
            hitFlashTimer: 0,
            exploded: false,
          });
        }
      }
    }
  }

  /**
   * Vẽ bản đồ theo 2 lượt (Sàn + bóng chân tường -> Tường, Cột, Thùng, Cửa) giữ nguyên nét pixel sắc nét.
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    ctx.imageSmoothingEnabled = false;
    const s = this.tileSize;

    // Lượt 1: Vẽ toàn bộ mặt sàn trước (kể cả dưới chân cột/thùng) và bóng đổ mảnh dưới chân tường trên
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const tile = this.layout[row][col];
        if (tile === TILE_TYPES.WALL) {
          continue;
        }
        const x = col * s;
        const y = row * s;
        this.#drawFloorTile(ctx, x, y, s, col, row);

        if (tile === TILE_TYPES.SPIKES) {
          this.#drawSpikeTile(ctx, x, y, s);
        }

        if (row > 0 && this.layout[row - 1][col] === TILE_TYPES.WALL) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
          ctx.fillRect(x, y, s, 6);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
          ctx.fillRect(x, y + 6, s, 4);
        }
      }
    }

    // Lượt 2: Vẽ tường, cột đá và thùng gỗ từ trên xuống dưới để phần nhô 2.5D không bị ô khác đè mất
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const tile = this.layout[row][col];
        const x = col * s;
        const y = row * s;

        if (tile === TILE_TYPES.WALL) {
          this.#drawWallTile(ctx, x, y, s, col, row);
        } else if (tile === TILE_TYPES.PILLAR) {
          this.#drawPillarTile(ctx, x, y, s);
        } else if (tile === TILE_TYPES.CRATE) {
          const obj = this.destructibles.get(`${col},${row}`) ?? null;
          this.#drawCrateTile(ctx, x, y, s, obj);
        } else if (tile === TILE_TYPES.TNT) {
          const obj = this.destructibles.get(`${col},${row}`) ?? null;
          this.#drawTntTile(ctx, x, y, s, obj);
        }
      }
    }

    this.#drawRightGate(ctx);
  }

  /**
   * Kiểm tra ô gạch tại (col, row) có chặn di chuyển/đạn hay không.
   * @param {number} col
   * @param {number} row
   * @returns {boolean}
   */
  isSolidTile(col, row) {
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) {
      return true;
    }

    const tile = this.grid[row][col];
    return (
      tile === TILE_TYPES.WALL ||
      tile === TILE_TYPES.PILLAR ||
      tile === TILE_TYPES.CRATE ||
      tile === TILE_TYPES.TNT
    );
  }

  /**
   * Kiểm tra tọa độ pixel (x, y) có rơi vào ô gạch cứng hay không.
   * @param {number} x
   * @param {number} y
   * @returns {boolean}
   */
  isSolidAt(x, y) {
    const col = Math.floor(x / this.tileSize);
    const row = Math.floor(y / this.tileSize);
    return this.isSolidTile(col, row);
  }

  #drawRightGate(ctx) {
    const s = this.tileSize;
    const gateX = (this.cols - 1) * s;
    const gateY = 7 * s;
    const gateW = s;
    const gateH = 4 * s;
    const centerX = gateX + gateW / 2;
    const centerY = gateY + gateH / 2;

    ctx.save();

    // Khung đá hốc cửa hòa hợp tông đá nâu ấm ở chính giữa tường phải (cột 29, hàng 7-10)
    ctx.fillStyle = '#251e22';
    ctx.fillRect(gateX, gateY, gateW, gateH);
    ctx.fillStyle = '#8c736b';
    ctx.fillRect(gateX, gateY, gateW, 4);
    ctx.fillRect(gateX, gateY + gateH - 4, gateW, 4);
    ctx.fillStyle = '#594846';
    ctx.fillRect(gateX, gateY + 4, 4, gateH - 8);

    const innerX = gateX + 4;
    const innerY = gateY + 6;
    const innerW = gateW - 6;
    const innerH = gateH - 12;

    if (this.isLocked) {
      ctx.fillStyle = '#1b1116';
      ctx.fillRect(innerX, innerY, innerW, innerH);

      const doorClosedImg = assets.get('door_closed');
      if (doorClosedImg) {
        ctx.save();
        ctx.translate(centerX + 2, centerY);
        ctx.rotate(-Math.PI / 2);
        ctx.drawImage(doorClosedImg, -32, -16, 64, 32);
        ctx.restore();
      }

      // Song sắt đỏ báo hiệu cửa đang khóa chặt khi chưa dọn xong phòng
      ctx.fillStyle = 'rgba(92, 20, 20, 0.85)';
      ctx.fillRect(innerX, innerY + 18, innerW, 5);
      ctx.fillRect(innerX, innerY + innerH - 23, innerW, 5);

      for (let offset = 3; offset < innerW - 2; offset += 7) {
        ctx.fillStyle = '#2e0808';
        ctx.fillRect(innerX + offset - 1, innerY, 5, innerH);
        ctx.fillStyle = '#d32f2f';
        ctx.fillRect(innerX + offset, innerY, 3, innerH);
        ctx.fillStyle = '#ff5252';
        ctx.fillRect(innerX + offset, innerY, 1, innerH);
      }

      // Chốt khóa đỏ nổi bật ở giữa cửa
      ctx.fillStyle = '#2e0808';
      ctx.fillRect(innerX + 6, centerY - 7, 14, 14);
      ctx.fillStyle = '#ff5252';
      ctx.fillRect(innerX + 8, centerY - 5, 10, 10);
    } else {
      // Cổng mở sáng xanh ngọc báo hiệu đã dọn xong phòng
      ctx.fillStyle = '#0f2533';
      ctx.fillRect(innerX, innerY, innerW, innerH);

      const doorOpenImg = assets.get('door_open');
      if (doorOpenImg) {
        ctx.save();
        ctx.translate(centerX + 2, centerY);
        ctx.rotate(-Math.PI / 2);
        ctx.drawImage(doorOpenImg, -32, -16, 64, 32);
        ctx.restore();
      }

      ctx.fillStyle = 'rgba(79, 195, 247, 0.28)';
      ctx.fillRect(innerX + 2, innerY + 2, innerW - 4, innerH - 4);
      ctx.fillStyle = 'rgba(128, 222, 234, 0.50)';
      ctx.fillRect(innerX + 6, innerY + 6, innerW - 12, innerH - 12);

      ctx.fillStyle = '#80deea';
      ctx.fillRect(gateX, gateY + 6, 3, gateH - 12);
    }

    ctx.restore();
  }

  #drawFloorTile(ctx, x, y, s, col, row) {
    const h = hashTile(col, row);
    // Ưu tiên ~75% gạch floor_1 phẳng sạch, ~25% còn lại rải các viên gạch nứt/sứt góc
    let key = 'floor_1';
    if (h % 4 === 0) {
      key = FLOOR_VARIANT_KEYS[(h >>> 4) % FLOOR_VARIANT_KEYS.length];
    }

    const img = assets.get(key) ?? assets.get('floor_1');
    if (img) {
      ctx.drawImage(img, x, y, s, s);
      return;
    }

    // Dự phòng khối màu cũ nếu ảnh chưa sẵn sàng
    ctx.fillStyle = (col + row) % 2 === 0 ? '#2a2b36' : '#272833';
    ctx.fillRect(x, y, s, s);

    ctx.fillStyle = '#1f202a';
    ctx.fillRect(x, y, s, 1);
    ctx.fillRect(x, y, 1, s);

    if ((col * 7 + row * 13) % 5 === 0) {
      ctx.fillStyle = '#323442';
      ctx.fillRect(x + 8, y + 10, 4, 2);
      ctx.fillRect(x + 20, y + 22, 3, 2);
    }
  }

  #drawWallTile(ctx, x, y, s, col, row) {
    const h = hashTile(col, row);
    let wallKey = 'wall_mid';

    if (col === 0 && row > 0 && row < this.rows - 1) {
      wallKey = 'wall_edge_left';
    } else if (col === this.cols - 1 && row > 0 && row < this.rows - 1) {
      wallKey = 'wall_edge_right';
    } else if (row === 0 && col > 1 && col < this.cols - 2 && h % 7 === 0) {
      wallKey = h % 2 === 0 ? 'wall_hole_1' : 'wall_hole_2';
    }

    const wallImg = assets.get(wallKey) ?? assets.get('wall_mid');
    if (wallImg) {
      ctx.drawImage(wallImg, x, y, s, s);

      // Ghép thêm mép đỉnh đá (wall_top_mid) lên tường trên và dưới để tạo khối 2.5D rõ nét
      if (row === 0 || row === this.rows - 1) {
        const topRim = assets.get('wall_top_mid');
        if (topRim) {
          ctx.drawImage(topRim, 0, 12, 16, 4, x, y, s, 8);
        }
      }
      return;
    }

    // Dự phòng khối màu cũ
    ctx.fillStyle = '#5a5e72';
    ctx.fillRect(x, y, s, 22);
    ctx.fillStyle = '#7b8099';
    ctx.fillRect(x, y, s, 2);
    ctx.fillStyle = '#494d60';
    ctx.fillRect(x, y + 11, s, 1);
    const seamOffset = (col + row) % 2 === 0 ? 16 : 8;
    ctx.fillRect(x + seamOffset, y + 2, 1, 9);
    ctx.fillRect(x + ((seamOffset + 14) % s), y + 12, 1, 10);
    ctx.fillStyle = '#3d4052';
    ctx.fillRect(x, y + 22, s, 8);
    ctx.fillStyle = '#242633';
    ctx.fillRect(x, y + 30, s, 2);
  }

  #drawPillarTile(ctx, x, y, s) {
    const columnImg = assets.get('column');
    if (columnImg) {
      // Bóng tròn dẹt dưới chân cột đá
      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.beginPath();
      ctx.ellipse(x + s / 2, y + s - 2, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sprite column.png gốc 16x48: cắt thân đế và phần chóp bát giác phóng đúng 2x (không bóp méo)
      ctx.drawImage(columnImg, 0, 26, 16, 13, x, y + 6, s, 26);
      ctx.drawImage(columnImg, 0, 3, 16, 12, x, y - 8, s, 24);
      return;
    }

    // Dự phòng khối màu cũ
    ctx.fillStyle = '#191a24';
    ctx.fillRect(x + 2, y + s - 3, s - 4, 2);
    ctx.fillStyle = '#2b2e3c';
    ctx.fillRect(x + 2, y + 1, 28, 28);
    ctx.fillStyle = '#676c82';
    ctx.fillRect(x + 4, y + 3, 24, 18);
    ctx.fillStyle = '#8a90ab';
    ctx.fillRect(x + 4, y + 3, 24, 2);
    ctx.fillStyle = '#4b4f63';
    ctx.fillRect(x + 4, y + 21, 24, 6);
    ctx.fillStyle = '#575c70';
    ctx.fillRect(x + 9, y + 8, 14, 9);
  }

  #drawCrateTile(ctx, x, y, s, obj = null) {
    const crateImg = assets.get('crate');
    const isFlashing = Boolean(obj && obj.hitFlashTimer > 0);
    const isDamaged = Boolean(obj && obj.hp < obj.maxHp);

    if (crateImg) {
      // Bóng đổ nhẹ dưới chân thùng gỗ
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.beginPath();
      ctx.ellipse(x + s / 2, y + s - 2, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sprite crate.png gốc 16x24 (phần thân gỗ từ y=3..23) phóng đúng 2x đặt khít mép đáy ô 32x32
      ctx.drawImage(crateImg, 0, 3, 16, 21, x, y - 10, s, 42);
    } else {
      // Dự phòng khối màu cũ
      ctx.fillStyle = '#191a24';
      ctx.fillRect(x + 2, y + s - 2, s - 4, 2);
      ctx.fillStyle = '#4a2c16';
      ctx.fillRect(x + 2, y + 2, 28, 28);
      ctx.fillStyle = '#8c5830';
      ctx.fillRect(x + 4, y + 4, 24, 24);
      ctx.fillStyle = '#a86e3e';
      ctx.fillRect(x + 4, y + 4, 24, 2);
      ctx.fillStyle = '#7a4b27';
      ctx.fillRect(x + 7, y + 7, 18, 18);
      ctx.strokeStyle = '#543016';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 6, y + 6);
      ctx.lineTo(x + 26, y + 26);
      ctx.moveTo(x + 26, y + 6);
      ctx.lineTo(x + 6, y + 26);
      ctx.stroke();
    }

    // Vẽ 1-2 vết nứt pixel tối khi thùng gỗ đã chịu sát thương
    if (isDamaged) {
      ctx.fillStyle = '#241206';
      ctx.fillRect(x + 9, y + 8, 2, 7);
      ctx.fillRect(x + 11, y + 13, 4, 2);
      ctx.fillRect(x + 15, y + 15, 2, 6);
      if (obj.hp <= obj.maxHp * 0.5) {
        ctx.fillRect(x + 20, y + 7, 2, 6);
        ctx.fillRect(x + 18, y + 11, 3, 2);
      }
    }

    if (isFlashing) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
      ctx.restore();
    }
  }

  #drawTntTile(ctx, x, y, s, obj = null) {
    const isFlashing = Boolean(obj && obj.hitFlashTimer > 0);
    const sparkBlink = Math.floor(this.animTime * 10) % 2 === 0;

    // Bóng đổ tròn dưới chân thùng thuốc nổ
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(x + s / 2, y + s - 2, 13, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Viền tối tổng thể thùng TNT
    ctx.fillStyle = '#1b0c0c';
    ctx.fillRect(x + 3, y + 3, 26, 27);

    // Thân thùng sơn đỏ rực #d32f2f và mảng sáng/tối tạo khối trụ pixel
    ctx.fillStyle = isFlashing ? '#ffffff' : '#d32f2f';
    ctx.fillRect(x + 5, y + 5, 22, 23);

    if (!isFlashing) {
      ctx.fillStyle = '#ef5350';
      ctx.fillRect(x + 7, y + 5, 6, 23);
      ctx.fillStyle = '#9a1c1c';
      ctx.fillRect(x + 21, y + 5, 6, 23);
    }

    // 2 đai thép xám đậm trên và dưới
    ctx.fillStyle = isFlashing ? '#eeeeee' : '#455a64';
    ctx.fillRect(x + 4, y + 7, 24, 3);
    ctx.fillRect(x + 4, y + 22, 24, 3);
    ctx.fillStyle = isFlashing ? '#ffffff' : '#78909c';
    ctx.fillRect(x + 5, y + 7, 10, 1);
    ctx.fillRect(x + 5, y + 22, 10, 1);

    // Dải nhãn tối + chữ "TNT" màu vàng sáng ở chính giữa
    ctx.fillStyle = isFlashing ? '#ffd54f' : '#261010';
    ctx.fillRect(x + 5, y + 12, 22, 8);
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isFlashing ? '#ffffff' : '#ffeb3b';
    ctx.fillText('TNT', x + s / 2 + 0.5, y + 16.5);

    // Nắp trên và chấm ngòi cháy nhỏ lấp lánh trên đỉnh nắp
    ctx.fillStyle = '#3e2723';
    ctx.fillRect(x + 15, y + 1, 2, 4);
    ctx.fillStyle = sparkBlink ? '#ffeb3b' : '#ff5722';
    ctx.fillRect(x + 14, y - 1, 4, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 15, y, 2, 1);
  }

  #drawSpikeTile(ctx, x, y, s) {
    let phase = 0;
    if (this.isLocked) {
      if (this.spikeTimer >= 3.0) {
        phase = 3;
      } else if (this.spikeTimer >= 2.9) {
        phase = 2;
      } else if (this.spikeTimer >= 2.2) {
        phase = 1;
      }
    }

    const spikeImg = assets.get(`spikes_${phase}`);
    if (spikeImg) {
      ctx.drawImage(spikeImg, x, y, s, s);
    } else {
      // Dự phòng pixel art sắc nét cho 4 pha Bẫy gai
      ctx.fillStyle = '#1b1e29';
      ctx.fillRect(x + 4, y + 4, s - 8, s - 8);
      const holes = [
        [9, 9],
        [21, 9],
        [9, 21],
        [21, 21],
      ];
      for (const [hx, hy] of holes) {
        ctx.fillStyle = '#0e1017';
        ctx.fillRect(x + hx - 2, y + hy - 2, 5, 5);
        if (phase === 1) {
          ctx.fillStyle = '#90a4ae';
          ctx.fillRect(x + hx - 1, y + hy - 1, 3, 2);
        } else if (phase >= 2) {
          const tipH = phase === 2 ? 5 : 8;
          ctx.fillStyle = '#b0bec5';
          ctx.fillRect(x + hx - 1, y + hy - tipH + 2, 3, tipH);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x + hx, y + hy - tipH + 2, 1, tipH - 2);
        }
      }
    }

    // Pha 1 (Cảnh báo): viền cam nhạt nhấp nháy tinh tế báo bẫy sắp trồi
    if (phase === 1) {
      const blink = Math.floor(this.spikeTimer * 12) % 2 === 0;
      ctx.save();
      ctx.strokeStyle = blink
        ? 'rgba(255, 167, 38, 0.85)'
        : 'rgba(255, 112, 67, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 2.5, y + 2.5, s - 5, s - 5);
      ctx.restore();
    }
  }
}

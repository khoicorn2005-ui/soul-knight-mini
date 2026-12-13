// Hệ thống Buff Roguelike chọn 1 trong 3 khi chuyển tầng (1-1 -> 1-2 -> 1-3 -> 1-4 BOSS).

/**
 * Danh sách 8 Buff Roguelike đặc trưng của Soul Knight.
 */
export const BUFF_POOL = Object.freeze([
  Object.freeze({
    id: 'bounce',
    name: 'Đạn Nảy Tường',
    shortLabel: 'NẢY',
    icon: '↱',
    color: '#4fc3f7',
    description: 'Đạn của bạn nảy lại 1 lần khi chạm tường hoặc cột đá.',
  }),
  Object.freeze({
    id: 'shotgun_plus',
    name: 'Tăng Đạn Chùm',
    shortLabel: 'ĐẠN+',
    icon: '✦',
    color: '#ffb74d',
    description:
      'Shotgun, Pháp Trượng & Liệt Hỏa Kiếm thêm +2 tia; Súng đơn +1 DMG, Cận chiến +2 DMG.',
  }),
  Object.freeze({
    id: 'fire_rate',
    name: 'Xạ Thủ Thần Tốc',
    shortLabel: 'TỐC',
    icon: '⚡',
    color: '#fff176',
    description:
      'Tăng +22% tốc độ tấn công cho tất cả súng và vũ khí cận chiến.',
  }),
  Object.freeze({
    id: 'blue_shield',
    name: 'Khiên Lam Bất Bại',
    shortLabel: 'KHIÊN',
    icon: '🛡',
    color: '#64b5f6',
    description:
      'Khi vỡ Giáp, chặn toàn bộ sát thương dư không lọt vào Máu và miễn nhiễm 0.8s.',
  }),
  Object.freeze({
    id: 'max_hp',
    name: 'Trái Tim Chiến Binh',
    shortLabel: 'HP+',
    icon: '♥',
    color: '#ef5350',
    description: 'Tăng +2 Máu tối đa và hồi ngay lập tức 2 Máu.',
  }),
  Object.freeze({
    id: 'fast_shield',
    name: 'Hồi Giáp Cấp Tốc',
    shortLabel: 'GIÁP+',
    icon: '◈',
    color: '#80deea',
    description:
      'Tăng +1 Giáp tối đa và giảm thời gian chờ tự hồi Giáp từ 4s xuống 2.5s.',
  }),
  Object.freeze({
    id: 'magnet_energy',
    name: 'Nam Châm Ngọc',
    shortLabel: 'HÚT',
    icon: '◎',
    color: '#29b6f6',
    description:
      'Tăng gấp đôi tầm hút Ngọc năng lượng và mỗi viên hồi thêm +4 EN (+12 EN).',
  }),
  Object.freeze({
    id: 'swift_dash',
    name: 'Thân Pháp Ảo Ảnh',
    shortLabel: 'LƯỚT',
    icon: '»',
    color: '#66bb6a',
    description:
      'Giảm 30% hồi chiêu Kỹ năng (Space) và tăng +15% tốc độ di chuyển.',
  }),
]);

/**
 * Quản lý các Buff mà người chơi đã thu thập trong lượt chơi hiện tại.
 */
export class BuffManager {
  constructor() {
    this.activeBuffs = [];
  }

  /**
   * Kiểm tra xem người chơi đã sở hữu Buff có mã id hay chưa.
   * @param {string} id
   * @returns {boolean}
   */
  hasBuff(id) {
    return this.activeBuffs.some((buff) => buff.id === id);
  }

  /**
   * Lấy ngẫu nhiên tối đa count Buff chưa sở hữu bằng thuật toán xáo trộn Fisher-Yates.
   * @param {number} [count=3]
   * @returns {Array<object>}
   */
  getRandomChoices(count = 3) {
    const available = BUFF_POOL.filter((buff) => !this.hasBuff(buff.id));

    for (let i = available.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [available[i], available[j]] = [available[j], available[i]];
    }

    return available.slice(0, Math.min(count, available.length));
  }

  /**
   * Thêm Buff vào danh sách đang sở hữu và áp dụng ngay hiệu ứng tức thời cho player (nếu có).
   * @param {string} buffId
   * @param {object | null} [player=null]
   * @returns {object | null}
   */
  addBuff(buffId, player = null) {
    const buff = BUFF_POOL.find((item) => item.id === buffId);
    if (!buff || this.hasBuff(buffId)) {
      return null;
    }

    this.activeBuffs.push(buff);

    if (player) {
      if (buff.id === 'max_hp') {
        player.maxHp += 2;
        player.hp = Math.min(player.maxHp, player.hp + 2);
      } else if (buff.id === 'fast_shield') {
        player.maxShield += 1;
        player.shield = Math.min(player.maxShield, player.shield + 1);
      }
    }

    return buff;
  }

  /**
   * Xóa sạch toàn bộ Buff khi bắt đầu lượt chơi mới hoặc về Menu chính.
   */
  reset() {
    this.activeBuffs = [];
  }
}

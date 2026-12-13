// Cấu hình 3 Anh hùng chơi được (Hiệp Sĩ / Du Hiệp / Pháp Sư) với chỉ số, hoạt ảnh, vũ khí và kỹ năng [Space] riêng.

/**
 * Bản đồ thông tin chi tiết của 3 Anh hùng trong Soul Knight Mini.
 */
export const HEROES = Object.freeze({
  knight: Object.freeze({
    id: 'knight',
    name: 'Hiệp Sĩ',
    role: 'Hỏa Lực Bùng Nổ',
    accentColor: '#ffb74d',
    spriteIdlePrefix: 'knight_idle',
    spriteRunPrefix: 'knight_run',
    previewFile: './assets/images/dungeon/frames/knight_m_idle_anim_f0.png',
    maxHp: 7,
    maxShield: 6,
    maxEnergy: 100,
    speed: 205,
    startWeapons: Object.freeze(['pistol', 'shotgun']),
    skill: Object.freeze({
      id: 'dual_wield',
      name: 'Song Thủ',
      shortName: 'SONG THỦ',
      cooldown: 9.0,
      duration: 4.5,
      description:
        'Cầm 2 vũ khí cùng lúc trong 4.5 giây, nhân đôi hỏa lực mọi phát bắn và nhát chém.',
    }),
  }),
  rogue: Object.freeze({
    id: 'rogue',
    name: 'Du Hiệp',
    role: 'Cơ Động • Chí Mạng',
    accentColor: '#4dd0e1',
    spriteIdlePrefix: 'rogue_idle',
    spriteRunPrefix: 'rogue_run',
    previewFile: './assets/images/dungeon/frames/elf_m_idle_anim_f0.png',
    maxHp: 5,
    maxShield: 4,
    maxEnergy: 100,
    speed: 230,
    startWeapons: Object.freeze(['pistol', 'knight_sword']),
    skill: Object.freeze({
      id: 'dash',
      name: 'Lộn Nhào',
      shortName: 'LỘN NHÀO',
      cooldown: 1.5,
      duration: 0.18,
      description:
        'Lướt bất tử né mọi đạn đỏ & vụ nổ. Đòn đánh đầu tiên trong 1.8s sau khi lướt chắc chắn 100% Chí Mạng!',
    }),
  }),
  wizard: Object.freeze({
    id: 'wizard',
    name: 'Pháp Sư',
    role: 'Khống Chế • Sét Liên Hoàn',
    accentColor: '#ce93d8',
    spriteIdlePrefix: 'wizard_idle',
    spriteRunPrefix: 'wizard_run',
    previewFile: './assets/images/dungeon/frames/wizzard_m_idle_anim_f0.png',
    maxHp: 4,
    maxShield: 6,
    maxEnergy: 140,
    speed: 210,
    startWeapons: Object.freeze(['pistol', 'staff']),
    skill: Object.freeze({
      id: 'chain_lightning',
      name: 'Sét Liên Hoàn',
      shortName: 'SÉT CHÙM',
      cooldown: 6.5,
      duration: 0,
      description:
        'Phóng tia sét nhảy qua tối đa 4 kẻ địch gần nhất, gây 8 sát thương và làm Choáng quái trong 1.2 giây.',
    }),
  }),
});

/**
 * Danh sách 3 Anh hùng theo thứ tự hiển thị [1], [2], [3].
 */
export const HERO_LIST = Object.freeze([
  HEROES.knight,
  HEROES.rogue,
  HEROES.wizard,
]);

/**
 * Lấy cấu hình Anh hùng theo mã id (mặc định trả về Hiệp Sĩ).
 * @param {string} id
 * @returns {object}
 */
export function getHeroById(id) {
  return HEROES[id] ?? HEROES.knight;
}

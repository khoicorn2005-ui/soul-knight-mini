# Soul Knight Mini

![Version v1.2.0](https://img.shields.io/badge/Version-v1.2.0-3F7DE0?style=for-the-badge)
![HTML5 Canvas](https://img.shields.io/badge/HTML5-Canvas-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![Vanilla JS (ES Modules)](https://img.shields.io/badge/Vanilla%20JS-ES%20Modules-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-2EA44F?style=for-the-badge)

Tựa game hành động bắn súng & cận chiến hầm ngục **Roguelike Pixel Art 2D** lấy cảm hứng từ *Soul Knight*. Dự án được xây dựng 100% bằng **HTML5 Canvas** (`960×576`, lưới `30×18` ô `32×32` px, tắt làm mờ `imageSmoothingEnabled = false`) và **JavaScript thuần (ES Modules)** — **không sử dụng bất kỳ thư viện hay framework ngoài nào**.

> 🎮 [![Chơi ngay trên GitHub Pages](https://img.shields.io/badge/%E2%96%B6%20Ch%C6%A1i%20Ngay-GitHub%20Pages-2EA44F?style=for-the-badge)](https://khoicorn2005-ui.github.io/soul-knight-mini/)  
> Chơi trực tiếp trên trình duyệt tại: **https://khoicorn2005-ui.github.io/soul-knight-mini/**

---

## Ảnh chụp màn hình

| Chọn 3 Anh hùng | Chọn 1 trong 3 Buff Roguelike |
| :---: | :---: |
| ![Màn hình Chọn 3 Anh hùng](./assets/screenshots/heroes.png) | ![Chọn Buff Roguelike khi chuyển tầng](./assets/screenshots/buffs.png) |
| *Chọn Anh hùng (Hiệp Sĩ • Du Hiệp • Pháp Sư)* | *Chọn 1 trong 3 Buff Roguelike khi chuyển tầng* |

| Giao tranh Quái Tinh anh, Kỹ năng & Bẫy gai | Đấu Boss Vua Hầm Ngục (1-4) |
| :---: | :---: |
| ![Giao tranh Quái Tinh anh và kỹ năng](./assets/screenshots/combat.png) | ![Đấu Boss cuối Vua Hầm Ngục](./assets/screenshots/boss.png) |
| *Giao tranh Quái Tinh anh, Kỹ năng & Bẫy gai sàn* | *Đấu Boss cuối — Vua Hầm Ngục (Phòng 1-4)* |

| Máy bán hàng & Rương phẩm chất | Màn hình Start Menu |
| :---: | :---: |
| ![Máy bán hàng tự động và Rương phẩm chất](./assets/screenshots/shop.png) | ![Màn hình Start Menu](./assets/screenshots/menu.png) |
| *Máy bán hàng tự động & Rương vũ khí phẩm chất* | *Màn hình Start Menu* |

---

## Điểm nổi bật của phiên bản v1.2.0

### 1. 3 Anh hùng & Kỹ năng chủ động riêng (`Space`)

| Anh hùng | Vai trò | HP / SH / EN | Vũ khí khởi đầu | Kỹ năng chủ động `[Space]` |
| :--- | :--- | :---: | :--- | :--- |
| **Hiệp Sĩ** | Hỏa Lực Bùng Nổ | `7` / `6` / `100` | Súng Lục + Shotgun | **Song Thủ** *(4.5s, hồi 9.0s)*: Cầm 2 vũ khí cùng lúc, nhân đôi hỏa lực mọi phát bắn và nhát chém. |
| **Du Hiệp** | Cơ Động • Chí Mạng | `5` / `4` / `100` | Súng Lục + Kiếm Hiệp Sĩ | **Lộn Nhào** *(0.18s, hồi 1.5s)*: Lướt bất tử né đạn & vụ nổ; đòn đầu tiên trong 1.8s chắc chắn **100% Chí Mạng**. |
| **Pháp Sư** | Khống Chế • Sét Liên Hoàn | `4` / `6` / `140` | Súng Lục + Pháp Trượng | **Sét Liên Hoàn** *(hồi 6.5s)*: Phóng tia sét nhảy tối đa 4 kẻ địch, gây `8` DMG và **Choáng** 1.2s (làm chậm Boss). |

### 2. Hệ thống Chọn Buff Roguelike
Mỗi khi bước qua Cổng dịch chuyển sang tầng kế tiếp (`1-1 → 1-2 → 1-3 → 1-4 BOSS`), người chơi chọn **1 trong 3 Buff ngẫu nhiên** (không trùng lặp) từ bể **8 Buff kinh điển**:
- **Đạn Nảy Tường** (`↱`): Đạn người chơi (kể cả kiếm khí *Liệt Hỏa Kiếm*) nảy lại 1 lần khi chạm tường hoặc cột đá.
- **Tăng Đạn Chùm** (`✦`): Shotgun, Pháp Trượng & Liệt Hỏa Kiếm thêm `+2` tia; Súng đơn `+1 DMG`, Cận chiến `+2 DMG`.
- **Xạ Thủ Thần Tốc** (`⚡`): Tăng `+22%` tốc độ tấn công cho tất cả súng và vũ khí cận chiến.
- **Khiên Lam Bất Bại** (`🛡`): Khi vỡ Giáp, chặn toàn bộ sát thương dư không lọt vào Máu và miễn nhiễm `0.8s`.
- **Trái Tim Chiến Binh** (`♥`): Tăng `+2` Máu tối đa và hồi ngay lập tức `2` Máu.
- **Hồi Giáp Cấp Tốc** (`◈`): Tăng `+1` Giáp tối đa và giảm thời gian chờ tự hồi Giáp từ `4s` xuống `2.5s`.
- **Nam Châm Ngọc** (`◎`): Tăng gấp đôi tầm hút Ngọc năng lượng (`240px`) & Xu vàng, mỗi viên ngọc hồi `+12 EN`.
- **Thân Pháp Ảo Ảnh** (`»`): Giảm `30%` thời gian hồi chiêu Kỹ năng (`Space`) và tăng `+15%` tốc độ di chuyển.

### 3. Kho 7 Vũ khí, 5 bậc Phẩm chất màu & Chí mạng (`Crit`)
- **4 Vũ khí bắn xa:** `Súng Lục` *(0 EN)*, `Shotgun` *(3 EN, 5 tia)*, `Tiểu Liên` *(1 EN, liên thanh nhanh)*, `Pháp Trượng` *(4 EN, 3 cầu ma thuật)*.
- **3 Vũ khí Cận chiến (chém tan đạn quái & Boss):** `Kiếm Hiệp Sĩ` *(0 EN)*, `Búa Chiến` *(2 EN, quét rộng & đẩy lùi mạnh)*, `Liệt Hỏa Kiếm` *(1 EN, mỗi nhát chém vừa xóa đạn vừa phóng sóng kiếm khí)*.
- **5 bậc Phẩm chất chuẩn Soul Knight:** `Thường` (Trắng) → `Tốt` (Xanh lá) → `Hiếm` (Xanh dương) → `Sử Thi` (Tím) → `Huyền Thoại` (Cam vàng), hiển thị trên HUD vũ khí và hào quang Rương/Máy bán hàng.
- **Cơ chế Chí mạng (`Crit`):** Mọi vũ khí đều có tỉ lệ Chí mạng riêng (`12%`–`35%`), đòn Crit nhân **2× sát thương**, ánh sáng vàng nổi bật và số sát thương cỡ lớn.

### 4. Quái vật đa dạng, Quái Tinh anh (`Elite`), Boss & Môi trường tương tác
- **3 hệ quái thường:** Quái Cận chiến, Quái Đánh xa và **Quái Cảm tử (`Bomber`)** chạy nhanh, kích ngòi nổ tỏa đạn tròn khi áp sát hoặc khi bị tiêu diệt.
- **Quái Tinh anh (`Elite`):** Biến thể có hào quang tím-vàng, thanh máu gắn sao `★` (`2× HP`), chiêu thức cường hóa (Cận chiến `2 DMG`, Đánh xa bắn quạt 3 tia, Bomber nổ 8 tia) và rớt nhiều Ngọc năng lượng, Xu vàng cùng cơ hội rơi Bình hồi máu.
- **Boss cuối "Vua Hầm Ngục" (Phòng 1-4):** 3 chiêu thức luân phiên (đạn vòng tròn 2 đợt, tia đuổi cam, lướt áp sát cảnh báo laser) và **Pha Cuồng Nộ** khi máu dưới `50%`.
- **Môi trường tương tác:**
  - **Bẫy gai sàn** trồi thụt theo chu kỳ `4.3s` (có pha cảnh báo cam, lướt bất tử qua an toàn và tự động thu gọn khi dọn sạch phòng).
  - **Thùng gỗ phá hủy được** rớt Xu vàng, Ngọc năng lượng hoặc Bình hồi máu (`+2 HP`).
  - **Thùng thuốc nổ TNT** gây `18 DMG` diện rộng, xóa đạn địch quanh tâm nổ và kích nổ dây chuyền các thùng lân cận.
  - **Kinh tế Xu vàng & Máy bán hàng tự động** sau khi dọn sạch các phòng `1-1` đến `1-3` (Máy Hồi Máu `12 Xu` hoặc Máy Quay Vũ Khí Hiếm `18 Xu`).

### 5. Đồ họa Pixel Art, Âm thanh 8-bit & Trải nghiệm hoàn chỉnh
- Render sắc nét chuẩn pixel (`imageSmoothingEnabled = false`, `image-rendering: pixelated`), hoạt ảnh 4 khung hình cho mọi nhân vật, quái vật, đồng xu và bẫy gai.
- Âm thanh 8-bit Web Audio API (nạp sẵn `.wav` kèm tổng hợp dự phòng) với nút tắt/bật nhanh (`M`) lưu trạng thái qua `localStorage`.
- Đầy đủ VFX chiến đấu: tia lửa đầu nòng, giật vũ khí, rung màn hình, vòng sóng xung kích nổ, tia sét zig-zag 2 lớp, chữ nổi sát thương & Crit.
- **HUD 4 góc tự làm mờ độc lập (`Dynamic Opacity`)** khi nhân vật đi ngang qua, cùng trọn bộ luồng màn hình: **Start Menu → Chọn Anh hùng → Chiến đấu / Chọn Buff / Pause (`Esc` & tự tạm dừng khi rời tab) → Victory / Game Over**.

---

## Phím điều khiển

| Phím | Chức năng |
| :--- | :--- |
| `W` `A` `S` `D` / `Phím mũi tên` | Di chuyển 8 hướng (hỗ trợ trượt tường) |
| `Chuột trái` | Ngắm và bắn / chém cận chiến (giữ để tấn công liên tục) |
| `Space` | Kích hoạt Kỹ năng chủ động riêng của Anh hùng đang chọn |
| `Q` / `Cuộn chuột` | Đổi qua lại giữa 2 vũ khí đang mang |
| `E` | Mở Rương vũ khí / Mua hàng ở Máy bán hàng / Vào Cổng dịch chuyển |
| `1` `2` `3` | Chọn nhanh thẻ Anh hùng hoặc thẻ Buff Roguelike |
| `T` | Bật / tắt chế độ tự khóa mục tiêu (**Auto-Aim**) |
| `M` | Tắt / bật âm thanh 8-bit (hoặc bấm nút loa bên dưới canvas) |
| `Esc` | Tạm dừng / Tiếp tục (hoặc quay lại Start Menu từ màn hình Chọn Anh hùng) |
| `Enter` | Bắt đầu, xác nhận Chọn Anh hùng hoặc Chơi lại tại Victory / Game Over |

---

## Hướng dẫn tải & chạy trên máy

1. **Clone mã nguồn về máy:**

```bash
git clone https://github.com/khoicorn2005-ui/soul-knight-mini.git
cd soul-knight-mini
```

2. **Chạy qua máy chủ HTTP cục bộ (Local Server):**
   - **Cách 1 (Khuyên dùng — VS Code):** Cài đặt extension **Live Server**, nhấp chuột phải vào `index.html` và chọn **Open with Live Server**.
   - **Cách 2 (Python):** Mở terminal tại thư mục gốc dự án và chạy:

```bash
python -m http.server 8000
```

Sau đó mở trình duyệt truy cập `http://localhost:8000`.

> **Lưu ý:** Cần chạy qua Live Server hoặc HTTP local server thay vì mở trực tiếp `index.html` bằng giao thức `file://`, để tránh trình duyệt chặn tải **JavaScript ES Modules** (`import`/`export`), sprite `.png` và âm thanh `.wav` do chính sách **CORS**.

---

## Cấu trúc dự án

```text
soul-knight-mini/
├── index.html                    # Canvas 960x576 và các lớp overlay HTML (Menu, Hero, Buff, Pause, Victory, Game Over)
├── style.css                     # Giao diện retro pixel tối, thẻ Anh hùng, thẻ Buff & nút Mute
├── GDD.md                        # Tài liệu thiết kế game (Game Design Document)
├── ROADMAP.md                    # Lộ trình phát triển dự án
├── README.md                     # Tài liệu giới thiệu & hướng dẫn phiên bản v1.2.0
├── js/
│   ├── main.js                   # Vòng lặp chính, máy trạng thái, xử lý thùng gỗ/TNT & điều phối phòng chơi
│   ├── heroes.js                 # Cấu hình 3 Anh hùng (Hiệp Sĩ, Du Hiệp, Pháp Sư) & chỉ số/kỹ năng
│   ├── buff.js                   # Bể 8 Buff Roguelike & BuffManager
│   ├── map.js                    # Bản đồ 30x18, 4 bố cục phòng, vật thể phá hủy (thùng gỗ/TNT) & Bẫy gai 4.3s
│   ├── player.js                 # Điều khiển, kỹ năng riêng [Space], HP/Giáp/Năng lượng/Xu vàng & hoạt ảnh
│   ├── weapon.js                 # 7 vũ khí (4 súng + 3 cận chiến chém đạn), 5 bậc Rarity, Crit & AimSystem
│   ├── bullet.js                 # Quản lý đạn, nảy tường, đạn đuổi, đạn Crit & va chạm substep
│   ├── enemy.js                  # 3 hệ quái (Cận chiến, Đánh xa, Cảm tử Bomber), Quái Tinh anh & Choáng
│   ├── boss.js                   # Boss Vua Hầm Ngục 3 chiêu thức, Pha Cuồng Nộ & làm chậm
│   ├── loot.js                   # Ngọc năng lượng, Xu vàng, Bình hồi máu, Rương vũ khí, Máy bán hàng & Cổng
│   ├── ui.js                     # GameHUD 4 góc (Dynamic Opacity) & ScreenManager
│   ├── assets.js                 # Bộ nạp sprite Pixel Art hầm ngục (tương đối ./)
│   ├── audio.js                  # Hệ thống phát âm thanh 8-bit Web Audio API & lưu trạng thái Mute
│   └── vfx.js                    # Tia lửa, sóng xung kích nổ, tia sét zig-zag, rung màn hình & chữ nổi
└── assets/
    ├── audio/                    # Hiệu ứng âm thanh 8-bit (.wav)
    │   ├── chest.wav
    │   ├── dash.wav
    │   ├── explosion.wav
    │   ├── hit.wav
    │   ├── hurt.wav
    │   ├── pickup.wav
    │   ├── shoot.wav
    │   └── shotgun.wav
    ├── images/
    │   └── dungeon/
    │       └── frames/           # Sprite gạch nền, tường, cột, thùng, gai, 3 Anh hùng, quái, Boss & vũ khí
    └── screenshots/              # Ảnh chụp màn hình cho README
        ├── boss.png
        ├── buffs.png
        ├── combat.png
        ├── heroes.png
        ├── menu.png
        └── shop.png
```

---

## Lịch sử cập nhật

- **v1.2.0:** Thêm hệ thống chọn **3 Anh hùng** (`Hiệp Sĩ` Song Thủ, `Du Hiệp` Lộn Nhào 100% Crit, `Pháp Sư` Sét Liên Hoàn gây Choáng), **Quái Cảm tử (`Bomber`)**, biến thể **Quái Tinh anh (`Elite`)** và **Bẫy gai sàn** trồi thụt theo chu kỳ.
- **v1.1.0:** Thêm hệ thống chọn **1 trong 3 Buff Roguelike**, **3 Vũ khí cận chiến** có khả năng chém tan đạn địch, **5 bậc Phẩm chất màu**, cơ chế **Chí mạng (`Crit`)**, **Thùng gỗ vỡ rớt đồ**, **Thùng thuốc nổ TNT** nổ dây chuyền, **Xu vàng**, **Bình hồi máu** và **Máy bán hàng tự động**.
- **v1.0.0:** Ra mắt vòng lặp 4 phòng hầm ngục (`1-1` → `1-4 BOSS`), Boss **Vua Hầm Ngục**, 4 khẩu súng bắn xa, đồ họa Pixel Art 4 khung hình, âm thanh 8-bit, VFX chiến đấu & triển khai GitHub Pages.

---

## Ghi nguồn tài nguyên

- **Đồ họa Pixel Art:** [16x16 DungeonTileset II](https://0x72.itch.io/dungeontileset-ii) bởi **0x72** trên Itch.io (Giấy phép **CC0**).
- **Âm thanh 8-bit / 16-bit:** Tạo bằng [jsfxr](https://sfxr.me).

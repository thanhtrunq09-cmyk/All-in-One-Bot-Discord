# 🤖 TxH System - Advanced Discord Bot (v2.0.0)

**TxH System** là một hệ thống Bot Discord Private đa năng, tối ưu và bảo mật cao được xây dựng trên nền tảng **Node.js** và thư viện **Discord.js v14**. Bot tích hợp đầy đủ các công cụ quản lý từ cơ bản đến nâng cao bao gồm: Quản lý server, Hệ thống Ticket kèm Transcript, Quản lý đơn hàng tự động, Phát nhạc chất lượng cao (lách bản quyền/fix UDP), Hệ thống Tính điểm/Cấp độ (Leveling), và đặc biệt là bộ lọc **Anti-Spam thông minh** bảo vệ server tuyệt đối.

Hệ thống được thiết kế theo cấu trúc **Multi-Bot Architecture**, cho phép khởi chạy đồng thời hàng loạt Bot (Binh đoàn Bot) thông qua các tệp cấu hình độc lập chỉ với một script kích hoạt duy nhất.

---

## ✨ Các Tính Năng Cốt Lõi

### 1. 🛡️ Hệ Thống Anti-Spam & Bảo Mật Tuyệt Đối (`utils/antiSpam.js`)
* **Chống Ghost Ping / Khóa Mõm Tức Thì:** Tự động phát hiện và xóa ngay lập tức các tin nhắn chứa thẻ `@everyone` hoặc `@here` trái phép (kể cả dạng text thô). Đồng thời tự động **Timeout (Tạm giam)** kẻ vi phạm dựa trên cấu hình thời gian chỉ định.
* **Bộ Lọc Link Độc Hại & Bypass Link:** Quét nội dung tin nhắn dựa trên danh sách tên miền đen (`blacklistedDomains`). Tự động chuẩn hóa văn bản để phát hiện các hành vi cố tình chèn khoảng trắng, dấu chấm hoặc ký tự ẩn nhằm bypass bộ lọc.
* **Xử Lý Tài Khoản Clone:** Phân loại và kiểm tra tuổi thọ tài khoản (`cloneAgeDays`). Nếu tài khoản mới tạo dưới số ngày quy định đi spam link, hệ thống sẽ tự động thực thi hình phạt nặng hơn (Timeout thay vì nhắc nhở).
* **Chống Spam Ảnh (Rate Limiting):** Giới hạn số lượng tệp đính kèm trong một tin nhắn hoặc tần suất gửi ảnh trong một khoảng thời gian nhất định (`timeWindowMs`). Nếu vượt ngưỡng, bot sẽ tự động **xóa hàng loạt (Bulk Delete)** tin nhắn cũ của user đó trong phiên spam để làm sạch kênh chat.

### 2. 🎵 Hệ Thống Âm Nhạc Cao Cấp (`index.js`)
* **Tích Hợp API Đa Nền Tảng:** Hỗ trợ tìm kiếm theo tên bài hát hoặc phát trực tiếp qua đường dẫn **YouTube** và **SoundCloud** nhờ thư viện `play-dl`.
* **Bài Tẩy Sửa Lỗi UDP & Bản Quyền:** Tự động ép Node.js ưu tiên phân giải mạng **IPv4** (`dns.setDefaultResultOrder('ipv4first')`) giúp chống rớt kết nối thoại/mất tiếng đột ngột. Tự động chuyển hướng tìm kiếm sang SoundCloud nếu máy chủ YouTube chặn IP của VPS/Hosting.
* **Tự Động Điếc (Self-Deaf):** Ép bot tự điếc khi tham gia phòng voice giúp tối ưu đường truyền băng thông và giảm tải xử lý tín hiệu không cần thiết.

### 3. 🎫 Hệ Thống Ticket Hỗ Trợ & Lưu Lịch Sử (Transcript)
* **Khởi Tạo Ticket 1-1:** Tạo kênh hỗ trợ riêng biệt cho từng người dùng chỉ bằng một cú click chuột vào nút bấm Embed. Tự động đồng bộ phân quyền cho đội ngũ Support/Admin và ẩn kênh đối với thành viên thường.
* **Sao Lưu Toàn Bộ Transcript:** Khi Admin/Support xác nhận đóng ticket, hệ thống sẽ tự động cào (fetch) tối đa **500 tin nhắn gần nhất**, định dạng lại theo mốc thời gian (Múi giờ Việt Nam `Asia/Ho_Chi_Minh`) bao gồm cả liên kết ảnh đính kèm, xuất thành tệp tin `.txt` và gửi vào kênh Log Admin để lưu trữ làm bằng chứng đối chứng sau này.

### 4. 📦 Quản Lý Hàng Chờ Đơn Hàng Tự Động (`/lendon`)
* **Lên Đơn Nhanh Chóng:** Admin hoặc Support có thể sử dụng lệnh Slash `/lendon` ngay trong kênh Ticket của khách hàng để đẩy thông tin đơn lên bảng tổng.
* **Tự Động Sinh Mã & Trạng Thái:** Hệ thống tự động lấy tên của kênh Ticket hiện tại làm dữ liệu tham chiếu và tự động sinh ngẫu nhiên **Mã Đơn Hàng độc quyền** với tiền tố (Ví dụ: `TXH_68231`).
* **Bảng Điều Khiển Tương Tác:** Đơn hàng được hiển thị dưới dạng Embed trực quan kèm 2 nút bấm Duyệt (`✅`) hoặc Hủy (`❌`) giúp cập nhật trạng thái đơn hàng thời gian thực.

### 5. 🔑 Tích Hợp KeyAuth API (`utils/keyApi.js`)
* **Quản Lý License Key:** Lệnh `/genkey` hỗ trợ kết nối trực tiếp đến hệ thống xác thực từ xa qua API PHP để sinh mã bản quyền (Key Tool/Cheat/Bot) cho khách hàng, tùy biến linh hoạt số lượng, thời hạn, thiết bị (HWID) và ghi chú.

### 6. 📈 Hệ Thống Leveling & Thăng Cấp (`levels.json`)
* **Cơ Chế Chống Spam XP:** Tích hợp bộ đếm thời gian chờ (cooldown) cho mỗi tin nhắn hợp lệ để tránh tình trạng thành viên spam ký tự vô nghĩa nhằm cày cấp.
* **Tự Động Trao Role Phần Thưởng:** Khi thành viên đạt mốc cấp độ quy định, bot sẽ tự động tính toán cấp quyền và gán Role danh hiệu tương ứng.

### 7. 🚀 Binh Đoàn Multi-Bot Kích Hoạt Hàng Loạt (`start.js`)
* Khởi chạy song song không giới hạn số lượng bot dựa trên các file cấu hình khác nhau (`config.json`, `config2.json`...).
* Tích hợp tính năng **Delay 3 giây** (`setTimeout`) giữa mỗi chu kỳ khởi chạy tiến trình con (`child_process.fork`) nhằm giảm tải cho CPU Hosting/VPS không bị tràn bộ nhớ hoặc ngộp nghẽn băng thông lúc khởi động.

---

## 📁 Cấu Trúc Thư Mục Dự Án Chuẩn

Để tải source code lên GitHub một cách sạch sẽ và bảo mật, hãy tổ chức các tệp tin theo cấu trúc dưới đây:

```text
TxH-Bot/
├── utils/
│   ├── antiSpam.js       # Logic xử lý chống spam link, ảnh, tag bậy
│   ├── logger.js         # Xử lý tạo và đóng gói tin nhắn log gửi về Admin
│   └── keyApi.js         # Kết nối API KeyAuth từ xa để tạo mã bản quyền
├── config.example.json   # Tệp cấu hình mẫu (Dùng để share lên GitHub công khai)
├── config.json           # Tệp cấu hình thực tế (Chứa token thật - ĐÃ BỊ LOẠI TRỪ TRONG .GITIGNORE)
├── server_configs.json   # Cơ sở dữ liệu: Cấu hình riêng biệt của từng Server Guild
├── panels.json           # Cơ sở dữ liệu: Chứa nội dung các bảng giá/dịch vụ Embed
├── setups.json           # Cơ sở dữ liệu: Chứa giao diện mẫu của Ticket/Verify
├── giveaways.json        # Cơ sở dữ liệu: Theo dõi và xử lý vòng quay may mắn
├── levels.json           # Cơ sở dữ liệu: Lưu trữ XP và Level của toàn bộ thành viên
├── index.js              # Mã nguồn xử lý lõi (Core Engine), sự kiện và lệnh Slash
├── start.js              # Script kích hoạt tiến trình Multi-Bot chạy ngầm hàng loạt
├── package.json          # Định nghĩa thông tin dự án và các gói thư viện cài đặt
├── package-lock.json     # Tệp khóa phiên bản chi tiết của các dependencies
└── README.md             # Tài liệu hướng dẫn này
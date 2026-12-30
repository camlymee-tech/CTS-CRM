# CTS CRM — quy ước cho AI làm việc trên repo này

CRM nội bộ cho đội sale CTS Logistics (trước là TUKI agency Shopee/TikTok — còn sót tên `tuki` ở vài chỗ, giữ nguyên).
React 19 + Vite + Tailwind 4, backend là Supabase (Postgres + RLS, Auth, Storage, Edge Functions). Deploy web trên Vercel.

**Người làm dự án không phải lập trình viên.** Giải thích bằng tiếng Việt dễ hiểu, ưu tiên thay đổi nhỏ và an toàn,
không tự ý refactor lớn. Mọi chữ hiện cho người dùng viết bằng tiếng Việt có dấu.

## Kiểm tra trước khi báo xong
- `npm run build` phải chạy được.
- `npm run lint` phải **0 cảnh báo** (28/11 đã dọn hết). Cảnh báo báo nhầm (vd. effect cố ý chỉ tải 1 lần khi mở trang)
  thì tắt đúng dòng đó: `// oxlint-disable-next-line <luật> -- lý do`, không tắt cả file.
- Không có test tự động: sửa logic tính tiền / ngày / quyền thì tự chạy thử bằng ví dụ cụ thể và nói rõ đã thử gì.

## Dùng lại, đừng viết lại
| Việc | Dùng | Đừng |
|---|---|---|
| Chuẩn hoá số điện thoại | `chuanSo` trong `src/lib/sdt.js` | tự viết `replace(/\D/g…)` / xử lý đầu 84 |
| Kiểm tra vai trò | `laAdmin`, `laLeader`, `laSale`, `laMarketing`, `laQuanLy` (admin/leader), `laQuanLyKhach` (+ marketing) trong `src/lib/quyen.js` | viết `role === 'admin'` |
| Ai xem được dữ liệu của ai | `nhanSuXemDuoc`, `locNhanSu`, `phongCuaNguoi` trong `src/lib/quyen.js` (leader quản lý nhiều phòng: `phong_quan_ly` từ bảng `leader_phong_ban`, gắn bởi `ganPhongQuanLy`) | tự lọc theo phòng ban, so `p.phong_ban === me.phong_ban` |
| Ngày "hôm nay", định dạng ngày, cộng ngày/tháng | `src/lib/ngay.js` (`homNayLocal`, `ngayLocal`, `gioNgay`, `dinhDangNgay`, `congNgay`, `congThang`, `soNgayGiua`) | `new Date().toISOString().slice(0, 10)` — đó là giờ UTC, trước 7h sáng ra ngày hôm qua |
| Hiện lỗi cho người dùng | `loiDeHieu(error)` trong `src/lib/loi.js` | hiện thẳng `error.message` (tiếng Anh của database) |
| Danh sách nhân sự | `layNhanSu()` trong `src/lib/nhanSu.js` (nhớ tạm 1 phút) | `supabase.from('profiles').select(...)` ở từng trang |
| Danh sách khách đủ cột (Khách hàng, Checklist, Báo cáo của quản trị/leader) | `taiKhach(uid)` trong `src/lib/khoKhach.js` — nhớ trong tab, lần sau chỉ tải khách thêm/sửa (`updated_at`) + so "vân tay" (hàm DB `van_tay_khach`) | `layHet(() => supabase.from('customers').select('*'))` — mỗi lần ~1 MB, ngốn Egress gói miễn phí |
| Lấy hơn 1.000 dòng | `layHet(() => query)` trong `src/lib/layHet.js` (query phải có `.order` theo cột không trùng, vd. `id`) | gọi thẳng, hoặc `.limit(5000)` — Supabase vẫn chỉ trả 1.000 dòng, mất dữ liệu không báo |
| Màn hình chờ | `src/components/choTai.jsx`: khung xám theo dáng trang (`KhungTrang`, `KhungBang`, `KhungDong`, `DongBangCho`…), `VachTaiNgam` khi đã có số liệu và đang tải bản mới (tải lại sau khi lưu thì giữ nội dung đang hiện), `BaoCham` tự báo sau 8 giây | viết chữ "Đang tải..." trơ, hoặc hiện số 0 khi chưa tải xong |
| Trạng thái khách (tên, màu, khách chung, đã chốt…) | `useTrangThai()` trong `src/lib/StatusContext.jsx` (phần tải dữ liệu ở `StatusProvider.jsx`) | viết cứng mã trạng thái |

Đang sửa file nào mà thấy chỗ viết tay như cột "Đừng" thì đổi sang hàm dùng chung luôn (gom dần, không làm đợt lớn).

## Ghi dữ liệu
- Mọi lệnh `insert/update/delete/upsert` phải lấy `{ error }` và báo lỗi khi có — không được im lặng.
- Quyền thật nằm ở database (RLS). Lọc ở giao diện chỉ để hiển thị gọn, không thay được RLS.

## Database (Supabase)
- Không có Supabase CLI. Migration là file `supabase/migration_NN_ten.sql`, chạy trong SQL Editor. Từ 14/12 có **Supabase MCP**
  (`.mcp.json`, chỉ nối dự án CTS CRM `blfwakdshhevprrbmwuk`): Claude chạy được SQL — đọc thì tự làm, **ghi / đổi DB thật thì hỏi
  người dùng trước**; vẫn phải lưu file migration vào repo.
- Đổi database = tạo file migration **số tiếp theo** (hiện mới nhất là 64; `git pull` trước khi đặt số — người khác cũng thêm migration), viết sao cho **chạy lại nhiều lần vẫn an toàn**
  (`create … if not exists`, `drop policy if exists` rồi `create policy`, `create or replace function`).
  Đưa file cho người dùng chạy và nói rõ cần chạy — code mới không tự có bảng/cột mới.
- `supabase/schema.sql` và các migration trong repo **không đủ** để dựng lại database: thiếu 19, 20, 26, 27, 36 (bảng
  `muc_tieu_ngay`, `muc_tieu_so` — số 36 trong repo là file khác), 37–40, 46. **Cấu trúc thật** (bảng, hàm, trigger, RLS, cron)
  nằm ở `supabase/schema_thuc_te.sql` — ảnh chụp 14/12 qua MCP, chỉ để tra cứu, không chạy. Chạy migration mới xong thì chụp lại file này
  (đọc catalog qua MCP, so md5 từng phần); không chép mật khẩu / khoá bí mật vào.
- Quyền xem bảng con của khách (nhật ký, chăm sóc, đơn, hợp đồng, báo giá, ADS…) hỏi hàm trả danh sách mã, tính 1 lần mỗi lệnh (migration 64):
  `(select is_admin()) or customer_id in (select ds_khach_xem_duoc())`; lượt chăm sóc dùng `ds_khach_phu_trach()`, đơn dùng `ds_don_xem_duoc()` / `ds_don_cua_toi()`.
  Đừng viết `exists (select … from customers …)` trong policy: quyền lồng nhau làm database mất ~200 ms mỗi lệnh dù bảng trống.
  Sửa policy SELECT của `customers` thì sửa cả `ds_khach_xem_duoc` cho khớp.
- Hàm SQL mới tạo chỉ `authenticated` / `service_role` gọi được (đã thu hồi quyền của PUBLIC/anon).

## Edge Functions (`supabase/functions/`)
Deploy bằng cách dán code vào Supabase Dashboard → Edge Functions.
- `callio` — lịch sử cuộc gọi + ghi âm từ Callio. Secret `CALLIO_TOKEN`. Không lưu cuộc gọi vào DB (bảng `cuoc_goi` bỏ không dùng).
- `quan-ly-tai-khoan/` — tạo/sửa/khoá/xoá tài khoản nhân sự. "Xoá" = chuyển hết khách cho người nhận được chọn rồi khoá
  (hàm DB `chuyen_khach_va_khoa`, migration 52), không xoá hẳn. **Tên deploy trên Supabase là `quan-ly-tai-khoa`** (thiếu "n")
  và `TeamPage.jsx` gọi đúng tên đó. Đừng sửa cho khớp tên thư mục.
- Token / service key chỉ nằm trong secret của Supabase, không bao giờ đưa xuống trình duyệt hay vào repo.

## Cấu trúc
- `src/App.jsx` — đăng nhập + chuyển trang. Trang đang mở ghi trên địa chỉ web dạng `#/khach-hang` (bảng `DUONG_DAN`),
  hồ sơ khách là `#/khach-hang/<id>`. Chỉ đọc hash bắt đầu bằng `#/` — đừng đụng hash khác (link đặt lại mật khẩu của
  Supabase dùng `#access_token=…`). Mỗi trang nạp bằng `React.lazy` (chỉ tải khi mở). Menu ở `src/components/Sidebar.jsx`.
  App chỉ vẽ các trang khi đã tải xong hồ sơ người đăng nhập → trong trang `currentProfile` luôn có (không null);
  không tải được hồ sơ thì App hiện màn báo lỗi có nút Thử lại / Đăng xuất.
- Trang đang dùng: Checklist (`ChecklistPage`, `MucTieuNgay`), Khách hàng (`CustomerList` + `khachHang/`, hồ sơ
  `CustomerDetail` + `hoSoKhach/` mỗi tab một file, `CustomerForm`, `TaiKhachLenModal`, `ChiaKhachModal`, `OrderForm`),
  Báo cáo (`BaoCaoPage` + `baoCao/`, số liệu tính ở `lib/baoCao.js`; tab Đánh giá NV mới = `baoCao/DanhGiaNvMoi.jsx`
  + `lib/danhGiaNvMoi.js` + hàm DB `danh_gia_nv_moi`, migration 55), Tính giá bán (`BaoGiaPage`),
  Tài liệu, Đào tạo, Thông báo, Nhân sự (`TeamPage`, chỉ admin/leader).
- **Vai trò Marketing + phân loại khách (SRS.3, migration 57–59)**: cột `customers.phan_loai` = `marketing` / `tu_tim` (khách cũ = Tự tìm;
  khách chưa có cột trong bộ nhớ tab → `phanLoaiCua` trong `lib/constants.js` coi là Tự tìm). Marketing chỉ thấy / sửa khách Marketing
  (RLS `customers_chan_mkt` RESTRICTIVE), không có phòng ban, không có Checklist / Tổng quan / Mục tiêu / Đánh giá NV mới.
  Nguồn: Tự tìm dùng `kenh_nguon`, Marketing dùng `nguon_mkt`; dịch vụ quan tâm = `dich_vu` (Ký gửi / Order). Lý do bỏ: `ly_do_bo`, `ghi_chu_bo`
  (database bắt nhập khi chuyển sang KH bỏ — migration 58). Báo cáo mục tiêu và Đánh giá NV mới chỉ tính khách Tự tìm.
  Tab Báo cáo Marketing = `baoCao/BaoCaoMarketing.jsx` + `lib/baoCaoMarketing.js` + hàm DB `bao_cao_marketing` (trạng thái tại cuối kỳ dựng từ nhật ký).
- Trang Khách hàng lấy hết khách (qua kho `lib/khoKhach.js`) rồi lọc / phân trang trên trình duyệt (~9.000 khách, 12/2026). Cột nhật ký /
  chăm sóc gần nhất + số lượt lấy qua `lib/tomTatKhach.js` (hàm DB `tom_tat_khach_tu`, migration 56: lần sau chỉ trả khách có hoạt động mới,
  tổng lượt chăm sóc lệch hoặc quá 30 phút thì tải lại hết; chưa có hàm thì dùng `tom_tat_khach` / cách cũ).
- Mở CRM lần đầu: App tải mã + dữ liệu trang đang mở (Checklist / Khách hàng) cùng lúc với hồ sơ người đăng nhập (`lib/taiSan.js`: `datSan` / `laySan`, mỗi kết quả dùng 1 lần).
  Phông chữ nằm trong `src/assets/phong` (không gọi Google Fonts); `vercel.json` cho trình duyệt nhớ file trong `/assets` (tên file đổi mỗi lần nội dung đổi).
- Từ 30/12/2026 dùng gói Supabase Pro + máy Micro (Egress 250 GB/tháng, sao lưu hằng ngày), vẫn giữ nếp tiết kiệm bên dưới.
- **Egress gói Supabase miễn phí chỉ 5 GB/tháng** (12/2026 đã dùng ~2 GB sau ~1 tuần). Đừng thêm chỗ tải hết một bảng lớn mỗi lần mở trang /
  mỗi lần đếm: tải đúng phần cần (lọc ở database, hàm DB trả kết quả gọn) hoặc chỉ tải phần đổi.
- Nhắc việc (trang Checklist + số trên menu): dữ liệu tải bằng `taiDuLieuNhacViec`, đếm bằng `demViecCan` (`lib/nhacViec.js`).
  Lần đổi trạng thái gần nhất lấy bằng hàm DB `moc_doi_trang_thai`; số trên menu chỉ tải khách có thể được đếm (hẹn hôm nay,
  trạng thái báo giá / hẹn đi đơn, có hợp đồng) — vài chục khách, không tải hết.
  Checklist tải xong tự đưa số sang App; App chỉ tự đếm lại khi chuyển trang và lần đếm trước đã quá 2 phút.
- Trang lớn thì tách: file trang giữ state + tải dữ liệu, phần hiển thị vào thư mục con, phần tính toán vào `src/lib/`.
- `src/components/ui.jsx` — Button, Input, Select, Modal, Badge… dùng chung.
- `src/lib/` — logic không có giao diện (tính giá, báo cáo, lọc khách, Excel, nhắc việc, tái ký ADS, gọi Callio…).
- Xuất hợp đồng Word/PDF và sửa Bên B đã gỡ (28/11, tab Hợp đồng bị ẩn từ 17/11). Cần lại thì lấy từ git trước commit gỡ.
- Thư viện nặng (`xlsx`, `exceljs`, `jspdf`, `html2canvas`) luôn `await import(...)` lúc cần, không import ở đầu file.
- Thêm trang mới: tạo component, thêm vào `NAV` trong `Sidebar.jsx`, vào `DUONG_DAN` + `lazy(...)` trong `App.jsx`.
  Trang bỏ khỏi menu thì xoá file luôn, đừng để code chết (vẫn lấy lại được từ git).

## Git
- Commit message tiếng Việt, ngắn gọn, nói thay đổi gì cho người dùng.
- Không commit `.env`.

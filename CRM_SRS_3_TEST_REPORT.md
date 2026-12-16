# CRM SRS.3 — Test report (Vai trò Marketing, phân loại khách, Báo cáo Marketing)

- **Nhánh / commit gốc:** `srs3-marketing`, tách từ `main` @ `78234d9` (thay đổi chưa commit lúc chạy test).
- **Môi trường:** web chạy trên máy (`npm run dev`, localhost:5173) và bản build (`vite preview`, localhost:4317) nối database thật **CTS CRM** (`blfwakdshhevprrbmwuk`). Không có database thử: người dùng cho phép tạo tài khoản / khách / nhật ký giả `QA-SRS3…` rồi xoá (15/12/2026).
- **Ngày chạy:** 15/12/2026, múi giờ nghiệp vụ Asia/Ho_Chi_Minh (UTC+7).
- **Tài liệu:** `CRM_SRS_3.md`, `CRM_SRS_3_TEST_PLAN.md` (bản rà soát lần 2).
- **Kết luận:** 96/96 test case chức năng **PASS**. Regression: 8 PASS, 2 PASS một phần, 1 NOT_RUN (xem cuối báo cáo). **DONE cho phần code + database**. Còn 1 việc khi đưa lên: chạy migration 58 **cùng lúc** deploy web mới.

## Quyết định Q01–Q15

Người xác nhận: chủ dự án (người dùng), 15/12/2026 — "làm theo đề xuất end to end". Nội dung:

| Q | Quyết định |
|---|---|
| — | Không có vai trò TBP. Dịch vụ quan tâm dùng lại cột `dich_vu`, chỉ Ký gửi / Order, chọn 1. |
| Q01 | Chỉ Quản trị đổi được phân loại sau khi tạo; có ghi nhật ký "Đổi phân loại". Sale sửa khách Marketing không làm đổi phân loại. |
| Q02 | Khách cũ = Tự tìm, giữ nguyên nguồn / dịch vụ trống. Nguồn + dịch vụ chỉ bắt buộc khi tạo mới qua form. |
| Q03 | Marketing chọn được cả 4 vai trò (Quản trị / Leader / Sale, không chọn tài khoản Marketing). Thứ tự: Quản trị → Leader1 → sale của Leader1 → Leader2 → … → sale phòng chưa có leader. |
| Q04 | Giữ mẫu import SRS.1; khách import luôn là Tự tìm, không bắt dịch vụ. Khoá nút tải file với Marketing; database chặn Marketing tạo khách Tự tìm. |
| Q05 | Khách bỏ cũ được để trống lý do. Chỉ bắt nhập khi chuyển **mới** sang KH bỏ, hoặc sửa lý do / ghi chú khi đang bỏ. Rời KH bỏ thì giữ lý do cũ. |
| Q06 | 2 cột hiện sẵn. Phân loại trước Tên khách, Dịch vụ sau Trạng thái. Excel thêm 2 cột ở cuối. |
| Q07 | "Quá 15 phút" = khách Marketing tạo > 15 phút (so sánh "quá", 15:00 chưa tính) và chưa từng đổi trạng thái (theo nhật ký). Chỉ là bộ lọc, không tự thu hồi / thông báo. |
| Q08 | Quản trị + Marketing xem toàn bộ khách Marketing; Leader xem các phòng mình quản lý; Sale không có tab / không có ma trận. |
| Q09 | Cả 3 ma trận chỉ tính KH chốt. |
| Q10 | Giờ VN. "7 ngày" = hôm nay + 6 ngày trước, "30 ngày" tương tự. Có "Tất cả"; Phòng / Sale mặc định "Tất cả"; Ngày tạo mặc định Hôm nay. Cuối kỳ = hết ngày cuối; kỳ đang chạy = lúc xem. |
| Q11 | KH bỏ = trạng thái bỏ. Tổng quan 6 ô; tỷ lệ chuyển đổi / tỷ lệ bỏ nằm ở bảng phòng và bảng sale. |
| Q12 | Thời gian xử lý = lần đầu rời "Chưa liên hệ" − lúc tạo, chỉ tính khi lần đó ≤ cuối kỳ; không có → không tính (không coi là 0). TB có trọng số theo khách. Hiện "13 phút 27 giây", không có hiện "—". |
| Q13 | Tính cho người phụ trách hiện tại. Thu hồi tính cho người bị chuyển đi (sale_cu), kể cả khi người đó hết khách; sự kiện tính theo giờ sự kiện trong [đầu kỳ, cuối kỳ]. Khách của leader → phòng chính của leader; khách của Quản trị → dòng "Quản trị". Chuyển cho Quản trị / Leader cũng tính thu hồi. Chỉ đếm khi người chuyển là Marketing. |
| Q14 | Không làm báo cáo gọi / Zalo / lý do kết thúc data. |
| Q15 | Dùng lại `tyLeMaTran` (ô cuối = 100% − 11 ô, nếu âm thì chia theo phần dư); mỗi ma trận chia cho tổng của chính nó. |

## Thay đổi

- **Database:** `migration_57_vai_tro_marketing.sql` (vai trò marketing, 4 cột khách, 3 cột nhật ký, trigger `kiem_tra_khach_srs3`, nhật ký ghi vai trò người làm, RLS `customers_chan_mkt` + 8 policy `*_mkt`, tra SĐT không lộ khách Tự tìm cho Marketing), `migration_58_bat_buoc_ly_do_bo.sql` (bắt nhập lý do bỏ), `migration_59_bao_cao_marketing.sql` (`bao_cao_marketing`, Đánh giá NV mới bỏ khách MKT, `team_khach` thêm `phan_loai`).
- **Edge Function** `quan-ly-tai-khoa` (thư mục `quan-ly-tai-khoan/`): nhận vai trò marketing, Marketing không có phòng ban. Đã deploy (bản 9).
- **Web:** form tạo khách (phân loại khoá theo vai trò, nguồn theo loại, dịch vụ, sale phụ trách theo thứ tự Q03), hồ sơ khách (lý do bỏ), danh sách (2 cột, lọc phân loại, lọc quá 15 phút, Excel), menu / chuyển hướng cho Marketing, trang Nhân sự (vai trò Marketing), Báo cáo (lọc phân loại ở Tổng quan, 2 ma trận, Báo cáo mục tiêu chỉ Tự tìm, tab Báo cáo Marketing mới), chia khách (không chia cho Marketing).
- Sửa thêm khi test: file Excel danh sách, cột "Nguồn khách hàng" của khách Marketing đang trống → nay hiện Nguồn data MKT (`lib/danhSachKhach.js`).

## Migration và dữ liệu

- **57:** đã chạy 15/12 (MCP). Kiểm tra: 15.428 khách → 15.428 Tự tìm, 0 khách rỗng phân loại, 9 policy mkt, trigger có.
- **59:** đã chạy 15/12 (MCP). Tương thích web cũ (`team_khach` chỉ thêm cột cuối; `danh_gia_nv_moi` cho kết quả giống hệt khi toàn khách Tự tìm — xem REG-05).
- **58: CHƯA chạy** (web cũ chưa có ô lý do bỏ → chạy sớm thì sale không chuyển được sang KH bỏ). Đã kiểm thử đầy đủ bằng cách áp tạm trong giao dịch tự huỷ (TC-023…026). Chạy cùng lúc deploy web.
- `supabase/schema_thuc_te.sql` đã chụp lại sau 57 + 59 (46 hàm, 114 + 5 policy, so md5 từng hàm / policy với database: khớp).
- **Fixture:** 4 phòng QA3-P1 / P2 / P3 / ORDER0 (ORDER0 không có khách); 9 tài khoản tạo qua Edge Function như trang Nhân sự: M (Marketing, không phòng), L1 (leader P1, quản P1 + P2), L2 (leader P3), S1, S2, SZ (sale P1, SZ không có khách), S3 (P2), S4 (P3), S6 (ORDER0). 10 khách Marketing K01–K10 tạo bằng tài khoản M (qua API + form), 4 khách Tự tìm T01–T04, 4 khách import. Trạng thái / chuyển sale qua API và giao diện bằng đúng tài khoản có quyền.
- **Lịch sử (kỳ đã đóng):** không ghi được nhật ký giờ quá khứ qua app → dùng **giao dịch SQL tự huỷ** (tạo khách + nhật ký lùi ngày 09–11/12, gọi hàm dưới phiên Marketing / Leader / Sale bằng `set local role authenticated` + `request.jwt.claims`, rồi `raise exception` để rollback). Đã kiểm tra sau mỗi lần: không còn dòng nào.
- **Đã xoá toàn bộ** sau test: 0 tài khoản QA (kể cả auth.users), 0 khách QA (22), 0 nhật ký mồ côi, 0 phòng QA, 0 thông báo. Tổng khách về 15.428 = đúng số lúc chạy migration 57; 0 khách Marketing.
- **Quy tắc an toàn:** mọi thao tác ghi khi test chỉ chạm dữ liệu QA. So sánh trên dữ liệu thật (REG-05) chỉ đọc và chỉ trả về md5 / số đếm.

## Lệnh

- Unit (logic báo cáo, ma trận, bộ lọc): `node --import ./reg.mjs test_mkt.mjs` (31/31), `test_loc.mjs` (9/9), `test_mt2.mjs` (6/6) — `reg.mjs` nạp thẳng `src/lib/*.js`, thay `supabaseClient` bằng bản giả.
- E2E (Playwright + Edge headless, đăng nhập từng tài khoản QA): `b2_quyen` 29/29 · `b3_trang_thai` 13/13 · `b4_giao_dien` 35/38 (3 lỗi kịch bản, chạy lại ở b5) · `b5_bo_sung` 7/7 · `b6_bao_cao_mkt` 36/36 + Excel 1/1 · `b9_import_xuat` 9/9.
- SQL tự huỷ: lịch sử báo cáo (b7, 9 mục), migration 58 + xoá sale (b8, 6 mục), so Đánh giá NV mới cũ / mới (REG-05).
- `npm run build` ✓ · `npm run lint` 0 cảnh báo.
- Ảnh chụp màn hình + file Excel tải về: thư mục scratchpad của phiên (không đưa vào repo).

## Kết quả từng test

Ký hiệu bằng chứng: **API** = gọi Supabase bằng phiên đăng nhập thật của app (chịu RLS) · **UI** = Playwright trên giao diện · **SQL** = giao dịch tự huỷ dưới phiên người dùng · **Unit** = chạy hàm trong `src/lib`.

| ID | Req | Kỳ vọng | Thực tế | KQ | Bằng chứng |
|---|---|---|---|---|---|
| TC-001 | 16.01 | Tạo tài khoản Marketing | Tạo qua Edge Function, không phòng ban; trang Nhân sự hiện vai trò Marketing | PASS | API b1, UI b4 |
| TC-002 | 16.01 | Vai trò cũ không đổi | Leader / sale QA tạo + đăng nhập bình thường, quyền như cũ (TC-004); ràng buộc vai trò chỉ thêm `marketing` | PASS | API b2, UI b4 |
| TC-003 | 16.02 | MKT chỉ thấy khách MKT | Danh sách 10/10 khách MKT; mở theo id / sửa / xoá / nhật ký / chăm sóc khách Tự tìm = 0; tra SĐT khách chốt Tự tìm không lộ thông tin | PASS | API b2, UI b4 |
| TC-004 | 16.02 | Phạm vi theo vai trò | S1 thấy 3/10 khách MKT của mình; L1 thấy P1 + P2 cả 2 loại, không thấy P3; L2 chỉ P3; Quản trị thấy hết | PASS | API b2 |
| TC-005 | 16.02 | Lọc Tự tìm không lộ dữ liệu | MKT gửi `phan_loai=tu_tim` (API) và chọn lọc Tự tìm (UI): 0 khách | PASS | API b2, UI b4 |
| TC-006 | 16.03 | MKT không có Checklist / Tổng quan / Mục tiêu / Đánh giá NV | Menu không có Checklist, Nhân sự; gõ `#/checklist` → về Khách hàng; Báo cáo chỉ 1 tab; API team_* rỗng, danh_gia_nv_moi bị chặn, mục tiêu người khác 0 dòng | PASS | UI b4, API b2 |
| TC-007 | 16.03 | Quản trị giữ tab cũ | 3 tab cũ + tab Báo cáo Marketing | PASS | UI b4 |
| TC-008 | 17.01 | MKT chỉ tạo khách MKT | Form: Phân loại = Marketing (khoá); API tạo Tự tìm / không ghi phân loại: bị chặn | PASS | UI b4, API b2 |
| TC-009 | 17.01 | Vai trò khác chỉ tạo Tự tìm | Form Sale: Tự tìm (khoá); không ghi → Tự tìm; Sale tạo khách MKT qua API: bị chặn | PASS | UI b4, API b2 |
| TC-010 | 17.01 | Khách cũ → Tự tìm, không mất dữ liệu | 15.428 khách đều Tự tìm, 0 rỗng; nguồn / trạng thái / sale không đổi. Chạy lại migration: xem REG-08 | PASS | SQL |
| TC-011 | 17.01 | Đổi phân loại theo Q01 | MKT / Sale đổi phân loại: bị chặn; Sale sửa tên khách MKT: phân loại / nguồn / dịch vụ giữ nguyên | PASS | API b2 |
| TC-012 | 17.02 | Nguồn theo loại | Form MKT: Facebook / Zalo / Hotline / Event; form Sale: 4 nguồn tự tìm; tạo 10 khách đủ trường; tạo qua form lưu đúng | PASS | API b2, UI b4 |
| TC-013 | 17.02 | Bắt buộc + đúng nguồn | Thiếu nguồn / nguồn lạ / nguồn tự tìm vào khách MKT / đổi sang Tự tìm mà còn nguồn MKT: bị chặn; form báo "Vui lòng chọn Nguồn data MKT." | PASS | API b2, UI b5 |
| TC-014 | 17.02 | Khách cũ không bị điền bừa | 15.265 nguồn trống, 15.429 dịch vụ trống giữ nguyên; 0 khách cũ có nguồn MKT / lý do bỏ | PASS | SQL |
| TC-015 | 17.03 | Dịch vụ quan tâm | Mặc định trống, Ký gửi / Order | PASS | UI b4 |
| TC-016 | 17.03 | Bắt buộc, chọn 1 | Thiếu / lạ / 2 dịch vụ: bị chặn; form báo lỗi, không tự chọn | PASS | API b2, UI b5 |
| TC-017 | 17.04 | Danh sách sale phụ trách | Mặc định trống, nhãn "Họ tên - Vai trò - Phòng", không có tài khoản Marketing | PASS | UI b4 |
| TC-018 | 17.04 | Bắt buộc sale | Thiếu sale: API chặn, form báo lỗi, không tạo khách | PASS | API b2, UI b5 |
| TC-019 | 17.04 | Theo Q03 | MKT giao trực tiếp cho sale / leader / Quản trị (K01–K10), chuyển giao lại được; thứ tự như TC-082 | PASS | API b2–b3, UI b4 |
| TC-020 | 17.05 | MKT không import | Nút "Tải file lên" khoá, có ghi chú chỉ áp dụng KH tự tìm; API MKT tạo Tự tìm bị chặn | PASS | UI b4/b9, API b2 |
| TC-021 | 17.05 | Vai trò khác import được | Form Sale: nút dùng được | PASS | UI b4 |
| TC-022 | 17.05 | Import không ép trường mới | Khách import: Tự tìm, Chưa liên hệ, nguồn trống giữ trống, dịch vụ trống, sale = người import | PASS | UI b9 + SQL |
| TC-023 | 18.01 | Chuyển sang KH bỏ cần lý do | UI: hiện 2 ô (lý do mặc định trống, 2 lựa chọn), lưu đủ → 1 nhật ký trạng thái + 1 nhật ký lý do, mở lại hiện sẵn. DB (58): thiếu cả hai bị chặn, đủ thì lưu | PASS | UI b3, SQL b8 |
| TC-024 | 18.01 | Thiếu 1 ô / khoảng trắng | UI + DB: thiếu ghi chú / ghi chú toàn khoảng trắng / thiếu lý do đều bị chặn, không lưu một phần | PASS | UI b3, SQL b8 |
| TC-025 | 18.01 | Huỷ chọn bỏ, xoá lý do | Huỷ chọn KH bỏ: không bắt nhập; DB: đang bỏ mà xoá lý do → bị chặn | PASS | UI b3, SQL b8 |
| TC-026 | 18.01 | KH bỏ cũ (Q05) | Bỏ cũ không lý do: sửa tên được; rời bỏ được; quay lại bỏ phải nhập; chỉ sửa ghi chú phải đủ cả hai | PASS | SQL b8 |
| TC-027 | 19.01 | 2 cột mới, vị trí | Phân loại trước Tên, Dịch vụ sau Trạng thái; giá trị đúng dữ liệu | PASS | UI b4 |
| TC-028 | 19.01 | Cột hiển thị | Bật / tắt riêng 2 cột, cột khác giữ; mặc định hiện, tải lại vẫn hiện | PASS | UI b4 |
| TC-029 | 19.02 | Lọc phân loại | Tất cả (mặc định) / Marketing / Tự tìm | PASS | UI b4 |
| TC-030 | 19.02 | Đổi lọc khi ở trang 2 | Trang 2 (50 dòng) → lọc Marketing: về trang 1, đủ 10 khách; bỏ lọc vẫn 50 dòng / trang | PASS | UI b9 |
| TC-031 | 19.03 | Mốc 15 phút | 14:59 và 15:00 không vào, 15:01 vào; đã đổi trạng thái / Tự tìm không vào | PASS | Unit |
| TC-032 | 19.03 | Lọc quá 15 phút | Chỉ K01, K02 (còn Chưa liên hệ); 8 khách đã đổi trạng thái bị loại. (Lần đầu b4 FAIL do kịch bản chạy khi khách mới ~10 phút; chạy lại b5 sau 15 phút) | PASS | UI b5 |
| TC-033 | 19.03 | Ai thấy ô lọc | MKT / Leader / Quản trị thấy; Sale không | PASS | UI b4 |
| TC-034 | 19.03 | Kết hợp lọc | Tự tìm + quá 15 phút (MKT): 0 khách | PASS | UI b5 |
| TC-035 | 20.01 | Lọc phân loại ở Tổng quan | Có ô Tất cả / Marketing / Tự tìm; tổng khách hôm nay: Tất cả 557 = MKT 9 + Tự tìm 548 | PASS | UI b4 |
| TC-036 | 20.01 | Ma trận theo lọc | Tất cả: 2 ma trận; Marketing: chỉ MKT; Tự tìm: chỉ tự tìm | PASS | UI b4 |
| TC-037 | 20.01 | Sale | Sale không có ma trận ở Tổng quan | PASS | UI b4 |
| TC-038 | 20.02 | Cột ma trận | Tự tìm: 4 nguồn cũ; Marketing: Facebook / Zalo / Hotline / Event; tiêu đề đúng tên mới | PASS | UI b4 |
| TC-039 | 20.02 | Phạm vi ma trận | Sale không có ma trận; Leader / Quản trị: ma trận tính từ dữ liệu đã qua RLS (phạm vi như TC-004), không có API riêng | PASS | UI b4, API b2 |
| TC-040 | 20.02 | Ma trận MKT không lẫn Tự tìm | Chỉ K05 (FB, Nam); T03 chốt (Website) không vào | PASS | UI b4 |
| TC-041 | 21.01 | Báo cáo mục tiêu chỉ Tự tìm | Tab Mục tiêu luôn lọc `tu_tim` (khách chưa có cột coi là Tự tìm); lọc đúng (unit 20.01). Chưa đối chiếu số trên màn hình | PASS | Unit + code |
| TC-042 | 21.01 | Dữ liệu sale có phân loại | `team_khach` trả thêm `phan_loai` (P1: 5 khách MKT) để lọc | PASS | API b6 |
| TC-043 | 21.02 | Đánh giá NV mới bỏ khách MKT | Sale 1: nhật ký trên K02 / K05 bị bỏ, khách Tự tìm giữ | PASS | API b6, SQL b8 |
| TC-044 | 21.02 | Toàn Tự tìm → kết quả như cũ | 62/62 nhân sự thật, 30 ngày: md5 bản cũ = bản mới | PASS | SQL b8 |
| TC-045 | 22.01 | Ai mở được tab | MKT / Quản trị / Leader có tab; Sale không có tab, gọi hàm bị `KHONG_DUOC_XEM` | PASS | UI b4/b6, API b6 |
| TC-046 | 22.01 | Không lộ Tự tìm qua báo cáo | Payload chỉ số gom nhóm: 10 khách MKT, không tên / SĐT, không khách Tự tìm | PASS | API b6, SQL b7 |
| TC-047 | 22.02 | Lọc ngày | Mặc định Hôm nay, đủ 5 lựa chọn; Hôm nay / 7 / 30 / Tất cả / khoảng tuỳ chọn đúng; khoảng 7 / 30 ngày đúng biên | PASS | UI b6, Unit |
| TC-048 | 22.02 | Lọc phòng + sale | Chọn P1: tổng 5, ô Sale chỉ sale P1; chọn 1 (không chọn nhiều) | PASS | UI b6 |
| TC-049 | 22.02 | Nhóm theo ngày tạo | Khách tạo trước kỳ (có hoạt động trong kỳ) và sau kỳ: không vào; Tự tìm không vào | PASS | SQL b7 |
| TC-050 | 22.03 | 10 / 2 / 8 / 1 / 3 | Tổng 10, chờ 2 (20%), nhận 8 (80%), chốt 1 (10%), bỏ 3 (30%) | PASS | UI b6, Unit |
| TC-051 | 22.03 | Trạng thái tại cuối kỳ | Khách chốt trong kỳ, bỏ sau kỳ: kỳ cũ vẫn chốt; khách nhận sau kỳ: kỳ cũ vẫn chờ | PASS | SQL b7 |
| TC-052 | 22.03 | Nhóm rỗng / thiếu lịch sử | Kỳ không khách: 0, "—", không NaN / Infinity. Khách không có nhật ký đổi trạng thái → dùng trạng thái hiện tại (chưa từng đổi thì đó cũng là trạng thái tại cuối kỳ) | PASS | UI b6, SQL b7 |
| TC-053 | 22.04 | Chỉ lần chuyển đầu, định dạng | Chỉ lấy lần đầu rời Chưa liên hệ (lần chuyển sau không dùng); hiện "3 phút 6 giây" | PASS | SQL b7, UI b6, Unit |
| TC-054 | 22.04 | TB có trọng số | 1 khách 60s + 3 khách 180s = 150s (không phải 120s) | PASS | Unit |
| TC-055 | 22.04 | Chưa chuyển / sau cuối kỳ / âm | Không tính, không coi là 0 | PASS | SQL b7 |
| TC-056 | 22.05 | 4 nguồn MKT | FB 3 / Zalo 3 / Hotline 2 / Event 2 = 30/30/20/20%; không lẫn Tự tìm. (Dùng 10 khách thay vì 1.000; cùng công thức) | PASS | UI b6, Unit |
| TC-057 | 22.05 | Đổi theo lọc, tập rỗng | P1: FB 1 / Zalo 2 / Hotline 2 / Event 0; rỗng không NaN | PASS | UI b6 |
| TC-058 | 22.06 | Bảng phòng | 11 cột; P1 5 (thu hồi 3), P2 2, P3 2, Quản trị 1; phòng ngoài phạm vi không hiện với Leader | PASS | UI b6 |
| TC-059 | 22.06 | Khớp tổng | TỔNG CỘNG 10 / 2 / 8 / 2 / 1 / 3, thu hồi 3, chuyển đổi 30%, bỏ 30% | PASS | UI b6 |
| TC-060 | 22.06 | Lọc phòng / sale | Chọn P1: chỉ P1 + tổng; chọn Sale 1: tổng 2, chốt 1 | PASS | UI b6 |
| TC-061 | 22.07 | Sale 0 khách vẫn hiện | P1: Sale 1 = 2, Sale 2 = 1, Sale không khách = 0, Leader 1 = 2, TỔNG PHÒNG = 5 | PASS | UI b6 |
| TC-062 | 22.07 | Leader nhiều phòng / Quản trị | L1 thấy P1, P2 (không P3 / Quản trị), số khớp với MKT; L2 chỉ P3; kỳ lịch sử cũng đúng phạm vi | PASS | UI b6, SQL b7 |
| TC-063 | 22.07 | Tổng chi tiết = bảng phòng | Cộng các phòng = TỔNG CỘNG; TỔNG PHÒNG = dòng phòng | PASS | UI b6 |
| TC-064 | 22.08 | A 2 lần, B 1 lần | S1 = 2, S2 = 1, người nhận (Leader / Quản trị) = 0 | PASS | API b3, UI b6 |
| TC-065 | 22.08 | Không tính sai | Quản trị chuyển; MKT chỉ đổi tên / lưu cùng người: không tăng | PASS | API b3 |
| TC-066 | 22.08 | Ngoài kỳ / trùng | Ngoài kỳ, sau cuối kỳ, do Quản trị, trên khách Tự tìm: không đếm. Mỗi lần đổi người phụ trách sinh đúng 1 dòng nhật ký (trigger), lưu lại cùng người không sinh dòng → không có sự kiện trùng | PASS | SQL b7, API b3 |
| TC-067 | 22.09 | 30% / 30% / 10% | Chuyển đổi 30%, bỏ 30%, chốt 10% | PASS | UI b6 |
| TC-068 | 22.09 | Tỷ lệ tổng tính lại | P1 40%, P2 50%, P3 0% → tổng 3/10 = 30% (không lấy trung bình) | PASS | UI b6, Unit |
| TC-069 | 22.09 | Tổng 0 / sau cuối kỳ | Không NaN; sự kiện sau cuối kỳ không dùng | PASS | UI b6, SQL b7 |
| TC-070 | 22.10 | Đủ chỉ số | 6 ô, 4 nguồn, bảng phòng, chi tiết sale, thu hồi, 2 tỷ lệ, ma trận, Excel (chi tiết phòng / sale + tổng, số khớp màn hình) | PASS | UI b6 |
| TC-071 | 22.10 | Không làm ngoài phạm vi | Không thêm báo cáo gọi / Zalo / lý do bỏ (Q14); form KH bỏ vẫn có lý do | PASS | Code, UI b3 |
| TC-072 | 23.01 | Ma trận Báo cáo MKT | 3 miền × 4 nguồn MKT, mặc định Số lượng, Nam-FB = 1, tổng đúng | PASS | UI b6 |
| TC-073 | 23.01 | Đổi theo lọc | Sale 1: còn K05; Sale 2: về 0, không NaN | PASS | UI b6 |
| TC-074 | 23.01 | Chỉ KH chốt | 1 khách chốt, 9 khách khác không tính | PASS | UI b6 |
| TC-075 | 23.02 | Mẫu 79 | Tổng 79; hàng 23/26/30; cột 25/23/19/12; Nam-Event 5,08%; tổng 100% | PASS | Unit |
| TC-076 | 23.02 | 2 ma trận độc lập | Mỗi ma trận chia tổng riêng (79 / 158 cho cùng tỷ lệ); Tổng quan 2 ma trận tách | PASS | Unit, UI b4 |
| TC-077 | 23.02 | Rỗng / bù | Rỗng: tổng 0, không NaN; bù âm: không ô âm, tổng 100% | PASS | Unit |
| TC-078 | 23.02 | Tổng ở 2 chế độ | Số lượng và Tỷ lệ: hàng / cột / tổng khớp các ô, 100% | PASS | UI b6, Unit |
| TC-079 | 17.01 | Bố cục, trường cũ | Sale mở hồ sơ khách MKT: Phân loại Marketing (khoá), Nguồn data MKT; tên / SĐT / khu vực / ngành / link đủ. (b4 FAIL do bộ chọn của kịch bản; chạy lại b5) | PASS | UI b5 |
| TC-080 | 17.02 | Danh mục thật | Hai trường nguồn độc lập, không có lựa chọn "1" / "Lựa chọn 1/2"; Excel hiện đúng nguồn theo loại (sửa trong đợt test) | PASS | UI b4, b9 |
| TC-081 | 17.04 | Nhật ký vai trò | Nhật ký tạo / chuyển ghi `vai_tro` người làm | PASS | API b2 |
| TC-082 | 17.04 | Thứ tự danh sách | Quản trị → Leader 1 → sale P1, P2 → Leader 2 → sale P3 → sale phòng chưa có leader | PASS | UI b4 |
| TC-083 | 17.05 | Import với kiểm tra mới | Excel + CSV theo mẫu cũ (có dòng nguồn trống): thêm đủ; MKT bị khoá; form tạo vẫn bắt buộc | PASS | UI b9 |
| TC-084 | 18.01 | Huỷ xác nhận | Bấm Huỷ: không lưu gì, không có nhật ký | PASS | UI b3 |
| TC-085 | 19.02 | Phạm vi danh sách / Excel | Excel của MKT: đúng 10 khách MKT, 2 cột cuối Phân loại / Dịch vụ quan tâm | PASS | UI b9, API b2 |
| TC-086 | 19.03 | Khách bị thu hồi | K01 đổi người phụ trách nhưng chưa đổi trạng thái: vẫn trong lọc 15 phút | PASS | UI b5 |
| TC-087 | 20.01 | Mọi khối theo loại | Các khối dùng chung 1 bộ dữ liệu đã lọc (`locTheoPhanLoai`, unit 20.01); trên màn hình đối chiếu tổng khách + 2 ma trận | PASS | UI b4, Unit |
| TC-088 | 22.02 | Mặc định bộ lọc | Hôm nay; Phòng / Sale chọn 1, mặc định Tất cả (Q10); phạm vi không mở rộng (API theo quyền) | PASS | UI b6 |
| TC-089 | 22.03 | Nhóm + cuối kỳ | B chờ, C chốt, D bỏ (A, E, F loại) → tổng 3 + 1 khách nghe máy | PASS | SQL b7 |
| TC-090 | 22.04 | 0s khác rỗng | D 0s được tính, C 120s (bỏ qua log sửa tên), chưa chuyển / sau cuối kỳ / âm không tính → TB 60s | PASS | SQL b7 |
| TC-091 | 22.06 | Phòng Order 0 khách | ORDER0 hiện dòng 0, "—" | PASS | UI b6 |
| TC-092 | 22.07 | Số từng sale | Sale 1 = 2, Sale 2 = 1, Sale 0 khách = 0, thu hồi đúng người | PASS | UI b6 |
| TC-093 | 22.08 | Thu hồi nhiều lần 1 khách | S1 = 2, S2 = 1; Quản trị chuyển / ngoài kỳ / khách Tự tìm không đếm | PASS | SQL b7 |
| TC-094 | 23.02 | 2 mẫu số | Ma trận 79 và 158 (gấp đôi): 12 tỷ lệ bằng nhau, Nam-Event 5,08% | PASS | Unit |
| TC-095 | 23.02 | Bù âm / ô cuối 0 | A: không ô âm (16,67 ×4, 16,66 ×2); B: ô cuối 0 khách hiện 0,01% (theo công thức bù 11 ô, Q15); C: không chia | PASS | Unit |
| TC-096 | 21.02 | Không mất KPI độc lập | Phần mục tiêu (ngày đi làm, mục tiêu nhập tay) giống hệt; chỉ nhật ký khách MKT bị lọc | PASS | SQL b8 |

## Regression

| ID | Kết quả | KQ | Bằng chứng |
|---|---|---|---|
| REG-01 | Không quay về Chưa liên hệ: cả Sale và Marketing bị chặn | PASS | SQL b8 |
| REG-02 | File mẫu import giữ nguyên 8 cột SRS.1, không thêm cột | PASS | UI b9 |
| REG-03 | Lịch +7 ngày, cảnh báo quá hạn, Checklist: code không đổi (diff chỉ thêm hàm `maKhBo`); không chạy lại giao diện | PASS (đối chiếu code) | git diff |
| REG-04 | Tổng quan "Tất cả" giữ nguyên số cũ (lọc Tất cả không đổi dữ liệu; Tất cả = MKT + Tự tìm) | PASS | UI b4, Unit |
| REG-05 | Đánh giá NV mới trên dữ liệu thật: 62/62 khớp md5 bản cũ | PASS | SQL b8 |
| REG-06 | Xoá sale: khách chuyển giữ phân loại / nguồn / dịch vụ / lý do; không tính thu hồi | PASS | SQL b8 |
| REG-07 | Phân trang, cột hiển thị, Excel danh sách (cột cũ giữ, 2 cột thêm cuối) | PASS | UI b4, b9 |
| REG-08 | Migration 57 trên DB thật không mất khách / nguồn / sale / trạng thái. Không có DB thử nên **không chạy lại 57 lần 2**; 58 chạy thử trong giao dịch rồi huỷ | PASS một phần | SQL |
| REG-09 | Hai thao tác đồng thời | NOT_RUN | — |
| REG-10 | Quyền qua mọi đường đã sửa (bảng, hàm, báo cáo, tra SĐT, team_*) | PASS | API b2, b6, SQL b7–b8 |
| REG-11 | Build + lint sạch. Hiệu năng `bao_cao_marketing` chưa đo với dữ liệu lớn (hiện 0 khách MKT thật) | PASS một phần | npm |

## Tổng hợp theo Requirement

28/28 requirement: mọi test case liên quan PASS. Đã chạy 96/96 TC (96 PASS, 0 FAIL, 0 BLOCKED, 0 NOT_RUN) và 11 regression (8 PASS, 2 PASS một phần, 1 NOT_RUN).

## Vấn đề tồn tại / ghi nhận

1. **Migration 58 chưa chạy** — chạy cùng lúc đưa web mới lên. Chạy sớm: web cũ không có ô lý do → sale không chuyển được sang KH bỏ. Chạy muộn: tới lúc chạy, database chưa bắt lý do (web mới vẫn bắt ở form).
2. **Hai sự kiện cùng micro giây trên cùng khách** được sắp theo `id` (uuid ngẫu nhiên), không theo thứ tự ghi. Thực tế mỗi lần lưu là 1 giao dịch nên rất khó xảy ra; ghi lại cho đủ.
3. **Ô cuối ma trận có thể hiện 0,01% dù 0 khách** (TC-095 B) — đúng công thức "100% trừ 11 ô" đã chốt (Q15). Nếu muốn khác thì cần quyết định mới.
4. **Import trùng SĐT với khách chưa chốt** chỉ cảnh báo, vẫn thêm (quy tắc cũ của SRS.1, chặn trùng chỉ khi khách đã chốt). SRS.3 không đổi.
5. **Web chạy thử trên máy:** thư mục đệm `node_modules/.vite/deps` bị xoá giữa chừng nên server `npm run dev` đang mở không tải được thư viện Excel (lỗi "Outdated Optimize Dep"). Không phải lỗi app (bản build tải Excel bình thường); khởi động lại `npm run dev` là hết.
6. Hiệu năng báo cáo Marketing với vài nghìn khách MKT chưa đo (REG-11). Hàm trả số đã gom nhóm, có chỉ mục `(phan_loai, created_at)` và `(hanh_dong, created_at)`.

## Kết luận

**DONE** theo phạm vi SRS.3 (CRM-16..23): 96/96 test PASS, build + lint sạch, migration 57 + 59 đã chạy, Edge Function đã deploy, dữ liệu QA đã xoá. Điều kiện khi đưa lên: chạy `migration_58_bat_buoc_ly_do_bo.sql` cùng lúc deploy web.

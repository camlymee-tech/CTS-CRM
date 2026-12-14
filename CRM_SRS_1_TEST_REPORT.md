# CRM SRS.1: Báo cáo kiểm thử nghiệm thu

**Chạy ngày:** 12/12/2026. **Theo:** `CRM_SRS_1_TEST_PLAN.md`, gồm yêu cầu số 1 (chặn quay về "Chưa liên hệ") và số 3 (tải khách lên).

**Kết luận: CHƯA đạt Definition of Done.**
- Còn **3 FAIL**:
  - 1 lỗi thật: TC-04.2.1, API không chặn đổi trạng thái khi chưa có cuộc gọi Nghe máy.
  - 2 chỗ lệch có chủ đích, theo quyết định 2a của chủ sản phẩm.
- Còn **2 BLOCKED**: TC-14.2.2 và TC-14.3.2, vì máy kiểm thử không có Excel.
- **Bổ sung 14/12/2026:** 4 bài trước đây BLOCKED vì thiếu tài khoản sale/leader đã chạy, cả 4 **PASS** (20/20 bước).
  Các bài đó là TC-04.7f.3, TC-14.5.3, TC-14-X04.2 và REG-03. Xem mục 5.

Chi tiết ở mục 3, 4 và 5.

**Chủ sản phẩm quyết định ngày 12/12/2026:**
1. Chấp nhận TC-04.2.1 là giới hạn đã biết: khoá "Chưa liên hệ" khi chưa Nghe máy chỉ có ở giao diện.
2. Chấp nhận lệch TC-14.1.1 và TC-14-X04.1 theo quyết định 2a.
3. Không chạy 6 bài BLOCKED (sale/leader, Excel).

Kết luận: **được phép đưa lên production.**

## 1. Môi trường

| Mục | Giá trị |
|---|---|
| Code | commit `ac6729a` cộng các thay đổi chưa commit (CRM-01..13 + SRS.1); code không đổi trong lúc chạy test |
| Ứng dụng | `npm run dev` (Vite, http://localhost:5173) trên máy, trình duyệt Microsoft Edge điều khiển bằng Playwright 1.66 |
| Database | Supabase **CTS CRM (production)**. Dự án không có database thử, chủ sản phẩm đồng ý dùng database thật với khách giả `QA-SRS1-*`, SĐT giả `09000001xx/2xx/4xx`, xoá sau khi chạy. Migration 51, 52, 53 đã chạy |
| Tài khoản | 1 tài khoản **quản trị**. Không có tài khoản sale/leader để thử |
| Callio | Giả lập ở **tầng truyền tải**: chặn request `functions/v1/callio` trong trình duyệt và trả danh sách cuộc gọi đúng định dạng Edge Function (`{ calls: [{ id, trang_thai: 'nghe_may' / 'khong_nghe' / 'ban', … }] }`). Logic khoá/mở trong app không bị giả lập. Không gọi điện thật |
| Ngày nghiệp vụ | Đồng hồ máy: 12/12/2026, nên +7 ngày = 19/12/2026 (giờ Việt Nam) |
| Mã trạng thái thật | A `chua_lien_he` · B `khong_nghe_may` · C `dang_tu_van` · D `hoan_thanh` · E `da_ky` · F `ki_thuat_tu_choi` · G `tu_choi` · H `hoan_huy_dich_vu` |
| Dọn dữ liệu | Đã xoá đúng 46 khách QA. Sau khi xoá còn 0 khách `QA-SRS1%` và 0 dòng nhật ký của chúng. Tổng khách quay về 8.616, bằng trước khi chạy |

### Quyết định của chủ sản phẩm ảnh hưởng tới kết quả mong đợi

- **2a:** file mẫu **không** có cột "Trạng thái". Khách tải lên luôn là "Chưa liên hệ". Cột Trạng thái trong file cũ bị bỏ qua và có cảnh báo.
- **1a:** database chặn quay về A theo **nhật ký** ("A → trạng thái khác"), áp cho mọi khách, kể cả lịch sử cũ. Lý do: database không lưu cuộc gọi Callio nên không thể xét điều kiện "Nghe máy" ở tầng database. Giao diện chặn khi trạng thái đã lưu khác A **và** (có Nghe máy **hoặc** nhật ký từng rời A).
- Giữ tên tỉnh như dữ liệu đang chạy: `TP Hồ Chí Minh`, `Thanh Hoá`, `Khánh Hoà`. Oracle ghi `TP. Hồ Chí Minh`, `Thanh Hóa`, `Khánh Hòa`. Đây là cùng tỉnh, chỉ khác cách viết. Khi tải file lên, cả hai cách viết đều được nhận.

### Lệnh và kịch bản

Bằng chứng nằm trong thư mục tạm của phiên làm việc, có thể bị xoá khi khởi động lại máy:
`C:\Users\Asus\AppData\Local\Temp\claude\s\652525482775\scratchpad\`

| Kịch bản | Nội dung |
|---|---|
| `srs1\tc_file.mjs` | Test file, không cần database: header, Data Validation, mapping 34 tỉnh, file lỗi/cũ/CSV |
| `srs1\tc_matran.mjs` | Logic ma trận chốt đơn, đáp án tính tay |
| `pw\qa1_import.mjs` | Tải file mẫu từ giao diện, điền fixture, tải lên thật, đọc lại database + hồ sơ |
| `pw\qa2_trangthai.mjs`, `pw\qa2b_tiep.mjs` | CRM-04.2 / 04.7 trên giao diện + API (token quản trị, chịu RLS) |
| `pw\qa3_reg.mjs`, `pw\qa3b_form.mjs`, `pw\qa4_xuat.mjs` | Hồi quy |
| `pw\qa9_don.mjs` | Dọn dữ liệu |
| `pw\shots\qa-*.png`, `pw\kq_*.json` | Ảnh màn hình và kết quả từng assertion |

Cách chạy:
- Test file: bundle bằng `npx esbuild … --bundle --platform=node --external:exceljs --external:xlsx` rồi chạy bằng `node`.
- Test giao diện: `node pw/<kịch bản>.mjs`.

## 2. Kết quả theo yêu cầu

| Requirement | Test chính | Trạng thái |
|---|---|---|
| CRM-04.2 | TC-04.2.1–5 | **FAIL** (TC-04.2.1, phần API) |
| CRM-04.7 | TC-04.7a–f, TC-14-X04.3 | **PASS** (TC-04.7f.3 chạy bổ sung 14/12) |
| CRM-14.1 | TC-14.1.1–2, X05 | **FAIL** (TC-14.1.1: 8 cột thay vì 9, theo quyết định 2a) |
| CRM-14.2 | TC-14.2.1–2, X01.1 | **BLOCKED** (TC-14.2.2 cần Excel) |
| CRM-14.3 | TC-14.3.1–2, 14.5.2, X01.2 | **BLOCKED** (TC-14.3.2 cần Excel) |
| CRM-14.4 | TC-14.4.1–2, 14.5.2, X01/X02/X03/X05 | **PASS** |
| CRM-14.5 | TC-14.5.1–3, X05 | **PASS** (TC-14.5.3 chạy bổ sung 14/12) |
| CRM-14.6 | TC-14.1.2, 14.6.1–2, X02/X03/X04/X05 | **FAIL** (X04.1, theo quyết định 2a). X04.2 PASS (chạy bổ sung 14/12) |

Tổng số dòng test ở mục 3: **PASS 44 · FAIL 3 · BLOCKED 2 · N/A 1 · NOT_RUN 0** (50 dòng).
Trước lần bổ sung 14/12 là PASS 40 · BLOCKED 6.

## 3. Chi tiết từng test

### 3.1. Bộ số 1: chặn quay về "Chưa liên hệ"

| Test ID | Expected | Actual | Status | Evidence / Blocker |
|---|---|---|---|---|
| TC-04.2.1 | A mặc định, ô khoá; API chặn A→D; dữ liệu giữ nguyên | Giao diện: ô khoá, giá trị A. **API `update customers set trang_thai_cham_soc='hoan_thanh'` bằng token quản trị: được chấp nhận, database thành D** | **FAIL** | `qa2_trangthai.mjs`, ảnh `qa-2-04.2.1-khoa.png`. **Nguyên nhân:** cuộc gọi Callio không lưu trong database (quyết định từ trước), nên database không biết khách đã Nghe máy chưa. Khoá chỉ có ở giao diện |
| TC-04.2.2 | Không nghe máy / Nghe máy của KH khác: vẫn A, vẫn khoá | Callio trả cuộc `khong_nghe` và `ban` của KH test; KH khác có `nghe_may`. Ô khoá, database A | PASS | `qa2_trangthai.mjs` |
| TC-04.2.3 | Nghe máy đúng KH: ô mở, vẫn A, không tự chuyển B | Ô mở, các trạng thái khác chọn được, database vẫn A | PASS | ảnh `qa-2-04.2.3-mo.png` |
| TC-04.2.4 | Lặp event / event đến sau: không xử lý đôi, không đổi/khoá sai | Dữ liệu Callio được đọc trực tiếp mỗi lần mở hồ sơ, không có pipeline event và không lưu lại. Đã thử danh sách có cuộc `nghe_may` lặp 2 lần cùng id và một cuộc `khong_nghe` mới hơn: ô vẫn mở, database vẫn A | PASS | Không có webhook/hàng đợi nên phần "nhân đôi xử lý" không thể xảy ra (`CustomerDetail.jsx`, `taiCuocGoi`) |
| TC-04.2.5 | A (đã Nghe máy) sang từng trạng thái B..H đều lưu được, không ép qua B | 7 khách độc lập, chọn B, C, D, E, F, G, H trên giao diện. Có hộp "Bạn có chắc chắn muốn lưu thông tin?", database đúng trạng thái. E/F tự điền 19/12/2026 (+7), viền đỏ, lưu đúng ngày | PASS | `qa2_trangthai.mjs`, `qa2b_tiep.mjs` (phần ngày: P11→E, P12→F) |
| TC-04.7a | A→D lưu xong: không chọn được A | Lựa chọn "Chưa liên hệ (không chọn lại được)" bị mờ | PASS | ảnh `qa-2-04.7a-sau-khi-luu-D.png` |
| TC-04.7b.1 | 7 khách B–H: A không chọn được, B–H còn chọn được | Đạt cả 7 | PASS | |
| TC-04.7b.2 | Tải lại trang, đóng/mở, chuyển tab: quy tắc vẫn giữ | 5 lần kiểm tra (mở lại, tab Chăm sóc / Nhật ký / Thông tin, tải lại trang), kể cả khi Callio trả 0 cuộc: A vẫn mờ | PASS | |
| TC-04.7c.1 | API B–H→A (7 trạng thái) bị từ chối, đọc lại thấy trạng thái cũ | Cả 7 bị từ chối với lỗi `KHONG_VE_CHUA_LIEN_HE`, database giữ nguyên | PASS | trigger `trg_chan_ve_chua_lien_he` (migration 53) |
| TC-04.7c.2 | D→A kèm đổi tên + nguồn: từ chối toàn bộ | Bị từ chối. Tên, nguồn, trạng thái đều giữ nguyên | PASS | |
| TC-04.7c.3 | Không tin cờ từ client, không lách qua đường khác | Không có cờ nào gửi từ client. `upsert` với A bị chặn cùng lỗi. Xoá nhật ký của khách từ trình duyệt: 0 dòng bị xoá (RLS), nhật ký còn nguyên. Mọi đường sửa khách (hồ sơ, form sửa, tab Chăm sóc, chia khách) đều là `UPDATE customers` nên đều đi qua trigger | PASS | |
| TC-04.7d | Huỷ xác nhận: không ghi; lưu thật: mới cấm A | Bấm Huỷ: database A, mở lại vẫn chọn được A. Lưu D: database D, A bị mờ | PASS | |
| TC-04.7e.1 | Chuyển giữa B–H vẫn được, E/F theo lịch cũ | B→C→D→E→F→G→H→B qua API đều lưu (E/F có ngày). Vào E không có ngày: database từ chối (`CAN_NGAY_HEN`) | PASS | |
| TC-04.7e.2 | D→E, E→F, F→E: mỗi lần +7 + viền đỏ; sửa được; thiếu ngày không lưu | Đạt cả 3 bước. Xoá ngày rồi lưu thì báo "Trạng thái "KH hẹn đi đơn" cần có ngày Chăm sóc tiếp theo.", database không đổi | PASS | ảnh `qa-2-04.7e.2.png` |
| TC-04.7e.3 | KH E sửa tên/nguồn: lưu được, giữ lịch | Lưu được, giữ trạng thái E và ngày 19/12 | PASS | |
| TC-04.7f.1 | 2 phiên: phiên cũ gửi A không ghi đè | Phiên 1 lưu D. Phiên 2 (form còn A) sửa tên rồi lưu: bị từ chối với thông báo "Không lưu được: Khách đã được chuyển khỏi "Chưa liên hệ" nên không chọn lại trạng thái này được". Database vẫn D, tên không đổi | PASS | ảnh `qa-2-04.7f.1-phien-2.png` |
| TC-04.7f.2 | Khách cũ B–H thiếu lịch sử: không tự áp quy tắc chỉ vì đang ở B–H | Khách đang D, không có nhật ký rời A, không Nghe máy: A vẫn chọn được, API D→A được phép (giống bản cũ). Khách **có** nhật ký A→khác thì bị chặn dù không có Nghe máy, theo quyết định 1a | PASS | Theo quyết định 1a |
| TC-04.7f.3 | Sale ngoài quyền / Leader / Quản trị | Quản trị: bị chặn (TC-04.7c.1). **14/12:** sale phụ trách và leader của phòng mở hồ sơ thì lựa chọn "Chưa liên hệ" bị mờ. Họ gọi API đổi về A thì bị từ chối (`KHONG_VE_CHUA_LIEN_HE`). Sale cùng phòng không phụ trách và sale phòng khác sửa được 0 dòng, và không mở được hồ sơ. Database giữ nguyên B | PASS | `s1x_test.mjs`, ảnh `qa-s1x-04.7f.3-sale.png` |

### 3.2. Bộ số 3: tải khách lên

| Test ID | Expected | Actual | Status | Evidence / Blocker |
|---|---|---|---|---|
| TC-14.1.1 | 9 header đúng thứ tự | **8 header**: Tên khách hàng * · Nguồn KH · Số điện thoại · Ngành hàng · Khu vực · Link Facebook · Link shop · Sale phụ trách. Không có "Trạng thái". Nguồn KH đứng ngay sau Tên, các cột khác không lệch | **FAIL** | Lệch có chủ đích theo quyết định 2a. File tải từ giao diện `Mau_tai_khach_hang_len.xlsx` |
| TC-14.1.2 | Giữ quy tắc của mẫu cũ, chỉ đổi phần cần thiết | So với mẫu cũ (bản production: 8 cột, không có validation): giữ 7 cột cũ, bỏ Trạng thái (2a), thêm Nguồn KH. Thêm sheet danh mục ẩn, cột SĐT dạng chữ, cố định dòng tiêu đề | PASS | `tc_file.mjs` |
| TC-14.2.1 | Dropdown đúng 4 label trên cả vùng nhập | Đọc công thức `DanhMuc!$A$1:$A$4` ra Facebook, Shopee, Tiktok, Website. Có ở dòng 2/3/100/1000/2000/2001, vùng `B2:B2001`, kiểu báo lỗi "stop" | PASS | `tc_file.mjs`, `qa1_import.mjs` (file tải từ giao diện) |
| TC-14.2.2 | Thao tác dropdown trong Excel thật | Chưa chạy | **BLOCKED** | Máy kiểm thử không có Microsoft Excel/LibreOffice. Cần người mở file mẫu trong Excel và chọn thử |
| TC-14.3.1 | 34 tỉnh, không thiếu/trùng, không hậu tố miền | `DanhMuc!$B$1:$B$34` đủ 34 tỉnh, khớp oracle. Không thiếu, không thừa, không trùng, không có chữ "Miền". Khác cách viết 3 tỉnh (xem mục 1) | PASS | `tc_file.mjs` |
| TC-14.3.2 | Chọn tỉnh trong Excel thật | Chưa chạy | **BLOCKED** | Như TC-14.2.2 |
| TC-14.4.1 | Xem trước + tải lên đúng | Xem trước: 4 dòng đúng Tên · Nguồn KH · SĐT · "Chưa liên hệ". Tải lên báo "Đã thêm 4 khách hàng mới." | PASS | ảnh `qa-1-ket-qua-*.png` |
| TC-14.4.2 | Đọc lại database/hồ sơ đúng từng cột | Cả 4 khách đúng nguồn, tỉnh, SĐT, ngành, 2 link, sale, trạng thái A | PASS | `qa1_import.mjs` |
| TC-14.5.1 | Hồ sơ hiện tỉnh kèm miền + nguồn | Hà Nội - Miền Bắc / Facebook · Đà Nẵng - Miền Trung / Shopee · TP Hồ Chí Minh - Miền Nam / Tiktok · Cần Thơ - Miền Nam / Website | PASS | ảnh `qa-1-ho-so-qa-001.png` |
| TC-14.5.2 | 34 dòng: đúng tỉnh + miền, Bắc 15 / Trung 11 / Nam 8 | Tải 34 dòng (tên theo oracle, nguồn luân phiên). Database đúng cả 34, đối chiếu oracle chép tay | PASS | `qa1_import.mjs`, `tc_file.mjs` |
| TC-14.5.3 | Ma trận chốt đơn đúng ô và đúng phần tăng thêm | Logic: dữ liệu tự lập 6 khách G (2 thiếu nguồn/tỉnh) cho ra đúng đáp án tính tay, tỷ lệ tổng 100%. Giao diện: khách QA chuyển sang G **không vào ma trận**, vì báo cáo chỉ tính khách do **sale** liên hệ trong kỳ (cách lọc cũ, giữ nguyên) mà khách QA do quản trị thao tác. **14/12:** sale đổi khách Đà Nẵng / Tiktok từ "Chưa liên hệ" sang "KH chốt" trên giao diện (có cuộc Nghe máy giả lập). Ma trận của quản trị và của leader phòng đổi đúng 4 ô, mỗi ô +1: Miền Trung × Tiktok, tổng Miền Trung, tổng Tiktok, tổng chung. Không ô nào khác đổi | PASS | `tc_matran.mjs`, `s1x_test.mjs`, ảnh `qa-s1x-14.5.3-leader-matran.png` |
| TC-14.6.1 | SĐT dạng chữ giữ số 0 đầu | Database lưu `0900000101`… | PASS | |
| TC-14.6.2 | Trùng / lỗi giữ cách xử lý cũ | Tải 42 dòng: thêm 40, bỏ 2 dòng lỗi (thiếu tên, SĐT sai) có báo lý do. SĐT trùng khách thường: cảnh báo, vẫn tải. Trùng khách đã chốt: dòng bị loại (kiểm ở tầng file) | PASS | |
| TC-14-X01.1 | `INVALID_SOURCE` không lưu, không tự gán | Cảnh báo ở bước xem trước, database nguồn trống, các cột khác đúng | PASS | |
| TC-14-X01.2 | `INVALID_PROVINCE` không lưu, không gán miền | Cảnh báo, database tỉnh trống. Tỉnh cũ "Bình Dương" cũng vậy | PASS | |
| TC-14-X02.1 | Mẫu cũ: đúng cột hoặc báo lỗi rõ | Mẫu cũ vẫn nhận, đúng từng cột, SĐT kiểu số được thêm lại số 0, nguồn trống. Cột Trạng thái bị bỏ qua có cảnh báo (2a) | PASS | |
| TC-14-X02.2 | Đảo/thiếu/thêm cột | Đọc theo **tên cột**, nên đảo thứ tự hay thêm cột lạ vẫn đúng. Thiếu cột Tên thì dòng bị loại với lý do "Thiếu tên khách hàng" | PASS | |
| TC-14-X02.3 | CSV giữ mapping | CSV UTF-8 không BOM: đọc đúng dấu, có Nguồn KH, tỉnh "Khánh Hòa" | PASS | |
| TC-14-X03.1 | Trống nguồn/tỉnh: không bắt buộc, không mặc định | Lưu trống, không gán Facebook, không lỗi | PASS | |
| TC-14-X03.2 | Mở khách thiếu nguồn/tỉnh không lỗi | Không lỗi JavaScript | PASS | |
| TC-14-X04.1 | Không ép mọi khách tải lên về A | **Luôn ép về A** kèm cảnh báo | **FAIL** | Lệch có chủ đích theo quyết định 2a |
| TC-14-X04.2 | Không mở rộng quyền gán sale | Quản trị: tên sale hợp lệ được gán đúng, trống thì gán người tải. **14/12, sale:** file ghi tên sale khác vẫn gán cho chính sale đó. **Leader:** sale trong phòng được gán đúng. Sale phòng khác không nhận, khách gán cho leader và có cảnh báo "Không tìm thấy sale". Ô trống thì gán leader. **Lách giao diện qua API:** sale gán cho sale khác, leader gán cho sale phòng khác, cả hai bị RLS từ chối | PASS | `s1x_test.mjs`, ảnh `qa-s1x-X04.2-*.png` |
| TC-14-X04.3 | Tải lên không lách quy tắc H60 | Tải lên chỉ **thêm mới** (`TaiKhachLenModal.jsx`: `.insert(...)`), không sửa khách cũ. Mọi lệnh sửa đều qua trigger | N/A | Có bằng chứng code |
| TC-14-X05 | Trọn vòng: tải mẫu, điền, tải lên, mở lại | Đạt (TC-14.4.1 → 14.4.2 → 14.5.1) | PASS | |

### 3.3. Hồi quy

| Test ID | Actual | Status |
|---|---|---|
| REG-01 | Thêm khách thủ công: 4 nguồn, 34 tỉnh, ô chọn hiện "Huế - Miền Trung", trạng thái khoá ở "Chưa liên hệ", database đúng | PASS |
| REG-02 | Xác nhận khi lưu, +7 ngày, sửa ngày, bắt buộc ngày (TC-04.7e.x). E→G và F→H trên giao diện không tự xoá ngày hẹn | PASS |
| REG-03 | **14/12:** mỗi sale chỉ đọc được khách của mình, cả qua API lẫn trang Khách hàng. Leader đọc được khách cả phòng, không thấy khách phòng khác. Menu của sale không có "Nhân sự", của leader có. Báo cáo của sale và leader mở không lỗi. Ma trận chốt đơn chỉ leader thấy | PASS |
| REG-04 | Báo cáo + ma trận hiển thị, đổi Số lượng/Tỷ lệ không lỗi. Logic ma trận + tỷ lệ + trường hợp rỗng khớp đáp án tính tay | PASS |
| REG-05 | Tab Chăm sóc / Cuộc gọi / Báo giá / Nhật ký mở không lỗi, Nhật ký có "Đổi trạng thái". Mẫu cũ/CSV đạt (X02). Xuất Excel danh sách khách (8.616 dòng) và báo cáo đều được | PASS |
| REG-06 | Header "Chi tiết từng phòng" vẫn có **Tổng khách** và **Tỷ lệ chốt**. Không làm yêu cầu số 2 | PASS |
| REG-07 | `npm run build`: exit 0. `npm run lint` (oxlint): exit 0, 0 cảnh báo. Repo không có bộ test tự động | PASS |
| REG-08 | Thay đổi SRS.1 chỉ ở: `CustomerDetail.jsx`, `TaiKhachLenModal.jsx`, `lib/taiKhach.js`, `lib/constants.js` (`timTinh`), `ui.jsx` (ô bị khoá có nền xám), `TabThongTin.jsx`, `BaoCaoPage.jsx` (thẻ KPI chốt), `migration_53`. Không đổi header báo cáo, thuế, sheet khác | PASS |

## 4. Việc còn lại để đạt Definition of Done

1. **TC-04.2.1 (FAIL thật).** Chủ sản phẩm cần chọn một trong hai:
   - (a) Chấp nhận khoá ở giao diện, ghi là giới hạn đã biết.
   - (b) Làm thêm phần kiểm tra phía máy chủ. Ví dụ: đổi trạng thái khỏi A đi qua Edge Function, hàm này hỏi Callio trước khi cho lưu. Việc này là thay đổi lớn hơn, ngoài phạm vi SRS.1.
2. **TC-14.1.1, TC-14-X04.1.** Lệch test plan do quyết định 2a. Cần chủ sản phẩm xác nhận chấp nhận, hoặc sửa test plan.
3. **TC-14.2.2, TC-14.3.2.** Người có Excel mở `Mau_tai_khach_hang_len.xlsx` tải từ app, chọn thử Nguồn KH và Khu vực ở vài dòng, lưu rồi mở lại. Mất khoảng 2 phút.
4. ~~TC-04.7f.3, TC-14-X04.2, REG-03, TC-14.5.3 (giao diện).~~ **Xong 14/12, PASS cả 4** (mục 5).
5. Cách viết 3 tên tỉnh khác oracle. Nếu cần viết đúng hệt SRS thì phải đổi nhãn **và** cập nhật dữ liệu khu vực của khách cũ cùng lúc.

## 5. Chạy bổ sung ngày 14/12/2026: 4 bài cần tài khoản sale/leader

| Mục | Giá trị |
|---|---|
| Code | nhánh `srs2-danh-gia-nv-moi` (main @ `85301fa` cộng SRS.2 chưa commit). SRS.2 không sửa phần SRS.1 |
| Database | Supabase **CTS CRM (production)**, chủ sản phẩm đồng ý dùng dữ liệu giả rồi xoá |
| Tài khoản giả | Tạo qua Edge Function `quan-ly-tai-khoa`, giống trang Nhân sự. Gồm 2 phòng `QA-SRS1-P1/P2`, Sale Một và Sale Hai (P1), Sale Ba (P2), Leader Một (quản lý P1). Mỗi tài khoản đăng nhập trong một trình duyệt riêng, chạy ẩn |
| Khách giả | `QA-SRS1-X-K1..K4` do quản trị tạo, và `QA-SRS1-X-U1..U6` tải lên bằng file CSV. SĐT `09000050xx` |
| Callio | Giả lập như mục 1 |
| Kết quả | **20/20 bước PASS.** Kịch bản `pw\s1x_tao.mjs` (tạo) và `pw\s1x_test.mjs` (chạy), kết quả trong `pw\kq2_s1x.json`, ảnh `pw\shots\qa-s1x-*.png`. Thư mục: `C:\Users\Asus\AppData\Local\Temp\claude\s\045957644415\scratchpad\` |
| Dọn dữ liệu | Xoá qua Supabase MCP. Sau khi xoá còn 0 tài khoản, 0 khách `QA-SRS1%`, 0 phòng ban, 0 dòng `leader_phong_ban`. Không còn nhật ký hay thông báo trỏ tới khách hoặc người đã xoá |

Ghi chú: ma trận của quản trị trước khi chạy là 0 ở mọi ô, trong kỳ mặc định của Báo cáo. Nghĩa là trong kỳ đó chưa có khách "KH chốt" nào đủ điều kiện vào ma trận. Đây là dữ liệu thật, không phải lỗi.

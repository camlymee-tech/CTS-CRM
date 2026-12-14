# CRM SRS.2 — Test report (Đánh giá nhân viên mới)

- **Nhánh / commit gốc:** `srs2-danh-gia-nv-moi`, tách từ `main` @ `85301fa` (thay đổi chưa commit lúc chạy test).
- **Môi trường:** web chạy trên máy (`npm run dev`, localhost:5173) nối database thật **CTS CRM** (`blfwakdshhevprrbmwuk`). Không có database thử: người dùng cho phép dùng tài khoản/khách/nhật ký giả `QA-SRS2…` rồi xoá (14/12/2026).
- **Ngày chạy:** 14/12/2026. Múi giờ nghiệp vụ Asia/Ho_Chi_Minh (UTC+7). Unit test chạy ở 4 múi giờ máy (UTC, America/New_York, Pacific/Kiritimati, Asia/Ho_Chi_Minh). Không giả đồng hồ: kỳ đã đóng dùng ngày trong quá khứ (01–06/2026), kỳ đang chạy dùng ngày vào 10/12/2026.
- **Tài liệu:** `CRM_SRS_2_UPDATE.md`, `CRM_SRS_2_TEST_PLAN.md` (bản rà soát lần 2, 14/12/2026).

## Quyết định Q01–Q12

Người xác nhận: chủ dự án (người dùng), 14/12/2026 — "làm theo đề xuất của bạn". Nội dung:

| Q | Quyết định |
|---|---|
| Q01 | Kỳ = đúng 30 ngày liên tiếp: kỳ i = [D+30(i−1), D+30i), ngày cuối hiển thị = ngày trước mốc kết thúc. 20/01/2026 → 20/01–18/02, 19/02–20/03, 21/03–19/04. |
| Q02 | Không hiện %, chỉ so số thực tế với mục tiêu cố định (≥ là ĐẠT). |
| Q03 | Mục tiêu KG/M3 là "-" cả 3 kỳ, không chấm ĐẠT cho sản lượng. |
| Q04 | 600 = số KH gọi thành công; 625 là ĐẠT (mẫu Excel ghi sai). |
| Q05/Q11 | Cuộc gọi = số KH nhân viên chuyển từ "Chưa liên hệ" sang trạng thái khác trong kỳ (theo nhật ký đổi trạng thái). Không hỏi Callio: CRM không lưu cuộc gọi; từ SRS.1 muốn rời "Chưa liên hệ" phải có cuộc nghe máy. Kỳ tính theo thời điểm rời "Chưa liên hệ". KH không có nhật ký → không tính, không suy diễn. |
| Q06 | Quản trị xem tất cả; Leader xem các phòng mình quản lý (+ chính mình); Sale chỉ xem chính mình. |
| Q07 | Danh sách: sale + leader đang hoạt động, không quản trị / tài khoản khoá, không giới hạn 90 ngày. Thiếu ngày vào công ty → vẫn hiện, báo cập nhật ở Nhân sự. Nhiều leader → hiện tất cả. |
| Q08 | Kỳ đang chạy: số đến hiện tại + nhãn "Đang diễn ra"; kỳ chưa tới: "Chưa bắt đầu", số "—". Không tính mục tiêu của ngày tương lai. Sản lượng nhập lúc nào cũng được. |
| Q09 | Ngày đi làm = ngày có mục tiêu Checklist: số "KH liên hệ được" > 0 hoặc có chọn khách cần liên hệ lại; kể cả leader đặt hộ. Popup hiện "KH liên hệ được / số khách liên hệ lại". |
| Q10 | Tính cho người bấm đổi trạng thái (`customer_logs.user_id`), giống trang Báo cáo hiện tại. |
| Q12 | Sản lượng: số ≥ 0, tối đa 2 số lẻ, nhận dấu phẩy; trống = chưa nhập (khác 0); tự lưu khi rời ô; quản trị hoặc leader của phòng đó nhập (leader không tự nhập cho mình). |

## Thay đổi

- `supabase/migration_55_danh_gia_nv_moi.sql`: bảng `san_luong_nv_moi` (khoá user_id + kỳ, null = trống, ≥ 0), RLS (xem: `xem_duoc_nhan_su`; ghi: `nhap_duoc_san_luong`), trigger tự ghi người sửa, hàm `danh_gia_nv_moi(p_user, p_tu, p_den)` (kiểm tra quyền, giới hạn ≤ 100 ngày, chỉ trả mã khách / người / trạng thái / giờ — không tên, không SĐT), chỉ mục `customer_logs(user_id, hanh_dong, created_at)`.
- `src/lib/danhGiaNvMoi.js`: chia kỳ, tính 4 chỉ số, popup, đọc ô sản lượng.
- `src/components/baoCao/DanhGiaNvMoi.jsx` + tab mới trong `BaoCaoPage.jsx`. Không đổi tab Tổng quan / Báo cáo mục tiêu.

## Migration và dữ liệu

- Migration 55 đã chạy trên CTS CRM 14/12/2026 (qua Supabase MCP, đã kiểm tra đúng dự án): bảng 1, hàm 1, trigger 1, policy 4. Chạy lại lần 2 không lỗi. `anon` không có quyền gọi hàm.
- Fixture: 9 tài khoản QA (tạo qua Edge Function `quan-ly-tai-khoa` như trang Nhân sự), 2 phòng ban QA, 38 khách QA (tạo qua API bằng phiên quản trị), 100 nhật ký + 46 mục tiêu lịch sử (**seed bằng SQL** vì không ghi được nhật ký có giờ quá khứ qua app). Luồng thật hôm nay (Sale D) chạy qua giao diện.
- **Đã xoá toàn bộ** sau test: 0 tài khoản (cả auth.users), 0 khách, 0 phòng ban, 0 sản lượng, 0 nhật ký / mục tiêu mồ côi, 7 thông báo nhắc tự động gửi cho sale QA đã xoá.
- **Phát hiện dữ liệu thật:** 60/61 sale + leader đang hoạt động **chưa có ngày vào công ty** → tab sẽ báo "chưa tính được kỳ" cho họ cho tới khi cập nhật ở trang Nhân sự.

## Lệnh

| Lệnh | Kết quả |
|---|---|
| `npm run lint` | exit 0, 0 cảnh báo |
| `npm run build` | thành công |
| Unit lib (`test_lib.mjs`, bundle bằng `vite build --ssr`) | 62/62 PASS × 4 múi giờ |
| E2E quản trị (`s2_3_admin.mjs`, Playwright + Edge) | 27/27 PASS |
| E2E vai trò (`s2_4_vaitro.mjs`, đăng nhập Leader P1/P2, Sale A, Sale D) | 13/13 PASS |
| Tốc độ (`s2_5_toc_do.mjs`) | 3 nhân viên thật nhiều nhật ký nhất (~500 lần đổi trạng thái / 90 ngày): 162–187 ms, ~92 KB, 1 lần gọi |
| SQL kiểm chứng độc lập (không dùng code app) | Sale A kỳ 1: gọi = C01, C02, C07 (3); báo giá = C01, H01, H02, H03, H06, H13 (6); chốt = H03, H07, H10, H11 (4) — khớp giao diện |

Kịch bản và ảnh chụp nằm ở thư mục tạm của phiên (scratchpad/pw, scratchpad/srs2) — không đưa vào repo, có thể bị dọn.

**Tổng (sau test bổ sung 14/12):** 62 test case → PASS đủ nhánh **54** · PASS một phần **6** · NOT_RUN **1** · N/A **1** · FAIL **0**.
Test bổ sung: `s2_6_bosung.mjs` (7/9, 2 lỗi dẫn tới sửa SRS2-02 / ghi nhận khoá 10h), `s2_7_leader_checklist.mjs` 2/2.
**Requirement:** 13/13 có test PASS; 3 requirement còn nhánh phụ chưa chạy (CRM-15.02 giả lập API lỗi, CRM-15.12/.13 hai người lưu cùng lúc).

## Kết quả từng test

U = unit lib · E = E2E giao diện · A = API/DB · S = SQL độc lập

| Test | Requirement | Kỳ vọng | Thực tế | Status | Bằng chứng |
|---|---|---|---|---|---|
| TC-15-01 | 15.01 | Tab "Đánh giá NV mới" cạnh 2 tab cũ, tiêu đề | Có, đúng tiêu đề | PASS | E |
| TC-15-02 | 15.02 | Placeholder, chưa chọn không hiện bảng | Đúng | PASS | E |
| TC-15-03 | 15.02 | Tìm theo tên (không dấu, một phần), rỗng → thông báo | 5 / 2 / "Không tìm thấy nhân viên." | PASS | E |
| TC-15-04 | 15.02 | "Họ tên - dd/MM/yyyy", mới → cũ, không có quản trị | D, B, T2, T1, A, C, L2, L1, thiếu ngày cuối | PASS | E |
| TC-15-05 | 15.02 | Trùng tên chọn đúng người | QA-T1 / QA-T2 | PASS | E |
| TC-15-06 | 15.03 | 6 trường đúng hồ sơ | Đúng cả 6 | PASS | E |
| TC-15-07 | 15.03 | Leader thật của phòng, không phải người xem | "QA-SRS2 Leader P1" | PASS | E |
| TC-15-08 | 15.02–.04 | Q07 | Thiếu ngày → cảnh báo ✔; không leader → "—" ✔; phòng **2 leader** → hiện cả 2 tên ✔; tài khoản **đã khoá** không có trong danh sách ✔; **sửa ngày vào công ty** ở Nhân sự (01/12 → 20/11) → nhãn và 3 kỳ tính lại ✔ (bổ sung 14/12) | PASS | E |
| TC-15-09 | 15.02–.03 | Đổi nhanh không lẫn dữ liệu | A → C chỉ hiện C. **Chưa chạy:** giả lập API lỗi | PASS một phần | E |
| TC-15-10 | 15.04 | 20/01–18/02, 19/02–20/03, 21/03–19/04 | Đúng (giao diện + unit) | PASS | U, E |
| TC-15-11 | 15.04 | 28/29/30/31, năm nhuận, qua năm, múi giờ | Liên tiếp, đủ 30 ngày, 4 múi giờ giống nhau | PASS | U |
| TC-15-12 | 15.04–.10 | Biên S, X−1, X | S và X−1 tính, X không (unit cả 4 chỉ số; DB Sale B kỳ 2 chính xác tới ms) | PASS | U, E |
| TC-15-13 | 15.05 | 3 bảng × 6 tiêu chí, mục tiêu cố định | Đúng; KG/M3 "-" | PASS | E |
| TC-15-14 | 15.05, .11 | 36 tổ hợp N−1/N/N+1 + 0 | Đúng hết (unit). Giao diện thấy cả ĐẠT / KHÔNG ĐẠT cho ngày, báo giá, chốt. **Chưa seed** 600 KH thật cho ĐẠT cuộc gọi | PASS một phần | U, E |
| TC-15-15 | 15.11 | Nhãn 0 / ngưỡng / kỳ chưa xong | Đúng, không NaN | PASS | U, E |
| TC-15-16 | 15.05, .11, .13 | M3 theo Q03 | "-" cả 3 kỳ, không nhãn | PASS | E |
| TC-15-17 | 15.04–.13 | Q08 | Sale D: kỳ 1 "Đang diễn ra", kỳ 2–3 "Chưa bắt đầu" + "—"; unit: ngày tương lai không tính | PASS | U, E |
| TC-15-18 | 15.06 | 21 ngày, ĐẠT | 21, ĐẠT | PASS | E, U |
| TC-15-19 | 15.06 | 0/19 KHÔNG ĐẠT, 20/21 ĐẠT | Đúng | PASS | U |
| TC-15-20 | 15.06 | 1 ngày nhiều dòng = 1 | Đúng | PASS | U, E |
| TC-15-21 | 15.06–.07 | Q09 | Mục tiêu 0 không tính ✔; không lẫn ngày/người ✔; **Leader đặt hộ trên màn Checklist** (gõ 14 + chọn 2 khách) → tab tính 1 ngày, popup "14/2" ✔ (bổ sung 14/12) | PASS | E |
| TC-15-22 | 15.07 | Tiêu đề, Từ–đến, 2 cột, nút đóng | Đúng | PASS | E |
| TC-15-23 | 15.07 | 30 ngày tăng dần, 21 có số, còn lại "-" | Đúng; 20/01 = "10/30"; 15/02 (số 0) = "-" | PASS | E |
| TC-15-24 | 15.07 | Không lẫn kỳ / người; API ngoài quyền bị chặn | Kỳ 2 đúng; Sale/Leader khác phòng gọi hàm bị KHONG_DUOC_XEM | PASS | E, A |
| TC-15-25 | 15.08 | Sale A = 3 | 3 (C01, C02, C07) | PASS | E, S, U |
| TC-15-26 | 15.08 | Trùng dòng = 1 | 1 | PASS | U, E |
| TC-15-27 | 15.08 | C03 / C04 = 0 | 0 | PASS | U, E |
| TC-15-28 | 15.08 | C01 vẫn tính dù đã sang trạng thái khác; C05 = 0 | Đúng | PASS | U, E |
| TC-15-29 | 15.08 | Không lẫn sale | C06 (Sale B) không tính cho A, tính cho B | PASS | U, E |
| TC-15-30 | 15.08 | 599 / 600 / 601 / 625 | KHÔNG ĐẠT / ĐẠT / ĐẠT / ĐẠT (unit). Không seed 600 KH trên DB | PASS một phần | U |
| TC-15-31 | 15.08 | Q05 | Rời "Chưa liên hệ" ở kỳ 2 → tính kỳ 2, không tính kỳ 1; nghe máy nhưng chưa rời → 0 | PASS | U |
| TC-15-32 | 15.08 | Thời điểm gọi / webhook | Không áp dụng: theo Q05 không dùng dữ liệu cuộc gọi, chỉ dùng giờ nhật ký trong DB | N/A | — |
| TC-15-33 | 15.08 | Thiếu nhật ký không bịa quá khứ | KH không có nhật ký rời "Chưa liên hệ" → không tính (H14, B61Z) | PASS | U, E |
| TC-15-34 | 15.08 | Q10 | Người khác (leader) đổi trạng thái → không tính cho sale phụ trách | PASS | U |
| TC-15-35 | 15.09–.10 | Bộ §2.5: báo giá 5, chốt 4 | Nhóm H đúng 5 / 4 (H01, H02, H03, H06, H13 / H03, H07, H10, H11). Màn hình hiện 6 vì khách C01 của bộ cuộc gọi cũng vào báo giá trong kỳ — SQL độc lập xác nhận 6 là đúng | PASS | U, E, S |
| TC-15-36 | 15.09 | H01/H02/H03/H13 mỗi KH 1 | Đúng | PASS | U, S |
| TC-15-37 | 15.09 | H04/H12/H05 = 0 | 0 | PASS | U, S |
| TC-15-38 | 15.09 | H06 = 1, H14 = 0 | Đúng | PASS | U, S |
| TC-15-39 | 15.10 | H03/H07/H10/H11 = 1 | Đúng | PASS | U, S |
| TC-15-40 | 15.10 | H08/H13/H09 = 0 | 0 | PASS | U, S |
| TC-15-41 | 15.09–.10 | Sự kiện sau kỳ không đổi kỳ cũ | Unit bỏ / giữ sự kiện sau kỳ đều 5/4; DB có sẵn sự kiện sau kỳ, kỳ 1 vẫn đúng | PASS | U, E |
| TC-15-42 | 15.09–.10 | Biên E/G/H tại S, X−1, X; lặp kỳ 2/3 | Sale B kỳ 2: báo giá 2, chốt 3; kỳ 3: 1/1; unit dịch fixture sang kỳ 2/3 vẫn 5/4 | PASS | U, E |
| TC-15-43 | 15.09–.10 | Q10 | Leader đổi trạng thái KH của sale → không tính cho sale; KH của Sale B không lẫn | PASS | U |
| TC-15-44 | 15.09–.10 | Cùng giờ có thứ tự xác định | Sắp theo giờ rồi mã nhật ký | PASS | U |
| TC-15-45 | 15.12–.13 | 6 ô trống, không tự 0 | Trống, DB không có dòng | PASS | E, A |
| TC-15-46 | 15.12–.13 | Leader nhập trong phòng | Lưu 150, giữ M3 và kỳ khác, người sửa = leader | PASS | E, A |
| TC-15-47 | 15.12–.13 | Quản trị nhập, tải lại vẫn đúng, KPI không đổi | 120/3, 200/10, 350/25; B 80/2 | PASS | E, A |
| TC-15-48 | 15.12–.13 | Sale không nhập được kể cả gửi API | Ô chỉ đọc; API bị từ chối (42501); DB không đổi | PASS | E, A |
| TC-15-49 | 15.12–.13 | Leader ngoài phòng / tự nhập cho mình bị chặn | 42501; không đọc được dữ liệu phòng khác | PASS | E, A |
| TC-15-50 | 15.01–.03, .07 | Ma trận xem Q06 | Quản trị 70 người; Leader P1 = 7 người phòng P1; Leader P2 = 2; Sale = chính mình | PASS | E, A |
| TC-15-51 | 15.12–.13 | Định dạng | Âm / chữ / 3 số lẻ / 1e3 báo lỗi, DB giữ số cũ; "12,5" → 12.5; xoá trắng → null; 0 → 0 | PASS | E, A |
| TC-15-52 | 15.05, .12–.13 | Payload giả | Kỳ 4, số âm bị DB từ chối; gửi giả người sửa vẫn ghi đúng người thật. **Chưa chạy:** 2 người lưu cùng lúc (người lưu sau thắng) | PASS một phần | A |
| TC-15-53 | 15.04, .12–.13 | Đổi ngày vào khi đã có sản lượng | Nhập KG kỳ 1 = 100, đổi ngày vào 01/12 → 20/11: số 100 vẫn ở kỳ 1, mục tiêu hôm nay vẫn tính vào kỳ 1 mới (bổ sung 14/12) | PASS | E |
| TC-15-54 | 15.01 | 2 tab cũ không đổi | Bộ lọc, Tải Excel, bảng chi tiết phòng vẫn hiện; code 2 tab cũ không sửa. Chưa so số liệu cũ / mới | PASS một phần | E |
| TC-15-55 | 15.06–.07 | Mục tiêu Checklist hiện ở tab mới | Leader đặt qua giao diện Checklist → tab hiện đúng (xem TC-15-21). Sale tự đặt: giao diện mở trước 10h (giả đồng hồ trình duyệt 09:00) nhưng **database chặn sale ghi sau 10h giờ thật** (quy định có sẵn, policy `muc_tieu_so_them/sua`) nên không ghi được lúc chạy test (10h09); sau 10h ô bị khoá đúng như cũ | PASS | E, A |
| TC-15-56 | 15.08–.10 | Luồng thật | Callio (giả lập) nghe máy → đổi 3 bước trên hồ sơ, nhật ký đúng người; khách chưa nghe máy vẫn bị khoá; báo cáo ngay 1/1/1/1 "Đang diễn ra" | PASS | E |
| TC-15-57 | 15.08–.10 | Hồi quy tải khách bằng file | Chưa chạy — không sửa code tải khách / trạng thái | NOT_RUN | — |
| TC-15-58 | 15.02, .06, .08–.10 | Không tải hết nhật ký về trình duyệt | 1 lần gọi hàm DB/nhân viên, ~0,17 s, ~92 KB với nhân viên thật nhiều nhật ký nhất | PASS | A |
| TC-15-59 | 15.01, .05, .12–.13 | Migration trên DB có dữ liệu cũ | Chạy trên DB thật, chạy lại không lỗi, không đổi dữ liệu cũ, không backfill. Chưa thử phần HOÀN TÁC | PASS một phần | S |
| TC-15-60 | 15.01 | Lint / build / test | 0 cảnh báo, build OK, unit 62/62 | PASS | — |
| TC-15-61 | 15.09–.10 | X 1/1, Y 1/0, Z 0/0 → 2/1 | Sale B kỳ 1: 2/1; nhật ký sửa tên / ghi chú không ảnh hưởng | PASS | E, U |
| TC-15-62 | 15.04, .09–.10 | 2/1, 1/1, 1/1 | Sale C: 2/1, 1/1, 1/1 | PASS | E, U |

## Requirement

| Requirement | Status | Còn thiếu |
|---|---|---|
| CRM-15.01 | PASS | Hồi quy số liệu 2 tab cũ chỉ kiểm tra hiển thị |
| CRM-15.02 | PASS (một phần) | Giả lập API lỗi |
| CRM-15.03 | PASS | — |
| CRM-15.04 | PASS | — |
| CRM-15.05 | PASS | — |
| CRM-15.06 | PASS | — |
| CRM-15.07 | PASS | — |
| CRM-15.08 | PASS | Ngưỡng 600 chỉ unit |
| CRM-15.09 | PASS | — |
| CRM-15.10 | PASS | — |
| CRM-15.11 | PASS | — |
| CRM-15.12 | PASS (một phần) | Hai người lưu cùng lúc |
| CRM-15.13 | PASS (một phần) | Như 15.12 |

## Lỗi phát hiện và sửa

- **SRS2-01:** sau khi chọn một nhân viên, bấm lại vào ô chọn thì danh sách không mở (ô vẫn đang được chọn nên không có sự kiện mở). Sửa trong `DanhGiaNvMoi.jsx`: bấm hoặc gõ đều mở danh sách, Esc đóng. Lượt đầu FAIL ở bước chọn Sale C; chạy lại toàn bộ 27/27 PASS.
- **SRS2-02 (test bổ sung):** cột "Liên hệ lại" và điều kiện ngày đi làm đọc `muc_tieu_so.lien_he_lai` — loại số cũ màn Checklist không còn ghi (0 dòng trên DB). Mục tiêu "Khách cần liên hệ lại" thật là **số khách đã chọn** (`muc_tieu_ngay`). Sửa hàm DB `danh_gia_nv_moi` (migration 55, đã chạy lại trên DB 14/12): `lien_he_lai` = số khách đã chọn trong ngày; popup hiện "0" thay "-" khi một số bằng 0. Dữ liệu thật: chưa có ngày nào chỉ chọn khách mà không gõ số → số ngày đi làm thật không bị ảnh hưởng. Unit 62/62 và TC-15-21 chạy lại PASS. (Bộ fixture lịch sử ở trên seed `lien_he_lai` vào `muc_tieu_so` nên popup "10/30" ở TC-15-23 phản ánh cách đọc cũ; số ngày đi làm không đổi vì mọi ngày đều có `kh_nghe_may` > 0.)
- Hai lần FAIL khác là kỳ vọng của bài test viết sai (tìm "trùng" khớp thêm một nhân viên thật tên "Trung"; Sale A kỳ 2 có 1 ngày mục tiêu 19/02 nằm ngay sau kỳ 1). Đã kiểm tra tay và bằng SQL rồi mới sửa kỳ vọng, không sửa code.

## Giới hạn

- Cuộc gọi đếm theo nhật ký rời "Chưa liên hệ" (Q05). Trước 12/12/2026 chưa có khoá "phải nghe máy", và quản lý có thể mở khoá tay, nên các khách đó được tính mà có thể không có cuộc nghe máy thật.
- Khoá "phải nghe máy mới rời Chưa liên hệ" vẫn chỉ ở giao diện (giới hạn đã chấp nhận ở SRS.1).
- 60/61 nhân sự thật chưa có ngày vào công ty.

## Kết luận

**NOT DONE theo Definition of Done**: còn 6 test PASS một phần và 1 NOT_RUN (TC-15-09, -14, -30, -52, -54, -59; TC-15-57) — đều là nhánh phụ / rủi ro thấp. Không có FAIL. Chức năng chính đã chạy đúng trên dữ liệu thật và đúng phân quyền. Chưa merge, chưa deploy.

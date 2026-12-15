// Chỉ số báo cáo theo SRS CRM-06..09: nhóm trạng thái A–H, 5 tỷ lệ hiệu suất, tỷ lệ chậm hẹn, ma trận chốt đơn.
// Không có giao diện, không đọc database — chỉ tính trên danh sách khách đã lọc theo kỳ / phòng / sale / quyền.
import { boDau } from './nhacViec'
import { mienCua, DS_MIEN, KENH_NGUON_OPTIONS } from './constants'

// A–H chỉ là ký hiệu để đọc công thức (không lưu vào database). Trạng thái thật do admin tự đặt tên,
// nên nhận diện theo tên (không dấu). Thứ tự kiểm tra quan trọng: "chưa kết bạn zalo" phải xét trước "đã kết bạn zalo".
export const NHOM = [
  { k: 'A', ten: 'Chưa liên hệ' },
  { k: 'B', ten: 'KH nghe máy chưa xác định trạng thái' },
  { k: 'C', ten: 'KH tiềm năng chưa kết bạn zalo' },
  { k: 'D', ten: 'KH đã kết bạn zalo' },
  { k: 'E', ten: 'KH đã gửi báo giá' },
  { k: 'F', ten: 'KH hẹn đi đơn' },
  { k: 'G', ten: 'KH chốt' },
  { k: 'H', ten: 'KH bỏ' },
]
const NHAN_DIEN = [
  ['A', (t) => /^chua lien he/.test(t)],
  ['B', (t) => /chua xac dinh/.test(t)],
  ['C', (t) => /chua ket ban zalo|tiem nang/.test(t)],
  ['D', (t) => /ket ban zalo/.test(t)],
  ['E', (t) => /bao gia/.test(t)],
  ['F', (t) => /hen di don/.test(t)],
  ['G', (t, s) => s.la_chot === true || /\bchot\b/.test(t)],
  ['H', (t) => /\bbo\b|tu choi|ngung/.test(t)],
]

// Mã trạng thái → 'A'..'H' (không nhận ra thì không có trong Map)
export function nhomTrangThai(statuses = []) {
  const m = new Map()
  for (const s of statuses) {
    const t = boDau(s.ten)
    const hit = NHAN_DIEN.find(([, f]) => f(t, s))
    if (hit) m.set(s.ma, hit[0])
  }
  return m
}

// Tỷ lệ = tử / mẫu; mẫu 0 → null (hiện "—", không NaN / Infinity)
const chia = (tu, mau) => (mau > 0 ? tu / mau : null)

// 5 tỷ lệ hiệu suất từ số khách ĐANG ở từng nhóm (SRS H96..H104). T = tổng khách của tập đang xét.
export function tinhTyLe(n, T) {
  const { B = 0, C = 0, D = 0, E = 0, F = 0, G = 0 } = n
  return {
    ngheMay: chia(B + C + D + E + F + G, T),
    ketBan: chia(D + E + F + G, B + C + D + E + F + G),
    guiBG: chia(E + F + G, D + E + F + G),
    hen: chia(F + G, E + F + G),
    chot: chia(G, F + G),
  }
}

// Công thức hiện trong popup "Giải thích" (nút (i)) và tiêu đề cột
export const CHI_SO = [
  { k: 'ngheMay', ten: 'Tỷ lệ nghe máy', tu: ['B', 'C', 'D', 'E', 'F', 'G'], mau: 'T' },
  { k: 'ketBan', ten: 'Tỷ lệ kết bạn zalo', tu: ['D', 'E', 'F', 'G'], mau: ['B', 'C', 'D', 'E', 'F', 'G'] },
  { k: 'guiBG', ten: 'Tỷ lệ gửi BG', tu: ['E', 'F', 'G'], mau: ['D', 'E', 'F', 'G'] },
  { k: 'hen', ten: 'Tỷ lệ hẹn', tu: ['F', 'G'], mau: ['E', 'F', 'G'] },
  { k: 'chot', ten: 'Tỷ lệ chốt', tu: ['G'], mau: ['F', 'G'] },
]

// Tỷ lệ chậm hẹn chăm sóc lại, tính riêng nhóm E (đã gửi BG) và F (hẹn đi đơn). Chỉ tính khách CÓ ngày hẹn.
//  - Chậm: lần chăm sóc gần nhất (tab Chăm sóc) SAU ngày hẹn đang lưu,
//          hoặc đã quá ngày hẹn (trước hôm nay) mà chưa chăm sóc lại từ ngày hẹn.
//  - Đúng hẹn: chăm sóc gần nhất vào đúng / trước ngày hẹn và chưa quá hạn.
// csMoiNhat: Map customer_id → ngày chăm sóc gần nhất 'YYYY-MM-DD'
export function laChamHen(c, csMoiNhat, homNay) {
  const hen = String(c.ngay_cham_soc_tiep_theo || '').slice(0, 10)
  if (!hen) return null
  const gan = csMoiNhat.get(c.id) || ''
  if (gan && gan > hen) return true
  if (hen < homNay && (!gan || gan < hen)) return true
  return false
}

/**
 * Tóm tắt một tập khách: đếm theo mã trạng thái, theo nhóm A–H, 5 tỷ lệ, 2 tỷ lệ chậm hẹn.
 * khac = số khách ở trạng thái không thuộc A–H (vẫn tính trong tổng T).
 */
export function tomTatKhach(ds, { nhomCua, csMoiNhat, homNay }) {
  const dem = {}
  const nhom = Object.fromEntries(NHOM.map((x) => [x.k, 0]))
  let khac = 0
  const cham = { E: { cham: 0, tong: 0 }, F: { cham: 0, tong: 0 } }
  for (const c of ds) {
    dem[c.trang_thai_cham_soc] = (dem[c.trang_thai_cham_soc] || 0) + 1
    const k = nhomCua.get(c.trang_thai_cham_soc)
    if (k) nhom[k] += 1
    else khac += 1
    if (k === 'E' || k === 'F') {
      const v = laChamHen(c, csMoiNhat, homNay)
      if (v !== null) { cham[k].tong += 1; if (v) cham[k].cham += 1 }
    }
  }
  return {
    tong: ds.length, dem, nhom, khac,
    tyLe: tinhTyLe(nhom, ds.length),
    chamE: chia(cham.E.cham, cham.E.tong), chamF: chia(cham.F.cham, cham.F.tong), cham,
  }
}

// ===== Ma trận chốt đơn: Nguồn khách hàng × Vùng miền (SRS CRM-09, SRS.3 CRM-20.02 / 23.01) =====
// Chỉ khách CHỐT (nhóm G) có đủ nguồn và tỉnh xác định được miền; còn lại đếm vào "thieu".
// Mặc định: nguồn tự tìm (kenh_nguon). Ma trận Marketing: cot = NGUON_MKT_OPTIONS, truong = 'nguon_mkt'.
export function maTranChot(ds, nhomCua, cot = KENH_NGUON_OPTIONS, truong = 'kenh_nguon') {
  return demMaTran(ds.filter((c) => nhomCua.get(c.trang_thai_cham_soc) === 'G').map((c) => [c.khu_vuc, c[truong]]), cot)
}

// Đếm ma trận từ danh sách [tỉnh, nguồn, số khách] (không ghi số khách = 1 khách chốt)
export function demMaTran(ds, cot) {
  const so = DS_MIEN.map(() => cot.map(() => 0))
  let thieu = 0
  for (const [khuVuc, nguon, n = 1] of ds) {
    const i = DS_MIEN.indexOf(mienCua(khuVuc))
    const j = cot.findIndex((o) => o.value === nguon)
    if (i < 0 || j < 0) { thieu += n; continue }
    so[i][j] += n
  }
  const tongHang = so.map((r) => r.reduce((a, x) => a + x, 0))
  const tongCot = cot.map((_, j) => so.reduce((a, r) => a + r[j], 0))
  return { so, tongHang, tongCot, tong: tongHang.reduce((a, x) => a + x, 0), thieu, cot }
}

// Bảng tỷ lệ của ma trận, tính bằng số nguyên "phần vạn" (1 = 0,01%) để không sai số khi cộng.
// 11 ô đầu làm tròn bình thường; ô cuối (Miền Nam – cột cuối: Website / Event) = 100% − tổng 11 ô (SRS H170).
// Tổng hàng / cột cộng từ các ô đã hiển thị → tổng luôn đúng 100,00%. Không có khách → mọi ô 0%.
// Trường hợp hiếm làm tròn khiến ô cuối bị âm: chia lại cả 12 ô theo phần dư lớn nhất (vẫn tổng 100%, không ô nào âm).
export function tyLeMaTran({ so, tong }) {
  const R = so.length, C = so[0].length
  if (!tong) {
    const o = so.map((r) => r.map(() => 0))
    return { o, hang: o.map(() => 0), cot: so[0].map(() => 0), tong: 0 }
  }
  let o = so.map((r) => r.map((x) => Math.round((x * 10000) / tong)))
  const tong11 = o.flat().slice(0, R * C - 1).reduce((a, x) => a + x, 0)
  o[R - 1][C - 1] = 10000 - tong11
  if (o[R - 1][C - 1] < 0) {
    const goc = so.flat().map((x, idx) => ({ idx, nguyen: Math.floor((x * 10000) / tong), du: (x * 10000) % tong }))
    let con = 10000 - goc.reduce((a, g) => a + g.nguyen, 0)
    for (const g of [...goc].sort((a, b) => b.du - a.du)) { if (con <= 0) break; g.nguyen += 1; con -= 1 }
    o = so.map((r, i) => r.map((_, j) => goc[i * C + j].nguyen))
  }
  const hang = o.map((r) => r.reduce((a, x) => a + x, 0))
  const cot = o[0].map((_, j) => o.reduce((a, r) => a + r[j], 0))
  return { o, hang, cot, tong: hang.reduce((a, x) => a + x, 0) }
}

// Phần vạn → "12,34%"
export const hienPhanVan = (pv) => `${new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(pv / 100)}%`

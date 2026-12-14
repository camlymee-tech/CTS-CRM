// Đánh giá nhân viên mới (SRS.2, CRM-15). Không có giao diện, không đọc database — chỉ tính trên dữ liệu
// hàm DB danh_gia_nv_moi trả về (migration 55). Quyết định nghiệp vụ người dùng chốt 14/12/2026:
// - Kỳ = đúng 30 ngày liên tiếp từ ngày vào công ty (giờ Việt Nam). Kỳ i: [D + 30(i-1), D + 30i).
// - Cuộc gọi = số khách nhân viên chuyển từ "Chưa liên hệ" sang trạng thái khác trong kỳ (từ SRS.1 muốn rời
//   "Chưa liên hệ" phải có cuộc gọi nghe máy Callio). Mỗi khách tính 1 lần / kỳ.
// - Báo giá / Chốt: khách được nhân viên chuyển VÀO "KH đã gửi báo giá" / "KH chốt" trong kỳ, và trạng thái theo nhật ký
//   đổi trạng thái gần nhất tính đến hết kỳ là E/F/G (báo giá) hoặc G (chốt).
// - Tính cho người bấm đổi trạng thái. Ngày đi làm = ngày có mục tiêu Checklist với ít nhất 1 số > 0.
import { congNgay, dinhDangNgay } from './ngay'
import { maChuaLienHe } from './nhacViec'
import { nhomTrangThai } from './chiSoBaoCao'

export const SO_NGAY_KY = 30
export const MUC_TIEU = [
  { ngay: 20, goi: 600, baoGia: 6, chot: 1 },
  { ngay: 20, goi: 600, baoGia: 10, chot: 2 },
  { ngay: 20, goi: 600, baoGia: 20, chot: 4 },
]

// Nửa đêm giờ Việt Nam của ngày YYYY-MM-DD → mili giây (không phụ thuộc múi giờ của máy)
export const dauNgayVN = (ymd) => Date.parse(`${ymd}T00:00:00+07:00`)
// Mốc thời gian → ngày YYYY-MM-DD theo giờ Việt Nam
export const ngayVN = (ms) => new Date(ms + 7 * 3600000).toISOString().slice(0, 10)

// 3 kỳ đánh giá từ ngày vào công ty. tu / den: ngày hiển thị (tính cả 2 đầu); batDau / ketThuc: mili giây [batDau, ketThuc)
export function cacKy(ngayVao) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(String(ngayVao || ''))) return []
  const d = String(ngayVao).slice(0, 10)
  return [0, 1, 2].map((i) => {
    const tu = congNgay(d, SO_NGAY_KY * i)
    const sau = congNgay(d, SO_NGAY_KY * (i + 1))
    return { ky: i + 1, tu, den: congNgay(sau, -1), batDau: dauNgayVN(tu), ketThuc: dauNgayVN(sau) }
  })
}

// 'chua_bat_dau' | 'dang_dien_ra' | 'da_xong'
export function tinhTrangKy(k, bayGio = Date.now()) {
  if (bayGio < k.batDau) return 'chua_bat_dau'
  if (bayGio < k.ketThuc) return 'dang_dien_ra'
  return 'da_xong'
}

// Danh sách các ngày YYYY-MM-DD từ tu đến den (tính cả 2 đầu)
export function cacNgay(tu, den) {
  const ds = []
  for (let x = tu; x <= den; x = congNgay(x, 1)) ds.push(x)
  return ds
}

// Đổi mảng thô của hàm DB sang object; sắp theo thời điểm rồi mã nhật ký (thứ tự xác định khi trùng giờ)
export function docLogs(raw = []) {
  return raw
    .map(([customer_id, user_id, chi_tiet, created_at, id]) => {
      const [tu, den] = String(chi_tiet || '').split(' → ')
      return { customer_id, user_id, tu: tu || '', den: den || '', t: Date.parse(created_at), id: String(id || '') }
    })
    .filter((l) => !Number.isNaN(l.t))
    .sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

// Nhật ký lưu mã trạng thái; nhận cả tên cho chắc (giống la_tt_chua_lien_he trong migration 53)
function boNhanDien(statuses) {
  const nhom = nhomTrangThai(statuses)
  const theoTen = new Map(statuses.map((s) => [s.ten, nhom.get(s.ma)]))
  const maA = new Set(maChuaLienHe(statuses))
  const tenA = new Set(statuses.filter((s) => maA.has(s.ma)).map((s) => s.ten))
  return {
    nhomCua: (x) => nhom.get(x) ?? theoTen.get(x),
    laA: (x) => maA.has(x) || tenA.has(x),
  }
}

/**
 * Tính số liệu 1 kỳ.
 * logs: kết quả docLogs · mucTieu: [[ngay, loai, so], …] · userId: nhân viên được đánh giá · k: 1 phần tử của cacKy
 * Trả { ngay, ngayCo: Set, goi, baoGia, chot } — số liệu tính đến hết kỳ (hoặc đến bayGio nếu kỳ đang chạy).
 */
export function tinhKy({ logs, mucTieu = [], userId, k, statuses = [], bayGio = Date.now() }) {
  const { nhomCua, laA } = boNhanDien(statuses)
  const cuoi = Math.min(k.ketThuc, Math.max(bayGio, k.batDau))
  const trongKy = (l) => l.t >= k.batDau && l.t < cuoi

  const goi = new Set()
  const vaoE = new Set()
  const vaoG = new Set()
  for (const l of logs) {
    if (l.user_id !== userId || !trongKy(l) || !l.den || l.tu === l.den) continue
    if (laA(l.tu) && !laA(l.den)) goi.add(l.customer_id)
    const n = nhomCua(l.den)
    if (n === 'E') vaoE.add(l.customer_id)
    if (n === 'G') vaoG.add(l.customer_id)
  }

  // Trạng thái tại cuối kỳ = "mới" của nhật ký đổi trạng thái gần nhất trước mốc cuối (của bất kỳ ai)
  const cuoiKy = new Map()
  for (const l of logs) if (l.t < cuoi) cuoiKy.set(l.customer_id, l.den)
  const baoGia = [...vaoE].filter((id) => ['E', 'F', 'G'].includes(nhomCua(cuoiKy.get(id)))).length
  const chot = [...vaoG].filter((id) => nhomCua(cuoiKy.get(id)) === 'G').length

  // Ngày đi làm: ngày trong kỳ (không tính ngày sau hôm nay) có ít nhất 1 số mục tiêu > 0
  const homNay = ngayVN(bayGio)
  const ngayCo = new Set(mucTieu
    .filter(([ngay, , so]) => ngay >= k.tu && ngay <= k.den && ngay <= homNay && Number(so) > 0)
    .map(([ngay]) => ngay))

  return { ngay: ngayCo.size, ngayCo, goi: goi.size, baoGia, chot }
}

// Dòng popup "Ngày đi làm": mỗi ngày của kỳ, mục tiêu "KH nghe máy / Liên hệ lại" hoặc '-' nếu không đặt.
// kh_nghe_may = số sale gõ ở Checklist; lien_he_lai = số khách đã chọn cần liên hệ lại (hàm DB đếm từ muc_tieu_ngay)
export function dongNgayDiLam(k, mucTieu = [], ngayCo = new Set()) {
  const theoNgay = new Map()
  for (const [ngay, loai, so] of mucTieu) {
    if (!theoNgay.has(ngay)) theoNgay.set(ngay, {})
    theoNgay.get(ngay)[loai] = so
  }
  return cacNgay(k.tu, k.den).map((ngay) => {
    const m = theoNgay.get(ngay)
    const hien = (v) => (v === undefined || v === null || v === '' ? '0' : String(Number(v)))
    return { ngay, hienNgay: dinhDangNgay(ngay), mucTieu: ngayCo.has(ngay) ? `${hien(m?.kh_nghe_may)}/${hien(m?.lien_he_lai)}` : '-' }
  })
}

// Kết quả so với mục tiêu: { nhan, mau } — kỳ chưa xong không chấm ĐẠT / KHÔNG ĐẠT
export function ketQua(so, muc, tinhTrang) {
  if (tinhTrang === 'chua_bat_dau') return { nhan: 'Chưa bắt đầu', mau: 'slate' }
  if (tinhTrang === 'dang_dien_ra') return { nhan: 'Đang diễn ra', mau: 'amber' }
  return so >= muc ? { nhan: 'ĐẠT', mau: 'emerald' } : { nhan: 'KHÔNG ĐẠT', mau: 'rose' }
}

// Ô sản lượng: '' = để trống (null). Nhận dấu phẩy thập phân. Trả { giaTri } hoặc { loi }
export function docSanLuong(chu) {
  const s = String(chu ?? '').trim().replace(/\s/g, '').replace(',', '.')
  if (s === '') return { giaTri: null }
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return { loi: 'Nhập số từ 0 trở lên, tối đa 2 số lẻ (VD: 120 hoặc 12,5).' }
  const n = Number(s)
  if (n >= 1e10) return { loi: 'Số quá lớn.' }
  return { giaTri: n }
}

// Số → chữ hiển thị kiểu Việt Nam (12,5); null → ''
export const hienSo = (v) => (v === null || v === undefined || v === '' ? '' : String(v).replace('.', ','))

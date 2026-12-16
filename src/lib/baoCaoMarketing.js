// Báo cáo Marketing (SRS.3 CRM-22, CRM-23.01) — phần tính toán, không có giao diện.
// Dữ liệu thô do hàm DB bao_cao_marketing (migration 59) trả về đã gom nhóm:
//   nhom: [[sale_id, nguon_mkt, khu_vuc, trang_thai_cuoi_ky, so_khach, tong_giay, so_khach_co_giay], …]
//   thu_hoi: [[sale_cu, so_lan], …]
// Trạng thái đã là trạng thái TẠI CUỐI KỲ (database dựng lại từ nhật ký), nên ở đây chỉ phân nhóm và cộng.
import { homNayLocal, congNgay, dinhDangNgay } from './ngay'
import { laAdmin, laLeader, laMarketing, phongCuaNguoi } from './quyen'
import { maChuaLienHe, maKhBo } from './nhacViec'
import { nhomTrangThai, demMaTran } from './chiSoBaoCao'
import { NGUON_MKT_OPTIONS } from './constants'

// Bộ lọc "Ngày tạo data" (CRM-22.02). Mặc định Hôm nay. "7 ngày" = hôm nay + 6 ngày trước (Q10).
export const KY_MKT = [
  { value: 'hom_nay', label: 'Hôm nay' },
  { value: '7', label: '7 ngày' },
  { value: '30', label: '30 ngày' },
  { value: 'tat_ca', label: 'Tất cả' },
  { value: 'tuy_chon', label: 'Chọn khoảng thời gian' },
]

// [từ, đến] dạng 'YYYY-MM-DD' (tính cả 2 đầu) · Tất cả = [null, null]
export function khoangKyMkt(ky, tu, den, hom = homNayLocal()) {
  if (ky === 'tat_ca') return [null, null]
  if (ky === '7') return [congNgay(hom, -6), hom]
  if (ky === '30') return [congNgay(hom, -29), hom]
  if (ky === 'tuy_chon') {
    const a = tu || hom
    const b = den || a
    return a <= b ? [a, b] : [b, a]
  }
  return [hom, hom]
}

export function tenKyMkt(ky, tuNgay, denNgay) {
  if (ky === 'tat_ca') return 'Tất cả thời gian'
  if (tuNgay === denNgay) return `${ky === 'hom_nay' ? 'Hôm nay ' : ''}(${dinhDangNgay(tuNgay)})`
  return `${dinhDangNgay(tuNgay)} – ${dinhDangNgay(denNgay)}`
}

export const PHONG_QUAN_TRI = 'Quản trị'
export const CHUA_GIAO = 'Chưa giao sale'
export const CHUA_PHONG = 'Chưa có phòng ban'

// Khách tính vào phòng nào (Q13): theo người ĐANG phụ trách. Quản trị → dòng riêng "Quản trị";
// leader → phòng trên hồ sơ (phòng chính, để mỗi khách chỉ thuộc 1 phòng và tổng các phòng = TỔNG CỘNG).
export function phongTinh(p) {
  if (!p) return CHUA_GIAO
  if (laAdmin(p)) return PHONG_QUAN_TRI
  return p.phong_ban || phongCuaNguoi(p)[0] || CHUA_PHONG
}

// Giây → "13 phút 27 giây" / "2 giờ 5 phút" / "1 ngày 3 giờ"; không có → "—" (Q12)
export function hienThoiGian(giay) {
  if (giay == null || !Number.isFinite(giay)) return '—'
  const s = Math.round(giay)
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  const x = s % 60
  if (d) return `${d} ngày ${h} giờ`
  if (h) return `${h} giờ ${m} phút`
  if (m) return `${m} phút ${x} giây`
  return `${x} giây`
}

const chia = (tu, mau) => (mau > 0 ? tu / mau : null)

// Cộng các dòng nhóm thành 1 bộ chỉ số. Tỷ lệ / thời gian TB tính lại từ tổng tử, tổng mẫu (không lấy trung bình các tỷ lệ).
function cong(rows, soThuHoi = 0) {
  const o = { tong: 0, cho: 0, hen: 0, chot: 0, bo: 0, tongGiay: 0, soGiay: 0, thuHoi: soThuHoi }
  for (const r of rows) {
    o.tong += r.so
    if (r.loai) o[r.loai] += r.so
    o.tongGiay += r.tongGiay
    o.soGiay += r.soGiay
  }
  o.daNhan = o.tong - o.cho
  o.tg = o.soGiay > 0 ? o.tongGiay / o.soGiay : null
  o.chuyenDoi = chia(o.hen + o.chot, o.tong)   // (KH hẹn đi đơn + KH chốt) / tổng
  o.tyLeBo = chia(o.bo, o.tong)
  return o
}

/**
 * Tính toàn bộ Báo cáo Marketing.
 * duLieu: kết quả hàm DB (đã đổi thành { nhom, thuHoi }) · profiles: layNhanSu() · dsPhongBan: tên mọi phòng (bảng phong_ban)
 */
export function tinhBaoCaoMkt({ duLieu, profiles, dsPhongBan, statuses, currentProfile, locPhong, locSale }) {
  const nhomCua = nhomTrangThai(statuses)
  const maChua = new Set(maChuaLienHe(statuses))
  const maBo = new Set(maKhBo(statuses))
  // Phân nhóm trạng thái cuối kỳ: chờ tiếp nhận (Chưa liên hệ) · KH bỏ · KH chốt · KH hẹn đi đơn · còn lại = đã tiếp nhận khác
  const loaiCua = (tt) => (maChua.has(tt) ? 'cho' : maBo.has(tt) ? 'bo' : nhomCua.get(tt) === 'G' ? 'chot' : nhomCua.get(tt) === 'F' ? 'hen' : null)

  const theoId = new Map(profiles.map((p) => [p.id, p]))
  const phongCuaId = (id) => (id ? (theoId.has(id) ? phongTinh(theoId.get(id)) : CHUA_PHONG) : CHUA_GIAO)

  const rows = (duLieu?.nhom || []).map(([saleId, nguon, khuVuc, tt, so, tongGiay, soGiay]) => ({
    saleId: saleId || null, nguon, khuVuc, tt, loai: loaiCua(tt),
    so: Number(so) || 0, tongGiay: Number(tongGiay) || 0, soGiay: Number(soGiay) || 0,
    phong: phongCuaId(saleId),
  }))
  const thuHoi = new Map((duLieu?.thuHoi || []).map(([id, so]) => [id, Number(so) || 0]))

  // Phòng trong phạm vi: Quản trị / Marketing = mọi phòng (kể cả phòng 0 khách) + "Quản trị"; Leader = phòng mình quản lý
  const xemHet = laAdmin(currentProfile) || laMarketing(currentProfile)
  const phongPhamVi = xemHet
    ? [...[...new Set(dsPhongBan)].sort((a, b) => a.localeCompare(b, 'vi')), PHONG_QUAN_TRI]
    : [...phongCuaNguoi(currentProfile)].sort((a, b) => a.localeCompare(b, 'vi'))
  // Phòng có số liệu mà không nằm trong danh sách (vd. sale chưa có phòng) vẫn hiện để tổng khớp
  const phongCoSo = [...new Set([...rows.map((r) => r.phong), ...[...thuHoi.keys()].map(phongCuaId)])]
  const dsPhong = [...phongPhamVi, ...phongCoSo.filter((p) => !phongPhamVi.includes(p)).sort((a, b) => a.localeCompare(b, 'vi'))]

  // Người hiện trong ô chọn Sale / bảng chi tiết: không có tài khoản Marketing; người khoá chỉ hiện khi có số liệu
  const coSo = new Set([...rows.map((r) => r.saleId), ...thuHoi.keys()])
  const nguoiCuaPhong = (phong) => profiles
    .filter((p) => !laMarketing(p) && phongTinh(p) === phong)
    .filter((p) => coSo.has(p.id) || (p.active !== false && !laAdmin(p) && !laLeader(p)))
    .sort((a, b) => (a.full_name || '').localeCompare(b.full_name || '', 'vi'))
  const dsSaleChon = (locPhong ? [locPhong] : dsPhong).flatMap(nguoiCuaPhong)

  // Áp bộ lọc phòng / sale (giao với phạm vi — database đã chỉ trả dữ liệu được phép xem)
  const hopLoc = (saleId, phong) => (!locPhong || phong === locPhong) && (!locSale || saleId === locSale)
  const rowsLoc = rows.filter((r) => hopLoc(r.saleId, r.phong))
  const thuHoiCua = (ids) => ids.reduce((a, id) => a + (thuHoi.get(id) || 0), 0)
  const idThuHoiLoc = [...thuHoi.keys()].filter((id) => hopLoc(id, phongCuaId(id)))

  const tong = cong(rowsLoc, thuHoiCua(idThuHoiLoc))

  // Phòng hiện trong bảng: lọc sale → chỉ phòng của sale đó; lọc phòng → phòng đó; không lọc → mọi phòng trong phạm vi
  const phongHien = locSale ? [phongCuaId(locSale)] : locPhong ? [locPhong] : dsPhong
  const bangPhong = phongHien.map((ten) => ({
    ten,
    ...cong(rowsLoc.filter((r) => r.phong === ten), thuHoiCua(idThuHoiLoc.filter((id) => phongCuaId(id) === ten))),
  }))

  // Chi tiết từng phòng – từng sale: mọi sale của phòng (kể cả 0 khách); leader / quản trị chỉ hiện khi có số liệu
  const chiTiet = phongHien.map((ten) => {
    let nguoi = nguoiCuaPhong(ten)
    if (locSale) nguoi = nguoi.filter((p) => p.id === locSale)
    const dong = nguoi.map((p) => ({ id: p.id, ten: p.full_name || p.email, ...cong(rowsLoc.filter((r) => r.saleId === p.id), thuHoi.get(p.id) || 0) }))
    // Khách không có người phụ trách / người phụ trách không còn trong danh sách nhân sự
    const conLai = rowsLoc.filter((r) => r.phong === ten && !nguoi.some((p) => p.id === r.saleId))
    if (conLai.length) dong.push({ id: `khac-${ten}`, ten: ten === CHUA_GIAO ? CHUA_GIAO : 'Nhân sự khác', ...cong(conLai) })
    return { ten, dong, ...bangPhong.find((b) => b.ten === ten) }
  }).filter((g) => g.dong.length > 0 || g.tong > 0)

  // 4 khối nguồn (CRM-22.05): tỷ trọng trên tổng khách Marketing cùng bộ lọc
  const nguon = NGUON_MKT_OPTIONS.map((o) => {
    const so = rowsLoc.filter((r) => r.nguon === o.value).reduce((a, r) => a + r.so, 0)
    return { ...o, so, tyLe: chia(so, tong.tong) }
  })

  // Ma trận KH chốt đơn: nguồn Marketing × vùng miền (CRM-23.01, Q09 chỉ khách chốt)
  const maTran = demMaTran(rowsLoc.filter((r) => r.loai === 'chot').map((r) => [r.khuVuc, r.nguon, r.so]), NGUON_MKT_OPTIONS)

  return { tong, nguon, bangPhong, chiTiet, maTran, dsPhong, dsSaleChon }
}

// Excel: bảng so sánh phòng + chi tiết từng sale (11 cột như trên màn hình)
export function duLieuExcelMkt(bc, phuDe, tenFile) {
  const pt = (v) => (v == null ? '—' : `${new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v * 100)}%`)
  const cot = (o) => [o.tong, o.cho, o.daNhan, o.hen, o.chot, o.bo, hienThoiGian(o.tg), o.thuHoi, pt(o.chuyenDoi), pt(o.tyLeBo)]
  const rows = []
  for (const g of bc.chiTiet) {
    for (const d of g.dong) rows.push([g.ten, d.ten, ...cot(d)])
    rows.push([`TỔNG PHÒNG ${g.ten}`, '', ...cot(g)])
  }
  rows.push(['TỔNG CỘNG', '', ...cot(bc.tong)])
  return {
    tieuDe: 'Báo cáo Marketing – chi tiết từng phòng, từng sale', phuDe,
    heads: ['Phòng', 'Sale', 'Tổng khách MKT', 'KH chờ tiếp nhận', 'KH đã tiếp nhận', 'KH hẹn đi đơn', 'KH chốt', 'KH bỏ',
      'Thời gian xử lý data trung bình', 'Số lần thu hồi KH', 'Tỷ lệ chuyển đổi', 'Tỷ lệ bỏ'],
    rows, tenFile,
  }
}

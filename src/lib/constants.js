export const NEN_TANG_OPTIONS = [
  { value: 'shopee', label: 'Shopee', className: 'bg-coral-50 text-coral-600 border border-coral-500/30' },
  { value: 'tiktok', label: 'TikTok Shop', className: 'bg-teal-50 text-teal-500 border border-teal-500/30' },
]

// Dịch vụ quan tâm (SRS.3 CRM-17.03) — cột dich_vu (mảng, tối đa 1 giá trị). Cố định 2 lựa chọn, database cũng chặn giá trị khác.
export const DICH_VU_OPTIONS = [
  { value: 'ky_gui', label: 'Ký gửi', className: 'bg-sky-100 text-sky-700 border border-sky-300' },
  { value: 'order', label: 'Order', className: 'bg-violet-100 text-violet-700 border border-violet-300' },
]

// Phân loại khách (SRS.3 CRM-17.01) — cột phan_loai. Khách cũ (trước SRS.3) đều là Tự tìm.
export const PHAN_LOAI_OPTIONS = [
  { value: 'marketing', label: 'Marketing', className: 'bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-300' },
  { value: 'tu_tim', label: 'Tự tìm', className: 'bg-slate-50 text-slate-600 border border-slate-300' },
]
export const phanLoaiCua = (c) => c?.phan_loai || 'tu_tim'

// Nguồn data MKT (SRS.3 CRM-17.02) — cột nguon_mkt, chỉ khách Marketing. Khác "Nguồn tự tìm" (kenh_nguon).
export const NGUON_MKT_OPTIONS = [
  { value: 'facebook', label: 'Facebook' },
  { value: 'zalo', label: 'Zalo' },
  { value: 'hotline', label: 'Hotline' },
  { value: 'event', label: 'Event' },
]

// Lý do bỏ (SRS.3 CRM-18.01) — cột ly_do_bo, bắt buộc khi chuyển khách sang "KH bỏ"
export const LY_DO_BO_OPTIONS = [
  { value: 'khong_tiem_nang', label: 'KH không tiềm năng' },
  { value: 'ly_do_khac', label: 'KH bỏ lý do khác' },
]

// 34 tỉnh, thành phố hiện hành (sau sắp xếp đơn vị hành chính 2025)
export const TINH_THANH = [
  'Hà Nội', 'TP Hồ Chí Minh', 'Hải Phòng', 'Đà Nẵng', 'Cần Thơ', 'Huế',
  'An Giang', 'Bắc Ninh', 'Cà Mau', 'Cao Bằng', 'Đắk Lắk', 'Điện Biên', 'Đồng Nai', 'Đồng Tháp',
  'Gia Lai', 'Hà Tĩnh', 'Hưng Yên', 'Khánh Hoà', 'Lai Châu', 'Lâm Đồng', 'Lạng Sơn', 'Lào Cai',
  'Nghệ An', 'Ninh Bình', 'Phú Thọ', 'Quảng Ngãi', 'Quảng Ninh', 'Quảng Trị', 'Sơn La',
  'Tây Ninh', 'Thái Nguyên', 'Thanh Hoá', 'Tuyên Quang', 'Vĩnh Long',
]

// Vùng miền của 34 tỉnh / thành (theo SRS CRM-01). Miền không lưu vào database: luôn suy ra từ tỉnh đã chọn.
const MIEN = {
  'Miền Bắc': ['Hà Nội', 'Hải Phòng', 'Quảng Ninh', 'Cao Bằng', 'Lạng Sơn', 'Lai Châu', 'Điện Biên', 'Sơn La',
    'Tuyên Quang', 'Lào Cai', 'Thái Nguyên', 'Phú Thọ', 'Bắc Ninh', 'Hưng Yên', 'Ninh Bình'],
  'Miền Trung': ['Thanh Hoá', 'Nghệ An', 'Hà Tĩnh', 'Huế', 'Quảng Trị', 'Đà Nẵng', 'Quảng Ngãi', 'Gia Lai',
    'Đắk Lắk', 'Khánh Hoà', 'Lâm Đồng'],
  'Miền Nam': ['TP Hồ Chí Minh', 'Đồng Nai', 'Tây Ninh', 'Cần Thơ', 'Vĩnh Long', 'Đồng Tháp', 'An Giang', 'Cà Mau'],
}
export const DS_MIEN = Object.keys(MIEN)

// So tên tỉnh không phân biệt dấu, hoa/thường, "TP." / "Thành phố" / "Tỉnh" ở đầu (vd. "TP. Hồ Chí Minh", "Khánh Hòa")
const khoaTinh = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()
  .replace(/[.,]/g, ' ').replace(/^\s*(thanh pho|tp|tinh)\s+/, '').replace(/\s+/g, ' ').trim()
const MIEN_THEO_KHOA = new Map(Object.entries(MIEN).flatMap(([mien, ds]) => ds.map((t) => [khoaTinh(t), mien])))

// Miền của một tỉnh; tỉnh không có trong 34 tỉnh (vd. tên tỉnh cũ trước sáp nhập) → '' (không tự đoán)
export const mienCua = (tinh) => MIEN_THEO_KHOA.get(khoaTinh(tinh)) || ''
// "Hải Phòng - Miền Bắc"; không xác định được miền thì chỉ hiện tên tỉnh
export const tinhKemMien = (tinh) => (tinh ? (mienCua(tinh) ? `${tinh} - ${mienCua(tinh)}` : tinh) : '')
// Tên tỉnh gõ tay / trong file Excel → đúng tên trong danh mục 34 tỉnh ("TP. Hồ Chí Minh" → "TP Hồ Chí Minh"); không khớp → null
export const timTinh = (t) => (t ? TINH_THANH.find((x) => khoaTinh(x) === khoaTinh(t)) || null : null)

export const LOAI_KHACH_OPTIONS = [
  { value: 'moi', label: 'Khách mới' },
  { value: 'cu', label: 'Khách cũ' },
]

export const NGUON_KHACH_OPTIONS = [
  { value: 'gioi_thieu', label: 'Giới thiệu' },
  { value: 'tu_tim', label: 'Tự tìm kiếm' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'khac', label: 'Khác' },
]

// Nguồn tự tìm (SRS CRM-02; SRS.3 đổi tên từ "Nguồn khách hàng") — cột kenh_nguon, chỉ khách Tự tìm.
// Khác "Nguồn khách" cũ (nguon_khach) ở trên. Đúng 4 lựa chọn.
export const KENH_NGUON_OPTIONS = [
  { value: 'facebook', label: 'Facebook' },
  { value: 'shopee', label: 'Shopee' },
  { value: 'tiktok', label: 'Tiktok' },
  { value: 'website', label: 'Website' },
]

export const LOAI_TUONG_TAC_OPTIONS = [
  { value: 'goi_dien', label: 'Gọi điện' },
  { value: 'nhan_tin', label: 'Nhắn tin' },
  { value: 'gap_mat', label: 'Gặp mặt' },
  { value: 'khac', label: 'Khác' },
]

// Mục đã tắt trong "Danh mục" vẫn cần hiện đúng tên cho dữ liệu cũ
export const DA_AN = {}

export function labelOf(options, value) {
  return options.find((o) => o.value === value)?.label ?? DA_AN[value]?.label ?? value
}

export function classOf(options, value) {
  return options.find((o) => o.value === value)?.className ?? DA_AN[value]?.className ?? 'bg-slate-100 text-slate-600'
}

export function formatVnd(n) {
  return new Intl.NumberFormat('vi-VN').format(Number(n) || 0) + ' đ'
}

// Giá lưu trong hệ thống luôn là giá SAU VAT (giá bán thực tế cho khách).
// Hàm này tách ngược ra giá TRƯỚC VAT chỉ để hiển thị tham khảo, làm tròn đến nghìn đồng.
export function giaTruocVat(giaSauVat, thuePct = 8) {
  const g = Number(giaSauVat) || 0
  return Math.round(g / (1 + thuePct / 100) / 1000) * 1000
}

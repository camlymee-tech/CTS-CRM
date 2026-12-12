export const NEN_TANG_OPTIONS = [
  { value: 'shopee', label: 'Shopee', className: 'bg-coral-50 text-coral-600 border border-coral-500/30' },
  { value: 'tiktok', label: 'TikTok Shop', className: 'bg-teal-50 text-teal-500 border border-teal-500/30' },
]

export const DICH_VU_OPTIONS = [
  { value: 'mua_ban', label: 'Mua bán', className: 'bg-violet-100 text-violet-700 border border-violet-300' },
  { value: 'uy_thac', label: 'Uỷ thác', className: 'bg-sky-100 text-sky-700 border border-sky-300' },
  { value: 'van_chuyen', label: 'Vận chuyển', className: 'bg-amber-100 text-amber-700 border border-amber-300' },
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

// Nguồn khách hàng theo kênh (SRS CRM-02) — cột kenh_nguon, khác "Nguồn khách" cũ (nguon_khach) ở trên. Đúng 4 lựa chọn.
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

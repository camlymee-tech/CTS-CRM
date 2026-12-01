// Chuẩn hoá số điện thoại: chỉ giữ chữ số, đổi đầu 84 (kể cả +84) về 0.
// "0912 345 678", "+84912345678", "84912345678" -> "0912345678"
// Phải khớp với hàm SQL chuan_hoa_sdt (migration_44) và hàm chuanSo trong supabase/functions/callio.
export function chuanSo(v) {
  const d = String(v ?? '').replace(/\D/g, '')
  return /^84\d{9,10}$/.test(d) ? '0' + d.slice(2) : d
}

// Kiểm tra ô số điện thoại. Trả về '' nếu được (kể cả để trống), ngược lại là câu báo lỗi.
// Được: di động 10 số đầu 03/05/07/08/09, máy bàn 11 số đầu 02. Cho phép viết +84 / 84,
// có dấu cách, dấu chấm, gạch ngang, ngoặc: "+84 903.375.889", "(028) 3823 4567".
export function kiemTraSdt(v) {
  const s = String(v ?? '').trim()
  if (!s) return ''
  if (/[/,;|&]/.test(s) || /\d\D*(hoặc|hoac|or)\D*\d/i.test(s) || chuanSo(s).length > 15) {
    return 'Chỉ nhập 1 số điện thoại. Số thứ hai ghi vào ghi chú.'
  }
  if (!/^\+?[\d\s.()-]+$/.test(s)) {
    return 'Số điện thoại chỉ được có chữ số. Tên người liên hệ, phòng ban… ghi vào ô khác.'
  }
  const d = chuanSo(s)
  if (/^0[35789]\d{8}$/.test(d) || /^02\d{9}$/.test(d)) return ''
  return 'Số điện thoại không đúng: di động 10 số bắt đầu bằng 03, 05, 07, 08, 09 (vd. 0903375889), máy bàn 11 số bắt đầu bằng 02.'
}

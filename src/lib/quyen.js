// Phân quyền 3 cấp: Quản trị (admin) – Leader (trưởng team) – Sale.
// Team = Phòng ban. Sale thuộc 1 phòng (profiles.phong_ban). Leader quản lý 1 hoặc nhiều phòng (phong_quan_ly,
// từ bảng leader_phong_ban — xem ganPhongQuanLy trong lib/nhanSu.js); quyền thật ở hàm database xem_duoc_nhan_su.
export const laAdmin = (p) => p?.role === 'admin'
export const laLeader = (p) => p?.role === 'leader'
export const laSale = (p) => p?.role === 'sale'
export const laQuanLy = (p) => laAdmin(p) || laLeader(p)   // được xem dữ liệu của người khác
export const tenVaiTro = (r) => ({ admin: 'Quản trị', leader: 'Leader', sale: 'Sale' }[r] || 'Sale')

// Danh sách id nhân sự mà người dùng được xem dữ liệu. null = xem tất cả (admin).
export function nhanSuXemDuoc(me, profiles = []) {
  if (!me) return new Set()
  if (laAdmin(me)) return null
  const phong = laLeader(me) ? phongCuaNguoi(me) : []
  if (phong.length) {
    const ids = profiles.filter((p) => p.phong_ban && phong.includes(p.phong_ban)).map((p) => p.id)
    return new Set([...ids, me.id])
  }
  return new Set([me.id])
}

// Các phòng của một người: leader = các phòng quản lý (chưa có danh sách thì lấy phòng trên hồ sơ); người khác = phòng của mình
export function phongCuaNguoi(p) {
  if (!p) return []
  if (laLeader(p) && p.phong_quan_ly?.length) return p.phong_quan_ly
  return p.phong_ban ? [p.phong_ban] : []
}

// Danh sách nhân sự được hiển thị trong ô chọn sale / bảng báo cáo
export function locNhanSu(me, profiles = []) {
  const ids = nhanSuXemDuoc(me, profiles)
  return ids ? profiles.filter((p) => ids.has(p.id)) : profiles
}

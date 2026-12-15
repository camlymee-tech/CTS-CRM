// Phân quyền: Quản trị (admin) – Leader (trưởng team) – Sale, và Marketing (SRS.3: không phòng ban, chỉ thấy khách
// phân loại Marketing nhưng thấy hết khách Marketing và thao tác như quản trị trên nhóm đó — database chặn bằng RLS).
// Team = Phòng ban. Sale thuộc 1 phòng (profiles.phong_ban). Leader quản lý 1 hoặc nhiều phòng (phong_quan_ly,
// từ bảng leader_phong_ban — xem ganPhongQuanLy trong lib/nhanSu.js); quyền thật ở hàm database xem_duoc_nhan_su.
export const laAdmin = (p) => p?.role === 'admin'
export const laLeader = (p) => p?.role === 'leader'
export const laSale = (p) => p?.role === 'sale'
export const laMarketing = (p) => p?.role === 'marketing'
export const laQuanLy = (p) => laAdmin(p) || laLeader(p)   // được xem dữ liệu của người khác
// Trang Khách hàng: được chia khách / lọc theo sale / giao khách cho người khác (quản trị, leader, marketing)
export const laQuanLyKhach = (p) => laQuanLy(p) || laMarketing(p)
export const tenVaiTro = (r) => ({ admin: 'Quản trị', leader: 'Leader', sale: 'Sale', marketing: 'Marketing' }[r] || 'Sale')

// Danh sách id nhân sự mà người dùng được xem dữ liệu. null = xem tất cả (admin).
export function nhanSuXemDuoc(me, profiles = []) {
  if (!me) return new Set()
  if (laAdmin(me) || laMarketing(me)) return null   // marketing: database chỉ trả khách Marketing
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

// Ô chọn "Sale phụ trách" (SRS.3 CRM-17.04): nhãn "Họ tên - vai trò - Phòng ban", xếp Quản trị → Leader 1 → sale của
// Leader 1 → Leader 2 → sale của Leader 2… → sale ở phòng chưa có leader. Không có tài khoản Marketing, không có người đã khoá
// (trừ người đang phụ trách — giữ lại để không mất tên đang chọn). Mỗi người chỉ xuất hiện 1 lần.
// dsNguon: danh sách người được phép chọn (đã lọc theo quyền của người đang thao tác).
export function dsNguoiPhuTrach(dsNguon = [], dangChon = '') {
  const hop = dsNguon.filter((p) => !laMarketing(p) && (p.active !== false || p.id === dangChon))
  const ten = (p) => p.full_name || p.email || ''
  const theoTen = (a, b) => ten(a).localeCompare(ten(b), 'vi')
  const nhan = (p) => [ten(p), tenVaiTro(p.role), phongCuaNguoi(p).join(', ')].filter(Boolean).join(' - ')
  const ra = []
  const daCo = new Set()
  const them = (p) => { if (!daCo.has(p.id)) { daCo.add(p.id); ra.push({ id: p.id, nhan: nhan(p) }) } }
  hop.filter(laAdmin).sort(theoTen).forEach(them)
  const leaders = hop.filter(laLeader).sort((a, b) =>
    (phongCuaNguoi(a)[0] || '').localeCompare(phongCuaNguoi(b)[0] || '', 'vi') || theoTen(a, b))
  const sales = hop.filter((p) => !laAdmin(p) && !laLeader(p)).sort(theoTen)
  for (const l of leaders) {
    them(l)
    const phong = phongCuaNguoi(l)
    sales.filter((s) => s.phong_ban && phong.includes(s.phong_ban)).forEach(them)
  }
  sales.sort((a, b) => (a.phong_ban || '~').localeCompare(b.phong_ban || '~', 'vi') || theoTen(a, b)).forEach(them)
  return ra
}

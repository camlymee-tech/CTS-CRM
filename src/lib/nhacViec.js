import { layHet, loiDauTien } from './layHet'
import { danhSachNhacTaiKy } from './taiKy'
import { danhSachNhacBaoCao } from './baoCaoAds'
import { homNayLocal, ngayLocal } from './ngay'
import { nhanSuXemDuoc } from './quyen'
import { layNhanSu } from './nhanSu'

// Gộp các việc cần nhắc (tái ký hợp đồng ADS + báo cáo chỉ số ADS), áp quyền xem:
// sale chỉ thấy khách của mình, quản trị thấy cả team. Dùng chung cho trang Checklist và huy hiệu ở sidebar.
export function tinhNhacViec({ khach = [], hopDong = [], don = [], items = [], baoCao = [], isAdmin = false, userId = null, uids = null, homNay }) {
  const khachTheoId = new Map(khach.map((c) => [c.id, c]))
  const gan = (r) => {
    const k = khachTheoId.get(r.hd.customer_id)
    return { ...r, khach: k, saleId: r.donGoc?.sale_id || k?.sale_id }
  }
  const duocXem = (r) => !!r.khach && (isAdmin || (uids ? uids.has(r.saleId) : r.saleId === userId))
  return {
    taiKy: danhSachNhacTaiKy({ hopDong, don, items, homNay }).map(gan).filter(duocXem),
    baoCaoAds: danhSachNhacBaoCao({ hopDong, don, items, baoCao, homNay }).map(gan).filter(duocXem),
  }
}

// ---- Nhận diện trạng thái theo tên (tên do chị tự đặt nên so khớp không dấu) ----
export const boDau = (t = '') => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().trim()
const timMa = (statuses, tenRe, maMacDinh) => {
  const theoTen = statuses.filter((s) => tenRe.test(boDau(s.ten))).map((s) => s.ma)
  if (theoTen.length) return theoTen
  return statuses.some((s) => s.ma === maMacDinh) ? [maMacDinh] : []
}
export const maChuaLienHe = (statuses = []) => timMa(statuses, /^chua lien he/, 'chua_lien_he')
// Trạng thái "KH bỏ" (SRS.3: chuyển sang phải có lý do bỏ) — cùng cách nhận như hàm database la_tt_bo (migration 57)
export const maKhBo = (statuses = []) => statuses.filter((s) => /(^|\s)bo(\s|$)/.test(boDau(s.ten))).map((s) => s.ma)
// Trạng thái "KH đã gửi báo giá" và "KH hẹn đi đơn"
export const maCanGoiLai = (statuses = []) =>
  statuses.filter((s) => s.active !== false && /bao gia|hen di don/.test(boDau(s.ten))).map((s) => s.ma)

const ngayCuaLog = (iso) => homNayLocal(new Date(iso))
const chenhNgay = (tu, den) => Math.floor((Date.parse(den) - Date.parse(tu)) / 86400000)

export const SO_NGAY_GOI_LAI = 7

// Khách cần gọi lại: đang ở trạng thái báo giá / hẹn đi đơn mà đã >= 7 ngày chưa liên hệ lại và chưa đổi trạng thái.
// Mốc tính = ngày mới nhất trong: lần liên hệ gần nhất, lần đổi trạng thái gần nhất, ngày tạo khách.
export function tinhCanGoiLai({ khach = [], logs = [], statuses = [], isAdmin = false, userId = null, uids = null, homNay = homNayLocal() }) {
  const ma = new Set(maCanGoiLai(statuses))
  const logMoiNhat = new Map()
  for (const l of logs) {
    if (l.hanh_dong !== 'Đổi trạng thái') continue
    const d = ngayCuaLog(l.created_at)
    if (!logMoiNhat.has(l.customer_id) || d > logMoiNhat.get(l.customer_id)) logMoiNhat.set(l.customer_id, d)
  }
  return khach
    .filter((c) => ma.has(c.trang_thai_cham_soc) && (isAdmin || (uids ? uids.has(c.sale_id) : c.sale_id === userId)))
    .map((c) => {
      const moc = [c.ngay_lien_he_gan_nhat, logMoiNhat.get(c.id), ngayLocal(c.created_at)]
        .filter(Boolean).sort().pop()
      return { khach: c, saleId: c.sale_id, moc, soNgay: moc ? chenhNgay(moc, homNay) : 0 }
    })
    .filter((r) => r.soNgay >= SO_NGAY_GOI_LAI)
    .sort((a, b) => b.soNgay - a.soNgay)
}

// Thứ tự trạng thái trong bảng Follow-up (SRS CRM-10.3): hẹn đi đơn → đã gửi báo giá → đã kết bạn zalo
// → tiềm năng chưa kết bạn zalo → các trạng thái còn lại. Nhận diện theo tên trạng thái (không dấu).
const THU_TU_FOLLOW_UP = [/hen di don/, /bao gia/, /da ket ban zalo/, /chua ket ban zalo/]
export function hangFollowUp(statuses = []) {
  const hang = new Map()
  for (const s of statuses) {
    const i = THU_TU_FOLLOW_UP.findIndex((re) => re.test(boDau(s.ten)))
    if (i >= 0) hang.set(s.ma, i)
  }
  return (ma) => hang.get(ma) ?? THU_TU_FOLLOW_UP.length
}

// Khách đến hạn follow-up hôm nay (ngày chăm sóc tiếp theo = hôm nay), bỏ khách đã chốt.
// Truyền statuses thì xếp theo thứ tự trạng thái ở trên; cùng nhóm giữ nguyên thứ tự cũ.
export function tinhFollowUpHomNay({ khach = [], maDaChot = [], statuses = null, isAdmin = false, userId = null, uids = null, homNay = homNayLocal() }) {
  const ds = khach.filter((c) =>
    c.ngay_cham_soc_tiep_theo === homNay &&
    !maDaChot.includes(c.trang_thai_cham_soc) &&
    (isAdmin || (uids ? uids.has(c.sale_id) : c.sale_id === userId)))
  if (!statuses) return ds
  const hang = hangFollowUp(statuses)
  return ds.map((c, i) => ({ c, i, h: hang(c.trang_thai_cham_soc) }))
    .sort((a, b) => a.h - b.h || a.i - b.i)
    .map((x) => x.c)
}

// Nhật ký "Đổi trạng thái" cho tinhCanGoiLai: chỉ cần lần đổi gần nhất của từng khách đang ở trạng thái báo giá / hẹn đi đơn
// → hàm database moc_doi_trang_thai (migration 56) trả đúng chừng đó (vài chục dòng thay vì cả ~7.000 dòng nhật ký).
// Database chưa có hàm → tải hết nhật ký "Đổi trạng thái" như cũ (kết quả tính ra giống nhau).
async function taiMocDoiTrangThai(supabase, statuses) {
  const kq = await supabase.rpc('moc_doi_trang_thai', { p_ma: maCanGoiLai(statuses) })
  if (!kq.error || !['PGRST202', '42883'].includes(kq.error.code)) return { data: kq.data || [], error: kq.error }
  return layHet(() => supabase.from('customer_logs').select('customer_id, hanh_dong, created_at')
    .eq('hanh_dong', 'Đổi trạng thái').order('created_at', { ascending: false }).order('id'))
}

// Tải dữ liệu nhắc việc dùng chung cho trang Checklist và huy hiệu số việc ở menu:
// hợp đồng đang hiệu lực, đơn (trừ huỷ), dịch vụ trong đơn, báo cáo ADS, trạng thái khách, lần "Đổi trạng thái" gần nhất.
// Mọi bảng đều qua layHet → đủ dòng (trước đây nhật ký bị Supabase cắt ở 1.000 dòng dù xin 5.000).
// error = lỗi tải đầu tiên (null nếu đủ) — không tính bảng báo cáo ADS, vì database chưa có bảng đó thì cứ coi là rỗng.
export async function taiDuLieuNhacViec(supabase) {
  // Chỉ "lần đổi trạng thái" cần biết danh sách trạng thái trước; các bảng khác tải luôn cùng lúc, không chờ
  const truyVanTT = supabase.from('customer_statuses').select('ma, ten, la_chot, active').then((r) => r)
  const [st, hd, dn, it, bc, lg] = await Promise.all([
    truyVanTT,
    layHet(() => supabase.from('contracts').select('*').eq('trang_thai', 'hieu_luc').order('id')),
    layHet(() => supabase.from('orders').select('*').neq('trang_thai', 'huy').order('id')),
    layHet(() => supabase.from('order_items').select('order_id, ten_dich_vu').order('id')),
    layHet(() => supabase.from('ads_bao_cao').select('*').order('id')),   // chưa chạy SQL thì trả rỗng, không sao
    truyVanTT.then((r) => taiMocDoiTrangThai(supabase, r.data || [])),
  ])
  return {
    hopDong: hd.data || [], don: dn.data || [], items: it.data || [], baoCao: bc.data || [], statuses: st.data || [], logs: lg.data || [],
    error: loiDauTien(hd, dn, it, st, lg),
  }
}

// Đếm số việc cần nhắc cho huy hiệu ở menu, từ dữ liệu đã có (trang Checklist đưa luôn dữ liệu nó vừa tải, khỏi tải lại).
// khach chỉ cần: id, sale_id, trang_thai_cham_soc, ngay_cham_soc_tiep_theo, ngay_lien_he_gan_nhat, created_at
export function demViecCan({ khach = [], hopDong = [], don = [], items = [], baoCao = [], statuses = [], logs = [], profiles = [], isAdmin, userId, me = null }) {
  const uids = me ? nhanSuXemDuoc(me, profiles) : null
  const r = tinhNhacViec({ khach, hopDong, don, items, baoCao, isAdmin: uids === null && me ? true : isAdmin, userId, uids: me ? uids : null })
  const maDaChot = statuses.filter((s) => s.la_chot && s.active !== false).map((s) => s.ma)
  const followUp = tinhFollowUpHomNay({ khach, maDaChot, isAdmin: me && uids === null ? true : isAdmin, userId, uids: me ? uids : null }).length
  const canGoiLai = tinhCanGoiLai({ khach, logs, statuses, isAdmin: me && uids === null ? true : isAdmin, userId, uids: me ? uids : null }).length
  return { followUp, canGoiLai, baoCaoAds: r.baoCaoAds.length, tong: followUp + canGoiLai + r.baoCaoAds.length }
}

// Huy hiệu ở menu: khi chuyển sang trang `trang`, App có nên tự đếm lại không, và chờ bao lâu (ms). null = không đếm.
// lanDem = { uid, luc }: lần đếm gần nhất là cho ai, lúc nào.
//  - Chưa có hồ sơ người dùng, hoặc đang ở Checklist (trang đó tự đưa số sang) → không đếm.
//  - Đã đếm cho đúng người này chưa quá 2 phút → không đếm.
//  - Người khác vừa đăng nhập / chưa đếm lần nào → đếm ngay; còn lại chờ 3 giây cho trang mới tải xong trước.
export const DEM_LAI_SAU_MS = 2 * 60 * 1000
export function choDemLai({ trang, lanDem, uid, bayGio = Date.now() }) {
  if (!uid || trang === 'checklist') return null
  const cungNguoi = lanDem?.uid === uid
  if (cungNguoi && bayGio - lanDem.luc < DEM_LAI_SAU_MS) return null
  return cungNguoi ? 3000 : 0
}

// Huy hiệu chỉ cần những khách có thể được đếm (demViecCan bỏ qua mọi khách khác):
// hẹn chăm sóc hôm nay, đang ở trạng thái báo giá / hẹn đi đơn, hoặc có hợp đồng đang hiệu lực.
// → vài chục khách thay vì tải hết ~9.000 khách mỗi lần đếm. Số đếm ra giống hệt tải hết.
const COT_DEM = 'id, sale_id, trang_thai_cham_soc, ngay_cham_soc_tiep_theo, ngay_lien_he_gan_nhat, created_at'
async function taiKhachCanDem(supabase, { statuses, hopDong, homNay }) {
  const ma = maCanGoiLai(statuses)
  const dieuKien = [`ngay_cham_soc_tiep_theo.eq.${homNay}`]
  if (ma.length) dieuKien.push(`trang_thai_cham_soc.in.(${ma.map((m) => `"${m}"`).join(',')})`)
  const idsHd = [...new Set(hopDong.map((h) => h.customer_id).filter(Boolean))]
  const [kq, ...kqHd] = await Promise.all([
    layHet(() => supabase.from('customers').select(COT_DEM).or(dieuKien.join(',')).order('id')),
    // khách có hợp đồng: tải theo mã, mỗi lần 100 (giữ địa chỉ gọi API ngắn)
    ...Array.from({ length: Math.ceil(idsHd.length / 100) }, (_, i) =>
      supabase.from('customers').select(COT_DEM).in('id', idsHd.slice(i * 100, i * 100 + 100))),
  ])
  const loi = loiDauTien(kq, ...kqHd)
  const theoId = new Map()
  for (const c of [...(kq.data || []), ...kqHd.flatMap((r) => r.data || [])]) theoId.set(c.id, c)
  return { data: [...theoId.values()], error: loi }
}

// Tự tải rồi đếm (dùng cho huy hiệu khi không ở trang Checklist)
export async function demNhacViec(supabase, { isAdmin, userId, me = null }) {
  const [du, { data: profiles }] = await Promise.all([taiDuLieuNhacViec(supabase), layNhanSu()])
  const { data: khach } = await taiKhachCanDem(supabase, { statuses: du.statuses, hopDong: du.hopDong, homNay: homNayLocal() })
  return demViecCan({ khach: khach || [], ...du, profiles: profiles || [], isAdmin, userId, me })
}

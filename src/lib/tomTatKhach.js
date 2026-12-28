// Tóm tắt từng khách cho trang Khách hàng: nhật ký mới nhất, lần chăm sóc gần nhất, số lượt chăm sóc.
// Cách nhẹ nhất: hàm database tom_tat_khach_tu(p_tu) (migration 56) — lần đầu trả tất cả, những lần sau chỉ trả khách có
// nhật ký / lượt chăm sóc mới từ lần trước (nhớ trong bộ nhớ tab, lib/nhoTrang). Lần trước quá 30 phút thì tải lại hết.
// Kèm tổng số lượt chăm sóc xem được: không khớp với số đang nhớ (có lượt bị xoá, có khách mới được xem…) → tải lại hết.
// Database chưa có hàm mới → hàm tom_tat_khach() (migration 49); chưa có cả hàm đó → tải hết nhật ký + chăm sóc rồi tính ở đây.
import { supabase } from '../supabaseClient'
import { layHet, loiDauTien } from './layHet'
import { traoDoiGanNhat, demLuotChamSoc } from './danhSachKhach'
import { docNho, ghiNho } from './nhoTrang'

const LUI_MS = 5 * 60 * 1000          // lùi mốc 5 phút: phòng lệnh ghi đang chạy dở lúc tải
const TAI_LAI_HET_SAU_MS = 30 * 60 * 1000
const chuaCoHam = (e) => e?.code === 'PGRST202' || e?.code === '42883'

// Trả về { nhatKy, traoDoi, luotCS, error } — 3 cái đầu là object theo mã khách; error = lỗi tải (null nếu đủ)
// uid: người đăng nhập (để nhớ riêng từng người); không truyền thì luôn tải hết.
export async function taiTomTatKhach(uid) {
  const cu = uid ? docNho('tom-tat', uid) : null
  const conMoi = cu && Date.now() - cu.taiLuc < TAI_LAI_HET_SAU_MS
  if (conMoi) {
    const { data, error } = await supabase.rpc('tom_tat_khach_tu', { p_tu: new Date(Date.parse(cu.luc) - LUI_MS).toISOString() })
    if (!error && dungDang(data)) {
      const kq = { nhatKy: { ...cu.nhatKy }, traoDoi: { ...cu.traoDoi }, luotCS: { ...cu.luotCS } }
      ghep(kq, data.ds)
      const tongNho = Object.values(kq.luotCS).reduce((a, b) => a + b, 0)
      if (tongNho === Number(data.tong_cs)) {
        ghiNho('tom-tat', uid, { ...kq, luc: data.luc, taiLuc: cu.taiLuc })
        return { ...kq, error: null }
      }
    } else if (error && !chuaCoHam(error)) {
      return { nhatKy: cu.nhatKy, traoDoi: cu.traoDoi, luotCS: cu.luotCS, error }   // lỗi mạng: giữ số đang nhớ, báo lỗi
    }
  }
  return taiHetTomTat(uid)
}

async function taiHetTomTat(uid) {
  const { data, error } = await supabase.rpc('tom_tat_khach_tu', { p_tu: null })
  if (!error && dungDang(data)) {
    const kq = { nhatKy: {}, traoDoi: {}, luotCS: {} }
    ghep(kq, data.ds)
    if (uid) ghiNho('tom-tat', uid, { ...kq, luc: data.luc, taiLuc: Date.now() })
    return { ...kq, error: null }
  }
  // Chỉ thử cách cũ khi database CHƯA CÓ hàm. Lỗi khác (quá giờ, mất mạng…) thì báo lỗi luôn: cách cũ còn nặng hơn,
  // gọi tiếp lúc database đang quá tải sẽ làm kẹt cả hệ thống (sự cố 28/12).
  if (error && !chuaCoHam(error)) return loiTai(uid, error)
  // Chưa chạy migration 56 → hàm cũ (migration 49)
  const cu = await supabase.rpc('tom_tat_khach')
  if (cu.error && !chuaCoHam(cu.error)) return loiTai(uid, cu.error)
  // Chỉ dùng khi đúng dạng mới (danh sách các mảng). Dạng khác (vd. bản thử cũ, bị cắt ở 1.000 dòng) → cách cũ cho chắc.
  if (!cu.error && Array.isArray(cu.data) && cu.data.every(Array.isArray)) {
    const kq = { nhatKy: {}, traoDoi: {}, luotCS: {} }
    ghep(kq, cu.data)
    return { ...kq, error: null }
  }
  return taiCachCu()
}

// Tải lỗi: giữ số đang nhớ (nếu có) kèm lỗi để trang báo "chưa tải đủ"
function loiTai(uid, error) {
  const nho = uid ? docNho('tom-tat', uid) : null
  return { nhatKy: nho?.nhatKy || {}, traoDoi: nho?.traoDoi || {}, luotCS: nho?.luotCS || {}, error }
}

const dungDang = (d) => d && typeof d.luc === 'string' && Array.isArray(d.ds) && d.ds.every(Array.isArray)

// Mỗi mục: [mã khách, nk hành động, nk người, nk thời gian, td loại, td sale, td nội dung, td thời gian, số lượt CS]
// Ghi đè đủ 3 phần của khách có trong rows (phần nào trống thì xoá khỏi kq)
function ghep(kq, rows) {
  for (const [id, nkHanhDong, nkNguoi, nkLuc, tdLoai, tdSale, tdNoiDung, tdLuc, soLuot] of rows) {
    if (nkHanhDong != null) kq.nhatKy[id] = { customer_id: id, hanh_dong: nkHanhDong, user_id: nkNguoi, created_at: nkLuc }
    else delete kq.nhatKy[id]
    if (tdLuc != null) kq.traoDoi[id] = { loai: tdLoai, nguoi: tdSale, thoiGian: tdLuc, noiDung: tdNoiDung }
    else delete kq.traoDoi[id]
    if (soLuot) kq.luotCS[id] = soLuot
    else delete kq.luotCS[id]
  }
}

async function taiCachCu() {
  const [kqLogs, kqIts] = await Promise.all([
    layHet(() => supabase.from('customer_logs')
      .select('customer_id, hanh_dong, user_id, created_at')
      .order('created_at', { ascending: false }).order('id')),
    layHet(() => supabase.from('customer_interactions')
      .select('customer_id, sale_id, loai, noi_dung, ngay_thuc_hien, created_at')
      .order('ngay_thuc_hien', { ascending: false }).order('id')),
  ])
  const logs = kqLogs.data || [], its = kqIts.data || []
  const nhatKy = {}
  for (const l of logs) if (!nhatKy[l.customer_id]) nhatKy[l.customer_id] = l
  return { nhatKy, traoDoi: traoDoiGanNhat(its), luotCS: demLuotChamSoc(its), error: loiDauTien(kqLogs, kqIts) }
}

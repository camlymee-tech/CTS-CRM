// Kho khách (đủ mọi cột) dùng chung cho trang Khách hàng, Checklist và Báo cáo (quản trị / leader), nhớ trong bộ nhớ của tab
// (lib/nhoTrang: F5 là mất, đăng xuất thì xoá).
// Lần đầu tải hết. Những lần sau chỉ tải:
//   - khách thêm / sửa từ lần trước — cột updated_at, database tự ghi mỗi lần thêm / sửa khách (trigger trg_gen_ma_khach);
//   - danh sách mã khách đang xem được (rất nhẹ) → bỏ khách đã xoá / đã chuyển cho người khác, và tải thêm khách mới
//     được xem mà bản thân khách không đổi gì (vd. thành khách chung, leader được giao thêm phòng).
// Kết quả luôn giống hệt tải hết. Trước đây mỗi lần mở trang tải lại toàn bộ (~9.000 khách ≈ 1 MB), giờ thường vài chục KB.
import { supabase } from '../supabaseClient'
import { layHet, layHetSongSong } from './layHet'
import { docNho, ghiNho } from './nhoTrang'

// Lùi mốc 5 phút cho chắc: updated_at là giờ BẮT ĐẦU lệnh ghi, lệnh đang chạy dở lúc tải có thể mang giờ sớm hơn mốc
const LUI_MS = 5 * 60 * 1000
const MOI_LAN = 100   // số mã khách mỗi lần tải bù (giữ địa chỉ gọi API ngắn)

const theoMa = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
// updated_at lớn nhất (giờ của database, không dùng giờ máy người dùng — máy lệch giờ cũng không sao)
const mocLonNhat = (ds, moc = null) => ds.reduce((m, c) => (c.updated_at && (!m || Date.parse(c.updated_at) > Date.parse(m)) ? c.updated_at : m), moc)

// Xếp giống thứ tự database trả về trước đây (ORDER BY …, id): kho trả theo mã, trang nào cần thứ tự khác thì xếp lại.
// Khách hàng: mới tạo trước (created_at giảm dần), cùng giờ tạo thì theo mã.
export const xepMoiTaoTruoc = (ds) => ds.sort((a, b) =>
  (a.created_at === b.created_at ? 0 : (a.created_at || '') < (b.created_at || '') ? 1 : -1) || theoMa(a, b))
// Checklist: ngày hẹn chăm sóc tăng dần, khách chưa có ngày hẹn xuống cuối (như database), rồi theo mã.
export const xepTheoNgayHen = (ds) => ds.sort((a, b) => {
  const x = a.ngay_cham_soc_tiep_theo, y = b.ngay_cham_soc_tiep_theo
  return (x === y ? 0 : x == null ? 1 : y == null ? -1 : x < y ? -1 : 1) || theoMa(a, b)
})

async function taiHet(uid) {
  // Xếp theo ngày tạo khi tải (khách nhập cùng đợt nằm cạnh nhau → nén tốt hơn xếp theo mã ngẫu nhiên ~1/3), rồi xếp lại theo mã.
  // Tải 4 lượt cùng lúc: quản trị xem hết ~15.600 khách (12/2026) = 16 lượt, tải nối nhau mất ~6 giây.
  const kq = await layHetSongSong(() => supabase.from('customers').select('*').order('created_at', { ascending: false }).order('id'))
  if (kq.error) return kq
  // Gom theo mã: có người thêm / xoá khách đúng lúc đang tải thì các lượt có thể lệch nhau 1 dòng → không để trùng khách
  const theoId = new Map(kq.data.map((c) => [c.id, c]))
  ghiNho('kho-khach', uid, { theoId, moc: mocLonNhat(kq.data) })
  return { data: [...theoId.values()].sort(theoMa), error: null }
}

// Mã băm SHA-256 của các mã khách (xếp theo mã, nối bằng dấu phẩy) — giống hàm database van_tay_khach (migration 56)
async function bamMa(ids) {
  if (!globalThis.crypto?.subtle) return null
  const so = await crypto.subtle.digest('SHA-256', new TextEncoder().encode([...ids].sort().join(',')))
  return [...new Uint8Array(so)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// Trả { data: [khách…] xếp theo mã, error }. Lỗi giữa chừng → trả danh sách đang nhớ (nếu có) kèm lỗi để trang báo "chưa tải đủ".
// data luôn là mảng mới (trang tự sắp xếp thoải mái); KHÔNG sửa thẳng các object khách trong đó (dùng chung giữa các trang).
export async function taiKhach(uid) {
  const cu = docNho('kho-khach', uid)
  if (!cu?.moc) return taiHet(uid)
  const tu = new Date(Date.parse(cu.moc) - LUI_MS).toISOString()
  const [doi, vt] = await Promise.all([
    layHet(() => supabase.from('customers').select('*').gte('updated_at', tu).order('id')),
    supabase.rpc('van_tay_khach'),
  ])
  const dangNho = () => [...cu.theoId.values()].sort(theoMa)
  if (doi.error) return { data: dangNho(), error: doi.error }

  // Đa số trường hợp: chỉ có khách thêm / sửa, không ai bị xoá / chuyển đi → vân tay khớp, xong
  const ghepNhanh = new Map(cu.theoId)
  for (const c of doi.data) ghepNhanh.set(c.id, c)
  if (!vt.error && vt.data && Number(vt.data.so) === ghepNhanh.size && vt.data.bam === await bamMa(ghepNhanh.keys())) {
    ghiNho('kho-khach', uid, { theoId: ghepNhanh, moc: mocLonNhat(doi.data, cu.moc) })
    return { data: [...ghepNhanh.values()].sort(theoMa), error: null }
  }

  // Vân tay lệch (hoặc database chưa có hàm) → tải danh sách mã khách đang xem được để đối chiếu
  const ma = await layHet(() => supabase.from('customers').select('id').order('id'))
  if (ma.error) return { data: dangNho(), error: ma.error }
  const khachDoi = new Map(doi.data.map((c) => [c.id, c]))
  const theoId = new Map()
  const thieu = []
  for (const { id } of ma.data) {
    const c = khachDoi.get(id) || cu.theoId.get(id)
    if (c) theoId.set(id, c)
    else thieu.push(id)
  }
  // Khách mới được xem mà không đổi gì gần đây → tải bù theo mã
  const them = []
  for (let i = 0; i < thieu.length; i += MOI_LAN) {
    const { data, error } = await supabase.from('customers').select('*').in('id', thieu.slice(i, i + MOI_LAN))
    if (error) return { data: dangNho(), error }
    them.push(...(data || []))
  }
  for (const c of them) theoId.set(c.id, c)

  ghiNho('kho-khach', uid, { theoId, moc: mocLonNhat(them, mocLonNhat(doi.data, cu.moc)) })
  return { data: [...theoId.values()].sort(theoMa), error: null }
}

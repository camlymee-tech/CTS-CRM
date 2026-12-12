import { supabase } from '../supabaseClient'

// Danh sách nhân sự (bảng profiles) dùng chung cho mọi màn hình.
// Nhớ tạm 1 phút để chuyển qua lại giữa các trang không phải tải lại; trang Nhân sự gọi quenNhanSu()
// mỗi khi tải lại (sau khi thêm / sửa / khoá tài khoản) để các trang khác thấy ngay thay đổi.
// Trả về đúng dạng { data, error } như supabase, nên dùng được trong Promise.all như cũ.
const NHO_TRONG = 60 * 1000
let boNho = null   // { luc, promise }

// Gắn thêm phong_quan_ly (mảng tên phòng) cho từng leader, đọc từ bảng leader_phong_ban (migration 52).
// Chưa chạy migration 52 thì bỏ qua — leader quản lý đúng phòng ghi trên hồ sơ như trước.
export async function ganPhongQuanLy(ds) {
  if (!ds?.length) return ds
  const { data, error } = await supabase.from('leader_phong_ban').select('leader_id, phong_ban')
  if (error) return ds
  const theo = new Map()
  for (const r of data || []) { if (!theo.has(r.leader_id)) theo.set(r.leader_id, []); theo.get(r.leader_id).push(r.phong_ban) }
  return ds.map((p) => (theo.has(p.id) ? { ...p, phong_quan_ly: theo.get(p.id).sort((a, b) => a.localeCompare(b, 'vi')) } : p))
}

export function layNhanSu() {
  if (!boNho || Date.now() - boNho.luc > NHO_TRONG) {
    const promise = supabase.from('profiles').select('*').order('full_name')
      .then(async (r) => { if (r.error) { boNho = null; return r } return { ...r, data: await ganPhongQuanLy(r.data) } })
    boNho = { luc: Date.now(), promise }
  }
  // Trả bản sao mảng để chỗ nào sắp xếp / lọc tại chỗ cũng không ảnh hưởng chỗ khác
  return boNho.promise.then((r) => ({ ...r, data: r.data ? [...r.data] : r.data }))
}

export function quenNhanSu() {
  boNho = null
}

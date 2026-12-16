// Supabase chỉ trả tối đa 1.000 dòng mỗi lần gọi. Hàm này gọi nhiều lần, mỗi lần 1.000 dòng,
// rồi ghép lại để lấy đủ dữ liệu (hàng chục nghìn khách vẫn đầy đủ).
// Dùng: const { data } = await layHet(() => supabase.from('customers').select('*').order('id'))
export async function layHet(taoQuery, toiDa = 200000) {
  const BUOC = 1000
  let tat = []
  for (let tu = 0; tu < toiDa; tu += BUOC) {
    const { data, error } = await taoQuery().range(tu, tu + BUOC - 1)
    if (error) return { data: tat.length ? tat : null, error }
    tat = tat.concat(data || [])
    if (!data || data.length < BUOC) break
  }
  return { data: tat, error: null }
}

// Như layHet nhưng tải nhiều lượt CÙNG LÚC — chỉ dùng cho bảng lớn mà mỗi lượt chậm vì đóng gói + truyền dữ liệu,
// không vì database (đo 16/12: tải hết khách của quản trị = 16 lượt × ~350 ms nối nhau, database chỉ ~55 ms/lượt).
// Lượt đầu tải một mình (sale / leader thường < 1.000 dòng → 1 lượt như cũ); đủ 1.000 dòng thì tải tiếp từng đợt `cungLuc` lượt.
export async function layHetSongSong(taoQuery, cungLuc = 4) {
  const BUOC = 1000
  const dau = await taoQuery().range(0, BUOC - 1)
  if (dau.error) return { data: null, error: dau.error }
  let tat = dau.data || []
  for (let tu = BUOC; tat.length === tu; tu += BUOC * cungLuc) {
    const dot = await Promise.all(Array.from({ length: cungLuc }, (_, i) => taoQuery().range(tu + i * BUOC, tu + (i + 1) * BUOC - 1)))
    for (const { data, error } of dot) {
      if (error) return { data: tat, error }
      tat = tat.concat(data || [])
      if (!data || data.length < BUOC) return { data: tat, error: null }
    }
  }
  return { data: tat, error: null }
}

// Lỗi đầu tiên trong các kết quả tải ({ data, error }), không có thì null.
// Dùng để báo "chưa tải đủ dữ liệu" — layHet lỗi giữa chừng vẫn trả phần đã tải, nhìn như đủ mà thực ra thiếu.
export const loiDauTien = (...ketQua) => ketQua.find((r) => r?.error)?.error || null

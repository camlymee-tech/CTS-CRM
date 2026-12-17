import { supabase } from '../supabaseClient'
import { loiDeHieu } from './loi'

// Kho file của Tài liệu và Đào tạo (Supabase Storage)
export const BUCKET = 'tai-lieu'
export const GIOI_HAN_MB = 50

// Tải các file lên kho rồi ghi thông tin vào bảng (mặc định document_files của trang Tài liệu).
// Trả về danh sách lỗi dạng chữ cho người dùng (rỗng = tải hết được).
export async function taiFileLen(documentId, ds, { bang = 'document_files', cotKhoa = 'document_id', thuMuc = '' } = {}) {
  const loi = []
  for (const f of ds) {
    if (f.size > GIOI_HAN_MB * 1048576) {
      loi.push(`"${f.name}" nặng hơn ${GIOI_HAN_MB}MB nên bị bỏ qua.`)
      continue
    }
    // Tên file trên kho đặt bằng ký tự an toàn, tên gốc lưu riêng trong database
    const duoi = (f.name.split('.').pop() || 'dat').toLowerCase()
    const key = `${thuMuc}${documentId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${duoi}`

    const { error: upErr } = await supabase.storage.from(BUCKET).upload(key, f, {
      cacheControl: '3600', upsert: false,
    })
    if (upErr) { loi.push(`Lỗi tải lên "${f.name}": ${loiDeHieu(upErr)}`); continue }

    const { error: dbErr } = await supabase.from(bang).insert({
      [cotKhoa]: documentId,
      ten_file: f.name,
      duong_dan: key,
      loai: f.type || null,
      kich_thuoc: f.size,
    })
    if (dbErr) {
      loi.push(`Lỗi lưu thông tin file "${f.name}": ${loiDeHieu(dbErr)}`)
      // Không để file mồ côi trên kho khi database không nhận
      await supabase.storage.from(BUCKET).remove([key])
    }
  }
  return loi
}

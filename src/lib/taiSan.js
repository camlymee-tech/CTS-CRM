// Lúc mới mở CRM: tải dữ liệu của trang đang mở CÙNG LÚC với hồ sơ người đăng nhập, không chờ xong hồ sơ rồi mới bắt đầu.
// App gọi datSan(...) ngay khi biết ai đăng nhập; trang mở lên gọi laySan(...) để nhận đúng kết quả đó (không gọi lại máy chủ).
// Mỗi kết quả chỉ dùng 1 lần: những lần tải sau (vừa lưu khách, bấm Tải lại…) luôn tải mới.
const kho = new Map()
const DUNG_TRONG_MS = 15 * 1000   // tải xong quá 15 giây mà trang chưa lấy thì bỏ, trang tự tải mới

export function datSan(ten, uid, tai) {
  const muc = { xongLuc: null, hua: null }
  muc.hua = tai().finally(() => { muc.xongLuc = Date.now() })
  muc.hua.catch(() => { /* trang nhận kết quả sẽ tự xử lý lỗi */ })
  kho.set(`${ten}:${uid}`, muc)
}

export function laySan(ten, uid, tai) {
  const khoa = `${ten}:${uid}`
  const muc = kho.get(khoa)
  kho.delete(khoa)
  return muc && (!muc.xongLuc || Date.now() - muc.xongLuc < DUNG_TRONG_MS) ? muc.hua : tai()
}

// Nhớ dữ liệu đã tải của các trang nặng (Khách hàng, Checklist, Báo cáo) để quay lại trang thì hiện ngay,
// trang vẫn tự tải bản mới ở nền rồi thay vào (không hiện "Đang tải..." lần nữa).
// Chỉ nhớ trong bộ nhớ của tab: F5 là mất. Khoá gắn với người đăng nhập; đăng xuất thì App xoá hết.
const boNho = new Map()

export const docNho = (trang, uid) => boNho.get(`${trang}:${uid}`) || null
export function ghiNho(trang, uid, duLieu) {
  boNho.set(`${trang}:${uid}`, duLieu)
}
export function xoaHetNho() {
  boNho.clear()
}

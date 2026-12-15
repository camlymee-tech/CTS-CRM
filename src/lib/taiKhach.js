// Tải khách hàng lên từ file Excel / CSV: file mẫu, đọc file, kiểm tra từng dòng (không có giao diện).
// Giao diện ở components/TaiKhachLenModal.jsx.
import { TINH_THANH, KENH_NGUON_OPTIONS, timTinh } from './constants'
import { chuanSo, kiemTraSdt } from './sdt'

export const boDau = (t = '') => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim()
const chuan = (v) => String(v ?? '').trim()

// Tên cột trong file (so khớp không dấu, không phân biệt hoa thường) — đọc THEO TÊN CỘT, không theo vị trí,
// nên chèn thêm cột hay dùng file mẫu cũ đều không lệch dữ liệu.
const COT = {
  ten: ['ten khach hang', 'ten khach', 'ten'],
  nguon: ['nguon kh', 'nguon khach hang', 'nguon khach'],
  sdt: ['so dien thoai', 'dien thoai', 'sdt'],
  nganh: ['nganh hang', 'nganh'],
  khu_vuc: ['khu vuc', 'tinh thanh', 'khu vuc khach o'],
  fb: ['link facebook', 'link fb', 'facebook'],
  shop: ['link shop', 'shop'],
  tt: ['trang thai'],
  sale: ['sale phu trach', 'sale', 'nguoi phu trach'],
}
const layCot = (row, khoa) => {
  for (const k of Object.keys(row)) if (COT[khoa].includes(boDau(k).replace(/\*/g, '').trim())) return chuan(row[k])
  return ''
}

// Cột SĐT để kiểu số trong Excel thì mất số 0 đầu ("903375889") → thêm lại
export const laySdt = (row) => {
  const s = layCot(row, 'sdt')
  return /^[35789]\d{8}$|^2\d{9}$/.test(s) ? '0' + s : s
}

// Nguồn KH trong file → mã lưu trong database (facebook/shopee/tiktok/website); không khớp → null
export const timKenhNguon = (t) => {
  const k = boDau(t)
  return k ? KENH_NGUON_OPTIONS.find((o) => boDau(o.label) === k || o.value === k)?.value || null : null
}

// Đọc file tải lên. CSV: đọc như chữ UTF-8 để giữ dấu tiếng Việt cả khi file không có BOM
// (thư viện tự đoán sẽ đọc thành "TÃªn khÃ¡ch hÃ ng"); file không phải UTF-8 thì để thư viện đọc như cũ.
export async function docWorkbook(XLSX, f) {
  const buf = new Uint8Array(await f.arrayBuffer())
  if (/\.csv$/i.test(f.name)) {
    try {
      return XLSX.read(new TextDecoder('utf-8', { fatal: true }).decode(buf), { type: 'string' })
    } catch { /* không phải UTF-8 */ }
  }
  return XLSX.read(buf, { type: 'array' })
}

// Kiểm tra từng dòng đã đọc từ file → { stt, ten, sdt, loi, canhBao[], saleTen, ttTen, nguonTen, payload }
// trungSdt: Map số đã có trong hệ thống → có phải khách đã chốt không. Khách mới luôn "Chưa liên hệ" (SRS CRM-04.1).
export function kiemTraDong(rows, { profiles, trungSdt, tenMacDinh, maMacDinh, meId, choGhiSale }) {
  const sdtTrongFile = new Set()
  return rows.map((r, i) => {
    const ten = layCot(r, 'ten')
    const sdt = laySdt(r)
    const loiSdt = kiemTraSdt(sdt)
    const so = loiSdt ? '' : chuanSo(sdt)
    const canhBao = []
    let loiDong = ''
    if (!ten) loiDong = 'Thiếu tên khách hàng'
    else if (loiSdt) loiDong = loiSdt
    else if (so.length >= 8 && trungSdt.get(so) === true) loiDong = 'SĐT trùng khách ĐÃ CHỐT'
    if (!loiDong && so.length >= 8 && sdtTrongFile.has(so)) canhBao.push('SĐT bị lặp trong file → vẫn tải lên')
    if (so.length >= 8) sdtTrongFile.add(so)
    if (!loiDong && so.length >= 8 && trungSdt.has(so)) canhBao.push('SĐT trùng khách đã có trong hệ thống → vẫn tải lên (leader và admin sẽ thấy cả hai hồ sơ)')

    const ttTen = layCot(r, 'tt')
    if (ttTen && boDau(ttTen) !== boDau(tenMacDinh)) canhBao.push(`Bỏ qua trạng thái trong file → khách mới luôn là "${tenMacDinh}"`)

    const nguonTen = layCot(r, 'nguon')
    const nguon = timKenhNguon(nguonTen)
    if (nguonTen && !nguon) canhBao.push('Nguồn KH không thuộc Facebook / Shopee / Tiktok / Website → bỏ trống')

    const kvTen = layCot(r, 'khu_vuc')
    const kv = timTinh(kvTen)
    if (kvTen && !kv) canhBao.push('Khu vực không thuộc 34 tỉnh / thành → bỏ trống')

    let saleId = meId
    const saleTen = layCot(r, 'sale')
    if (choGhiSale && saleTen) {
      const s = profiles.find((p) => boDau(p.full_name) === boDau(saleTen))
      if (s) saleId = s.id
      else canhBao.push('Không tìm thấy sale → gán cho chị')
    }
    const payload = {
      ten_khach: ten, sdt: so || null,
      nganh_hang: layCot(r, 'nganh') || null,
      khu_vuc: kv,
      link_fb: layCot(r, 'fb') || null,
      link_shop: layCot(r, 'shop') || null,
      trang_thai_cham_soc: maMacDinh,
      sale_id: saleId,
      loai_khach: 'moi', nguon_khach: 'tu_tim', phan_loai: 'tu_tim',   // SRS.3: tải file chỉ áp dụng khách Tự tìm
    }
    if (nguon) payload.kenh_nguon = nguon   // không có nguồn thì không gửi cột (để trống, không tự gán)
    return {
      stt: i + 2, ten, sdt, loi: loiDong, canhBao,
      saleTen: profiles.find((p) => p.id === saleId)?.full_name || '',
      ttTen: tenMacDinh,
      nguonTen: KENH_NGUON_OPTIONS.find((o) => o.value === nguon)?.label || '',
      payload,
    }
  })
}

// File mẫu (SRS.1 CRM-14): Tên · Nguồn KH (thả xuống 4 nguồn) · SĐT (dạng chữ, giữ số 0 đầu) · Ngành · Khu vực
// (thả xuống 34 tỉnh) · Link Facebook · Link shop · Sale phụ trách. Không có cột Trạng thái: khách mới luôn "Chưa liên hệ".
export const SO_DONG_MAU = 2000   // số dòng có sẵn danh sách thả xuống
export async function taoFileMau({ choGhiSale }) {
  const { default: ExcelJS } = await import('exceljs')
  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('Khach hang')
  const dm = wb.addWorksheet('DanhMuc', { state: 'hidden' })   // danh mục cho danh sách thả xuống
  KENH_NGUON_OPTIONS.forEach((o, i) => { dm.getCell(i + 1, 1).value = o.label })
  TINH_THANH.forEach((t, i) => { dm.getCell(i + 1, 2).value = t })

  ws.columns = [
    { header: 'Tên khách hàng *', width: 28 },
    { header: 'Nguồn KH', width: 14 },
    { header: 'Số điện thoại', width: 16, style: { numFmt: '@' } },
    { header: 'Ngành hàng', width: 20 },
    { header: 'Khu vực', width: 20 },
    { header: 'Link Facebook', width: 30 },
    { header: 'Link shop', width: 30 },
    { header: 'Sale phụ trách', width: 22 },
  ]
  ws.getRow(1).font = { bold: true }
  ws.views = [{ state: 'frozen', ySplit: 1 }]
  ws.addRow(['Shop Hoa Mai', 'Facebook', '0901234567', 'Thời trang nữ', 'Hà Nội', 'https://facebook.com/hoamai', 'https://shopee.vn/hoamai', choGhiSale ? 'Tên sale (nếu có)' : ''])
  ws.getCell('C2').numFmt = '@'
  const ds = (cot) => ({
    type: 'list', allowBlank: true, formulae: [cot],
    showErrorMessage: true, errorStyle: 'stop', errorTitle: 'Giá trị không hợp lệ', error: 'Hãy chọn trong danh sách thả xuống.',
  })
  ws.dataValidations.add(`B2:B${SO_DONG_MAU + 1}`, ds(`DanhMuc!$A$1:$A$${KENH_NGUON_OPTIONS.length}`))
  ws.dataValidations.add(`E2:E${SO_DONG_MAU + 1}`, ds(`DanhMuc!$B$1:$B$${TINH_THANH.length}`))
  return wb.xlsx.writeBuffer()
}

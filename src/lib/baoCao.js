// Tính số liệu trang Báo cáo (không có giao diện). BaoCaoPage chỉ lấy kết quả ở đây để hiển thị / xuất Excel.
// Mọi công thức giữ nguyên như khi còn nằm trong BaoCaoPage.jsx.
import { homNayLocal, ngayLocal, dinhDangNgay } from './ngay'
import { maChuaLienHe, tinhCanGoiLai, SO_NGAY_GOI_LAI } from './nhacViec'
import { laAdmin, laLeader, laQuanLy, laSale, nhanSuXemDuoc, phongCuaNguoi } from './quyen'
import { nhomTrangThai, tomTatKhach, maTranChot, NHOM, CHI_SO } from './chiSoBaoCao'
import { phanLoaiCua, NGUON_MKT_OPTIONS } from './constants'

// Lọc dữ liệu báo cáo theo phân loại khách (SRS.3 CRM-20.01 / 21.01): '' = tất cả, 'marketing', 'tu_tim'.
// Lượt chăm sóc / nhật ký / khách chọn gọi lại đi theo phân loại của khách tương ứng. Nhận khách Marketing theo danh sách
// khách đã tải (khách không có trong danh sách — vd. sale xem số liệu team — coi là Tự tìm, như mọi khách trước SRS.3).
export function locTheoPhanLoai({ customers, cs, logs, chonMt }, phanLoai) {
  if (!phanLoai) return { customers, cs, logs, chonMt }
  const idMkt = new Set(customers.filter((c) => phanLoaiCua(c) === 'marketing').map((c) => c.id))
  const giu = (id) => (phanLoai === 'marketing') === idMkt.has(id)
  return {
    customers: customers.filter((c) => giu(c.id)),
    cs: cs.filter((x) => giu(x.customer_id)),
    logs: logs.filter((l) => giu(l.customer_id)),
    chonMt: chonMt.filter((x) => giu(x.customer_id)),
  }
}

// Tỷ lệ 0..1 → "12,34%" (2 số lẻ, kiểu Việt Nam); để trống thì trả chuỗi rỗng
export const hienPt2 = (v) => (v === '' || v === null || v === undefined ? '' : `${new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v * 100)}%`)

const pad = (n) => String(n).padStart(2, '0')
const ymd = homNayLocal
const dmy = dinhDangNgay

// Khoảng ngày [từ, đến] (đều tính cả hai đầu)
export function khoangKy(ky, tu, den) {
  const d = new Date()
  const hom = ymd(d)
  if (ky === 'tat_ca') return ['0000-01-01', hom]
  if (ky === 'hom_nay') return [hom, hom]
  if (ky === 'hom_qua') { const x = new Date(); x.setDate(x.getDate() - 1); return [ymd(x), ymd(x)] }
  if (ky === '7') { const x = new Date(); x.setDate(x.getDate() - 6); return [ymd(x), hom] }
  if (ky === 'thang_nay') return [`${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`, hom]
  return [tu || hom, den || tu || hom]
}

export const tb1 = (x) => (Math.round(x * 10) / 10).toLocaleString('vi-VN')
export const tenPB = (s) => s.phong_ban || 'Chưa có phòng ban'
export const mauThanh = (p) => (p == null ? 'bg-slate-300' : p >= 1 ? 'bg-emerald-500' : p >= 0.5 ? 'bg-amber-400' : 'bg-rose-400')
export const mauChu = (p) => (p == null ? 'text-ink-400' : p >= 1 ? 'text-emerald-600' : p >= 0.5 ? 'text-amber-600' : 'text-rose-500')


/**
 * Tính toàn bộ số liệu báo cáo.
 * Dữ liệu: customers, profiles, cs (lượt chăm sóc), logs (nhật ký đổi trạng thái), soMt (mục tiêu số), chonMt (khách chọn gọi lại)
 * Bộ lọc: ky, tu, den, locSale, locPhong · statuses / trangThai từ useTrangThai()
 */
export function tinhBaoCao({ customers, profiles, cs, logs, soMt, chonMt, statuses, trangThai, currentProfile, ky, tu, den, locSale, locPhong }) {
  const quanLy = laQuanLy(currentProfile)
  const [tuNgay, denNgay] = khoangKy(ky, tu, den)
  const trongKy = (x) => !!x && x >= tuNgay && x <= denNgay

  // Phạm vi xem: admin = tất cả phòng · leader và sale = các thành viên cùng phòng ban của mình
  const khongAdmin = profiles.filter((p) => !laAdmin(p))
  // Leader: những người hàm quyền nhanSuXemDuoc cho xem. Sale: cả phòng — chỉ dùng cho tab Báo cáo mục tiêu như trước;
  // tab Tổng quan của sale chỉ tính khách của chính mình (SRS CRM-05/06/08), xem dsSaleTQ bên dưới.
  const idXem = laLeader(currentProfile) ? nhanSuXemDuoc(currentProfile, profiles) : null
  const thanhVien = laAdmin(currentProfile) ? khongAdmin
    : idXem ? khongAdmin.filter((p) => idXem.has(p.id))
      : currentProfile?.phong_ban ? khongAdmin.filter((p) => p.phong_ban === currentProfile.phong_ban)
        : khongAdmin.filter((p) => p.id === currentProfile?.id)
  const xemChuaChia = false   // chỉ xem data chưa chia cho sale nào
  // Phòng hiện trong báo cáo của 1 người: leader = mọi phòng mình quản lý (SRS CRM-05 — khách leader trực tiếp phụ trách
  // tính vào từng phòng đó, dòng TỔNG CỘNG không đếm trùng), người khác = phòng của mình.
  // Người xem là leader thì chỉ giữ các phòng người đó quản lý.
  const phongXem = laLeader(currentProfile) ? new Set(phongCuaNguoi(currentProfile)) : null
  const phongHT = (p) => {
    const ds = phongCuaNguoi(p).filter((x) => !phongXem || phongXem.has(x))
    return ds.length ? ds : [tenPB(p)]
  }
  const dsPhong = [...new Set(thanhVien.flatMap(phongCuaNguoi).filter((x) => !phongXem || phongXem.has(x)))].sort((a, b) => a.localeCompare(b, 'vi'))
  const thanhVienLoc = locPhong ? thanhVien.filter((p) => phongCuaNguoi(p).includes(locPhong)) : thanhVien
  const saleDangXem = quanLy && !xemChuaChia ? locSale : ''
  const dsSale = xemChuaChia ? [] : saleDangXem ? thanhVienLoc.filter((p) => p.id === saleDangXem) : thanhVienLoc
  const idSale = new Set(dsSale.map((s) => s.id))
  // Tab Tổng quan: sale chỉ thấy số liệu của chính mình
  const dsSaleTQ = laSale(currentProfile) ? dsSale.filter((s) => s.id === currentProfile.id) : dsSale
  const idSaleTQ = new Set(dsSaleTQ.map((s) => s.id))

  const maChua = maChuaLienHe(statuses)
  // Quy ước: đổi trạng thái từ "Chưa liên hệ" sang bất kỳ trạng thái nào = 1 lần KH liên hệ được
  const tachLog = (l) => { const [tu, den] = String(l.chi_tiet || '').split(' → '); return { tu, den, doi: !!tu && !!den && tu !== den } }
  const laNgheMay = (l) => { const x = tachLog(l); return x.doi && maChua.includes(x.tu) }
  // Đổi trạng thái từ trạng thái khác (không phải Chưa liên hệ) sang trạng thái mới = 1 lượt chăm sóc
  const laChamSoc = (l) => { const x = tachLog(l); return x.doi && !maChua.includes(x.tu) }

  // Dữ liệu đã lọc theo sale
  const khach = xemChuaChia ? customers.filter((c) => !c.sale_id) : customers.filter((c) => idSaleTQ.has(c.sale_id))
  const ngayCs = (x) => ngayLocal(x.ngay_thuc_hien || x.created_at)

  // Tính sẵn MỘT lần cho mỗi dòng: ngày (theo giờ máy) + loại nhật ký, rồi gom theo người.
  // Trước đây các vòng "mỗi ngày × mỗi sale" tính lại ngày của toàn bộ nhật ký / lượt chăm sóc mỗi lần
  // → trang Báo cáo đơ 0,3–1,5 giây mỗi lần đổi bộ lọc. Công thức đếm giữ nguyên.
  const dsLog = logs.map((l) => ({ l, ngay: ngayLocal(l.created_at), nghe: laNgheMay(l), chamSoc: laChamSoc(l) }))
  const dsCs = cs.map((x) => ({ x, ngay: ngayCs(x) }))
  const gom = (ds, khoa) => {
    const m = new Map()
    for (const r of ds) { const k = khoa(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r) }
    return m
  }
  const logTheoNguoi = gom(dsLog, (r) => r.l.user_id)
  const csTheoSale = gom(dsCs, (r) => r.x.sale_id)
  const ngayTaoKhach = new Map(customers.map((c) => [c, ngayLocal(c.created_at)]))

  // Khách cần gọi lại (tồn quá 7 ngày) — tình trạng hiện tại
  const canGoiLai = tinhCanGoiLai({ khach: customers, logs, statuses, isAdmin: true }).filter((r) => idSale.has(r.saleId))

  // Mục tiêu theo (ngày, sale)
  const dongMucTieu = (() => {
    // Chỉ xét những ngày thực sự có mục tiêu trong kỳ (không giới hạn số ngày, khoảng dài không bị cắt)
    const ngays = [...new Set([...soMt.map((x) => x.ngay), ...chonMt.map((x) => x.ngay)])].filter((n) => n >= tuNgay && n <= denNgay).sort()
    if (!ngays.length || !dsSale.length) return []
    // Tra nhanh theo "người|ngày" thay vì quét lại cả bảng cho từng ô
    const mtNgheTheo = new Map()   // mục tiêu "KH liên hệ được": lấy dòng đầu tiên khớp (như .find trước đây)
    for (const x of soMt) {
      const k = `${x.user_id}|${x.ngay}`
      if (x.loai === 'kh_nghe_may' && !mtNgheTheo.has(k)) mtNgheTheo.set(k, x.muc_tieu)
    }
    const chonTheo = gom(chonMt, (x) => `${x.user_id}|${x.ngay}`)
    const ngheTheo = new Map()     // số lần KH liên hệ được của người đó trong ngày
    for (const r of dsLog) if (r.nghe) { const k = `${r.l.user_id}|${r.ngay}`; ngheTheo.set(k, (ngheTheo.get(k) || 0) + 1) }
    const coCapNhat = new Set()    // "khách|ngày" có lượt chăm sóc hoặc nhật ký đổi trạng thái
    for (const r of dsCs) coCapNhat.add(`${r.x.customer_id}|${r.ngay}`)
    for (const r of dsLog) coCapNhat.add(`${r.l.customer_id}|${r.ngay}`)
    const out = []
    for (const ngay of ngays) {
      for (const s of dsSale) {
        const mtNghe = mtNgheTheo.get(`${s.id}|${ngay}`)
        const chon = chonTheo.get(`${s.id}|${ngay}`) || []
        if (mtNghe == null && chon.length === 0) continue
        const nghe = ngheTheo.get(`${s.id}|${ngay}`) || 0
        const xong = chon.filter((x) => coCapNhat.has(`${x.customer_id}|${ngay}`)).length
        const mt = mtNghe || 0   // % hoàn thành chỉ tính KH liên hệ được; khách gọi lại thuộc chăm sóc, không cộng vào
        const ht = nghe   // liên hệ được có thể vượt mục tiêu
        out.push({ ngay, sale: s, mtNghe: mtNghe ?? null, nghe, mtLai: chon.length, xong, mt, ht, pt: mt ? ht / mt : null })
      }
    }
    return out.sort((a, b) => (a.ngay < b.ngay ? 1 : a.ngay > b.ngay ? -1 : a.sale.full_name.localeCompare(b.sale.full_name, 'vi')))
  })()

  // ===== Tab 1: Tổng quan — khách theo trạng thái, lọc theo ngày thêm khách =====
  // Tổng quan = (data mới chia/tìm trong kỳ mà vẫn chưa gọi) + (khách sale đã liên hệ được trong kỳ), mỗi khách 1 lần, theo trạng thái hiện tại
  const khachKy = (() => {
    const daLienHe = new Set()
    for (const r of dsLog) if (idSaleTQ.has(r.l.user_id) && r.nghe && trongKy(r.ngay)) daLienHe.add(r.l.customer_id)
    return khach.filter((c) => daLienHe.has(c.id) || (trongKy(ngayTaoKhach.get(c)) && maChua.includes(c.trang_thai_cham_soc)))
  })()
  const demTT = trangThai.map((b) => ({ ...b, so: khachKy.filter((c) => c.trang_thai_cham_soc === b.ma).length }))

  // ===== Chỉ số SRS CRM-06..09: nhóm A–H, 5 tỷ lệ, chậm hẹn, ma trận =====
  const nhomCua = nhomTrangThai(statuses)
  const khacTT = statuses.filter((s) => s.active !== false && !nhomCua.has(s.ma)).map((s) => s.ten)   // trạng thái không thuộc A–H
  const csMoiNhat = new Map()   // khách → ngày chăm sóc gần nhất (tab Chăm sóc)
  for (const r of dsCs) { const k = r.x.customer_id; if (r.ngay && (!csMoiNhat.has(k) || r.ngay > csMoiNhat.get(k))) csMoiNhat.set(k, r.ngay) }
  const ctxChiSo = { nhomCua, csMoiNhat, homNay: ymd() }
  const tomTat = (ds) => tomTatKhach(ds, ctxChiSo)
  const quanLyTQ = laQuanLy(currentProfile)   // admin, leader: thấy Hiệu suất, So sánh phòng, Ma trận
  // Toàn bộ khách trong phạm vi (mỗi khách 1 lần) — dùng cho bảng Hiệu suất và dòng TỔNG CỘNG
  const hieuSuat = {
    ...tomTat(khachKy),
    soSale: (() => { const co = new Set(khachKy.map((c) => c.sale_id)); return dsSaleTQ.filter((s) => !laLeader(s) || co.has(s.id)).length })(),
  }
  // 2 ma trận (SRS.3 CRM-20.02): nguồn tự tìm chỉ khách Tự tìm, nguồn Marketing chỉ khách Marketing
  const maTran = quanLyTQ ? maTranChot(khachKy.filter((c) => phanLoaiCua(c) === 'tu_tim'), nhomCua) : null
  const maTranMkt = quanLyTQ ? maTranChot(khachKy.filter((c) => phanLoaiCua(c) === 'marketing'), nhomCua, NGUON_MKT_OPTIONS, 'nguon_mkt') : null

  // So sánh các phòng (admin: mọi phòng · leader: phòng mình quản lý)
  const bangPhong = (() => {
    if (!quanLyTQ) return []
    const m = new Map()
    const coKhach = new Set(khachKy.map((c) => c.sale_id))
    for (const s of dsSaleTQ) {
      for (const k of phongHT(s)) {
        if (locPhong && k !== locPhong) continue
        if (!m.has(k)) m.set(k, { ten: k, soSale: 0, khach: [] })
        // Số sale = số người hiện ở bảng Chi tiết: mọi sale + leader có khách trực tiếp phụ trách
        if (!laLeader(s) || coKhach.has(s.id)) m.get(k).soSale += 1
      }
    }
    const phongCua = new Map(dsSaleTQ.map((s) => [s.id, phongHT(s)]))
    for (const c of khachKy) for (const k of phongCua.get(c.sale_id) || []) m.get(k)?.khach.push(c)
    return [...m.values()].sort((a, b) => a.ten.localeCompare(b.ten, 'vi')).map((o) => ({ ten: o.ten, soSale: o.soSale, ...tomTat(o.khach) }))
  })()

  // Ngày khách đã chuyển từ "Chưa liên hệ" → trong ngày đó các lần đổi tiếp theo chỉ tính là KH liên hệ được, không tính chăm sóc
  const lanLienHeDau = new Set()
  for (const r of dsLog) if (r.nghe) lanLienHeDau.add(`${r.l.customer_id}|${r.ngay}`)

  // Chi tiết: từng phòng → từng sale (admin thấy mọi phòng · leader, sale chỉ thấy phòng mình)
  const chiTiet = (() => {
    const m = new Map()
    const khachKyTheoSale = gom(khachKy, (c) => c.sale_id)
    for (const sl of dsSaleTQ) {
      const mine = khachKyTheoSale.get(sl.id) || []
      if (laLeader(sl) && mine.length === 0) continue
      const tt = tomTat(mine)
      for (const k of phongHT(sl)) {
        if (locPhong && k !== locPhong) continue
        if (!m.has(k)) m.set(k, [])
        m.get(k).push({ sale: sl, mine, ...tt })
      }
    }
    // Dòng tổng phòng tính lại từ toàn bộ khách của phòng (không lấy trung bình tỷ lệ từng sale)
    return [...m.entries()].sort((x, y) => x[0].localeCompare(y[0], 'vi'))
      .map(([ten, rows]) => ({ ten, rows, ...tomTat(rows.flatMap((r) => r.mine)) }))
  })()

  // ===== Tab 2: Báo cáo mục tiêu — từng phòng, từng sale, tổng & trung bình =====
  const khachTheoSale = gom(customers, (c) => c.sale_id)
  const tonTheoSale = gom(canGoiLai, (r) => r.saleId)
  const dongSale = dsSale.map((s) => {
    const khachSale = khachTheoSale.get(s.id) || []
    const logSale = logTheoNguoi.get(s.id) || []
    const mtS = dongMucTieu.filter((r) => r.sale.id === s.id)
    const mt = mtS.reduce((a, r) => a + r.mt, 0)
    const ht = mtS.reduce((a, r) => a + r.ht, 0)
    return {
      sale: s,
      phuTrach: khachSale.length,
      moi: khachSale.filter((c) => trongKy(ngayTaoKhach.get(c))).length,
      luot: (() => {
        // Lượt chăm sóc = khách/ngày có cập nhật chăm sóc mới HOẶC đổi trạng thái (trừ Chưa liên hệ → khác); mỗi khách chỉ tính 1 lần/ngày
        const set = new Set()
        for (const r of csTheoSale.get(s.id) || []) if (trongKy(r.ngay)) set.add(`${r.x.customer_id}|${r.ngay}`)
        for (const r of logSale) if (trongKy(r.ngay) && r.chamSoc) set.add(`${r.l.customer_id}|${r.ngay}`)
        for (const k of lanLienHeDau) set.delete(k)
        return set.size
      })(),
      nghe: logSale.filter((r) => trongKy(r.ngay) && r.nghe).length,
      ht, mt, pt: mt ? ht / mt : null,
      ton: (tonTheoSale.get(s.id) || []).length,
    }
  })

  const dongHienThi = dongSale.filter((r) => !laLeader(r.sale) || r.phuTrach > 0 || r.mt > 0 || r.luot > 0)
  const KEYS = ['phuTrach', 'moi', 'luot', 'nghe', 'ht', 'mt', 'ton']
  const gopNhom = (ten, rows) => {
    const sum = Object.fromEntries(KEYS.map((k) => [k, rows.reduce((a, r) => a + r[k], 0)]))
    const co = rows.filter((r) => r.pt != null)
    return { ten, rows, sum, n: rows.length, ptTong: sum.mt ? sum.ht / sum.mt : null, ptTb: co.length ? co.reduce((a, r) => a + r.pt, 0) / co.length : null }
  }
  const nhomPhong = (() => {
    const m = new Map()
    for (const r of dongHienThi) { const k = tenPB(r.sale); if (!m.has(k)) m.set(k, []); m.get(k).push(r) }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], 'vi')).map(([ten, rows]) => gopNhom(ten, rows))
  })()
  const tatCa = gopNhom('Toàn công ty', dongHienThi)

  const tenKy = ky === 'tat_ca' ? 'Tất cả thời gian' : ky === 'hom_nay' ? `Hôm nay (${dmy(tuNgay)})` : ky === 'hom_qua' ? `Hôm qua (${dmy(tuNgay)})` : `${dmy(tuNgay)} – ${dmy(denNgay)}`
  const tenSaleXem = quanLy ? (xemChuaChia ? 'Data chưa chia' : locSale ? dsSale[0]?.full_name : locPhong ? `Phòng ${locPhong}` : (laLeader(currentProfile) ? `Phòng ${currentProfile.phong_ban || ''}` : 'Tất cả sale')) : `Phòng ${currentProfile?.phong_ban || ''}`
  const phuDe = `Kỳ: ${tenKy} · ${tenSaleXem || ''}`

  return { tuNgay, denNgay, xemChuaChia, dsPhong, thanhVienLoc, maChua, khachKy, demTT, bangPhong, chiTiet, nhomPhong, tatCa, tenKy, phuDe,
    hieuSuat, maTran, maTranMkt, khacTT, quanLyTQ }
}

// Dữ liệu file Excel của tab đang xem (đưa thẳng vào xuatBangXlsx)
export function duLieuExcel(tab, bc) {
  const { chiTiet, nhomPhong, tatCa, phuDe, tuNgay } = bc
  if (tab === 'tong_quan') {
    // Cùng 17 cột với bảng "Chi tiết từng phòng — từng sale" (SRS CRM-08), thêm cột Phòng ở đầu
    const pt = (v) => (v == null ? '—' : hienPt2(v))
    const cot = (o) => [o.tong, ...NHOM.map((n) => o.nhom[n.k] || 0), ...CHI_SO.map((c) => pt(o.tyLe[c.k])), pt(o.chamE), pt(o.chamF)]
    const rows = []
    for (const g of chiTiet) {
      for (const r of g.rows) rows.push([g.ten, r.sale.full_name, ...cot(r)])
      rows.push([`Tổng phòng ${g.ten}`, '', ...cot(g)])
    }
    if (chiTiet.length > 1) rows.push(['TỔNG CỘNG', '', ...cot(bc.hieuSuat)])
    return {
      tieuDe: 'Tổng quan – chi tiết từng phòng, từng sale', phuDe,
      heads: ['Phòng', 'Sale', 'Tổng khách', ...NHOM.map((n) => n.ten), ...CHI_SO.map((c) => c.ten),
        'Tỷ lệ chậm hẹn chăm sóc lại (KH đã gửi BG)', 'Tỷ lệ chậm hẹn chăm sóc lại (KH hẹn đi đơn)'],
      rows, tenFile: `bao-cao-tong-quan-${tuNgay}.xlsx`,
    }
  }
  const hang = (ten, o, tb) => {
    const f = tb ? (x) => tb1(x / o.n) : (x) => x
    return [ten, f(o.sum.phuTrach), f(o.sum.moi), f(o.sum.luot), f(o.sum.nghe), `${f(o.sum.ht)} / ${f(o.sum.mt)}`, (tb ? o.ptTb : o.ptTong) == null ? '—' : hienPt2(tb ? o.ptTb : o.ptTong), f(o.sum.ton)]
  }
  const rows = []
  for (const g of nhomPhong) {
    rows.push([`PHÒNG ${g.ten}`, '', '', '', '', '', '', ''])
    for (const r of g.rows) rows.push([r.sale.full_name, r.phuTrach, r.moi, r.luot, r.nghe, `${r.ht} / ${r.mt}`, r.pt == null ? '—' : hienPt2(r.pt), r.ton])
    rows.push(hang(`Tổng phòng ${g.ten}`, g, false))
    rows.push(hang('Trung bình / sale', g, true))
  }
  if (nhomPhong.length > 1) { rows.push(hang('TỔNG TOÀN CÔNG TY', tatCa, false)); rows.push(hang('Trung bình / sale toàn công ty', tatCa, true)) }
  return {
    tieuDe: 'Báo cáo mục tiêu', phuDe,
    heads: ['Sale', 'Số data phụ trách', 'Data sale tìm kiếm', 'Lượt chăm sóc', 'KH liên hệ được', 'Hoàn thành / mục tiêu', '% hoàn thành', `Khách tồn quá ${SO_NGAY_GOI_LAI} ngày`],
    rows, tenFile: `bao-cao-muc-tieu-${tuNgay}.xlsx`,
  }
}

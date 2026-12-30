// Hồ sơ khách (cửa sổ mở từ danh sách Khách hàng): cột trái tóm tắt khách, cột phải các tab.
// Nội dung từng tab nằm trong thư mục hoSoKhach/.
import { useEffect, useState } from 'react'
import { X, Phone, Plus, Link2, Store, HandHeart } from 'lucide-react'
import { supabase } from '../supabaseClient'
import { layNhanSu } from '../lib/nhanSu'
import { loiDeHieu } from '../lib/loi'
import { laAdmin, laLeader, laMarketing, nhanSuXemDuoc } from '../lib/quyen'
import { Button, Select, Badge, CanhBaoTaiThieu } from './ui'
import { KhungDong, O, VachTaiNgam } from './choTai'
import { useTrangThai } from '../lib/StatusContext'
import OrderForm from './OrderForm'
import DanhSachBaoGia from './DanhSachBaoGia'
import { BaoGiaEditor } from './BaoGiaPage'
import { goiQuaCallio } from '../lib/callioExtension'
import { homNayLocal, congNgay, gioPhutGiay } from '../lib/ngay'
import { maChuaLienHe, maCanGoiLai, maKhBo } from '../lib/nhacViec'
import { chuanSo, kiemTraSdt } from '../lib/sdt'
import { formatVnd, PHAN_LOAI_OPTIONS, phanLoaiCua, classOf, labelOf } from '../lib/constants'
import TabThongTin, { Field } from './hoSoKhach/TabThongTin'
import { DanhSachChamSoc, AddInteraction } from './hoSoKhach/TabChamSoc'
import NhatKyCuocGoi, { XacNhanGoi } from './hoSoKhach/TabCuocGoi'
import { goiHamCallio } from '../lib/callio'
import TabNhatKy from './hoSoKhach/TabNhatKy'

export default function CustomerDetail({ customer: khachBanDau, currentProfile, onClose, onChanged }) {
  const { options: TRANG_THAI, statuses, tenTrangThai, classTrangThai, laKhachChung, maTaoDon } = useTrangThai()
  const [customer, setCustomer] = useState(khachBanDau)
  const [tab, setTab] = useState('thong_tin')
  const [baoGiaMo, setBaoGiaMo] = useState(null)   // null = đóng · {} = báo giá mới · {…} = mở báo giá đã lưu
  const [lamMoiBG, setLamMoiBG] = useState(0)
  const [demBG, setDemBG] = useState(0)   // null = không đếm được (lỗi tải)
  useEffect(() => {
    supabase.from('bao_gia').select('id', { count: 'exact', head: true }).eq('customer_id', khachBanDau.id).then(({ count, error }) => setDemBG(error ? null : count || 0))
  }, [khachBanDau.id, lamMoiBG])
  const [interactions, setInteractions] = useState([])
  const [logs, setLogs] = useState([])
  // Nhật ký cuộc gọi lấy thẳng từ Callio (qua hàm máy chủ "callio"), tải ngay khi mở hồ sơ để tab hiện số cuộc
  const [cuocGoi, setCuocGoi] = useState(null)   // null = chưa tải
  const [loiGoi, setLoiGoi] = useState(null)     // { text, code }
  const [dangTaiGoi, setDangTaiGoi] = useState(false)
  async function taiCuocGoi() {
    setDangTaiGoi(true); setLoiGoi(null)
    const { data, error } = await goiHamCallio({ action: 'list', customer_id: khachBanDau.id })
    setDangTaiGoi(false)
    if (error) { setLoiGoi(error); setCuocGoi([]); return }
    setCuocGoi(data.calls || [])
  }
  const [donHang, setDonHang] = useState([])
  const [profiles, setProfiles] = useState([])
  const [loading, setLoading] = useState(true)
  const [daTaiCho, setDaTaiCho] = useState(null)   // mã khách đã tải xong lần đầu: từ đó tải lại ngầm, không che nội dung đang xem
  const [loiTai, setLoiTai] = useState({})   // lỗi tải từng phần { cs, nk, ns, don } — để không hiện nhầm thành "0 lượt"
  const [msg, setMsg] = useState('')
  const [donMoi, setDonMoi] = useState(false)

  const chuaTai = daTaiCho !== customer.id
  const cuaMinh = customer.sale_id === currentProfile?.id
  const chung = laKhachChung(customer)
  const isAdmin = laAdmin(currentProfile)
  const [hoiGoi, setHoiGoi] = useState(false)   // hộp xác nhận trước khi gọi qua Callio
  // Leader sửa được khách của sale thuộc các phòng mình quản lý
  const cuaTeam = laLeader(currentProfile) && !!customer.sale_id && !!nhanSuXemDuoc(currentProfile, profiles)?.has(customer.sale_id)
  // Marketing: database chỉ trả khách Marketing, và cho sửa mọi khách Marketing (SRS.3 CRM-16.02)
  const suaDuoc = cuaMinh || cuaTeam || isAdmin || laMarketing(currentProfile) || chung || !customer.sale_id

  // oxlint-disable-next-line react-hooks/exhaustive-deps, react/set-state-in-effect -- tải lại khi mở hồ sơ khác
  useEffect(() => { load() }, [customer.id])
  // Tải cuộc gọi luôn khi mở hồ sơ (không chờ bấm tab) để tab hiện ngay số cuộc; cuocGoi về null (đổi SĐT) thì tải lại
  useEffect(() => {
    if (cuocGoi !== null || dangTaiGoi) return
    // oxlint-disable-next-line react/set-state-in-effect -- khách không có SĐT: ghi nhận "0 cuộc" ngay
    if (!customer.sdt) { setCuocGoi([]); return }
    taiCuocGoi()
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy khi cuocGoi đổi
  }, [cuocGoi])

  async function load() {
    setLoading(true)
    const [cs, nk, ns, don] = await Promise.all([
      supabase.from('customer_interactions').select('*').eq('customer_id', customer.id)
        .order('ngay_thuc_hien', { ascending: false }),
      supabase.from('customer_logs').select('*').eq('customer_id', customer.id)
        .order('created_at', { ascending: false }).limit(50),
      layNhanSu(),
      supabase.from('orders').select('*').eq('customer_id', customer.id).order('ngay_chot', { ascending: false }),
    ])
    // Phần nào tải lỗi thì giữ dữ liệu đang hiện và báo lỗi, không thay bằng danh sách trống
    if (!cs.error) setInteractions(cs.data || [])
    if (!nk.error) setLogs(nk.data || [])
    if (!ns.error) setProfiles(ns.data || [])
    if (!don.error) setDonHang(don.data || [])
    setLoiTai({ cs: cs.error, nk: nk.error, ns: ns.error, don: don.error })
    setLoading(false)
    setDaTaiCho(customer.id)
  }

  const tenNguoi = (id) => profiles.find((p) => p.id === id)?.full_name || 'Không rõ'

  async function nhanKhach() {
    if (!window.confirm(`Nhận ${customer.ten_khach} về phụ trách? Sale cũ sẽ không còn thấy khách này trong danh sách riêng.`)) return
    const { error } = await supabase.from('customers')
      .update({ sale_id: currentProfile.id }).eq('id', customer.id)
    if (error) { setMsg('Lỗi: ' + loiDeHieu(error)); return }
    setCustomer({ ...customer, sale_id: currentProfile.id })
    setMsg('')
    load(); onChanged?.()
  }

  async function xoaTuongTac(it) {
    if (!window.confirm('Xoá dòng lịch sử chăm sóc này?')) return
    const { error } = await supabase.from('customer_interactions').delete().eq('id', it.id)
    if (error) { setMsg('Không xoá được: ' + loiDeHieu(error)); return }
    setMsg(''); load(); onChanged?.()
  }

  // Tổng giá trị đơn (giá bán, đã gồm VAT) — bỏ đơn đã huỷ, giống cột Doanh thu ở danh sách khách
  const tongGiaTriDon = donHang.filter((o) => o.trang_thai !== 'huy').reduce((s, o) => s + (Number(o.gia_tri) || 0), 0)

  // Form gộp toàn bộ thông tin khách hàng có thể sửa — 1 nút Lưu duy nhất, không cần mở form riêng
  const [formTT, setFormTT] = useState({
    ten_khach: customer.ten_khach || '',
    sdt: customer.sdt || '',
    link_fb: customer.link_fb || '',
    link_shop: customer.link_shop || '',
    nen_tang: customer.nen_tang || [],
    dich_vu: customer.dich_vu || [],
    nganh_hang: customer.nganh_hang || '',
    khu_vuc: customer.khu_vuc || '',
    nguon_khach: customer.nguon_khach || '',
    loai_khach: customer.loai_khach || '',
    sale_id: customer.sale_id || '',
    ngay_cham_soc_tiep_theo: customer.ngay_cham_soc_tiep_theo || '',
    trang_thai_cham_soc: customer.trang_thai_cham_soc || '',
    kenh_nguon: customer.kenh_nguon || '',
    phan_loai: phanLoaiCua(customer),
    nguon_mkt: customer.nguon_mkt || '',
    ly_do_bo: customer.ly_do_bo || '',       // giữ lý do cũ (nếu có) để khách quay lại "KH bỏ" thì hiện sẵn
    ghi_chu_bo: customer.ghi_chu_bo || '',
    ten_tieu_de_bena: customer.ten_tieu_de_bena || '',
    nguoi_dai_dien: customer.nguoi_dai_dien || '',
    chuc_vu: customer.chuc_vu || '',
    mst: customer.mst || '',
    dia_chi: customer.dia_chi || '',
    so_tai_khoan: customer.so_tai_khoan || '',
  })
  const [dangLuuTT, setDangLuuTT] = useState(false)
  const [luuXongTT, setLuuXongTT] = useState('')
  const [loiTT, setLoiTT] = useState('')   // lỗi khi bấm Lưu thông tin (hiện cạnh nút Lưu)

  // ===== Trạng thái khách (SRS CRM-03, CRM-04) =====
  // Chọn trạng thái ở cột trái chỉ đưa vào phần chờ lưu của tab Thông tin; bấm "Lưu thông tin" mới ghi cùng các ô khác.
  const maChua = maChuaLienHe(statuses)
  const maHen = maCanGoiLai(statuses)   // "KH đã gửi báo giá", "KH hẹn đi đơn": bắt buộc ngày Chăm sóc tiếp theo
  const maBo = maKhBo(statuses)          // "KH bỏ": bắt buộc Lý do bỏ + Ghi chú (SRS.3 CRM-18.01)
  const dangChonBo = maBo.includes(formTT.trang_thai_cham_soc)
  // Khách Tự tìm đang "Chưa liên hệ" chỉ đổi được trạng thái khi Callio có cuộc gọi nghe máy;
  // không ai mở khoá tay được (bỏ nút "Mở khoá" của leader / quản trị — 16/12/2026).
  // Khách Marketing không khoá: sale được tự do đổi trạng thái khách MKT được phân (thống nhất 16/12/2026).
  const coNgheMay = (cuocGoi || []).some((c) => c.trang_thai === 'nghe_may')
  const khoaTrangThai = phanLoaiCua(customer) !== 'marketing'
    && maChua.includes(customer.trang_thai_cham_soc) && !coNgheMay
  const lyDoKhoa = dangTaiGoi || cuocGoi === null ? 'Đang kiểm tra cuộc gọi trên Callio…'
    : loiGoi ? 'Chưa kiểm tra được cuộc gọi trên Callio nên chưa đổi được trạng thái.'
      : 'Khách chưa có cuộc gọi nghe máy (Callio) nên chưa đổi được trạng thái.'
  // Không cho quay lại "Chưa liên hệ" (SRS.1 CRM-04.7): trạng thái ĐÃ LƯU khác "Chưa liên hệ" và
  // (đã có cuộc gọi nghe máy, hoặc nhật ký cho thấy khách từng được chuyển khỏi "Chưa liên hệ" — database cũng chặn theo nhật ký)
  const daRoiChuaLH = logs.some((l) => {
    if (l.hanh_dong !== 'Đổi trạng thái') return false
    const [cu, moi] = String(l.chi_tiet || '').split(' → ')
    return maChua.includes(cu) && !maChua.includes(moi)
  })
  const camVeChuaLH = !!customer.trang_thai_cham_soc && !maChua.includes(customer.trang_thai_cham_soc) && (coNgheMay || daRoiChuaLH)
  const [nhacNgay, setNhacNgay] = useState(false)   // bôi đỏ ô "Chăm sóc tiếp theo" sau khi tự điền +7 ngày
  const doiTrangThaiChoLuu = formTT.trang_thai_cham_soc !== (customer.trang_thai_cham_soc || '')
  // Đã chọn trạng thái mới mà chưa bấm "Lưu thông tin" → hỏi lại trước khi đóng / mở hồ sơ khác,
  // tránh sale tưởng đã đổi (17/12/2026: khách "KH bỏ" chưa lưu, hôm sau vẫn "Chưa liên hệ")
  function roiHoSoDuoc() {
    if (!doiTrangThaiChoLuu) return true
    return window.confirm(`Bạn đã chọn trạng thái "${tenTrangThai(formTT.trang_thai_cham_soc)}" nhưng CHƯA LƯU.\n\nBấm "Huỷ" để ở lại và bấm "Lưu thông tin".\nBấm "OK" để bỏ thay đổi này.`)
  }

  function chonTrangThai(tt) {
    const daLuu = customer.trang_thai_cham_soc || ''
    setFormTT((f) => {
      const moi = { ...f, trang_thai_cham_soc: tt }
      // Chọn lại đúng trạng thái đang lưu → trả lại ngày hẹn đang lưu (không tự cộng 7 ngày)
      if (tt === daLuu) moi.ngay_cham_soc_tiep_theo = customer.ngay_cham_soc_tiep_theo || ''
      // Chuyển sang báo giá / hẹn đi đơn (kể cả báo giá ↔ hẹn đi đơn) → tự điền hôm nay + 7 ngày, sửa được
      else if (maHen.includes(tt) && tt !== f.trang_thai_cham_soc) moi.ngay_cham_soc_tiep_theo = congNgay(homNayLocal(), 7)
      return moi
    })
    setNhacNgay(tt !== daLuu && maHen.includes(tt))
    setLoiTT('')
  }

  async function luuThongTin(e) {
    e.preventDefault()
    const loiSdt = kiemTraSdt(formTT.sdt)
    if (loiSdt) { setLoiTT(loiSdt); return }
    const ttMoi = formTT.trang_thai_cham_soc
    if (doiTrangThaiChoLuu && maHen.includes(ttMoi) && !formTT.ngay_cham_soc_tiep_theo) {
      setNhacNgay(true)
      setLoiTT(`Trạng thái "${tenTrangThai(ttMoi)}" cần có ngày Chăm sóc tiếp theo.`)
      return
    }
    // Chuyển mới sang "KH bỏ", hoặc đang bỏ mà sửa lý do → phải đủ lý do + ghi chú (database cũng chặn)
    const doiLyDo = (formTT.ly_do_bo || '') !== (customer.ly_do_bo || '') || (formTT.ghi_chu_bo || '') !== (customer.ghi_chu_bo || '')
    if (dangChonBo && (!maBo.includes(customer.trang_thai_cham_soc) || doiLyDo)) {
      if (!formTT.ly_do_bo) { setLoiTT('Chuyển sang "KH bỏ" cần chọn Lý do bỏ.'); return }
      if (!formTT.ghi_chu_bo.trim()) { setLoiTT('Chuyển sang "KH bỏ" cần nhập Ghi chú KH bỏ.'); return }
    }
    if (formTT.phan_loai === 'marketing' && !formTT.nguon_mkt) { setLoiTT('Khách Marketing cần chọn Nguồn data MKT.'); return }
    const ngayMoi = formTT.ngay_cham_soc_tiep_theo
    if (ngayMoi && ngayMoi !== (customer.ngay_cham_soc_tiep_theo || '') && ngayMoi < homNayLocal()) {
      setLoiTT('Ngày chăm sóc tiếp theo không được là ngày đã qua.')
      return
    }
    if (!window.confirm('Bạn có chắc chắn muốn lưu thông tin?')) return
    setDangLuuTT(true)
    const patch = { ...formTT, sdt: chuanSo(formTT.sdt) }
    for (const k of Object.keys(patch)) {
      if (!Array.isArray(patch[k]) && patch[k] === '') patch[k] = null
    }
    if (!patch.trang_thai_cham_soc) delete patch.trang_thai_cham_soc
    // Mỗi phân loại một ô nguồn: Marketing → Nguồn data MKT, Tự tìm → Nguồn tự tìm (database cũng chặn lẫn)
    if (patch.phan_loai === 'marketing') patch.kenh_nguon = null
    else patch.nguon_mkt = null
    // Không đổi gì ở phần lý do bỏ thì không gửi (khách bỏ cũ chưa có lý do không bị bắt nhập khi sửa ô khác)
    if (!doiLyDo) { delete patch.ly_do_bo; delete patch.ghi_chu_bo }
    else if (patch.ghi_chu_bo) patch.ghi_chu_bo = patch.ghi_chu_bo.trim()
    // Chưa chạy migration 51 thì khách không có cột kenh_nguon → không gửi cột này, tránh lỗi lưu
    if (!('kenh_nguon' in customer)) delete patch.kenh_nguon
    const truoc = customer.trang_thai_cham_soc
    const { error } = await supabase.from('customers').update(patch).eq('id', customer.id)
    setDangLuuTT(false)
    if (error) {
      setLoiTT(error.message.includes('SDT_TRUNG')
        ? 'Số điện thoại này đã thuộc về một khách hàng khác trong hệ thống.'
        : 'Không lưu được: ' + loiDeHieu(error))
      return
    }
    setMsg(''); setLoiTT(''); setNhacNgay(false)
    setCustomer((c) => ({ ...c, ...patch }))
    if ('sdt' in patch && patch.sdt !== customer.sdt) setCuocGoi(null)   // đổi số điện thoại → tải lại cuộc gọi
    setLuuXongTT('Đã lưu')
    setTimeout(() => setLuuXongTT(''), 1500)
    if (patch.trang_thai_cham_soc && patch.trang_thai_cham_soc !== truoc) {
      load()   // tải lại nhật ký (có dòng đổi trạng thái mới)
      // Vừa chuyển sang Chốt hợp đồng -> mở form tạo đơn dịch vụ ngay tại đây
      if (maTaoDon.includes(patch.trang_thai_cham_soc) && !maTaoDon.includes(truoc)) setDonMoi(true)
    }
    onChanged?.()
  }

  // Tải lỗi và chưa có gì để hiện → không biết là bao nhiêu, đừng ghi 0
  const chuaBietCS = !!loiTai.cs && interactions.length === 0
  const chuaBietNK = !!loiTai.nk && logs.length === 0
  const TABS = [
    { key: 'thong_tin', label: 'Thông tin' },
    { key: 'cham_soc', label: `Chăm sóc (${chuaTai ? '…' : chuaBietCS ? '?' : interactions.length})` },
    { key: 'cuoc_goi', label: dangTaiGoi ? 'Cuộc gọi (…)' : cuocGoi && !loiGoi ? `Cuộc gọi (${cuocGoi.length})` : 'Cuộc gọi' },
    { key: 'bao_gia', label: `Báo giá (${demBG ?? '?'})` },
    { key: 'nhat_ky', label: 'Nhật ký' },
  ]

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-navy-950/45 p-4">
      {hoiGoi && (
        <XacNhanGoi ten={customer.ten_khach} sdt={customer.sdt}
          onHuy={() => setHoiGoi(false)}
          onGoi={() => {
            setHoiGoi(false)
            if (!goiQuaCallio(customer.sdt)) window.location.href = `tel:${customer.sdt}`
          }} />
      )}
      <div className="relative grid h-full max-h-[920px] w-full max-w-6xl grid-cols-1 overflow-y-auto overflow-x-hidden rounded-2xl bg-white shadow-2xl sm:grid-cols-[280px_1fr] sm:overflow-hidden">
        <VachTaiNgam dang={!chuaTai && loading} />
        {/* Nút đóng: luôn ở góc phải trên của popup */}
        <button type="button" onClick={() => { if (roiHoSoDuoc()) onClose() }} title="Đóng"
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-ink-600 transition hover:bg-rose-100 hover:text-rose-600">
          <X size={20} />
        </button>

        {/* CỘT TRÁI — tóm tắt khách hàng */}
        <div className="flex flex-col overflow-y-auto border-r border-slate-100 bg-slate-50/60 p-5">
          <div className="flex items-start justify-between">
            <div className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-coral-100 font-display text-lg font-bold text-coral-600">
              {(customer.ten_khach || '?').trim().charAt(0).toUpperCase()}
            </div>
          </div>

          <p className="mt-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-ink-400">
            {customer.ma_khach}
            <Badge className={`normal-case ${classOf(PHAN_LOAI_OPTIONS, phanLoaiCua(customer))}`}>{labelOf(PHAN_LOAI_OPTIONS, phanLoaiCua(customer))}</Badge>
          </p>
          <h2 className="font-display text-lg font-bold leading-tight text-navy-900">{customer.ten_khach}</h2>

          <div className="mt-2 flex flex-col gap-1.5 text-sm">
            {customer.sdt && (
              <button type="button" title="Bấm để gọi cho khách"
                onClick={() => setHoiGoi(true)}
                className="inline-flex items-center gap-2 self-start rounded-lg border border-teal-200 bg-teal-50 py-1 pl-1 pr-2.5 font-semibold text-teal-700 transition hover:border-teal-300 hover:bg-teal-100">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-teal-500 text-white">
                  <Phone size={13} />
                </span>
                {customer.sdt}
              </button>
            )}
            {customer.link_fb && (
              <a href={customer.link_fb} target="_blank" rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-teal-500 hover:underline">
                <Link2 size={13} /> Facebook
              </a>
            )}
            {customer.link_shop && (
              <a href={customer.link_shop} target="_blank" rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-teal-500 hover:underline">
                <Store size={13} /> Link shop
              </a>
            )}
          </div>

          <div className="mt-3">
            {suaDuoc ? (
              <>
                {/* Bấm vào ô trạng thái ở bất kỳ tab nào → về ngay tab Thông tin (SRS CRM-03.1) */}
                <Select value={formTT.trang_thai_cham_soc} disabled={khoaTrangThai}
                  onMouseDown={() => setTab('thong_tin')} onFocus={() => setTab('thong_tin')}
                  onChange={(e) => chonTrangThai(e.target.value)}
                  className={`w-full py-1.5 text-sm ${khoaTrangThai ? 'cursor-not-allowed bg-slate-100 text-ink-600' : doiTrangThaiChoLuu ? 'border-amber-400! bg-amber-50' : ''}`}>
                  {!TRANG_THAI.some((o) => o.ma === formTT.trang_thai_cham_soc) && (
                    <option value={formTT.trang_thai_cham_soc}>{tenTrangThai(formTT.trang_thai_cham_soc)}</option>
                  )}
                  {TRANG_THAI.map((o) => {
                    const cam = camVeChuaLH && maChua.includes(o.ma)
                    return <option key={o.ma} value={o.ma} disabled={cam}>{o.ten}{cam ? ' (không chọn lại được)' : ''}</option>
                  })}
                </Select>
                {khoaTrangThai && (
                  <p className="mt-1 text-xs text-ink-400">
                    {lyDoKhoa}
                  </p>
                )}
                {doiTrangThaiChoLuu && (
                  <p className="mt-1 text-xs text-amber-700">
                    Chưa lưu — {dangChonBo ? 'chọn Lý do bỏ, nhập Ghi chú rồi ' : ''}bấm "Lưu thông tin" ở tab Thông tin.
                  </p>
                )}
              </>
            ) : (
              <Badge className={classTrangThai(customer.trang_thai_cham_soc)}>
                {tenTrangThai(customer.trang_thai_cham_soc)}
              </Badge>
            )}
          </div>

          <div className="mt-4 rounded-xl border border-slate-100 bg-white p-3">
            <p className="text-xs text-ink-400">Sale phụ trách</p>
            {chuaTai ? <O className="mt-1 h-4 w-28" /> : <p className="text-sm font-medium text-navy-900">{tenNguoi(customer.sale_id)}</p>}
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <StatTile label="Liên hệ gần nhất" value={customer.ngay_lien_he_gan_nhat || '—'} />
            <StatTile label="Lượt chăm sóc" value={chuaTai ? '…' : chuaBietCS ? '?' : interactions.length} />
            <StatTile label="Giá trị đơn" value={chuaTai ? '…' : loiTai.don && donHang.length === 0 ? '?' : formatVnd(tongGiaTriDon)} small />
          </div>

          <div className="mt-3 space-y-2 text-sm">
            <Field label="Ngày tạo" value={gioPhutGiay(customer.created_at)} />
          </div>

          {chung && !cuaMinh && (
            <div className="mt-3 rounded-xl bg-amber-50 px-3 py-2.5">
              <p className="text-xs text-amber-800">
                Data chung — hiện do <b>{tenNguoi(customer.sale_id)}</b> phụ trách
              </p>
              <Button onClick={nhanKhach} className="mt-2 w-full px-3 py-1.5 text-xs">
                <HandHeart size={14} /> Nhận khách
              </Button>
            </div>
          )}
          {msg && <p className="mt-2 text-sm text-rose-600">{msg}</p>}
        </div>

        {/* CỘT PHẢI — tab nội dung */}
        <div className="flex min-w-0 flex-col overflow-hidden">
          <div className="flex gap-1 border-b border-slate-100 pl-6 pr-14 pt-4">
            {TABS.map((t) => (
              <button key={t.key} onClick={() => setTab(t.key)}
                className={`-mb-px border-b-2 px-3 py-2 text-sm transition ${
                  tab === t.key ? 'border-coral-500 font-medium text-navy-900' : 'border-transparent text-ink-600 hover:text-navy-900'
                }`}>
                {t.label}
              </button>
            ))}
          </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {chuaTai ? <KhungDong soDong={5} onThuLai={load} /> : (
            <>
              <CanhBaoTaiThieu loi={loiTai.cs || loiTai.nk || loiTai.ns || loiTai.don} onTaiLai={() => { load(); setLamMoiBG((n) => n + 1) }} className="mb-4" />
              {tab === 'thong_tin' && (
                <TabThongTin customer={customer} suaDuoc={suaDuoc} formTT={formTT} setFormTT={setFormTT}
                  onLuu={luuThongTin} dangLuuTT={dangLuuTT} luuXongTT={luuXongTT} loiTT={loiTT}
                  nhacNgay={nhacNgay} coKenhNguon={'kenh_nguon' in customer} hienLyDoBo={dangChonBo}
                  currentProfile={currentProfile} profiles={profiles} roiHoSoDuoc={roiHoSoDuoc} />
              )}

              {tab === 'bao_gia' && (
                <div className="space-y-3">
                  {suaDuoc && (
                    <button type="button" onClick={() => setBaoGiaMo({})}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-coral-300 px-3 py-2 text-sm font-medium text-coral-600 hover:bg-coral-50">
                      <Plus size={15} /> Tạo báo giá mới
                    </button>
                  )}
                  <DanhSachBaoGia customerId={customer.id} currentProfile={currentProfile} lamMoi={lamMoiBG}
                    onDem={setDemBG} onMo={(b) => setBaoGiaMo(b)} />
                </div>
              )}

              {tab === 'cham_soc' && !chuaBietCS && (
                <DanhSachChamSoc interactions={interactions} tenNguoi={tenNguoi} onXoa={xoaTuongTac}
                  xoaDuoc={(it) => it.sale_id === currentProfile?.id || isAdmin || cuaTeam} />
              )}

              {tab === 'cuoc_goi' && (
                <NhatKyCuocGoi ds={cuocGoi || []} dangTai={dangTaiGoi || cuocGoi === null} loi={loiGoi}
                  onTaiLai={taiCuocGoi} customerId={customer.id} tenNguoi={tenNguoi} />
              )}

              {tab === 'nhat_ky' && !chuaBietNK && <TabNhatKy logs={logs} tenNguoi={tenNguoi} />}
            </>
          )}
        </div>

        {tab === 'cham_soc' && suaDuoc && (
          <AddInteraction customerId={customer.id} currentProfile={currentProfile}
            ngayHen={customer.ngay_cham_soc_tiep_theo}
            onAdded={(ngayMoi) => {
              if (ngayMoi !== undefined) {
                setCustomer({ ...customer, ngay_cham_soc_tiep_theo: ngayMoi })
                setFormTT((f) => ({ ...f, ngay_cham_soc_tiep_theo: ngayMoi }))   // để bấm Lưu thông tin không ghi đè lại ngày cũ
              }
              load(); onChanged?.()
            }} />
        )}
        </div>
      </div>

      {baoGiaMo && (
        <div className="fixed inset-0 z-50 flex bg-navy-950/50 p-4">
          <div className="flex w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <BaoGiaEditor khachCo={customer} baoGiaMo={baoGiaMo.id ? baoGiaMo : null} currentProfile={currentProfile}
              onSaved={() => setLamMoiBG((n) => n + 1)} onClose={() => setBaoGiaMo(null)} />
          </div>
        </div>
      )}

      {donMoi && (
        <OrderForm
          customer={customer}
          profiles={profiles}
          currentProfile={currentProfile}
          onClose={() => setDonMoi(false)}
          onSaved={() => { setDonMoi(false); load(); onChanged?.() }}
        />
      )}
    </div>
  )
}

function StatTile({ label, value, small }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-white px-1.5 py-2">
      <p className={`font-display font-bold text-navy-900 ${small ? 'text-xs' : 'text-sm'}`}>{value}</p>
      <p className="mt-0.5 text-[10px] leading-tight text-ink-400">{label}</p>
    </div>
  )
}

// Trang Báo cáo: bộ lọc + hiển thị. Toàn bộ số liệu tính trong lib/baoCao.js (tinhBaoCao, duLieuExcel).
import { layHet, loiDauTien } from '../lib/layHet'
import { useEffect, useMemo, useRef, useState } from 'react'
import { docNho, ghiNho } from '../lib/nhoTrang'
import { taiKhach } from '../lib/khoKhach'
import { Download, Users, Trophy, PhoneCall, Hourglass, MessageCircle, UserPlus, AlertTriangle } from 'lucide-react'
import { supabase } from '../supabaseClient'
import { layNhanSu } from '../lib/nhanSu'
import { Select, Input, CanhBaoTaiThieu } from './ui'
import { KhungBaoCao, VachTaiNgam } from './choTai'
import { useTrangThai } from '../lib/StatusContext'
import { homNayLocal } from '../lib/ngay'
import { SO_NGAY_GOI_LAI } from '../lib/nhacViec'
import { xuatBangXlsx } from '../lib/baoCaoXlsx'
import { laAdmin, laQuanLy, laSale, laMarketing } from '../lib/quyen'
import { tinhBaoCao, duLieuExcel, tb1, mauChu, hienPt2, locTheoPhanLoai } from '../lib/baoCao'
import { Thanh, Vong, TheKpi, BangMucTieuPhong } from './baoCao/PhanTuBaoCao'
import { BangHieuSuat, BangSoSanhPhong, BangChiTietPhong, MaTranChotDon } from './baoCao/BangChiSo'
import DanhGiaNvMoi from './baoCao/DanhGiaNvMoi'
import BaoCaoMarketing from './baoCao/BaoCaoMarketing'

// SRS.3: tài khoản Marketing chỉ có tab Báo cáo Marketing; Sale không có tab này (CRM-16.03, CRM-22.01)
const TABS = [
  { key: 'tong_quan', label: 'Tổng quan', anMkt: true },
  { key: 'muc_tieu', label: 'Báo cáo mục tiêu', anMkt: true },
  { key: 'danh_gia', label: 'Đánh giá NV mới', anMkt: true },
  { key: 'marketing', label: 'Báo cáo Marketing', anSale: true },
]

const MAU_HEX = {
  slate: '#94a3b8', orange: '#fb923c', amber: '#f59e0b', emerald: '#10b981', teal: '#14b8a6',
  violet: '#8b5cf6', rose: '#f43f5e', coral: '#ff7a00', sky: '#0ea5e9', navy: '#0a2463',
}

export default function BaoCaoPage({ currentProfile }) {
  const quanLy = laQuanLy(currentProfile)   // admin hoặc leader: có ô lọc Sale (leader chỉ thấy team mình)
  const mkt = laMarketing(currentProfile)
  const dsTab = TABS.filter((t) => !(mkt && t.anMkt) && !(laSale(currentProfile) && t.anSale))
  const { options: TRANG_THAI, statuses } = useTrangThai()
  const [tab, setTab] = useState(mkt ? 'marketing' : 'tong_quan')
  const [locPhanLoai, setLocPhanLoai] = useState('')   // Tổng quan: '' = tất cả, 'marketing', 'tu_tim' (CRM-20.01)
  const [ky, setKy] = useState('thang_nay')
  const [tu, setTu] = useState(homNayLocal())
  const [den, setDen] = useState(homNayLocal())
  const [locSale, setLocSale] = useState('')
  const [locPhong, setLocPhong] = useState('')
  // Dữ liệu lần trước mở trang (nếu có): hiện ngay, tải bản mới ở nền (lib/nhoTrang)
  const [nho] = useState(() => docNho('bao-cao', currentProfile.id))
  const daCoDuLieu = useRef(!!nho)
  const [loading, setLoading] = useState(!nho)
  const [taiNgam, setTaiNgam] = useState(false)   // đã có số liệu cũ, đang tải bản mới → vạch chạy trên đầu màn hình
  const [loiTai, setLoiTai] = useState(null)   // tải lỗi giữa chừng → số liệu báo cáo có thể thiếu
  const [customers, setCustomers] = useState(() => nho?.customers ?? [])
  const [profiles, setProfiles] = useState(() => nho?.profiles ?? [])
  const [cs, setCs] = useState(() => nho?.cs ?? [])          // lượt chăm sóc
  const [logs, setLogs] = useState(() => nho?.logs ?? [])      // nhật ký đổi trạng thái
  const [soMt, setSoMt] = useState(() => nho?.soMt ?? [])      // mục tiêu số
  const [chonMt, setChonMt] = useState(() => nho?.chonMt ?? [])  // khách chọn gọi lại

  async function load() {
    if (!daCoDuLieu.current) setLoading(true)   // đã có số liệu lần trước → tải ngầm, không nháy "Đang tải..."
    setLoiTai(null)
    setTaiNgam(true)
    const chiCuaMinh = laSale(currentProfile)
    const truyVanProfiles = layNhanSu()
    // Sale không xem trực tiếp được khách/nhật ký của đồng nghiệp: dùng hàm team_* (chỉ trả số liệu, không có tên/SĐT khách)
    // Quản trị / leader: khách lấy từ kho khách dùng chung (lib/khoKhach) — mở lại trang chỉ tải khách thay đổi
    // Sale: hàm team_khach không trả ngày hẹn → lấy riêng ngày hẹn khách của chính mình (để tính tỷ lệ chậm hẹn)
    const taiKhachSale = async () => {
      const [kq, hen] = await Promise.all([
        layHet(() => supabase.rpc('team_khach')),
        layHet(() => supabase.from('customers').select('id, ngay_cham_soc_tiep_theo').eq('sale_id', currentProfile.id).order('id')),
      ])
      if (kq.error || hen.error) return kq.error ? kq : hen
      const ngayHen = new Map((hen.data || []).map((x) => [x.id, x.ngay_cham_soc_tiep_theo]))
      return { ...kq, data: (kq.data || []).map((x) => ({ ...x, ngay_cham_soc_tiep_theo: ngayHen.get(x.id) ?? null })) }
    }
    const [a, b, c, d, e, f] = chiCuaMinh ? await Promise.all([
      taiKhachSale(),
      truyVanProfiles,
      layHet(() => supabase.rpc('team_interactions')),
      layHet(() => supabase.rpc('team_logs')),
      layHet(() => supabase.rpc('team_muc_tieu_so')),
      layHet(() => supabase.rpc('team_muc_tieu_ngay')),
    ]) : await Promise.all([
      taiKhach(currentProfile.id),
      truyVanProfiles,
      layHet(() => supabase.from('customer_interactions').select('customer_id, sale_id, ngay_thuc_hien, created_at').order('id')),
      layHet(() => supabase.from('customer_logs').select('customer_id, user_id, hanh_dong, chi_tiet, created_at')
        .eq('hanh_dong', 'Đổi trạng thái').order('created_at', { ascending: false }).order('id')),
      layHet(() => supabase.from('muc_tieu_so').select('user_id, ngay, loai, muc_tieu').order('user_id').order('ngay').order('loai')),
      layHet(() => supabase.from('muc_tieu_ngay').select('user_id, ngay, customer_id').order('user_id').order('ngay').order('customer_id')),
    ])
    const loi = loiDauTien(a, b, c, d, e, f)
    setLoiTai(loi)
    // Tải ngầm mà lỗi thì giữ số liệu đang hiện, chỉ báo lỗi
    if (!loi || !daCoDuLieu.current) {
      setCustomers(a.data || []); setProfiles(b.data || []); setCs(c.data || [])
      setLogs(d.data || []); setSoMt(e.data || []); setChonMt(f.data || [])
    }
    if (!loi) {
      daCoDuLieu.current = true
      ghiNho('bao-cao', currentProfile.id, { customers: a.data, profiles: b.data, cs: c.data, logs: d.data, soMt: e.data, chonMt: f.data })
    }
    setLoading(false)
    setTaiNgam(false)
  }
  // Marketing không dùng các tab cần dữ liệu này → không tải (tiết kiệm Egress)
  // oxlint-disable-next-line react-hooks/exhaustive-deps, react/set-state-in-effect -- chỉ tải 1 lần khi mở trang
  useEffect(() => { if (!mkt) load() }, [])

  // Phân loại khách: Tổng quan theo bộ lọc; Báo cáo mục tiêu luôn chỉ khách Tự tìm (SRS.3 CRM-21.01)
  const phanLoaiDung = tab === 'muc_tieu' ? 'tu_tim' : tab === 'tong_quan' ? locPhanLoai : ''
  const duLieuLoc = useMemo(() => locTheoPhanLoai({ customers, cs, logs, chonMt }, phanLoaiDung), [customers, cs, logs, chonMt, phanLoaiDung])

  // Toàn bộ số liệu tính lại mỗi khi dữ liệu hoặc bộ lọc đổi
  const bc = useMemo(() => tinhBaoCao({
    ...duLieuLoc, profiles, soMt, statuses, trangThai: TRANG_THAI,
    currentProfile, ky, tu, den, locSale, locPhong,
  }), [duLieuLoc, profiles, soMt, statuses, TRANG_THAI, currentProfile, ky, tu, den, locSale, locPhong])
  const { xemChuaChia, dsPhong, thanhVienLoc, maChua, khachKy, demTT, bangPhong, chiTiet, nhomPhong, tatCa, tenKy, hieuSuat, maTran, maTranMkt, khacTT, quanLyTQ } = bc
  const laAdminHan = laAdmin(currentProfile)

  // ===== Excel =====
  function taiExcel() {
    return xuatBangXlsx(duLieuExcel(tab, bc))
  }


  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <VachTaiNgam dang={!loading && taiNgam} />
      <div className="flex gap-1 border-b border-slate-200 bg-white px-8 pt-3">
        {dsTab.map((t) => (
          <button key={t.key} onClick={() => { setTab(t.key); if (t.key === 'muc_tieu' && ky === 'tat_ca') setKy('thang_nay') }}
            className={`-mb-px border-b-2 px-3 py-2.5 text-sm transition ${
              tab === t.key ? 'border-coral-500 font-medium text-navy-900' : 'border-transparent text-ink-600 hover:text-navy-900'
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'marketing' ? (
        <div className="flex-1 overflow-y-auto"><BaoCaoMarketing currentProfile={currentProfile} /></div>
      ) : tab === 'danh_gia' ? (
        <div className="flex-1 overflow-y-auto"><DanhGiaNvMoi currentProfile={currentProfile} /></div>
      ) : (
      <div className="flex-1 overflow-y-auto">
        <div className="mx-8 mt-6 flex flex-wrap items-end gap-3 rounded-2xl bg-white p-4 shadow-sm">
          <Select label="Kỳ báo cáo" value={ky} onChange={(e) => setKy(e.target.value)} className="w-44">
            {tab === 'tong_quan' && <option value="tat_ca">Tất cả thời gian</option>}
            <option value="hom_nay">Hôm nay</option>
            <option value="hom_qua">Hôm qua</option>
            <option value="7">7 ngày qua</option>
            <option value="thang_nay">Tháng này</option>
            <option value="tuy_chon">Chọn ngày...</option>
          </Select>
          {ky === 'tuy_chon' && (
            <>
              <Input label="Từ ngày" type="date" value={tu} onChange={(e) => setTu(e.target.value)} />
              <Input label="Đến ngày" type="date" value={den} onChange={(e) => setDen(e.target.value)} />
            </>
          )}
          {tab === 'tong_quan' && (
            <Select label="Phân loại" value={locPhanLoai} onChange={(e) => setLocPhanLoai(e.target.value)} className="w-44">
              <option value="">Tất cả</option>
              <option value="marketing">Marketing</option>
              <option value="tu_tim">Tự tìm</option>
            </Select>
          )}
          {(laAdminHan || (quanLy && dsPhong.length > 1)) && (
            <Select label="Phòng" value={locPhong} onChange={(e) => { setLocPhong(e.target.value); setLocSale('') }} className="w-44">
              <option value="">Tất cả phòng</option>
              {dsPhong.map((p) => <option key={p} value={p}>{p}</option>)}
            </Select>
          )}
          {quanLy && (
            <Select label="Sale" value={locSale} onChange={(e) => setLocSale(e.target.value)} className="w-64">
              <option value="">{locPhong ? `Tất cả sale phòng ${locPhong}` : 'Tất cả sale'}</option>
              {thanhVienLoc.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
            </Select>
          )}
          <button type="button" onClick={taiExcel} disabled={loading}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-ink-600 hover:border-coral-500 hover:text-coral-500">
            <Download size={15} /> Tải Excel
          </button>
        </div>

        {!loading && <CanhBaoTaiThieu loi={loiTai} onTaiLai={load} className="mx-8 mt-4" />}

        {loading ? (
          <KhungBaoCao />
        ) : (
          <div className="space-y-5 p-8">
            {/* ===== 1. Tổng quan ===== */}
            {tab === 'tong_quan' && (() => {
              const tong = khachKy.length
              // Khách chốt = nhóm G (nhận theo tên trạng thái, như các bảng chỉ số) — không dựa vào ô "Tính là đã ký"
              const soChot = hieuSuat.nhom.G || 0
              const soChua = khachKy.filter((c) => maChua.includes(c.trang_thai_cham_soc)).length
              const daLH = tong - soChua
              const pc = (x) => (tong ? x / tong : 0)
              return (
                <>
                  {/* Chỉ số chính */}
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <TheKpi lon tieuDe="Tổng khách hàng" so={tong.toLocaleString('vi-VN')} phu={tenKy} icon={Users} />
                    <TheKpi tieuDe="Chốt / KH liên hệ được" so={daLH > 0 ? hienPt2(soChot / daLH) : '—'} phu={`${soChot.toLocaleString('vi-VN')} chốt / ${daLH.toLocaleString('vi-VN')} khách liên hệ được`} tone="emerald" icon={Trophy} />
                    <TheKpi tieuDe="Đã liên hệ" so={daLH.toLocaleString('vi-VN')} phu={`${hienPt2(pc(daLH))} tổng số khách`} tone="sky" icon={PhoneCall} />
                    <TheKpi tieuDe="Chưa liên hệ" so={soChua.toLocaleString('vi-VN')} phu={soChua ? `${hienPt2(pc(soChua))} — cần gọi sớm` : 'Đã liên hệ hết'} tone="amber" icon={Hourglass} />
                  </div>

                  {/* Cơ cấu trạng thái */}
                  <section className="rounded-2xl bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h2 className="font-display text-base font-semibold text-navy-900">Cơ cấu khách theo trạng thái</h2>
                      <p className="text-xs text-ink-400">Trạng thái hiện tại · khách thêm trong kỳ · Tỷ lệ chốt = khách chốt ÷ khách liên hệ được (không ở Chưa liên hệ)</p>
                    </div>
                    <div className="mt-4 flex h-4 overflow-hidden rounded-full bg-slate-100">
                      {demTT.filter((b) => b.so > 0).map((b) => (
                        <div key={b.ma} style={{ width: `${pc(b.so) * 100}%`, backgroundColor: MAU_HEX[b.mau] || MAU_HEX.slate }} title={`${b.ten}: ${b.so}`} />
                      ))}
                    </div>
                    <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
                      {demTT.map((b) => {
                        const m = MAU_HEX[b.mau] || MAU_HEX.slate
                        return (
                          <div key={b.ma} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3" style={{ borderLeft: `4px solid ${m}` }}>
                            <p className="text-xs leading-snug text-ink-600">{b.ten}</p>
                            <p className="mt-1 flex items-baseline gap-2">
                              <span className="font-display text-2xl font-bold text-navy-900">{b.so.toLocaleString('vi-VN')}</span>
                              <span className="text-xs font-medium" style={{ color: m }}>{hienPt2(pc(b.so))}</span>
                            </p>
                          </div>
                        )
                      })}
                    </div>
                  </section>

                  {/* Hiệu suất, So sánh phòng: chỉ leader và quản trị (SRS CRM-06.3, CRM-07.1) */}
                  {quanLyTQ && <BangHieuSuat hs={hieuSuat} khacTT={khacTT} />}
                  {quanLyTQ && <BangSoSanhPhong bangPhong={bangPhong} tong={hieuSuat} />}

                  {!xemChuaChia && (
                  <section className="rounded-2xl bg-white p-5 shadow-sm">
                    <h2 className="mb-1 font-display text-base font-semibold text-navy-900">Chi tiết từng phòng — từng sale</h2>
                    <p className="mb-3 text-sm text-ink-400">Tổng khách = data mới chia/tìm trong kỳ mà chưa gọi (cột Chưa liên hệ) + khách sale đã liên hệ được trong kỳ, theo trạng thái hiện tại. Mỗi khách tính 1 lần. Tỷ lệ chốt = KH chốt / (KH hẹn đi đơn + KH chốt). Chậm hẹn = chăm sóc gần nhất sau ngày hẹn, hoặc đã quá ngày hẹn mà chưa chăm sóc lại (chỉ tính khách có ngày hẹn).</p>
                    <BangChiTietPhong chiTiet={chiTiet} />
                  </section>
                  )}

                  {/* Ma trận chốt đơn: chỉ leader và quản trị (SRS CRM-09.1). SRS.3 CRM-20.02: Tất cả = cả 2 bảng,
                      chọn 1 phân loại = chỉ bảng của phân loại đó */}
                  {quanLyTQ && maTran && locPhanLoai !== 'marketing' && <MaTranChotDon maTran={maTran} />}
                  {quanLyTQ && maTranMkt && locPhanLoai !== 'tu_tim' && (
                    <MaTranChotDon maTran={maTranMkt} tieuDe="Bảng ma trận KH theo nguồn Marketing - vùng miền" tenNguon="nguồn data MKT" />
                  )}
                </>
              )
            })()}

            {/* ===== 2. Báo cáo mục tiêu ===== */}
            {tab === 'muc_tieu' && (
              <>
                {/* Chỉ số tổng */}
                <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
                  <div className="col-span-2 flex items-center gap-4 rounded-2xl bg-navy-900 px-5 py-4 text-white shadow-sm md:col-span-3 xl:col-span-2">
                    <Vong pt={tatCa.ptTong} size={84} sang />
                    <div>
                      <p className="text-sm text-white/70">Hoàn thành mục tiêu</p>
                      <p className="mt-0.5 font-display text-3xl font-bold">{tatCa.ptTong == null ? '—' : hienPt2(tatCa.ptTong)}</p>
                      <p className="mt-0.5 text-xs text-white/60">{tatCa.sum.ht.toLocaleString('vi-VN')} / {tatCa.sum.mt.toLocaleString('vi-VN')} việc · {tenKy}</p>
                    </div>
                  </div>
                  <TheKpi tieuDe="KH liên hệ được" so={tatCa.sum.nghe.toLocaleString('vi-VN')} phu={`TB ${tb1(tatCa.n ? tatCa.sum.nghe / tatCa.n : 0)} / sale`} tone="sky" icon={PhoneCall} nho />
                  <TheKpi tieuDe="Lượt chăm sóc" so={tatCa.sum.luot.toLocaleString('vi-VN')} phu={`TB ${tb1(tatCa.n ? tatCa.sum.luot / tatCa.n : 0)} / sale`} tone="emerald" icon={MessageCircle} nho />
                  <TheKpi tieuDe="Data sale tìm kiếm" so={tatCa.sum.moi.toLocaleString('vi-VN')} phu={`TB ${tb1(tatCa.n ? tatCa.sum.moi / tatCa.n : 0)} / sale`} tone="violet" icon={UserPlus} nho />
                  <TheKpi tieuDe={`Tồn quá ${SO_NGAY_GOI_LAI} ngày`} so={tatCa.sum.ton.toLocaleString('vi-VN')} phu="khách cần gọi lại" tone="rose" icon={AlertTriangle} nho />
                </div>

                {/* So sánh các phòng */}
                {nhomPhong.length > 0 && (
                  <section className="rounded-2xl bg-white p-5 shadow-sm">
                    <h2 className="font-display text-base font-semibold text-navy-900">Hoàn thành mục tiêu theo phòng</h2>
                    <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                      {[...nhomPhong].sort((x, y) => (y.ptTong ?? -1) - (x.ptTong ?? -1)).map((g) => (
                        <div key={g.ten} className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-display font-semibold text-navy-900">Phòng {g.ten}</p>
                              <p className="text-xs text-ink-400">{g.n} sale · {g.sum.ht} / {g.sum.mt} việc</p>
                            </div>
                            <p className={`font-display text-2xl font-bold ${mauChu(g.ptTong)}`}>{g.ptTong == null ? '—' : hienPt2(g.ptTong)}</p>
                          </div>
                          <Thanh pt={g.ptTong} className="mt-3" />
                          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs text-ink-600">
                            <div><p className="font-display text-base font-bold text-navy-900">{tb1(g.sum.nghe / g.n)}</p>liên hệ được / sale</div>
                            <div><p className="font-display text-base font-bold text-navy-900">{tb1(g.sum.luot / g.n)}</p>chăm sóc / sale</div>
                            <div><p className={`font-display text-base font-bold ${g.sum.ton > 0 ? 'text-rose-500' : 'text-navy-900'}`}>{g.sum.ton}</p>khách tồn</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Bảng chi tiết */}
                <section className="rounded-2xl bg-white p-5 shadow-sm">
                  <h2 className="mb-1 font-display text-base font-semibold text-navy-900">Chi tiết từng phòng — từng sale</h2>
                  <p className="mb-3 text-xs text-ink-400">Mục tiêu = số KH liên hệ được sale tự đặt + số khách cần gọi lại sale đã chọn. KH liên hệ được = khách đổi từ Chưa liên hệ sang trạng thái khác. Lượt chăm sóc = số khách có cập nhật chăm sóc mới hoặc đổi trạng thái (trừ Chưa liên hệ → khác), mỗi khách tính 1 lần/ngày; ngày khách vừa đổi từ Chưa liên hệ thì chỉ tính KH liên hệ được.</p>
                  {nhomPhong.length === 0
                    ? <p className="py-6 text-center text-sm text-ink-400">{xemChuaChia ? 'Data chưa chia chưa thuộc sale nào nên chưa có mục tiêu.' : 'Chưa có sale nào.'}</p>
                    : <BangMucTieuPhong nhomPhong={nhomPhong} tatCa={tatCa} soNgay={SO_NGAY_GOI_LAI} tb1={tb1} />}
                </section>
              </>
            )}
          </div>
        )}
      </div>
      )}
    </div>
  )
}

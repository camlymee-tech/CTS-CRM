import { loiDauTien } from '../lib/layHet'
import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { docNho, ghiNho } from '../lib/nhoTrang'
import { taiKhach, xepTheoNgayHen } from '../lib/khoKhach'
import { laySan } from '../lib/taiSan'
import { Phone, CalendarCheck, CircleCheck, BarChart3 } from 'lucide-react'
import { supabase } from '../supabaseClient'
import { layNhanSu } from '../lib/nhanSu'
import { laAdmin, laQuanLy, nhanSuXemDuoc, locNhanSu, phongCuaNguoi } from '../lib/quyen'
import { Select, Badge, CanhBaoTaiThieu } from './ui'
import { KhungChecklist, VachTaiNgam } from './choTai'
import CustomerDetail from './CustomerDetail'
import OrderForm from './OrderForm'
import BaoCaoAdsModal from './BaoCaoAdsModal'
import MucTieuNgay from './MucTieuNgay'
import { useTrangThai } from '../lib/StatusContext'
import { homNayLocal, dinhDangNgay } from '../lib/ngay'
import { moTaHanBaoCao, CHU_KY_BAO_CAO } from '../lib/baoCaoAds'
import { tinhNhacViec, tinhCanGoiLai, tinhFollowUpHomNay, SO_NGAY_GOI_LAI, taiDuLieuNhacViec, demViecCan } from '../lib/nhacViec'

export default function ChecklistPage({ currentProfile, onDoiViec }) {
  const { tenTrangThai, classTrangThai, maDaChot, statuses } = useTrangThai()
  // Dữ liệu lần trước mở trang (nếu có): hiện ngay, tải bản mới ở nền (lib/nhoTrang)
  const [nho] = useState(() => docNho('checklist', currentProfile.id))
  const daCoDuLieu = useRef(!!nho)
  const [customers, setCustomers] = useState(() => nho?.customers ?? [])
  const [profiles, setProfiles] = useState(() => nho?.profiles ?? [])
  const [loading, setLoading] = useState(!nho)
  const [taiNgam, setTaiNgam] = useState(0)   // số lượt đang tải (kể cả tải ngầm) → vạch chạy trên đầu màn hình
  const [loiTai, setLoiTai] = useState(null)   // tải lỗi giữa chừng → danh sách việc có thể thiếu
  const [filterSale, setFilterSale] = useState('')
  const [filterPhong, setFilterPhong] = useState('')   // chỉ admin: lọc theo phòng ban
  const [xemKhach, setXemKhach] = useState(null)
  const [hopDong, setHopDong] = useState(() => nho?.hopDong ?? [])
  const [don, setDon] = useState(() => nho?.don ?? [])
  const [itemsDon, setItemsDon] = useState(() => nho?.itemsDon ?? [])
  const [baoCao, setBaoCao] = useState(() => nho?.baoCao ?? [])
  const [logsDoiTT, setLogsDoiTT] = useState(() => nho?.logsDoiTT ?? [])
  const [statusesDb, setStatusesDb] = useState(() => nho?.statusesDb ?? [])   // trạng thái đọc thẳng từ database (để đếm số việc cho menu)
  const [ghiBaoCao, setGhiBaoCao] = useState(null)   // dòng nhắc báo cáo ADS đang mở cửa sổ ghi nhận
  const [taiKy, setTaiKy] = useState(null)   // { khach, muc } đang mở form tái ký

  const isAdmin = laQuanLy(currentProfile)   // admin hoặc leader: xem được nhiều người
  const homNay = homNayLocal()

  // oxlint-disable-next-line react-hooks/exhaustive-deps, react/set-state-in-effect -- chỉ tải 1 lần khi mở trang
  useEffect(() => { load() }, [])

  async function load() {
    // Đã có dữ liệu (lần trước mở trang, hoặc tải lại sau khi lưu) → tải ngầm, trang vẫn hiện, không nháy "Đang tải..."
    if (!daCoDuLieu.current) setLoading(true)
    setLoiTai(null)
    setTaiNgam((n) => n + 1)
    const [kqKhach, kqNhanSu, du] = await Promise.all([
      laySan('khach', currentProfile.id, () => taiKhach(currentProfile.id)).then((kq) => ({ ...kq, data: kq.data && xepTheoNgayHen(kq.data) })),   // kho khách dùng chung: lần sau chỉ tải khách thay đổi
      layNhanSu(),
      laySan('nhac-viec', currentProfile.id, () => taiDuLieuNhacViec(supabase)),   // hợp đồng, đơn, báo cáo ADS, nhật ký đổi trạng thái — đủ dòng
    ])
    const loi = loiDauTien(kqKhach, kqNhanSu, du)
    setLoiTai(loi)
    // Tải ngầm mà lỗi thì giữ dữ liệu đang hiện, chỉ báo lỗi
    if (!loi || !daCoDuLieu.current) {
      setCustomers(kqKhach.data || []); setProfiles(kqNhanSu.data || [])
      setHopDong(du.hopDong); setDon(du.don); setItemsDon(du.items); setBaoCao(du.baoCao); setLogsDoiTT(du.logs)
      setStatusesDb(du.statuses)
    }
    if (!loi) {
      daCoDuLieu.current = true
      ghiNho('checklist', currentProfile.id, {
        customers: kqKhach.data, profiles: kqNhanSu.data, hopDong: du.hopDong, don: du.don, itemsDon: du.items,
        baoCao: du.baoCao, logsDoiTT: du.logs, statusesDb: du.statuses,
      })
    }
    setLoading(false)
    setTaiNgam((n) => n - 1)
  }

  // Đưa số việc cần nhắc cho huy hiệu ở menu, tính từ dữ liệu vừa tải (App khỏi tải lại lần nữa).
  // Chờ có hồ sơ người dùng: lúc mới đăng nhập trang này có thể mở trước khi hồ sơ tải xong.
  useEffect(() => {
    if (loading || !currentProfile?.id) return
    onDoiViec?.(demViecCan({
      khach: customers, hopDong, don, items: itemsDon, baoCao, statuses: statusesDb, logs: logsDoiTT, profiles,
      isAdmin: laAdmin(currentProfile), userId: currentProfile.id, me: currentProfile,
    }))
  }, [loading, currentProfile, customers, hopDong, don, itemsDon, baoCao, statusesDb, logsDoiTT, profiles, onDoiViec])

  const uids = useMemo(() => nhanSuXemDuoc(currentProfile, profiles), [currentProfile, profiles])
  const dsPhong = useMemo(() => [...new Set(profiles.filter((p) => !laAdmin(p) && p.phong_ban).map((p) => p.phong_ban))].sort((a, b) => a.localeCompare(b, 'vi')), [profiles])
  const idsPhong = useMemo(() => new Set(profiles.filter((p) => p.phong_ban === filterPhong).map((p) => p.id)), [profiles, filterPhong])
  // Khớp bộ lọc phòng + sale đang chọn
  const khopLoc = useCallback((saleId) => (!filterSale || saleId === filterSale) && (!filterPhong || idsPhong.has(saleId)), [filterSale, filterPhong, idsPhong])
  const tenSale = (id) => profiles.find((p) => p.id === id)?.full_name || 'Chưa gán'

  // Follow-up đến hạn: ngày dự kiến liên hệ lại là hôm nay, bỏ qua khách đã chốt/đang triển khai/hoàn thành.
  // Xếp: hẹn đi đơn → đã gửi báo giá → đã kết bạn zalo → tiềm năng chưa kết bạn zalo → còn lại
  const dungHomNay = useMemo(() => tinhFollowUpHomNay({
    khach: customers, maDaChot, statuses, isAdmin: uids === null, userId: currentProfile?.id, uids, homNay,
  }).filter((c) => khopLoc(c.sale_id)),
  [customers, homNay, uids, currentProfile?.id, khopLoc, maDaChot, statuses])

  // Cảnh báo quá hạn: trạng thái đã gửi báo giá / hẹn đi đơn mà 7 ngày chưa liên hệ lại, chưa đổi trạng thái
  const canGoiLai = useMemo(() => tinhCanGoiLai({
    khach: customers, logs: logsDoiTT, statuses, isAdmin: uids === null, userId: currentProfile?.id, uids, homNay,
  }).filter((r) => khopLoc(r.saleId)),
  [customers, logsDoiTT, statuses, uids, currentProfile?.id, khopLoc, homNay])

  // Việc cần nhắc: tái ký hợp đồng ADS + báo cáo chỉ số ADS (sale chỉ thấy của mình, admin thấy cả team)
  const { nhacBaoCao } = useMemo(() => {
    const r = tinhNhacViec({ khach: customers, hopDong, don, items: itemsDon, baoCao, isAdmin: uids === null, userId: currentProfile?.id, uids })
    const loc = (ds) => ds.filter((x) => khopLoc(x.saleId))
    return { nhacBaoCao: loc(r.baoCaoAds) }
  }, [customers, hopDong, don, itemsDon, baoCao, uids, currentProfile?.id, khopLoc])

  return (
    <div className="flex-1 overflow-y-auto">
      <VachTaiNgam dang={!loading && taiNgam > 0} />
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-8 py-5">
        <div>
          <h1 className="font-display text-xl font-bold text-navy-900">Checklist hôm nay</h1>
          <p className="text-sm text-ink-600">
            {new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' })}
            {' · '}{uids === null ? 'toàn công ty' : isAdmin ? `team ${phongCuaNguoi(currentProfile).join(', ')}` : 'khách của bạn'}
          </p>
        </div>
        {isAdmin && (
          <div className="flex items-center gap-2">
            {uids === null && (
              <Select value={filterPhong} onChange={(e) => { setFilterPhong(e.target.value); setFilterSale('') }} className="w-44">
                <option value="">Tất cả phòng</option>
                {dsPhong.map((pb) => <option key={pb} value={pb}>Phòng {pb}</option>)}
              </Select>
            )}
            <Select value={filterSale} onChange={(e) => setFilterSale(e.target.value)} className="w-48">
              <option value="">{filterPhong ? `Tất cả sale phòng ${filterPhong}` : 'Tất cả sale'}</option>
              {locNhanSu(currentProfile, profiles).filter((p) => !laAdmin(p) && (!filterPhong || p.phong_ban === filterPhong)).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
            </Select>
          </div>
        )}
      </header>

      {!loading && <CanhBaoTaiThieu loi={loiTai} onTaiLai={load} className="mx-8 mt-4" />}

      {loading ? (
        <KhungChecklist />
      ) : (
        <div className="space-y-4 p-8">
          <MucTieuNgay currentProfile={currentProfile} customers={customers} onMoKhach={setXemKhach} phong={filterPhong} />

          {/* Cảnh báo quá hạn: ngay sau khối "Đặt / chỉnh mục tiêu cho sale" (SRS CRM-10.1) */}
          {canGoiLai.length > 0 && (
            <CanhBaoQuaHan ds={canGoiLai} tenSale={tenSale} onOpen={setXemKhach}
              tenTrangThai={tenTrangThai} classTrangThai={classTrangThai} />
          )}

          {nhacBaoCao.length > 0 && (
            <NhacBaoCaoAds ds={nhacBaoCao} tenSale={tenSale} onMoKhach={setXemKhach} onGhi={(r) => setGhiBaoCao(r)} />
          )}

          {dungHomNay.length > 0 ? (
            <Nhom
              icon={CalendarCheck} mau="coral"
              tieuDe={`Follow-up đến hạn (${dungHomNay.length})`}
              moTa="Đến ngày dự kiến liên hệ lại"
              ds={dungHomNay} homNay={homNay} tenSale={tenSale} onOpen={setXemKhach}
              tenTrangThai={tenTrangThai} classTrangThai={classTrangThai}
            />
          ) : (
            <div className="rounded-2xl bg-white p-6 text-center shadow-sm">
              <CircleCheck size={32} className="mx-auto text-emerald-500" />
              <p className="mt-2 font-display font-semibold text-navy-900">Không có khách đến hạn follow-up hôm nay</p>
              <p className="mt-1 text-sm text-ink-600">Nhớ đặt ngày chăm sóc tiếp theo khi ghi trao đổi để không bỏ sót khách.</p>
            </div>
          )}
        </div>
      )}

      {ghiBaoCao && (
        <BaoCaoAdsModal
          hd={ghiBaoCao.hd}
          khach={ghiBaoCao.khach}
          lanThu={ghiBaoCao.lanThu}
          currentProfile={currentProfile}
          onClose={() => setGhiBaoCao(null)}
          onSaved={() => { setGhiBaoCao(null); load() }}
        />
      )}

      {taiKy && (
        <OrderForm
          customer={taiKy.khach}
          profiles={profiles}
          currentProfile={currentProfile}
          loaiBanDau="tai_ky"
          taiKyHopDongId={taiKy.hd.id}
          saoChepTuDonId={taiKy.donGanNhat?.id}
          onClose={() => setTaiKy(null)}
          onSaved={() => { setTaiKy(null); load() }}
        />
      )}

      {xemKhach && (
        <CustomerDetail
          customer={xemKhach}
          currentProfile={currentProfile}
          onClose={() => setXemKhach(null)}
          onChanged={load}
        />
      )}
    </div>
  )
}

// Cảnh báo quá hạn (trước gọi là "Khách cần gọi lại"): trạng thái báo giá / hẹn đi đơn, đã nhiều ngày chưa liên hệ lại
function CanhBaoQuaHan({ ds, tenSale, onOpen, tenTrangThai, classTrangThai }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Phone size={18} className="text-rose-500" />
        <h2 className="font-display font-semibold text-navy-900">Cảnh báo quá hạn ({ds.length})</h2>
        <span className="text-xs text-ink-400">· đang ở trạng thái đã gửi báo giá / hẹn đi đơn mà {SO_NGAY_GOI_LAI} ngày chưa liên hệ lại hoặc đổi trạng thái</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-slate-100 text-left text-sm font-semibold text-navy-900">
              <th className="border border-slate-200 px-4 py-2.5">Khách hàng</th>
              <th className="border border-slate-200 px-4 py-2.5">Điện thoại</th>
              <th className="border border-slate-200 px-4 py-2.5">Trạng thái</th>
              <th className="border border-slate-200 px-4 py-2.5">Chưa liên hệ</th>
              <th className="border border-slate-200 px-4 py-2.5">Sale</th>
              <th className="border border-slate-200 px-4 py-2.5"></th>
            </tr>
          </thead>
          <tbody>
            {ds.map((r) => (
              <tr key={r.khach.id} className="cursor-pointer hover:bg-slate-50" onClick={() => onOpen(r.khach)}>
                <td className="border border-slate-200 px-4 py-2.5">
                  <p className="font-medium text-navy-900">{r.khach.ten_khach}</p>
                  <p className="text-xs text-ink-400">{r.khach.ma_khach}</p>
                </td>
                <td className="border border-slate-200 px-4 py-2.5 text-ink-600">{r.khach.sdt || '—'}</td>
                <td className="border border-slate-200 px-4 py-2.5">
                  <Badge className={classTrangThai(r.khach.trang_thai_cham_soc)}>{tenTrangThai(r.khach.trang_thai_cham_soc)}</Badge>
                </td>
                <td className="border border-slate-200 px-4 py-2.5">
                  <Badge className="bg-rose-100 text-rose-600">{r.soNgay} ngày</Badge>
                  <p className="mt-0.5 text-xs text-ink-400">từ {dinhDangNgay(r.moc)}</p>
                </td>
                <td className="border border-slate-200 px-4 py-2.5 text-ink-600">{tenSale(r.saleId)}</td>
                <td className="whitespace-nowrap border border-slate-200 px-4 py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                  <a href={r.khach.sdt ? `tel:${r.khach.sdt}` : undefined}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                      r.khach.sdt ? 'bg-teal-50 text-teal-600 hover:bg-teal-100' : 'text-ink-400'}`}>
                    <Phone size={13} /> Gọi
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-ink-400">Khách sẽ biến mất khỏi danh sách khi bạn ghi trao đổi mới hoặc đổi trạng thái.</p>
    </div>
  )
}

// Nhắc báo cáo chỉ số ADS cho khách (cứ 2 tuần 1 lần sau khi ký hợp đồng)
function NhacBaoCaoAds({ ds, tenSale, onMoKhach, onGhi }) {
  const mau = {
    qua_han: 'bg-rose-100 text-rose-600',
    hom_nay: 'bg-coral-50 text-coral-600',
    sap_toi: 'bg-amber-100 text-amber-700',
  }
  const soTre = ds.filter((r) => r.muc === 'qua_han').length
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <BarChart3 size={18} className={soTre > 0 ? 'text-rose-500' : 'text-violet-600'} />
        <h2 className="font-display font-semibold text-navy-900">Nhắc báo cáo chỉ số ADS ({ds.length})</h2>
        <span className="text-xs text-ink-400">· cứ {CHU_KY_BAO_CAO} ngày (2 tuần) báo cáo chỉ số cho khách 1 lần</span>
      </div>

      <div className="space-y-2">
        {ds.map((r) => (
          <div key={r.hd.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-100 px-4 py-3">
            <div className="min-w-0 flex-1 cursor-pointer" onClick={() => onMoKhach(r.khach)}>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium text-navy-900">{r.khach.ten_khach}</p>
                <span className="text-xs text-ink-400">{r.khach.ma_khach}</span>
                <Badge className={mau[r.muc]}>{moTaHanBaoCao(r.conLai)}</Badge>
                <Badge className="bg-violet-100 text-violet-700">Báo cáo lần {r.lanThu}</Badge>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-600">
                <span>{r.hd.so_hop_dong}</span>
                {r.hd.ten_goi && <><span className="text-ink-400">·</span><span>{r.hd.ten_goi}</span></>}
                <span className="text-ink-400">·</span>
                <span>Hạn báo cáo <b className="text-navy-900">{dinhDangNgay(r.ngayDenHan)}</b></span>
                <span className="text-ink-400">·</span>
                <span>{r.lanCuoi ? `Lần gần nhất ${dinhDangNgay(r.lanCuoi)}` : 'Chưa báo cáo lần nào'}</span>
                <span className="text-ink-400">·</span>
                <span>{tenSale(r.saleId)}</span>
              </div>
            </div>

            <div className="flex flex-none items-center gap-2">
              <a href={r.khach.sdt ? `tel:${r.khach.sdt}` : undefined}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                  r.khach.sdt ? 'bg-teal-50 text-teal-600 hover:bg-teal-100' : 'text-ink-400'
                }`}>
                <Phone size={13} /> Gọi
              </a>
              <button type="button" onClick={() => onGhi(r)}
                className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-700">
                <CircleCheck size={13} /> Đã báo cáo
              </button>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-ink-400">
        Bấm "Đã báo cáo" sau khi gửi chỉ số cho khách — nhắc biến mất và tự hẹn lần kế tiếp sau 2 tuần. Chỉ nhắc trong thời gian hợp đồng còn hiệu lực.
      </p>
    </div>
  )
}

function Nhom({ icon: Icon, mau, tieuDe, moTa, ds, homNay, tenSale, onOpen, tenTrangThai, classTrangThai }) {
  const mauSac = {
    rose: 'text-rose-500',
    coral: 'text-coral-500',
    slate: 'text-ink-400',
  }
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <Icon size={18} className={mauSac[mau]} />
        <h2 className="font-display font-semibold text-navy-900">{tieuDe}</h2>
        <span className="text-xs text-ink-400">· {moTa}</span>
      </div>

      <div className="space-y-2">
        {ds.map((c) => {
          const treNgay = Math.floor((new Date(homNay) - new Date(c.ngay_cham_soc_tiep_theo)) / 86400000)
          return (
            <div key={c.id}
              onClick={() => onOpen(c)}
              className="flex cursor-pointer items-center gap-4 rounded-xl border border-slate-100 px-4 py-3 transition hover:border-coral-500/40 hover:bg-slate-50">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-medium text-navy-900">{c.ten_khach}</p>
                  <span className="text-xs text-ink-400">{c.ma_khach}</span>
                  {treNgay > 0 && (
                    <Badge className="bg-rose-100 text-rose-600">Trễ {treNgay} ngày</Badge>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-600">
                  <span>{c.sdt || 'Chưa có SĐT'}</span>
                  <span className="text-ink-400">·</span>
                  <span>{tenSale(c.sale_id)}</span>
                </div>
              </div>

              <Badge className={classTrangThai(c.trang_thai_cham_soc)}>
                {tenTrangThai(c.trang_thai_cham_soc)}
              </Badge>

              <span className="w-24 flex-none text-right text-xs text-ink-600">
                {c.ngay_cham_soc_tiep_theo}
              </span>

              <a href={c.sdt ? `tel:${c.sdt}` : undefined}
                onClick={(e) => e.stopPropagation()}
                className={`flex-none inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                  c.sdt ? 'bg-teal-50 text-teal-600 hover:bg-teal-100' : 'text-ink-400'
                }`}>
                <Phone size={13} /> Gọi
              </a>
            </div>
          )
        })}
      </div>
    </div>
  )
}

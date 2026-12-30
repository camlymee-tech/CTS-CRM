// Tab "Báo cáo Marketing" của trang Báo cáo (SRS.3 CRM-22, CRM-23.01). Chỉ Quản trị, Marketing, Leader.
// Số liệu: hàm DB bao_cao_marketing (migration 59, đã gom nhóm, theo quyền) → tính ở lib/baoCaoMarketing.js.
import { useEffect, useMemo, useState } from 'react'
import { Download, Users, Hourglass, PhoneCall, Trophy, XCircle, Timer } from 'lucide-react'
import { supabase } from '../../supabaseClient'
import { layNhanSu } from '../../lib/nhanSu'
import { loiDeHieu } from '../../lib/loi'
import { homNayLocal } from '../../lib/ngay'
import { useTrangThai } from '../../lib/StatusContext'
import { xuatBangXlsx } from '../../lib/baoCaoXlsx'
import { hienPt2 } from '../../lib/baoCao'
import { KY_MKT, khoangKyMkt, tenKyMkt, tinhBaoCaoMkt, hienThoiGian, duLieuExcelMkt } from '../../lib/baoCaoMarketing'
import { Select, Input } from '../ui'
import { KhungBaoCao } from '../choTai'
import { TheKpi } from './PhanTuBaoCao'
import { MaTranChotDon } from './BangChiSo'

const so = (n) => Number(n || 0).toLocaleString('vi-VN')
const pt = (v) => (v == null ? '—' : hienPt2(v))
const canChay59 = (e) => /bao_cao_marketing|PGRST202/.test(`${e?.message} ${e?.code}`)

const COT = [
  'Tổng khách MKT', 'KH chờ tiếp nhận', 'KH đã tiếp nhận', 'KH hẹn đi đơn', 'KH chốt', 'KH bỏ',
  'Thời gian xử lý data trung bình', 'Số lần thu hồi KH', 'Tỷ lệ chuyển đổi', 'Tỷ lệ bỏ',
]
const oBang = 'border border-slate-200 px-3 py-2'
const giaTri = (o) => [so(o.tong), so(o.cho), so(o.daNhan), so(o.hen), so(o.chot), so(o.bo), hienThoiGian(o.tg), so(o.thuHoi), pt(o.chuyenDoi), pt(o.tyLeBo)]

function BangMkt({ cotDau, dong, tong, tenTong }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1100px] border-collapse text-sm">
        <thead>
          <tr className="bg-navy-900 text-white">
            <th className={`${oBang} text-left`}>{cotDau}</th>
            {COT.map((c) => <th key={c} className={`${oBang} text-center font-semibold leading-tight`}>{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {dong.map((d) => (
            <tr key={d.id || d.ten} className="bg-white hover:bg-slate-50">
              <td className={`${oBang} font-medium text-navy-900`}>{d.ten}</td>
              {giaTri(d).map((v, i) => <td key={COT[i]} className={`${oBang} text-center`}>{v}</td>)}
            </tr>
          ))}
          <tr className="bg-slate-100 font-bold text-navy-900">
            <td className={oBang}>{tenTong}</td>
            {giaTri(tong).map((v, i) => <td key={COT[i]} className={`${oBang} text-center`}>{v}</td>)}
          </tr>
        </tbody>
      </table>
    </div>
  )
}

export default function BaoCaoMarketing({ currentProfile }) {
  const { statuses } = useTrangThai()
  const [ky, setKy] = useState('hom_nay')
  const [tu, setTu] = useState(homNayLocal())
  const [den, setDen] = useState(homNayLocal())
  const [locPhong, setLocPhong] = useState('')
  const [locSale, setLocSale] = useState('')
  const [profiles, setProfiles] = useState([])
  const [dsPhongBan, setDsPhongBan] = useState([])
  const [duLieu, setDuLieu] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loi, setLoi] = useState('')

  const [tuNgay, denNgay] = khoangKyMkt(ky, tu, den)

  // Nhân sự + danh sách phòng: tải 1 lần
  useEffect(() => {
    let huy = false
    Promise.all([layNhanSu(), supabase.from('phong_ban').select('ten').order('ten')]).then(([a, b]) => {
      if (huy) return
      if (a.error || b.error) { setLoi(loiDeHieu(a.error || b.error)); return }
      setProfiles(a.data || [])
      setDsPhongBan((b.data || []).map((x) => x.ten))
    })
    return () => { huy = true }
  }, [])

  // Số liệu: tải lại khi đổi kỳ (phòng / sale lọc ngay trên trình duyệt)
  useEffect(() => {
    let huy = false
    // oxlint-disable-next-line react/set-state-in-effect -- báo đang tải khi đổi kỳ
    setLoading(true)
    supabase.rpc('bao_cao_marketing', { p_tu: tuNgay, p_den: denNgay }).then(({ data, error }) => {
      if (huy) return
      if (error) {
        setLoi(canChay59(error) ? 'Cần chạy file SQL migration_59_bao_cao_marketing.sql để dùng báo cáo này.' : loiDeHieu(error))
        setDuLieu(null)
      } else {
        setLoi('')
        setDuLieu({ nhom: data?.nhom || [], thuHoi: data?.thu_hoi || [], cuoiKy: data?.cuoi_ky })
      }
      setLoading(false)
    })
    return () => { huy = true }
  }, [tuNgay, denNgay])

  const bc = useMemo(() => tinhBaoCaoMkt({ duLieu, profiles, dsPhongBan, statuses, currentProfile, locPhong, locSale }),
    [duLieu, profiles, dsPhongBan, statuses, currentProfile, locPhong, locSale])
  const { tong, nguon, bangPhong, chiTiet, maTran, dsPhong, dsSaleChon } = bc
  const tenKy = tenKyMkt(ky, tuNgay, denNgay)
  const tenLoc = locSale ? (dsSaleChon.find((p) => p.id === locSale)?.full_name || '') : locPhong ? `Phòng ${locPhong}` : 'Tất cả phòng'
  const phanTram = (x) => `${pt(tong.tong ? x / tong.tong : null)} tổng khách MKT`

  return (
    <div>
      <div className="mx-8 mt-6 flex flex-wrap items-end gap-3 rounded-2xl bg-white p-4 shadow-sm">
        <Select label="Ngày tạo data" value={ky} onChange={(e) => setKy(e.target.value)} className="w-52">
          {KY_MKT.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
        {ky === 'tuy_chon' && (
          <>
            <Input label="Từ ngày" type="date" value={tu} onChange={(e) => setTu(e.target.value)} />
            <Input label="Đến ngày" type="date" value={den} onChange={(e) => setDen(e.target.value)} />
          </>
        )}
        <Select label="Phòng ban" value={locPhong} onChange={(e) => { setLocPhong(e.target.value); setLocSale('') }} className="w-48">
          <option value="">Tất cả phòng</option>
          {dsPhong.map((p) => <option key={p} value={p}>{p}</option>)}
        </Select>
        <Select label="Sale" value={locSale} onChange={(e) => setLocSale(e.target.value)} className="w-64">
          <option value="">{locPhong ? `Tất cả sale phòng ${locPhong}` : 'Tất cả sale'}</option>
          {dsSaleChon.map((p) => <option key={p.id} value={p.id}>{p.full_name || p.email}{p.active === false ? ' (đã khoá)' : ''}</option>)}
        </Select>
        <button type="button" disabled={loading || !duLieu}
          onClick={() => xuatBangXlsx(duLieuExcelMkt(bc, `Ngày tạo data: ${tenKy} · ${tenLoc}`, `bao-cao-marketing-${tuNgay || 'tat-ca'}.xlsx`))}
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-ink-600 hover:border-coral-500 hover:text-coral-500 disabled:opacity-50">
          <Download size={15} /> Tải Excel
        </button>
      </div>

      {loi && <p className="mx-8 mt-4 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{loi}</p>}

      {loading ? (
        <KhungBaoCao soThe={6} />
      ) : duLieu && (
        <div className="space-y-5 p-8">
          <p className="text-sm text-ink-600">
            Khách Marketing <b>tạo</b> trong kỳ: {tenKy} · {tenLoc}. Trạng thái tính tại cuối kỳ (kỳ đang chạy: tại lúc xem).
          </p>

          {/* Thống kê tổng quan (CRM-22.03) */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 xl:grid-cols-6">
            <TheKpi tieuDe="Tổng KH MKT" so={so(tong.tong)} phu={tenKy} tone="sky" icon={Users} nho />
            <TheKpi tieuDe="KH chờ tiếp nhận" so={so(tong.cho)} phu={phanTram(tong.cho)} tone="amber" icon={Hourglass} nho />
            <TheKpi tieuDe="KH đã tiếp nhận" so={so(tong.daNhan)} phu={phanTram(tong.daNhan)} tone="violet" icon={PhoneCall} nho />
            <TheKpi tieuDe="KH chốt" so={so(tong.chot)} phu={phanTram(tong.chot)} tone="emerald" icon={Trophy} nho />
            <TheKpi tieuDe="KH bỏ" so={so(tong.bo)} phu={phanTram(tong.bo)} tone="rose" icon={XCircle} nho />
            <TheKpi tieuDe="Thời gian xử lý data TB" so={hienThoiGian(tong.tg)} phu={tong.soGiay ? `Tính trên ${so(tong.soGiay)} khách đã tiếp nhận` : 'Chưa có khách được tiếp nhận'} tone="sky" icon={Timer} nho />
          </div>

          {/* Nguồn khách hàng (CRM-22.05) */}
          <section className="rounded-2xl bg-white p-5 shadow-sm">
            <h2 className="font-display text-base font-semibold text-navy-900">Nguồn khách hàng</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              {nguon.map((n) => (
                <div key={n.value} className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
                  <p className="text-sm text-ink-600">{n.label}</p>
                  <p className="mt-1 flex items-baseline gap-2">
                    <span className="font-display text-2xl font-bold text-navy-900">{so(n.so)}</span>
                    <span className="text-xs font-medium text-coral-600">{pt(n.tyLe)}</span>
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* So sánh các phòng (CRM-22.06) */}
          <section className="rounded-2xl bg-white p-5 shadow-sm">
            <h2 className="mb-1 font-display text-base font-semibold text-navy-900">So sánh các phòng</h2>
            <p className="mb-3 text-xs text-ink-400">
              Khách tính cho người đang phụ trách. Thời gian xử lý = từ lúc tạo khách đến lần đầu rời "Chưa liên hệ" (chỉ khách đã rời trước cuối kỳ).
              Số lần thu hồi = số lần tài khoản Marketing chuyển khách khỏi sale trong kỳ, tính cho người bị thu hồi.
              Tỷ lệ chuyển đổi = (KH hẹn đi đơn + KH chốt) / Tổng khách MKT · Tỷ lệ bỏ = KH bỏ / Tổng khách MKT.
            </p>
            <BangMkt cotDau="Phòng" dong={bangPhong} tong={tong} tenTong="TỔNG CỘNG" />
          </section>

          {/* Chi tiết từng phòng – từng Sale (CRM-22.07) */}
          <section className="rounded-2xl bg-white p-5 shadow-sm">
            <h2 className="mb-3 font-display text-base font-semibold text-navy-900">Chi tiết từng phòng – từng Sale</h2>
            {chiTiet.length === 0
              ? <p className="py-6 text-center text-sm text-ink-400">Không có nhân sự / khách nào trong bộ lọc này.</p>
              : (
                <div className="space-y-5">
                  {chiTiet.map((g) => (
                    <div key={g.ten}>
                      <p className="mb-2 font-display font-semibold text-navy-900">Phòng {g.ten}</p>
                      <BangMkt cotDau="Sale" dong={g.dong} tong={g} tenTong="TỔNG PHÒNG" />
                    </div>
                  ))}
                </div>
              )}
          </section>

          {/* Ma trận KH chốt đơn theo nguồn Marketing – vùng miền (CRM-23.01) */}
          <MaTranChotDon maTran={maTran} tieuDe="Bảng ma trận KH chốt đơn của Nguồn marketing - vùng miền" tenNguon="nguồn data MKT" />
        </div>
      )}
    </div>
  )
}

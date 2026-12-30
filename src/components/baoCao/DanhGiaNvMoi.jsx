// Tab "Đánh giá NV mới" của trang Báo cáo (SRS.2, CRM-15). Số liệu tính ở lib/danhGiaNvMoi.js,
// dữ liệu thô lấy qua hàm DB danh_gia_nv_moi + bảng san_luong_nv_moi (migration 55).
import { useEffect, useMemo, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { supabase } from '../../supabaseClient'
import { layNhanSu } from '../../lib/nhanSu'
import { laAdmin, laLeader, laSale, locNhanSu, phongCuaNguoi, tenVaiTro, nhanSuXemDuoc } from '../../lib/quyen'
import { boDau } from '../../lib/nhacViec'
import { dinhDangNgay } from '../../lib/ngay'
import { loiDeHieu } from '../../lib/loi'
import { useTrangThai } from '../../lib/StatusContext'
import { Modal } from '../ui'
import { KhungBang } from '../choTai'
import { cacKy, tinhTrangKy, docLogs, tinhKy, dongNgayDiLam, ketQua, docSanLuong, hienSo, MUC_TIEU } from '../../lib/danhGiaNvMoi'

const MAU_NHAN = {
  emerald: 'bg-emerald-100 text-emerald-700', rose: 'bg-rose-100 text-rose-700',
  amber: 'bg-amber-100 text-amber-700', slate: 'bg-slate-100 text-ink-600',
}
const canChay55 = (e) => /danh_gia_nv_moi|san_luong_nv_moi|PGRST202|42P01/.test(`${e?.message} ${e?.code}`)
const LOI_55 = 'Cần chạy file SQL migration_55_danh_gia_nv_moi.sql để dùng báo cáo này.'

// Ô chọn nhân viên có tìm kiếm theo tên. Nhãn "Họ tên - ngày vào công ty", mới vào trước.
function ChonNhanVien({ ds, value, onChange }) {
  const [mo, setMo] = useState(false)
  const [tim, setTim] = useState('')
  const dang = ds.find((p) => p.id === value)
  const nhan = (p) => `${p.full_name || p.email} - ${p.ngay_vao_cty ? dinhDangNgay(p.ngay_vao_cty) : 'chưa có ngày vào công ty'}`
  const loc = tim.trim() ? ds.filter((p) => boDau(p.full_name || p.email).includes(boDau(tim))) : ds
  return (
    <div className="relative w-full max-w-md">
      <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 focus-within:border-coral-500">
        <Search size={15} className="text-ink-400" />
        <input value={mo ? tim : dang ? nhan(dang) : ''} placeholder="Chọn xem nhân viên"
          onFocus={() => { setMo(true); setTim('') }} onBlur={() => setTimeout(() => setMo(false), 150)}
          onClick={() => { if (!mo) { setMo(true); setTim('') } }}
          onKeyDown={(e) => { if (e.key === 'Escape') setMo(false) }}
          onChange={(e) => { setTim(e.target.value); setMo(true) }} className="flex-1 text-sm outline-none" aria-label="Chọn xem nhân viên" />
        {value && <button type="button" onClick={() => onChange('')} title="Bỏ chọn" className="text-ink-400 hover:text-navy-900"><X size={15} /></button>}
      </div>
      {mo && (
        <ul className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          {loc.length === 0
            ? <li className="px-3 py-2 text-sm text-ink-400">Không tìm thấy nhân viên.</li>
            : loc.map((p) => (
              <li key={p.id}>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { onChange(p.id); setMo(false) }}
                  className={`w-full px-3 py-2 text-left text-sm hover:bg-slate-50 ${p.id === value ? 'font-medium text-coral-600' : 'text-navy-900'}`}>
                  {nhan(p)}
                </button>
              </li>
            ))}
        </ul>
      )}
    </div>
  )
}

function Nhan({ kq }) {
  return <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${MAU_NHAN[kq.mau]}`}>{kq.nhan}</span>
}

// Ô nhập sản lượng: tự lưu khi rời ô
function OSanLuong({ giaTri, coTheNhap, onLuu }) {
  const [chu, setChu] = useState(hienSo(giaTri))
  const [loi, setLoi] = useState('')
  const [dangLuu, setDangLuu] = useState(false)
  // oxlint-disable-next-line react/set-state-in-effect -- đồng bộ lại khi số đã lưu thay đổi (đổi nhân viên / tải lại)
  useEffect(() => { setChu(hienSo(giaTri)); setLoi('') }, [giaTri])
  if (!coTheNhap) return <span className="text-navy-900">{hienSo(giaTri) || <span className="text-ink-400">Chưa nhập</span>}</span>
  async function luu() {
    const { giaTri: moi, loi: l } = docSanLuong(chu)
    if (l) { setLoi(l); return }
    setLoi('')
    if (moi === (giaTri ?? null)) return
    setDangLuu(true)
    const e = await onLuu(moi)
    setDangLuu(false)
    if (e) { setLoi(e); setChu(hienSo(giaTri)) }
  }
  return (
    <div>
      <input value={chu} onChange={(e) => setChu(e.target.value)} onBlur={luu} disabled={dangLuu} inputMode="decimal"
        placeholder="Chưa nhập" className={`w-32 rounded-lg border px-2 py-1 text-sm outline-none focus:border-coral-500 ${loi ? 'border-rose-400' : 'border-slate-200'}`} />
      {dangLuu && <span className="ml-2 text-xs text-ink-400">Đang lưu...</span>}
      {loi && <p className="mt-1 text-xs text-rose-600">{loi}</p>}
    </div>
  )
}

function BangKy({ k, so, tinhTrang, sanLuong, coTheNhap, onLuuSanLuong, onMoNgay }) {
  const muc = MUC_TIEU[k.ky - 1]
  const dong = [
    { ten: 'Ngày đi làm', muc: `${muc.ngay} ngày`, so: so?.ngay, nguong: muc.ngay, popup: true },
    { ten: 'Cuộc gọi', muc: `${muc.goi}`, so: so?.goi, nguong: muc.goi },
    { ten: 'Số lượng KH đã gửi báo giá', muc: `${muc.baoGia} KH`, so: so?.baoGia, nguong: muc.baoGia },
    { ten: 'Số lượng KH chốt', muc: `${muc.chot} KH`, so: so?.chot, nguong: muc.chot },
  ]
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-base font-semibold text-navy-900">ĐÁNH GIÁ THÁNG {k.ky}</h3>
        <p className="text-sm text-ink-600">Từ <b>{dinhDangNgay(k.tu)}</b> đến <b>{dinhDangNgay(k.den)}</b></p>
      </div>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="bg-slate-50 text-left text-xs uppercase tracking-wide text-ink-600">
            <th className="w-12 border border-slate-200 px-3 py-2 text-center">STT</th>
            <th className="border border-slate-200 px-3 py-2">Tiêu chí</th>
            <th className="w-32 border border-slate-200 px-3 py-2">Mục tiêu</th>
            <th className="w-64 border border-slate-200 px-3 py-2">Kết quả</th>
          </tr>
        </thead>
        <tbody>
          {dong.map((d, i) => {
            const kq = ketQua(d.so ?? 0, d.nguong, tinhTrang)
            return (
              <tr key={d.ten}>
                <td className="border border-slate-200 px-3 py-2 text-center text-ink-600">{i + 1}</td>
                <td className="border border-slate-200 px-3 py-2 text-navy-900">{d.ten}</td>
                <td className="border border-slate-200 px-3 py-2 text-ink-600">{d.muc}</td>
                <td className="border border-slate-200 px-3 py-2">
                  <div className="flex items-center gap-3">
                    {tinhTrang === 'chua_bat_dau' ? <span className="w-10 text-ink-400">—</span>
                      : d.popup
                        ? <button type="button" onClick={onMoNgay} title="Xem từng ngày" className="w-10 text-left font-semibold text-coral-600 underline decoration-dotted hover:text-coral-700">{d.so}</button>
                        : <span className="w-10 font-semibold text-navy-900">{d.so}</span>}
                    <Nhan kq={kq} />
                  </div>
                </td>
              </tr>
            )
          })}
          {[['kg', 'Sản lượng KG'], ['m3', 'Sản lượng M3']].map(([cot, ten], i) => (
            <tr key={cot}>
              <td className="border border-slate-200 px-3 py-2 text-center text-ink-600">{i + 5}</td>
              <td className="border border-slate-200 px-3 py-2 text-navy-900">{ten}</td>
              <td className="border border-slate-200 px-3 py-2 text-ink-600">-</td>
              <td className="border border-slate-200 px-3 py-2">
                <OSanLuong giaTri={sanLuong?.[cot] ?? null} coTheNhap={coTheNhap} onLuu={(v) => onLuuSanLuong(k.ky, cot, v)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

export default function DanhGiaNvMoi({ currentProfile }) {
  const { statuses } = useTrangThai()
  const [profiles, setProfiles] = useState([])
  const [loiDs, setLoiDs] = useState('')
  const [chon, setChon] = useState('')
  const [duLieu, setDuLieu] = useState(null)   // { id, logs, mucTieu, sanLuong } — luôn gắn id nhân viên
  const [dangTai, setDangTai] = useState(false)
  const [loi, setLoi] = useState('')
  const [popup, setPopup] = useState(null)     // số kỳ đang mở popup Ngày đi làm
  const lanTai = useRef(0)                     // chống hiện nhầm kết quả của lần chọn trước (trả về chậm)

  useEffect(() => {
    layNhanSu().then(({ data, error }) => {
      if (error) setLoiDs(loiDeHieu(error))
      setProfiles(data || [])
    })
  }, [])

  // Danh sách: sale + leader đang hoạt động trong phạm vi được xem (sale: chính mình), mới vào công ty trước
  const ds = useMemo(() => {
    const trongPhamVi = laSale(currentProfile) ? profiles.filter((p) => p.id === currentProfile.id) : locNhanSu(currentProfile, profiles)
    return trongPhamVi
      .filter((p) => !laAdmin(p) && p.active !== false)
      .sort((a, b) => String(b.ngay_vao_cty || '').localeCompare(String(a.ngay_vao_cty || '')) || String(a.full_name || '').localeCompare(String(b.full_name || ''), 'vi'))
  }, [profiles, currentProfile])

  const nv = ds.find((p) => p.id === chon) || null
  const ky = useMemo(() => cacKy(nv?.ngay_vao_cty), [nv])
  const leaderPhong = useMemo(() => {
    if (!nv?.phong_ban) return []
    return profiles.filter((p) => laLeader(p) && p.active !== false && p.id !== nv.id && phongCuaNguoi(p).includes(nv.phong_ban))
  }, [profiles, nv])
  // Ai được nhập sản lượng: quản trị, hoặc leader của phòng nhân viên đó (không tự nhập cho mình). Database cũng chặn.
  const coTheNhap = !!nv && (laAdmin(currentProfile) ||
    (laLeader(currentProfile) && nv.id !== currentProfile.id && !!nhanSuXemDuoc(currentProfile, profiles)?.has(nv.id)))

  async function tai(id, kys) {
    const lan = ++lanTai.current
    setDuLieu(null); setLoi(''); setPopup(null)
    if (!id || !kys.length) return
    setDangTai(true)
    const [r, s] = await Promise.all([
      supabase.rpc('danh_gia_nv_moi', {
        p_user: id, p_tu: new Date(kys[0].batDau).toISOString(), p_den: new Date(kys[2].ketThuc).toISOString(),
      }),
      supabase.from('san_luong_nv_moi').select('ky, kg, m3').eq('user_id', id),
    ])
    if (lan !== lanTai.current) return
    setDangTai(false)
    const e = r.error || s.error
    if (e) { setLoi(canChay55(e) ? LOI_55 : loiDeHieu(e)); return }
    setDuLieu({
      id,
      logs: docLogs(r.data?.logs || []),
      mucTieu: r.data?.muc_tieu || [],
      sanLuong: new Map((s.data || []).map((x) => [x.ky, { kg: x.kg === null ? null : Number(x.kg), m3: x.m3 === null ? null : Number(x.m3) }])),
    })
  }
  // oxlint-disable-next-line react-hooks/exhaustive-deps, react/set-state-in-effect -- tải lại mỗi khi đổi nhân viên / ngày vào
  useEffect(() => { tai(nv?.id, ky) }, [nv?.id, nv?.ngay_vao_cty])

  const bayGio = Date.now()
  const soKy = useMemo(() => {
    if (!duLieu || duLieu.id !== nv?.id) return []
    return ky.map((k) => tinhKy({ logs: duLieu.logs, mucTieu: duLieu.mucTieu, userId: nv.id, k, statuses, bayGio }))
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- bayGio chỉ cần lấy lúc tính lại
  }, [duLieu, ky, statuses, nv?.id])

  async function luuSanLuong(soKyLuu, cot, giaTri) {
    const id = nv.id
    const cu = duLieu.sanLuong.get(soKyLuu) || { kg: null, m3: null }
    const moi = { ...cu, [cot]: giaTri }
    const { error } = await supabase.from('san_luong_nv_moi')
      .upsert({ user_id: id, ky: soKyLuu, kg: moi.kg, m3: moi.m3 }, { onConflict: 'user_id,ky' })
    if (error) return canChay55(error) ? LOI_55 : loiDeHieu(error)
    setDuLieu((d) => (d && d.id === id ? { ...d, sanLuong: new Map(d.sanLuong).set(soKyLuu, moi) } : d))
    return ''
  }

  const thongTin = nv && [
    ['Họ và tên', nv.full_name || nv.email],
    ['Mã Sale', nv.ma_sale || '—'],
    ['Phòng ban', laLeader(nv) ? (phongCuaNguoi(nv).join(', ') || '—') : (nv.phong_ban || '—')],
    ['Vai trò', tenVaiTro(nv.role)],
    ['Leader phòng ban', leaderPhong.map((l) => l.full_name || l.email).join(', ') || '—'],
    ['Ngày vào công ty', nv.ngay_vao_cty ? dinhDangNgay(nv.ngay_vao_cty) : '—'],
  ]

  return (
    <div className="space-y-5 p-8">
      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-display text-lg font-semibold text-navy-900">ĐÁNH GIÁ NHÂN VIÊN MỚI</h2>
        <ChonNhanVien ds={ds} value={chon} onChange={setChon} />
        {loiDs && <p className="mt-2 text-sm text-rose-600">{loiDs}</p>}
        {nv && (
          <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {thongTin.map(([nhan, gt]) => (
              <div key={nhan} className="flex gap-2">
                <dt className="w-36 shrink-0 text-ink-400">{nhan}</dt>
                <dd className="font-medium text-navy-900">{gt}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      {nv && !nv.ngay_vao_cty && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Nhân viên này chưa có ngày vào công ty nên chưa tính được kỳ đánh giá. Cập nhật ngày vào công ty ở trang Nhân sự.
        </p>
      )}
      {loi && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{loi}</p>}
      {dangTai && <KhungBang soCot={4} soDong={6} className="rounded-2xl bg-white p-5 shadow-sm" onThuLai={() => tai(nv?.id, ky)} />}

      {nv && duLieu?.id === nv.id && soKy.length === 3 && (
        <>
          <p className="text-xs text-ink-400">
            Mỗi kỳ 30 ngày tính từ ngày vào công ty. Ngày đi làm = số ngày có đặt mục tiêu ở Checklist.
            Cuộc gọi = số khách nhân viên chuyển từ Chưa liên hệ sang trạng thái khác trong kỳ (phải có cuộc gọi nghe máy Callio mới chuyển được), mỗi khách tính 1 lần.
            KH đã gửi báo giá / KH chốt = khách nhân viên chuyển sang trạng thái đó trong kỳ và đến hết kỳ vẫn ở KH đã gửi báo giá, KH hẹn đi đơn hoặc KH chốt (chốt: vẫn ở KH chốt).
          </p>
          {ky.map((k, i) => (
            <BangKy key={k.ky} k={k} so={soKy[i]} tinhTrang={tinhTrangKy(k, bayGio)} sanLuong={duLieu.sanLuong.get(k.ky)}
              coTheNhap={coTheNhap} onLuuSanLuong={luuSanLuong} onMoNgay={() => setPopup(k.ky)} />
          ))}
        </>
      )}

      {popup && duLieu && (() => {
        const k = ky[popup - 1]
        const dong = dongNgayDiLam(k, duLieu.mucTieu, soKy[popup - 1].ngayCo)
        return (
          <Modal title="Ngày đi làm" onClose={() => setPopup(null)}>
            <p className="mb-3 text-sm text-ink-600">Từ <b>{dinhDangNgay(k.tu)}</b> đến <b>{dinhDangNgay(k.den)}</b> · {soKy[popup - 1].ngay} ngày có đặt mục tiêu</p>
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 text-left text-xs uppercase tracking-wide text-ink-600">
                  <th className="border border-slate-200 px-3 py-2">Ngày đi làm</th>
                  <th className="border border-slate-200 px-3 py-2">Đặt mục tiêu <span className="normal-case">(KH nghe máy / Liên hệ lại)</span></th>
                </tr>
              </thead>
              <tbody>
                {dong.map((d) => (
                  <tr key={d.ngay}>
                    <td className="border border-slate-200 px-3 py-1.5 text-navy-900">{d.hienNgay}</td>
                    <td className={`border border-slate-200 px-3 py-1.5 ${d.mucTieu === '-' ? 'text-ink-400' : 'text-navy-900'}`}>{d.mucTieu}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Modal>
        )
      })()}
    </div>
  )
}

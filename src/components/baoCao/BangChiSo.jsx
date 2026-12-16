// Các bảng chỉ số theo SRS CRM-06..09 trên tab Tổng quan (chỉ hiển thị — số liệu tính ở lib/chiSoBaoCao.js, lib/baoCao.js):
// Hiệu suất công việc chung (+ popup Giải thích), So sánh các phòng, Chi tiết từng phòng — từng sale, Ma trận chốt đơn.
import { useId, useState } from 'react'
import { Info } from 'lucide-react'
import { Modal } from '../ui'
import { hienPt2 } from '../../lib/baoCao'
import { NHOM, CHI_SO, tyLeMaTran, hienPhanVan } from '../../lib/chiSoBaoCao'
import { DS_MIEN, KENH_NGUON_OPTIONS } from '../../lib/constants'

const pt = (v) => (v == null ? '—' : hienPt2(v))
const so = (n) => (n || 0).toLocaleString('vi-VN')
const COT_CHAM = ['Tỷ lệ chậm hẹn chăm sóc lại (KH đã gửi BG)', 'Tỷ lệ chậm hẹn chăm sóc lại (KH hẹn đi đơn)']

// ===== Hiệu suất công việc chung (leader, admin) =====
export function BangHieuSuat({ hs, khacTT }) {
  const [mo, setMo] = useState(null)   // chỉ số đang mở popup Giải thích
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-base font-semibold text-navy-900">Hiệu suất công việc chung</h2>
        <p className="text-xs text-ink-400">Tính trên số khách đang ở từng trạng thái · bấm (i) để xem công thức</p>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {CHI_SO.map((c) => (
          <div key={c.k} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-ink-600">{c.ten}</p>
              <button type="button" onClick={() => setMo(c)} title="Giải thích" className="text-ink-400 hover:text-sky-600"><Info size={15} /></button>
            </div>
            <p className="mt-1 font-display text-2xl font-bold text-navy-900">{pt(hs.tyLe[c.k])}</p>
          </div>
        ))}
      </div>
      {mo && <PopupGiaiThich chiSo={mo} hs={hs} khacTT={khacTT} onClose={() => setMo(null)} />}
    </section>
  )
}

// Popup "Giải thích": bảng 8 trạng thái A–H (giữ nguyên cho cả 5 chỉ số) + công thức của chỉ số được bấm
function PopupGiaiThich({ chiSo, hs, khacTT, onClose }) {
  const o = 'border border-slate-200 px-3 py-1.5'
  const cong = (ds) => (ds === 'T' ? 'T' : ds.length > 1 ? `(${ds.join('+')})` : ds[0])
  const giaTri = (ds) => (ds === 'T' ? hs.tong : ds.reduce((a, k) => a + (hs.nhom[k] || 0), 0))
  const soCong = (ds) => (ds === 'T' ? so(hs.tong) : ds.length > 1 ? `(${ds.map((k) => so(hs.nhom[k])).join(' + ')})` : so(hs.nhom[ds[0]]))
  return (
    <Modal title={`Giải thích — ${chiSo.ten}`} onClose={onClose}>
      <table className="w-full border-collapse text-sm">
        <thead><tr className="bg-slate-100 text-left">
          <th className={o}>Trạng thái</th><th className={`${o} text-right`}>Số KH đang ở trạng thái</th>
        </tr></thead>
        <tbody>
          {NHOM.map((n) => (
            <tr key={n.k}><td className={o}><b>{n.k}</b> — {n.ten}</td><td className={`${o} text-right`}>{so(hs.nhom[n.k])}</td></tr>
          ))}
          <tr className="bg-slate-50 font-semibold"><td className={o}>T — Tổng khách</td><td className={`${o} text-right`}>{so(hs.tong)}</td></tr>
        </tbody>
      </table>
      <div className="mt-4 rounded-lg bg-sky-50 px-3 py-2.5 text-sm text-navy-900">
        <p className="font-semibold">{chiSo.ten} = {cong(chiSo.tu)} / {cong(chiSo.mau)} × 100%</p>
        <p className="mt-1 text-ink-600">= {soCong(chiSo.tu)} / {soCong(chiSo.mau)} = {so(giaTri(chiSo.tu))} / {so(giaTri(chiSo.mau))} = <b className="text-navy-900">{pt(hs.tyLe[chiSo.k])}</b></p>
      </div>
      {hs.khac > 0 && (
        <p className="mt-3 text-xs text-amber-700">
          T còn gồm {so(hs.khac)} khách ở trạng thái không thuộc A–H{khacTT.length ? `: ${khacTT.join(', ')}` : ''}.
        </p>
      )}
    </Modal>
  )
}

// Các ô số liệu chung của 1 dòng: Tổng khách, 8 trạng thái A–H, 5 tỷ lệ, 2 tỷ lệ chậm hẹn
function OSoLieu({ r, o, dam = false }) {
  return (
    <>
      <td className={`${o} text-center font-display font-bold ${dam ? '' : 'bg-blue-50/60 text-navy-900'}`}>{so(r.tong)}</td>
      {NHOM.map((n) => <td key={n.k} className={`${o} text-center ${!dam && !r.nhom[n.k] ? 'text-slate-300' : ''}`}>{so(r.nhom[n.k])}</td>)}
      {CHI_SO.map((c) => <td key={c.k} className={`${o} text-center ${dam ? '' : 'font-semibold text-emerald-600'}`}>{pt(r.tyLe[c.k])}</td>)}
      <td className={`${o} text-center ${dam ? '' : 'text-rose-500'}`}>{pt(r.chamE)}</td>
      <td className={`${o} text-center ${dam ? '' : 'text-rose-500'}`}>{pt(r.chamF)}</td>
    </>
  )
}
const TieuDeSoLieu = ({ o }) => (
  <>
    <th className={`${o} text-center`}>Tổng khách</th>
    {NHOM.map((n) => <th key={n.k} className={`${o} text-center leading-tight`}>{n.ten}</th>)}
    {CHI_SO.map((c) => <th key={c.k} className={`${o} text-center leading-tight`}>{c.ten}</th>)}
    {COT_CHAM.map((t) => <th key={t} className={`${o} text-center leading-tight`}>{t}</th>)}
  </>
)

// ===== So sánh các phòng (SRS CRM-07): 18 cột, cột Phòng cố định khi cuộn ngang, dòng TỔNG CỘNG =====
export function BangSoSanhPhong({ bangPhong, tong }) {
  const o = 'border border-slate-200 px-3 py-2.5'
  const coDinh = 'sticky left-0 z-10'
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm">
      <h2 className="mb-3 font-display text-base font-semibold text-navy-900">So sánh các phòng</h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1900px] border-collapse text-sm">
          <thead>
            <tr className="bg-navy-900 text-xs font-semibold text-white">
              <th className={`${o} ${coDinh} bg-navy-900 text-left`}>Phòng</th>
              <th className={`${o} text-center`}>Số sale</th>
              <TieuDeSoLieu o={o} />
            </tr>
          </thead>
          <tbody>
            {bangPhong.length === 0 ? (
              <tr><td colSpan={18} className={`${o} py-6 text-center text-ink-400`}>Chưa có dữ liệu.</td></tr>
            ) : bangPhong.map((r) => (
              <tr key={r.ten} className="bg-white hover:bg-blue-50/40">
                <td className={`${o} ${coDinh} bg-white font-semibold text-navy-900`}>{r.ten}</td>
                <td className={`${o} text-center`}>{r.soSale}</td>
                <OSoLieu r={r} o={o} />
              </tr>
            ))}
            {bangPhong.length > 0 && (
              <tr className="bg-navy-900 font-semibold text-white">
                <td className={`${o} ${coDinh} bg-navy-900`}>TỔNG CỘNG</td>
                <td className={`${o} text-center`}>{tong.soSale}</td>
                <OSoLieu r={tong} o={o} dam />
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

// ===== Chi tiết từng phòng — từng sale (SRS CRM-08): mỗi phòng 1 bảng 17 cột + dòng Tổng phòng =====
export function BangChiTietPhong({ chiTiet }) {
  if (chiTiet.length === 0) return <p className="py-6 text-center text-sm text-ink-400">Chưa có dữ liệu.</p>
  const o = 'border border-slate-200 px-3 py-2.5'
  return (
    <div className="space-y-6">
      {chiTiet.map((g) => (
        <div key={g.ten} className="overflow-hidden rounded-2xl border-2 border-navy-900/15">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-navy-900 px-5 py-3 text-white">
            <div className="flex items-center gap-3">
              <span className="h-8 w-1.5 rounded-full bg-coral-500" />
              <p className="font-display text-lg font-bold">Phòng {g.ten}</p>
            </div>
            <div className="flex items-center gap-5 text-sm">
              <span className="text-white/70">Tổng khách <b className="ml-1 font-display text-lg text-white">{so(g.tong)}</b></span>
              <span className="text-white/70">Tỷ lệ chốt <b className="ml-1 font-display text-lg text-emerald-300">{pt(g.tyLe.chot)}</b></span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1800px] border-collapse text-sm">
              <thead>
                <tr className="bg-slate-100 text-xs font-semibold text-ink-600">
                  <th className={`${o} text-left`}>Sale</th>
                  <TieuDeSoLieu o={o} />
                </tr>
              </thead>
              <tbody>
                {g.rows.map((r) => (
                  <tr key={r.sale.id} className="bg-white hover:bg-blue-50/40">
                    <td className={`${o} font-semibold text-navy-900`}>{r.sale.full_name}</td>
                    <OSoLieu r={r} o={o} />
                  </tr>
                ))}
                <tr className="bg-amber-50 font-bold text-navy-900">
                  <td className={o}>Tổng phòng {g.ten}</td>
                  <OSoLieu r={g} o={o} dam />
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  )
}

// ===== Ma trận chốt đơn theo Nguồn KH – Vùng miền (SRS CRM-09) =====
export function MaTranChotDon({ maTran, tieuDe = 'Bảng ma trận KH theo nguồn tự tìm - vùng miền', tenNguon = 'nguồn khách hàng' }) {
  const [kieu, setKieu] = useState('so')   // 'so' = Số lượng (mặc định) · 'tl' = Tỷ lệ
  const nhom = useId()   // mỗi ma trận một nhóm radio riêng (trang có thể có 2 ma trận)
  const COT = maTran.cot || KENH_NGUON_OPTIONS
  const o = 'border border-slate-200 px-4 py-2.5'
  const tl = kieu === 'tl' ? tyLeMaTran(maTran) : null
  const oSo = (i, j) => (tl ? hienPhanVan(tl.o[i][j]) : so(maTran.so[i][j]))
  const oHang = (i) => (tl ? hienPhanVan(tl.hang[i]) : so(maTran.tongHang[i]))
  const oCot = (j) => (tl ? hienPhanVan(tl.cot[j]) : so(maTran.tongCot[j]))
  const oTong = tl ? hienPhanVan(tl.tong) : so(maTran.tong)
  const tenTong = tl ? 'Tỷ lệ' : 'Tổng'
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-base font-semibold text-navy-900">{tieuDe}</h2>
        <div className="flex items-center gap-4 text-sm">
          {[['so', 'Số lượng'], ['tl', 'Tỷ lệ']].map(([v, ten]) => (
            <label key={v} className="flex cursor-pointer items-center gap-1.5">
              <input type="radio" name={nhom} checked={kieu === v} onChange={() => setKieu(v)} /> {ten}
            </label>
          ))}
        </div>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="bg-navy-900 font-semibold text-white">
              <th className={`${o} text-left`}>Vùng</th>
              {COT.map((k) => <th key={k.value} className={`${o} text-center`}>{k.label}</th>)}
              <th className={`${o} text-center`}>{tenTong}</th>
            </tr>
          </thead>
          <tbody>
            {DS_MIEN.map((m, i) => (
              <tr key={m} className="bg-white">
                <td className={`${o} font-semibold text-navy-900`}>{m}</td>
                {COT.map((k, j) => <td key={k.value} className={`${o} text-center`}>{oSo(i, j)}</td>)}
                <td className={`${o} bg-slate-50 text-center font-semibold`}>{oHang(i)}</td>
              </tr>
            ))}
            <tr className="bg-slate-100 font-bold text-navy-900">
              <td className={o}>{tenTong}</td>
              {COT.map((k, j) => <td key={k.value} className={`${o} text-center`}>{oCot(j)}</td>)}
              <td className={`${o} text-center`}>{oTong}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-ink-400">
        Chỉ tính khách đã chốt có đủ {tenNguon} và tỉnh / thành.
        {maTran.thieu > 0 && ` ${so(maTran.thieu)} khách chốt chưa đủ thông tin nên không tính.`}
        {tl && ` Ô Miền Nam – ${COT[COT.length - 1].label} = 100% trừ 11 ô còn lại để tổng luôn đúng 100%.`}
      </p>
    </section>
  )
}

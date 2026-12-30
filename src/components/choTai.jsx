// Màn hình chờ dùng chung: khung xám mờ có hình dáng giống trang sắp hiện, thay cho chữ "Đang tải...".
//  - KhungTrang: cả trang (App dùng lúc đang tải mã của trang) · KhungApp: cả màn hình lúc mới mở CRM (kèm khung menu)
//  - DongBangCho: các dòng xám trong bảng · các Khung… còn lại: phần thân từng trang
//  - VachTaiNgam: vạch nhỏ trên đầu màn hình khi trang đã có số liệu và đang tải bản mới ở nền
//  - BaoCham: chờ quá 8 giây thì báo "Mạng đang chậm" kèm nút Thử lại
import { useEffect, useState } from 'react'
import logoCts from '../assets/cts-logo-trang.png'

const CHO_LAU_MS = 8000

// Một ô xám. Truyền cỡ bằng className (vd. "h-4 w-32")
export function O({ className = '' }) {
  // Nơi gọi tự chọn màu / độ bo góc thì bỏ mặc định (2 class cùng loại sẽ đè nhau tuỳ thứ tự trong file CSS)
  const mau = /(^|\s)bg-/.test(className) ? '' : 'bg-slate-200'
  const bo = /(^|\s)rounded/.test(className) ? '' : 'rounded-md'
  return <span className={`block animate-pulse motion-reduce:animate-none ${mau} ${bo} ${className}`} />
}

// Hiện sau 8 giây chờ. onThuLai: tải lại riêng phần đó; không truyền thì tải lại cả trang web.
export function BaoCham({ onThuLai, className = '' }) {
  const [lau, setLau] = useState(false)
  useEffect(() => {
    if (lau) return
    const t = setTimeout(() => setLau(true), CHO_LAU_MS)
    return () => clearTimeout(t)
  }, [lau])
  if (!lau) return null
  return (
    <div role="alert" className={`flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 ${className}`}>
      <span className="flex-1"><b>Mạng đang chậm</b> — CRM vẫn đang tải, bạn chờ thêm chút hoặc bấm Thử lại.</span>
      <button type="button" onClick={() => { setLau(false); if (onThuLai) onThuLai(); else window.location.reload() }}
        className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-medium text-navy-900 hover:border-navy-700">
        Thử lại
      </button>
    </div>
  )
}

// Bọc quanh khung xám: máy đọc màn hình đọc "Đang tải...", kèm báo chậm
function Cho({ className = '', onThuLai, children }) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">Đang tải...</span>
      <BaoCham onThuLai={onThuLai} className="mb-4" />
      <div aria-hidden="true">{children}</div>
    </div>
  )
}

const lap = (n, ve) => Array.from({ length: n }, (_, i) => ve(i))
const RONG = ['w-3/4', 'w-1/2', 'w-2/3', 'w-5/6', 'w-3/5']   // độ dài so le cho tự nhiên

// Các dòng xám đặt trong <tbody>. oDau: ô đầu dòng (vd. ô tích) hẹp hơn
export function DongBangCho({ soCot, soDong = 8, td = 'border border-slate-200 px-2.5 py-3', cao = 'h-4' }) {
  return lap(soDong, (d) => (
    <tr key={d} aria-hidden="true">
      {lap(soCot, (c) => <td key={c} className={td}><O className={`${cao} ${RONG[(d + c) % RONG.length]}`} /></td>)}
    </tr>
  ))
}

function BangCho({ soCot, soDong }) {
  return (
    <table className="w-full border-collapse text-sm">
      <thead><tr className="bg-slate-100">{lap(soCot, (c) => <th key={c} className="border border-slate-200 px-2.5 py-3"><O className="h-4 w-20 bg-slate-300" /></th>)}</tr></thead>
      <tbody><DongBangCho soCot={soCot} soDong={soDong} /></tbody>
    </table>
  )
}

const THE = 'rounded-2xl bg-white p-5 shadow-sm'

// Vài dòng chữ xám (danh sách ngắn trong hồ sơ, file đính kèm, cuộc gọi…)
export function KhungDong({ soDong = 3, onThuLai, chu, className = '' }) {
  return (
    <Cho className={className} onThuLai={onThuLai}>
      <div className="space-y-2">
        {chu && <p className="pb-1 text-sm text-ink-400">{chu}</p>}
        {lap(soDong, (i) => (
          <div key={i} className="space-y-2 rounded-xl border border-slate-200 px-3 py-3">
            <O className="h-4 w-1/3" /><O className={`h-3 ${RONG[i % RONG.length]}`} />
          </div>
        ))}
      </div>
    </Cho>
  )
}

export function KhungBang({ soCot = 6, soDong = 6, onThuLai, className = '' }) {
  return <Cho className={className} onThuLai={onThuLai}><div className="overflow-hidden"><BangCho soCot={soCot} soDong={soDong} /></div></Cho>
}

// Checklist: khối mục tiêu + khối danh sách việc
export function KhungMucTieu() {
  return (
    <Cho className={THE}>
      <O className="mb-4 h-6 w-56" />
      <div className="space-y-3">{lap(2, (i) => (
        <div key={i} className="grid grid-cols-[22%_1fr_190px_190px] items-center gap-4 border border-slate-200 px-4 py-4">
          <O className="h-6 w-4/5" /><O className="h-4 w-3/4" /><O className="mx-auto h-12 w-20" /><O className="mx-auto h-10 w-20" />
        </div>
      ))}</div>
    </Cho>
  )
}
export function KhungChecklist() {
  return (
    <div className="space-y-4 p-8">
      <KhungMucTieu />
      <div aria-hidden="true" className={THE}>
        <O className="mb-4 h-5 w-64" />
        <div className="space-y-3">{lap(5, (i) => (
          <div key={i} className="flex items-center gap-4 border-t border-slate-100 pt-3">
            <O className="h-9 w-9 rounded-full" /><div className="flex-1 space-y-2"><O className="h-4 w-1/3" /><O className={`h-3 ${RONG[i]}`} /></div><O className="h-6 w-28 rounded-full" />
          </div>
        ))}</div>
      </div>
    </div>
  )
}

// Báo cáo: hàng thẻ chỉ số + khối biểu đồ + bảng
export function KhungBaoCao({ soThe = 4 }) {
  return (
    <Cho className="p-8">
      <div className="space-y-5">
        <div className={`grid grid-cols-1 gap-4 md:grid-cols-2 ${soThe === 6 ? 'xl:grid-cols-6' : 'xl:grid-cols-4'}`}>
          {lap(soThe, (i) => <div key={i} className={`${THE} space-y-3`}><O className="h-3 w-24" /><O className="h-8 w-20" /><O className="h-3 w-32 max-w-full" /></div>)}
        </div>
        <div className={THE}>
          <O className="h-5 w-64" /><O className="mt-4 h-4 w-full rounded-full" />
          <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">{lap(8, (i) => <O key={i} className="h-[74px] rounded-xl bg-slate-100" />)}</div>
        </div>
        <div className={THE}><O className="mb-4 h-5 w-72" /><BangCho soCot={6} soDong={5} /></div>
      </div>
    </Cho>
  )
}

// Danh sách tài liệu / bài học: các nhóm, mỗi nhóm vài dòng
export function KhungNhom({ soNhom = 2 }) {
  return (
    <Cho>
      <div className="space-y-6">{lap(soNhom, (n) => (
        <div key={n}>
          <O className="mb-2 h-6 w-40 rounded-full" />
          <div className="overflow-hidden rounded-2xl bg-white shadow-sm">{lap(4, (i) => (
            <div key={i} className="space-y-2 border-t border-slate-50 px-5 py-3.5 first:border-t-0"><O className="h-4 w-1/3" /><O className={`h-3 ${RONG[i]}`} /></div>
          ))}</div>
        </div>
      ))}</div>
    </Cho>
  )
}

export function KhungThongBao() {
  return (
    <Cho>
      <div className="space-y-3">{lap(5, (i) => (
        <div key={i} className="flex gap-4 rounded-2xl bg-white p-5 shadow-sm">
          <O className="h-10 w-10 flex-none rounded-full" />
          <div className="flex-1 space-y-2"><O className="h-4 w-1/3" /><O className={`h-3 ${RONG[i]}`} /><O className="h-3 w-24" /></div>
        </div>
      ))}</div>
    </Cho>
  )
}

function KhungKhachHang() {
  return (
    <Cho className="px-8 pt-6">
      <div className="grid grid-cols-8 gap-3">{lap(8, (i) => <div key={i} className="space-y-2 rounded-xl bg-white px-3 py-3 shadow-sm"><O className="h-3 w-4/5" /><O className="h-6 w-10" /></div>)}</div>
      <div className="mt-10 rounded-2xl bg-white p-4 shadow-sm"><O className="h-10 w-full" /></div>
      <div className="mt-14 overflow-hidden rounded-2xl bg-white shadow-sm"><BangCho soCot={8} soDong={9} /></div>
    </Cho>
  )
}

// Tiêu đề thật của từng trang → lúc chuyển từ khung chờ sang trang thật, chữ không nhảy
const TRANG = {
  checklist: ['Checklist hôm nay', KhungChecklist],
  customers: ['Khách hàng', KhungKhachHang],
  baocao: [null, KhungBaoCao],
  pricing: ['Tính giá bán', () => <KhungBang className="p-8" soCot={7} />],
  documents: ['Tài liệu', () => <div className="p-8"><KhungNhom /></div>],
  daotao: ['Đào tạo', () => <div className="p-8"><KhungNhom /></div>],
  camnang: ['Đào tạo', () => <div className="p-8"><KhungNhom soNhom={1} /></div>],
  notifications: ['Thông báo', () => <div className="p-8"><KhungThongBao /></div>],
  team: ['Nhân sự', () => <KhungBang className="p-8" soCot={7} soDong={9} />],
}

export function KhungTrang({ trang }) {
  const [ten, Than] = TRANG[trang] || TRANG.checklist
  return (
    <div className="flex-1 overflow-hidden">
      <div className="border-b border-slate-200 bg-white px-8 py-5">
        {ten ? <h1 className="font-display text-xl font-bold text-navy-900">{ten}</h1> : <O className="h-7 w-80" />}
        {ten && <O className="mt-1 h-4 w-72" />}
      </div>
      <Than />
    </div>
  )
}

// Lúc mới mở CRM (chưa biết là ai): khung menu + khung trang đang mở
export function KhungApp({ trang }) {
  return (
    <div className="flex min-h-screen bg-bg">
      <aside className="flex h-screen w-60 flex-none flex-col bg-navy-950 text-white">
        <div className="px-5 pb-4 pt-6">
          <img src={logoCts} alt="CTS Group" className="h-auto w-full" />
          <p className="mt-3 border-t border-white/10 pt-3 text-xs text-white/50">CRM · Quản lý khách hàng</p>
        </div>
        <div aria-hidden="true" className="flex-1 space-y-1 px-3">
          {lap(7, (i) => <div key={i} className="flex h-10 items-center gap-3 px-3"><O className="h-4 w-4 bg-white/15" /><O className={`h-3.5 bg-white/15 ${['w-32', 'w-24', 'w-20', 'w-24', 'w-20', 'w-20', 'w-24'][i]}`} /></div>)}
        </div>
      </aside>
      <KhungTrang trang={trang} />
    </div>
  )
}

// Vạch chạy trên đầu màn hình: trang vẫn dùng được, số liệu mới đang về. Tải nhanh (dưới ~0,4 giây) thì không hiện, đỡ nháy.
export function VachTaiNgam({ dang }) {
  if (!dang) return null
  return (
    <div role="status" className="vach-tai-ngam" title="Đang cập nhật số liệu mới">
      <span className="sr-only">Đang cập nhật số liệu mới</span>
    </div>
  )
}

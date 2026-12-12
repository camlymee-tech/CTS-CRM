import { useState } from 'react'
import { X } from 'lucide-react'
import { loiDeHieu } from '../lib/loi'
import { TINH_THANH, tinhKemMien } from '../lib/constants'

export function Button({ variant = 'primary', className = '', children, ...props }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-xl text-sm font-medium px-4 py-2.5 transition disabled:opacity-50 disabled:cursor-not-allowed'
  const variants = {
    primary: 'bg-coral-500 text-white hover:bg-coral-600 shadow-sm shadow-coral-500/30',
    secondary: 'bg-white text-navy-900 border border-slate-200 hover:border-navy-700 hover:bg-slate-50',
    ghost: 'text-ink-600 hover:bg-slate-100',
    danger: 'bg-white text-rose-600 border border-rose-200 hover:bg-rose-50',
  }
  return (
    <button className={`${base} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  )
}

export function Input({ label, className = '', ...props }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      {label && <span className="font-medium text-navy-900">{label}</span>}
      <input
        className={`rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-coral-500 focus:ring-2 focus:ring-coral-500/15 ${className}`}
        {...props}
      />
    </label>
  )
}

export function Textarea({ label, className = '', ...props }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      {label && <span className="font-medium text-navy-900">{label}</span>}
      <textarea
        className={`rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-coral-500 focus:ring-2 focus:ring-coral-500/15 ${className}`}
        {...props}
      />
    </label>
  )
}

export function Select({ label, className = '', children, ...props }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      {label && <span className="font-medium text-navy-900">{label}</span>}
      <select
        className={`rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-coral-500 focus:ring-2 focus:ring-coral-500/15 bg-white disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-ink-500 ${className}`}
        {...props}
      >
        {children}
      </select>
    </label>
  )
}

// Ô chọn tỉnh / thành khách ở: danh sách chỉ có tên tỉnh, ô đã chọn hiện kèm miền ("Hải Phòng - Miền Bắc").
// Tỉnh cũ không nằm trong 34 tỉnh (dữ liệu trước sáp nhập) vẫn giữ nguyên, không bị xoá khi lưu.
export function ChonTinh({ label, value, onChange, className = '' }) {
  const coTrongDs = !value || TINH_THANH.includes(value)
  return (
    <Select label={label} value={value} onChange={(e) => onChange(e.target.value)} className={className}>
      <option value="">-- Chọn tỉnh / thành --</option>
      {!coTrongDs && <option value={value}>{value} (tên cũ)</option>}
      {TINH_THANH.map((t) => <option key={t} value={t}>{t === value ? tinhKemMien(t) : t}</option>)}
    </Select>
  )
}

// Khung báo tải dữ liệu bị lỗi (mạng chập chờn…): số liệu trên trang có thể thiếu. loi = null thì không hiện gì.
export function CanhBaoTaiThieu({ loi, onTaiLai, className = '' }) {
  if (!loi) return null
  return (
    <div role="alert" className={`flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 ${className}`}>
      <span className="flex-1">
        <b>Chưa tải đủ dữ liệu</b> — số liệu bên dưới có thể bị thiếu. <span className="text-amber-700">({loiDeHieu(loi)})</span>
      </span>
      <Button variant="secondary" onClick={onTaiLai} className="px-3 py-1.5">Tải lại</Button>
    </div>
  )
}

export function Badge({ className = '', children }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${className}`}>
      {children}
    </span>
  )
}

// Phân trang dùng chung cho các bảng (Khách hàng, Đơn hàng, Hợp đồng...).
// tong = tổng số dòng, moiTrang = số dòng/trang (mặc định 20), trang = trang hiện tại (bắt đầu từ 1).
// Muốn cho người dùng chọn số dòng/trang: truyền thêm cacMoiTrang (vd. [20, 50, 100]) và setMoiTrang.
export function Phantrang({ trang, setTrang, tong, moiTrang = 20, cacMoiTrang, setMoiTrang }) {
  const soTrang = Math.max(1, Math.ceil(tong / moiTrang))
  const [oNhap, setONhap] = useState('')

  // Ô chọn số dòng chỉ cần khi danh sách dài hơn lựa chọn nhỏ nhất (vẫn hiện khi đang chọn 100 mà chỉ còn 1 trang)
  const chonSoDong = cacMoiTrang && setMoiTrang && tong > Math.min(...cacMoiTrang) ? (
    <label className="ml-2 flex items-center gap-1.5 text-ink-400">
      Hiện
      <select value={moiTrang} onChange={(e) => { setMoiTrang(Number(e.target.value)); setTrang(1) }}
        className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-navy-900 outline-none focus:border-blue-500">
        {cacMoiTrang.map((n) => <option key={n} value={n}>{n}</option>)}
      </select>
      dòng / trang
    </label>
  ) : null

  if (soTrang <= 1) return chonSoDong ? <div className="flex justify-center py-4 text-sm">{chonSoDong}</div> : null

  // Danh sách số trang hiện ra: luôn có trang đầu/cuối, quanh trang hiện tại, còn lại là "..."
  const items = []
  for (let i = 1; i <= soTrang; i++) {
    if (i === 1 || i === soTrang || Math.abs(i - trang) <= 1) items.push(i)
    else if (items[items.length - 1] !== '...') items.push('...')
  }

  function toiTrang() {
    const n = parseInt(oNhap, 10)
    if (n >= 1 && n <= soTrang) { setTrang(n); setONhap('') }
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-2 py-4 text-sm">
      <button onClick={() => setTrang(Math.max(1, trang - 1))} disabled={trang === 1}
        className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-navy-700 hover:bg-slate-100 disabled:text-ink-300 disabled:hover:bg-transparent">
        ← Trước
      </button>
      {items.map((it, i) => it === '...' ? (
        <span key={`e${i}`} className="px-1 text-ink-400">…</span>
      ) : (
        <button key={it} onClick={() => setTrang(it)}
          className={`h-8 min-w-[2rem] rounded-lg px-2 font-medium transition ${
            it === trang ? 'bg-blue-600 text-white' : 'text-navy-700 hover:bg-slate-100'
          }`}>
          {it}
        </button>
      ))}
      <button onClick={() => setTrang(Math.min(soTrang, trang + 1))} disabled={trang === soTrang}
        className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-blue-600 hover:bg-slate-100 disabled:text-ink-300 disabled:hover:bg-transparent">
        Sau →
      </button>
      <span className="ml-2 text-ink-400">Tới trang</span>
      <input type="number" min={1} max={soTrang} value={oNhap} onChange={(e) => setONhap(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && toiTrang()}
        className="h-8 w-14 rounded-lg border border-slate-200 px-2 text-center outline-none focus:border-blue-500" />
      <button onClick={toiTrang} className="h-8 rounded-lg bg-blue-600 px-3 font-medium text-white hover:bg-blue-700">
        Đi
      </button>
      {chonSoDong}
    </div>
  )
}

export function Modal({ title, onClose, children, wide = false }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 p-4">
      <div className={`w-full ${wide ? 'max-w-3xl' : 'max-w-md'} max-h-[90vh] overflow-y-auto overflow-x-hidden rounded-2xl bg-white shadow-xl`}>
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="font-display text-lg font-semibold text-navy-900">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-ink-400 hover:bg-slate-100 hover:text-navy-900">
            <X size={18} />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  )
}

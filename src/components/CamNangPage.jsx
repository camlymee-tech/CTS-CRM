import { BookMarked, ExternalLink } from 'lucide-react'
import { Button } from './ui'

// Cẩm nang học cho sale mới nằm ở một trang riêng (sửa nội dung ngay trên trang đó, không sửa code ở đây).
// Chỉ cần đổi địa chỉ ở dòng dưới nếu sau này trang cẩm nang đổi link.
const LINK_CAM_NANG = 'https://claude.ai/artifact/3H4dPKJA3hmUK2ZeXE2oDD'

const BAI = [
  'Về CTS',
  'Khách hàng của CTS',
  'Hình ảnh cá nhân',
  'Dùng CRM hằng ngày',
  'Telesale và follow-up',
  'Check giá',
  'Làm báo giá trên CRM',
  'Xử lý một lô hàng',
]

export default function CamNangPage() {
  return (
    <div className="flex-1 overflow-y-auto">
      <header className="border-b border-slate-200 bg-white px-8 py-4">
        <h1 className="font-display text-xl font-bold text-navy-900">Cẩm nang sale mới</h1>
        <p className="text-xs text-ink-400">Học theo lộ trình, bấm tình huống để xem cách trả lời</p>
      </header>
      <div className="space-y-6 px-8 py-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 flex-none items-center justify-center rounded-xl bg-navy-950 text-white">
              <BookMarked size={22} />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-semibold text-navy-900">Cẩm nang sale mới CTS</h2>
              <p className="mt-1 text-sm text-ink-600">
                8 bài từ hiểu công ty và khách hàng đến xử lý một lô hàng. Mỗi bài có phần lý thuyết ngắn và tình huống để bấm xem câu trả lời.
              </p>
              <a href={LINK_CAM_NANG} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block">
                <Button><ExternalLink size={15} /> Mở cẩm nang</Button>
              </a>
              <p className="mt-3 text-xs text-ink-400">
                Cẩm nang mở ở tab mới. Đăng nhập tài khoản Claude trên tab đó để lưu tiến độ học của bạn.
              </p>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-navy-900">Lộ trình gồm</h2>
          <ol className="mt-3 grid gap-2 sm:grid-cols-2">
            {BAI.map((b, i) => (
              <li key={b} className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-navy-900">
                <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-navy-950 text-xs font-semibold text-white">{i + 1}</span>
                {b}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  )
}

import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabaseClient'
import { ganPhongQuanLy, layNhanSu } from './lib/nhanSu'
import { StatusProvider } from './lib/StatusProvider'
import Login from './components/Login'
import ResetPassword from './components/ResetPassword'
import Sidebar from './components/Sidebar'
import { demNhacViec, choDemLai, taiDuLieuNhacViec } from './lib/nhacViec'
import { loiDeHieu } from './lib/loi'
import { useDanhMuc } from './lib/danhMuc'
import { laAdmin, laQuanLy, laMarketing } from './lib/quyen'
import { docNho, xoaHetNho } from './lib/nhoTrang'
import { datSan } from './lib/taiSan'
import { taiKhach } from './lib/khoKhach'
import { taiTomTatKhach } from './lib/tomTatKhach'
import { KhungApp, KhungTrang } from './components/choTai'

// Mỗi trang chỉ tải khi người dùng mở trang đó (lần đầu vào app nhẹ hơn)
// Số việc cần nhắc khi chưa đếm (uid = người được đếm; trống = chưa của ai)
const VIEC_CAN_RONG = { tong: 0, followUp: 0, canGoiLai: 0, baoCaoAds: 0, uid: null }

// Quay lại tab CRM thì kiểm tra lại hồ sơ người đăng nhập nhiều nhất 5 phút / lần
const KIEM_TRA_HO_SO_MS = 5 * 60 * 1000

const NAP_TRANG = {
  checklist: () => import('./components/ChecklistPage'),
  customers: () => import('./components/CustomerList'),
  baocao: () => import('./components/BaoCaoPage'),
  team: () => import('./components/TeamPage'),
  pricing: () => import('./components/BaoGiaPage'),
  daotao: () => import('./components/DaoTaoPage'),
  camnang: () => import('./components/CamNangPage'),
  documents: () => import('./components/DocumentsPage'),
  notifications: () => import('./components/NotificationsPage'),
}
const ChecklistPage = lazy(NAP_TRANG.checklist)
const CustomerList = lazy(NAP_TRANG.customers)
const BaoCaoPage = lazy(NAP_TRANG.baocao)
const TeamPage = lazy(NAP_TRANG.team)
const BaoGiaPage = lazy(NAP_TRANG.pricing)
const DaoTaoPage = lazy(NAP_TRANG.daotao)
const CamNangPage = lazy(NAP_TRANG.camnang)
const DocumentsPage = lazy(NAP_TRANG.documents)
const NotificationsPage = lazy(NAP_TRANG.notifications)

// Trang đang mở ghi trên địa chỉ web (vd …/#/khach-hang) để F5 không về Checklist và gửi link được.
// Chỉ đọc dạng "#/…" — không đụng tới "#access_token=…" của link đặt lại mật khẩu Supabase.
const DUONG_DAN = {
  checklist: 'checklist', customers: 'khach-hang', baocao: 'bao-cao', pricing: 'tinh-gia',
  documents: 'tai-lieu', daotao: 'dao-tao', camnang: 'cam-nang', notifications: 'thong-bao', team: 'nhan-su',
}
function trangTuDiaChi() {
  const m = window.location.hash.match(/^#\/([^/?]+)/)
  return (m && Object.keys(DUONG_DAN).find((k) => DUONG_DAN[k] === m[1])) || 'checklist'
}

// Máy này đang có phiên đăng nhập (Supabase nhớ trong localStorage)?
// Có → hiện ngay khung CRM và tải luôn mã trang đang mở; không → sắp hiện màn đăng nhập, chỉ để nền xanh.
function coPhien() {
  try { return Object.keys(localStorage).some((k) => /^sb-.+-auth-token$/.test(k)) } catch { return false }
}
if (coPhien()) NAP_TRANG[trangTuDiaChi()]().catch(() => { /* lỗi mạng: lúc vẽ trang sẽ tải lại */ })

// Tải dữ liệu trang đang mở cùng lúc với hồ sơ người đăng nhập (chỉ lần đầu mở CRM). Quyền xem do database quyết định theo
// người đăng nhập, không phụ thuộc hồ sơ → kết quả giống hệt trang tự tải.
function taiSanTrang(trang, uid) {
  if (docNho('kho-khach', uid) || !['checklist', 'customers'].includes(trang)) return
  layNhanSu()
  datSan('khach', uid, () => taiKhach(uid))
  if (trang === 'checklist') datSan('nhac-viec', uid, () => taiDuLieuNhacViec(supabase))
  else datSan('tom-tat', uid, () => taiTomTatKhach(uid))
}

export default function App() {
  const [session, setSession] = useState(undefined)
  const [profileDaTai, setProfileDaTai] = useState(null)
  const [loiHoSo, setLoiHoSo] = useState(null)   // { uid, error } khi không tải được hồ sơ người đăng nhập
  // Hồ sơ chỉ dùng khi khớp người đang đăng nhập (đăng xuất / đổi tài khoản → coi như chưa có)
  const profile = session?.user && profileDaTai?.id === session.user.id ? profileDaTai : null
  const [page, setPage] = useState(trangTuDiaChi)
  function chuyenTrang(k) {
    setPage(k)
    const h = '#/' + DUONG_DAN[k]
    if (window.location.hash !== h) window.history.pushState(null, '', h)
  }
  // Nút Quay lại / Tiến tới của trình duyệt, hoặc sửa tay địa chỉ
  useEffect(() => {
    const theoDiaChi = () => setPage(trangTuDiaChi())
    window.addEventListener('popstate', theoDiaChi)
    return () => window.removeEventListener('popstate', theoDiaChi)
  }, [])
  const [recovering, setRecovering] = useState(false)
  useDanhMuc(!!session)  // nạp Nguồn / Dịch vụ tuỳ chỉnh
  const [unread, setUnread] = useState(0)
  const [viecCan, setViecCan] = useState(VIEC_CAN_RONG)   // việc nhắc: follow-up, khách cần gọi lại, báo cáo ADS

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      if (event === 'SIGNED_OUT') xoaHetNho()   // không để dữ liệu người trước trong bộ nhớ tạm của các trang
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  // Tải hồ sơ người đăng nhập. Supabase báo "phiên đổi" MỖI LẦN người dùng quay lại tab CRM (không chỉ lúc đăng nhập),
  // nên đã tải xong cho đúng người này chưa quá 5 phút thì thôi (28/12: 829 lượt tải / 57 lần mở app trong 95 phút).
  const lanHoSo = useRef(null)   // { uid, luc }: lần tải XONG gần nhất; đăng xuất thì xoá
  const [lanKiemTra, setLanKiemTra] = useState(0)   // tăng mỗi lần tải xong hồ sơ → đếm lại thông báo / việc cần nhắc
  useEffect(() => {
    const uid = session?.user?.id
    if (!uid) { lanHoSo.current = null; return }
    if (lanHoSo.current?.uid === uid && Date.now() - lanHoSo.current.luc < KIEM_TRA_HO_SO_MS) return
    let boQua = false
    if (lanHoSo.current?.uid !== uid) taiSanTrang(trangTuDiaChi(), uid)
    supabase.from('profiles').select('*').eq('id', uid).single()
      .then(async ({ data: hoSo, error }) => {
        // Leader: gắn thêm danh sách phòng quản lý (bảng leader_phong_ban)
        const data = hoSo?.role === 'leader' ? (await ganPhongQuanLy([hoSo]))[0] : hoSo
        if (boQua) return
        if (data) {
          lanHoSo.current = { uid, luc: Date.now() }
          // Hồ sơ không đổi gì → giữ nguyên object cũ, các trang khỏi tính / tải lại
          setProfileDaTai((cu) => (JSON.stringify(cu) === JSON.stringify(data) ? cu : data))
          setLoiHoSo(null)
          setLanKiemTra((n) => n + 1)
        }
        else setLoiHoSo({ uid, error })   // lỗi: giữ hồ sơ đang có (nếu có), không làm trắng trang
      })
    return () => { boQua = true }
  }, [session])

  // Đăng nhập xong vài giây thì tải sẵn mã của các trang còn lại (lúc rảnh) → bấm sang trang khác không phải chờ tải mã
  const daDangNhap = !!profile
  useEffect(() => {
    if (!daDangNhap) return
    const t = setTimeout(() => {
      for (const nap of Object.values(NAP_TRANG)) nap().catch(() => { /* lỗi mạng: lúc mở trang sẽ tải lại */ })
    }, 4000)
    return () => clearTimeout(t)
  }, [daDangNhap])

  const loadUnread = useCallback(async () => {
    if (!profile?.id) return
    const [{ data: notis }, { data: readRows }] = await Promise.all([
      // Đếm trên đúng 100 thông báo MỚI NHẤT mà trang Thông báo hiện (không sắp xếp thì database có thể trả thông báo cũ → số sai)
      supabase.from('notifications').select('id').order('created_at', { ascending: false }).limit(100),
      supabase.from('notification_reads').select('notification_id').eq('user_id', profile.id),
    ])
    const daDoc = new Set((readRows || []).map((r) => r.notification_id))
    setUnread((notis || []).filter((n) => !daDoc.has(n.id)).length)
  }, [profile])

  // oxlint-disable-next-line react/set-state-in-effect -- chỉ gán số sau khi tải xong, không vẽ lại liên tục
  useEffect(() => { loadUnread() }, [loadUnread, page, lanKiemTra])

  // Huy hiệu số việc cần nhắc ở mục Checklist (follow-up, khách cần gọi lại, báo cáo ADS).
  // Đếm lại phải tải toàn bộ khách → không làm mỗi lần chuyển trang:
  //  - đang ở trang Checklist: trang đó tải xong tự đưa số sang (nhanViecCan), App không tải lại;
  //  - chuyển trang khác: chỉ đếm lại nếu lần đếm trước đã quá 2 phút, và chờ 3 giây cho trang mới tải xong trước
  //    (quy tắc ở choDemLai trong lib/nhacViec.js). Số luôn gắn với người được đếm: đổi tài khoản thì đếm lại ngay,
  //    không hiện số của người trước.
  const lanDem = useRef(null)   // { uid, luc }
  const loadViecCan = useCallback(async () => {
    if (!profile?.id || laMarketing(profile)) return   // Marketing không có Checklist (SRS.3 CRM-16.03)
    const uid = profile.id
    lanDem.current = { uid, luc: Date.now() }
    try {
      const so = await demNhacViec(supabase, { isAdmin: laAdmin(profile), userId: uid, me: profile })
      setViecCan({ ...so, uid })
    } catch { /* bo qua, khong anh huong cac man khac */ }
  }, [profile])
  const nhanViecCan = useCallback((so) => {
    if (!so) { loadViecCan(); return }
    if (!profile?.id) return
    lanDem.current = { uid: profile.id, luc: Date.now() }
    setViecCan({ ...so, uid: profile.id })
  }, [loadViecCan, profile])
  const viecCanHien = viecCan.uid && viecCan.uid === profile?.id ? viecCan : VIEC_CAN_RONG

  useEffect(() => {
    const cho = choDemLai({ trang: page, lanDem: lanDem.current, uid: profile?.id })
    if (cho === null) return
    const t = setTimeout(loadViecCan, cho)
    return () => clearTimeout(t)
  }, [loadViecCan, page, profile?.id, lanKiemTra])

  if (session === undefined) return coPhien() ? <KhungApp trang={page} /> : <div className="min-h-screen bg-navy-950" />

  if (recovering && session) {
    return (
      <ResetPassword
        onDone={() => {
          setRecovering(false)
          window.history.replaceState({}, '', window.location.pathname)
        }}
      />
    )
  }

  if (!session) return <Login />

  if (profile && profile.active === false) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-navy-950 px-4 text-center text-white">
        <p className="font-display text-lg font-semibold">Tài khoản đã bị khoá</p>
        <p className="text-sm text-white/60">Liên hệ quản trị viên để được mở lại quyền truy cập.</p>
        <button
          onClick={() => supabase.auth.signOut()}
          className="rounded-xl bg-white/10 px-4 py-2 text-sm hover:bg-white/20"
        >
          Đăng xuất
        </button>
      </div>
    )
  }

  // Chờ có hồ sơ người đăng nhập rồi mới vẽ các trang: trang nào cũng cần biết "mình là ai"
  // (trước đây F5 ở trang Đào tạo đôi khi trắng trang vì trang vẽ trước khi hồ sơ tải xong).
  if (!profile) {
    if (loiHoSo?.uid !== session.user.id) return <KhungApp trang={page} />
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-navy-950 px-4 text-center text-white">
        <p className="font-display text-lg font-semibold">Không tải được thông tin tài khoản</p>
        <p className="text-sm text-white/60">{loiHoSo.error ? loiDeHieu(loiHoSo.error) : 'Tài khoản chưa có hồ sơ nhân sự. Liên hệ quản trị viên.'}</p>
        <div className="flex gap-2">
          <button onClick={() => window.location.reload()} className="rounded-xl bg-white/10 px-4 py-2 text-sm hover:bg-white/20">Thử lại</button>
          <button onClick={() => supabase.auth.signOut()} className="rounded-xl bg-white/10 px-4 py-2 text-sm hover:bg-white/20">Đăng xuất</button>
        </div>
      </div>
    )
  }

  // Marketing không xem được Checklist hôm nay (SRS.3 CRM-16.03): mở link #/checklist cũng về trang Khách hàng
  const trang = laMarketing(profile) && page === 'checklist' ? 'customers' : page

  return (
    <StatusProvider>
    <div className="flex min-h-screen bg-bg">
      <Sidebar
        current={trang}
        onNavigate={chuyenTrang}
        profile={profile}
        unreadCount={unread}
        viecCan={viecCanHien}
        onChangePassword={() => setRecovering(true)}
      />
      <Suspense fallback={<KhungTrang trang={trang} />}>
      {trang === 'checklist' && <ChecklistPage currentProfile={profile} onDoiViec={nhanViecCan} />}
      {trang === 'customers' && <CustomerList currentProfile={profile} />}
      {trang === 'baocao' && <BaoCaoPage currentProfile={profile} />}
      {trang === 'team' && laQuanLy(profile) && <TeamPage currentProfile={profile} />}
      {trang === 'pricing' && <BaoGiaPage currentProfile={profile} />}
      {trang === 'daotao' && <DaoTaoPage currentProfile={profile} />}
      {trang === 'camnang' && <CamNangPage />}
      {trang === 'documents' && <DocumentsPage currentProfile={profile} />}
      {trang === 'notifications' && profile && (
        <NotificationsPage currentProfile={profile} onRead={loadUnread} />
      )}
      </Suspense>
    </div>
    </StatusProvider>
  )
}

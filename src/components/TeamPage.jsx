import { useEffect, useState } from 'react'
import { UserPlus, Lock, Unlock, Pencil, Link2, Trash2, Building2, X, KeyRound, Search } from 'lucide-react'
import { supabase } from '../supabaseClient'
import { quenNhanSu, ganPhongQuanLy } from '../lib/nhanSu'
import { Button, Input, Select, Badge, Modal } from './ui'
import { DongBangCho, BaoCham, VachTaiNgam } from './choTai'
import { laAdmin, laLeader, laMarketing, laQuanLy, laSale, tenVaiTro, nhanSuXemDuoc, phongCuaNguoi } from '../lib/quyen'
import { loiDeHieu } from '../lib/loi'

const EMPTY = {
  full_name: '', email: '', password: '', ma_sale: '', role: 'sale', phong_ban: '',
  sdt: '', sdt_lam_viec: '', ngay_sinh: '', ngay_vao_cty: '', link_fb: '',
}

export default function TeamPage({ currentProfile }) {
  const [profiles, setProfiles] = useState([])
  const [all, setAll] = useState([])   // toàn bộ hồ sơ
  const [dsPB, setDsPB] = useState([])  // danh sách phòng ban do quản trị tạo
  const [moPB, setMoPB] = useState(false)
  const [loading, setLoading] = useState(true)
  const [taiNgam, setTaiNgam] = useState(false)   // tải lại sau khi lưu: giữ danh sách đang hiện, chỉ có vạch chạy trên đầu
  const [showCreate, setShowCreate] = useState(false)
  const [editing, setEditing] = useState(null)
  const [message, setMessage] = useState('')
  const [thongBao, setThongBao] = useState('')   // báo thành công (xanh)
  const [tim, setTim] = useState('')   // tìm theo tên, email, mã sale
  const [datMK, setDatMK] = useState(null)   // nhân sự đang đặt lại mật khẩu
  const [xoa, setXoa] = useState(null)       // nhân sự đang xoá (chọn người nhận khách)

  // oxlint-disable-next-line react-hooks/exhaustive-deps -- chỉ tải 1 lần khi mở trang
  useEffect(() => { load() }, [])

  async function load() {
    setTaiNgam(true)
    quenNhanSu()   // vừa thêm / sửa / khoá tài khoản -> các trang khác tải lại danh sách nhân sự mới
    const [{ data }, { data: pb }] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at'),
      supabase.from('phong_ban').select('ten').order('ten'),
    ])
    setDsPB((pb || []).map((x) => x.ten))
    const ds = await ganPhongQuanLy(data || [])
    setAll(ds)
    // Leader: nhân sự thuộc các phòng mình quản lý
    const xem = nhanSuXemDuoc(currentProfile, ds)
    setProfiles(xem ? ds.filter((p) => xem.has(p.id)) : ds)
    setLoading(false)
    setTaiNgam(false)
  }

  async function updateProfile(id, patch) {
    // Leader không sửa trực tiếp được hồ sơ người khác: đi qua hàm quản lý tài khoản (có kiểm tra team)
    const { data, error: fe } = laLeader(currentProfile)
      ? await supabase.functions.invoke('quan-ly-tai-khoa', { body: { action: 'update', id, patch } })
      : { data: null, error: null }
    if (laLeader(currentProfile)) {
      const m = data?.error || fe?.message
      if (m) { setMessage('Lỗi: ' + m); return }
      setMessage(''); load(); return
    }
    const { error } = await supabase.from('profiles').update(patch).eq('id', id)
    if (error) { setMessage('Lỗi: ' + loiDeHieu(error)); return }
    setMessage('')
    load()
  }

  // Đổi vai trò, có chặn trường hợp hệ thống không còn quản trị viên nào
  async function changeRole(p, newRole) {
    const soAdmin = profiles.filter((x) => laAdmin(x)).length
    if (laAdmin(p) && newRole !== 'admin' && soAdmin <= 1) {
      setMessage('Không thể hạ vai trò: hệ thống cần ít nhất một quản trị viên. Hãy nâng người khác lên Quản trị trước.')
      return
    }
    if (newRole === 'leader' && !p.phong_ban) {
      setMessage('Hãy bấm Sửa để nhập Phòng ban cho người này trước khi đặt làm Leader.')
      return
    }
    if (p.id === currentProfile.id && newRole !== 'admin') {
      const ok = window.confirm(
        'Bạn đang tự hạ vai trò của mình. Sau khi lưu, bạn sẽ mất quyền vào trang Nhân sự và chỉ thấy khách hàng của mình. Tiếp tục?'
      )
      if (!ok) return
    }
    // Marketing không thuộc phòng ban (SRS.3 CRM-16.01) → bỏ phòng đang ghi
    const { error } = await supabase.from('profiles').update(newRole === 'marketing' ? { role: newRole, phong_ban: null } : { role: newRole }).eq('id', p.id)
    if (error) { setMessage('Lỗi: ' + loiDeHieu(error)); return }
    // Thành leader: phòng đang ghi trên hồ sơ là phòng quản lý đầu tiên · thôi làm leader: bỏ danh sách phòng quản lý
    if (newRole === 'leader' || laLeader(p)) {
      const loi = await luuPhongQuanLy(p.id, newRole === 'leader' ? [p.phong_ban] : [])
      if (loi) { setMessage(loi); load(); return }
    }
    setMessage('')
    load()
  }

  const boDau = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
  const dsHienThi = tim.trim() ? profiles.filter((p) => [p.full_name, p.email, p.ma_sale].some((x) => boDau(x).includes(boDau(tim.trim())))) : profiles
  // Admin: thao tác với mọi người; leader: chỉ sale trong phòng mình (danh sách đã lọc theo phòng)
  const duocQuanLy = (p) => laAdmin(currentProfile) || laSale(p)

  if (!laQuanLy(currentProfile)) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-ink-600">Chỉ quản trị viên hoặc leader mới xem được trang này.</p>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <VachTaiNgam dang={!loading && taiNgam} />
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-8 py-5">
        <div>
          <h1 className="font-display text-xl font-bold text-navy-900">Nhân sự</h1>
          <p className="text-sm text-ink-600">{laLeader(currentProfile) ? `Tạo tài khoản sale và quản lý hồ sơ team ${phongCuaNguoi(currentProfile).join(', ')}` : 'Tạo tài khoản, quản lý hồ sơ và phân quyền cho team'}</p>
        </div>
        <div className="flex gap-2">
          {laAdmin(currentProfile) && (
            <Button variant="secondary" onClick={() => setMoPB(true)}>
              <Building2 size={16} /> Phòng ban
            </Button>
          )}
          <Button onClick={() => setShowCreate(true)}>
            <UserPlus size={16} /> Tạo tài khoản
          </Button>
        </div>
      </header>

      {message && <p className="mx-8 mt-4 rounded-lg bg-rose-50 px-4 py-2 text-sm text-rose-600">{message}</p>}
      {thongBao && <p className="mx-8 mt-4 rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-700">{thongBao}</p>}

      <div className="mx-8 mt-6 flex items-center gap-3">
        <div className="relative w-full max-w-sm">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
          <input value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm tên sale, email hoặc mã sale..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-coral-500" />
        </div>
        {tim.trim() && <span className="text-sm text-ink-600">{dsHienThi.length} / {profiles.length} nhân sự</span>}
      </div>

      {loading && <BaoCham className="mx-8 mt-3" />}
      <div className="mx-8 mb-6 mt-3 overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="w-full min-w-[900px] border-collapse text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-ink-400">
              <th className="border border-slate-200 bg-slate-50 px-5 py-3">Nhân sự</th>
              <th className="border border-slate-200 bg-slate-50 px-5 py-3">Phòng ban</th>
              <th className="border border-slate-200 bg-slate-50 px-5 py-3">Mã sale</th>
              <th className="border border-slate-200 bg-slate-50 px-5 py-3">Liên hệ</th>
              <th className="border border-slate-200 bg-slate-50 px-5 py-3">Ngày vào công ty</th>
              <th className="border border-slate-200 bg-slate-50 px-5 py-3">Vai trò</th>
              <th className="border border-slate-200 bg-slate-50 px-5 py-3">Trạng thái</th>
              <th className="border border-slate-200 bg-slate-50 px-5 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <DongBangCho soCot={8} soDong={10} td="border border-slate-200 px-5 py-3" cao="my-2.5 h-4" />
            ) : dsHienThi.length === 0 ? (
              <tr><td colSpan={8} className="px-5 py-8 text-center text-ink-400">Không tìm thấy nhân sự nào phù hợp.</td></tr>
            ) : dsHienThi.map((p) => {
              const isMe = p.id === currentProfile.id
              return (
                <tr key={p.id}>
                  <td className="border border-slate-200 px-5 py-3">
                    <p className="font-medium text-navy-900">
                      {p.full_name || '—'}
                      {isMe && <span className="ml-2 text-xs text-ink-400">(bạn)</span>}
                    </p>
                    <p className="text-xs text-ink-400">{p.email || '—'}</p>
                  </td>
                  <td className="border border-slate-200 px-5 py-3 text-ink-600">
                    {laLeader(p) && phongCuaNguoi(p).length
                      ? <><span className="text-xs text-ink-400">Quản lý: </span>{phongCuaNguoi(p).join(', ')}</>
                      : p.phong_ban || (laMarketing(p) ? <span className="text-ink-400">Không cần</span> : <span className="text-amber-600">Chưa có</span>)}
                  </td>
                  <td className="border border-slate-200 px-5 py-3 text-ink-600">{p.ma_sale || '—'}</td>
                  <td className="border border-slate-200 px-5 py-3">
                    <p className="text-ink-600">{p.sdt_lam_viec || p.sdt || '—'}</p>
                    {p.link_fb && (
                      <a href={p.link_fb} target="_blank" rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-teal-500 hover:underline">
                        <Link2 size={11} /> Facebook
                      </a>
                    )}
                  </td>
                  <td className="border border-slate-200 px-5 py-3 text-ink-600">{p.ngay_vao_cty || '—'}</td>
                  <td className="border border-slate-200 px-5 py-3">
                    {laAdmin(currentProfile) ? (
                      <Select value={p.role} onChange={(e) => changeRole(p, e.target.value)} className="w-32">
                        <option value="sale">Sale</option>
                        <option value="leader">Leader</option>
                        <option value="admin">Quản trị</option>
                        <option value="marketing">Marketing</option>
                      </Select>
                    ) : <span className="text-ink-600">{tenVaiTro(p.role)}</span>}
                  </td>
                  <td className="border border-slate-200 px-5 py-3">
                    <Badge className={p.active === false ? 'bg-rose-100 text-rose-600' : 'bg-emerald-100 text-emerald-700'}>
                      {p.active === false ? 'Đã khoá' : 'Đang hoạt động'}
                    </Badge>
                  </td>
                  <td className="border border-slate-200 whitespace-nowrap px-5 py-3 text-right">
                    {(laAdmin(currentProfile) || laSale(p)) && (
                    <button onClick={() => setEditing(p)}
                      className="mr-3 inline-flex items-center gap-1 text-xs text-ink-600 hover:text-coral-500">
                      <Pencil size={13} /> Sửa
                    </button>
                    )}
                    {!isMe && (laAdmin(currentProfile) || laSale(p)) && (
                      <button onClick={() => updateProfile(p.id, { active: p.active === false })}
                        className="inline-flex items-center gap-1 text-xs text-ink-600 hover:text-coral-500">
                        {p.active === false ? <><Unlock size={13} /> Mở khoá</> : <><Lock size={13} /> Khoá</>}
                      </button>
                    )}
                    {!isMe && duocQuanLy(p) && (
                      <button onClick={() => setDatMK(p)}
                        className="ml-3 inline-flex items-center gap-1 text-xs text-ink-600 hover:text-coral-500">
                        <KeyRound size={13} /> Đặt lại mật khẩu
                      </button>
                    )}
                    {!isMe && duocQuanLy(p) && (
                      <button onClick={() => { setThongBao(''); setXoa(p) }}
                        className="ml-3 inline-flex items-center gap-1 text-xs text-rose-500 hover:text-rose-700">
                        <Trash2 size={13} /> Xoá
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {datMK && <DatLaiMatKhauModal p={datMK} onClose={() => setDatMK(null)} />}
      {xoa && (
        <XoaNhanSuModal p={xoa} all={all} onClose={() => setXoa(null)}
          onDone={(tb) => { setXoa(null); setMessage(''); setThongBao(tb); load() }} />
      )}
      {showCreate && (
        <CreateAccountForm me={currentProfile} dsPhongBan={dsPB}
          onClose={() => setShowCreate(false)} onCreated={() => { setShowCreate(false); load() }} />
      )}
      {moPB && <PhongBanModal ds={dsPB} soNguoi={(ten) => all.filter((x) => x.phong_ban === ten).length} onClose={() => setMoPB(false)} onChanged={load} />}
      {editing && (
        <EditProfileForm profile={editing} isMe={editing.id === currentProfile.id} me={currentProfile}
          dsPhongBan={dsPB}
          onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load() }} />
      )}
    </div>
  )
}

// Lưu danh sách phòng quản lý của leader (bảng leader_phong_ban — chỉ quản trị ghi được). Trả câu lỗi, hoặc '' nếu xong.
async function luuPhongQuanLy(id, ds) {
  const baoLoi = (e) => (e.code === '42P01' || /leader_phong_ban|schema cache/i.test(e.message || '')
    ? 'Chưa lưu được phòng quản lý: cần chạy file SQL migration_52 trước.'
    : 'Chưa lưu được phòng quản lý: ' + loiDeHieu(e))
  const { error: e1 } = await supabase.from('leader_phong_ban').delete().eq('leader_id', id)
  if (e1) return baoLoi(e1)
  const hang = [...new Set(ds.filter(Boolean))].map((phong_ban) => ({ leader_id: id, phong_ban }))
  if (hang.length) {
    const { error: e2 } = await supabase.from('leader_phong_ban').insert(hang)
    if (e2) return baoLoi(e2)
  }
  return ''
}

// Leader: chọn NHIỀU phòng quản lý (SRS CRM-05.2). Phòng đầu tiên được ghi lên hồ sơ cho các chức năng cũ.
function PhongQuanLyField({ value, onChange, ds }) {
  const tatCa = [...new Set([...ds, ...value])]   // phòng cũ đã xoá khỏi danh sách vẫn hiện để không mất dữ liệu
  const bat = (x) => onChange(value.includes(x) ? value.filter((y) => y !== x) : [...value, x])
  return (
    <div className="col-span-2">
      <p className="mb-1.5 text-sm font-medium text-navy-900">Phòng quản lý * <span className="font-normal text-ink-400">(chọn một hoặc nhiều)</span></p>
      {tatCa.length === 0 ? <p className="text-sm text-ink-400">Chưa có phòng ban nào. Hãy tạo ở nút "Phòng ban".</p> : (
        <div className="flex flex-wrap gap-2">
          {tatCa.map((x) => (
            <label key={x} className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm ${value.includes(x) ? 'border-coral-500 bg-coral-50 text-navy-900' : 'border-slate-200 text-ink-600'}`}>
              <input type="checkbox" checked={value.includes(x)} onChange={() => bat(x)} /> {x}
            </label>
          ))}
        </div>
      )}
    </div>
  )
}

// Xoá nhân sự (SRS CRM-13): chọn người nhận toàn bộ khách → chuyển khách → khoá tài khoản (không xoá hẳn).
// Người nhận: xoá sale → leader quản lý phòng của sale đó hoặc quản trị; xoá leader / quản trị → quản trị.
function XoaNhanSuModal({ p, all, onClose, onDone }) {
  const [soKhach, setSoKhach] = useState(null)
  const [nhanId, setNhanId] = useState('')
  const [dang, setDang] = useState(false)
  const [loi, setLoi] = useState('')
  useEffect(() => {
    supabase.from('customers').select('id', { count: 'exact', head: true }).eq('sale_id', p.id)
      .then(({ count, error }) => setSoKhach(error ? null : count || 0))
  }, [p.id])
  const dangHoatDong = all.filter((x) => x.id !== p.id && x.active !== false)
  const dsNhan = [
    ...(laSale(p) ? dangHoatDong.filter((x) => laLeader(x) && !!p.phong_ban && phongCuaNguoi(x).includes(p.phong_ban)) : []),
    ...dangHoatDong.filter((x) => laAdmin(x)),
  ]
  const tenNhan = dsNhan.find((x) => x.id === nhanId)?.full_name || ''

  async function xacNhan(e) {
    e.preventDefault()
    if (!nhanId) { setLoi('Hãy chọn người nhận lại khách.'); return }
    const ten = p.full_name || p.email
    if (!window.confirm(`Chuyển ${soKhach ?? 'toàn bộ'} khách của "${ten}" cho ${tenNhan} và khoá tài khoản "${ten}"?`)) return
    setDang(true); setLoi('')
    const { data, error } = await supabase.functions.invoke('quan-ly-tai-khoa', { body: { action: 'delete', id: p.id, nhan_id: nhanId } })
    setDang(false)
    const m = data?.error || error?.message
    if (m) { setLoi(m); return }
    onDone(`Đã chuyển ${data?.so_khach ?? 0} khách của ${ten} cho ${tenNhan} và khoá tài khoản ${ten}.`)
  }

  return (
    <Modal title={`Xoá nhân sự: ${p.full_name || p.email}`} onClose={onClose}>
      <form onSubmit={xacNhan} className="space-y-4">
        <p className="text-sm text-ink-600">
          {soKhach === null ? 'Đang đếm số khách…' : <>Người này đang phụ trách <b>{soKhach.toLocaleString('vi-VN')}</b> khách.</>}{' '}
          Toàn bộ khách sẽ chuyển cho người nhận bên dưới, giữ nguyên trạng thái, lịch hẹn, báo giá và lịch sử chăm sóc.
          Sau đó tài khoản bị <b>khoá</b> (không đăng nhập được nữa, dữ liệu cũ vẫn giữ).
        </p>
        <Select label="Người nhận lại khách *" value={nhanId} onChange={(e) => setNhanId(e.target.value)}>
          <option value="">-- Chọn người nhận --</option>
          {dsNhan.map((x) => <option key={x.id} value={x.id}>{x.full_name || x.email} · {tenVaiTro(x.role)}</option>)}
        </Select>
        {dsNhan.length === 0 && <p className="text-sm text-amber-700">Không có người nhận hợp lệ (leader của phòng hoặc quản trị đang hoạt động).</p>}
        {loi && <p className="rounded-lg bg-rose-50 px-4 py-2 text-sm text-rose-600">{loi}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Huỷ</Button>
          <Button type="submit" disabled={dang || !nhanId}>{dang ? 'Đang chuyển...' : 'Chuyển khách & khoá tài khoản'}</Button>
        </div>
      </form>
    </Modal>
  )
}

function ProfileFields({ form, setForm }) {
  return (
    <>
      <Input label="Số điện thoại cá nhân" value={form.sdt}
        onChange={(e) => setForm({ ...form, sdt: e.target.value })} placeholder="09xx xxx xxx" />
      <Input label="Số điện thoại làm việc" value={form.sdt_lam_viec}
        onChange={(e) => setForm({ ...form, sdt_lam_viec: e.target.value })} placeholder="09xx xxx xxx" />
      <Input label="Ngày sinh" type="date" value={form.ngay_sinh || ''}
        onChange={(e) => setForm({ ...form, ngay_sinh: e.target.value })} />
      <Input label="Ngày vào công ty" type="date" value={form.ngay_vao_cty || ''}
        onChange={(e) => setForm({ ...form, ngay_vao_cty: e.target.value })} />
      <div className="col-span-2">
        <Input label="Link Facebook" value={form.link_fb}
          onChange={(e) => setForm({ ...form, link_fb: e.target.value })} placeholder="https://facebook.com/..." />
      </div>
    </>
  )
}

// Ô chọn phòng ban (danh sách do quản trị tạo ở nút "Phòng ban")
function PhongBanField({ value, onChange, ds, khoa, bat }) {
  const co = value && !ds.includes(value)   // phòng ban cũ đã bị xoá khỏi danh sách vẫn hiện để không mất dữ liệu
  return (
    <Select label={`Phòng ban${bat ? ' *' : ''}`} required={bat} disabled={khoa} value={value}
      onChange={(e) => onChange(e.target.value)} className={khoa ? 'bg-slate-50 text-ink-400' : ''}>
      <option value="">{ds.length ? '-- Chọn phòng ban --' : '-- Chưa có phòng ban nào --'}</option>
      {co && <option value={value}>{value}</option>}
      {ds.map((x) => <option key={x} value={x}>{x}</option>)}
    </Select>
  )
}

// Quản trị tạo / xoá phòng ban
function PhongBanModal({ ds, soNguoi, onClose, onChanged }) {
  const [ten, setTen] = useState('')
  const [loi, setLoi] = useState('')

  async function them(e) {
    e.preventDefault()
    const t = ten.trim()
    if (!t) return
    if (ds.some((x) => x.toLowerCase() === t.toLowerCase())) { setLoi('Phòng ban này đã có rồi.'); return }
    const { error } = await supabase.from('phong_ban').insert({ ten: t })
    if (error) { setLoi(error.message.includes('phong_ban') ? 'Cần chạy file SQL migration_37 trước.' : loiDeHieu(error)); return }
    setTen(''); setLoi(''); onChanged()
  }

  async function xoa(t) {
    if (soNguoi(t) > 0) { setLoi(`Còn ${soNguoi(t)} nhân sự thuộc "${t}". Hãy chuyển họ sang phòng ban khác trước khi xoá.`); return }
    if (!window.confirm(`Xoá phòng ban "${t}"?`)) return
    const { error } = await supabase.from('phong_ban').delete().eq('ten', t)
    if (error) { setLoi(loiDeHieu(error)); return }
    setLoi(''); onChanged()
  }

  return (
    <Modal title="Phòng ban (team)" onClose={onClose}>
      <form onSubmit={them} className="flex gap-2">
        <div className="flex-1"><Input value={ten} onChange={(e) => setTen(e.target.value)} placeholder="VD: Team Hà Nội" /></div>
        <Button type="submit">Thêm</Button>
      </form>
      {loi && <p className="mt-3 text-sm text-rose-600">{loi}</p>}
      <table className="mt-4 w-full border-collapse text-sm">
        <thead>
          <tr className="bg-slate-100 text-left font-semibold text-navy-900">
            <th className="border border-slate-200 px-4 py-2.5">Phòng ban</th>
            <th className="border border-slate-200 px-4 py-2.5 text-center">Số nhân sự</th>
            <th className="w-12 border border-slate-200 px-2 py-2.5" />
          </tr>
        </thead>
        <tbody>
          {ds.length === 0 ? (
            <tr><td colSpan={3} className="border border-slate-200 px-4 py-6 text-center text-ink-400">Chưa có phòng ban nào. Hãy thêm phòng ban đầu tiên.</td></tr>
          ) : ds.map((t) => (
            <tr key={t}>
              <td className="border border-slate-200 px-4 py-2.5 font-medium text-navy-900">{t}</td>
              <td className="border border-slate-200 px-4 py-2.5 text-center">{soNguoi(t)}</td>
              <td className="border border-slate-200 px-2 py-2.5 text-center">
                <button type="button" onClick={() => xoa(t)} className="text-ink-400 hover:text-rose-500" title="Xoá phòng ban"><X size={15} /></button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Modal>
  )
}

function CreateAccountForm({ me, dsPhongBan, onClose, onCreated }) {
  const leader = laLeader(me)
  // Leader chỉ tạo được sale, và sale luôn thuộc một trong các phòng leader quản lý
  const phongCuaToi = phongCuaNguoi(me)
  const [form, setForm] = useState({ ...EMPTY, phong_ban: leader ? (phongCuaToi[0] || '') : '', phong_quan_ly: [] })
  const laLeaderMoi = !leader && form.role === 'leader'
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const canPhongBan = form.role !== 'admin' && form.role !== 'marketing'   // quản trị, marketing: không cần phòng ban

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    if (leader && phongCuaToi.length === 0) { setSaving(false); setError('Hồ sơ của bạn chưa có phòng ban. Hãy nhờ quản trị viên cập nhật trước.'); return }
    const ten = (form.full_name || '').trim().replace(/\s+/g, ' ')
    if (ten.split(' ').length < 2) { setSaving(false); setError('Vui lòng nhập đầy đủ họ và tên (ít nhất 2 từ, ví dụ: Nguyễn Văn A).'); return }
    if (laLeaderMoi && form.phong_quan_ly.length === 0) { setSaving(false); setError('Vui lòng chọn ít nhất một phòng quản lý cho leader.'); return }
    if (canPhongBan && !laLeaderMoi && !(form.phong_ban || '').trim()) { setSaving(false); setError('Vui lòng chọn phòng ban cho sale này.'); return }

    const phongBan = laLeaderMoi ? form.phong_quan_ly[0] : canPhongBan ? form.phong_ban : ''
    const { data, error: fnError } = await supabase.functions.invoke('quan-ly-tai-khoa', {
      body: { action: 'create', profile: { ...form, full_name: ten, role: leader ? 'sale' : form.role, phong_ban: phongBan, phong_quan_ly: laLeaderMoi ? form.phong_quan_ly : [] } },
    })
    const msg = data?.error || fnError?.message
    if (msg) { setSaving(false); setError(msg); return }

    setSaving(false)
    onCreated()
  }

  return (
    <Modal title={leader ? `Tạo tài khoản sale cho team ${phongCuaToi.join(', ')}` : 'Tạo tài khoản mới'} onClose={onClose} wide>
      <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4">
        <Input label="Họ và tên *" required value={form.full_name}
          onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="Nguyễn Văn A" />
        <Input label="Email (Gmail) đăng nhập *" type="email" required value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="ten.sale@gmail.com" />
        {canPhongBan && !laLeaderMoi
          ? <PhongBanField value={form.phong_ban} onChange={(v) => setForm({ ...form, phong_ban: v })}
              ds={leader ? phongCuaToi : dsPhongBan} khoa={leader && phongCuaToi.length <= 1} bat />
          : <div />}
        <Input label="Mật khẩu *" required minLength={6} value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Ít nhất 6 ký tự" />
        <Input label="Mã sale" value={form.ma_sale}
          onChange={(e) => setForm({ ...form, ma_sale: e.target.value })} placeholder="VD: S01" />
        <div />

        <ProfileFields form={form} setForm={setForm} />

        {leader ? (
          <p className="col-span-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-ink-600">
            Tài khoản mới có vai trò <b>Sale</b>, thuộc phòng ban <b>{form.phong_ban || '—'}</b> của bạn. Sale chỉ thấy khách hàng của mình, còn bạn xem được cả team.
          </p>
        ) : (
          <div className="col-span-2">
            <Select label="Vai trò" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="sale">Sale — chỉ thấy khách của mình</option>
              <option value="leader">Leader — thấy toàn bộ team (phòng ban) của mình, tạo tài khoản sale cho team</option>
              <option value="admin">Quản trị — thấy toàn bộ công ty</option>
              <option value="marketing">Marketing — chỉ thấy khách Marketing, không cần phòng ban</option>
            </Select>
          </div>
        )}
        {laLeaderMoi && <PhongQuanLyField value={form.phong_quan_ly} onChange={(v) => setForm({ ...form, phong_quan_ly: v })} ds={dsPhongBan} />}

        <p className="col-span-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-ink-600">
          Bắt buộc: Họ tên, Email, Mật khẩu{canPhongBan ? ' và Phòng ban' : ''}. Các thông tin còn lại có thể bổ sung sau bằng nút Sửa.
          Nhớ gửi email và mật khẩu cho nhân viên để họ đăng nhập.
        </p>

        {error && <p className="col-span-2 text-sm text-rose-600">{error}</p>}

        <div className="col-span-2 flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Hủy</Button>
          <Button type="submit" disabled={saving}>{saving ? 'Đang tạo...' : 'Tạo tài khoản'}</Button>
        </div>
      </form>
    </Modal>
  )
}

function EditProfileForm({ profile, isMe, me, dsPhongBan, onClose, onSaved }) {
  const leader = laLeader(me)
  const [form, setForm] = useState({
    full_name: profile.full_name || '',
    ma_sale: profile.ma_sale || '',
    role: profile.role,
    phong_ban: profile.phong_ban || '',
    phong_quan_ly: phongCuaNguoi(profile),
    sdt: profile.sdt || '',
    sdt_lam_viec: profile.sdt_lam_viec || '',
    ngay_sinh: profile.ngay_sinh || '',
    ngay_vao_cty: profile.ngay_vao_cty || '',
    link_fb: profile.link_fb || '',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const canPhongBan = form.role !== 'admin' && form.role !== 'marketing'   // quản trị, marketing: không cần phòng ban
  const laLeaderSua = !leader && form.role === 'leader'   // quản trị đang sửa một leader: chọn nhiều phòng quản lý

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const ten = (form.full_name || '').trim().replace(/\s+/g, ' ')
    if (ten.split(' ').length < 2) { setSaving(false); setError('Vui lòng nhập đầy đủ họ và tên (ít nhất 2 từ, ví dụ: Nguyễn Văn A).'); return }
    if (laLeaderSua && form.phong_quan_ly.length === 0) { setSaving(false); setError('Vui lòng chọn ít nhất một phòng quản lý cho leader.'); return }
    if (!leader && canPhongBan && !laLeaderSua && !(form.phong_ban || '').trim()) { setSaving(false); setError('Vui lòng chọn phòng ban cho sale này.'); return }
    const patch = {
      full_name: ten,
      ma_sale: form.ma_sale || null,
      sdt: form.sdt || null,
      sdt_lam_viec: form.sdt_lam_viec || null,
      ngay_sinh: form.ngay_sinh || null,
      ngay_vao_cty: form.ngay_vao_cty || null,
      link_fb: form.link_fb || null,
    }
    if (!leader) {
      patch.role = form.role
      patch.phong_ban = laLeaderSua ? form.phong_quan_ly[0] : canPhongBan ? (form.phong_ban || null) : null
    }
    const { error: err } = leader
      ? await supabase.functions.invoke('quan-ly-tai-khoa', { body: { action: 'update', id: profile.id, patch } }).then(({ data, error: fe }) => ({ error: (data?.error || fe?.message) ? { message: data?.error || fe?.message } : null }))
      : await supabase.from('profiles').update(patch).eq('id', profile.id)
    if (err) { setSaving(false); setError(loiDeHieu(err)); return }
    // Quản trị: cập nhật danh sách phòng quản lý (thành / vẫn là leader → lưu danh sách; thôi làm leader → bỏ)
    if (!leader && (laLeaderSua || laLeader(profile))) {
      const loiPQL = await luuPhongQuanLy(profile.id, laLeaderSua ? form.phong_quan_ly : [])
      if (loiPQL) { setSaving(false); setError(loiPQL); return }
    }
    setSaving(false)
    onSaved()
  }

  return (
    <Modal title={`Hồ sơ: ${profile.full_name || profile.email}`} onClose={onClose} wide>
      <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4">
        <Input label="Họ và tên *" required value={form.full_name}
          onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
        <Input label="Email đăng nhập" value={profile.email || ''} disabled className="bg-slate-50 text-ink-400" />
        {canPhongBan && !laLeaderSua
          ? <PhongBanField value={form.phong_ban} onChange={(v) => setForm({ ...form, phong_ban: v })} ds={dsPhongBan} khoa={leader} bat />
          : <div />}
        <Input label="Mã sale" value={form.ma_sale}
          onChange={(e) => setForm({ ...form, ma_sale: e.target.value })} placeholder="VD: S01" />
        <p className="col-span-2 -mt-2 text-xs text-ink-400">Email đăng nhập không sửa được. Cần đổi thì tạo tài khoản mới.</p>

        <ProfileFields form={form} setForm={setForm} />

        {!leader && (
          <div className="col-span-2">
            <Select label="Vai trò" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="sale">Sale — chỉ thấy khách của mình</option>
              <option value="leader">Leader — thấy toàn bộ team (các phòng ban) mình quản lý</option>
              <option value="admin">Quản trị — thấy toàn bộ công ty</option>
              <option value="marketing">Marketing — chỉ thấy khách Marketing, không cần phòng ban</option>
            </Select>
            {isMe && form.role !== 'admin' && laAdmin(profile) && (
              <p className="mt-1 text-xs text-orange-600">
                Bạn đang tự hạ vai trò của mình. Sau khi lưu sẽ mất quyền quản trị.
              </p>
            )}
          </div>
        )}

        {laLeaderSua && (
          <PhongQuanLyField value={form.phong_quan_ly} onChange={(v) => setForm({ ...form, phong_quan_ly: v })} ds={dsPhongBan} />
        )}

        {error && <p className="col-span-2 text-sm text-rose-600">{error}</p>}

        <div className="col-span-2 flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Hủy</Button>
          <Button type="submit" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu hồ sơ'}</Button>
        </div>
      </form>
    </Modal>
  )
}

function DatLaiMatKhauModal({ p, onClose }) {
  const [mk, setMk] = useState('')
  const [dang, setDang] = useState(false)
  const [loi, setLoi] = useState('')
  const [xong, setXong] = useState(false)

  async function luu(e) {
    e.preventDefault()
    setDang(true); setLoi('')
    const { data, error } = await supabase.functions.invoke('quan-ly-tai-khoa', { body: { action: 'reset_password', id: p.id, password: mk } })
    setDang(false)
    const m = data?.error || error?.message
    if (m) { setLoi(m); return }
    setXong(true)
  }

  return (
    <Modal title={`Đặt lại mật khẩu: ${p.full_name || p.email}`} onClose={onClose}>
      {xong ? (
        <div className="space-y-4">
          <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">Đã đặt mật khẩu mới. Hãy gửi mật khẩu này cho {p.full_name || 'nhân sự'} và dặn đổi lại sau khi đăng nhập.</p>
          <div className="flex justify-end"><Button onClick={onClose}>Đóng</Button></div>
        </div>
      ) : (
        <form onSubmit={luu} className="space-y-4">
          <Input label="Mật khẩu mới *" required minLength={6} value={mk} onChange={(e) => setMk(e.target.value)} placeholder="Ít nhất 6 ký tự" />
          {loi && <p className="rounded-lg bg-rose-50 px-4 py-2 text-sm text-rose-600">{loi}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>Huỷ</Button>
            <Button type="submit" disabled={dang}>{dang ? 'Đang lưu...' : 'Đặt mật khẩu'}</Button>
          </div>
        </form>
      )}
    </Modal>
  )
}

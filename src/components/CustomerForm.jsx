// Form "Thêm khách hàng mới" (sửa khách làm ở tab Thông tin trong hồ sơ — CustomerDetail).
// SRS.3: Phân loại (Marketing / Tự tìm theo vai trò), nguồn đổi theo loại, Dịch vụ quan tâm, Sale phụ trách bắt buộc.
import { useEffect, useState } from 'react'
import { TriangleAlert, Upload } from 'lucide-react'
import { supabase } from '../supabaseClient'
import { Modal, Input, Select, Button, Badge, ChonTinh } from './ui'
import { useTrangThai } from '../lib/StatusContext'
import { KENH_NGUON_OPTIONS, NGUON_MKT_OPTIONS, PHAN_LOAI_OPTIONS, DICH_VU_OPTIONS } from '../lib/constants'
import { maChuaLienHe } from '../lib/nhacViec'
import { homNayLocal } from '../lib/ngay'
import { chuanSo, kiemTraSdt } from '../lib/sdt'
import { loiDeHieu } from '../lib/loi'
import { layNhanSu } from '../lib/nhanSu'
import { laMarketing, laSale, dsNguoiPhuTrach } from '../lib/quyen'

export default function CustomerForm({ profiles, currentProfile, onClose, onSaved, onTaiFile }) {
  const { options: TRANG_THAI, statuses, tenTrangThai, classTrangThai } = useTrangThai()
  // Khách mới luôn bắt đầu ở "Chưa liên hệ", không cho chọn (SRS CRM-04.1) — mở khoá trong hồ sơ khi đã có cuộc gọi nghe máy
  const maMoi = maChuaLienHe(statuses)[0] || 'chua_lien_he'
  // Phân loại theo vai trò người tạo (SRS.3 CRM-17.01): Marketing chỉ tạo khách Marketing, vai trò khác chỉ tạo Tự tìm
  const mkt = laMarketing(currentProfile)
  const phanLoai = mkt ? 'marketing' : 'tu_tim'
  // Sale chỉ được tạo khách cho chính mình (RLS customers_insert) → ô Sale phụ trách chỉ có tên họ, chọn sẵn.
  // Quản trị / Leader / Marketing vẫn để trống mặc định và phải tự chọn (SRS.3 CRM-17.04).
  const sale = laSale(currentProfile)
  const [form, setForm] = useState({
    ten_khach: '',
    khu_vuc: '',
    link_fb: '',
    link_shop: '',
    sdt: '',
    nganh_hang: '',
    nguon: '',           // Nguồn data MKT (khách Marketing) hoặc Nguồn tự tìm (khách Tự tìm)
    dich_vu: '',         // Dịch vụ quan tâm: Ký gửi / Order (bắt buộc, mặc định trống)
    sale_id: sale ? currentProfile.id : '',   // Sale phụ trách: bắt buộc, mặc định trống (sale: chính mình)
    ngay_cham_soc_tiep_theo: '',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [khachTrung, setKhachTrung] = useState(null)
  const [dangKiemTra, setDangKiemTra] = useState(false)
  const [saleList, setSaleList] = useState({})
  const dsNguon = mkt ? NGUON_MKT_OPTIONS : KENH_NGUON_OPTIONS
  const dsPhuTrach = sale
    ? [{ id: currentProfile.id, nhan: currentProfile.full_name || currentProfile.email || 'Tôi' }]
    : dsNguoiPhuTrach(profiles, form.sale_id)

  const daChot = !!khachTrung?.daChot   // chỉ khách đã CHỐT mới chặn lưu
  const loiSdt = kiemTraSdt(form.sdt)

  // Kiểm tra trùng số điện thoại ngay khi gõ
  useEffect(() => {
    const so = chuanSo(form.sdt)
    // oxlint-disable-next-line react/set-state-in-effect -- số chưa đủ dài: xoá ngay cảnh báo trùng cũ
    if (so.length < 8) { setKhachTrung(null); return }
    setDangKiemTra(true)
    const t = setTimeout(async () => {
      const { data } = await supabase.rpc('tim_khach_theo_sdt', { p_sdt: form.sdt })
      const ds = data || []
      // Ưu tiên báo khách đã chốt; không thì lấy hồ sơ trùng đầu tiên
      const trung = ds.find((k) => k.da_chot) || ds[0] || null
      // Gộp thông tin (nếu được phép xem) với cờ: đã chốt / có xem được hồ sơ không / có thông tin không
      // (tài khoản Marketing không được xem thông tin khách Tự tìm, kể cả khách đã chốt — chỉ biết là đã chốt)
      setKhachTrung(trung ? { ...(trung.thong_tin || {}), id: trung.id, daChot: trung.da_chot, xemDuoc: trung.xem_duoc, coThongTin: !!trung.thong_tin, soHoSo: ds.length } : null)
      const sid = trung?.thong_tin?.sale_id
      if (sid && !saleList[sid]) {
        const { data: dsNhanSu } = await layNhanSu()
        const p = (dsNhanSu || []).find((x) => x.id === sid)
        if (p) setSaleList((old) => ({ ...old, [p.id]: p.full_name }))
      }
      setDangKiemTra(false)
    }, 500)
    return () => clearTimeout(t)
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- chỉ kiểm tra lại khi SĐT đổi
  }, [form.sdt])

  async function handleSubmit(e) {
    e.preventDefault()
    if (daChot) {
      setError('Số điện thoại này thuộc về khách đã chốt. Vui lòng dùng số khác hoặc liên hệ quản lý.')
      return
    }
    if (loiSdt) { setError(loiSdt); return }
    if (!form.nguon) { setError(mkt ? 'Vui lòng chọn Nguồn data MKT.' : 'Vui lòng chọn Nguồn tự tìm.'); return }
    if (!form.dich_vu) { setError('Vui lòng chọn Dịch vụ quan tâm.'); return }
    if (!form.sale_id) { setError('Vui lòng chọn Sale phụ trách.'); return }
    if (form.ngay_cham_soc_tiep_theo && form.ngay_cham_soc_tiep_theo < homNayLocal()) {
      setError('Ngày chăm sóc tiếp theo không được là ngày đã qua.'); return
    }
    setSaving(true)
    setError('')
    const payload = {
      ten_khach: form.ten_khach.trim(),
      sdt: form.sdt ? chuanSo(form.sdt) : '',
      nganh_hang: form.nganh_hang,
      khu_vuc: form.khu_vuc || null,
      link_fb: form.link_fb || null,
      link_shop: form.link_shop || null,
      ngay_cham_soc_tiep_theo: form.ngay_cham_soc_tiep_theo || null,
      sale_id: form.sale_id,
      trang_thai_cham_soc: maMoi,
      loai_khach: 'moi',
      phan_loai: phanLoai,
      nguon_khach: mkt ? 'marketing' : 'tu_tim',   // cột cũ, giữ cho khớp phân loại
      kenh_nguon: mkt ? null : form.nguon,
      nguon_mkt: mkt ? form.nguon : null,
      dich_vu: [form.dich_vu],
    }
    const { error } = await supabase.from('customers').insert(payload).select().single()
    setSaving(false)
    if (error) {
      setError(error.message.includes('SDT_TRUNG')
        ? 'Số điện thoại này đã thuộc về một khách hàng khác trong hệ thống.'
        : loiDeHieu(error))
      return
    }
    onSaved(null)
  }

  const dat = (k) => (e) => setForm({ ...form, [k]: e.target?.value ?? e })

  return (
    <Modal title="Thêm khách hàng mới" onClose={onClose} wide>
      <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4">
        <Input label="Tên khách hàng *" required value={form.ten_khach} onChange={dat('ten_khach')} />
        <Select label="Phân loại *" value={phanLoai} disabled
          title={mkt ? 'Tài khoản Marketing chỉ tạo được khách Marketing' : 'Chỉ tài khoản Marketing mới tạo được khách Marketing'}
          className="cursor-not-allowed bg-slate-100 text-ink-600">
          {PHAN_LOAI_OPTIONS.map((o) => <option key={o.value} value={o.value} disabled={o.value !== phanLoai}>{o.label}</option>)}
        </Select>

        <Select label={mkt ? 'Nguồn data MKT *' : 'Nguồn tự tìm *'} value={form.nguon} onChange={dat('nguon')}>
          <option value="">-- Chọn nguồn --</option>
          {dsNguon.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
        <div>
          <Input label="Số điện thoại" value={form.sdt}
            onChange={(e) => setForm({ ...form, sdt: e.target.value.replace(/[\s.-]/g, '') })}
            className={loiSdt ? 'border-rose-400 bg-rose-50' : khachTrung ? 'border-amber-400 bg-amber-50' : ''} />
          {loiSdt ? <p className="mt-1 text-xs text-rose-600">{loiSdt}</p>
            : dangKiemTra && <p className="mt-1 text-xs text-ink-400">Đang kiểm tra trùng...</p>}
        </div>

        <Input label="Ngành hàng" value={form.nganh_hang} onChange={dat('nganh_hang')} placeholder="Thời trang, mỹ phẩm..." />
        <Select label="Dịch vụ quan tâm *" value={form.dich_vu} onChange={dat('dich_vu')}>
          <option value="">-- Chọn dịch vụ --</option>
          {DICH_VU_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>

        <ChonTinh label="Khu vực khách ở (tỉnh / thành)" value={form.khu_vuc}
          onChange={(v) => setForm({ ...form, khu_vuc: v })} />
        <Select label="Trạng thái chăm sóc" value={maMoi} disabled
          title='Khách mới luôn là "Chưa liên hệ". Đổi được trong hồ sơ khách sau khi có cuộc gọi nghe máy.'
          className="cursor-not-allowed bg-slate-100 text-ink-600">
          {TRANG_THAI.map((o) => <option key={o.ma} value={o.ma}>{o.ten}</option>)}
        </Select>

        <Input label="Link Facebook" value={form.link_fb} onChange={dat('link_fb')} placeholder="https://facebook.com/..." />
        <Input label="Link shop" value={form.link_shop} onChange={dat('link_shop')} placeholder="https://shopee.vn/... hoặc TikTok Shop" />

        <Select label="Sale phụ trách *" value={form.sale_id} onChange={dat('sale_id')} disabled={sale}>
          <option value="">-- Chọn người phụ trách --</option>
          {dsPhuTrach.map((o) => <option key={o.id} value={o.id}>{o.nhan}</option>)}
        </Select>
        <Input label="Ngày chăm sóc tiếp theo" type="date" min={homNayLocal()} value={form.ngay_cham_soc_tiep_theo}
          onChange={dat('ngay_cham_soc_tiep_theo')} />

        {khachTrung && (
          <div className={`col-span-2 rounded-xl border p-4 ${daChot ? 'border-rose-300 bg-rose-50' : 'border-amber-300 bg-amber-50'}`}>
            <div className={`flex items-center gap-2 ${daChot ? 'text-rose-800' : 'text-amber-900'}`}>
              <TriangleAlert size={16} />
              <p className="text-sm font-semibold">
                {daChot
                  ? khachTrung.coThongTin
                    ? `⚠ Khách hàng này ĐÃ CHỐT rồi — của ${saleList[khachTrung.sale_id] || 'sale khác'} (${tenTrangThai(khachTrung.trang_thai_cham_soc)})`
                    : '⚠ Số điện thoại này thuộc về một khách ĐÃ CHỐT'
                  : 'Số điện thoại này đã có trong hệ thống (trùng data), bạn vẫn lưu được'}
              </p>
            </div>
            {khachTrung.coThongTin ? (
              <div className="mt-3 rounded-lg bg-white/70 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-display font-semibold text-navy-900">{khachTrung.ten_khach}</p>
                    <p className="text-xs text-ink-400">{khachTrung.ma_khach} · {khachTrung.sdt}</p>
                  </div>
                  <Badge className={classTrangThai(khachTrung.trang_thai_cham_soc)}>
                    {tenTrangThai(khachTrung.trang_thai_cham_soc)}
                  </Badge>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-ink-600">
                  <span>Sale phụ trách: <b className="text-navy-900">{saleList[khachTrung.sale_id] || 'Chưa gán'}</b></span>
                  <span>Ngành hàng: <b className="text-navy-900">{khachTrung.nganh_hang || '—'}</b></span>
                  <span>Liên hệ gần nhất: <b className="text-navy-900">{khachTrung.ngay_lien_he_gan_nhat || '—'}</b></span>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-sm text-amber-900">Số này đã có trong hệ thống ({khachTrung.soHoSo} hồ sơ). Hồ sơ khác không hiển thị cho bạn.</p>
            )}
            <p className={`mt-3 text-xs ${daChot ? 'text-rose-700' : 'text-amber-800'}`}>
              {daChot
                ? 'Khách đã chốt nên không thể tạo trùng số. Hãy dùng số khác hoặc liên hệ quản lý.'
                : 'Bạn vẫn có thể lưu. Hồ sơ của bạn tách riêng, chỉ người phụ trách, quản lý và quản trị xem được.'}
            </p>
          </div>
        )}

        {error && <p className="col-span-2 text-sm text-rose-600">{error}</p>}

        <div className="col-span-2 mt-2 flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Hủy</Button>
          <Button type="submit" disabled={saving || daChot}>
            {saving ? 'Đang lưu...' : daChot ? 'Khách đã chốt, không lưu được' : 'Lưu khách hàng'}
          </Button>
        </div>

        {onTaiFile && (
          <div className="col-span-2 mt-1 flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-navy-900">Có nhiều khách?</p>
              <p className="text-xs text-ink-600">Thêm nhiều khách cùng lúc từ file Excel hoặc CSV</p>
              <p className="text-xs text-ink-400">(Hiện tại chỉ áp dụng đối với KH tự tìm)</p>
            </div>
            <Button type="button" variant="secondary" onClick={onTaiFile} disabled={mkt}
              title={mkt ? 'Tài khoản Marketing không tải file khách được' : undefined}>
              <Upload size={16} /> Tải file lên
            </Button>
          </div>
        )}
      </form>
    </Modal>
  )
}

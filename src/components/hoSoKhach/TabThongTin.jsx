// Tab "Thông tin" trong hồ sơ khách: form sửa thông tin (hoặc chỉ xem nếu không có quyền sửa)
// + cảnh báo số điện thoại có nhiều hồ sơ. Trạng thái form nằm ở CustomerDetail để chuyển tab không mất chữ đang gõ.
import { useEffect, useState } from 'react'
import { supabase } from '../../supabaseClient'
import { laLeader, laMarketing, locNhanSu, dsNguoiPhuTrach } from '../../lib/quyen'
import { tinhKemMien, KENH_NGUON_OPTIONS, NGUON_MKT_OPTIONS, PHAN_LOAI_OPTIONS, DICH_VU_OPTIONS, LY_DO_BO_OPTIONS, phanLoaiCua, labelOf } from '../../lib/constants'
import { kiemTraSdt } from '../../lib/sdt'
import { homNayLocal } from '../../lib/ngay'
import { Button, Select, Input, ChonTinh, ChonTimKiem } from '../ui'

// nhacNgay: bôi đỏ ô Chăm sóc tiếp theo (vừa tự điền +7 ngày khi chuyển sang báo giá / hẹn đi đơn)
// coKenhNguon: database đã có cột Nguồn khách hàng (đã chạy migration 51)
// hienLyDoBo: đang chọn trạng thái "KH bỏ" → hiện ô Lý do bỏ + Ghi chú KH bỏ (SRS.3 CRM-18.01)
export default function TabThongTin({ customer, suaDuoc, formTT, setFormTT, onLuu, dangLuuTT, luuXongTT, loiTT, nhacNgay, coKenhNguon, hienLyDoBo, currentProfile, profiles, roiHoSoDuoc }) {
  const loiSdt = kiemTraSdt(formTT.sdt)
  const mkt = formTT.phan_loai === 'marketing'
  const dsPhuTrach = dsNguoiPhuTrach(laLeader(currentProfile) ? locNhanSu(currentProfile, profiles) : profiles, formTT.sale_id)
  const nguonDaLuu = phanLoaiCua(customer) === 'marketing'
    ? labelOf(NGUON_MKT_OPTIONS, customer.nguon_mkt) : labelOf(KENH_NGUON_OPTIONS, customer.kenh_nguon)
  // 16/12/2026 (database chặn ở migration 60): Phân loại chốt khi tạo, không ai đổi được, kể cả Quản trị.
  // Nguồn data MKT chỉ tài khoản Marketing đổi được; Nguồn tự tìm ai sửa được khách thì đổi được.
  const khoaNguonMkt = !laMarketing(currentProfile)
  const lopKhoa = 'cursor-not-allowed bg-slate-100 text-ink-600'
  return (
    <>
      {customer.sdt && <HoSoTrung customer={customer} roiHoSoDuoc={roiHoSoDuoc} />}
      {suaDuoc ? (
        <form onSubmit={onLuu} className="space-y-5">
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            <Input label="Tên khách hàng" value={formTT.ten_khach}
              onChange={(e) => setFormTT({ ...formTT, ten_khach: e.target.value })} />
            <Select label="Phân loại" value={formTT.phan_loai} disabled
              title="Phân loại đã chốt khi tạo khách, không đổi được" className={lopKhoa}>
              {PHAN_LOAI_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
            {mkt ? (
              <Select label="Nguồn data MKT *" value={formTT.nguon_mkt} disabled={khoaNguonMkt} className={khoaNguonMkt ? lopKhoa : ''}
                title={khoaNguonMkt ? 'Chỉ tài khoản Marketing đổi được Nguồn data MKT' : undefined}
                onChange={(e) => setFormTT({ ...formTT, nguon_mkt: e.target.value })}>
                <option value="">-- Chọn nguồn --</option>
                {NGUON_MKT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
            ) : coKenhNguon && (
              <Select label="Nguồn tự tìm" value={formTT.kenh_nguon}
                onChange={(e) => setFormTT({ ...formTT, kenh_nguon: e.target.value })}>
                <option value="">-- Chọn nguồn --</option>
                {KENH_NGUON_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
            )}
            <Select label="Dịch vụ quan tâm" value={formTT.dich_vu?.[0] || ''}
              onChange={(e) => setFormTT({ ...formTT, dich_vu: e.target.value ? [e.target.value] : [] })}>
              <option value="">-- Chọn dịch vụ --</option>
              {DICH_VU_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
            <Input label="Link Facebook" value={formTT.link_fb}
              onChange={(e) => setFormTT({ ...formTT, link_fb: e.target.value })} />
            <Input label="Link shop" value={formTT.link_shop}
              onChange={(e) => setFormTT({ ...formTT, link_shop: e.target.value })} />
            <ChonTinh label="Khu vực khách ở" value={formTT.khu_vuc}
              onChange={(v) => setFormTT({ ...formTT, khu_vuc: v })} />
            <div>
              <Input label="Số điện thoại" value={formTT.sdt}
                onChange={(e) => setFormTT({ ...formTT, sdt: e.target.value.replace(/[\s.-]/g, '') })}
                className={loiSdt ? 'border-rose-400 bg-rose-50' : ''} />
              {loiSdt && <p className="mt-1 text-xs text-rose-600">{loiSdt}</p>}
            </div>
            <Input label="Ngành hàng" value={formTT.nganh_hang}
              onChange={(e) => setFormTT({ ...formTT, nganh_hang: e.target.value })} />
            <ChonTimKiem label="Sale phụ trách" value={formTT.sale_id} trong="-- Chưa gán --"
              onChange={(v) => setFormTT({ ...formTT, sale_id: v })}
              options={dsPhuTrach.map((o) => ({ value: o.id, label: o.nhan }))} />
            <div>
              {/* Lịch không cho chọn ngày đã qua. Khách cũ đang có ngày quá hạn: lấy ngày đó làm mốc, để form vẫn lưu được */}
              <Input label="Chăm sóc tiếp theo" type="date" value={formTT.ngay_cham_soc_tiep_theo}
                min={customer.ngay_cham_soc_tiep_theo && customer.ngay_cham_soc_tiep_theo < homNayLocal() ? customer.ngay_cham_soc_tiep_theo : homNayLocal()}
                onChange={(e) => setFormTT({ ...formTT, ngay_cham_soc_tiep_theo: e.target.value })}
                className={nhacNgay ? 'border-rose-500! bg-rose-50 ring-2 ring-rose-200' : ''} />
              {nhacNgay && <p className="mt-1 text-xs text-rose-600">Đã tự điền hôm nay + 7 ngày, có thể sửa. Bắt buộc với trạng thái này.</p>}
            </div>
          </div>

          {hienLyDoBo && (
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border border-rose-200 bg-rose-50/60 p-3">
              <Select label="Lý do bỏ *" value={formTT.ly_do_bo}
                onChange={(e) => setFormTT({ ...formTT, ly_do_bo: e.target.value })}>
                <option value="">-- Chọn lý do --</option>
                {LY_DO_BO_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
              <div className="col-span-2">
                <label className="mb-1.5 block text-sm font-medium text-navy-900">Ghi chú KH bỏ *</label>
                <textarea value={formTT.ghi_chu_bo} rows={3} placeholder="Ghi chú chi tiết lý do khách bỏ"
                  onChange={(e) => setFormTT({ ...formTT, ghi_chu_bo: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-coral-500" />
              </div>
            </div>
          )}

          <div className="flex items-center gap-3">
            <Button type="submit" disabled={dangLuuTT || !!loiSdt}>
              {dangLuuTT ? 'Đang lưu...' : 'Lưu thông tin'}
            </Button>
            {luuXongTT && <span className="text-sm text-emerald-600">{luuXongTT}</span>}
            {loiTT && <span className="text-sm text-rose-600">{loiTT}</span>}
          </div>
        </form>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <Field label="Số điện thoại" value={customer.sdt} />
            <Field label="Phân loại" value={labelOf(PHAN_LOAI_OPTIONS, phanLoaiCua(customer))} />
            <Field label={phanLoaiCua(customer) === 'marketing' ? 'Nguồn data MKT' : 'Nguồn tự tìm'} value={nguonDaLuu} />
            <Field label="Dịch vụ quan tâm" value={(customer.dich_vu || []).map((v) => labelOf(DICH_VU_OPTIONS, v)).join(', ')} />
            <Field label="Ngành hàng" value={customer.nganh_hang} />
            <Field label="Khu vực khách ở" value={tinhKemMien(customer.khu_vuc)} />
            <Field label="Chăm sóc tiếp theo" value={customer.ngay_cham_soc_tiep_theo} />
            {(customer.ly_do_bo || customer.ghi_chu_bo) && (
              <Field label="Lý do bỏ" value={[labelOf(LY_DO_BO_OPTIONS, customer.ly_do_bo), customer.ghi_chu_bo].filter(Boolean).join(': ')} />
            )}
          </div>
        </div>
      )}
    </>
  )
}

export function Field({ label, value }) {
  return (
    <div>
      <p className="text-ink-400">{label}</p>
      <p className="font-medium text-navy-900">{value || '—'}</p>
    </div>
  )
}

// Khung cảnh báo: số điện thoại này có nhiều hồ sơ (do nhiều sale điền)
function HoSoTrung({ customer, roiHoSoDuoc }) {
  const [ds, setDs] = useState([])
  useEffect(() => {
    let huy = false
    supabase.rpc('ho_so_trung_sdt', { p_sdt: customer.sdt }).then(({ data }) => { if (!huy) setDs(data || []) })
    return () => { huy = true }
  }, [customer.id, customer.sdt])
  if (ds.length < 2) return null
  // Hồ sơ được xem, hoặc đã chốt mà vẫn được thấy thông tin (tài khoản Marketing không thấy thông tin khách Tự tìm)
  const hien = ds.filter((r) => r.xem_duoc || (r.da_chot && r.trang_thai))
  const an = ds.length - hien.length
  const th = 'border border-amber-200 bg-amber-100/60 px-2 py-1.5 text-left font-medium text-amber-900'
  const td = 'border border-amber-200 px-2 py-1.5'
  const ngay = (v) => (v ? new Date(v).toLocaleDateString('vi-VN') : 'Chưa có')
  return (
    <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3">
      <p className="mb-2 text-sm font-medium text-amber-900">Số {customer.sdt} có {ds.length} hồ sơ trong hệ thống</p>
      <table className="w-full border-collapse bg-white text-xs">
        <thead><tr>
          <th className={th}>Sale</th><th className={th}>Phòng</th><th className={th}>Trạng thái</th>
          <th className={th}>Liên hệ gần nhất</th><th className={th}>Ngày tạo</th><th className={th}></th>
        </tr></thead>
        <tbody>
          {hien.map((r) => {
            const dangXem = r.id === customer.id
            return (
              <tr key={r.id} className={dangXem ? 'bg-sky-50' : r.da_chot ? 'bg-emerald-50' : ''}>
                <td className={`${td} font-medium`}>{r.sale_ten || '—'}</td>
                <td className={td}>{r.phong_ban || '—'}</td>
                <td className={`${td} ${r.da_chot ? 'font-medium text-emerald-700' : ''}`}>{r.trang_thai || '—'}</td>
                <td className={td}>{ngay(r.lien_he_gan_nhat)}</td>
                <td className={td}>{ngay(r.ngay_tao)}</td>
                <td className={td}>
                  {dangXem ? <span className="text-sky-700">Đang xem</span>
                    : r.xem_duoc ? <button type="button" className="text-sky-700 hover:underline" onClick={() => { if (!roiHoSoDuoc || roiHoSoDuoc()) window.dispatchEvent(new CustomEvent('mo-ho-so', { detail: r.id })) }}>Mở hồ sơ</button>
                    : null}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {an > 0 && <p className="mt-2 text-xs text-amber-800">+ {an} hồ sơ khác (không hiển thị)</p>}
    </div>
  )
}

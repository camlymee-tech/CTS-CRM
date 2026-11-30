// Extension Callio quét chữ trên trang và gắn nút "Gọi từ callio" sau mọi đoạn 10–13 chữ số
// (bắt nhầm cả MST, số tiền…). Copy ra sẽ dính chữ, vd. "4001331788Gọi từ callio".
// Web CRM chỉ dùng khung gọi của extension (nút tròn + iframe #callio-extension), không cần nút này
// → thấy nút nào được gắn vào trang là gỡ ngay. Khung gọi không bị ảnh hưởng.
const CHU_NUT = 'Gọi từ callio'

function laNutCallio(node) {
  return node.nodeType === 1 && node.tagName === 'BUTTON' && node.textContent === CHU_NUT
}

export function chanNutCallio() {
  if (typeof MutationObserver === 'undefined' || !document.body) return
  // Gỡ nút đã có sẵn (nếu extension chạy trước)
  document.body.querySelectorAll('button').forEach((b) => { if (laNutCallio(b)) b.remove() })
  // Theo dõi và gỡ nút mới gắn
  new MutationObserver((ds) => {
    for (const m of ds) {
      for (const node of m.addedNodes) if (laNutCallio(node)) node.remove()
    }
  }).observe(document.body, { childList: true, subtree: true })
}

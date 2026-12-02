import { X } from 'lucide-react'

export function PolaroidModal({ open, name, onClose }) {
  return (
    <>
      {open && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 px-6"
        >
          <div
            className="relative w-full max-w-[280px] rounded-2xl border border-border-warm bg-walnut p-5"
          >
            <button
              type="button"
              onClick={onClose}
              className="absolute right-3 top-3 text-warm-gray"
              aria-label="关闭"
            >
              <X className="h-4 w-4" />
            </button>
            <p className="text-xs text-amber">冲印成功</p>
            <h2 className="mt-1 text-lg text-parchment">与 {name} 同频匹配</h2>
            <p className="mt-2 text-sm leading-relaxed text-warm-gray">
              拍立得已吐出，对方已进入 48h 实验室。去完成三关微剧本，让头像逐步显影吧。
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 w-full rounded-xl bg-amber py-2.5 text-sm font-medium text-charcoal"
            >
              进入实验室
            </button>
          </div>
        </div>
      )}
    </>
  )
}
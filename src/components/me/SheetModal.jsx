import { X } from 'lucide-react'

export function SheetModal({ open, title, onClose, children, tall, pinToViewport }) {
  const overlayPos = pinToViewport ? 'fixed' : 'absolute'
  return (
    <>
      {open && (
        <div
          className={`glass-scrim ${overlayPos} inset-0 z-50 flex flex-col justify-end`}
          onClick={onClose}
        >
          <div
            className={`glass-sheet flex w-full flex-col ${
              tall ? 'max-h-[88%]' : 'max-h-[70%]'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-white/45 px-4 py-3">
              <h2 className="text-[17px] font-semibold tracking-tight text-momo-text">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-1.5 text-momo-sub active:bg-white/50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
          </div>
        </div>
      )}
    </>
  )
}
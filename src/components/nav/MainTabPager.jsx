export function MainTabPager({ tab, children }) {
  return (
    <div className="tab-pager-root relative min-h-0 flex-1 overflow-hidden">
      <div key={tab} className="absolute inset-0 flex h-full min-h-0 flex-col overflow-hidden">
        {children}
      </div>
    </div>
  )
}

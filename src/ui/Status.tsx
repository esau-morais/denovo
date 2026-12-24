const takeLostFocus = (line: HTMLElement | null) => {
  if (document.activeElement === document.body) line?.focus({ preventScroll: true })
}

export const Status = ({ children, className }: { children: string; className: string }) => (
  <div role="status" className={className}>
    <p key={children} ref={takeLostFocus} tabIndex={-1} className="outline-none">
      {children}
    </p>
  </div>
)

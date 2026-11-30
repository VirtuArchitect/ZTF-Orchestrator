import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { HelpCircle } from 'lucide-react'

function placement(rect: DOMRect, height: number) {
  const width = Math.min(320, window.innerWidth - 24)
  const below = rect.bottom + 8
  const top = below + height <= window.innerHeight - 12 ? below : rect.top - height - 8
  return { left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)), top: Math.max(12, Math.min(top, window.innerHeight - height - 12)) }
}

export default function FirewallHelp({ label, children }: { label: string; children: string }) {
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState({ left: 12, top: 12 })
  const button = useRef<HTMLButtonElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  const id = useId()
  function reveal() {
    window.dispatchEvent(new CustomEvent('firewall-help-open', { detail: id }))
    const rect = button.current?.getBoundingClientRect()
    if (rect) setPosition(placement(rect, popup.current?.getBoundingClientRect().height || 220))
    setOpen(true)
  }
  useLayoutEffect(() => {
    if (!open || !popup.current) return
    const rect = button.current?.getBoundingClientRect()
    if (rect) setPosition(placement(rect, popup.current.getBoundingClientRect().height))
  }, [open])
  useEffect(() => {
    if (!open) return
    const dismiss = (event: PointerEvent) => { if (!button.current?.contains(event.target as Node) && !popup.current?.contains(event.target as Node)) setOpen(false) }
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.stopPropagation(); setOpen(false) } }
    const reposition = () => {
      const rect = button.current?.getBoundingClientRect()
      if (!rect || rect.bottom < 0 || rect.top > window.innerHeight) { setOpen(false); return }
      setPosition(placement(rect, popup.current?.getBoundingClientRect().height || 220))
    }
    const another = (event: Event) => { if ((event as CustomEvent).detail !== id) setOpen(false) }
    document.addEventListener('pointerdown', dismiss); document.addEventListener('keydown', key, true)
    window.addEventListener('firewall-help-open', another)
    window.addEventListener('resize', reposition); window.addEventListener('scroll', reposition, true)
    return () => { document.removeEventListener('pointerdown', dismiss); document.removeEventListener('keydown', key, true); window.removeEventListener('firewall-help-open', another); window.removeEventListener('resize', reposition); window.removeEventListener('scroll', reposition, true) }
  }, [open])
  return <>
    <button ref={button} type="button" className="fw-help-button" aria-label={`Help: ${label}`} aria-describedby={open ? id : undefined} aria-expanded={open}
      onPointerEnter={event => { if (event.pointerType === 'mouse') reveal() }} onPointerLeave={event => { if (event.pointerType === 'mouse' && document.activeElement !== button.current) setOpen(false) }} onFocus={reveal} onBlur={() => setOpen(false)} onClick={reveal}><HelpCircle size={15} aria-hidden="true" /></button>
    {open && createPortal(<div ref={popup} id={id} role="tooltip" className="fw-help-popup" style={position}><strong>{label}</strong><p>{children}</p></div>, document.body)}
  </>
}

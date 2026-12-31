import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props {
  title: string
  onClose: () => void
  children: ReactNode
  className?: string
  locked?: boolean
}

export function Modal({ title, children, className = '', onClose, locked }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const modal = ref.current!
    modal.showModal()
    return () => modal.close()
  }, [])

  return (
    <dialog ref={ref} className={'modal ' + className} aria-labelledby="modal-title"
      onCancel={event => {
        event.preventDefault()
        if (!locked) onClose()
      }}
      onClick={event => { if (!locked && event.target === ref.current) onClose() }}>
      <div className="modal-body">
        <div className="modal-top">
          <h2 id="modal-title">{title}</h2>
          {!locked && <button className="icon close" aria-label="Close" onClick={onClose}><X /></button>}
        </div>
        {children}
      </div>
    </dialog>
  )
}

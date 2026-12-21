import { useEffect, useRef, useState } from 'react'
import Terms from '../pages/Terms'

// The terms in a fixed-size pop-up, used on the landing and register pages. The /terms page stays available on its own.
// Pass onAccept to show Close and "I accept" buttons under the text.
function TermsModal({ onClose, onAccept }) {
	const dialogRef = useRef(null)
	const bodyRef = useRef(null)
	// "I accept" unlocks once the reader reaches the end, and stays unlocked.
	const [reachedEnd, setReachedEnd] = useState(false)
	const checkEnd = () => {
		const body = bodyRef.current
		if (body && body.scrollHeight - body.scrollTop - body.clientHeight < 8) setReachedEnd(true)
	}

	useEffect(() => {
		const opener = document.activeElement
		const previousOverflow = document.body.style.overflow
		const onKey = (event) => { if (event.key === 'Escape') onClose() }
		document.body.style.overflow = 'hidden'
		document.addEventListener('keydown', onKey)
		dialogRef.current?.focus()
		return () => {
			document.body.style.overflow = previousOverflow
			document.removeEventListener('keydown', onKey)
			opener?.focus?.()
		}
	}, [onClose])

	return (
		<div className="legal-popup-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
			<div className="legal-popup" ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="legal-popup-title">
				<div className="legal-popup-head">
					<h2 id="legal-popup-title">Terms and Conditions</h2>
					<button type="button" onClick={onClose} aria-label="Close">&times;</button>
				</div>
				<div className="legal-popup-body terms-modal-body" tabIndex={0} ref={bodyRef} onScroll={checkEnd}>
					<Terms />
				</div>
				{onAccept ? (
					<div className="legal-popup-actions">
						{reachedEnd ? null : <span className="legal-popup-hint">Scroll to the end to accept.</span>}
						<button type="button" className="legal-popup-close" onClick={onClose}>Close</button>
						<button type="button" className="legal-popup-accept" onClick={onAccept} disabled={!reachedEnd}>I accept</button>
					</div>
				) : null}
			</div>
		</div>
	)
}

export default TermsModal

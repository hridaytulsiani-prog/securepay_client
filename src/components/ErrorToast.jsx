// Every error message is shown with this: a toast at the top right, above pop-ups.
// onClose clears the page's error, so the same error can appear again next time.
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import Toast from './Toast'
import toastStack from '../utils/toastStack'

function ErrorToast({ message, onClose, title = 'Please check' }) {
	const closeRef = useRef(onClose)
	useEffect(() => { closeRef.current = onClose })

	useEffect(() => {
		if (!message || !closeRef.current) return undefined
		const timer = window.setTimeout(() => closeRef.current?.(), 6000)
		return () => window.clearTimeout(timer)
	}, [message])

	if (!message) return null
	return createPortal(<Toast title={title} message={message} onClose={() => closeRef.current?.()} />, toastStack())
}

export default ErrorToast

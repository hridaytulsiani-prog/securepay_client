// Opens a dropdown panel above its button when there is not enough screen space below it.
import { useLayoutEffect, useRef } from 'react'

export default function useFlipUp(isOpen) {
	const menuRef = useRef(null)
	useLayoutEffect(() => {
		const menu = menuRef.current
		if (!isOpen || !menu) return
		menu.classList.remove('is-up')
		const anchor = menu.parentElement.getBoundingClientRect()
		const needed = menu.offsetHeight + 8
		const below = window.innerHeight - anchor.bottom
		if (below < needed && anchor.top > below) menu.classList.add('is-up')
		menu.scrollIntoView({ block: 'nearest' })
	}, [isOpen])
	return menuRef
}

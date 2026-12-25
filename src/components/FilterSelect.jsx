// Filter dropdown whose choices show as chips (native <select> lists cannot be styled).
import { useEffect, useId, useRef, useState } from 'react'
import useFlipUp from '../utils/useFlipUp'

function FilterSelect({ label, value, options, onChange, align = 'left', variant = 'chips' }) {
	const [isOpen, setIsOpen] = useState(false)
	const rootRef = useRef(null)
	const buttonRef = useRef(null)
	const id = useId()
	const menuRef = useFlipUp(isOpen)
	const selected = options.find((option) => String(option.value) === String(value)) || options[0]

	useEffect(() => {
		if (!isOpen) return undefined
		rootRef.current.querySelector('[aria-selected="true"]')?.focus()
		const closeOnOutsideClick = (event) => {
			if (!rootRef.current?.contains(event.target)) setIsOpen(false)
		}
		document.addEventListener('mousedown', closeOnOutsideClick)
		return () => document.removeEventListener('mousedown', closeOnOutsideClick)
	}, [isOpen])

	function close() {
		setIsOpen(false)
		buttonRef.current?.focus()
	}

	function handleKeyDown(event) {
		if (!isOpen) return
		if (event.key === 'Escape') return close()
		if (event.key === 'Tab') return setIsOpen(false)
		const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
		if (!step) return
		event.preventDefault()
		const chips = [...rootRef.current.querySelectorAll('[role="option"]')]
		chips[(chips.indexOf(document.activeElement) + step + chips.length) % chips.length]?.focus()
	}

	return (
		<div className="filter-select" ref={rootRef} onKeyDown={handleKeyDown}>
			<span id={`${id}-label`}>{label}</span>
			<button
				type="button"
				ref={buttonRef}
				id={`${id}-button`}
				className="filter-select-button"
				aria-haspopup="listbox"
				aria-expanded={isOpen}
				aria-labelledby={`${id}-label ${id}-button`}
				onClick={() => setIsOpen((open) => !open)}
			>
				{selected?.tone ? <span className={`filter-chip tone-${selected.tone}`}>{selected.label}</span> : <span>{selected?.label}</span>}
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
			</button>
			{isOpen ? (
				<div ref={menuRef} className={`filter-select-menu is-${align} is-${variant}`} role="listbox" aria-labelledby={`${id}-label`}>
					{options.map((option) => (
						<button
							key={option.value}
							type="button"
							role="option"
							aria-selected={option === selected}
							className={variant === 'list' ? 'filter-row' : `filter-chip${option.tone ? ` tone-${option.tone}` : ''}`}
							onClick={() => { onChange(String(option.value)); close() }}
						>
							{option.label}
						</button>
					))}
				</div>
			) : null}
		</div>
	)
}

export default FilterSelect

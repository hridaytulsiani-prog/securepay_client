// Date filter with its own calendar; value is 'YYYY-MM-DD' or '', the same as <input type="date">.
import { useEffect, useId, useRef, useState } from 'react'
import useFlipUp from '../utils/useFlipUp'

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

const toValue = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const toDate = (value) => {
	const [year, month, day] = value.split('-').map(Number)
	return new Date(year, month - 1, day)
}

function DateFilter({ label, value, onChange }) {
	const [isOpen, setIsOpen] = useState(false)
	const [month, setMonth] = useState(() => new Date())
	const rootRef = useRef(null)
	const buttonRef = useRef(null)
	const id = useId()
	const menuRef = useFlipUp(isOpen)

	useEffect(() => {
		if (!isOpen) return undefined
		const closeOnOutsideClick = (event) => {
			if (!rootRef.current?.contains(event.target)) setIsOpen(false)
		}
		document.addEventListener('mousedown', closeOnOutsideClick)
		return () => document.removeEventListener('mousedown', closeOnOutsideClick)
	}, [isOpen])

	function toggle() {
		if (!isOpen) setMonth(value ? toDate(value) : new Date())
		setIsOpen((open) => !open)
	}

	function choose(next) {
		onChange(next)
		setIsOpen(false)
		buttonRef.current?.focus()
	}

	function shiftMonth(step) {
		setMonth((current) => new Date(current.getFullYear(), current.getMonth() + step, 1))
	}

	function handleKeyDown(event) {
		if (!isOpen) return
		if (event.key === 'Escape') {
			setIsOpen(false)
			buttonRef.current?.focus()
			return
		}
		const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key]
		const days = [...rootRef.current.querySelectorAll('.date-filter-day')]
		const index = days.indexOf(document.activeElement)
		if (!step || index < 0) return
		event.preventDefault()
		days[index + step]?.focus()
	}

	const year = month.getFullYear()
	const monthIndex = month.getMonth()
	const leadingBlanks = (new Date(year, monthIndex, 1).getDay() + 6) % 7
	const dayCount = new Date(year, monthIndex + 1, 0).getDate()
	const today = toValue(new Date())

	return (
		<div className="filter-select date-filter" ref={rootRef} onKeyDown={handleKeyDown}>
			<span id={`${id}-label`}>{label}</span>
			<button
				type="button"
				ref={buttonRef}
				id={`${id}-button`}
				className="filter-select-button"
				aria-haspopup="dialog"
				aria-expanded={isOpen}
				aria-labelledby={`${id}-label ${id}-button`}
				onClick={toggle}
			>
				<span className={value ? undefined : 'is-placeholder'}>
					{value ? toDate(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Select date'}
				</span>
				<svg className="date-filter-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v3m10-3v3M4 9h16M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" /></svg>
			</button>
			{isOpen ? (
				<div ref={menuRef} className="date-filter-menu" role="dialog" aria-label={`${label} calendar`}>
					<div className="date-filter-head">
						<button type="button" aria-label="Previous month" onClick={() => shiftMonth(-1)}>‹</button>
						<strong aria-live="polite">{month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</strong>
						<button type="button" aria-label="Next month" onClick={() => shiftMonth(1)}>›</button>
					</div>
					<div className="date-filter-grid">
						{WEEKDAYS.map((day) => <span key={day}>{day}</span>)}
						{Array.from({ length: leadingBlanks }, (_, index) => <i key={`blank-${index}`} />)}
						{Array.from({ length: dayCount }, (_, index) => {
							const date = new Date(year, monthIndex, index + 1)
							const dayValue = toValue(date)
							return (
								<button
									key={dayValue}
									type="button"
									className={`date-filter-day${dayValue === today ? ' is-today' : ''}`}
									aria-pressed={dayValue === value}
									aria-label={date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
									onClick={() => choose(dayValue)}
								>
									{index + 1}
								</button>
							)
						})}
					</div>
					<div className="date-filter-foot">
						<button type="button" onClick={() => choose('')}>Clear</button>
						<button type="button" onClick={() => choose(today)}>Today</button>
					</div>
				</div>
			) : null}
		</div>
	)
}

export default DateFilter

// The return window and refund timeline are saved as the first sentence of each policy text.
// Onboarding and Settings share these so what one writes the other can read back.
export const RETURN_WINDOWS = ['7', '10', '15', '30']
export const REFUND_TIMELINES = ['3', '5', '7', '10']
export const RETURN_SENTENCE = 'Returns are accepted within {n} days of delivery.'
export const REFUND_SENTENCE = 'Approved refunds are issued within {n} working days.'

// Turns the dropdown choice into the sentence that leads the saved policy.
export function windowSentence(choice, custom, template) {
	if (choice === 'none' || !choice) return ''
	const days = choice === 'custom' ? custom : choice
	return template.replace('{n}', days)
}

// Splits saved text back into the number of days ('' if none) and the written conditions.
export function splitPolicy(text, template) {
	const value = String(text || '').trim()
	const [before, after] = template.split('{n}')
	if (value.startsWith(before)) {
		const rest = value.slice(before.length)
		const days = rest.match(/^\d+/)?.[0]
		if (days && rest.slice(days.length).startsWith(after)) {
			return { days, conditions: rest.slice(days.length + after.length).trim() }
		}
	}
	return { days: '', conditions: value }
}

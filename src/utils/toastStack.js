// One top-right column, so two errors sit under each other instead of on top.
export default function toastStack() {
	let stack = document.getElementById('toast-stack')
	if (!stack) {
		stack = document.createElement('div')
		stack.id = 'toast-stack'
		document.body.appendChild(stack)
	}
	return stack
}

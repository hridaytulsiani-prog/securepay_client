// Answers for these 5 questions are the merchant's own official FAQ copy
// (provided verbatim, not written from the codebase), except "How does
// EscroSafe know it was delivered?" which stays as originally written.
// `answer` is an array of paragraphs so multi-paragraph answers render as
// separate <p> tags instead of one run-on block.
export const FAQ_ITEMS = [
	{
		question: 'Is my payment actually safe?',
		answer: [
			"When you choose EscroSafe, your payment is collected by an RBI-authorised payment aggregator. Under RBI rules, the aggregator keeps collected funds in an escrow account with a scheduled commercial bank in India. That account is managed by the payment aggregator; the money is not held in EscroSafe's bank account or paid straight to the seller.",
			"The seller is paid after delivery is verified and you confirm that you've received the parcel. If delivery fails, the payment is refunded through the payment partner. In case of dispute, our customer support team investigates the issue and reaches a decision.",
		],
	},
	{
		question: 'Do I need to create an account?',
		answer: [
			"No. Just choose EscroSafe at the seller's checkout. We'll send you a secure link when it's time to confirm delivery.",
		],
	},
	{
		question: 'How will I know where my order is?',
		answer: [
			"You can track it through the courier link provided for your order. EscroSafe also checks the shipment's delivery status so we know when to ask for your confirmation.",
		],
	},
	{
		question: 'How does EscroSafe know it was delivered?',
		answer: [
			"Through the courier's delivery scan, or an OTP shared with you at the door, not just a status label.",
		],
	},
	{
		question: "Something's wrong with my order. What do I do?",
		answer: [
			"Message us through the WhatsApp link we send you. Our customer support team will get in touch and investigate. If your order hasn't arrived, we'll review the delivery evidence and decide the claim. Once we confirm it wasn't delivered, your payment will be refunded.",
			"If the item arrives but is wrong or damaged, you can report it through the same link. We'll help you raise it with the seller, whose return and refund policy applies to product issues.",
		],
	},
]

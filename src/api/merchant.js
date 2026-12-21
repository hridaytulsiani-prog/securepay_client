import { API_BASE_URL, buildJsonHeaders, handleApiResponse } from './client'

export async function getCourierPreferences() {
	const response = await fetch(`${API_BASE_URL}/merchants/courier-preferences/`, {
		method: 'GET',
		headers: buildJsonHeaders(),
	})

	return handleApiResponse(response)
}

export async function saveCourierPreferences(payload) {
	const response = await fetch(`${API_BASE_URL}/merchants/courier-preferences/`, {
		method: 'POST',
		headers: buildJsonHeaders(),
		body: JSON.stringify(payload),
	})

	return handleApiResponse(response)
}

export async function getMerchantKyc() {
	const response = await fetch(`${API_BASE_URL}/merchants/kyc/`, {
		method: 'GET',
		headers: buildJsonHeaders(),
	})

	return handleApiResponse(response)
}

export async function updateMerchantKyc(payload) {
	const response = await fetch(`${API_BASE_URL}/merchants/kyc/`, {
		method: 'POST',
		headers: buildJsonHeaders(),
		body: JSON.stringify(payload),
	})

	return handleApiResponse(response)
}

export async function getMerchantPolicy() {
	const response = await fetch(`${API_BASE_URL}/merchants/policy/`, {
		method: 'GET',
		headers: buildJsonHeaders(),
	})

	return handleApiResponse(response)
}

export async function saveMerchantPolicy(payload) {
	const response = await fetch(`${API_BASE_URL}/merchants/policy/`, {
		method: 'POST',
		headers: buildJsonHeaders(),
		body: JSON.stringify(payload),
	})

	return handleApiResponse(response)
}

export async function getMerchantBranding() {
	const response = await fetch(`${API_BASE_URL}/merchants/branding/`, {
		method: 'GET',
		headers: buildJsonHeaders(),
	})

	return handleApiResponse(response)
}

export async function saveMerchantBranding(payload) {
	const response = await fetch(`${API_BASE_URL}/merchants/branding/`, {
		method: 'POST',
		headers: buildJsonHeaders(),
		body: JSON.stringify(payload),
	})

	return handleApiResponse(response)
}

export async function getCheckoutSessions() {
	const response = await fetch(`${API_BASE_URL}/payments/v1/checkout-sessions/`, {
		method: 'GET',
		headers: buildJsonHeaders(),
	})

	return handleApiResponse(response)
}

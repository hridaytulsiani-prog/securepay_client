import { API_BASE_URL, buildJsonHeaders, handleApiResponse } from './client'

export async function getMerchantProfile() {
	const response = await fetch(`${API_BASE_URL}/merchants/profile/`, {
		method: 'GET',
		headers: buildJsonHeaders(),
	})

	return handleApiResponse(response)
}

export async function updateMerchantProfile(payload) {
	const response = await fetch(`${API_BASE_URL}/merchants/profile/`, {
		method: 'POST',
		headers: buildJsonHeaders(),
		body: JSON.stringify(payload),
	})

	return handleApiResponse(response)
}

export async function changeMerchantPassword(payload) {
	const response = await fetch(`${API_BASE_URL}/merchants/change-password/`, {
		method: 'POST',
		headers: buildJsonHeaders(),
		body: JSON.stringify(payload),
	})

	return handleApiResponse(response)
}

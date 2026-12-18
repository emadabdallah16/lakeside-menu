export async function api(path, body) {
  let response, data
  try {
    response = await fetch(
      '/api/' + path,
      body === undefined
        ? { cache: 'no-store' }
        : {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Stocktake': '1' },
            body: JSON.stringify(body),
          },
    )
    data = await response.json()
  } catch {
    if (body && path === 'items')
      throw Object.assign(
        new Error('Connection lost. Check Clover before trying to create this item again.'),
        { uncertain: true },
      )
    if (body && path.startsWith('items/'))
      throw Object.assign(new Error('Connection lost. Reload to check whether your changes saved.'), {
        uncertain: true,
      })
    throw Error('Could not connect. Check your network and try again.')
  }
  if (response.status === 401 && path !== 'login') window.dispatchEvent(new Event('signed-out'))
  if (!response.ok) throw Object.assign(new Error(data.error || 'Request failed.'), data)
  return data
}

export function age(time) {
  const m = Math.floor((Date.now() - time) / 60000)
  if (m < 1) return 'Just now'
  if (m < 60) return m + ' min ago'
  if (m < 1440) return Math.floor(m / 60) + ' hr ago'
  return new Date(time).toLocaleDateString()
}
export const moneyText = (val) => (val == null ? '' : (val / 100).toFixed(2))

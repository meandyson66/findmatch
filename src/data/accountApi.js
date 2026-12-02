export async function accountApi(path, body, upload) {
  const options = upload ? {
    method: 'POST',
    headers: { 'Content-Type': upload.type, 'X-File-Name': encodeURIComponent(upload.name) },
    body: upload,
  } : body instanceof FormData ? { method: 'POST', body } : body === undefined ? {} : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
  const response = await fetch('/api/' + path, { ...options, cache: 'no-store' })
  const data = await response.json()
  if (!response.ok) throw Error(data.error ?? '请求失败。')
  return data
}

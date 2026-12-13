// Shared by every signed-in page.
async function api(url, { method = "GET", body, keepalive = false } = {}) {
  const response = await fetch(url, {
    method,
    keepalive,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.error || "The server could not complete the request.");
    error.status = response.status;
    throw error;
  }
  return data;
}

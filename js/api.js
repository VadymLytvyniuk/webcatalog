export async function getJSON(url, options) {
  const response = await fetch(url, options);

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} (${response.statusText}) під час запиту ${url}`);
  }

  return response.json();
}

export async function loadDevices(signal) {
  const data = await getJSON("data/network-devices.json", signal ? { signal } : undefined);
  return Array.isArray(data) ? data : [];
}
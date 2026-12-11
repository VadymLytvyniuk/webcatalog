const REQUEST_TIMEOUT_MS = 9000;

export async function getJSON(url, options) {
  const response = await fetch(url, options);

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} (${response.statusText}) під час запиту ${url}`);
  }

  return response.json();
}

export async function loadDevices(externalSignal) {
  const timeoutController = new AbortController();
  let timedOut = false;

  const timerId = setTimeout(() => {
    timedOut = true;
    timeoutController.abort(new Error("Час очікування відповіді вичерпано"));
  }, REQUEST_TIMEOUT_MS);

  const signal =
    externalSignal && typeof AbortSignal.any === "function"
      ? AbortSignal.any([externalSignal, timeoutController.signal])
      : externalSignal || timeoutController.signal;

  if (externalSignal && typeof AbortSignal.any !== "function") {
    if (externalSignal.aborted) {
      clearTimeout(timerId);
      throw externalSignal.reason ?? new DOMException("Запит скасовано", "AbortError");
    }
    externalSignal.addEventListener("abort", () => timeoutController.abort(externalSignal.reason), {
      once: true,
    });
  }

  try {
    const data = await getJSON("data/network-devices.json", { signal });
    return Array.isArray(data) ? data : [];
  } catch (error) {
    if (timedOut) {
      const timeoutError = new Error(
        "Сервер або файл даних не відповів за 9 секунд (перевищено час очікування)."
      );
      timeoutError.code = "TIMEOUT";
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timerId);
  }
}
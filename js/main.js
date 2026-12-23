import { loadDevices } from "./api.js";
import { findById, applyFilters, getCategories } from "./catalog.js";
import { renderCards, renderEmpty, renderError, renderLoading } from "./render.js";
import { safeParse } from "./safe.js";
import { validateDeviceForm } from "./validate.js";

const FAVORITES_STORAGE_KEY = "webcatalog_favorites_v1";
const FILTERS_STORAGE_KEY = "webcatalog_filters_v1";

const ALLOWED_SORTS = new Set([
  "default",
  "price-asc",
  "price-desc",
  "ports-asc",
  "ports-desc"
]);

const DEFAULT_FILTERS = Object.freeze({
  query: "",
  category: "all",
  sort: "default"
});

const KNOWN_FORM_FIELDS = [
  "name",
  "vendor",
  "category",
  "year",
  "ports",
  "throughput",
  "price",
  "date",
  "website",
  "poe",
  "featured",
  "description"
];

const grid = document.querySelector("#catalog-list");
const searchInput = document.querySelector("#catalog-search");
const categorySelect = document.querySelector("#catalog-category");
const sortSelect = document.querySelector("#catalog-sort");
const resetBtn = document.querySelector(".toolbar-reset");
const counter = document.querySelector("#results-count");

const deviceForm = document.querySelector("#add-device-form");
const formStatus = document.querySelector("#form-status");
const itemDetailContainer = document.querySelector("#item-detail");

let devices = [];
let listenersInitialized = false;
let loadController = null;

function normalizeFavorites(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => typeof item === "string" || typeof item === "number")
    .map((item) => String(item).trim())
    .filter((id) => id.length > 0 && id.length <= 64);
}

function loadFavorites() {
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    const parsed = safeParse(raw, []);
    return normalizeFavorites(parsed);
  } catch {
    return [];
  }
}

function saveFavorites(favorites) {
  try {
    const normalized = normalizeFavorites(favorites);
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Ігнорування помилок, якщо localStorage недоступний
  }
}

function normalizeFilters(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ...DEFAULT_FILTERS };
  }

  const query = typeof value.query === "string" ? value.query.trim().slice(0, 100) : "";
  const category =
    typeof value.category === "string" && value.category.trim()
      ? value.category.trim().slice(0, 64)
      : "all";
  const sort =
    typeof value.sort === "string" && ALLOWED_SORTS.has(value.sort)
      ? value.sort
      : "default";

  return { query, category, sort };
}

function loadFilters() {
  try {
    const raw = localStorage.getItem(FILTERS_STORAGE_KEY);
    const parsed = safeParse(raw, DEFAULT_FILTERS);
    return normalizeFilters(parsed);
  } catch {
    return { ...DEFAULT_FILTERS };
  }
}

function saveFilters(filters) {
  try {
    const normalized = normalizeFilters(filters);
    localStorage.setItem(FILTERS_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Ігнорування помилок, якщо localStorage недоступний
  }
}

const initialFilters = loadFilters();

const state = {
  query: initialFilters.query,
  category: initialFilters.category,
  sort: initialFilters.sort,
  favorites: loadFavorites(),
};

function syncToolbarControls() {
  if (searchInput) searchInput.value = state.query;
  if (categorySelect && [...categorySelect.options].some((opt) => opt.value === state.category)) {
    categorySelect.value = state.category;
  }
  if (sortSelect) {
    sortSelect.value = ALLOWED_SORTS.has(state.sort) ? state.sort : "default";
  }
}

function toggleFavorite(id) {
  if (!id) return;
  const targetId = String(id);
  const exists = state.favorites.includes(targetId);

  state.favorites = exists
    ? state.favorites.filter((favId) => favId !== targetId)
    : [...state.favorites, targetId];

  saveFavorites(state.favorites);
  update();
}

function debounce(fn, delay = 275) {
  let timerId = null;
  return (...args) => {
    clearTimeout(timerId);
    timerId = setTimeout(() => fn(...args), delay);
  };
}

function isAbortError(error) {
  return error?.name === "AbortError";
}

function formatLoadError(error) {
  if (error?.code === "TIMEOUT") {
    return `${error.message} Перевірте з'єднання з мережею або натисніть «Спробувати ще раз».`;
  }

  const statusMatch = String(error?.message ?? "").match(/\b(4\d\d|5\d\d)\b/);
  const code = error?.status ?? statusMatch?.[1];
  const codePart = code ? ` (код ${code})` : "";

  return `Не вдалося завантажити каталог пристроїв${codePart}. Перевірте з'єднання з мережею або натисніть «Спробувати ще раз».`;
}

function initCategories(list) {
  if (!categorySelect) return;

  const previousValue = state.category;
  categorySelect.replaceChildren();

  const allOption = document.createElement("option");
  allOption.value = "all";
  allOption.textContent = "Усі категорії";
  categorySelect.append(allOption);

  const categories = getCategories(list);
  for (const category of categories) {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    categorySelect.append(option);
  }

  if (previousValue && previousValue !== "all" && categories.includes(previousValue)) {
    categorySelect.value = previousValue;
  } else {
    state.category = "all";
    categorySelect.value = "all";
    saveFilters({ query: state.query, category: state.category, sort: state.sort });
  }
}

function update() {
  if (!grid) return;

  const isDefaultSort = state.sort === "default";
  const [sortField, sortDirection] = isDefaultSort ? ["", "asc"] : state.sort.split("-");

  const list = applyFilters(devices, {
    category: state.category === "all" ? "" : state.category,
    query: state.query,
    sortField,
    sortDirection,
  });

  if (list.length === 0) {
    renderEmpty(
      grid,
      "За поточними параметрами пристроїв не знайдено. Змініть пошуковий запит або категорію чи натисніть «Скинути»."
    );
  } else {
    renderCards(list, grid, state.favorites);
  }

  if (counter) {
    counter.textContent = `Знайдено: ${list.length} з ${devices.length}`;
  }
}

function bindNavListeners() {
  document.querySelectorAll(".js-details-disabled").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
    });
  });
}

function bindToolbarListeners() {
  if (!grid) return;

  syncToolbarControls();

  grid.addEventListener("click", (event) => {
    const favBtn = event.target.closest(".card__fav-btn");
    if (!favBtn) return;

    toggleFavorite(favBtn.dataset.id);
  });

  const debouncedSearch = debounce((value) => {
    state.query = value.trim().slice(0, 100);
    saveFilters({ query: state.query, category: state.category, sort: state.sort });
    update();
  }, 275);

  searchInput?.addEventListener("input", (event) => {
    debouncedSearch(event.target.value);
  });

  categorySelect?.addEventListener("change", (event) => {
    state.category = event.target.value || "all";
    saveFilters({ query: state.query, category: state.category, sort: state.sort });
    update();
  });

  sortSelect?.addEventListener("change", (event) => {
    state.sort = ALLOWED_SORTS.has(event.target.value) ? event.target.value : "default";
    saveFilters({ query: state.query, category: state.category, sort: state.sort });
    update();
  });

  resetBtn?.addEventListener("click", () => {
    state.query = "";
    state.category = "all";
    state.sort = "default";

    saveFilters(DEFAULT_FILTERS);
    syncToolbarControls();
    update();
  });
}

function setFieldErrorState(form, fieldName, message) {
  const errorEl = form.querySelector(`[data-error-for="${fieldName}"]`);
  if (errorEl) {
    errorEl.textContent = message || "";
  }

  const matchingInputs = form.querySelectorAll(`[name="${fieldName}"]`);
  matchingInputs.forEach((el) => {
    if (message) {
      el.classList.add("is-invalid");
      el.setAttribute("aria-invalid", "true");
    } else {
      el.classList.remove("is-invalid");
      el.removeAttribute("aria-invalid");
    }
  });
}

function renderFormErrors(form, errorsList) {
  const errorMap = new Map();
  for (const item of errorsList) {
    if (item?.field && !errorMap.has(item.field)) {
      errorMap.set(item.field, String(item.message ?? ""));
    }
  }

  for (const fieldName of KNOWN_FORM_FIELDS) {
    setFieldErrorState(form, fieldName, errorMap.get(fieldName) ?? "");
  }
}

function bindAddFormListener() {
  if (!deviceForm) return;

  deviceForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (formStatus) formStatus.textContent = "";

    const formData = new FormData(deviceForm);
    const values = Object.fromEntries(formData.entries());
    const errors = validateDeviceForm(values);

    renderFormErrors(deviceForm, errors);

    if (errors.length > 0) {
      const firstInvalid = deviceForm.querySelector('[aria-invalid="true"]');
      firstInvalid?.focus();
      return;
    }

    const priceTrimmed = String(values.price ?? "").trim();
    const newItem = {
      id: `nd-${Date.now()}`,
      name: String(values.name ?? "").trim(),
      vendor: String(values.vendor ?? "").trim(),
      category: String(values.category ?? "").trim(),
      year: Number(String(values.year).trim()),
      ports: Number(String(values.ports).trim()),
      throughput: Number(String(values.throughput).trim()),
      price: priceTrimmed !== "" ? Number(priceTrimmed) : undefined,
      date: String(values.date ?? "").trim(),
      website: String(values.website ?? "").trim(),
      poe: values.poe === "yes",
      featured: formData.has("featured"),
      description: String(values.description ?? "").trim(),
      tags: []
    };

    devices.push(newItem);
    console.log("Оновлений каталог:", devices);
    initCategories(devices);

    if (grid) {
      update();
    }

    deviceForm.reset();
    renderFormErrors(deviceForm, []);

    if (formStatus) {
      formStatus.textContent = `Пристрій «${newItem.name}» успішно додано до каталогу.`;
    }
  });
}

/* Рендер деталей пристрою */
function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderItemNotFound(message) {
  if (!itemDetailContainer) return;

  itemDetailContainer.innerHTML = `
    <h1>Деталі пристрою</h1>
    <section class="card">
      <h2>Пристрій не знайдено</h2>
      <p>${escapeHtml(message)}</p>
      <p><a class="button" href="index.html">Повернутися до каталогу</a></p>
    </section>
  `;
}

function renderItemDetails(device) {
  if (!itemDetailContainer) return;

  const isFav = state.favorites.includes(String(device.id));
  const mainImg = device.image || `img/${device.name} (card).jpg`;
  const extraImg = device.imageItem || `img/${device.name} (item).jpg`;

  const poeText =
    device.poe === true ? "Так" : device.poe === false ? "Ні" : "Не вказано";
  const priceText =
    device.price !== undefined && device.price !== null && device.price !== ""
      ? `${escapeHtml(device.price)} $`
      : "Не вказано";
  const throughputText =
    device.throughput !== undefined && device.throughput !== null && device.throughput !== ""
      ? `${escapeHtml(device.throughput)} Гбіт/с`
      : "Не вказано";

  const websiteHtml = device.website
    ? `
      <tr>
        <th scope="row">Сайт виробника</th>
        <td><a href="${escapeHtml(device.website)}" target="_blank" rel="noopener noreferrer">${escapeHtml(device.website)}</a></td>
      </tr>
    `
    : "";

  itemDetailContainer.innerHTML = `
    <h1>${escapeHtml(device.name)}</h1>

    <section class="card media">
      <h2>Інформація про пристрій</h2>

      <div class="media-layout">
        <div class="media-aside">
          <img
            src="${escapeHtml(mainImg)}"
            alt="Зображення пристрою ${escapeHtml(device.name)}"
            width="400"
            height="300"
            loading="lazy"
          >
          <img
            src="${escapeHtml(extraImg)}"
            alt="Додаткове зображення пристрою ${escapeHtml(device.name)}"
            width="400"
            height="300"
            loading="lazy"
          >
        </div>

        <div class="media-body">
          <p>${escapeHtml(device.description || "Опис пристрою відсутній.")}</p>

          <table>
            <caption>Технічні характеристики ${escapeHtml(device.name)}</caption>
            <thead>
              <tr>
                <th scope="col">Характеристика</th>
                <th scope="col">Значення</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Виробник обладнання</th>
                <td>${escapeHtml(device.vendor || "Не вказано")}</td>
              </tr>
              <tr>
                <th scope="row">Категорія</th>
                <td>${escapeHtml(device.category || "Не вказано")}</td>
              </tr>
              <tr>
                <th scope="row">Рік випуску</th>
                <td>${device.year ? `<time datetime="${escapeHtml(device.year)}">${escapeHtml(device.year)}</time>` : "Не вказано"}</td>
              </tr>
              <tr>
                <th scope="row">Кількість портів</th>
                <td>${device.ports ?? "Не вказано"}</td>
              </tr>
              <tr>
                <th scope="row">Пропускна здатність</th>
                <td>${throughputText}</td>
              </tr>
              <tr>
                <th scope="row">PoE</th>
                <td>${poeText}</td>
              </tr>
              <tr>
                <th scope="row">Ціна</th>
                <td>${priceText}</td>
              </tr>
              ${websiteHtml}
            </tbody>
          </table>

          <div class="item-actions">
            <button
              type="button"
              class="button card__fav-btn"
              data-id="${escapeHtml(device.id)}"
              aria-pressed="${isFav}"
            >
              ${isFav ? "В обраному ♥" : "В обране ♡"}
            </button>
            <a href="index.html">Повернутися до каталогу</a>
          </div>
        </div>
      </div>
    </section>
  `;

  document.title = `Каталог мережевого обладнання - ${device.name}`;
}

function renderCurrentItem() {
  if (!itemDetailContainer) return;

  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");

  if (!id) {
    renderItemNotFound("Не вказано ідентифікатор пристрою в адресі сторінки (?id=...).");
    return;
  }

  const device = findById(devices, id);
  if (!device) {
    renderItemNotFound(`Запис з ідентифікатором «${id}» не знайдено в каталозі.`);
    return;
  }

  renderItemDetails(device);
}

function bindItemPageListener() {
  if (!itemDetailContainer) return;

  itemDetailContainer.addEventListener("click", (event) => {
    const favBtn = event.target.closest(".card__fav-btn");
    if (!favBtn) return;

    const id = favBtn.dataset.id;
    if (!id) return;

    const targetId = String(id);
    const exists = state.favorites.includes(targetId);
    state.favorites = exists
      ? state.favorites.filter((favId) => favId !== targetId)
      : [...state.favorites, targetId];

    saveFavorites(state.favorites);

    const currentDevice = findById(devices, targetId);
    if (currentDevice) {
      renderItemDetails(currentDevice);
    }
  });
}

async function initApp() {
  if (!listenersInitialized) {
    bindNavListeners();
    bindToolbarListeners();
    bindAddFormListener();
    bindItemPageListener();
    listenersInitialized = true;
  }

  loadController?.abort();
  const controller = new AbortController();
  loadController = controller;

  if (grid) {
    renderLoading(grid, "Завантажуємо каталог пристроїв...");
  }
  if (itemDetailContainer) {
    renderLoading(itemDetailContainer, "Завантажуємо дані пристрою...");
  }

  try {
    const loadedDevices = await loadDevices(controller.signal);
    if (controller.signal.aborted) return;

    devices = loadedDevices;
    initCategories(devices);
    syncToolbarControls();

    if (grid) {
      update();
    }
    if (itemDetailContainer) {
      renderCurrentItem();
    }
  } catch (error) {
    if (controller.signal.aborted || isAbortError(error)) {
      return;
    }

    const message = formatLoadError(error);
    if (grid) {
      renderError(grid, message, initApp);
    }
    if (itemDetailContainer) {
      renderError(itemDetailContainer, message, initApp);
    }
  }
}

initApp();
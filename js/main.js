import { loadDevices } from "./api.js";
import {
  filterByCategory,
  filterByRange,
  search,
  sortBy,
  getCategories,
  countByCategory,
  findById,
  applyFilters,
  filterByTag,
  filterByPoe,
  getTopThreeExpensive
} from "./catalog.js";
import { renderCards, renderEmpty, renderError, renderLoading } from "./render.js";

const FAVORITES_STORAGE_KEY = "webcatalog_favorites_v1";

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

function loadFavorites() {
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function saveFavorites(favorites) {
  try {
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
  } catch {
    // Ігнорування помилок, якщо localStorage недоступний
  }
}

const state = {
  query: "",
  category: "all",
  sort: "default",
  favorites: loadFavorites(),
};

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

function bindToolbarListeners() {
  if (!grid) return;

  grid.addEventListener("click", (event) => {
    const favBtn = event.target.closest(".card__fav-btn");
    if (!favBtn) return;

    toggleFavorite(favBtn.dataset.id);
  });

  const debouncedSearch = debounce((value) => {
    state.query = value.trim();
    update();
  }, 275);

  searchInput?.addEventListener("input", (event) => {
    debouncedSearch(event.target.value);
  });

  categorySelect?.addEventListener("change", (event) => {
    state.category = event.target.value;
    update();
  });

  sortSelect?.addEventListener("change", (event) => {
    state.sort = event.target.value;
    update();
  });

  resetBtn?.addEventListener("click", () => {
    state.query = "";
    state.category = "all";
    state.sort = "default";

    if (searchInput) searchInput.value = "";
    if (categorySelect) categorySelect.value = "all";
    if (sortSelect) sortSelect.value = "default";

    update();
  });
}

// Чиста функція перевірки значень форми: повертає об'єкт помилок і не чіпає DOM
export function validateDeviceForm(values) {
  const errors = {};

  const name = String(values.name ?? "").trim();
  const vendor = String(values.vendor ?? "").trim();
  const category = String(values.category ?? "").trim();
  const yearRaw = String(values.year ?? "").trim();
  const portsRaw = String(values.ports ?? "").trim();
  const throughputRaw = String(values.throughput ?? "").trim();
  const priceRaw = String(values.price ?? "").trim();
  const website = String(values.website ?? "").trim();
  const description = String(values.description ?? "").trim();

  if (!name) {
    errors.name = "Вкажіть назву або модель пристрою!";
  } else if (name.length > 100) {
    errors.name = "Назва не може перевищувати 100 символів!";
  }

  if (!vendor) {
    errors.vendor = "Вкажіть виробника!";
  } else if (vendor.length > 50) {
    errors.vendor = "Назва виробника не може перевищувати 50 символів!";
  }

  if (!category) {
    errors.category = "Оберіть категорію!";
  }

  const year = Number(yearRaw);
  if (!yearRaw || !Number.isInteger(year) || year < 2000 || year > 2026) {
    errors.year = "Вкажіть коректний рік (2000–2026)!";
  }

  const ports = Number(portsRaw);
  if (!portsRaw || !Number.isInteger(ports) || ports < 1 || ports > 100) {
    errors.ports = "Кількість портів має бути цілим числом від 1 до 100!";
  }

  const throughput = Number(throughputRaw);
  if (!throughputRaw || !Number.isFinite(throughput) || throughput < 1 || throughput > 100) {
    errors.throughput = "Пропускна здатність має бути від 1 до 100 Гбіт/с!";
  }

  if (priceRaw !== "") {
    const price = Number(priceRaw);
    if (!Number.isFinite(price) || price < 1 || price > 1000000) {
      errors.price = "Ціна має бути в межах від 1 до 1 000 000 $!";
    }
  }

  if (website !== "") {
    try {
      const parsedUrl = new URL(website);
      if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        errors.website = "URL має починатися з http:// або https://!";
      }
    } catch {
      errors.website = "Введіть коректний URL сайту виробника!";
    }
  }

  if (description.length > 1000) {
    errors.description = "Опис не може перевищувати 1000 символів!";
  }

  return errors;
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
      el.setAttribute("aria-invalid", "false");
    }
  });
}

function renderFormErrors(form, errors) {
  const knownFields = [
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

  for (const fieldName of knownFields) {
    setFieldErrorState(form, fieldName, errors[fieldName] ?? "");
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

    if (Object.keys(errors).length > 0) {
      const firstInvalid = deviceForm.querySelector('[aria-invalid="true"]');
      firstInvalid?.focus();
      return;
    }

    const newItem = {
      id: `nd-${Date.now()}`,
      name: String(values.name).trim(),
      vendor: String(values.vendor).trim(),
      category: String(values.category).trim(),
      year: Number(values.year),
      ports: Number(values.ports),
      throughput: Number(values.throughput),
      price: values.price ? Number(values.price) : undefined,
      date: values.date ? String(values.date) : "",
      website: values.website ? String(values.website).trim() : "",
      poe: values.poe === "yes",
      featured: formData.has("featured"),
      description: String(values.description ?? "").trim(),
      tags: []
    };

    devices.push(newItem);
    initCategories(devices);

    if (grid) {
      update();
    }

    deviceForm.reset();
    renderFormErrors(deviceForm, {});

    if (formStatus) {
      formStatus.textContent = `Пристрій «${newItem.name}» додано до каталогу.`;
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
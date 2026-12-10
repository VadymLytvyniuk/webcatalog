import { items } from "./data.js";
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
import { renderCards, renderEmpty, renderError } from "./render.js";

const FAVORITES_STORAGE_KEY = "webcatalog_favorites_v1";

const grid = document.querySelector("#catalog-list");
const searchInput = document.querySelector("#catalog-search");
const categorySelect = document.querySelector("#catalog-category");
const sortSelect = document.querySelector("#catalog-sort");
const resetBtn = document.querySelector(".toolbar-reset");
const counter = document.querySelector("#results-count");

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
    // Ігноруємо помилки запису, якщо localStorage недоступний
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

function initCategories() {
  if (!categorySelect) return;

  categorySelect.replaceChildren();

  const allOption = document.createElement("option");
  allOption.value = "all";
  allOption.textContent = "Усі категорії";
  categorySelect.append(allOption);

  for (const category of getCategories(items)) {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    categorySelect.append(option);
  }
}

function update() {
  if (!grid) return;

  const isDefaultSort = state.sort === "default";
  const [sortField, sortDirection] = isDefaultSort ? ["", "asc"] : state.sort.split("-");

  const list = applyFilters(items, {
    category: state.category === "all" ? "" : state.category,
    query: state.query,
    sortField,
    sortDirection,
  });

  if (list.length === 0) {
    renderEmpty(grid, "Нічого не знайдено за цим запитом");
  } else {
    renderCards(list, grid, state.favorites);
  }

  if (counter) {
    counter.textContent = `Знайдено: ${list.length} з ${items.length}`;
  }
}

function initToolbar() {
  initCategories();
  update();

  grid?.addEventListener("click", (event) => {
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

initToolbar();

console.log("Усього записів:", items.length);

// 1. Фільтрація за категорією
console.log("Маршрутизатори:");
console.table(filterByCategory(items, "Маршрутизатор"));

// 2. Фільтрація за числовим діапазоном (ціна від 100 до 800)
console.log("Пристрої в ціновому діапазоні 100–800:");
console.table(filterByRange(items, "price", 100, 800));

// 3. Пошук за назвою / вендором
console.log('Пошук за запитом "  mikrotik  ":');
console.table(search(items, "  mikrotik  "));

// 4. Сортування за числовим полем (ціна за спаданням)
console.log("Сортування за ціною (спадання):");
console.table(sortBy(items, "price", "desc"));

// 5. Унікальні відсортовані категорії
console.log("Категорії:");
console.table(getCategories(items));

// 6. Кількість записів за категоріями
console.log("Кількість записів за категоріями:", countByCategory(items));

// 7. Пошук конкретного запису за ID
console.log('Запис з id "nd-04":', findById(items, "nd-04"));
console.log('Неіснуючий id "nd-999":', findById(items, "nd-999"));

// 8. Комбінована фільтрація та сортування
console.log("Комутатори, відсортовані за ціною (спадання):");
console.table(
  applyFilters(items, {
    category: "Комутатор",
    sortField: "price",
    sortDirection: "desc"
  })
);

// 9. Фільтрація за тегом
console.log('Обладнання з тегом "Wi-Fi 6":');
console.table(filterByTag(items, "Wi-Fi 6"));

// 10. Пристрої з підтримкою PoE
console.log("Пристрої з підтримкою PoE:");
console.table(filterByPoe(items, true));

// 11. Три найдорожчі записи
console.log("Найдорожчі пристрої:");
console.table(getTopThreeExpensive(items));

console.log("items після серії операцій:", items);
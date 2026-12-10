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

const catalogContainer = document.querySelector("#catalog-list");
const searchInput = document.querySelector("#catalog-search");
const categorySelect = document.querySelector("#catalog-category");
const sortSelect = document.querySelector("#catalog-sort");
const resetBtn = document.querySelector(".toolbar-reset");
const resultsCount = document.querySelector("#results-count");

const state = {
  query: "",
  category: "all",
  sort: "default",
};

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

function updateCounter(found, total) {
  if (!resultsCount) return;
  resultsCount.textContent = `Знайдено: ${found} з ${total}`;
}

function renderFilteredCatalog() {
  if (!catalogContainer) return;

  // 1. Пошук (якщо рядок не порожній)
  const trimmedQuery = state.query.trim();
  let list = trimmedQuery ? search(items, trimmedQuery) : [...items];

  // 2. Фільтрація за категорією та сортування через applyFilters
  const filters = {};
  if (state.category !== "all") {
    filters.category = state.category;
  }
  if (state.sort !== "default") {
    const [sortField, sortDirection] = state.sort.split("-");
    filters.sortField = sortField;
    filters.sortDirection = sortDirection;
  }

  list = applyFilters(list, filters);

  // 3. Лічильник «Знайдено: N з M»
  updateCounter(list.length, items.length);

  // 4. Порожній стан або список карток
  if (list.length === 0) {
    renderEmpty(catalogContainer, "За заданими параметрами пристроїв не знайдено.");
    return;
  }

  renderCards(list, catalogContainer);
}

function resetToolbar() {
  state.query = "";
  state.category = "all";
  state.sort = "default";

  if (searchInput) searchInput.value = "";
  if (categorySelect) categorySelect.value = "all";
  if (sortSelect) sortSelect.value = "default";

  renderFilteredCatalog();
}

function initToolbar() {
  initCategories();
  renderFilteredCatalog();

  const debouncedSearch = debounce((value) => {
    state.query = value;
    renderFilteredCatalog();
  }, 275);

  searchInput?.addEventListener("input", (event) => {
    debouncedSearch(event.target.value);
  });

  categorySelect?.addEventListener("change", (event) => {
    state.category = event.target.value;
    renderFilteredCatalog();
  });

  sortSelect?.addEventListener("change", (event) => {
    state.sort = event.target.value;
    renderFilteredCatalog();
  });

  resetBtn?.addEventListener("click", resetToolbar);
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

// 6. Кількість пристроїв за категоріями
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

/* renderError(catalogContainer, "Помилка завантаження каталогу", () => {
  console.log("Повторна спроба завантаження");
  renderCards(items, catalogContainer);
}); */
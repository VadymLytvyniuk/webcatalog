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
import { renderCards, renderError } from "./render.js";

const catalogContainer = document.querySelector("#catalog-list");
renderCards(items, catalogContainer);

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
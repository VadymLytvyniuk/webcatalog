// Фільтрує записи за заданою категорією; порожнє значення повертає весь список.
export function filterByCategory(list, category) {
  const normalized = typeof category === "string" ? category.trim() : "";
  if (!normalized || normalized === "all") {
    return [...list];
  }
  return list.filter((item) => item.category === normalized);
}

// Відбирає записи, у яких числове поле знаходиться в заданих межах.
export function filterByRange(list, field, min, max) {
  const hasMin = min !== undefined && min !== null && min !== "" && !Number.isNaN(Number(min));
  const hasMax = max !== undefined && max !== null && max !== "" && !Number.isNaN(Number(max));
  const minVal = hasMin ? Number(min) : -Infinity;
  const maxVal = hasMax ? Number(max) : Infinity;

  return list.filter((item) => {
    const value = Number(item[field]);
    if (Number.isNaN(value)) {
      return false;
    }
    return value >= minVal && value <= maxVal;
  });
}

// Виконує пошук за назвою та виробником без урахування регістру й зайвих пробілів.
export function search(list, query) {
  const normalized = typeof query === "string" ? query.trim().toLowerCase() : "";
  if (!normalized) {
    return [...list];
  }

  return list.filter((item) => {
    const name = String(item.name ?? "").toLowerCase();
    const vendor = String(item.vendor ?? "").toLowerCase();
    return name.includes(normalized) || vendor.includes(normalized);
  });
}

// Сортує записи за текстовими або числовими полями, не змінюючи початковий список.
export function sortBy(list, field, direction = "asc") {
  const dir = direction === "desc" ? -1 : 1;
  const copy = [...list];

  copy.sort((a, b) => {
    const valA = a[field];
    const valB = b[field];

    if (typeof valA === "number" && typeof valB === "number") {
      return (valA - valB) * dir;
    }

    const strA = String(valA ?? "");
    const strB = String(valB ?? "");
    return strA.localeCompare(strB, "uk", { sensitivity: "base" }) * dir;
  });

  return copy;
}

// Повертає унікальні відсортовані категорії для випадного списку фільтра.
export function getCategories(list) {
  const categories = list
    .map((item) => item.category)
    .filter((cat) => typeof cat === "string" && cat.trim() !== "");
  return [...new Set(categories)].sort((a, b) =>
    a.localeCompare(b, "uk", { sensitivity: "base" })
  );
}

// Підраховує кількість записів у кожній категорії.
export function countByCategory(list) {
  return list.reduce((acc, item) => {
    const cat = item.category;
    acc[cat] = (acc[cat] ?? 0) + 1;
    return acc;
  }, {});
}

// Знаходить запис за ідентифікатором або повертає undefined.
export function findById(list, id) {
  return list.find((item) => item.id === id);
}

// Об'єднує фільтрацію за категорією, діапазоном, пошук і сортування в одному виклику.
export function applyFilters(list, options = {}) {
  const {
    category = "",
    query = "",
    range = null,
    sortField = "name",
    sortDirection = "asc"
  } = options;

  let result = filterByCategory(list, category);

  if (range && range.field) {
    result = filterByRange(result, range.field, range.min, range.max);
  }

  result = search(result, query);
  result = sortBy(result, sortField, sortDirection);

  return result;
}

// Власна функція: фільтрує записи за наявністю заданого тегу без урахування регістру.
export function filterByTag(list, tag) {
  const normalized = typeof tag === "string" ? tag.trim().toLowerCase() : "";
  if (!normalized) {
    return [...list];
  }
  return list.filter(
    (item) => Array.isArray(item.tags) && item.tags.some((t) => String(t).toLowerCase() === normalized)
  );
}

// Власна функція: відбирає пристрої з підтримкою PoE; за вимкненого фільтра повертає весь список.
export function filterByPoe(list, poeOnly = true) {
  if (!poeOnly) {
    return [...list];
  }
  return list.filter((item) => Boolean(item.poe) === true);
}

// ФункціЯ для повернення трьох найдорожчих записів
export function getTopThreeExpensive(list) { 
return sortBy(list, "price", "desc").slice(0, 3);} 
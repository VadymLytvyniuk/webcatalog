const ALLOWED_CATEGORIES = new Set([
  "switches",
  "routers",
  "access-points",
  "firewalls",
  "Комутатор",
  "Маршрутизатор",
  "Точка доступу",
  "Мережевий екран"
]);

function isValidIntegerInRange(rawValue, min, max) {
  const trimmed = String(rawValue ?? "").trim();
  if (trimmed === "") return false;

  const num = Number(trimmed);
  return Number.isInteger(num) && num >= min && num <= max;
}

function isValidNumberInRange(rawValue, min, max) {
  const trimmed = String(rawValue ?? "").trim();
  if (trimmed === "") return false;

  const num = Number(trimmed);
  return Number.isFinite(num) && num >= min && num <= max;
}

function isValidHttpUrl(rawValue) {
  const trimmed = String(rawValue ?? "").trim();
  if (!trimmed) return true;

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

// Чиста функція перевірки значень форми: повертає масив { field, message } і не чіпає DOM
export function validateDeviceForm(values = {}) {
  const errors = [];

  const name = String(values.name ?? "").trim();
  const vendor = String(values.vendor ?? "").trim();
  const category = String(values.category ?? "").trim();
  const yearRaw = String(values.year ?? "").trim();
  const portsRaw = String(values.ports ?? "").trim();
  const throughputRaw = String(values.throughput ?? "").trim();
  const priceRaw = String(values.price ?? "").trim();
  const website = String(values.website ?? "").trim();
  const description = String(values.description ?? "").trim();

  // 1. Обов'язкове текстове поле з межами довжини (назва пристрою)
  if (!name) {
    errors.push({
      field: "name",
      message: "Вкажіть назву або модель пристрою."
    });
  } else if (name.length < 2 || name.length > 100) {
    errors.push({
      field: "name",
      message: "Назва має містити від 2 до 100 символів."
    });
  }

  // 2. Обов'язкове текстове поле виробника з межами довжини
  if (!vendor) {
    errors.push({
      field: "vendor",
      message: "Вкажіть виробника."
    });
  } else if (vendor.length < 2 || vendor.length > 50) {
    errors.push({
      field: "vendor",
      message: "Назва виробника має містити від 2 до 50 символів."
    });
  }

  // 3. Значення зі списку дозволених (категорія)
  if (!category || !ALLOWED_CATEGORIES.has(category)) {
    errors.push({
      field: "category",
      message: "Оберіть категорію зі списку дозволених."
    });
  }

  // 4. Ціле число в заданих межах (рік випуску)
  if (!isValidIntegerInRange(yearRaw, 2000, 2026)) {
    errors.push({
      field: "year",
      message: "Рік випуску має бути цілим числом від 2000 до 2026 (без сторонніх символів)."
    });
  }

  // 5. Ціле число в заданих межах (кількість портів)
  if (!isValidIntegerInRange(portsRaw, 1, 100)) {
    errors.push({
      field: "ports",
      message: "Кількість портів має бути цілим числом від 1 до 100 (без сторонніх символів)."
    });
  }

  // 6. Числове значення пропускної здатності в межах
  if (!isValidNumberInRange(throughputRaw, 1, 100)) {
    errors.push({
      field: "throughput",
      message: "Пропускна здатність має бути числом від 1 до 100 Гбіт/с."
    });
  }

  // 7. Необов'язкова ціна в заданих межах
  if (priceRaw !== "" && !isValidNumberInRange(priceRaw, 1, 1000000)) {
    errors.push({
      field: "price",
      message: "Ціна має бути числом від 1 до 1 000 000."
    });
  }

  // 8. Безпечний URL сайту виробника
  if (!isValidHttpUrl(website)) {
    errors.push({
      field: "website",
      message: "Введіть коректний URL з протоколом http:// або https://."
    });
  }

  // 9. Межа довжини опису
  if (description.length > 1000) {
    errors.push({
      field: "description",
      message: "Опис не може перевищувати 1000 символів."
    });
  }

  return errors;
}
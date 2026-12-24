# Звіт з лабораторної роботи № 9

**Тема:** Форма, збереження стану та захист клієнтської частини      
**Виконав(ла):** Литвинюк Вадим, група КІ  
**Дата:** [24.12.2026]

---

## 1. Мета роботи

Доповнити форму додавання запису до робочого стану елементами безпеки й закрити
місця, через які на сторінку потрапляє чужий код. Після цієї роботи застосунок буде
готовий для надання у користування стороннім без застережень.

---

## 2. Таблиця точок входу

| Місце виведення | Місце виведення | спосіб виведення |
|---|---|---|
| Список карток (#catalog-list, index.html) | devices (JSON з api.js + нові записи з форми add.html) | DOM API (renderCards, textContent, без innerHTML) |
| Список категорій (#catalog-category, index.html) | getCategories(devices) | document.createElement("option") + textContent + replaceChildren() |
| Лічильник результатів (#results-count, index.html) | Довжина відфільтрованого та повного масиву devices | counter.textContent |
| Порожній стан / помилка (#catalog-list, #item-detail) | Текст повідомлення про відсутність записів або помилку мережі (formatLoadError) | renderEmpty() / renderError() через DOM API (textContent) |
| Сторінка деталей пристрою (#item-detail, item.html) | Об’єкт device з devices (знайдений за ?id= із URL) та state.favorites | document.createElement + textContent + replaceChildren() |
| Посилання на сайт виробника (item.html) | Поле device.website | safeHref() (дозволено лише http: / https:) + <a rel="noopener noreferrer"> |
| Зображення пристрою (item.html) | Поля device.image, device.imageItem або fallback img/... | safeImageSrc() (перевірка локального шляху img/ / http(s): / data:image/...) |
| Повідомлення «Пристрій не знайдено» (item.html) | Параметр ?id= з window.location.search | renderItemNotFound() через createElement + textContent + replaceChildren() |
| Помилки валідації біля полів ([data-error-for="..."], add.html) | Результат validateDeviceForm(values) | errorEl.textContent + aria-invalid="true" |
| Статус після додавання (#form-status, add.html) | Назва створеного запису newItem.name | formStatus.textContent |
| Поля тулбара при завантаженні (index.html) | localStorage (webcatalog_filters_v1, webcatalog_favorites_v1) | safeParse() + normalizeFilters() / normalizeFavorites() → присвоєння .value |

---

## 3. Код функцій

```
const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);

/**
 * Безпечно приводить значення до рядка для текстового виведення
 * (запобігає "undefined"/"null" у тексті та не виконує розмітку).
 */
export function safeText(value, fallback = "") {
  if (value === null || value === undefined) {
    return fallback;
  }
  return String(value);
}

/**
 * Перевіряє та нормалізує URL.
 * Повертає безпечний канонічний рядок або fallback (за замовчуванням null).
 */
export function safeHref(rawUrl, fallback = null) {
  if (typeof rawUrl !== "string") {
    return fallback;
  }

  // 1. Нормалізація: прибираємо пробіли й керуючі символи (табуляції, переноси рядків)
  const normalizedInput = rawUrl.replace(/[\u0000-\u001F\u007F]/g, "").trim();
  if (!normalizedInput) {
    return fallback;
  }

  try {
    // 2. Канонізація через стандартний парсер URL відносно поточного origin
    const parsed = new URL(normalizedInput, window.location.origin);

    // 3. Суворий allowlist схем (відсікає javascript:, data:, vbscript:, file: тощо)
    if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
      return fallback;
    }

    return parsed.href;
  } catch {
    return fallback;
  }
}

/**
 * Безпечний парсинг JSON із поверненням запасного значення
 * при синтаксичних помилках або явному "null".
 */
export function safeParse(raw, fallback = null) {
  if (typeof raw !== "string") {
    return fallback;
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return fallback;
  }

  try {
    const parsed = JSON.parse(trimmed);
    return parsed === null ? fallback : parsed;
  } catch {
    return fallback;
  }
}
```  
Нормалізація в safeHref потрібна для виявлення замаскованих небезпечних адрес. Вона очищає пробіли й керуючі символи, нормалізує регістр і перевіряє протокол через new URL(). Дозволяються лише безпечні схеми http: та https:, а небезпечні (javascript:, data:, vbscript: тощо) відхиляються. Також підтримуються відносні адреси завдяки використанню window.location.origin як бази.

---

## 4. Правила перевірки форми

* Назва пристрою (name) - обов’язкове поле, довжина після trim() від 2 до 100 символів.
* Виробник (vendor) - обов’язкове поле, довжина після trim() від 2 до 50 символів.
* Категорія (category) - обов’язкове значення зі списку дозволених (ALLOWED_CATEGORIES).
* Рік випуску (year) - ціле число в межах 2000..2026 через isValidIntegerInRange.
* Кількість портів (ports) - ціле число в межах 1..100 через isValidIntegerInRange.
* Пропускна здатність (throughput) - обов’язкове число в межах 1..100 Гбіт/с через isValidNumberInRange.
* Ціна (price) - необов’язкове число в межах 1..1000000 (якщо не порожнє) через isValidNumberInRange.
* Сайт виробника (website) — необов’язковий URL з протоколом http: або https: через isValidHttpUrl.
* Опис (description) - необов’язкове поле, довжина до 1000 символів.

```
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
```  

---

## 5. Результати

**Адреса опублікованого сайту:** https://vadymlytvyniuk.github.io/webcatalog/

**Скріншот 1.** Форма з повідомленнями біля відповідних полів.

![Повідомленнями біля полів форми](../img/screenshots/lab9.1.png)

**Скріншот 2.** Перевірка 1 (небезпечна назва показана як текст).

![Небезпечна назва показана як текст](../img/screenshots/lab9.2.png)

**Скріншот 3.** Перевірка 2 (зіпсоване сховище, сторінка працює).

![Сторінка працює](../img/screenshots/lab9.3.png)
![Зіпсоване сховище](../img/screenshots/lab9.4.png)

---

## 6. Текст політики безпеки

```  
default-src 'self';
script-src 'self';
style-src 'self';
img-src 'self' data: https:;
connect-src 'self';
font-src 'self';
object-src 'none';
base-uri 'self';
form-action 'self';
```  

* Inline-обробники подій (наприклад, onclick у розмітці)
Як виправлено: прибрано inline-атрибути з HTML і переведено події на addEventListener (зокрема для .js-details-disabled).
* Динамічний HTML-рендер (innerHTML) / ризик ін’єкції скриптів
Як виправлено: переведено виведення даних каталогу, деталей та статусів на DOM API (createElement, textContent, replaceChildren) у поєднанні з safeHref / safeImageSrc.
* Вбудовані / інжектовані dev-скрипти під час локального тестування (зокрема сценарій Live Server за script-src-elem)
Як виправлено: прибрано залежність від ін’єктованих скриптів локального сервера та проведено фінальну перевірку на статичному деплої (GitHub Pages).
* Вбудовування сторінки у фрейми (frame-ancestors у <meta>)
Як виправлено: зафіксовано обмеження специфікації (браузери ігнорують frame-ancestors у <meta>-тегах, а GitHub Pages не дає правити HTTP-заголовки відповіді); на власному сервері це задається HTTP-заголовком Content-Security-Policy: frame-ancestors 'none' (або дозволеного домену) та за потреби X-Frame-Options: DENY.

---

## 7. Що свідомо не зберігається у сховищі браузера

* Повний каталог пристроїв (JSON / масив devices) - це довідникові/серверні дані, які мають оновлюватися централізовано; кешування всього каталогу в localStorage створює ризик розсинхрону та дарма витрачає квоту сховища.
* HTML-фрагменти та готова розмітка - збереження розмітки в сховищі підвищує ризик XSS під час повторного рендеру і суперечить підходу з безпечним DOM API (createElement, textContent, replaceChildren).
* Облікові дані, токени доступу та ключі - сховище доступне будь-якому JavaScript у межах origin, тому навіть одинична вразливість XSS призводить до витоку секретів.
* Сирі логи, трасування та діагностичні дампи - можуть містити службові деталі оточення й швидко засмічують обмежений обсяг сховища.
* Рантайм-об’єкти та стани виконання (AbortController, посилання на DOM-вузли, таймери, активні колбеки) - не серіалізуються коректно в JSON і втрачають сенс після перезавантаження сторінки.
* Неперевірені чернетки з небезпечними полями / тимчасові тестові payload-и - не варто закріплювати як персистентний стан, щоб після оновлення сторінки не тягнувся сміттєвий або компрометувальний ввід.

---

## 7. Труднощі та їх усунення

| Що не вийшло | У чому була причина | Як розв'язано |
|---|---|---|
| | | |
| | | |

Під час виконання роботи жодних проблем не виникало.

---

## 8. Висновок

Під час виконання лабораторної роботи було вдосконалено захист клієнтської частини вебзастосунку. Реалізовано безпечне виведення даних, перевірку форми додавання записів за дев’ятьма правилами та захищене зберігання даних через safeParse. Додано політику безпеки вмісту CSP, усунуто вбудовані обробники подій і скрипти в HTML. Також перевірено відсутність сторонніх залежностей, ключів доступу та помилок у консолі. Усі сторінки пройшли перевірку валідатором і аудит доступності. Застосунок опубліковано та перевірено за робочою адресою.
.

---

## 9. Використані джерела

[Методичні вказівки до виконання лабораторної роботи](https://classroom.google.com/u/0/c/ODc3NjQwNTAyMzI2/a/ODk4MjE3ODg2MjM4/details)      
[Стартовий репозиторій для виконання роботи наданий викладачем](https://github.com/severyn-courses/webcatalog)  
ChatGPT (OpenAI)
// Повернення DOM-елемента картки
export function createCard(item, favorites = []) {
  const article = document.createElement("article");
  article.className = item.featured ? "card card--featured" : "card";
  article.dataset.id = String(item.id ?? "");

  const title = document.createElement("h3");
  title.textContent = item.name ?? "";

  const img = document.createElement("img");
  if (isSafeImageUrl(item.image)) {
    img.src = item.image;
  }
  img.alt = item.name ? `Зображення пристрою ${item.vendor} ${item.name}` : "Зображення мережевого пристрою";
  img.width = 400;
  img.height = 300;
  img.loading = "lazy";

  const dl = document.createElement("dl");
  dl.className = "list";

  const specs = [
    createSpecItem("Категорія:", item.category),
    createSpecItem("Виробник:", item.vendor),
    createSpecItem("Кількість портів:", item.ports),
    createSpecItem(
      "Пропускна здатність:",
      item.throughput != null ? `${item.throughput} Гбіт/с` : ""
    ),
    createSpecItem("Ціна:", item.price !== undefined ? `${item.price} $` : "")
  ];

  for (const { dt, dd } of specs) {
    dl.append(dt, dd);
  }

  const tagsList = document.createElement("ul");
  const tags = Array.isArray(item.tags) ? item.tags : [];
  for (const tag of tags) {
    const li = document.createElement("li");
    li.className = "tag";
    li.textContent = String(tag);
    tagsList.append(li);
  }

  const itemId = String(item.id ?? "");
  const isFavorite = Array.isArray(favorites) && favorites.includes(itemId);

  const favBtn = document.createElement("button");
  favBtn.type = "button";
  favBtn.className = isFavorite ? "button card__fav-btn is-favorite" : "button card__fav-btn";
  favBtn.dataset.id = itemId;
  favBtn.setAttribute("aria-pressed", String(isFavorite));
  favBtn.textContent = isFavorite ? "В обраному ♥" : "В обране ♡";

  const detailsParagraph = document.createElement("p");
  const detailsLink = document.createElement("a");
  detailsLink.href = `item.html?id=${encodeURIComponent(item.id ?? "")}`;
  detailsLink.textContent = item.name ? `Детальніше про ${item.vendor} ${item.name}` : "Детальніше";
  detailsParagraph.append(detailsLink);

  article.append(title, img, dl, tagsList, favBtn, detailsParagraph);

  return article;
}

// Перевірка безпечності URL зображення
function isSafeImageUrl(url) {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("img/") || trimmed.startsWith("./img/") || trimmed.startsWith("/")) {
    return true;
  }
  try {
    const parsed = new URL(trimmed, window.location.origin);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

// Допоміжна функція для створення пари <dt> і <dd> у списку характеристик
function createSpecItem(label, value) {
  const dt = document.createElement("dt");
  dt.textContent = label;

  const dd = document.createElement("dd");
  dd.textContent = String(value ?? "");

  return { dt, dd };
}

// Очищення контейнера і рендеринг списку карток
export function renderCards(list, container, favorites = []) {
  if (!container) {
    return;
  }

  container.removeAttribute("aria-busy");
  container.textContent = "";

  if (!Array.isArray(list) || list.length === 0) {
    renderEmpty(container, "За заданими параметрами пристроїв не знайдено.");
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const item of list) {
    fragment.append(createCard(item, favorites));
  }
  container.append(fragment);
}

// Відображення порожнього стану із поясненням
export function renderEmpty(container, message = "Список порожній.") {
  if (!container) {
    return;
  }

  container.removeAttribute("aria-busy");
  container.textContent = "";

  const box = document.createElement("div");
  box.className = "card";

  const heading = document.createElement("h3");
  heading.textContent = "Записів не знайдено";

  const text = document.createElement("p");
  text.textContent = message;

  box.append(heading, text);
  container.append(box);
}

// Відображення стану помилки з кнопкою повтору дії
export function renderError(container, message = "Сталася помилка.", onRetry) {
  if (!container) {
    return;
  }

  container.removeAttribute("aria-busy");
  container.textContent = "";

  const box = document.createElement("div");
  box.className = "card";
  box.setAttribute("role", "alert");

  const heading = document.createElement("h3");
  heading.textContent = "Помилка";

  const text = document.createElement("p");
  text.textContent = message;

  const retryBtn = document.createElement("button");
  retryBtn.type = "button";
  retryBtn.className = "button";
  retryBtn.textContent = "Спробувати ще раз";

  if (typeof onRetry === "function") {
    retryBtn.addEventListener("click", onRetry);
  }

  box.append(heading, text, retryBtn);
  container.append(box);
}

// Відображення стану завантаження
export function renderLoading(container, message = "Завантажуємо каталог пристроїв...") {
  if (!container) return;

  container.setAttribute("aria-busy", "true");
  container.textContent = "";

  const box = document.createElement("div");
  box.className = "card";
  box.setAttribute("role", "status");

  const text = document.createElement("p");
  text.textContent = message;

  box.append(text);
  container.append(box);
}
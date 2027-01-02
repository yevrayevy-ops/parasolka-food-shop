const APPS_SCRIPT_URL = "/api/google";

const tg = window.Telegram?.WebApp;

// В обычном браузере telegram-web-app.js тоже создаёт WebApp,
// но initData пустой — по нему отличаем Telegram от веба.
const isTelegram = Boolean(tg?.initData);

if (isTelegram) {
  tg.ready();
  tg.expand();
}

let products = [];
const cart = {};

const IN_STOCK_CATEGORY = "Товари в наявності";

// Временно показываем только товары в наличии.
// Чтобы вернуть предзаказные категории — поставьте false.
const SHOW_ONLY_IN_STOCK = false;

/* =========================================================
   PICKUP POINTS (точки выдачи)
   Клиент выбирает точку в начале заказа: витрина «товары
   в наличии» показывает сток выбранной точки, предзаказ
   одинаковый для всех точек.
   Сток по точкам — колонки «Сток: <адрес>» во вкладке
   «Товары» (см. api/stock.js). Главная точка пока живёт
   на колонке H «Кількість у стоку»: её списывает Apps
   Script при заказе. Колонка «Сток: Szondi utca 33» уже
   создана как зеркало H и станет источником после
   обновления Apps Script.
   Чтобы добавить точку: новая колонка «Сток: <адрес>»
   в таблице + запись сюда с main: false.
========================================================= */

const PICKUP_POINTS = [
  { id: "szondi33", name: "Szondi utca 33", main: true }
];

let pickupPointId = (() => {
  try {
    const saved = localStorage.getItem("parasolka_pickup_point");
    if (PICKUP_POINTS.some(p => p.id === saved)) return saved;
  } catch (e) {}
  return PICKUP_POINTS[0].id;
})();

function currentPickupPoint() {
  return (
    PICKUP_POINTS.find(p => p.id === pickupPointId) ||
    PICKUP_POINTS[0]
  );
}

// Сток товара в конкретной точке. Главная точка — живой
// сток колонки H из Apps Script; остальные — их колонки
// «Сток: <адрес>», подтянутые через /api/stock.
function pointStock(product, point) {
  if (!point || point.main) {
    return Number(product?.stockQuantity || 0);
  }
  const byPoint = product?.stockByPoint || {};
  return Number(byPoint[point.name] || 0);
}

function selectedPointStock(product) {
  return pointStock(product, currentPickupPoint());
}

// Точки, где товар есть, кроме выбранной (для подсказки
// «є в іншій точці»).
function otherPointsWithStock(product) {
  return PICKUP_POINTS.filter(
    point =>
      point.id !== pickupPointId &&
      pointStock(product, point) > 0
  );
}

// Первый рендер каталога: разделы открыты, чтобы товары
// не прятались во свёрнутых категориях/подкатегориях.
let catalogInitialized = false;

// Поточний пошуковий запит, уже в нижньому регістрі.
// Порожній — звичайний вигляд каталогу за категоріями.
let searchQuery = "";

/* =========================================================
   I18N: українська / English / Magyar
   Product name translations live in translations.json
   (generated from the catalog sheet columns K/L).
========================================================= */

const I18N = {
  uk: {
    shop: "🛍 Магазин",
    welcomeTitle: "Ласкаво просимо до Parasolka Food Shop 💛",
    welcomeText: "Магазин українських продуктів у Будапешті. 20% від кожного замовлення йде на дитячі програми Parasolka.",
    pickupPoint: "📍 Точка видачі",
    pickupPointCart: "Точка видачі:",
    availableAtOtherPoint: "📍 Є в іншій точці: ",
    onlyAtOtherPoint: "У вибраній точці цього товару немає. Він є в іншій точці: ",
    title: "Магазин",
    cart: "🛒 Кошик",
    total: "Разом:",
    checkout: "Оформити замовлення",
    myOrders: "📋 Мої замовлення",
    checkoutTitle: "Оформлення замовлення",
    name: "Ім’я",
    namePh: "Ваше ім’я",
    phone: "Телефон",
    fulfillment: "Спосіб отримання",
    pickup: "Самовивіз — безкоштовно",
    delivery: "Доставка — 2 000 Ft",
    deliveryDistrict: "Район доставки",
    chooseDistrict: "Оберіть район",
    district: "район",
    deliveryAddress: "Адреса доставки (вулиця, номер будинку, квартира)",
    deliveryAddressPh: "Наприклад: Király utca 10, 2/5",
    deliveryNote: "Доставка доступна лише в районах VI, VII, VIII та IX Будапешта.",
    comment: "Коментар",
    commentPh: "Додаткова інформація",
    confirmOrder: "Підтвердити замовлення",
    back: "Назад",
    orderAccepted: "✅ Замовлення прийнято!",
    backToShop: "🛍 Повернутися до магазину",
    loadingProducts: "Завантажуємо товари…",
    other: "Інше",
    inStockCat: "🟢 Товари в наявності — можна забрати зараз",
    preorderCat: "📦 Товари за попереднім замовленням",
    canPickupNow: "🟢 Можна забрати зараз",
    stockLeft: "В наявності: ",
    stockPcs: " шт",
    preorderBadge: "📦 Попереднє замовлення · знижка 10%",
    preorderExpected: "📅 Очікувана дата отримання: ",
    outOfStock: " — немає в наявності",
    onlyAvailable: "Доступно лише ",
    pcs: " шт.",
    cartEmpty: "Кошик поки порожній",
    inStock: "🟢 Товари в наявності",
    inStockSub: "Можна забрати зараз · без знижки",
    preorder: "📦 Попереднє замовлення",
    preorderSub: "Потрібно замовляти заздалегідь · знижка 10%",
    subtotal: "Сума:",
    discount: "Знижка 10%:",
    afterDiscount: "Після знижки:",
    toPay: "До сплати:",
    parasolkaShare: "20% на користь Парасольки:",
    loadProductsError: "Не вдалося завантажити товари.<br><br>Перевірте підключення до інтернету та спробуйте відкрити магазин ще раз.",
    loadingOrders: "Завантажуємо замовлення…",
    noOrders: "У вас ще немає замовлень.",
    searchPh: "Пошук товарів…",
    searchNoResults: "Нічого не знайдено. Спробуйте іншу назву.",
    inStockShort: "Можна забрати зараз",
    preorderShort: "Потрібно замовляти заздалегідь",
    orderNo: "Замовлення №",
    status: "Статус:",
    subtotalBefore: "Сума до знижки:",
    commentLabel: "Коментар:",
    noTelegramId: "Не вдалося визначити Telegram ID.<br><br>Відкрийте магазин через Telegram.",
    loadOrdersError: "Не вдалося завантажити замовлення.<br><br>Спробуйте ще раз.",
    itemsWithDiscount: "Товари з урахуванням знижки:",
    deliveryLabel: "Доставка:",
    enterNamePhone: "Вкажіть ім’я та телефон",
    deliveryDistrictsOnly: "Доставка доступна лише в районах VI, VII, VIII та IX.",
    enterAddress: "Вкажіть адресу доставки.",
    cartEmptyAlert: "Кошик порожній",
    sending: "Відправляємо…",
    orderSent: "Замовлення відправлено! Ми зв’яжемося з вами для підтвердження.",
    orderSendError: "Не вдалося відправити замовлення. Спробуйте ще раз.",
    hello: "Вітаємо, ",
    successContactPickup: "📩 Замовлення отримано. Найближчим часом з вами зв’яжеться людина, щоб домовитися, коли забрати.",
    successContactDelivery: "📩 Замовлення отримано. Найближчим часом з вами зв’яжеться людина, щоб домовитися про доставку.",
    successQuestions: "З усіх питань можете писати в Telegram @Jeniay1.",
    successDonation: "20% вартості замовлення йде на дитячі програми Parasolka.",
    categories: {
      "Товари в наявності": "Товари в наявності",
      "Ковбаси та м'ясні делікатеси": "Ковбаси та м'ясні делікатеси",
      "Солодощі": "Солодощі",
      "Рибні снеки": "Рибні снеки",
      "Сири": "Сири",
      "Риба та морепродукти": "Риба та морепродукти",
      "Ікра Lemberg": "Ікра Lemberg",
      "Снеки та грінки": "Снеки та грінки",
      "Соуси та приправи": "Соуси та приправи",
      "Мед": "Мед",
      "Ікра": "Ікра",
      "Соління та ферментовані овочі": "Соління та ферментовані овочі",
      "Горіхи та насіння": "Горіхи та насіння",
      "М'ясо та делікатеси": "М'ясо та делікатеси",
      "Консервація та готові страви": "Консервація та готові страви",
      "Чай та напої": "Чай та напої",
      "Снеки": "Снеки",
      "Ковбаси та м’ясні снеки": "Ковбаси та м’ясні снеки",
      "Соуси та заправки": "Соуси та заправки",
      "Бакалія": "Бакалія",
      "Інше": "Інше"
    },
    statuses: {}
  },
  en: {
    shop: "🛍 Shop",
    welcomeTitle: "Welcome to Parasolka Food Shop 💛",
    welcomeText: "A shop of Ukrainian products in Budapest. 20% of every order supports Parasolka children's programs.",
    pickupPoint: "📍 Pickup point",
    pickupPointCart: "Pickup point:",
    availableAtOtherPoint: "📍 Available at another pickup point: ",
    onlyAtOtherPoint: "This item is not available at the selected pickup point. It is available at: ",
    title: "Shop",
    cart: "🛒 Cart",
    total: "Total:",
    checkout: "Checkout",
    myOrders: "📋 My orders",
    checkoutTitle: "Checkout",
    name: "Name",
    namePh: "Your name",
    phone: "Phone",
    fulfillment: "How to receive",
    pickup: "Pickup — free",
    delivery: "Delivery — 2,000 Ft",
    deliveryDistrict: "Delivery district",
    chooseDistrict: "Choose a district",
    district: "district",
    deliveryAddress: "Delivery address (street, house number, flat)",
    deliveryAddressPh: "E.g.: Király utca 10, 2/5",
    deliveryNote: "Delivery is available only in districts VI, VII, VIII and IX of Budapest.",
    comment: "Comment",
    commentPh: "Additional information",
    confirmOrder: "Confirm order",
    back: "Back",
    orderAccepted: "✅ Order accepted!",
    backToShop: "🛍 Back to the shop",
    loadingProducts: "Loading products…",
    other: "Other",
    inStockCat: "🟢 In stock — ready for pickup now",
    preorderCat: "📦 Pre-order items",
    canPickupNow: "🟢 Ready for pickup now",
    stockLeft: "In stock: ",
    stockPcs: " pcs",
    preorderBadge: "📦 Pre-order · 10% discount",
    preorderExpected: "📅 Expected pickup date: ",
    outOfStock: " — out of stock",
    onlyAvailable: "Only ",
    pcs: " pcs available",
    cartEmpty: "Your cart is empty",
    inStock: "🟢 In stock",
    inStockSub: "Ready for pickup now · no discount",
    preorder: "📦 Pre-order",
    preorderSub: "Order in advance · 10% discount",
    subtotal: "Subtotal:",
    discount: "10% discount:",
    afterDiscount: "After discount:",
    toPay: "To pay:",
    parasolkaShare: "20% goes to Parasolka:",
    loadProductsError: "Could not load products.<br><br>Check your internet connection and try opening the shop again.",
    loadingOrders: "Loading orders…",
    noOrders: "You have no orders yet.",
    searchPh: "Search products…",
    searchNoResults: "Nothing found. Try another product name.",
    inStockShort: "Ready for pickup now",
    preorderShort: "Order in advance",
    orderNo: "Order #",
    status: "Status:",
    subtotalBefore: "Subtotal before discount:",
    commentLabel: "Comment:",
    noTelegramId: "Could not determine your Telegram ID.<br><br>Please open the shop via Telegram.",
    loadOrdersError: "Could not load orders.<br><br>Please try again.",
    itemsWithDiscount: "Items with discount:",
    deliveryLabel: "Delivery:",
    enterNamePhone: "Please enter your name and phone",
    deliveryDistrictsOnly: "Delivery is available only in districts VI, VII, VIII and IX.",
    enterAddress: "Please enter the delivery address.",
    cartEmptyAlert: "Your cart is empty",
    sending: "Sending…",
    orderSent: "Order sent! We will contact you to confirm.",
    orderSendError: "Could not send the order. Please try again.",
    hello: "Hello, ",
    successContactPickup: "📩 Your order has been received. Someone will contact you shortly to arrange pickup.",
    successContactDelivery: "📩 Your order has been received. Someone will contact you shortly to arrange delivery.",
    successQuestions: "For any questions, you can message us on Telegram @Jeniay1.",
    successDonation: "20% of your order supports Parasolka children's programs.",
    categories: {
      "Товари в наявності": "In stock",
      "Ковбаси та м'ясні делікатеси": "Sausages & meat delicacies",
      "Солодощі": "Sweets",
      "Рибні снеки": "Fish snacks",
      "Сири": "Cheeses",
      "Риба та морепродукти": "Fish & seafood",
      "Ікра Lemberg": "Lemberg caviar",
      "Снеки та грінки": "Snacks & croutons",
      "Соуси та приправи": "Sauces & seasonings",
      "Мед": "Honey",
      "Ікра": "Caviar & roe",
      "Соління та ферментовані овочі": "Pickles & fermented vegetables",
      "Горіхи та насіння": "Nuts & seeds",
      "М'ясо та делікатеси": "Meat & delicacies",
      "Консервація та готові страви": "Canned food & ready meals",
      "Чай та напої": "Tea & drinks",
      "Снеки": "Snacks",
      "Ковбаси та м’ясні снеки": "Sausages & meat snacks",
      "Соуси та заправки": "Sauces & dressings",
      "Бакалія": "Groceries",
      "Інше": "Other"
    },
    statuses: {
      "Новый": "New",
      "Новий": "New",
      "заказ выдан": "Issued",
      "заказ выдан заказчику": "Issued",
      "ждёт выдачи": "Waiting for pickup",
      "Отменён": "Cancelled",
      "Скасовано": "Cancelled"
    }
  },
  hu: {
    shop: "🛍 Bolt",
    welcomeTitle: "Üdvözöljük a Parasolka Food Shopban 💛",
    welcomeText: "Ukrán termékek boltja Budapesten. Minden rendelés 20%-a a Parasolka gyermekprogramjait támogatja.",
    pickupPoint: "📍 Átvételi pont",
    pickupPointCart: "Átvételi pont:",
    availableAtOtherPoint: "📍 Elérhető másik átvételi ponton: ",
    onlyAtOtherPoint: "Ez a termék a kiválasztott átvételi ponton nem elérhető. Elérhető itt: ",
    title: "Bolt",
    cart: "🛒 Kosár",
    total: "Összesen:",
    checkout: "Megrendelés",
    myOrders: "📋 Rendeléseim",
    checkoutTitle: "Megrendelés leadása",
    name: "Név",
    namePh: "Az Ön neve",
    phone: "Telefon",
    fulfillment: "Átvétel módja",
    pickup: "Személyes átvétel — ingyenes",
    delivery: "Kiszállítás — 2 000 Ft",
    deliveryDistrict: "Kiszállítási kerület",
    chooseDistrict: "Válasszon kerületet",
    district: "kerület",
    deliveryAddress: "Kiszállítási cím (utca, házszám, lakás)",
    deliveryAddressPh: "Pl.: Király utca 10, 2/5",
    deliveryNote: "Kiszállítás csak Budapest VI., VII., VIII. és IX. kerületébe érhető el.",
    comment: "Megjegyzés",
    commentPh: "További információ",
    confirmOrder: "Rendelés megerősítése",
    back: "Vissza",
    orderAccepted: "✅ Rendelés elfogadva!",
    backToShop: "🛍 Vissza a boltba",
    loadingProducts: "Termékek betöltése…",
    other: "Egyéb",
    inStockCat: "🟢 Készleten — azonnal átvehető",
    preorderCat: "📦 Előrendelhető termékek",
    canPickupNow: "🟢 Azonnal átvehető",
    stockLeft: "Készleten: ",
    stockPcs: " db",
    preorderBadge: "📦 Előrendelés · 10% kedvezmény",
    preorderExpected: "📅 Várható átvételi dátum: ",
    outOfStock: " — nincs készleten",
    onlyAvailable: "Csak ",
    pcs: " db érhető el",
    cartEmpty: "A kosár üres",
    inStock: "🟢 Készleten",
    inStockSub: "Azonnal átvehető · kedvezmény nélkül",
    preorder: "📦 Előrendelés",
    preorderSub: "Előre kell rendelni · 10% kedvezmény",
    subtotal: "Összeg:",
    discount: "10% kedvezmény:",
    afterDiscount: "Kedvezmény után:",
    toPay: "Fizetendő:",
    parasolkaShare: "20% a Parasolka javára:",
    loadProductsError: "Nem sikerült betölteni a termékeket.<br><br>Ellenőrizze az internetkapcsolatot, és nyissa meg újra a boltot.",
    loadingOrders: "Rendelések betöltése…",
    noOrders: "Még nincs rendelése.",
    searchPh: "Termék keresése…",
    searchNoResults: "Nincs találat. Próbáljon másik terméknevet.",
    inStockShort: "Azonnal átvehető",
    preorderShort: "Előre kell rendelni",
    orderNo: "Rendelés #",
    status: "Állapot:",
    subtotalBefore: "Összeg kedvezmény előtt:",
    commentLabel: "Megjegyzés:",
    noTelegramId: "Nem sikerült meghatározni a Telegram-azonosítót.<br><br>Nyissa meg a boltot Telegramon keresztül.",
    loadOrdersError: "Nem sikerült betölteni a rendeléseket.<br><br>Próbálja újra.",
    itemsWithDiscount: "Termékek kedvezménnyel:",
    deliveryLabel: "Kiszállítás:",
    enterNamePhone: "Adja meg a nevét és telefonszámát",
    deliveryDistrictsOnly: "Kiszállítás csak a VI., VII., VIII. és IX. kerületbe érhető el.",
    enterAddress: "Adja meg a kiszállítási címet.",
    cartEmptyAlert: "A kosár üres",
    sending: "Küldés…",
    orderSent: "Rendelés elküldve! Hamarosan felvesszük Önnel a kapcsolatot a megerősítéshez.",
    orderSendError: "Nem sikerült elküldeni a rendelést. Próbálja újra.",
    hello: "Üdvözöljük, ",
    successContactPickup: "📩 Rendelését megkaptuk. Hamarosan felvesszük Önnel a kapcsolatot, hogy egyeztessük az átvétel időpontját.",
    successContactDelivery: "📩 Rendelését megkaptuk. Hamarosan felvesszük Önnel a kapcsolatot, hogy egyeztessük a kiszállítást.",
    successQuestions: "Kérdés esetén írjon nekünk Telegramon: @Jeniay1.",
    successDonation: "A rendelés értékének 20%-a a Parasolka gyermekprogramjait támogatja.",
    categories: {
      "Товари в наявності": "Készleten",
      "Ковбаси та м'ясні делікатеси": "Kolbászok és húsdelikáteszek",
      "Солодощі": "Édességek",
      "Рибні снеки": "Halas snackek",
      "Сири": "Sajtok",
      "Риба та морепродукти": "Halak és tenger gyümölcsei",
      "Ікра Lemberg": "Lemberg kaviár",
      "Снеки та грінки": "Snackek és pirított kockák",
      "Соуси та приправи": "Szószok és fűszerek",
      "Мед": "Méz",
      "Ікра": "Kaviár és ikra",
      "Соління та ферментовані овочі": "Savanyúságok és fermentált zöldségek",
      "Горіхи та насіння": "Diófélék és magvak",
      "М'ясо та делікатеси": "Húsok és delikáteszek",
      "Консервація та готові страви": "Konzervek és készételek",
      "Чай та напої": "Tea és italok",
      "Снеки": "Snackek",
      "Ковбаси та м’ясні снеки": "Kolbászok és húsos snackek",
      "Соуси та заправки": "Szószok és öntetek",
      "Бакалія": "Élelmiszerek",
      "Інше": "Egyéb"
    },
    statuses: {
      "Новый": "Új",
      "Новий": "Új",
      "заказ выдан": "Kiadva",
      "заказ выдан заказчику": "Kiadva",
      "ждёт выдачи": "Átvételre vár",
      "Отменён": "Törölve",
      "Скасовано": "Törölve"
    }
  }
};

const LANGS = ["uk", "en", "hu"];

function initialLang() {
  try {
    const saved = localStorage.getItem("parasolka_lang");
    if (LANGS.includes(saved)) return saved;
  } catch (e) {}
  const tgLang = String(
    tg?.initDataUnsafe?.user?.language_code || ""
  ).slice(0, 2).toLowerCase();
  if (LANGS.includes(tgLang)) return tgLang;
  // Веб-версия без Telegram: язык браузера.
  const browserLang = String(navigator.language || "")
    .slice(0, 2).toLowerCase();
  return LANGS.includes(browserLang) ? browserLang : "uk";
}

let lang = initialLang();
let productTranslations = {};
let productNameByUk = {};

function t(key) {
  return I18N[lang][key] || I18N.uk[key] || key;
}

function categoryName(cat) {
  return I18N[lang].categories[cat] || cat;
}

function productName(p) {
  if (lang === "uk") return p.name;
  const tr = productTranslations[String(p.id)];
  if (tr && tr[lang]) return tr[lang];
  const direct = lang === "en" ? p.nameEn : p.nameHu;
  return direct || p.name;
}

function compareProductNames(a, b) {
  const locale = lang === "uk" ? "uk" : lang === "hu" ? "hu" : "en";
  return productName(a).localeCompare(productName(b), locale, { sensitivity: "base" });
}

function orderItemName(item) {
  if (lang === "uk") return item.name;
  const byId = item.id != null
    ? productTranslations[String(item.id)]
    : null;
  if (byId && byId[lang]) return byId[lang];
  const byName = productNameByUk[String(item.name || "").trim()];
  if (byName && byName[lang]) return byName[lang];
  return item.name;
}

function statusName(status) {
  const s = String(status || "").trim();
  return I18N[lang].statuses[s] || s || "—";
}

function descriptionText(p) {
  const d = String(p.description || "").trim();
  if (!d || lang === "uk") return d;
  return d
    .replace(/(\d+)\s*шт\.?/g, lang === "en" ? "$1 pcs" : "$1 db")
    .replace(/(\d+)\s*г(?![а-яіїєґ])/gi, "$1 g")
    .replace(/(\d+)\s*кг/gi, "$1 kg")
    .replace(/(\d+)\s*мл/gi, "$1 ml")
    .replace(/(\d+)\s*л(?![а-яіїєґ])/gi, "$1 l");
}

async function loadTranslations() {
  try {
    const response = await fetch("translations.json", { cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json();
    productTranslations = data || {};
    productNameByUk = {};
    Object.values(productTranslations).forEach(tr => {
      if (tr && tr.uk) productNameByUk[String(tr.uk).trim()] = tr;
    });
    if (products.length) render();
  } catch (e) {
    console.log("translations.json not loaded", e);
  }
}

function applyStaticTexts() {
  document.documentElement.lang = lang;
  document.title = t("title");
  document.querySelectorAll("[data-i18n]").forEach(el => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-ph]").forEach(el => {
    el.placeholder = t(el.dataset.i18nPh);
  });
  document.querySelectorAll("#langSwitch button").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.lang === lang);
  });
  const district = document.getElementById("deliveryDistrict");
  if (district) {
    [...district.options].forEach(opt => {
      if (!opt.value) opt.textContent = t("chooseDistrict");
      else opt.textContent = opt.value + " " + t("district");
    });
  }
  updateGreeting();
  if (typeof updateCheckoutDeliveryUI === "function") {
    try { updateCheckoutDeliveryUI(); } catch (e) {}
  }
}

function setLang(next) {
  if (!LANGS.includes(next)) return;
  lang = next;
  try { localStorage.setItem("parasolka_lang", lang); } catch (e) {}
  applyStaticTexts();
  renderPickupPoints();
  render();
}

/* =========================================================
   PICKUP POINT SELECTOR
========================================================= */

function renderPickupPoints() {
  const wrap = document.getElementById("pickupPoints");
  if (!wrap) return;

  wrap.innerHTML = PICKUP_POINTS.map(point => `
    <button
      type="button"
      class="pickup-point-btn${point.id === pickupPointId ? " active" : ""}"
      data-point="${escapeHtml(point.id)}"
    >📍 ${escapeHtml(point.name)}</button>
  `).join("");

  wrap.querySelectorAll(".pickup-point-btn").forEach(btn => {
    btn.onclick = () => setPickupPoint(btn.dataset.point);
  });
}

function setPickupPoint(id) {
  if (!PICKUP_POINTS.some(p => p.id === id)) return;
  if (id === pickupPointId) return;

  pickupPointId = id;
  try {
    localStorage.setItem("parasolka_pickup_point", id);
  } catch (e) {}

  renderPickupPoints();
  refreshVisibleProducts();
  render();
}

function updateGreeting() {
  const user = tg?.initDataUnsafe?.user;
  const el = document.getElementById("user");
  if (el && user) {
    el.textContent = t("hello") + (user.first_name || "");
  }
}



const money = n =>
  Number(n || 0).toLocaleString(
    lang === "en" ? "en-US" : lang === "hu" ? "hu-HU" : "uk-UA"
  ) + " Ft";

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getTelegramUser() {
  return tg?.initDataUnsafe?.user || null;
}

function getTelegramId() {
  const user = getTelegramUser();

  return user?.id
    ? String(user.id)
    : "";
}

/* =========================================================
   PRODUCT TYPE
========================================================= */

function isInStockProduct(product) {
  return (
    String(product?.category || "").trim() ===
    IN_STOCK_CATEGORY
  );
}

// Передзамовлення: партія закривається в п'ятницю,
// товар приходить у суботу наступного тижня.
function preorderExpectedDate() {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysToFriday = (5 - d.getDay() + 7) % 7;
  d.setDate(d.getDate() + daysToFriday + 8);
  return d;
}

function preorderExpectedText() {
  const locale =
    lang === "en" ? "en-GB" : lang === "hu" ? "hu-HU" : "uk-UA";
  const s = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long"
  }).format(preorderExpectedDate());
  return t("preorderExpected") + s;
}

// Товар из стока со стоком 0 в витрине не показываем вообще.
// Предзаказные категории (не «Товари в наявності») с E=Да
// остаются заказываемыми независимо от стока.
function isVisibleInCatalog(product) {
  if (!isInStockProduct(product)) {
    return !SHOW_ONLY_IN_STOCK;
  }

  // Показываем товар, если он есть в выбранной точке.
  // Если в выбранной нет, но есть в другой — тоже показываем,
  // с подсказкой «є в іншій точці» (купить можно, сменив точку).
  return (
    selectedPointStock(product) > 0 ||
    otherPointsWithStock(product).length > 0
  );
}

/* =========================================================
   SEARCH
========================================================= */

// Пошук іде по всіх варіантах назви товару: українській (name),
// англійській та угорській — і з полів товару (nameEn/nameHu),
// і з translations.json (productTranslations). Плюс назва
// категорії та підкатегорії (сира й локалізована).
// query уже приведений до нижнього регістру.
function productMatchesSearch(product, query) {
  const tr = productTranslations[String(product.id)] || {};

  const candidates = [
    product.name,
    product.nameEn,
    product.nameHu,
    tr.uk,
    tr.en,
    tr.hu,
    product.category,
    categoryName(product.category || ""),
    product.subcategory,
    categoryName(product.subcategory || "")
  ];

  return candidates.some(value =>
    String(value || "").toLowerCase().includes(query)
  );
}

// Все товары каталога без фильтра витрины: при смене точки
// видимый набор пересобирается из этого списка.
let allProducts = [];

function refreshVisibleProducts() {
  products = allProducts.filter(isVisibleInCatalog);

  // Корзину подрезаем под сток выбранной точки.
  let adjusted = false;
  Object.keys(cart).forEach(id => {
    const product = allProducts.find(
      p => String(p.id) === String(id)
    );
    if (!product) {
      delete cart[id];
      adjusted = true;
      return;
    }
    if (isInStockProduct(product)) {
      const max = selectedPointStock(product);
      if (cart[id] > max) {
        if (max > 0) cart[id] = max;
        else delete cart[id];
        adjusted = true;
      }
    }
  });
  return adjusted;
}

/* =========================================================
   CUSTOMER DATA
========================================================= */

async function loadCustomerData() {
  const nameInput =
    document.getElementById("name");

  const phoneInput =
    document.getElementById("phone");

  if (!nameInput || !phoneInput) {
    return;
  }

  /*
   * Сначала берём данные,
   * сохранённые на устройстве.
   */

  try {
    const savedName =
      localStorage.getItem(
        "parasolka_customer_name"
      );

    const savedPhone =
      localStorage.getItem(
        "parasolka_customer_phone"
      );

    if (
      savedName &&
      !nameInput.value
    ) {
      nameInput.value =
        savedName;
    }

    if (
      savedPhone &&
      !phoneInput.value
    ) {
      phoneInput.value =
        savedPhone;
    }

  } catch (error) {
    console.log(
      "localStorage недоступен",
      error
    );
  }

  /*
   * Затем получаем последние
   * данные клиента из Google Sheets.
   */

  const telegramId =
    getTelegramId();

  if (!telegramId) {
    return;
  }

  try {
    const url =
      APPS_SCRIPT_URL +
      "?action=customer&telegramId=" +
      encodeURIComponent(
        telegramId
      );

    const response =
      await fetch(
        url,
        {
          method: "GET",
          cache: "no-store"
        }
      );

    if (!response.ok) {
      return;
    }

    const data =
      await response.json();

    if (
      data &&
      data.found
    ) {
      if (
        data.name &&
        !nameInput.value
      ) {
        nameInput.value =
          data.name;
      }

      if (
        data.phone &&
        !phoneInput.value
      ) {
        phoneInput.value =
          data.phone;
      }
    }

  } catch (error) {
    console.error(
      "Ошибка загрузки данных клиента:",
      error
    );
  }
}

/* =========================================================
   CATALOG
========================================================= */

function render() {
  const catalog =
    document.getElementById(
      "catalog"
    );

  // Сохраняем положение страницы, чтобы при изменении количества
  // товара каталог не прокручивался вниз к корзине.
  const savedScrollY = window.scrollY;

  /*
   * Запоминаем открытые категории и подкатегории.
   */

  const openSubcategories = new Set(
    [...catalog.querySelectorAll("details.stock-subcategory[open]")]
      .map(d => d.dataset.subcategory)
  );

  const openCategories =
    new Set(
      [
        ...catalog.querySelectorAll(
          "details.category[open]"
        )
      ].map(
        d => d.dataset.category
      )
    );

  // Общий раздел предзаказа: если пользователь его свернул,
  // вложенные категории предзаказа тоже считаем закрытыми.
  const preorderRootEl =
    catalog.querySelector("details.preorder-root");
  const preorderRootWasOpen = Boolean(
    preorderRootEl && preorderRootEl.open
  );
  if (preorderRootEl && !preorderRootEl.open) {
    [...openCategories].forEach(c => {
      if (c !== IN_STOCK_CATEGORY) openCategories.delete(c);
    });
  }

  catalog.innerHTML = "";

  if (!products.length) {
    catalog.innerHTML =
      '<div class="loading">' + t("loadingProducts") + '</div>';

    renderCart();

    return;
  }

  // Картка товару: одна й та сама на каталог за категоріями
  // і на результати пошуку.
  const appendProduct = (target, p) => {
    const d = document.createElement("div");
    d.className = "product";
    const q = cart[p.id] || 0;
    const photo = p.photo ? `
      <img src="${escapeHtml(p.photo)}" alt="" class="product-photo">
    ` : "";
    const description = descriptionText(p) ? `
      <div class="description">${escapeHtml(descriptionText(p))}</div>
    ` : "";
    const otherPoints = isInStockProduct(p)
      ? otherPointsWithStock(p)
      : [];
    const atSelectedPoint =
      !isInStockProduct(p) || selectedPointStock(p) > 0;
    const stockQty = selectedPointStock(p);
    const stockQtyText = Number.isInteger(stockQty)
      ? String(stockQty)
      : String(Math.round(stockQty * 100) / 100);
    const stockBadge = isInStockProduct(p) ? `
      <div class="stock-qty">${t("stockLeft")}${stockQtyText}${t("stockPcs")}</div>
    ` : "";
    const productType = isInStockProduct(p) ? `
      <div class="product-type stock-type">${t("canPickupNow")}</div>
      ${!atSelectedPoint && otherPoints.length ? `
        <div class="product-type other-point-type">${t("availableAtOtherPoint")}${escapeHtml(otherPoints.map(point => point.name).join(", "))}</div>
      ` : ""}
    ` : `
      <div class="product-type preorder-type">${t("preorderBadge")}</div>
      <div class="product-type preorder-date">${preorderExpectedText()}</div>
    `;

    d.innerHTML = `
      ${photo}
      ${stockBadge}
      <h3>${escapeHtml(productName(p))}</h3>
      ${description}
      ${productType}
      <div class="price">${money(p.price)}${!p.available ? t("outOfStock") : ""}</div>
      <div class="controls">
        <button ${!p.available ? "disabled" : ""} onclick="change('${escapeHtml(String(p.id))}', -1)">−</button>
        <span class="qty">${q}</span>
        <button ${!p.available || !atSelectedPoint ? "disabled" : ""} onclick="change('${escapeHtml(String(p.id))}', 1)">+</button>
      </div>
    `;
    target.appendChild(d);
  };

  /*
   * Пошук: плоский список збігів тими самими картками, без
   * поділу на категорії. Джерело — той самий список products,
   * уже відфільтрований isVisibleInCatalog у
   * refreshVisibleProducts, тому правила видимості
   * (SHOW_ONLY_IN_STOCK, наявність, сток, точка видачі) у
   * результатах пошуку рівно ті самі, що й у каталозі.
   */
  if (searchQuery) {
    const matches = products.filter(p =>
      productMatchesSearch(p, searchQuery)
    ).sort(compareProductNames);

    if (!matches.length) {
      catalog.innerHTML =
        '<div class="loading">' + t("searchNoResults") + "</div>";
    } else {
      const resultsWrap = document.createElement("div");
      resultsWrap.className = "category-products";
      matches.forEach(p => appendProduct(resultsWrap, p));
      catalog.appendChild(resultsWrap);
    }

    catalogInitialized = true;

    renderCart();

    requestAnimationFrame(() => window.scrollTo(0, savedScrollY));

    return;
  }

  /*
   * Группировка товаров по категориям.
   */

  const groups =
    [
      ...new Set(
        products.map(
          p =>
            p.category ||
            t("other")
        )
      )
    ];

  /*
   * Сначала показываем товары
   * в наличии.
   */

  const catLocale = lang === "uk" ? "uk" : lang === "hu" ? "hu" : "en";
  const catLabel = c => (c === IN_STOCK_CATEGORY ? t("inStockCat") : categoryName(c));
  groups.sort((a, b) =>
    catLabel(a).localeCompare(catLabel(b), catLocale, { sensitivity: "base" })
  );

  // Все категории предзаказа живут внутри одного общего раздела
  // «Товары по предзаказу», который открывается по группам.
  const preorderRoot =
    document.createElement("details");
  preorderRoot.className = "category preorder-root";
  preorderRoot.dataset.category = "__preorder__";
  const preorderSummary =
    document.createElement("summary");
  preorderSummary.textContent = t("preorderCat");
  preorderRoot.appendChild(preorderSummary);
  const preorderRootItems =
    document.createElement("div");
  preorderRoot.appendChild(preorderRootItems);
  preorderRoot.open =
    preorderRootWasOpen ||
    groups.some(c => c !== IN_STOCK_CATEGORY && openCategories.has(c));

  groups.forEach(
    (cat, index) => {
      const details =
        document.createElement(
          "details"
        );

      details.className =
        "category";

      details.dataset.category =
        cat;

      // При открытии приложения все категории свёрнуты.
      // Дальше сохраняется выбор пользователя.
      details.open =
        openCategories.has(cat);

      const summary =
        document.createElement(
          "summary"
        );

      if (cat === IN_STOCK_CATEGORY) {
        summary.textContent =
          t("inStockCat");
      } else {
        summary.textContent =
          "📦 " + categoryName(cat);
      }

      details.appendChild(
        summary
      );

      const productsWrap =
        document.createElement(
          "div"
        );

      productsWrap.className =
        "category-products";

      const categoryProducts = products.filter(
        p => (p.category || t("other")) === cat
      );

      if (cat === IN_STOCK_CATEGORY) {
        // Внутри общего раздела наличия показываем подкатегории.
        const subgroups = new Map();
        categoryProducts.forEach(p => {
          const subcategory = String(p.subcategory || "").trim() || t("other");
          if (!subgroups.has(subcategory)) subgroups.set(subcategory, []);
          subgroups.get(subcategory).push(p);
        });

        [...subgroups.entries()].sort((a, b) => a[0].localeCompare(b[0], lang === "uk" ? "uk" : lang === "hu" ? "hu" : "en", { sensitivity: "base" })).forEach(([subcategory, items], subIndex) => {
          const subDetails = document.createElement("details");
          subDetails.className = "stock-subcategory";
          subDetails.dataset.subcategory = subcategory;
          subDetails.open =
            openSubcategories.has(subcategory);

          const subSummary = document.createElement("summary");
          subSummary.textContent = "🗂 " + categoryName(subcategory);
          subDetails.appendChild(subSummary);

          const subProducts = document.createElement("div");
          subProducts.className = "category-products";
          [...items].sort(compareProductNames).forEach(p => appendProduct(subProducts, p));
          subDetails.appendChild(subProducts);
          productsWrap.appendChild(subDetails);
        });
      } else {
        [...categoryProducts].sort(compareProductNames).forEach(p => appendProduct(productsWrap, p));
      }

      details.appendChild(
        productsWrap
      );

      if (cat === IN_STOCK_CATEGORY) {
        catalog.appendChild(
          details
        );
      } else {
        preorderRootItems.appendChild(
          details
        );
      }
    }
  );

  if (preorderRootItems.children.length) {
    catalog.appendChild(
      preorderRoot
    );
  }

  catalogInitialized = true;

  renderCart();

  // Возвращаем пользователя на то же место после перерисовки каталога.
  requestAnimationFrame(() => window.scrollTo(0, savedScrollY));
}

/* =========================================================
   CART
========================================================= */

function change(id, delta) {

  const product =
    products.find(
      p =>
        String(p.id) ===
        String(id)
    );


  if (
    !product ||
    !product.available ||
    !isVisibleInCatalog(product)
  ) {
    return;
  }


  const currentQuantity =
    cart[id] || 0;


  const newQuantity =
    currentQuantity + delta;


  /*
   * Для товара из стока
   * нельзя заказать больше,
   * чем есть на складе.
   */
  if (
    product.category ===
    "Товари в наявності" &&
    delta > 0 &&
    newQuantity > selectedPointStock(product)
  ) {

    const others = otherPointsWithStock(product);

    if (selectedPointStock(product) === 0 && others.length) {
      alert(
        t("onlyAtOtherPoint") +
        others.map(point => point.name).join(", ")
      );
    } else {
      alert(
        t("onlyAvailable") +
        selectedPointStock(product) +
        t("pcs")
      );
    }

    return;
  }


  cart[id] =
    Math.max(
      0,
      newQuantity
    );


  if (
    cart[id] === 0
  ) {

    delete cart[id];

  }


  render();
}

/* =========================================================
   CART CALCULATION
========================================================= */

function getCartCalculation() {
  const selected =
    products.filter(
      p =>
        cart[p.id]
    );

  const inStockItems =
    selected.filter(
      p =>
        isInStockProduct(p)
    );

  const preorderItems =
    selected.filter(
      p =>
        !isInStockProduct(p)
    );

  const inStockSubtotal =
    inStockItems.reduce(
      (sum, p) =>
        sum +
        p.price *
          cart[p.id],
      0
    );

  const preorderSubtotal =
    preorderItems.reduce(
      (sum, p) =>
        sum +
        p.price *
          cart[p.id],
      0
    );

  const onlineDiscount =
    preorderSubtotal * 0.10;

  const total =
    inStockSubtotal +
    preorderSubtotal -
    onlineDiscount;

  const parasolkaAmount =
    total * 0.20;

  return {
    selected,
    inStockItems,
    preorderItems,
    inStockSubtotal,
    preorderSubtotal,
    onlineDiscount,
    total,
    parasolkaAmount
  };
}

/* =========================================================
   CART DISPLAY
========================================================= */

function renderCart() {
  const el =
    document.getElementById(
      "cartItems"
    );

  const pointLine =
    document.getElementById("cartPickupPoint");
  if (pointLine) {
    pointLine.textContent =
      t("pickupPointCart") + " " + currentPickupPoint().name;
  }

  const calculation =
    getCartCalculation();

  const {
    inStockItems,
    preorderItems,
    inStockSubtotal,
    preorderSubtotal,
    onlineDiscount,
    total,
    parasolkaAmount
  } = calculation;

  if (
    !inStockItems.length &&
    !preorderItems.length
  ) {
    el.innerHTML =
      t("cartEmpty");
  } else {
    let html = "";

    /*
     * Товари в наявності
     */

    if (inStockItems.length) {
      html += `
        <div
          style="
            margin-bottom:16px;
            padding:12px;
            border:2px solid #b7e4c7;
            background:#f2fff6;
            border-radius:12px;
          "
        >
          <div
            style="
              font-weight:700;
              color:#16803c;
              margin-bottom:8px;
            "
          >
            ${t("inStock")}
          </div>

          <div
            style="
              font-size:13px;
              color:#555;
              margin-bottom:8px;
            "
          >
            ${t("inStockSub")}
          </div>
      `;

      inStockItems.forEach(
        p => {
          html += `
            <div class="cartrow">
              <span>
                ${escapeHtml(
                  productName(p)
                )}
                ×
                ${cart[p.id]}
              </span>

              <span>
                ${money(
                  p.price *
                    cart[p.id]
                )}
              </span>
            </div>
          `;
        }
      );

      html += `
          <div
            style="
              margin-top:10px;
              padding-top:8px;
              border-top:1px solid #cfe8d7;
              text-align:right;
              font-weight:700;
            "
          >
            ${t("total")}
            ${money(
              inStockSubtotal
            )}
          </div>
        </div>
      `;
    }

    /*
     * Предварительный заказ
     */

    if (preorderItems.length) {
      html += `
        <div
          style="
            margin-bottom:16px;
            padding:12px;
            border:2px solid #f0df9c;
            background:#fffdf2;
            border-radius:12px;
          "
        >
          <div
            style="
              font-weight:700;
              color:#806000;
              margin-bottom:8px;
            "
          >
            ${t("preorder")}
          </div>

          <div
            style="
              font-size:13px;
              color:#555;
              margin-bottom:8px;
            "
          >
            ${t("preorderSub")}
          </div>

          <div
            style="
              font-size:13px;
              font-weight:700;
              color:#806000;
              margin-bottom:8px;
            "
          >
            ${preorderExpectedText()}
          </div>
      `;

      preorderItems.forEach(
        p => {
          html += `
            <div class="cartrow">
              <span>
                ${escapeHtml(
                  productName(p)
                )}
                ×
                ${cart[p.id]}
              </span>

              <span>
                ${money(
                  p.price *
                    cart[p.id]
                )}
              </span>
            </div>
          `;
        }
      );

      html += `
          <div
            style="
              margin-top:10px;
              padding-top:8px;
              border-top:1px solid #eee0a8;
            "
          >
            <div
              style="
                display:flex;
                justify-content:space-between;
              "
            >
              <span>
                ${t("subtotal")}
              </span>

              <strong>
                ${money(
                  preorderSubtotal
                )}
              </strong>
            </div>

            <div
              style="
                display:flex;
                justify-content:space-between;
                color:#b33;
                margin-top:4px;
              "
            >
              <span>
                ${t("discount")}
              </span>

              <strong>
                −${money(
                  onlineDiscount
                )}
              </strong>
            </div>

            <div
              style="
                display:flex;
                justify-content:space-between;
                margin-top:4px;
                font-weight:700;
              "
            >
              <span>
                ${t("afterDiscount")}
              </span>

              <strong>
                ${money(
                  preorderSubtotal -
                    onlineDiscount
                )}
              </strong>
            </div>
          </div>
        </div>
      `;
    }

    el.innerHTML =
      html;
  }

  /*
   * Общий итог
   */

  document.getElementById("total").innerHTML = `
  <div
    class="summary-line final"
    style="
      margin-top:8px;
      padding-top:8px;
      border-top:2px solid #ddd;
    "
  >
    <span>${t("toPay")}</span>
    <strong>${money(total)}</strong>
  </div>

  <div
    class="summary-line donation"
    style="
      margin-top:8px;
      padding-top:8px;
    "
  >
    <span>${t("parasolkaShare")}</span>
    <strong>${money(parasolkaAmount)}</strong>
  </div>
`;
  document.getElementById(
    "checkout"
  ).disabled =
    calculation.selected.length === 0;
}

/* =========================================================
   LOAD PRODUCTS
========================================================= */

async function loadProducts() {
  const catalog =
    document.getElementById(
      "catalog"
    );

  catalog.innerHTML =
    '<div class="loading">' + t("loadingProducts") + '</div>';

  try {
    // Сток по точкам выдачи (колонки «Сток: <адрес>»).
    // Ошибка здесь не ломает каталог: главная точка живёт
    // на общем стоке из Apps Script.
    const pointStockPromise = fetch("/api/stock", {
      cache: "no-store"
    })
      .then(r => (r.ok ? r.json() : null))
      .catch(() => null);

    const response =
      await fetch(
        APPS_SCRIPT_URL,
        {
          method: "GET",
          cache: "no-store"
        }
      );

    if (!response.ok) {
      throw new Error(
        "HTTP " +
        response.status
      );
    }

    const data =
      await response.json();

    if (!Array.isArray(data)) {
      throw new Error(
        "Невірний формат каталогу"
      );
    }

    const pointStockData = await pointStockPromise;
    const stockById = pointStockData?.stock || {};

    allProducts =
      data.map(
        p => ({
          ...p,

          stockByPoint: stockById[String(p.id)] || {},

          // Apps Script отдаёт часть id строками ("255"), часть числами.
          // Нормализуем к строке, чтобы корзина и обработчики не зависели от типа.
          id: String(p.id),

          price:
            Number(
              p.price
            ) || 0,

          available:
            p.available === true ||
            String(
              p.available
            ).toLowerCase() ===
              "true" ||
            String(
              p.available
            ).toLowerCase() ===
              "да"
        })
      );

    // Видимая витрина зависит от выбранной точки выдачи;
    // корзина подрезается под её сток.
    refreshVisibleProducts();

    render();

  } catch (error) {
    console.error(
      error
    );

    catalog.innerHTML = `<div class="loading">${t("loadProductsError")}</div>`;

    renderCart();
  }
}

/* =========================================================
   MY ORDERS MODAL
========================================================= */

function createOrdersModal() {
  let modal =
    document.getElementById(
      "ordersModal"
    );

  if (modal) {
    return modal;
  }

  modal =
    document.createElement(
      "div"
    );

  modal.id =
    "ordersModal";

  modal.style.cssText = `
    position:fixed;
    inset:0;
    z-index:9999;
    background:rgba(0,0,0,.55);
    display:none;
    overflow:auto;
    padding:20px;
    box-sizing:border-box;
  `;

  modal.innerHTML = `
    <div
      style="
        max-width:700px;
        margin:20px auto;
        background:white;
        border-radius:16px;
        padding:20px;
        box-sizing:border-box;
        color:#222;
      "
    >

      <div
        style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap:10px;
          margin-bottom:15px;
        "
      >

        <h2 style="margin:0;">
          ${t("myOrders")}
        </h2>

        <button
          id="closeOrders"
          type="button"
          style="
            border:0;
            background:#eee;
            border-radius:10px;
            width:40px;
            height:40px;
            font-size:22px;
          "
        >
          ×
        </button>

      </div>

      <div id="ordersContent">
        ${t("loadingOrders")}
      </div>

    </div>
  `;

  document.body.appendChild(
    modal
  );

  document.getElementById(
    "closeOrders"
  ).onclick =
    () => {
      modal.style.display =
        "none";
    };

  modal.addEventListener(
    "click",
    event => {
      if (
        event.target === modal
      ) {
        modal.style.display =
          "none";
      }
    }
  );

  return modal;
}

/* =========================================================
   FIND EXISTING MY ORDERS BUTTON
========================================================= */

function setupMyOrdersButton() {
  let button =
    document.getElementById(
      "myOrders"
    );

  if (!button) {
    button =
      [
        ...document.querySelectorAll(
          "button"
        )
      ].find(
        button =>
          button.textContent
            .includes("Мої замовлення") || button.textContent.includes("My orders") || button.textContent.includes("Rendeléseim")
      );
  }

  if (button) {
    button.id =
      "myOrders";

    button.onclick =
      loadMyOrders;
  }

  /*
   * ВАЖНО:
   * Мы НЕ создаём новую кнопку.
   */
}

/* =========================================================
   DATE
========================================================= */

function formatOrderDate(date) {
  if (!date) {
    return "";
  }

  try {
    const d =
      new Date(date);

    if (
      Number.isNaN(
        d.getTime()
      )
    ) {
      return String(
        date
      );
    }

    return d.toLocaleString(
      (lang === "en" ? "en-GB" : lang === "hu" ? "hu-HU" : "uk-UA"),
      {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      }
    );

  } catch {
    return String(
      date
    );
  }
}

/* =========================================================
   RENDER ORDERS
========================================================= */

function renderOrders(
  orders
) {
  const content =
    document.getElementById(
      "ordersContent"
    );

  if (!orders.length) {
    content.innerHTML = `
      <div
        style="
          text-align:center;
          padding:30px 10px;
          color:#666;
        "
      >
        ${t("noOrders")}
      </div>
    `;

    return;
  }

  content.innerHTML =
    orders
      .map(
        order => {

          const inStockItems =
            order.items.filter(
              item =>
                String(
                  item.category ||
                  ""
                ).trim() ===
                IN_STOCK_CATEGORY
            );

          const preorderItems =
            order.items.filter(
              item =>
                String(
                  item.category ||
                  ""
                ).trim() !==
                IN_STOCK_CATEGORY
            );

          const renderOrderItems =
            items =>
              items
                .map(
                  item => `
                    <div
                      style="
                        padding:8px 0;
                        border-bottom:1px solid #eee;
                      "
                    >

                      <div
                        style="
                          font-weight:600;
                        "
                      >
                        ${escapeHtml(orderItemName(item))}
                      </div>

                      <div
                        style="
                          margin-top:3px;
                          font-size:14px;
                        "
                      >
                        ${item.quantity}
                        ×
                        ${money(
                          item.price
                        )}
                        =
                        <b>
                          ${money(
                            item.sum
                          )}
                        </b>
                      </div>

                    </div>
                  `
                )
                .join("");

          let itemsHtml = "";

          if (
            inStockItems.length
          ) {
            itemsHtml += `
              <div
                style="
                  margin-top:12px;
                  padding:12px;
                  background:#f2fff6;
                  border:1px solid #b7e4c7;
                  border-radius:12px;
                "
              >

                <div
                  style="
                    font-weight:700;
                    color:#16803c;
                    margin-bottom:5px;
                  "
                >
                  ${t("inStock")}
                </div>

                <div
                  style="
                    color:#555;
                    font-size:13px;
                    margin-bottom:5px;
                  "
                >
                  ${t("inStockShort")}
                </div>

                ${renderOrderItems(
                  inStockItems
                )}

              </div>
            `;
          }

          if (
            preorderItems.length
          ) {
            itemsHtml += `
              <div
                style="
                  margin-top:12px;
                  padding:12px;
                  background:#fffdf2;
                  border:1px solid #f0df9c;
                  border-radius:12px;
                "
              >

                <div
                  style="
                    font-weight:700;
                    color:#806000;
                    margin-bottom:5px;
                  "
                >
                  ${t("preorder")}
                </div>

                <div
                  style="
                    color:#555;
                    font-size:13px;
                    margin-bottom:5px;
                  "
                >
                  ${t("preorderShort")}
                </div>

                <div
                  style="
                    color:#806000;
                    font-weight:700;
                    font-size:13px;
                    margin-bottom:5px;
                  "
                >
                  ${preorderExpectedText()}
                </div>

                ${renderOrderItems(
                  preorderItems
                )}

              </div>
            `;
          }

          return `
            <div
              style="
                border:1px solid #ddd;
                border-radius:14px;
                padding:15px;
                margin-bottom:15px;
              "
            >

              <div
                style="
                  display:flex;
                  justify-content:space-between;
                  gap:10px;
                  margin-bottom:10px;
                "
              >

                <strong>
                  ${t("orderNo")}
                  ${escapeHtml(
                    order.orderNumber
                  )}
                </strong>

                <span
                  style="
                    color:#777;
                    font-size:13px;
                  "
                >
                  ${formatOrderDate(
                    order.date
                  )}
                </span>

              </div>

              <div
                style="
                  margin-bottom:10px;
                  color:#555;
                "
              >
                ${t("status")}

                <b>
                  ${escapeHtml(
                    statusName(order.status)
                  )}
                </b>
              </div>

              ${itemsHtml}

              <div
                style="
                  margin-top:12px;
                  line-height:1.6;
                "
              >

                <div>
                  ${t("subtotalBefore")}

                  <b>
                    ${money(
                      order.subtotal
                    )}
                  </b>
                </div>

                <div
                  style="
                    color:#a33;
                  "
                >
                  ${t("discount")}

                  −${money(
                    order.onlineDiscount
                  )}
                </div>

                <div
                  style="
                    font-size:18px;
                    margin-top:4px;
                  "
                >
                  ${t("toPay")}

                  <b>
                    ${money(
                      order.total
                    )}
                  </b>
                </div>

                <div
                  style="
                    color:#555;
                    font-size:14px;
                  "
                >
                  ${t("parasolkaShare")}

                  ${money(
                    order.parasolkaAmount
                  )}
                </div>

              </div>

              ${
                order.comment
                  ? `
                    <div
                      style="
                        margin-top:10px;
                        padding-top:10px;
                        border-top:1px solid #eee;
                      "
                    >

                      <b>
                        ${t("commentLabel")}
                      </b>

                      <br>

                      ${escapeHtml(
                        order.comment
                      )}

                    </div>
                  `
                  : ""
              }

            </div>
          `;
        }
      )
      .join("");
}

/* =========================================================
   LOAD MY ORDERS
========================================================= */

async function loadMyOrders() {
  const modal =
    createOrdersModal();

  const content =
    document.getElementById(
      "ordersContent"
    );

  modal.style.display =
    "block";

  content.innerHTML = `<div style="text-align:center;padding:30px;color:#666;">${t("loadingOrders")}</div>`;

  const telegramId =
    getTelegramId();

  if (!telegramId) {
    content.innerHTML = `
      <div
        style="
          text-align:center;
          padding:30px 10px;
          color:#b00;
        "
      >
        ${t("noTelegramId")}
      </div>
    `;

    return;
  }

  try {
    const url =
      APPS_SCRIPT_URL +
      "?action=orders&telegramId=" +
      encodeURIComponent(
        telegramId
      );

    const response =
      await fetch(
        url,
        {
          method: "GET",
          cache: "no-store"
        }
      );

    if (!response.ok) {
      throw new Error(
        "HTTP " +
        response.status
      );
    }

    const orders =
      await response.json();

    if (!Array.isArray(orders)) {
      throw new Error(
        "Невірний формат замовлень"
      );
    }

    renderOrders(
      orders
    );

  } catch (error) {
    console.error(
      "Помилка завантаження замовлень:",
      error
    );

    content.innerHTML = `
      <div
        style="
          text-align:center;
          padding:30px 10px;
          color:#b00;
        "
      >
        ${t("loadOrdersError")}
      </div>
    `;
  }
}

/* =========================================================
   CHECKOUT
========================================================= */

document.getElementById(
  "checkout"
).onclick =
  async () => {

    document.getElementById(
      "modal"
    ).classList.remove(
      "hidden"
    );

    updateCheckoutDeliveryUI();
    await loadCustomerData();
  };

// Delivery choice and live checkout total.
const fulfillmentSelect = document.getElementById("fulfillment");
const deliveryFields = document.getElementById("deliveryFields");
const deliveryDistrictSelect = document.getElementById("deliveryDistrict");
const deliveryAddressInput = document.getElementById("deliveryAddress");
const checkoutTotal = document.getElementById("checkoutTotal");
const DELIVERY_FEE = 2000;

function updateCheckoutDeliveryUI() {
  if (!fulfillmentSelect) return;
  const isDelivery = fulfillmentSelect.value === "delivery";
  const pointLine = document.getElementById("checkoutPickupPoint");
  if (pointLine) {
    pointLine.textContent = isDelivery
      ? ""
      : t("pickupPointCart") + " " + currentPickupPoint().name;
    pointLine.classList.toggle("hidden", isDelivery);
  }
  deliveryFields.classList.toggle("hidden", !isDelivery);
  deliveryDistrictSelect.required = isDelivery;
  deliveryAddressInput.required = isDelivery;
  const calculation = getCartCalculation();
  const finalTotal = calculation.total + (isDelivery ? DELIVERY_FEE : 0);
  checkoutTotal.innerHTML = `
    <div class="checkout-total-line"><span>${t("itemsWithDiscount")}</span><strong>${money(calculation.total)}</strong></div>
    ${calculation.preorderItems.length ? `<div style="color:#806000;font-weight:700;font-size:13px;margin:2px 0 4px;">${preorderExpectedText()}</div>` : ""}
    <div class="checkout-total-line"><span>${t("deliveryLabel")}</span><strong>${isDelivery ? money(DELIVERY_FEE) : "0 Ft"}</strong></div>
    <div class="checkout-total-line checkout-grand-total"><span>${t("toPay")}</span><strong>${money(finalTotal)}</strong></div>
  `;
}

fulfillmentSelect.addEventListener("change", updateCheckoutDeliveryUI);

document.getElementById(
  "close"
).onclick =
  () => {

    document.getElementById(
      "modal"
    ).classList.add(
      "hidden"
    );
  };

/* =========================================================
   SEND ORDER
========================================================= */

document.getElementById(
  "send"
).onclick =
  async () => {

    const name =
      document.getElementById(
        "name"
      ).value.trim();

    const phone =
      document.getElementById(
        "phone"
      ).value.trim();

    if (
      !name ||
      !phone
    ) {
      alert(t("enterNamePhone"));

      return;
    }

    const fulfillment =
      document.getElementById("fulfillment").value === "delivery"
        ? "delivery"
        : "pickup";
    const deliveryDistrict = fulfillment === "delivery"
      ? document.getElementById("deliveryDistrict").value
      : "";
    const deliveryAddress = fulfillment === "delivery"
      ? document.getElementById("deliveryAddress").value.trim()
      : "";

    if (fulfillment === "delivery") {
      if (!["VI", "VII", "VIII", "IX"].includes(deliveryDistrict)) {
        alert(t("deliveryDistrictsOnly"));
        return;
      }
      if (!deliveryAddress) {
        alert(t("enterAddress"));
        return;
      }
    }

    const calculation =
      getCartCalculation();

    const {
      selected,
      inStockSubtotal,
      preorderSubtotal,
      onlineDiscount,
      total,
      parasolkaAmount
    } = calculation;

    const items =
      selected.map(
        p => ({
          id:
            p.id,

          name:
            p.name,

          category:
            p.category || "Інше",

          quantity:
            cart[p.id],

          price:
            p.price,

          // Снимок наличия до оформления: бот проверяет заказ уже
          // после списания стока, без снимка заказ ровно в остаток
          // выглядел как отсутствие товара.
          stockQuantity:
            isInStockProduct(p)
              ? selectedPointStock(p)
              : Number(p.stockQuantity || 0),

          available:
            p.available === true
        })
      );

    if (!items.length) {
      alert(t("cartEmptyAlert"));

      return;
    }

    /*
     * ВАЖНО:
     * Эти значения теперь разделены
     * по типу товара.
     */

    const pickupPoint = currentPickupPoint();
    const userComment =
      document.getElementById(
        "comment"
      ).value.trim();

    const order = {
      name,

      phone,

      // Точка выдачи видна в таблице в колонке «Комментарий»
      // (Apps Script отдельное поле пока не пишет) и отдельным
      // полем pickupPoint для бота и будущего Apps Script.
      comment:
        fulfillment === "delivery"
          ? userComment
          : "Точка видачі: " +
            pickupPoint.name +
            (userComment ? " | " + userComment : ""),

      pickupPoint: {
        id: pickupPoint.id,
        name: pickupPoint.name
      },

      items,

      subtotal:
        inStockSubtotal +
        preorderSubtotal,

      inStockSubtotal,

      preorderSubtotal,

      onlineDiscount,

      fulfillment,

      deliveryDistrict,

      deliveryAddress,

      deliveryFee: fulfillment === "delivery" ? DELIVERY_FEE : 0,

      total: total + (fulfillment === "delivery" ? DELIVERY_FEE : 0),

      parasolkaAmount,

      telegramUser:
        getTelegramUser(),

      source: isTelegram ? "telegram" : "web",

      language: lang
    };

    /*
     * Сохраняем имя и телефон
     * для следующих заказов.
     */

    try {
      localStorage.setItem(
        "parasolka_customer_name",
        name
      );

      localStorage.setItem(
        "parasolka_customer_phone",
        phone
      );

    } catch (error) {
      console.log(
        "Не удалось сохранить данные",
        error
      );
    }

    const sendButton =
      document.getElementById(
        "send"
      );

    sendButton.disabled =
      true;

    sendButton.textContent = t("sending");

    try {

      const orderResponse =
        await fetch(
          APPS_SCRIPT_URL,
          {
            method:
              "POST",

            headers: {
              "Content-Type":
                "text/plain;charset=utf-8"
            },

            body:
              JSON.stringify(
                order
              )
          }
        );

      let orderResult = null;

      try {
        orderResult =
          await orderResponse.json();
      } catch (error) {
        // Ответ не JSON — заказ мог записаться,
        // не ломаем оформление.
        console.log(
          "Не вдалося прочитати відповідь замовлення",
          error
        );
      }

      if (
        orderResult &&
        orderResult.success === false
      ) {
        throw new Error(
          orderResult.error ||
          "Замовлення не прийнято"
        );
      }

      /*
       * Автосообщение покупателю через бота.
       * Ошибка здесь не должна ломать заказ:
       * он уже записан в таблицу.
       */

      try {
        // В Telegram бот пишет покупателю и владельцу,
        // с сайта — только владельцу (source: "web").
        await fetch(
          "https://parasolka-ai-bot.vercel.app/api/order-notify",
          {
            method: "POST",

            headers: {
              "Content-Type":
                "application/json"
            },

            body: JSON.stringify({
              initData: tg?.initData || "",
              source: order.source,
              language: lang,
              orderNumber:
                orderResult?.orderNumber ?? "",
              order
            })
          }
        );
      } catch (error) {
        console.log(
          "Не вдалося надіслати повідомлення про замовлення",
          error
        );
      }

      document.getElementById(
        "modal"
      ).classList.add(
        "hidden"
      );

      Object.keys(
        cart
      ).forEach(
        k =>
          delete cart[k]
      );

      render();

      showOrderSuccess(
        orderResult?.orderNumber ?? "",
        order
      );

    } catch (error) {

      console.error(
        error
      );

alert(t("orderSendError"));

    } finally {

      sendButton.disabled =
        false;

      sendButton.textContent = t("confirmOrder");
    }
  };

/* =========================================================
   ORDER SUCCESS
========================================================= */

function showOrderSuccess(orderNumber, order) {
  const modal = document.getElementById("successModal");
  const content = document.getElementById("successContent");

  if (!modal || !content) {
    alert(t("orderSent"));
    return;
  }

  const isDelivery = order.fulfillment === "delivery";

  content.innerHTML = `
    ${orderNumber !== "" && orderNumber != null
      ? `<p><strong>${t("orderNo")}${escapeHtml(orderNumber)}</strong></p>`
      : ""}
    <p>${t("total")} <strong>${money(order.total)}</strong></p>
    ${order.preorderSubtotal > 0
      ? `<p style="color:#806000;font-weight:700;">${preorderExpectedText()}</p>`
      : ""}
    ${!isDelivery && order.pickupPoint?.name
      ? `<p>${t("pickupPointCart")} <strong>${escapeHtml(order.pickupPoint.name)}</strong></p>`
      : ""}
    <p>${isDelivery ? t("successContactDelivery") : t("successContactPickup")}</p>
    <p>${t("successQuestions")}</p>
    <p>${t("successDonation")}</p>
  `;

  // «Мої замовлення» работает только в Telegram (нужен Telegram ID).
  const showOrders = document.getElementById("showOrders");
  if (showOrders) {
    showOrders.classList.toggle("hidden", !isTelegram);
  }

  modal.classList.remove("hidden");
}

document.getElementById("continueShopping").onclick = () => {
  document.getElementById("successModal").classList.add("hidden");
};

document.getElementById("showOrders").onclick = () => {
  document.getElementById("successModal").classList.add("hidden");
  loadMyOrders();
};

/* =========================================================
   START
========================================================= */

document.querySelectorAll("#langSwitch button").forEach(btn => {
  btn.onclick = () => setLang(btn.dataset.lang);
});

let searchInput = document.getElementById("searchInput");
if (!searchInput) {
  // Поле поиска создаётся из JS: так не нужно обновлять большой
  // index.html только ради одного элемента.
  const searchSection = document.createElement("section");
  searchSection.className = "search";
  searchSection.innerHTML =
    '<input id="searchInput" type="search" autocomplete="off" enterkeyhint="search" data-i18n-ph="searchPh">';
  const catalogSection = document.getElementById("catalog");
  if (catalogSection && catalogSection.parentNode) {
    catalogSection.parentNode.insertBefore(searchSection, catalogSection);
    searchInput = searchSection.querySelector("#searchInput");
    if (searchInput) {
      searchInput.placeholder = t("searchPh");
    }
  }
}
if (searchInput) {
  searchInput.addEventListener("input", () => {
    searchQuery = searchInput.value.trim().toLowerCase();
    render();
  });
}

applyStaticTexts();
renderPickupPoints();
createOrdersModal();
setupMyOrdersButton();
if (!isTelegram) {
  // Без Telegram ID список заказов недоступен — не показываем кнопку.
  document.getElementById("ordersSection")?.classList.add("hidden");
}
loadTranslations();
loadProducts();

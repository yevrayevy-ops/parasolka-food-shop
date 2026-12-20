// Сток по точкам выдачи из таблицы telegram_shop_catalog.
//
// Вкладка «Товары»: каждая точка выдачи — колонка с заголовком
// «Сток: <адрес точки>» (например «Сток: Szondi utca 33»).
// Добавление точки = новая такая колонка в таблице + запись
// в PICKUP_POINTS в app.js. Логику здесь менять не нужно.
//
// Таблица читается через публичный gviz CSV экспорт (таблица
// открыта на чтение по ссылке). Apps Script каталога отдаёт
// только фиксированные поля и новые колонки не видит, поэтому
// сток по точкам приложение берёт отсюда.
//
// Ответ: { points: ["Szondi utca 33", ...],
//          stock: { "<id товара>": { "Szondi utca 33": 3 } } }

const SHEET_ID =
  "1nA1akkEP5PIt7viI4_X6NIEY3KDUNiG---Twr3LBTtI";

const GVIZ_URL =
  "https://docs.google.com/spreadsheets/d/" +
  SHEET_ID +
  "/gviz/tq?tqx=out:csv&sheet=" +
  encodeURIComponent("Товары");

const STOCK_PREFIX = "Сток:";

// Минимальный CSV-парсер: кавычки, запятые и переносы внутри полей.
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }

  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

module.exports = async function handler(req, res) {
  try {
    const response = await fetch(GVIZ_URL, {
      headers: { "User-Agent": "parasolka-food-shop" }
    });

    if (!response.ok) {
      throw new Error("gviz HTTP " + response.status);
    }

    const rows = parseCsv(await response.text());
    const header = rows[0] || [];

    // Колонки точек: заголовок «Сток: <адрес>».
    const pointColumns = [];
    header.forEach((title, index) => {
      const name = String(title || "").trim();
      if (name.startsWith(STOCK_PREFIX)) {
        pointColumns.push({
          index,
          name: name.slice(STOCK_PREFIX.length).trim()
        });
      }
    });

    const stock = {};

    for (const row of rows.slice(1)) {
      const id = String(row[0] || "").trim();
      if (!id) continue;

      const byPoint = {};
      for (const column of pointColumns) {
        const raw = String(row[column.index] ?? "")
          .trim()
          .replace(",", ".");
        if (raw !== "") {
          byPoint[column.name] = Number(raw) || 0;
        }
      }

      if (Object.keys(byPoint).length) {
        stock[id] = byPoint;
      }
    }

    res.setHeader(
      "Cache-Control",
      "public, max-age=30, s-maxage=30"
    );

    return res.status(200).json({
      points: pointColumns.map(c => c.name),
      stock
    });
  } catch (error) {
    console.error("Stock by point error:", error);

    // Приложение при ошибке откатывается на общий сток
    // из Apps Script, поэтому пустой ответ — не авария.
    return res.status(200).json({ points: [], stock: {} });
  }
};

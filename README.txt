Telegram Shop Mini App

This version loads products from Google Sheets through Google Apps Script and sends orders to the "Заказы" sheet.

Apps Script endpoint:
https://script.google.com/macros/s/AKfycbwYQVdbUFT4575C8F6OeKP57lNxbeDLIZvGBTq5iOqknIYDlUynNDzx2bxniE6gFlaUzg/exec

Google Sheets products columns:
A ID
B Товар
C Категория
D Цена
E Наличие
F Фото
G Описание

Orders sheet should have these 11 columns:
№ заказа | Дата | Клиент | Телефон | Telegram | Товар | Кол-во | Цена | Сумма | Комментарий | Статус

Deploy the contents of this folder to Vercel. The Telegram BotFather Menu Button should continue to use the Vercel URL.

Pickup points (точки выдачи):
- Client picks a pickup point at the start (app.js PICKUP_POINTS,
  saved in localStorage). In-stock showcase shows that point's stock;
  pre-order is the same for all points.
- Stock per point = columns "Сток: <address>" in the "Товары" sheet
  (e.g. column M "Сток: Szondi utca 33"), served by api/stock.js.
  The main point (Szondi utca 33) still uses column H
  "Кількість у стоку" because Apps Script deducts H on order;
  column M mirrors H until Apps Script is updated.
- If an item is absent at the selected point but present at another,
  the card shows a hint with the other point's address.
- Order carries pickupPoint {id, name}; the point is also prefixed
  into the order comment ("Точка видачі: ...") so it is visible in
  the "Заказы" sheet. Column W "Точка выдачи" is reserved for
  Apps Script to fill once updated.
- To add a point: add a "Сток: <address>" column in "Товары" with
  quantities, add {id, name, main:false} to PICKUP_POINTS in app.js.
  Full per-point deduction needs the Apps Script update (deduct the
  point's column, write column W).

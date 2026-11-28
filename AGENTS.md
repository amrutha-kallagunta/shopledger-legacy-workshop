# Repository guide

## Technology

ShopLedger is a Node.js application using Express 4 and `body-parser`. The browser UI is plain HTML, CSS, and JavaScript served from `public/`. Application data is stored in `data/db.json` through synchronous filesystem reads and writes in `lib/store.js`.

## Main modules

- `server.js` creates the Express app, serves the static UI, mounts the API routers, and serves the printable invoice route.
- `config.js` holds the port, shop details, tax settings, inventory defaults, and coupon definitions.
- `routes/` contains the Express routers: `orders.js` handles order operations, `products.js` serves products and coupons, `customers.js` handles customer listings and settlements, and `reports.js` serves dashboard, pricing preview, reconciliation, and admin export endpoints.
- `lib/` contains business logic: `orders.js` manages orders; `inventory.js` handles stock; `pricing.js`, `tax.js`, and `coupons.js` calculate order amounts; `ledger.js` handles Khata balances and settlements; `store.js` reads and writes the JSON database and audit log; `dates.js` formats and normalizes dates; `invoice.js` renders invoice HTML; and `reports.js` builds dashboard and GST reconciliation data.
- `public/` contains the single-page interface (`index.html`, `js/app.js`, and `css/style.css`).
- `data/db.json` is the local JSON data file. `docs/architecture.svg` diagrams the application.

## Commands

- Run the app: `npm start` (runs `node server.js`; default port is 3000 unless `PORT` is set).
- Run tests: `npm test`. The current `package.json` test script is a placeholder that prints “Error: no test specified” and exits with status 1; no test suite is configured yet.

## Working rules

- Write characterization tests before changing behavior.
- Change only the module related to my ticket.
- Tests must never touch `data/db.json`.
- Add no dependencies.

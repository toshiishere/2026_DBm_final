# JSON startup data

All preloaded records are editable JSON. PostgreSQL DDL remains in `db/001_schema.sql`; data is loaded
by `python -m app.seed` after PostgreSQL is ready. No SQL seed files or generated SQL data remain.
The proposal's 11 tables and single-store design are retained.

| File | Contents |
|---|---|
| `manifest.json` | Fixture format version and paths to the three default datasets |
| `users/customers.json` | Alice, Bob, Claire, David, Emma, Frank, Grace, Henry, Iris, Jack, Kate, Liam; each customer's addresses are nested in their record |
| `users/orders.json` | 40 explicit sample orders with customer/address keys, item SKUs/quantities, payment attempts, desired order status, shipments, and reviews |
| `merchants/catalog.json` | Store name, 4 categories, 20 products, prices, photo paths, 60 SKUs and opening stock |
| `merchants/optional_catalog.json` | Optional 12-product frontend catalog; not imported by default |
| `image_sources.json` | Photo file paths, original source/download URLs, photographers, license links, and product associations |
| `images/products/` | Downloaded product photos served by the frontend; startup needs no Internet connection |
| `import_catalog.py` | Optional catalog importer using the API; preview by default, writes with `--apply` |

## Startup and repeat runs

```bash
docker compose up --build -d --wait
```

1. PostgreSQL initializes the schema on an empty volume.
2. The `seed` service reads `manifest.json` and imports the JSON in **one transaction**.
3. The API waits for the importer to succeed, then the frontend starts.

The importer uses named customer/address keys and SKUs instead of assuming live database IDs.
It creates customer and catalog rows, then replays each JSON order through the existing database
triggers: price snapshots, totals, stock reservations, payment status, shipping, eligibility checks,
and cancellation releases all follow the usual database rules. Opening RESTOCK and later inventory
logs are derived from those records; generated IDs and timestamps are assigned by PostgreSQL.
A missing SKU, wrong payment amount, or inconsistent order state rolls back the entire import.

If application data already exists, the importer **skips** loading data. Restarts do not duplicate
customers/orders or reset stock. Startup imports never replace existing user edits. Editing JSON
changes the data for the next empty database, not an already initialized volume.

For local development after applying the schema to a fresh database:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/001_schema.sql
uv run python -m app.seed
```

The same importer is used by integration tests inside isolated schemas. Tests also check repeat
imports, transaction rollback on invalid records, and image updates preserving orders and stock.

To intentionally reset disposable Docker data, `docker compose down -v` deletes the database volume;
`docker compose up --build -d --wait` then creates it from the JSON again.

## Why customers already have order history

`users/orders.json` explicitly lists 40 sample orders before anyone uses the frontend. Their states
cover pending, cancelled, paid, shipped, and delivered scenarios, with 32 payment attempts. Payments
are nested under each order and link to that customer through `payment.order_id → orders.member_id`.
They are mock transaction records, not credit cards or real payment credentials. Edit this JSON to
change the preloaded history. All people and transactions are synthetic.

## Product images

Product `image_url` values point to `/images/products/<name>.jpg`. Photos were found online by
product type, downloaded, and attributed in `image_sources.json` and the frontend's
[image credits page](../frontend/image-credits.html). They illustrate fictional classroom-demo
products rather than exact SKUs or a claim about a pictured brand. The optional catalog has photo
paths too. New/custom products without images still use a fallback illustration.

To explicitly update only matching existing products' photo paths after editing the JSON:

```bash
docker compose run --rm seed python -m app.seed --update-images
```

This matches product names and preserves orders, prices, stock, and customer data. Rebuild the
frontend after adding/replacing image files, since the image assets are baked into its container.

## Optional catalog

```bash
python3 data/import_catalog.py
python3 data/import_catalog.py --apply
```

The optional importer skips existing product names and preserves the default catalog. It needs the
API on localhost:8000 (or `--base`). This optional operation is not part of startup.

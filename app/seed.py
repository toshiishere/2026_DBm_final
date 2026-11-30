"""Import explicit JSON fixtures through the same PostgreSQL rules as API requests."""

import argparse
import json
import os
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

from app.main import insert
from app.models import AddressCreate, MemberCreate, ProductCreate

DEFAULT_DATA_DIR = Path(__file__).resolve().parents[1] / "data"


def read_fixtures(directory):
    directory = Path(directory).resolve()
    manifest = json.loads((directory / "manifest.json").read_text())
    if manifest["version"] != 1:
        raise ValueError("Unsupported fixture version")
    documents = {}
    for kind in ("customers", "catalog", "orders"):
        path = (directory / manifest[kind]).resolve()
        if not path.is_relative_to(directory):
            raise ValueError("Fixture paths must stay inside data/")
        documents[kind] = json.loads(path.read_text())
    return documents


def remember(mapping, key, value):
    if key in mapping:
        raise ValueError(f"Duplicate fixture key: {key}")
    mapping[key] = value


def import_initial_data(conn, directory=DEFAULT_DATA_DIR):
    """Call inside a transaction. Return False when existing application data is present."""
    fixtures = read_fixtures(directory)
    # Serialize startup importers without adding a twelfth application table.
    conn.execute("SELECT pg_advisory_xact_lock(2026, 1130)")
    populated = conn.execute("""
        SELECT EXISTS(SELECT 1 FROM member) OR EXISTS(SELECT 1 FROM category)
            OR EXISTS(SELECT 1 FROM product) OR EXISTS(SELECT 1 FROM orders) AS populated
    """).fetchone()["populated"]
    if populated:
        return False

    customers, addresses, categories, products, variants = {}, {}, {}, {}, {}
    for record in fixtures["customers"]:
        values = MemberCreate.model_validate(
            {k: v for k, v in record.items() if k not in ("key", "addresses")}
        ).model_dump()
        member = insert(conn, "member", values)
        remember(customers, record["key"], member["member_id"])
        for address in record["addresses"]:
            values = AddressCreate.model_validate(
                {k: v for k, v in address.items() if k != "key"}
            ).model_dump()
            result = insert(conn, "member_address", {"member_id": member["member_id"], **values})
            remember(addresses, address["key"], (result["address_id"], member["member_id"]))

    for name in fixtures["catalog"]["categories"]:
        result = insert(conn, "category", {"category_name": name})
        remember(categories, name, result["category_id"])
    for record in fixtures["catalog"]["products"]:
        values = {k: v for k, v in record.items() if k != "category_name"}
        body = ProductCreate.model_validate(
            {**values, "category_id": categories[record["category_name"]]}
        )
        product = insert(conn, "product", body.model_dump(exclude={"variants"}))
        remember(products, body.product_name, product["product_id"])
        for variant in body.variants:
            result = insert(
                conn,
                "product_variant",
                {"product_id": product["product_id"], **variant.model_dump()},
            )
            remember(variants, variant.sku, result["variant_id"])
            if variant.stock_qty:
                insert(
                    conn,
                    "inventory_log",
                    {
                        "variant_id": result["variant_id"],
                        "qty_change": variant.stock_qty,
                        "reason": "RESTOCK",
                    },
                )

    order_keys = set()
    for record in fixtures["orders"]:
        key = record["key"]
        if key in order_keys:
            raise ValueError(f"Duplicate order fixture key: {key}")
        order_keys.add(key)
        member_id = customers[record["customer"]]
        address_id, address_owner = addresses[record["address"]]
        if address_owner != member_id:
            raise ValueError(f"Address belongs to a different customer: {key}")
        order = insert(
            conn,
            "orders",
            {
                "member_id": member_id,
                "address_id": address_id,
                "shipping_fee": record["shipping_fee"],
            },
        )
        order_id = order["order_id"]
        # Triggers calculate snapshots/totals and record stock reservations.
        for item in sorted(record["items"], key=lambda i: variants[i["sku"]]):
            insert(
                conn,
                "order_item",
                {
                    "order_id": order_id,
                    "variant_id": variants[item["sku"]],
                    "quantity": item["quantity"],
                    "unit_price": 0,
                },
            )
        for payment in record.get("payments", []):
            insert(conn, "payment", {"order_id": order_id, **payment})
        shipment = record.get("shipment")
        if shipment:
            result = insert(
                conn, "shipment", {"order_id": order_id, "carrier": shipment["carrier"]}
            )
            if shipment["shipment_status"] in ("SHIPPED", "DELIVERED"):
                conn.execute(
                    """
                    UPDATE shipment SET shipment_status='SHIPPED', tracking_number=%s
                    WHERE shipment_id=%s
                """,
                    (shipment["tracking_number"], result["shipment_id"]),
                )
            if shipment["shipment_status"] == "DELIVERED":
                conn.execute(
                    "UPDATE shipment SET shipment_status='DELIVERED' WHERE shipment_id=%s",
                    (result["shipment_id"],),
                )
        if record["order_status"] == "CANCELLED":
            conn.execute(
                "UPDATE orders SET order_status='CANCELLED' WHERE order_id=%s", (order_id,)
            )
        actual = conn.execute(
            "SELECT order_status FROM orders WHERE order_id=%s", (order_id,)
        ).fetchone()
        if actual["order_status"] != record["order_status"]:
            raise ValueError(f"Order state disagrees with payments/shipment: {key}")
        for review in record.get("reviews", []):
            values = {k: v for k, v in review.items() if k != "product_name"}
            insert(
                conn,
                "review",
                {
                    "member_id": member_id,
                    "product_id": products[review["product_name"]],
                    **values,
                },
            )
    return True


def update_product_images(conn, directory=DEFAULT_DATA_DIR):
    """Explicitly update catalog images only; never replay or reset purchase history."""
    directory = Path(directory)
    fixtures = read_fixtures(directory)
    records = fixtures["catalog"]["products"] + json.loads(
        (directory / "merchants/optional_catalog.json").read_text()
    )
    updated = 0
    for product in records:
        updated += conn.execute(
            """
            UPDATE product SET image_url=%s
            WHERE product_name=%s AND image_url IS DISTINCT FROM %s
        """,
            (product["image_url"], product["product_name"], product["image_url"]),
        ).rowcount
    return updated


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", type=Path, default=DEFAULT_DATA_DIR)
    parser.add_argument("--update-images", action="store_true")
    args = parser.parse_args()
    with psycopg.connect(os.getenv("DATABASE_URL", ""), row_factory=dict_row) as conn:
        if args.update_images:
            print(f"Updated images for {update_product_images(conn, args.data_dir)} products.")
        else:
            loaded = import_initial_data(conn, args.data_dir)
            print(
                "Imported initial JSON data." if loaded else "Existing data found; import skipped."
            )


if __name__ == "__main__":
    main()

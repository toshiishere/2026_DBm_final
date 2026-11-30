import json
import shutil
from pathlib import Path

import psycopg
import pytest

from app.seed import import_initial_data, update_product_images


def test_startup_import_is_idempotent(database, db):
    before = {
        name: db.execute(f"SELECT count(*) AS n FROM {name}").fetchone()["n"]
        for name in ("member", "orders", "payment", "inventory_log")
    }
    with database() as conn:
        assert import_initial_data(conn) is False
    for name, count in before.items():
        assert db.execute(f"SELECT count(*) AS n FROM {name}").fetchone()["n"] == count


@pytest.mark.parametrize("broken", ["missing_sku", "wrong_payment_amount"])
def test_bad_json_records_roll_back_everything(empty_database, tmp_path, broken):
    directory = tmp_path / "data"
    shutil.copytree("data", directory, ignore=shutil.ignore_patterns("images", "__pycache__"))
    path = directory / "users/orders.json"
    records = json.loads(path.read_text())
    if broken == "missing_sku":
        records[0]["items"][0]["sku"] = "MISSING-SKU"
        error = KeyError
    else:
        records[1]["payments"][0]["amount"] = "0.01"
        error = psycopg.errors.CheckViolation
    path.write_text(json.dumps(records))
    with pytest.raises(error), empty_database() as conn:
        import_initial_data(conn, directory)
    with empty_database() as conn:
        for name in ("member", "member_address", "product", "orders", "payment", "inventory_log"):
            assert conn.execute(f"SELECT count(*) AS n FROM {name}").fetchone()["n"] == 0


def test_image_refresh_preserves_transactions(database, db):
    order_count = db.execute("SELECT count(*) AS n FROM orders").fetchone()["n"]
    stock = db.execute("SELECT stock_qty FROM product_variant ORDER BY variant_id").fetchall()
    db.execute("UPDATE product SET image_url='/old.jpg' WHERE product_id=1")
    with database() as conn:
        assert update_product_images(conn) == 1
    assert (
        db.execute("SELECT image_url FROM product WHERE product_id=1").fetchone()["image_url"]
        == "/images/products/classic-sneaker.jpg"
    )
    assert db.execute("SELECT count(*) AS n FROM orders").fetchone()["n"] == order_count
    assert (
        db.execute("SELECT stock_qty FROM product_variant ORDER BY variant_id").fetchall() == stock
    )
    # Every default and optional product references a checked-in local photo.
    for filename in ("catalog.json", "optional_catalog.json"):
        records = json.loads((Path("data/merchants") / filename).read_text())
        products = records["products"] if isinstance(records, dict) else records
        for product in products:
            assert (Path("data") / product["image_url"].lstrip("/")).is_file()

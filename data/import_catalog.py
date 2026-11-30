"""Import real initial catalog via the existing API. Run only against the intended course database."""

import argparse
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

p = argparse.ArgumentParser()
p.add_argument("--base", default="http://localhost:8000")
p.add_argument("--apply", action="store_true")
a = p.parse_args()


def req(path, body=None):
    r = urllib.request.Request(
        a.base.rstrip("/") + path,
        data=None if body is None else json.dumps(body).encode(),
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(r, timeout=15) as f:
        return json.load(f)


def rows(data, key):
    if isinstance(data, list):
        return data
    for k in (key, "items", "data", "results"):
        if isinstance(data.get(k), list):
            return data[k]
    raise ValueError("Unknown response schema: " + key)


if not a.apply:
    print("Preview only. Use --apply to insert into the real database.")
    sys.exit()
cats = {x["category_name"]: x["category_id"] for x in rows(req("/categories"), "categories")}
products = []
offset = 0
while True:
    page = rows(req(f"/products?active_only=false&limit=100&offset={offset}"), "products")
    products.extend(page)
    if len(page) < 100:
        break
    offset += 100
    if offset > 100000:
        raise RuntimeError("Pagination limit exceeded")
names = {x["product_name"] for x in products}
for item in json.loads(
    (Path(__file__).parent / "merchants" / "optional_catalog.json").read_text(encoding="utf8")
):
    name = item["product_name"]
    cat = item.pop("category_name")
    if name in names:
        print("SKIP existing:", name)
        continue
    if cat not in cats:
        c = req("/categories", {"category_name": cat})
        cats[cat] = c["category_id"]
    req("/products", dict(item, category_id=cats[cat]))
    names.add(name)
    print("CREATED:", name)

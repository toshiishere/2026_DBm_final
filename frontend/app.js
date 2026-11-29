
const content = document.getElementById("content");
const result = document.getElementById("result");
const statusLabel = document.getElementById("api-status");
const resultTable = document.getElementById("result-table");

const titles = {
    members: "會員管理",
    categories: "商品分類",
    products: "商品管理",
    orders: "訂單管理",
    shipping: "物流管理",
    reviews: "商品評價",
    inventory: "庫存管理",
    reports: "統計報表"
};

// 表單欄位定義
const field = (name, label, type = "text", value = "", required = true) =>
    ({ name, label, type, value, required });

const id = name => field(name, name, "number");

const limit = () => field("limit", "每頁筆數", "number", 100);
const offset = () => field("offset", "起始位置", "number", 0);

const variantFields = () => [
    field("sku", "SKU 商品編號"),
    field("color", "顏色"),
    field("size", "尺寸"),
    field("stock_qty", "初始庫存", "number", 0)
];

const productFields = () => [
    field("category_id", "分類 ID", "number"),
    field("product_name", "商品名稱"),
    field("description", "商品描述", "text", "", false),
    field("price", "商品價格 TWD", "decimal"),
    field("image_url", "圖片網址", "text", "", false),
    field("is_active", "是否上架", "boolean", true)
];

const modules = {

    members: [
        {
            title: "查詢會員",
            route: "GET /members",
            fields: [limit(), offset()],
            run: d => API.getMembers(d)
        },
        {
            title: "新增會員",
            route: "POST /members",
            fields: [
                field("member_name", "會員姓名"),
                field("email", "電子郵件", "email"),
                field("phone", "電話")
            ],
            run: d => API.createMember(d)
        },
        {
            title: "查詢會員地址",
            route: "GET /members/{id}/addresses",
            fields: [id("member_id")],
            run: d => API.getAddresses(d.member_id)
        },
        {
            title: "新增會員地址",
            route: "POST /members/{id}/addresses",
            fields: [
                id("member_id"),
                field("recipient_name", "收件人"),
                field("phone", "聯絡電話"),
                field("postal_code", "郵遞區號"),
                field("city", "縣市"),
                field("district", "行政區"),
                field("street_address", "詳細地址"),
                field("is_default", "預設地址", "boolean", false)
            ],
            run: ({ member_id, ...data }) =>
                API.createAddress(member_id, data)
        }
    ],

    categories: [
        {
            title: "查詢商品分類",
            route: "GET /categories",
            fields: [],
            run: () => API.getCategories()
        },
        {
            title: "新增商品分類",
            route: "POST /categories",
            fields: [field("category_name", "分類名稱")],
            run: d => API.createCategory(d)
        }
    ],

    products: [
        {
            title: "商品搜尋與列表",
            route: "GET /products",
            fields: [
                field("category_id", "分類 ID", "number", "", false),
                field("q", "搜尋關鍵字", "text", "", false),
                field("active_only", "僅顯示上架商品", "boolean", true),
                limit(),
                offset()
            ],
            run: d => API.getProducts(d)
        },
        {
            title: "商品詳情與規格",
            route: "GET /products/{id}",
            fields: [id("product_id")],
            run: d => API.getProduct(d.product_id)
        },
        {
            title: "新增商品",
            route: "POST /products",
            fields: [
                ...productFields(),
                field("variants", "商品規格 JSON", "json",
                    JSON.stringify([
                        {
                            sku: "NEW-WHITE-41",
                            color: "White",
                            size: "41",
                            stock_qty: 10
                        }
                    ], null, 2)
                )
            ],
            run: d => API.createProduct({
                ...d,
                image_url: d.image_url || null
            })
        },
        {
            title: "修改商品",
            route: "PATCH /products/{id}",
            fields: [
                id("product_id"),
                field("changes", "修改欄位 JSON", "json",
                    JSON.stringify({
                        price: "1280.00",
                        is_active: true
                    }, null, 2)
                )
            ],
            run: d => API.updateProduct(d.product_id, d.changes)
        },
        {
            title: "新增商品規格",
            route: "POST /products/{id}/variants",
            fields: [
                id("product_id"),
                ...variantFields()
            ],
            run: ({ product_id, ...data }) =>
                API.createVariant(product_id, data)
        }
    ],

    orders: [
        {
            title: "建立訂單",
            route: "POST /orders",
            fields: [
                id("member_id"),
                id("address_id"),
                field("shipping_fee", "運費 TWD", "decimal", 60),
                field("items", "訂單商品 JSON", "json",
                    JSON.stringify([
                        { variant_id: 1, quantity: 1 }
                    ], null, 2)
                )
            ],
            run: d => API.createOrder(d)
        },
        {
            title: "查詢會員訂單",
            route: "GET /members/{id}/orders",
            fields: [id("member_id"), limit(), offset()],
            run: ({ member_id, ...params }) =>
                API.getMemberOrders(member_id, params)
        },
        {
            title: "訂單詳情",
            route: "GET /orders/{id}",
            fields: [id("order_id")],
            run: d => API.getOrder(d.order_id)
        },
        {
            title: "模擬付款",
            route: "POST /orders/{id}/mock-pay",
            fields: [
                id("order_id"),
                field("success", "付款是否成功", "boolean", true),
                field("payment_method", "付款方式",
                    ["MOCK_CARD", "MOCK_TRANSFER"], "MOCK_CARD")
            ],
            run: ({ order_id, ...data }) =>
                API.mockPay(order_id, data)
        },
        {
            title: "取消訂單",
            route: "POST /orders/{id}/cancel",
            fields: [id("order_id")],
            run: d => API.cancelOrder(d.order_id)
        }
    ],

    shipping: [
        {
            title: "建立物流",
            route: "POST /orders/{id}/shipment",
            fields: [
                id("order_id"),
                field("carrier", "物流公司", "text", "Demo Logistics"),
                field("tracking_number", "追蹤編號", "text", "", false)
            ],
            run: ({ order_id, ...data }) =>
                API.createShipment(order_id, data)
        },
        {
            title: "更新物流狀態",
            route: "PATCH /shipments/{id}",
            fields: [
                id("shipment_id"),
                field("shipment_status", "物流狀態",
                    ["SHIPPED", "DELIVERED"], "SHIPPED"),
                field("tracking_number", "追蹤編號", "text", "", false)
            ],
            run: ({ shipment_id, ...data }) => {
                if (data.shipment_status === "SHIPPED"
                    && !data.tracking_number) {
                    throw new Error("出貨時必須輸入追蹤編號");
                }

                return API.updateShipment(shipment_id, data);
            }
        }
    ],

    reviews: [
        {
            title: "查詢商品評價",
            route: "GET /products/{id}/reviews",
            fields: [id("product_id"), limit(), offset()],
            run: ({ product_id, ...params }) =>
                API.getReviews(product_id, params)
        },
        {
            title: "新增商品評價",
            route: "POST /products/{id}/reviews",
            fields: [
                id("product_id"),
                id("member_id"),
                field("rating", "星級評分", "number", 5),
                field("content", "評價內容", "text", "", false)
            ],
            run: ({ product_id, ...data }) => {
                if (!Number.isInteger(data.rating)
                    || data.rating < 1 || data.rating > 5) {
                    throw new Error("評分必須為 1 至 5 的整數");
                }

                return API.createReview(product_id, data);
            }
        }
    ],

    inventory: [
        {
            title: "商品補貨",
            route: "POST /variants/{id}/restock",
            fields: [
                id("variant_id"),
                field("quantity", "補貨數量", "number", 10)
            ],
            run: ({ variant_id, ...data }) => {
                if (!Number.isInteger(data.quantity)
                    || data.quantity <= 0) {
                    throw new Error("補貨數量必須為正整數");
                }

                return API.restock(variant_id, data);
            }
        },
        {
            title: "庫存調整",
            route: "POST /variants/{id}/adjust",
            fields: [
                id("variant_id"),
                field("quantity_change", "調整數量（可正可負）",
                    "number", -1)
            ],
            run: ({ variant_id, ...data }) => {
                if (!Number.isInteger(data.quantity_change)
                    || data.quantity_change === 0) {
                    throw new Error("調整數量必須為非零整數");
                }

                return API.adjustStock(variant_id, data);
            }
        }
    ],

    reports: [
        {
            title: "銷售報表",
            route: "GET /reports/sales",
            fields: [],
            run: () => API.getSalesReport()
        },
        {
            title: "庫存報表",
            route: "GET /reports/inventory",
            fields: [
                field("threshold", "低庫存門檻", "number", 5),
                field("variant_id", "規格 ID", "number", "", false),
                limit(),
                offset()
            ],
            run: d => API.getInventoryReport(d)
        }
    ]
};

// 安全建立 HTML 元素
function element(tag, text, className) {
    const el = document.createElement(tag);

    if (text !== undefined) el.textContent = text;
    if (className) el.className = className;

    return el;
}

// 自動產生輸入欄位
function createField(f) {
    const label = element("label", f.label);
    let input;

    if (f.type === "boolean" || Array.isArray(f.type)) {
        input = document.createElement("select");

        const values = f.type === "boolean"
            ? ["true", "false"]
            : f.type;

        values.forEach(value => {
            const option = element("option", value);
            option.value = value;
            input.appendChild(option);
        });

    } else if (f.type === "json") {
        input = document.createElement("textarea");

    } else {
        input = document.createElement("input");
        input.type = f.type === "decimal" ? "number" : f.type;

        if (f.type === "decimal") {
            input.step = "0.01";
            input.min = "0";
        }

        if (f.type === "number") {
            input.step = "1";

            if (f.name.endsWith("_id")) input.min = "1";
            if (f.name === "limit") {
                input.min = "1";
                input.max = "200";
            }
            if (f.name === "offset") input.min = "0";
            if (f.name === "rating") {
                input.min = "1";
                input.max = "5";
            }
        }
    }

    input.name = f.name;
    input.value = String(f.value);
    input.required = f.required;

    label.appendChild(input);
    return label;
}

// 將表單轉換成 API JSON
function readForm(form, fields) {
    const values = new FormData(form);
    const data = {};

    fields.forEach(f => {
        const value = values.get(f.name);

        if (value === "" && !f.required) return;

        if (f.type === "number") {
            data[f.name] = Number(value);

        } else if (f.type === "boolean") {
            data[f.name] = value === "true";

        } else if (f.type === "json") {
            data[f.name] = JSON.parse(value);

        } else {
            data[f.name] = value;
        }
    });

    return data;
}

// API 表單卡片
function createCard(action) {
    const card = element("div", undefined, "card");

    card.appendChild(element("h2", action.title));
    card.appendChild(element("span", action.route, "route"));

    const form = document.createElement("form");
    const grid = element("div", undefined, "form-grid");

    action.fields.forEach(f => {
        grid.appendChild(createField(f));
    });

    form.appendChild(grid);

    const button = element("button", "執行 API");
    button.type = "submit";
    form.appendChild(button);

    form.addEventListener("submit", async event => {
        event.preventDefault();

        if (!action.route.startsWith("GET")) {
            if (!confirm("確定執行此資料異動？")) return;
        }

        button.disabled = true;

        try {
            const data = readForm(form, action.fields);
            await runAPI(action.route, () => action.run(data));
        } catch (error) {
            result.textContent = error.message;
        } finally {
            button.disabled = false;
        }
    });

    card.appendChild(form);
    return card;
}

// 顯示資料表格
function renderTable(data) {
    resultTable.replaceChildren();

    const arrays = [];

    if (Array.isArray(data)) {
        arrays.push(["查詢結果", data]);
    } else if (data && typeof data === "object") {
        Object.entries(data).forEach(([key, value]) => {
            if (Array.isArray(value)) arrays.push([key, value]);
        });

        const scalar = Object.fromEntries(
            Object.entries(data).filter(
                ([key, value]) =>
                    value === null || typeof value !== "object"
            )
        );

        if (Object.keys(scalar).length) {
            arrays.unshift(["基本資料", [scalar]]);
        }
    }

    arrays.forEach(([name, rows]) => {
        resultTable.appendChild(element("h3", name));

        if (!rows.length) {
            resultTable.appendChild(element("p", "目前沒有資料"));
            return;
        }

        if (!rows.every(row => row && typeof row === "object")) return;

        const keys = [...new Set(rows.flatMap(row => Object.keys(row)))];

        const table = document.createElement("table");
        const head = document.createElement("thead");
        const headerRow = document.createElement("tr");

        keys.forEach(key => {
            headerRow.appendChild(element("th", key));
        });

        head.appendChild(headerRow);
        table.appendChild(head);

        const body = document.createElement("tbody");

        rows.forEach(row => {
            const tr = document.createElement("tr");

            keys.forEach(key => {
                const value = row[key];

                tr.appendChild(element(
                    "td",
                    value === null || value === undefined
                        ? "-"
                        : typeof value === "object"
                            ? JSON.stringify(value)
                            : String(value)
                ));
            });

            body.appendChild(tr);
        });

        table.appendChild(body);
        resultTable.appendChild(table);
    });
}

// 執行 API 並處理錯誤
async function runAPI(route, action) {
    result.textContent = "資料讀取中...";
    resultTable.replaceChildren();

    document.getElementById("request-info").textContent =
        route + " | " + new Date().toLocaleString();

    try {
        const data = await action();

        result.textContent = JSON.stringify(data, null, 2);
        renderTable(data);

        statusLabel.textContent = "API 連線成功";
        statusLabel.style.background = "#dcfce7";
        statusLabel.style.color = "#166534";

    } catch (error) {
        result.textContent = error.message;

        statusLabel.textContent = "API 請求失敗";
        statusLabel.style.background = "#fee2e2";
        statusLabel.style.color = "#991b1b";
    }
}

// 測試後端連線
function checkConnection() {
    return runAPI("GET /categories", () => API.getCategories());
}

// 首頁
function showHome() {
    const dashboard = element("div", undefined, "dashboard");

    const metrics = [
        ["24", "REST API 操作"],
        ["8", "功能管理模組"],
        ["FastAPI", "後端框架"],
        ["PostgreSQL", "關聯式資料庫"]
    ];

    metrics.forEach(([value, label]) => {
        const card = element("div", undefined, "card");
        card.appendChild(element("div", value, "metric"));
        card.appendChild(element("p", label));
        dashboard.appendChild(card);
    });

    content.appendChild(dashboard);

    const menu = element("div", undefined, "dashboard");

    Object.entries(titles).forEach(([key, name]) => {
        const card = element("div", undefined, "card");

        card.appendChild(element("h2", name));
        card.appendChild(element(
            "p", `${modules[key].length} 個 API 操作功能`
        ));

        const button = element("button", "進入管理");
        button.onclick = () => showPage(key);

        card.appendChild(button);
        menu.appendChild(card);
    });

    content.appendChild(menu);
}

// 切換功能頁面
function showPage(page) {
    content.replaceChildren();
    resultTable.replaceChildren();
    result.textContent = "等待操作...";

    document.getElementById("request-info").textContent =
        "尚未執行請求";

    document.getElementById("page-title").textContent =
        page === "home" ? "電商管理系統" : titles[page];

    if (page === "home") {
        showHome();
        return;
    }

    modules[page].forEach(action => {
        content.appendChild(createCard(action));
    });
}

showPage("home");

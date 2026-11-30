
const API_BASE = window.API_BASE ?? "/api"; // Docker uses the frontend's API proxy.

async function request(path, method = "GET", body, params = {}) {
    const url = new URL(API_BASE + path, window.location.href);

    Object.entries(params).forEach(([key, value]) => {
        if (value !== "" && value !== undefined && value !== null) {
            url.searchParams.set(key, value);
        }
    });

    const options = { method };

    if (body !== undefined) {
        options.headers = {
            "Content-Type": "application/json"
        };
        options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);
    const text = await response.text();
    let data; try { data = text ? JSON.parse(text) : null; } catch { data = {detail: text}; }

    if (!response.ok) {
        const detail = typeof data?.detail === "string"
            ? data.detail
            : JSON.stringify(data?.detail ?? data);

        const error = new Error(`HTTP ${response.status}: ${detail}`);
        error.status = response.status;
        error.path = path;
        throw error;
    }

    return data;
}

const API = {
    // 1-4 會員及地址
    getMembers: (params = {}) =>
        request("/members", "GET", undefined, params),

    createMember: data =>
        request("/members", "POST", data),

    getAddresses: id =>
        request(`/members/${id}/addresses`),

    createAddress: (id, data) =>
        request(`/members/${id}/addresses`, "POST", data),

    // 5-6 商品分類
    getCategories: () =>
        request("/categories"),

    createCategory: data =>
        request("/categories", "POST", data),

    // 7-11 商品及規格
    getProducts: (params = {}) =>
        request("/products", "GET", undefined, params),

    getProduct: id =>
        request(`/products/${id}`),

    createProduct: data =>
        request("/products", "POST", data),

    updateProduct: (id, data) =>
        request(`/products/${id}`, "PATCH", data),

    createVariant: (id, data) =>
        request(`/products/${id}/variants`, "POST", data),

    // 12-16 訂單及付款
    createOrder: data => {
        const merged = new Map();

        for (const item of data.items) {
            if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
                throw new Error("商品數量必須為正整數");
            }

            merged.set(
                item.variant_id,
                (merged.get(item.variant_id) || 0) + item.quantity
            );
        }

        return request("/orders", "POST", {
            ...data,
            items: Array.from(merged, ([variant_id, quantity]) => ({
                variant_id,
                quantity
            }))
        });
    },

    getMemberOrders: (id, params = {}) =>
        request(`/members/${id}/orders`, "GET", undefined, params),

    getOrder: id =>
        request(`/orders/${id}`),

    mockPay: (id, data) =>
        request(`/orders/${id}/mock-pay`, "POST", data),

    cancelOrder: id =>
        request(`/orders/${id}/cancel`, "POST"),

    // 17-18 物流
    createShipment: (id, data) =>
        request(`/orders/${id}/shipment`, "POST", data),

    updateShipment: (id, data) =>
        request(`/shipments/${id}`, "PATCH", data),

    // 19-20 評價
    getReviews: (id, params = {}) =>
        request(`/products/${id}/reviews`, "GET", undefined, params),

    createReview: (id, data) =>
        request(`/products/${id}/reviews`, "POST", data),

    // 21-22 庫存
    restock: (id, data) =>
        request(`/variants/${id}/restock`, "POST", data),

    adjustStock: (id, data) =>
        request(`/variants/${id}/adjust`, "POST", data),

    // 23-24 報表
    getSalesReport: () =>
        request("/reports/sales"),

    getInventoryReport: (params = {}) =>
        request("/reports/inventory", "GET", undefined, params)
};


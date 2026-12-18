use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn receipt_total(subtotal: f64, tax: f64, tip: f64) -> f64 {
    let values = [subtotal, tax, tip];
    if values.iter().any(|v| !v.is_finite() || *v < 0.0) {
        return 0.0;
    }
    ((subtotal + tax + tip) * 100.0).round() / 100.0
}

#[wasm_bindgen]
pub fn validate_amount(value: f64) -> bool {
    value.is_finite() && value >= 0.0 && value <= 1_000_000_000.0
}

#[wasm_bindgen]
pub fn tax_rate_percent(subtotal: f64, tax: f64) -> f64 {
    if !subtotal.is_finite() || !tax.is_finite() || subtotal <= 0.0 || tax < 0.0 {
        return 0.0;
    }
    (tax / subtotal) * 100.0
}

#[wasm_bindgen]
pub fn round_money(value: f64) -> f64 {
    if !value.is_finite() { return 0.0; }
    (value * 100.0).round() / 100.0
}
// Copyright (c) 2024, Me and contributors
// For license information, please see license.txt

frappe.ui.form.on('AHS', {
    refresh: function (frm) {

    },
    overhead_percent: function (frm) {
        calculate_totals(frm);
    }
});

frappe.ui.form.on('AHS Item', {
    item_code: function (frm, cdt, cdn) {
        var row = locals[cdt][cdn];
        if (row.item_code) {
            frappe.call({
                method: "frappe.client.get_value",
                args: {
                    doctype: "Item Price",
                    fieldname: "price_list_rate",
                    filters: { item_code: row.item_code }
                },
                callback: function (r) {
                    if (r.message) {
                        frappe.model.set_value(cdt, cdn, "rate", r.message.price_list_rate);
                    } else {
                        // Fallback to valuation rate if needed, or just 0
                        frappe.model.set_value(cdt, cdn, "rate", 0);
                    }
                }
            });
        }
    },
    coefficient: function (frm, cdt, cdn) {
        calculate_row_amount(frm, cdt, cdn);
    },
    rate: function (frm, cdt, cdn) {
        calculate_row_amount(frm, cdt, cdn);
    }
});

frappe.ui.form.on('AHS Labor', {
    item_code: function (frm, cdt, cdn) {
        var row = locals[cdt][cdn];
        if (row.item_code) {
            frappe.call({
                method: "frappe.client.get_value",
                args: {
                    doctype: "Item Price",
                    fieldname: "price_list_rate",
                    filters: { item_code: row.item_code }
                },
                callback: function (r) {
                    if (r.message) {
                        frappe.model.set_value(cdt, cdn, "rate", r.message.price_list_rate);
                    } else {
                        frappe.model.set_value(cdt, cdn, "rate", 0);
                    }
                }
            });
        }
    },
    coefficient: function (frm, cdt, cdn) {
        calculate_row_amount(frm, cdt, cdn);
    },
    rate: function (frm, cdt, cdn) {
        calculate_row_amount(frm, cdt, cdn);
    }
});

frappe.ui.form.on('AHS Equipment', {
    item_code: function (frm, cdt, cdn) {
        var row = locals[cdt][cdn];
        if (row.item_code) {
            frappe.call({
                method: "frappe.client.get_value",
                args: {
                    doctype: "Item Price",
                    fieldname: "price_list_rate",
                    filters: { item_code: row.item_code }
                },
                callback: function (r) {
                    if (r.message) {
                        frappe.model.set_value(cdt, cdn, "rate", r.message.price_list_rate);
                    } else {
                        frappe.model.set_value(cdt, cdn, "rate", 0);
                    }
                }
            });
        }
    },
    coefficient: function (frm, cdt, cdn) {
        calculate_row_amount(frm, cdt, cdn);
    },
    rate: function (frm, cdt, cdn) {
        calculate_row_amount(frm, cdt, cdn);
    }
});

var calculate_row_amount = function (frm, cdt, cdn) {
    var row = locals[cdt][cdn];
    row.amount = row.coefficient * row.rate;
    frm.refresh_field(cdt);
    calculate_totals(frm);
};

var calculate_totals = function (frm) {
    var total_material = 0;
    var total_labor = 0;
    var total_equipment = 0;

    $.each(frm.doc.material_details || [], function (i, d) {
        total_material += d.amount;
    });

    $.each(frm.doc.labor_details || [], function (i, d) {
        total_labor += d.amount;
    });

    $.each(frm.doc.equipment_details || [], function (i, d) {
        total_equipment += d.amount;
    });

    frm.set_value("total_material_cost", total_material);
    frm.set_value("total_labor_cost", total_labor);
    frm.set_value("total_equipment_cost", total_equipment);

    var base_cost = total_material + total_labor + total_equipment;
    var overhead_amount = base_cost * (frm.doc.overhead_percent / 100.0);

    frm.set_value("overhead_amount", overhead_amount);
    frm.set_value("total_cost", base_cost + overhead_amount);
};

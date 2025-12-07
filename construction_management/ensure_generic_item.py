import frappe

def execute():
    if not frappe.db.exists("Item", "CONSTR-SRV"):
        item = frappe.new_doc("Item")
        item.item_code = "CONSTR-SRV"
        item.item_name = "Construction Service"
        item.item_group = "Services"
        item.is_stock_item = 0
        item.stock_uom = "Unit"
        item.description = "Generic item for Construction AHS entries"
        
        # Ensure Item Group exists
        if not frappe.db.exists("Item Group", "Services"):
            ig = frappe.new_doc("Item Group")
            ig.item_group_name = "Services"
            ig.parent_item_group = "All Item Groups"
            ig.is_group = 0
            ig.insert()
            
        item.insert()
        frappe.db.commit()
        print("Created generic item: CONSTR-SRV")
    else:
        print("Generic item CONSTR-SRV already exists")

if __name__ == "__main__":
    execute()

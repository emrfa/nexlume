import frappe

def verify():
    try:
        # Create Items if not exist
        items = [
            {"item_code": "Test Material", "item_group": "Raw Material", "valuation_rate": 100, "is_stock_item": 1},
            {"item_code": "Test Labor", "item_group": "Services", "valuation_rate": 50, "is_stock_item": 0},
            {"item_code": "Test Equipment", "item_group": "Services", "valuation_rate": 200, "is_stock_item": 0},
        ]
        
        for i in items:
            if not frappe.db.exists("Item", i["item_code"]):
                doc = frappe.new_doc("Item")
                doc.item_code = i["item_code"]
                doc.item_group = i["item_group"]
                doc.valuation_rate = i["valuation_rate"]
                doc.is_stock_item = i["is_stock_item"]
                doc.insert(ignore_permissions=True)
        
        frappe.db.commit()

        # Create AHS
        ahs = frappe.new_doc("AHS")
        ahs.item_code = "Test Material"
        ahs.quantity = 1
        ahs.uom = "Nos"
        ahs.overhead_percent = 10
        
        # Add Material
        row = ahs.append("material_details", {})
        row.item_code = "Test Material"
        row.coefficient = 2
        row.rate = 100
        
        # Add Labor
        row = ahs.append("labor_details", {})
        row.item_code = "Test Labor"
        row.coefficient = 5
        row.rate = 50
        
        # Add Equipment
        row = ahs.append("equipment_details", {})
        row.item_code = "Test Equipment"
        row.coefficient = 1
        row.rate = 200
        
        ahs.insert(ignore_permissions=True)
        
        print(f"Total Material: {ahs.total_material_cost} (Expected: 200.0)")
        print(f"Total Labor: {ahs.total_labor_cost} (Expected: 250.0)")
        print(f"Total Equipment: {ahs.total_equipment_cost} (Expected: 200.0)")
        print(f"Overhead Amount: {ahs.overhead_amount} (Expected: 65.0)")
        print(f"Total Cost: {ahs.total_cost} (Expected: 715.0)")
        
        assert ahs.total_material_cost == 200.0
        assert ahs.total_labor_cost == 250.0
        assert ahs.total_equipment_cost == 200.0
        assert ahs.overhead_amount == 65.0
        assert ahs.total_cost == 715.0
        print("Verification Successful!")
        
    except Exception as e:
        print(f"Verification Failed: {e}")
        import traceback
        traceback.print_exc()

verify()

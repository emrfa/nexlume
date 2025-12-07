import frappe

@frappe.whitelist()
def get_work_type_structure(work_type_name):
    """
    Returns the full hierarchy of a Work Type, including nested Work Items and AHS entries.
    Structure:
    {
        "name": "Work Type Name",
        "type": "Section",
        "children": [
            {
                "name": "Work Item Name",
                "type": "Section",
                "children": [
                    { "name": "AHS Name", "type": "AHS", "qty": 1.0, ... }
                ]
            },
            { "name": "Direct AHS", "type": "AHS", "qty": 1.0, ... }
        ]
    }
    """
    work_type = frappe.get_doc("Work Type", work_type_name)
    
    structure = {
        "name": work_type.work_type_name,
        "type": "Section",
        "children": []
    }

    # 1. Process Work Items (Sub-sections)
    for item in work_type.work_items:
        work_item_doc = frappe.get_doc("Work Item", item.work_item)
        work_item_node = {
            "name": work_item_doc.work_item_name,
            "type": "Section",
            "children": []
        }
        
        # Get AHS from Work Item
        for ahs_entry in work_item_doc.ahs_details:
            ahs_doc = frappe.get_doc("AHS", ahs_entry.ahs)
            work_item_node["children"].append({
                "name": ahs_doc.ahs_name,
                "type": "AHS",
                "item_code": ahs_doc.ahs_code,
                "uom": ahs_doc.uom,
                "rate": ahs_doc.total_cost,
                "qty": 1, # Default to 1 as per requirement
                "reference_id": ahs_doc.name
            })
        
        structure["children"].append(work_item_node)

    # 2. Process Direct AHS Entries
    for ahs_entry in work_type.ahs_entries:
        ahs_doc = frappe.get_doc("AHS", ahs_entry.ahs)
        structure["children"].append({
            "name": ahs_doc.ahs_name,
            "type": "AHS",
            "item_code": ahs_doc.ahs_code,
            "uom": ahs_doc.uom,
            "rate": ahs_doc.total_cost,
            "qty": 1, # Default to 1 as per requirement
            "reference_id": ahs_doc.name
        })

    return structure

@frappe.whitelist()
def get_work_item_structure(work_item_name):
    """
    Returns the hierarchy of a single Work Item.
    Structure:
    {
        "name": "Work Item Name",
        "type": "Section",
        "children": [
            { "name": "AHS Name", "type": "AHS", "qty": 1.0, ... }
        ]
    }
    """
    work_item_doc = frappe.get_doc("Work Item", work_item_name)
    
    structure = {
        "name": work_item_doc.work_item_name,
        "type": "Section",
        "children": []
    }
    
    # Get AHS from Work Item
    for ahs_entry in work_item_doc.ahs_details:
        ahs_doc = frappe.get_doc("AHS", ahs_entry.ahs)
        structure["children"].append({
            "name": ahs_doc.ahs_name,
            "type": "AHS",
            "item_code": ahs_doc.ahs_code,
            "uom": ahs_doc.uom,
            "rate": ahs_doc.total_cost,
            "qty": 1, # Default to 1 as per requirement
            "reference_id": ahs_doc.name
        })
        
    return structure

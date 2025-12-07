// Copyright (c) 2024, Frappe Technologies and contributors
// For license information, please see license.txt

frappe.ui.form.on('Quotation', {
    refresh: function (frm) {
        console.log("Construction Management: Quotation refresh");
        frm.trigger('toggle_rab_interface');
    },

    order_type: function (frm) {
        frm.trigger('toggle_rab_interface');
    },

    toggle_rab_interface: function (frm) {
        console.log("Construction Management: toggle_rab_interface", frm.doc.order_type);
        if (frm.doc.order_type === 'Construction') {
            // Show RAB Builder and Resource Sheet
            frm.get_field('rab_builder_html').df.hidden = 0;
            frm.refresh_field('rab_builder_html');
            frm.get_field('project_resources_html').df.hidden = 0;
            frm.refresh_field('project_resources_html');

            // Hide Standard Items Table
            // frm.get_field('items').df.hidden = 1;
            // frm.refresh_field('items');

            // Configure Items Table for Construction Mode
            let grid = frm.fields_dict.items.grid;
            grid.update_docfield_property('item_code', 'hidden', 1);
            grid.update_docfield_property('ahs_code', 'hidden', 0);
            grid.update_docfield_property('ahs_code', 'in_list_view', 1);
            grid.update_docfield_property('item_code', 'reqd', 0); // Make item_code not required in UI to avoid validation issues if hidden
            frm.refresh_field('items');

            // Render the builder
            frm.trigger('render_builder');
        } else {
            // Hide RAB Builder and Resource Sheet
            frm.get_field('rab_builder_html').df.hidden = 1;
            frm.refresh_field('rab_builder_html');
            frm.get_field('project_resources_html').df.hidden = 1;
            frm.refresh_field('project_resources_html');

            // Show Standard Items Table
            frm.get_field('items').df.hidden = 0;
            frm.refresh_field('items');
        }
    },

    render_builder: function (frm) {
        const wrapper = $(frm.fields_dict.rab_builder_html.wrapper);
        wrapper.html('<div id="rab-builder-app"></div>');

        // Fetch Library Data
        Promise.all([
            frappe.db.get_list('Work Type', { fields: ['name', 'work_type_name'] }),
            frappe.db.get_list('Work Item', { fields: ['name', 'work_item_name'] }),
            frappe.db.get_list('AHS', { fields: ['name', 'ahs_name', 'ahs_code', 'total_cost', 'uom'] }),
            frappe.db.get_list('Item', { fields: ['name', 'item_name', 'item_code', 'stock_uom'] }) // Fetch all items for resource sheet
        ]).then(([work_types, work_items, ahs_list, all_items]) => {
            frappe.require("https://unpkg.com/vue@3/dist/vue.global.js", function () {
                const TreeItem = {
                    name: 'tree-item',
                    props: ['item', 'library', 'depth'],
                    template: `
                        <div class="tree-row" :style="{ backgroundColor: item.type === 'Section' ? '#f8f9fa' : 'white', borderBottom: '1px solid #e2e6ea' }">
                            <div style="display: flex; align-items: center; padding: 8px;">
                                <!-- Description Column -->
                                <div style="flex: 1; display: flex; align-items: center; gap: 8px;" :style="{ paddingLeft: (depth * 20) + 'px' }">
                                    <button v-if="item.children && item.children.length" @click="item.open = !item.open" class="btn btn-xs btn-link text-muted p-0" style="width: 16px;">
                                        <i :class="item.open ? 'fa fa-chevron-down' : 'fa fa-chevron-right'"></i>
                                    </button>
                                    <span v-else style="width: 16px;"></span>
                                    
                                    <div style="flex: 1;">
                                        <input v-if="item.type === 'Section'" 
                                               v-model="item.description" 
                                               @change="$emit('update')"
                                               class="form-control input-sm font-bold" 
                                               placeholder="Section Name"
                                               style="font-weight: bold;">
                                        <div v-else style="display: flex; gap: 8px;">
                                            <select class="form-control input-sm" @change="$emit('update'); $root.onAHSSelect(item, $event.target.value)">
                                                <option value="">Select AHS...</option>
                                                <option v-for="opt in library.ahs" :value="opt.name" :selected="opt.name === item.reference_id">
                                                    {{ opt.ahs_name }}
                                                </option>
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                <!-- Code Column -->
                                <div style="width: 100px; padding: 0 8px; font-size: 12px; color: #6c757d;">
                                    {{ item.item_code }}
                                </div>

                                <!-- Qty Column -->
                                <div style="width: 100px; padding: 0 8px;">
                                    <input v-if="item.type !== 'Section'" v-model.number="item.qty" @change="$emit('update')" type="number" class="form-control input-sm text-right" placeholder="0">
                                </div>

                                <!-- UOM Column -->
                                <div style="width: 80px; padding: 0 8px; text-align: center; font-size: 12px; color: #6c757d;">
                                    {{ item.uom }}
                                </div>

                                <!-- Rate Column -->
                                <div style="width: 120px; padding: 0 8px;">
                                    <input v-if="item.type !== 'Section'" v-model.number="item.rate" @change="$emit('update')" type="number" class="form-control input-sm text-right" placeholder="0" readonly>
                                </div>

                                <!-- Amount Column -->
                                <div style="width: 140px; padding: 0 8px; text-align: right; font-weight: bold;">
                                    <span v-if="item.type === 'Section'">{{ formatCurrency(getSectionTotal(item)) }}</span>
                                    <span v-else>{{ formatCurrency((item.qty || 0) * (item.rate || 0)) }}</span>
                                </div>

                                <!-- Actions Column -->
                                <div style="width: 100px; padding: 0 8px; display: flex; justify-content: flex-end; gap: 4px;">
                                    <div class="dropdown" v-if="item.type === 'Section'">
                                        <button class="btn btn-xs btn-default dropdown-toggle" type="button" data-toggle="dropdown">
                                            <i class="fa fa-plus"></i>
                                        </button>
                                        <ul class="dropdown-menu dropdown-menu-right">
                                            <li><a @click="addChild('Section')">Add Sub-Section</a></li>
                                            <li><a @click="$root.openAddWorkItemModal(item)">Add Work Item</a></li>
                                            <li><a @click="addChild('AHS')">Add AHS Item</a></li>
                                        </ul>
                                    </div>
                                    <button class="btn btn-xs btn-danger" @click="$emit('remove')"><i class="fa fa-trash"></i></button>
                                </div>
                            </div>
                            
                            <!-- Children -->
                            <div v-if="item.open && item.children && item.children.length">
                                <tree-item 
                                    v-for="(child, idx) in item.children" 
                                    :key="child.id" 
                                    :item="child" 
                                    :library="library"
                                    :depth="depth + 1"
                                    @remove="removeChild(idx)"
                                    @update="$emit('update')"
                                ></tree-item>
                            </div>
                        </div>
                    `,
                    methods: {
                        addChild(type) {
                            let newNode = {
                                id: Math.random().toString(36).substr(2, 9),
                                type: type,
                                description: type === 'Section' ? 'New Section' : '',
                                children: [],
                                open: true,
                                qty: 0,
                                rate: 0
                            };
                            this.item.children.push(newNode);
                            this.item.open = true;
                            this.$emit('update');
                        },
                        removeChild(index) {
                            this.item.children.splice(index, 1);
                            this.$emit('update');
                        },
                        formatCurrency(val) {
                            return format_currency(val, 'IDR');
                        },
                        getSectionTotal(item) {
                            return this.$root.calculateTotal([item]);
                        }
                    }
                };

                const app = Vue.createApp({
                    data() {
                        return {
                            activeTab: 'builder', // 'builder' or 'resources'
                            items: [],
                            library: {
                                work_types: work_types,
                                work_items: work_items,
                                ahs: ahs_list,
                                all_items: all_items
                            },
                            showWorkTypeModal: false,
                            selectedWorkType: '',
                            showWorkItemModal: false,
                            selectedWorkItem: '',
                            targetSectionForWorkItem: null,
                            projectResources: [], // [{item_code, item_name, qty, uom, rate, amount}]
                            ahsDetailsCache: {} // Cache for AHS details to avoid repeated API calls
                        };
                    },
                    mounted() {
                        this.loadFromDoc();
                    },
                    computed: {
                        grandTotal() {
                            return this.calculateTotal(this.items);
                        },
                        resourceTotal() {
                            return this.projectResources.reduce((sum, r) => sum + (r.qty * r.rate), 0);
                        }
                    },
                    methods: {
                        loadFromDoc() {
                            // 1. Try to load from hidden JSON field (New Structure)
                            if (frm.doc.rab_structure_data) {
                                try {
                                    this.items = JSON.parse(frm.doc.rab_structure_data);
                                    return;
                                } catch (e) {
                                    console.error("Failed to parse rab_structure_data", e);
                                }
                            }

                            // 2. Fallback: Reconstruct from Items Table (Legacy/Migration)
                            // If it's a new doc or items are empty, check if there's a default empty row and ignore it
                            if (frm.doc.items && frm.doc.items.length === 1 && !frm.doc.items[0].item_code && !frm.doc.items[0].description) {
                                frm.doc.items = [];
                            }
                            this.reconstructTree();
                        },
                        reconstructTree() {
                            // Only used if rab_structure_data is missing
                            let root = [];
                            let stack = [{ children: root, indent: -1 }];

                            (frm.doc.items || []).forEach(item => {
                                let node = {
                                    id: Math.random().toString(36).substr(2, 9),
                                    type: item.is_section ? 'Section' : 'AHS',
                                    description: item.description,
                                    item_code: item.ahs_code || item.item_code, // Use ahs_code if available
                                    uom: item.uom,
                                    qty: item.qty,
                                    rate: item.rate,
                                    children: [],
                                    open: true,
                                    reference_id: item.ahs_reference
                                };

                                let currentIndent = item.indent || 0;

                                while (stack.length > 1 && stack[stack.length - 1].indent >= currentIndent) {
                                    stack.pop();
                                }

                                let parent = stack[stack.length - 1];
                                parent.children.push(node);

                                if (item.is_section) {
                                    stack.push({ children: node.children, indent: currentIndent });
                                }
                            });

                            this.items = root;
                        },
                        syncToDoc() {
                            // 1. Save Structure to JSON Field
                            frm.set_value('rab_structure_data', JSON.stringify(this.items));

                            // 2. Flatten and Filter for Items Table (Accounting Data)
                            // We only save actual AHS items to the table. Sections are skipped to avoid "Mandatory Field" errors.
                            let flatItems = [];

                            const traverse = (nodes) => {
                                nodes.forEach(node => {
                                    if (node.type === 'AHS') {
                                        flatItems.push({
                                            item_code: 'CONSTR-SRV', // Generic Item for backend validation
                                            ahs_code: node.item_code, // Actual AHS Code for display
                                            item_name: node.description, // Map description to item_name for clarity
                                            description: node.description,
                                            qty: node.qty || 0,
                                            rate: node.rate || 0,
                                            uom: node.uom,
                                            is_section: 0,
                                            indent: 0, // Indent not needed in flat table anymore
                                            ahs_reference: node.reference_id
                                        });
                                    }
                                    if (node.children && node.children.length) {
                                        traverse(node.children);
                                    }
                                });
                            };

                            traverse(this.items);

                            // 3. Update Items Table
                            frm.doc.items = [];
                            flatItems.forEach(item => {
                                let row = frappe.model.add_child(frm.doc, 'Quotation Item', 'items');
                                Object.assign(row, item);
                            });

                            frm.refresh_field('items');

                            // Trigger save if needed, or just validate
                            // frm.script_manager.trigger('validate'); 
                        },
                        addItem(parent, type) {
                            let newNode = {
                                id: Math.random().toString(36).substr(2, 9),
                                type: type,
                                description: type === 'Section' ? 'New Section' : '',
                                children: [],
                                open: true,
                                qty: 0,
                                rate: 0
                            };

                            if (parent) {
                                parent.children.push(newNode);
                                parent.open = true;
                            } else {
                                this.items.push(newNode);
                            }
                            this.syncToDoc();
                        },
                        removeItem(parentArray, index) {
                            parentArray.splice(index, 1);
                            this.syncToDoc();
                        },
                        calculateTotal(nodes) {
                            return nodes.reduce((sum, node) => {
                                let nodeTotal = 0;
                                if (node.children && node.children.length) {
                                    nodeTotal = this.calculateTotal(node.children);
                                } else {
                                    nodeTotal = (parseFloat(node.qty) || 0) * (parseFloat(node.rate) || 0);
                                }
                                return sum + nodeTotal;
                            }, 0);
                        },
                        formatCurrency(val) {
                            return format_currency(val, 'IDR');
                        },
                        onAHSSelect(node, ahsName) {
                            let ahs = this.library.ahs.find(a => a.name === ahsName);
                            if (ahs) {
                                node.description = ahs.ahs_name;
                                node.item_code = ahs.ahs_code;
                                node.uom = ahs.uom;
                                node.rate = ahs.total_cost;
                                node.reference_id = ahs.name;
                                this.syncToDoc();
                            }
                        },
                        addWorkType() {
                            if (!this.selectedWorkType) return;

                            frappe.call({
                                method: 'construction_management.api.get_work_type_structure',
                                args: { work_type_name: this.selectedWorkType },
                                callback: (r) => {
                                    if (r.message) {
                                        this.importStructure(r.message, this.items);
                                        this.selectedWorkType = '';
                                        this.showWorkTypeModal = false;
                                    }
                                }
                            });
                        },
                        openAddWorkItemModal(targetSection) {
                            this.targetSectionForWorkItem = targetSection;
                            this.showWorkItemModal = true;
                        },
                        addWorkItem() {
                            if (!this.selectedWorkItem || !this.targetSectionForWorkItem) return;

                            frappe.call({
                                method: 'construction_management.api.get_work_item_structure',
                                args: { work_item_name: this.selectedWorkItem },
                                callback: (r) => {
                                    if (r.message) {
                                        this.importStructure(r.message, this.targetSectionForWorkItem.children);
                                        this.targetSectionForWorkItem.open = true;
                                        this.selectedWorkItem = '';
                                        this.showWorkItemModal = false;
                                        this.targetSectionForWorkItem = null;
                                    }
                                }
                            });
                        },
                        importStructure(node, targetArray) {
                            const convert = (n) => {
                                return {
                                    id: Math.random().toString(36).substr(2, 9),
                                    type: n.type,
                                    description: n.name,
                                    item_code: n.item_code || '',
                                    uom: n.uom || '',
                                    qty: n.qty !== undefined ? n.qty : 1, // Default to 1 if not specified
                                    rate: n.rate || 0,
                                    children: (n.children || []).map(convert),
                                    open: true,
                                    reference_id: n.reference_id || ''
                                };
                            };

                            targetArray.push(convert(node));
                            this.syncToDoc();
                        },
                        // Project Resource Sheet Logic
                        async generateResourceSheet() {
                            this.activeTab = 'resources';
                            let resources = {};
                            let ahsToFetch = [];

                            // 1. Collect all AHS used in the RAB
                            const collectAHS = (nodes) => {
                                nodes.forEach(node => {
                                    if (node.type === 'AHS' && node.reference_id) {
                                        if (!this.ahsDetailsCache[node.reference_id]) {
                                            ahsToFetch.push(node.reference_id);
                                        }
                                    }
                                    if (node.children) collectAHS(node.children);
                                });
                            };
                            collectAHS(this.items);

                            // 2. Fetch details for missing AHS
                            if (ahsToFetch.length > 0) {
                                for (let ahsName of [...new Set(ahsToFetch)]) {
                                    let doc = await frappe.db.get_doc('AHS', ahsName);
                                    this.ahsDetailsCache[ahsName] = doc;
                                }
                            }

                            // 3. Aggregate Resources
                            const aggregate = (nodes) => {
                                nodes.forEach(node => {
                                    if (node.type === 'AHS' && node.reference_id && this.ahsDetailsCache[node.reference_id]) {
                                        let ahsDoc = this.ahsDetailsCache[node.reference_id];
                                        let ahsQty = node.qty || 0;

                                        // Helper to process items
                                        const processItems = (list, type) => {
                                            (list || []).forEach(item => {
                                                if (!resources[item.item_code]) {
                                                    resources[item.item_code] = {
                                                        item_code: item.item_code,
                                                        item_name: item.item_name,
                                                        qty: 0,
                                                        uom: 'Unit',
                                                        rate: 0,
                                                        type: type // Material, Labor, or Equipment
                                                    };
                                                }
                                                resources[item.item_code].qty += (item.coefficient * ahsQty);
                                            });
                                        };

                                        processItems(ahsDoc.material_details, 'Material');
                                        processItems(ahsDoc.labor_details, 'Labor');
                                        processItems(ahsDoc.equipment_details, 'Equipment');
                                    }
                                    if (node.children) aggregate(node.children);
                                });
                            };
                            aggregate(this.items);

                            // 4. Convert to Array and Fetch Prices
                            this.projectResources = Object.values(resources);

                            // Load persisted rates if available
                            let persistedData = {};
                            if (frm.doc.project_resource_data) {
                                try {
                                    let parsed = JSON.parse(frm.doc.project_resource_data);
                                    parsed.forEach(r => { persistedData[r.item_code] = r.rate; });
                                } catch (e) { console.error("Failed to parse project_resource_data", e); }
                            }

                            // Fetch UOM and Price List Rate
                            for (let res of this.projectResources) {
                                // Find UOM from loaded items
                                let itemMaster = this.library.all_items.find(i => i.name === res.item_code);
                                if (itemMaster) res.uom = itemMaster.stock_uom;

                                // Determine Rate
                                if (persistedData[res.item_code] !== undefined) {
                                    // Use persisted rate
                                    res.rate = persistedData[res.item_code];
                                } else if (frm.doc.selling_price_list) {
                                    // Fetch from Price List
                                    let price = await frappe.db.get_value('Item Price', {
                                        item_code: res.item_code,
                                        price_list: frm.doc.selling_price_list
                                    }, 'price_list_rate');
                                    res.rate = price && price.message && price.message.price_list_rate ? price.message.price_list_rate : 0;
                                }
                            }
                        },
                        updateRABCosts() {
                            // 1. Create a map of updated resource rates
                            let rateMap = {};
                            this.projectResources.forEach(r => {
                                rateMap[r.item_code] = r.rate;
                            });

                            // 2. Recalculate AHS Unit Prices
                            const recalculate = (nodes) => {
                                nodes.forEach(node => {
                                    if (node.type === 'AHS' && node.reference_id && this.ahsDetailsCache[node.reference_id]) {
                                        let ahsDoc = this.ahsDetailsCache[node.reference_id];
                                        let newTotalCost = 0;

                                        // Material
                                        (ahsDoc.material_details || []).forEach(m => {
                                            let rate = rateMap[m.item_code] !== undefined ? rateMap[m.item_code] : (m.rate || 0);
                                            newTotalCost += (m.coefficient * rate);
                                        });

                                        // Labor
                                        (ahsDoc.labor_details || []).forEach(l => {
                                            let rate = rateMap[l.item_code] !== undefined ? rateMap[l.item_code] : (l.rate || 0);
                                            newTotalCost += (l.coefficient * rate);
                                        });

                                        // Equipment
                                        (ahsDoc.equipment_details || []).forEach(e => {
                                            let rate = rateMap[e.item_code] !== undefined ? rateMap[e.item_code] : (e.rate || 0);
                                            newTotalCost += (e.coefficient * rate);
                                        });

                                        // Add Overhead
                                        let overhead = (newTotalCost * (ahsDoc.overhead_percent || 0)) / 100;
                                        node.rate = newTotalCost + overhead;
                                    }
                                    if (node.children) recalculate(node.children);
                                });
                            };
                            recalculate(this.items);

                            // 3. Persist Resource Data
                            frm.set_value('project_resource_data', JSON.stringify(this.projectResources));

                            this.syncToDoc();
                            frappe.msgprint("RAB Costs Updated based on Project Resources.");
                            this.activeTab = 'builder';
                        },
                        getResourcesByType(type) {
                            return this.projectResources.filter(r => r.type === type);
                        },
                        getResourceTotalByType(type) {
                            return this.getResourcesByType(type).reduce((sum, r) => sum + (r.qty * r.rate), 0);
                        }
                    },
                    template: `
                        <div class="rab-builder" style="border: 1px solid #d1d8dd; border-radius: 8px; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
                            <!-- Tabs -->
                            <div style="display: flex; border-bottom: 1px solid #e2e6ea; background-color: #f8f9fa; border-top-left-radius: 8px; border-top-right-radius: 8px;">
                                <div @click="activeTab = 'builder'" 
                                     :style="{ padding: '12px 24px', cursor: 'pointer', fontWeight: 'bold', borderBottom: activeTab === 'builder' ? '3px solid #007bff' : 'none', color: activeTab === 'builder' ? '#007bff' : '#6c757d' }">
                                    RAB Builder
                                </div>
                                <div @click="generateResourceSheet" 
                                     :style="{ padding: '12px 24px', cursor: 'pointer', fontWeight: 'bold', borderBottom: activeTab === 'resources' ? '3px solid #007bff' : 'none', color: activeTab === 'resources' ? '#007bff' : '#6c757d' }">
                                    Project Resources
                                </div>
                            </div>

                            <!-- RAB Builder View -->
                            <div v-show="activeTab === 'builder'">
                                <!-- Header -->
                                <div style="display: flex; justify-content: space-between; align-items: center; padding: 16px; border-bottom: 1px solid #e2e6ea; background-color: #fff;">
                                    <div style="display: flex; align-items: center; gap: 16px;">
                                        <h4 style="margin: 0; font-weight: bold; color: #343a40;">Construction RAB Builder</h4>
                                    </div>
                                    <div style="display: flex; gap: 8px;">
                                        <!-- Work Type Modal -->
                                        <div style="display: flex; gap: 8px; align-items: center;" v-if="showWorkTypeModal">
                                            <select class="form-control input-sm" v-model="selectedWorkType" style="width: 200px;">
                                                <option value="">Select Work Type...</option>
                                                <option v-for="wt in library.work_types" :value="wt.name">{{ wt.work_type_name }}</option>
                                            </select>
                                            <button class="btn btn-sm btn-primary" @click="addWorkType">Import</button>
                                            <button class="btn btn-sm btn-default" @click="showWorkTypeModal = false">Cancel</button>
                                        </div>
                                        <button v-else class="btn btn-sm btn-info" @click="showWorkTypeModal = true">Import Work Type</button>
                                        
                                        <!-- Work Item Modal (Inline) -->
                                        <div style="display: flex; gap: 8px; align-items: center;" v-if="showWorkItemModal">
                                            <span style="font-size: 12px; font-weight: bold;">Add Item to {{ targetSectionForWorkItem.description }}:</span>
                                            <select class="form-control input-sm" v-model="selectedWorkItem" style="width: 200px;">
                                                <option value="">Select Work Item...</option>
                                                <option v-for="wi in library.work_items" :value="wi.name">{{ wi.work_item_name }}</option>
                                            </select>
                                            <button class="btn btn-sm btn-primary" @click="addWorkItem">Add</button>
                                            <button class="btn btn-sm btn-default" @click="showWorkItemModal = false">Cancel</button>
                                        </div>

                                        <button class="btn btn-sm btn-primary" @click="addItem(null, 'Section')">+ Add Section</button>
                                    </div>
                                </div>
                                
                                <!-- Table Header -->
                                <div style="display: flex; align-items: center; padding: 12px 16px; border-bottom: 1px solid #343a40; background-color: #343a40; color: white; font-weight: bold; font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em;">
                                    <div style="flex: 1; padding: 0 8px;">Description</div>
                                    <div style="width: 100px; padding: 0 8px;">Code</div>
                                    <div style="width: 100px; padding: 0 8px; text-align: right;">Qty</div>
                                    <div style="width: 80px; padding: 0 8px; text-align: center;">UOM</div>
                                    <div style="width: 120px; padding: 0 8px; text-align: right;">Rate</div>
                                    <div style="width: 140px; padding: 0 8px; text-align: right;">Amount</div>
                                    <div style="width: 100px; padding: 0 8px; text-align: right;">Actions</div>
                                </div>

                                <!-- Tree Body -->
                                <div class="rab-tree" style="background-color: white;">
                                    <div v-if="items.length === 0" style="padding: 48px; text-align: center; color: #adb5bd; font-style: italic;">
                                        No items yet. Add a section or import a Work Type to start building your RAB.
                                    </div>
                                    <tree-item 
                                        v-for="(item, index) in items" 
                                        :key="item.id" 
                                        :item="item" 
                                        :library="library"
                                        :depth="0"
                                        @remove="removeItem(items, index)"
                                        @update="syncToDoc"
                                    ></tree-item>
                                </div>
                                
                                <!-- Footer -->
                                <div style="padding: 16px; border-top: 1px solid #e2e6ea; background-color: #f8f9fa; text-align: right; border-bottom-left-radius: 8px; border-bottom-right-radius: 8px;">
                                    <h4 style="margin: 0; font-weight: bold; font-size: 18px; color: #343a40;">Estimated Total: {{ formatCurrency(grandTotal) }}</h4>
                                </div>
                            </div>

                            <!-- Project Resources View -->
                            <div v-show="activeTab === 'resources'" style="padding: 16px;">
                                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
                                    <h4 style="margin: 0; font-weight: bold; color: #343a40;">Project Resource Sheet</h4>
                                    <button class="btn btn-primary" @click="updateRABCosts">Update RAB Costs</button>
                                </div>
                                <div class="alert alert-info" style="font-size: 12px;">
                                    <i class="fa fa-info-circle"></i> Rates fetched from selected Price List. Edit rates here to override for this project only.
                                </div>

                                <!-- Material Table -->
                                <div v-if="getResourcesByType('Material').length > 0" style="margin-bottom: 24px;">
                                    <h5 style="font-weight: bold; border-bottom: 2px solid #007bff; padding-bottom: 8px; margin-bottom: 12px;">Material</h5>
                                    <table class="table table-bordered table-striped">
                                        <thead style="background-color: #f8f9fa;">
                                            <tr>
                                                <th>Item Code</th>
                                                <th>Item Name</th>
                                                <th class="text-right">Total Qty</th>
                                                <th class="text-center">UOM</th>
                                                <th class="text-right">Rate</th>
                                                <th class="text-right">Total Amount</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr v-for="res in getResourcesByType('Material')" :key="res.item_code">
                                                <td>{{ res.item_code }}</td>
                                                <td>{{ res.item_name }}</td>
                                                <td class="text-right">{{ res.qty.toFixed(2) }}</td>
                                                <td class="text-center">{{ res.uom }}</td>
                                                <td class="text-right" style="width: 150px;">
                                                    <input type="number" class="form-control input-sm text-right" v-model.number="res.rate">
                                                </td>
                                                <td class="text-right">{{ formatCurrency(res.qty * res.rate) }}</td>
                                            </tr>
                                        </tbody>
                                        <tfoot>
                                            <tr style="font-weight: bold;">
                                                <td colspan="5" class="text-right">Total Material:</td>
                                                <td class="text-right">{{ formatCurrency(getResourceTotalByType('Material')) }}</td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>

                                <!-- Labor Table -->
                                <div v-if="getResourcesByType('Labor').length > 0" style="margin-bottom: 24px;">
                                    <h5 style="font-weight: bold; border-bottom: 2px solid #28a745; padding-bottom: 8px; margin-bottom: 12px;">Labor</h5>
                                    <table class="table table-bordered table-striped">
                                        <thead style="background-color: #f8f9fa;">
                                            <tr>
                                                <th>Item Code</th>
                                                <th>Item Name</th>
                                                <th class="text-right">Total Qty</th>
                                                <th class="text-center">UOM</th>
                                                <th class="text-right">Rate</th>
                                                <th class="text-right">Total Amount</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr v-for="res in getResourcesByType('Labor')" :key="res.item_code">
                                                <td>{{ res.item_code }}</td>
                                                <td>{{ res.item_name }}</td>
                                                <td class="text-right">{{ res.qty.toFixed(2) }}</td>
                                                <td class="text-center">{{ res.uom }}</td>
                                                <td class="text-right" style="width: 150px;">
                                                    <input type="number" class="form-control input-sm text-right" v-model.number="res.rate">
                                                </td>
                                                <td class="text-right">{{ formatCurrency(res.qty * res.rate) }}</td>
                                            </tr>
                                        </tbody>
                                        <tfoot>
                                            <tr style="font-weight: bold;">
                                                <td colspan="5" class="text-right">Total Labor:</td>
                                                <td class="text-right">{{ formatCurrency(getResourceTotalByType('Labor')) }}</td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>

                                <!-- Equipment Table -->
                                <div v-if="getResourcesByType('Equipment').length > 0" style="margin-bottom: 24px;">
                                    <h5 style="font-weight: bold; border-bottom: 2px solid #ffc107; padding-bottom: 8px; margin-bottom: 12px;">Equipment</h5>
                                    <table class="table table-bordered table-striped">
                                        <thead style="background-color: #f8f9fa;">
                                            <tr>
                                                <th>Item Code</th>
                                                <th>Item Name</th>
                                                <th class="text-right">Total Qty</th>
                                                <th class="text-center">UOM</th>
                                                <th class="text-right">Rate</th>
                                                <th class="text-right">Total Amount</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr v-for="res in getResourcesByType('Equipment')" :key="res.item_code">
                                                <td>{{ res.item_code }}</td>
                                                <td>{{ res.item_name }}</td>
                                                <td class="text-right">{{ res.qty.toFixed(2) }}</td>
                                                <td class="text-center">{{ res.uom }}</td>
                                                <td class="text-right" style="width: 150px;">
                                                    <input type="number" class="form-control input-sm text-right" v-model.number="res.rate">
                                                </td>
                                                <td class="text-right">{{ formatCurrency(res.qty * res.rate) }}</td>
                                            </tr>
                                        </tbody>
                                        <tfoot>
                                            <tr style="font-weight: bold;">
                                                <td colspan="5" class="text-right">Total Equipment:</td>
                                                <td class="text-right">{{ formatCurrency(getResourceTotalByType('Equipment')) }}</td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>

                                <div v-if="projectResources.length === 0" class="text-center text-muted" style="padding: 48px;">
                                    No resources found. Add AHS items to the RAB first.
                                </div>
                                
                                <div style="padding: 16px; background-color: #343a40; color: white; text-align: right; border-radius: 8px; margin-top: 24px;">
                                    <h4 style="margin: 0; font-weight: bold; color: white;">Total Resource Cost: {{ formatCurrency(resourceTotal) }}</h4>
                                </div>
                            </div>
                        </div>
                    `
                });

                app.component('tree-item', TreeItem);
                app.mount('#rab-builder-app');
            });
        });
    }
});

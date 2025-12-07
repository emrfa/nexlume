frappe.ui.form.on('Sales Order', {
    refresh: function (frm) {
        if (frm.doc.order_type === 'Construction') {
            // Hide Standard Items Table
            frm.get_field('items').df.hidden = 1;
            frm.refresh_field('items');

            // Show RAB Builder
            frm.get_field('rab_builder_html').df.hidden = 0;
            frm.refresh_field('rab_builder_html');

            // Render Read-Only Views
            frm.trigger('render_rab_readonly');
        } else {
            // Standard Behavior
            frm.get_field('rab_builder_html').df.hidden = 1;
            frm.refresh_field('rab_builder_html');
            frm.get_field('items').df.hidden = 0;
            frm.refresh_field('items');
        }
    },

    render_rab_readonly: function (frm) {
        const wrapper = $(frm.fields_dict.rab_builder_html.wrapper);
        wrapper.html('<div id="rab-readonly-app"></div>');

        let rabData = [];
        try {
            rabData = JSON.parse(frm.doc.rab_structure_data || '[]');
        } catch (e) {
            console.error("Failed to parse rab_structure_data", e);
        }

        frappe.require("https://unpkg.com/vue@3/dist/vue.global.js", function () {
            const TreeItem = {
                name: 'tree-item',
                props: ['item', 'depth'],
                template: `
                    <div class="tree-row" :style="{ backgroundColor: item.type === 'Section' ? '#f8f9fa' : 'white', borderBottom: '1px solid #e2e6ea' }">
                        <div style="display: flex; align-items: center; padding: 8px;">
                            <!-- Description -->
                            <div style="flex: 1; display: flex; align-items: center; gap: 8px;" :style="{ paddingLeft: (depth * 20) + 'px' }">
                                <span v-if="item.children && item.children.length" style="width: 16px; text-align: center;">
                                    <i class="fa fa-chevron-down text-muted" style="font-size: 10px;"></i>
                                </span>
                                <span v-else style="width: 16px;"></span>
                                
                                <span v-if="item.type === 'Section'" style="font-weight: bold;">{{ item.description }}</span>
                                <span v-else>{{ item.description }}</span>
                            </div>

                            <!-- Code -->
                            <div style="width: 100px; padding: 0 8px; font-size: 12px; color: #6c757d;">
                                {{ item.item_code }}
                            </div>

                            <!-- Qty -->
                            <div style="width: 100px; padding: 0 8px; text-align: right;">
                                <span v-if="item.type !== 'Section'">{{ item.qty }}</span>
                            </div>

                            <!-- UOM -->
                            <div style="width: 80px; padding: 0 8px; text-align: center; font-size: 12px; color: #6c757d;">
                                {{ item.uom }}
                            </div>

                            <!-- Rate -->
                            <div style="width: 120px; padding: 0 8px; text-align: right;">
                                <span v-if="item.type !== 'Section'">{{ formatCurrency(item.rate) }}</span>
                            </div>

                            <!-- Amount -->
                            <div style="width: 140px; padding: 0 8px; text-align: right; font-weight: bold;">
                                <span v-if="item.type === 'Section'">{{ formatCurrency(getSectionTotal(item)) }}</span>
                                <span v-else>{{ formatCurrency((item.qty || 0) * (item.rate || 0)) }}</span>
                            </div>
                        </div>
                        
                        <!-- Children -->
                        <div v-if="item.children && item.children.length">
                            <tree-item 
                                v-for="(child, idx) in item.children" 
                                :key="idx" 
                                :item="child" 
                                :depth="depth + 1"
                            ></tree-item>
                        </div>
                    </div>
                `,
                methods: {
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
                        items: rabData
                    };
                },
                computed: {
                    grandTotal() {
                        return this.calculateTotal(this.items);
                    }
                },
                methods: {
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
                    }
                },
                template: `
                    <div class="rab-builder" style="border: 1px solid #d1d8dd; border-radius: 8px; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
                        <!-- Header -->
                        <div style="padding: 16px; border-bottom: 1px solid #e2e6ea; background-color: #f8f9fa;">
                            <h4 style="margin: 0; font-weight: bold; color: #343a40;">RAB Structure</h4>
                        </div>
                        
                        <!-- Table Header -->
                        <div style="display: flex; align-items: center; padding: 12px 16px; border-bottom: 1px solid #343a40; background-color: #343a40; color: white; font-weight: bold; font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em;">
                            <div style="flex: 1; padding: 0 8px;">Description</div>
                            <div style="width: 100px; padding: 0 8px;">Code</div>
                            <div style="width: 100px; padding: 0 8px; text-align: right;">Qty</div>
                            <div style="width: 80px; padding: 0 8px; text-align: center;">UOM</div>
                            <div style="width: 120px; padding: 0 8px; text-align: right;">Rate</div>
                            <div style="width: 140px; padding: 0 8px; text-align: right;">Amount</div>
                        </div>

                        <!-- Tree Body -->
                        <div class="rab-tree" style="background-color: white;">
                            <div v-if="items.length === 0" style="padding: 48px; text-align: center; color: #adb5bd; font-style: italic;">
                                No RAB data found.
                            </div>
                            <tree-item 
                                v-for="(item, index) in items" 
                                :key="index" 
                                :item="item" 
                                :depth="0"
                            ></tree-item>
                        </div>
                        
                        <!-- Footer -->
                        <div style="padding: 16px; border-top: 1px solid #e2e6ea; background-color: #f8f9fa; text-align: right; border-bottom-left-radius: 8px; border-bottom-right-radius: 8px;">
                            <h4 style="margin: 0; font-weight: bold; font-size: 18px; color: #343a40;">Total: {{ formatCurrency(grandTotal) }}</h4>
                        </div>
                    </div>
                `
            });

            app.component('tree-item', TreeItem);
            app.mount('#rab-readonly-app');
        });
    },


});

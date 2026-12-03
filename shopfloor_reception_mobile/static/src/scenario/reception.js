/**
 * Copyright 2022 Camptocamp SA (http://www.camptocamp.com)
 * Copyright 2023 Michael Tietz (MT Software) <mtietz@mt-software.de>
 * License AGPL-3.0 or later (https://www.gnu.org/licenses/agpl.html).
 */

import {ScenarioBaseMixin} from "/shopfloor_mobile_base/static/wms/src/scenario/mixins.js";
import {process_registry} from "/shopfloor_mobile_base/static/wms/src/services/process_registry.js";
import event_hub from "/shopfloor_mobile_base/static/wms/src/services/event_hub.js";
import {reception_states} from "./reception_states.js";

const Reception = {
    mixins: [ScenarioBaseMixin],
    template: `
        <Screen :screen_info="screen_info">
            <template v-slot:header>
                <state-display-info :info="state.display_info" v-if="state.display_info"/>
            </template>
            <searchbar
                v-if="state_in(['select_document', 'select_move', 'set_lot', 'set_quantity', 'set_destination', 'select_dest_package'])"
                v-on:found="on_scan"
                :input_placeholder="search_input_placeholder"
            />
            <template v-if="state_is('select_document')">
                <manual-select
                    class="with-progress-bar"
                    :records="state.data.pickings"
                    :options="manual_select_options_for_select_document(true)"
                    :key="make_state_component_key(['reception', 'manual-select-document'])"
                />
                <div class="button-list button-vertical-list full">
                    <v-row align="center">
                        <v-col class="text-center" cols="12">
                            <btn-action @click="state.on_manual_selection">{{ $t("btn.manual_selection.title") }}</btn-action>
                        </v-col>
                    </v-row>
                </div>
                <div class="button-list button-vertical-list full">
                    <v-row align="center">
                        <v-col class="text-center" cols="12">
                            <btn-back />
                        </v-col>
                    </v-row>
                </div>
            </template>
            <template v-if="state_is('manual_selection') && visible_pickings">
                <list-filter
                    v-on:found="on_search"
                    :input_placeholder="filter_input_placeholder"
                />
                <manual-select
                    class="with-progress-bar"
                    :records="visible_pickings"
                    :options="manual_select_options_for_select_document()"
                    :key="make_state_component_key(['reception', 'manual-select-document'])"
                />
                <div class="button-list button-vertical-list full">
                    <v-row align="center">
                        <v-col class="text-center" cols="12">
                            <btn-back />
                        </v-col>
                    </v-row>
                </div>
            </template>
            <template v-if="state_is('select_move')">
                <item-detail-card
                    :record="state.data.picking"
                    :options="operation_options()"
                    :card_color="utils.colors.color_for('screen_step_done')"
                    :key="make_state_component_key(['reception-picking-item-detail', state.data.picking.id])"
                />
                <v-card class="pa-2 mb-2" flat>
                    <v-text-field
                        v-model="move_filter_query"
                        :label="$t('reception.filter_products')"
                        prepend-inner-icon="mdi-magnify"
                        clearable
                        hide-details
                        dense
                        outlined
                    />
                </v-card>
                <manual-select
                    :records="filtered_moves"
                    :options="picking_detail_options_for_select_move()"
                    :key="make_state_component_key(['reception', 'manual-select-move'])"
                 />
                <div class="button-list button-vertical-list full">
                    <v-row align="center">
                        <v-col class="text-center" cols="12">
                            <btn-confirm-dialog
                                @click="state.on_mark_as_done"
                                :title="picking_complete ? $t('reception.confirm_reception.title') : $t('reception.confirm_partial_reception.title')"
                                :message="picking_complete ? $t('reception.confirm_reception.message') : $t('reception.confirm_partial_reception.message')"
                                >{{ $t("reception.select_move.btn.mark_as_done") }}</btn-confirm-dialog>
                        </v-col>
                    </v-row>
                </div>
                <div class="button-list button-vertical-list full">
                    <v-row align="center">
                        <v-col class="text-center" cols="12">
                            <btn-back />
                        </v-col>
                    </v-row>
                </div>
            </template>
            <template v-if="state_is('set_lot')">
                <date-picker-input
                    v-if="line_being_handled.product.use_expiration_date"
                    @dateChange="state.on_date_change"
                />
                <item-detail-card
                    :record="line_being_handled"
                    :options="line_product_detail_options()"
                    :card_color="is_set_lot_possible() ? utils.colors.color_for('screen_step_done') : utils.colors.color_for('screen_step_todo')"
                    :key="make_state_component_key(['reception-product-item-detail-set-lot', state.data.picking.id])"
                />
                <detail-product-image v-if="line_being_handled.product.image" :record="line_being_handled.product" :maxWidth="128"/>
                <div class="button-list button-vertical-list full">
                    <v-row align="center">
                        <v-col class="text-center" cols="12">
                            <btn-action @click="state.on_confirm_lot" :disabled="!is_set_lot_possible()">{{ $t("reception.set_lot.btn.continue") }}</btn-action>
                        </v-col>
                    </v-row>
                    <v-row align="center">
                        <v-col class="text-center" cols="12">
                            <btn-back/>
                        </v-col>
                    </v-row>
                </div>
            </template>
            <template v-if="state_is('set_quantity')">
                <item-detail-card
                    :record="line_being_handled"
                    :options="line_product_detail_options()"
                    :card_color="utils.colors.color_for('screen_step_done')"
                    :key="make_state_component_key(['reception-product-item-detail-set-quantity', state.data.picking.id])"
                />
                <v-card class="pa-2" :color="utils.colors.color_for('screen_step_todo')">
                    <packaging-qty-picker
                        :key="make_state_component_key(['packaging-qty-picker', line_being_handled.id])"
                        v-bind="utils.wms.move_line_qty_picker_props(line_being_handled)"
                        :card_color="utils.colors.color_for('screen_step_todo')"
                    />
                </v-card>
                <detail-product-image v-if="line_being_handled.product.image && !line_being_handled.lot" :record="line_being_handled.product" :maxWidth="128"/>
                <div class="button-list button-vertical-list full">
                    <v-row v-if="show_with_pack_actions" align="center">
                        <v-col class="text-center" cols="12">
                            <btn-confirm-dialog
                                :bypass="!is_over_quantity"
                                :title="$t('reception.confirm_over_reception.title')"
                                :message="$t('reception.confirm_over_reception.message')"
                                @click="state.on_add_to_existing_pack"
                            >
                                {{ $t("reception.set_quantity.btn.existing_pack") }}
                            </btn-confirm-dialog>
                        </v-col>
                    </v-row>
                    <v-row v-if="show_with_pack_actions" align="center">
                        <v-col class="text-center" cols="12">
                            <btn-confirm-dialog
                                :bypass="!is_over_quantity"
                                :title="$t('reception.confirm_over_reception.title')"
                                :message="$t('reception.confirm_over_reception.message')"
                                @click="state.on_create_new_pack"
                            >
                                {{ $t("reception.set_quantity.btn.new_pack") }}
                            </btn-confirm-dialog>
                        </v-col>
                    </v-row>
                    <v-row v-if="show_without_pack_actions" align="center">
                        <v-col class="text-center" cols="12">
                            <btn-confirm-dialog
                                :bypass="!is_over_quantity"
                                :title="$t('reception.confirm_over_reception.title')"
                                :message="$t('reception.confirm_over_reception.message')"
                                @click="state.on_process_without_pack"
                            >
                                {{ $t("reception.set_quantity.btn.no_pack") }}
                            </btn-confirm-dialog>
                        </v-col>
                    </v-row>
                    <div class="button-list button-vertical-list full">
                        <v-row align="center">
                            <v-col class="text-center" cols="12">
                                <btn-back/>
                            </v-col>
                            <v-col class="text-center" cols="12">
                                <cancel-button @cancel="state.on_cancel"/>
                            </v-col>
                        </v-row>
                    </div>
                </div>
            </template>
            <template v-if="state_is('set_destination')">
                <item-detail-card
                    :record="line_being_handled"
                    :options="line_product_detail_options()"
                    :card_color="utils.colors.color_for('screen_step_done')"
                    :key="make_state_component_key(['reception-product-item-detail-set-destination-pack', state.data.picking.id])"
                />
                <item-detail-card
                    :record="line_being_handled"
                    :card_color="utils.colors.color_for('screen_step_todo')"
                    :options="{key_title: 'location_dest.name'}"
                    :key="make_state_component_key(['reception-product-item-detail-set-destination-dest-location', state.data.picking.id])"
                />
                <div class="button-list button-vertical-list full">
                    <v-row align="center">
                        <v-col class="text-center" cols="12">
                            <btn-back/>
                        </v-col>
                    </v-row>
                </div>
            </template>
            <template v-if="state_is('select_dest_package')">
                <item-detail-card
                    v-if="state.data.picking.note"
                    :record="state.data.picking"
                    :options="picking_detail_options_for_select_dest_package()"
                    :card_color="utils.colors.color_for('screen_step_done')"
                    :key="make_state_component_key(['reception-picking-item-detail', state.data.picking.id])"
                />
                <manual-select
                    :records="state.data.packages"
                    :options="manual_select_options_for_select_dest_package()"
                    :key="make_state_component_key(['reception', 'manual-select-dest-package'])"
                />
                <div class="button-list button-vertical-list full">
                    <v-row align="center">
                        <v-col class="text-center" cols="12">
                            <btn-back/>
                        </v-col>
                    </v-row>
                </div>
            </template>
            <template v-if="state_is('confirm_new_package')">
                <div class="button-list button-vertical-list full">
                    <v-row align="center">
                        <v-col class="text-center" cols="12">
                            <btn-action action="todo" @click="state.on_confirm">{{ $t("btn.confirm.title") }}</btn-action>
                        </v-col>
                    </v-row>
                    <v-row align="center">
                        <v-col class="text-center" cols="12">
                            <btn-back />
                        </v-col>
                    </v-row>
                </div>
            </template>
        </Screen>
    `,
    computed: {
        show_with_pack_actions: function () {
            const put_in_pack_restriction = this.state.data.put_in_pack_restriction;
            if (!put_in_pack_restriction) return true;
            return put_in_pack_restriction === "with_package";
        },
        show_without_pack_actions: function () {
            const put_in_pack_restriction = this.state.data.put_in_pack_restriction;
            if (!put_in_pack_restriction) return true;
            return put_in_pack_restriction === "no_package";
        },
        visible_pickings: function () {
            return !_.isEmpty(this.filtered_pickings)
                ? this.filtered_pickings
                : this.state.data.pickings;
        },
        search_input_placeholder_expiry: function () {
            return this.state.display_info.scan_input_placeholder_expiry;
        },
        line_being_handled: function () {
            return this.state.data.selected_move_line[0] || {};
        },
        filtered_moves: function () {
            let moves = _.result(this.state, "data.picking.moves", []);
            if (_.isEmpty(moves)) {
                return [];
            }
            if (this.move_filter_query) {
                const query = this.move_filter_query.toLowerCase();
                moves = moves.filter((move) => {
                    const productName = _.result(
                        move,
                        "product.display_name",
                        ""
                    ).toLowerCase();
                    return productName.includes(query);
                });
            }
            return moves;
        },
        picking_complete: function () {
            const moves = _.result(this.state, "data.picking.moves", []);
            return moves.every((move) => move.progress === 100);
        },
        is_over_quantity: function () {
            if (!this.line_being_handled) return false;
            return this.scan_destination_qty > this.line_being_handled.quantity;
        },
    },
    methods: {
        screen_title: function () {
            if (_.isEmpty(this.current_doc()) || this.state_is("select_document")) {
                return this.menu_item().name;
            }
            const title = this.current_doc().record.name;
            return title;
        },
        current_doc: function () {
            const data = this.state_get_data("select_move");
            if (_.isEmpty(data)) {
                return null;
            }
            return {
                record: data.picking,
                identifier: data.picking.name,
            };
        },
        picking_display_fields: function () {
            return [
                {path: "origin", label: this.$t("reception.transfer.source_document")},
                {path: "partner.name", label: this.$t("reception.transfer.partner")},
                {path: "carrier.name", label: this.$t("transfer.carrier")},
                {
                    path: "scheduled_date",
                    renderer: (rec, field) => {
                        return this.$t("reception.transfer.scheduled_date", {
                            date: this.utils.display.render_field_date(rec, field),
                        });
                    },
                },
            ];
        },
        operation_options: function () {
            return {
                title_action_field: {action_val_path: "name"},
                fields: this.picking_display_fields(),
            };
        },
        select_document_display_fields: function () {
            var fields = this.picking_display_fields();
            fields.push({
                path: "move_line_count",
                label: this.$t("reception.select_document.lines"),
            });
            return fields;
        },
        manual_select_options_for_select_document: function (today_only = false) {
            return {
                group_title_default: today_only
                    ? this.$t("reception.manual_select.pickings_to_process_today")
                    : this.$t("reception.manual_select.pickings_to_process"),
                group_color: this.utils.colors.color_for("screen_step_todo"),
                list_item_extra_component: "picking-list-item-progress-bar",
                showActions: false,
                list_item_options: {
                    key_title: "name",
                    loud_title: true,
                    title_action_field: {
                        action_val_path: "name",
                    },
                    fields: this.select_document_display_fields(),
                },
            };
        },
        _get_lot_expiration_date_klass: function () {
            let klass = "loud";
            const expiryValue = _.result(
                this.line_being_handled,
                "lot.expiration_date"
            );

            if (expiryValue) {
                const expiryDate = new Date(expiryValue);
                const now = new Date();
                if (expiryDate < now) {
                    klass += " red";
                }
            }
            return klass;
        },

        line_product_detail_options: function () {
            return {
                key_title: "product.display_name",
                title_action_field: {
                    action_val_path: function (record, field) {
                        return record.product.barcode
                            ? "product.barcode"
                            : "product.default_code";
                    },
                },
                fields: [
                    {
                        path: "product.supplier_code",
                        label: this.$t("common.vendor_code"),
                    },
                    {
                        path: "product.barcode",
                        label: this.$t("common.barcode"),
                    },
                    {
                        path: "lot.name",
                        label: this.$t("common.lot"),
                        klass: "loud",
                    },
                    {
                        path: "lot.expiration_date",
                        label: this.$t("lot.expiry_date"),
                        klass: this._get_lot_expiration_date_klass(),
                        renderer: (rec, field) => {
                            return this.utils.display.format_date_display(
                                _.result(rec, field.path),
                                {
                                    // Overwrite defaults to only show date and not time
                                    format: {
                                        day: "numeric",
                                        month: "short",
                                        year: "numeric",
                                    },
                                }
                            );
                        },
                    },
                ],
            };
        },
        picking_detail_options_for_select_move: function () {
            const self = this;
            return {
                show_title: true,
                showActions: false,
                is_record_disabled: (rec) =>
                    !this.menu_item().allow_quantity_exceeding_demand &&
                    rec.progress === 100,
                list_item_options: {
                    loud_title: true,
                    title_action_field: {
                        action_val_path: function (record, field) {
                            return record.product.barcode
                                ? "product.barcode"
                                : "product.default_code";
                        },
                    },
                    list_item_klass_maker: this.move_card_color,
                    key_title: "product.display_name",
                    fields: [
                        {
                            path: "product.barcode",
                            label: this.$t("common.barcode"),
                        },
                        {
                            path: "product.default_code",
                            label: this.$t("product.internal_ref"),
                        },
                        {
                            path: "quantity_done",
                            label: this.$t("common.qty_done"),
                            display_no_value: true,
                            render_component: "packaging-qty-picker-display",
                            render_props: (record) => {
                                return self.utils.wms.move_line_qty_picker_props(
                                    record,
                                    {
                                        qtyInit: record.quantity_done,
                                        qtyDone: record.quantity,
                                    }
                                );
                            },
                        },
                    ],
                },
            };
        },
        select_dest_package_display_name_values: function (rec) {
            var values = [];
            if (rec.origin) {
                values.push(rec.origin);
            }
            if (rec.partner.name) {
                values.push(rec.partner.name);
            }
            return values;
        },
        select_dest_package_display_name: function (rec) {
            var values = this.select_dest_package_display_name_values(rec);
            return values.join(" - ");
        },
        picking_detail_options_for_select_dest_package: function () {
            return {
                fields: [
                    {
                        path: "origin",
                        renderer: (rec, field) => {
                            return this.select_dest_package_display_name(rec);
                        },
                    },
                ],
            };
        },
        manual_select_options_for_select_dest_package: function () {
            return {
                group_title_default: this.$t("reception.manual_select.packs_available"),
                group_color: this.utils.colors.color_for("screen_step_todo"),
                list_item_component: "list-item",
                list_item_options: {
                    fields: [
                        {
                            path: "weight",
                            label: this.$t("reception.manual_select.weight"),
                            display_no_value: true,
                        },
                        {
                            path: "move_line_count",
                            label: this.$t(
                                "reception.manual_select.lines_already_in_pack"
                            ),
                            display_no_value: true,
                        },
                        {
                            path: "storage_type.name",
                            label: this.$t("common.package_type"),
                        },
                    ],
                },
            };
        },
        on_search: function (input) {
            this.filtered_pickings = this.state.data.pickings.filter((picking) =>
                this._apply_search_filter(picking, input.text)
            );
        },
        reset_picking_filter: function () {
            this.filtered_pickings = [];
        },
        is_set_lot_possible: function () {
            if (!this.line_being_handled.lot) return false;

            let lot_name = this.line_being_handled.lot.name;
            if (!lot_name) return false;

            return true;
        },
        move_card_color: function (move) {
            if (move.progress >= 100) {
                return "screen_step_done";
            } else {
                return "screen_step_todo";
            }
        },
        _apply_search_filter: function (picking, input) {
            if (_.isEmpty(picking.origin)) {
                return false;
            }
            return picking.origin.includes(input);
        },
        _get_states: function () {
            return reception_states.bind(this)();
        },
    },
    data: function () {
        return {
            usage: "reception",
            initial_state_key: "select_document",
            scan_destination_qty: 0,
            states: this._get_states(),
            filter_input_placeholder: this.$t("reception.find_operation"),
            filtered_pickings: [],
            move_filter_query: "",
        };
    },
};

process_registry.add("reception", Reception);

export default Reception;

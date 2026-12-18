/**
 * Copyright 2020 Camptocamp SA (http://www.camptocamp.com)
 * @author Simone Orsi <simahawk@gmail.com>
 * License AGPL-3.0 or later (http://www.gnu.org/licenses/agpl.html).
 */

import {ItemDetailMixin} from "/shopfloor_mobile_base/static/wms/src/components/detail/detail_mixin.js";

Vue.component("detail-product-image", {
    props: ["record"],
    template: `
        <div v-if="record.image" class="detail-product-image-wrapper my-3 d-flex justify-center">
            <v-img
                :src="record.image"
                max-width="256"
                contain
                class="rounded elevation-1"
            >
                <template #placeholder>
                    <div class="d-flex align-center justify-center fill-height">
                        <v-progress-circular
                            color="grey-lighten-4"
                            indeterminate
                        />
                    </div>
                </template>
            </v-img>
        </div>
    `,
});

// TODO: refactor according to new data from backend and maybe merge w/ `detail-lot`
Vue.component("detail-product", {
    mixins: [ItemDetailMixin],
    methods: {
        product_detail_fields() {
            const fields = [{path: "package_dest.name"}, {path: "lot.name"}];
            return this.opts.full_detail
                ? _.concat(fields, this.full_detail_fields())
                : fields;
        },
        full_detail_fields() {
            return [
                {
                    path: "image",
                    display_no_value: false,
                    render_component: "detail-product-image",
                },
                {path: "lot.name", label: this.$t("common.lot")},
                {path: "expiration_date", label: this.$t("lot.expiry_date")},
                {path: "default_code", label: this.$t("product.internal_ref")},
                {path: "barcode", label: this.$t("product.barcode")},
                {path: "product.supplier_code", label: this.$t("product.supplier_ref")},
            ];
        },
        packaging_detail_fields() {
            return [
                {path: "qty", label: this.$t("common.qty")},
                {path: "height", label: this.$t("common.height")},
                {path: "width", label: this.$t("common.width")},
                {path: "length", label: this.$t("common.length")},
                {path: "weight", label: this.$t("common.weight")},
                {path: "package_type", label: this.$t("common.package_type")},
            ];
        },
        supplier_detail_fields() {
            return [
                {path: "partner", klass: "loud"},
                {path: "product_code", label: this.$t("common.vendor_code")},
                {path: "product_name", label: this.$t("common.vendor_name")},
            ];
        },
        unique_suppliers(suppliers) {
            if (!suppliers) {
                return [];
            }
            return _.uniqBy(suppliers, (supp) =>
                [supp.partner, supp.product_name, supp.product_code].join("|")
            );
        },
        /* eslint-disable no-unused-vars */
        render_packaging(record, field) {
            return [record.name, "(" + record.code + ")", "= " + record.qty].join(" ");
        },
        locations_options() {
            return {
                main: false,
                key_title: "name",
                fields: this.locations_fields(),
                card_klass: "loud-labels",
            };
        },
        locations_fields() {
            return [{path: "quantity", label: this.$t("common.reserved")}];
        },
        available_product_list_options() {
            return {
                main: true,
                key_title: "display_name",
                klass: "loud-labels",
                title_action_field: {
                    action_val_path: "default_code",
                },
                fields: this.available_product_list_fields(),
            };
        },
        available_product_list_fields() {
            return [{path: "qty_available", label: this.$t("common.qty_on_hand")}];
        },
        lot_detail_options() {
            return {
                main: false,
                key_title: "name",
                fields: this.lot_detail_fields(),
                klass: "loud-labels",
            };
        },
        lot_detail_fields() {
            const self = this;
            return [
                {path: "quantity", label: this.$t("common.qty_in_stock")},
                {
                    path: "expiration_date",
                    label: this.$t("lot.expiry_date"),
                    renderer: function (rec, field) {
                        return self.utils.display.render_field_date(rec, field);
                    },
                },
                {
                    path: "removal_date",
                    label: this.$t("lot.removal_date"),
                    renderer: function (rec, field) {
                        return self.utils.display.render_field_date(rec, field);
                    },
                },
            ];
        },
    },
    template: `
<div :class="$options._componentTag">
    <item-detail-card
        v-bind="$props"
        :options="{main: true, fields: product_detail_fields(), key_title: 'display_name'}"
        card_color="info lighten-3"
        />

    <div class="suppliers mb-4" v-if="_.result(record, 'suppliers', []).length">
        <separator-title>{{ $t("product.suppliers") }}</separator-title>
        <item-detail-card
            v-for="supp in unique_suppliers(record.suppliers)"
            :key="'supp' + supp.id"
            :record="supp"
            :options="{no_title: true, fields: supplier_detail_fields()}"
            />
    </div>

    <div class="packaging mb-4" v-if="opts.full_detail && record.packaging">
        <separator-title>{{ $t("product.packaging") }}</separator-title>
        <v-expansion-panels>
            <v-expansion-panel
                v-for="(pack, index) in record.packaging"
                :key="make_component_key(['packaging', pack.id || index])"
            >
                <v-expansion-panel-header class="font-weight-bold">
                    {{ render_packaging(pack) }}
                </v-expansion-panel-header>
                <v-expansion-panel-content>
                    <div
                        v-for="field in packaging_detail_fields()"
                        :key="field.path"
                    >
                        <span>{{ field.label }}: {{ _.get(pack, field.path) }}</span>
                    </div>
                </v-expansion-panel-content>
            </v-expansion-panel>
        </v-expansion-panels>
    </div>

    <div class="locations mb-4" v-if="record.locations">
        <separator-title>{{ $t("common.locations") }}</separator-title>
        <v-expansion-panels v-if="record.locations.length > 0" flat :color="utils.colors.color_for('detail_main_card')">
            <v-expansion-panel v-for="(location, index) in record.locations" :key="make_component_key(['location', index])">
              <v-expansion-panel-header>
                  <item-detail-card
                      v-bind="$props"
                      :record="location"
                      :key="make_component_key(['location', location.id])"
                      :options="locations_options()"
                      :card_color="utils.colors.color_for('detail_main_card')"
                      >
                        <template v-slot:subtitle>
                        {{ location.complete_name }}
                        </template>
                    </item-detail-card>
              </v-expansion-panel-header>
              <v-expansion-panel-content>
                <separator-title v-if="location.lots.length > 0">{{ $t("common.lots") }}</separator-title>
                <item-detail-card
                v-for="(lot, i) in location.lots"
                :record="lot"
                v-bind="$props"
                :key="make_component_key(['lot', lot.id])"
                :options="lot_detail_options()"
                :card_color="utils.colors.color_for('screen_step_todo')"
                />
              </v-expansion-panel-content>

              </v-expansion-panel>
        </v-expansion-panels>
    </div>
</div>
`,
});

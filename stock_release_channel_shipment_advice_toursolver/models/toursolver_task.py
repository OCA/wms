# Copyright 2023 ACSONE SA/NV
# License AGPL-3.0 or later (https://www.gnu.org/licenses/agpl).

from odoo import fields, models


class ToursolverTask(models.Model):

    _inherit = "toursolver.task"

    release_channel_id = fields.Many2one(
        comodel_name="stock.release.channel", string="Release Channel", readonly=True
    )

    def _new_shipment_advice_planner(self, tour):
        planner = super()._new_shipment_advice_planner(tour)
        pickings_to_plan = planner.picking_to_plan_ids
        planner.release_channel_id = self.release_channel_id
        # changing the release channel resets the pickings to plan
        planner.picking_to_plan_ids = pickings_to_plan
        return planner

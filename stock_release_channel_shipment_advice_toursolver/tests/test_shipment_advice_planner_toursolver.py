# Copyright 2023 ACSONE SA/NV
# License AGPL-3.0 or later (https://www.gnu.org/licenses/agpl).

from unittest.mock import patch

from odoo.addons.stock_release_channel.tests.common import ChannelReleaseCase


class TestShipmentAdvicePlannerToursolver(ChannelReleaseCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.resource_1 = cls.env.ref(
            "shipment_advice_planner_toursolver.toursolver_resource_r1_demo"
        )
        cls.resource_2 = cls.env.ref(
            "shipment_advice_planner_toursolver.toursolver_resource_r2_demo"
        )

        (cls.picking + cls.picking2 + cls.picking3).unlink()
        cls.pickings = cls.env["stock.picking"].search(
            [("picking_type_code", "=", "outgoing"), ("partner_id", "!=", False)]
        )
        cls.channel.picking_ids = cls.pickings
        cls.pickings.move_ids.write({"procure_method": "make_to_stock"})
        cls.pickings.action_assign()
        cls.channel.shipment_planning_method = "toursolver"
        cls.channel.delivery_resource_ids = cls.resource_1 | cls.resource_2

    def _patch_api(self, method, **kwargs):
        return patch.object(type(self.env["toursolver.backend"]), method, **kwargs)

    def _tours_result(self, task, resource):
        """Return an ``OptimToursResult`` visiting all the orders of the task
        with the given resource"""
        stops = [
            {"resourceId": resource.resource_id, "stopId": order.id, "stopType": 0}
            for order in task._get_orders()
        ]
        return {
            "status": "OK",
            "taskId": task.task_id,
            "simulationId": "SIMU1",
            "tours": [{"resourceId": resource.resource_id, "plannedOrders": stops}],
        }

    def test_plan_shipment_toursolver(self):
        pickings = self.channel.picking_to_plan_ids
        self.channel.button_plan_shipments()
        self.assertFalse(self.channel.shipment_advice_ids)
        self.assertEqual(len(pickings.toursolver_task_id), 1)
        task = pickings.toursolver_task_id
        self.assertEqual(task.release_channel_id, self.channel)
        with self._patch_api(
            "_api_optimize", return_value={"status": "OK", "taskId": "TASK1"}
        ):
            task.button_send_request()
        self.assertEqual(task.state, "in_progress")
        self.assertFalse(task.toursolver_error_message)
        with self._patch_api(
            "_api_status", return_value={"status": "OK", "optimizeStatus": "TERMINATED"}
        ):
            task.button_check_status()
        self.assertEqual(task.state, "success")
        with self._patch_api(
            "_api_tours_result", return_value=self._tours_result(task, self.resource_2)
        ):
            task.button_fetch_result()
        self.assertEqual(task.state, "done", task.toursolver_error_message)
        shipment = task.shipment_advice_ids
        self.assertEqual(shipment.toursolver_resource_id, self.resource_2)
        # the shipment advice belongs to the release channel and plans its pickings
        self.assertEqual(self.channel.shipment_advice_ids, shipment)
        self.assertEqual(shipment.planned_picking_ids, pickings)

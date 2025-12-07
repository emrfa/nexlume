# Copyright (c) 2024, Me and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document

class AHS(Document):
	def validate(self):
		self.calculate_totals()

	def calculate_totals(self):
		self.total_material_cost = 0
		for item in self.material_details:
			item.amount = item.coefficient * item.rate
			self.total_material_cost += item.amount

		self.total_labor_cost = 0
		for item in self.labor_details:
			item.amount = item.coefficient * item.rate
			self.total_labor_cost += item.amount

		self.total_equipment_cost = 0
		for item in self.equipment_details:
			item.amount = item.coefficient * item.rate
			self.total_equipment_cost += item.amount

		base_cost = self.total_material_cost + self.total_labor_cost + self.total_equipment_cost
		self.overhead_amount = base_cost * (self.overhead_percent / 100.0)
		self.total_cost = base_cost + self.overhead_amount

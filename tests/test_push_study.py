"""The battery-on-top variant must move mass, not invent it."""

import pytest

from tvcsim.push_study import BATTERY_KG, BATTERY_RISE, BATTERY_Z, battery_on_top
from tvcsim.vehicle import load_vehicle


def test_battery_move_matches_a_two_body_sum():
    v = load_vehicle()
    moved, arm = battery_on_top(v)

    # the rest of the vehicle plus a point battery, measured from the old centre of mass
    battery = BATTERY_Z - v.lever_arm
    rest_kg = v.mass - BATTERY_KG
    rest_z = -BATTERY_KG * battery / rest_kg
    rest_inertia = v.inertia_lateral - BATTERY_KG * battery**2 - rest_kg * rest_z**2
    new_battery = battery + BATTERY_RISE
    com = (rest_kg * rest_z + BATTERY_KG * new_battery) / v.mass
    inertia = rest_inertia + rest_kg * (rest_z - com) ** 2 + BATTERY_KG * (new_battery - com) ** 2

    assert moved.mass == v.mass
    assert moved.com_height - v.com_height == pytest.approx(com)
    assert moved.inertia_lateral == pytest.approx(inertia)
    assert arm == pytest.approx(0.3 - com)

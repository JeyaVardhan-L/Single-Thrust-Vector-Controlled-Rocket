"""The vehicle config is complete, labelled, and consistent with the parts list."""

from __future__ import annotations

import pytest

from tvcsim import mass_properties
from tvcsim.feasibility import REQUIRED_TW, task_for
from tvcsim.vehicle import LABELS, load_labelled, load_vehicle


def test_every_parameter_is_labelled_with_a_source():
    for name, entry in load_labelled().items():
        assert entry["label"] in LABELS, name
        assert len(entry["source"]) > 10, name


def test_mass_properties_in_config_match_the_parts_list_script():
    # The config copies the script's output (rounded); a BOM change must be carried into the config.
    v = load_vehicle()
    mp = mass_properties.compute()
    assert not mp.unplaced_items
    assert v.mass == pytest.approx(mass_properties.bom_onboard_mass(), rel=1e-4)
    assert v.mass == pytest.approx(mp.mass, rel=1e-4)
    assert v.com_height == pytest.approx(mp.com_z, abs=1e-4)
    assert v.inertia_lateral == pytest.approx(mp.inertia_lateral, rel=1e-3)
    assert v.inertia_axial == pytest.approx(mp.inertia_axial, rel=1e-3)


def test_feasibility_selects_hover_task():
    v = load_vehicle()
    assert v.thrust_to_weight > REQUIRED_TW
    assert task_for(v).startswith("hover")
    assert task_for(v.with_changes(thrust_max=1.1 * v.weight)).startswith("attitude")

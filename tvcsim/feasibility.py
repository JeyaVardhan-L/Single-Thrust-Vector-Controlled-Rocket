"""Thrust-to-weight check that decides the control task (hover/land or tethered stabilisation)."""

from __future__ import annotations

from tvcsim.vehicle import Vehicle, load_vehicle

# Below this margin a hover controller has too little thrust left to correct a tilt or arrest a descent.
REQUIRED_TW = 1.3


def task_for(v: Vehicle) -> str:
    if v.thrust_to_weight >= REQUIRED_TW:
        return "hover, position hold and soft landing"
    return "attitude stabilisation on a tether or gimballed stand"


def main() -> None:
    v = load_vehicle()
    print(f"mass {v.mass:.3f} kg, weight {v.weight:.2f} N, max thrust {v.thrust_max:.1f} N")
    print(f"thrust-to-weight {v.thrust_to_weight:.2f} (required >= {REQUIRED_TW})")
    print(f"hover throttle {v.hover_thrust / v.thrust_max:.0%} of max thrust")
    print(f"pivot-to-CoM lever arm {v.lever_arm * 1e3:.1f} mm")
    g_hover = v.hover_thrust * v.lever_arm / v.inertia_lateral
    print(f"plant gain at hover T*L/I = {g_hover:.1f} rad/s^2 per rad of gimbal")
    print(f"task: {task_for(v)}")


if __name__ == "__main__":
    main()

"""MuJoCo model of RK-1 built from the vehicle parameters.

The vehicle is one rigid body with its origin at the centre of mass. Mass and inertia are set
explicitly (geoms carry no mass), so the dynamics follow the config exactly. Geoms give contact
(feet, legs, stack) and a picture. Thrust, drag and disturbances are applied as external forces
by tvcsim.sim, not by MuJoCo actuators, so the gimbal and motor models stay in plain Python.
"""

from __future__ import annotations

import numpy as np

from tvcsim.vehicle import Vehicle

# Heights and radii of the revision B CAD (scripts/cad/rk1.mjs), m above the ground plane.
LEG_HINGE = (0.185, 0.274)  # knee radius and height
PLATES = (0.344, 0.374, 0.439, 0.499, 0.570)
STACK = (0.274, 0.570)  # rod bottom and top
MOTOR = (0.219, 0.284)
FOOT_SIZE = 0.010


def _f(v) -> str:
    return " ".join(f"{x:.6g}" for x in np.atleast_1d(v))


def build_mjcf(v: Vehicle, physics_dt: float = 1e-3, integrator: str = "RK4") -> str:
    zc = v.com_height
    pivot = -v.lever_arm
    legs, feet = [], []
    for k in range(4):
        a = np.pi / 4 + k * np.pi / 2
        c, s = np.cos(a), np.sin(a)
        hinge = (LEG_HINGE[0] * c, LEG_HINGE[0] * s, LEG_HINGE[1] - zc)
        foot = (v.foot_radius * c, v.foot_radius * s, FOOT_SIZE - zc)
        legs.append(
            f'<geom name="leg{k}" type="capsule" size="0.004" fromto="{_f(hinge)} {_f(foot)}" material="carbon"/>'
        )
        feet.append(
            f'<geom name="foot{k}" type="sphere" size="{FOOT_SIZE}" pos="{_f(foot)}" '
            f'material="rubber" friction="1.0 0.01 0.001"/>'
        )
    plates = [f'<geom type="box" size="0.048 0.048 0.002" pos="0 0 {p - zc:.4f}" material="plate"/>' for p in PLATES]
    stack_c = 0.5 * (STACK[0] + STACK[1]) - zc
    stack_h = 0.5 * (STACK[1] - STACK[0])
    i_lat, i_ax = v.inertia_lateral, v.inertia_axial
    return f"""
<mujoco model="rk1">
  <compiler angle="radian"/>
  <option timestep="{physics_dt}" integrator="{integrator}" gravity="0 0 -9.81"/>
  <visual>
    <global offwidth="640" offheight="480"/>
    <headlight ambient="0.4 0.4 0.4" diffuse="0.6 0.6 0.6"/>
  </visual>
  <asset>
    <texture name="sky" type="skybox" builtin="gradient" rgb1="0.75 0.85 0.95" rgb2="0.95 0.97 1.0"
             width="64" height="64"/>
    <texture name="grid" type="2d" builtin="checker" rgb1="0.82 0.82 0.80" rgb2="0.72 0.72 0.70"
             width="256" height="256"/>
    <material name="ground" texture="grid" texrepeat="8 8"/>
    <material name="carbon" rgba="0.15 0.15 0.15 1"/>
    <material name="plate" rgba="0.85 0.45 0.15 1"/>
    <material name="rubber" rgba="0.1 0.1 0.1 1"/>
    <material name="motor" rgba="0.55 0.58 0.62 1"/>
    <material name="guard" rgba="0.3 0.45 0.75 0.6"/>
  </asset>
  <worldbody>
    <light pos="0 0 6" dir="0 0 -1" directional="true"/>
    <geom name="ground" type="plane" size="30 30 0.1" material="ground"/>
    <body name="rocket" pos="0 0 {zc:.4f}">
      <freejoint name="root"/>
      <inertial pos="0 0 0" mass="{v.mass:.6g}" diaginertia="{i_lat:.6g} {i_lat:.6g} {i_ax:.6g}"/>
      <site name="com" pos="0 0 0" size="0.006"/>
      <site name="pivot" pos="0 0 {pivot:.4f}" size="0.006"/>
      <geom name="stack" type="box" size="0.05 0.05 {stack_h:.4f}" pos="0 0 {stack_c:.4f}"
            rgba="0.2 0.2 0.2 0.25"/>
      {"".join(plates)}
      {"".join(legs)}
      {"".join(feet)}
      <geom name="motor" type="capsule" size="0.014" fromto="0 0 {MOTOR[0] - zc:.4f} 0 0 {MOTOR[1] - zc:.4f}"
            material="motor" contype="0" conaffinity="0"/>
      <geom name="prop_disc" type="cylinder" size="0.127 0.002" pos="0 0 {MOTOR[0] - 0.04 - zc:.4f}"
            material="guard" contype="0" conaffinity="0"/>
    </body>
  </worldbody>
</mujoco>
"""

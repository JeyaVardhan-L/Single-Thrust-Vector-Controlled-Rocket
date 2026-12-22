"""One closed-loop episode: hover, hold, descend and land, with sensors, estimator and a controller.

Timeline (docs/evaluation.md):
    0 to 5 s   hold the CoM at (0, 0, 1.0) m
    5 s on     the reference descends at 0.25 m/s to 5 cm below the landed CoM height
    ends       at the first ground contact (touchdown), or at 14 s, or on a crash (tilt > 60 deg)

Rates: physics 1 kHz, IMU and estimator 500 Hz, position fix 50 Hz, controller 100 Hz. Every
controller gets the same estimates and the same shared roll damper.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

from tvcsim.control.base import Controller, Reference
from tvcsim.estimator import Estimator, tilt_quat
from tvcsim.scenarios import Case
from tvcsim.sensors import Imu, PositionFix, SensorConfig
from tvcsim.sim import RocketSim, Wind
from tvcsim.vehicle import Vehicle

PHYSICS_DT = 1e-3
HOLD_HEIGHT = 1.0
HOLD_END = 5.0
DESCENT_RATE = 0.25
T_MAX = 14.0
CRASH_TILT = np.radians(60.0)
ROLL_DAMPING = 2.0  # N of differential thrust per rad/s of roll rate, shared by all controllers
PUSH_ARM = 0.3  # push applied this far above the CoM

# Success limits (docs/evaluation.md).
MAX_FLIGHT_TILT = np.radians(30.0)
MAX_TOUCHDOWN_VZ = 0.6
MAX_TOUCHDOWN_VH = 0.4
MAX_TOUCHDOWN_TILT = np.radians(10.0)
MAX_LANDING_ERROR = 0.5


def reference(t: float, landed_height: float) -> Reference:
    if t < HOLD_END:
        return Reference(np.array([0.0, 0.0, HOLD_HEIGHT]), np.zeros(3))
    z_end = landed_height - 0.05
    z = HOLD_HEIGHT - DESCENT_RATE * (t - HOLD_END)
    if z > z_end:
        return Reference(np.array([0.0, 0.0, z]), np.array([0.0, 0.0, -DESCENT_RATE]))
    return Reference(np.array([0.0, 0.0, z_end]), np.zeros(3))


@dataclass
class Trace:
    t: list = field(default_factory=list)
    pos: list = field(default_factory=list)
    tilt: list = field(default_factory=list)
    gimbal_cmd: list = field(default_factory=list)
    thrust_cmd: list = field(default_factory=list)
    ref: list = field(default_factory=list)
    est_tilt: list = field(default_factory=list)

    def arrays(self) -> dict[str, np.ndarray]:
        return {k: np.asarray(v) for k, v in self.__dict__.items()}


@dataclass
class Result:
    scenario: str
    seed: int
    controller: str
    success: bool
    failure: str
    duration: float
    max_tilt_deg: float
    hold_tilt_rms_deg: float
    hold_pos_rms: float
    recovery_time: float
    touchdown_vz: float
    touchdown_vh: float
    touchdown_tilt_deg: float
    landing_error: float
    gimbal_rms_deg: float
    thrust_rms: float
    saturation_frac: float
    trace: Trace | None = None


def _recovery_time(t: np.ndarray, tilt: np.ndarray, pos_err: np.ndarray, t0: float) -> float:
    """Time after t0 until tilt < 3 deg and position error < 0.15 m for the rest of the hold."""
    m = (t >= t0) & (t < HOLD_END)
    if not m.any():
        return float("nan")
    ok = (tilt[m] < np.radians(3.0)) & (pos_err[m] < 0.15)
    if not ok[-1]:
        return float("nan")
    bad = np.where(~ok)[0]
    first_good = 0 if len(bad) == 0 else bad[-1] + 1
    return float(t[m][first_good] - t0)


def run_episode(controller: Controller, case: Case, nominal: Vehicle, record: bool = False) -> Result:
    v_true = case.vehicle
    rng = np.random.default_rng([case.seed, 7])
    wind = Wind(steady=case.wind_steady, gust_std=case.gust_std, gust_time_constant=1.0)
    sim = RocketSim(v_true, physics_dt=PHYSICS_DT, wind=wind, gimbal_offset=case.gimbal_offset, seed=case.seed)
    q0 = tilt_quat(case.tilt0)
    pos0 = np.array([0.0, 0.0, HOLD_HEIGHT])
    sim.reset(pos=pos0, quat=q0, vel=case.vel0, angvel_body=case.rate0, thrust=v_true.hover_thrust)

    scfg = SensorConfig.from_vehicle(v_true, rng, case.noise_scale, case.bias_scale)
    imu, fix = Imu(scfg, rng), PositionFix(scfg, rng)
    est = Estimator(1.0 / scfg.imu_rate, scfg.pos_noise_std[0], scfg.accel_noise_std)
    est.reset(pos=pos0, quat=q0, vel=case.vel0)
    controller.reset()

    imu_every = int(round(1.0 / (scfg.imu_rate * PHYSICS_DT)))
    fix_every = int(round(1.0 / (scfg.pos_rate * PHYSICS_DT)))
    ctrl_every = int(round(1.0 / (nominal.control_rate * PHYSICS_DT)))
    landed_height = nominal.com_height

    log_t, log_tilt, log_perr, log_gim, log_thr, sat = [], [], [], [], [], []
    trace = Trace() if record else None
    gimbal_cmd, thrust_cmd, diff_cmd = np.zeros(2), v_true.hover_thrust, 0.0
    failure, max_tilt = "", 0.0
    touchdown = None
    push_on = np.linalg.norm(case.push_force) > 0
    k = 0
    while True:
        t = k * PHYSICS_DT
        if push_on and abs(t - case.push_time) < 0.5 * PHYSICS_DT:
            torque = np.cross([0.0, 0.0, PUSH_ARM], sim.rotation.T @ case.push_force)
            sim.push(case.push_force, sim.rotation @ torque, case.push_duration)
        if k % imu_every == 0:
            s = imu.sample(sim.angvel_body, sim.rotation, sim.data.qacc[:3].copy())
            est.update_imu(s.gyro, s.accel)
        if k % fix_every == 0:
            est.update_position(fix.sample(sim.pos))
        if k % ctrl_every == 0:
            e = est.estimate()
            ref = reference(t, landed_height)
            cmd = controller.act(e, ref)
            gimbal_cmd = np.asarray(cmd.gimbal, dtype=float)
            thrust_cmd = float(cmd.thrust)
            diff_cmd = -ROLL_DAMPING * e.rate[2]
            tilt_now = sim.tilt
            log_t.append(t)
            log_tilt.append(tilt_now)
            log_perr.append(np.linalg.norm(ref.pos - sim.pos))
            log_gim.append(gimbal_cmd.copy())
            log_thr.append(thrust_cmd)
            at_limit = np.any(np.abs(gimbal_cmd) >= 0.999 * nominal.gimbal_limit)
            sat.append(at_limit or thrust_cmd <= 0.0 or thrust_cmd >= nominal.thrust_max)
            if trace is not None:
                trace.t.append(t)
                trace.pos.append(sim.pos)
                trace.tilt.append(tilt_now)
                trace.gimbal_cmd.append(gimbal_cmd.copy())
                trace.thrust_cmd.append(thrust_cmd)
                trace.ref.append(ref.pos.copy())
                trace.est_tilt.append(np.linalg.norm(e.tilt))

        sim.step(gimbal_cmd, thrust_cmd, diff_cmd)
        k += 1
        tilt = sim.tilt
        max_tilt = max(max_tilt, tilt)
        if sim.data.ncon > 0:
            touchdown = (sim.vel.copy(), tilt, sim.pos.copy(), sim.time)
            if sim.time < HOLD_END:
                failure = "ground contact during hold"
            break
        if tilt > CRASH_TILT:
            failure = "tipped over in flight"
            break
        if sim.time >= T_MAX:
            failure = "no touchdown before time limit"
            break

    t_arr, tilt_arr, perr = np.array(log_t), np.array(log_tilt), np.array(log_perr)
    hold = t_arr < HOLD_END
    gim = np.array(log_gim)
    thr = np.array(log_thr)
    nan = float("nan")
    td_vz = td_vh = td_tilt = land_err = nan
    if touchdown is not None:
        vel, td_tilt_rad, pos, _ = touchdown
        td_vz, td_vh = float(-vel[2]), float(np.linalg.norm(vel[:2]))
        td_tilt, land_err = float(np.degrees(td_tilt_rad)), float(np.linalg.norm(pos[:2]))
        if not failure:
            if max_tilt > MAX_FLIGHT_TILT:
                failure = "tilt over 30 deg in flight"
            elif td_vz > MAX_TOUCHDOWN_VZ:
                failure = "hard touchdown"
            elif td_vh > MAX_TOUCHDOWN_VH:
                failure = "sideways touchdown"
            elif np.radians(td_tilt) > MAX_TOUCHDOWN_TILT:
                failure = "tilted touchdown"
            elif land_err > MAX_LANDING_ERROR:
                failure = "landed off target"
    t0 = case.push_time if np.linalg.norm(case.push_force) > 0 else 0.0
    return Result(
        scenario=case.scenario,
        seed=case.seed,
        controller=controller.name,
        success=failure == "",
        failure=failure,
        duration=float(sim.time),
        max_tilt_deg=float(np.degrees(max_tilt)),
        hold_tilt_rms_deg=float(np.degrees(np.sqrt(np.mean(tilt_arr[hold] ** 2)))) if hold.any() else nan,
        hold_pos_rms=float(np.sqrt(np.mean(perr[hold] ** 2))) if hold.any() else nan,
        recovery_time=_recovery_time(t_arr, tilt_arr, perr, t0),
        touchdown_vz=td_vz,
        touchdown_vh=td_vh,
        touchdown_tilt_deg=td_tilt,
        landing_error=land_err,
        gimbal_rms_deg=float(np.degrees(np.sqrt(np.mean(gim**2)))),
        thrust_rms=float(np.sqrt(np.mean((thr - nominal.hover_thrust) ** 2))),
        saturation_frac=float(np.mean(sat)),
        trace=trace,
    )

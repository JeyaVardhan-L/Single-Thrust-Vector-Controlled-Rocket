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
from tvcsim.estimator import Estimate, Estimator, tilt_quat
from tvcsim.scenarios import Case
from tvcsim.sensors import Imu, PositionFix, SensorConfig
from tvcsim.sim import RocketSim, Wind
from tvcsim.vehicle import Vehicle

PHYSICS_DT = 1e-3
HOLD_HEIGHT = 1.11  # m, CoM height: the feet hang as far above the ground as they did on the shorter vehicle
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


class Flight:
    """One episode, advanced one control period at a time.

    run_episode drives it with a classical controller; tvcsim.rl.env drives it with a policy. Both
    therefore see the same sensors, estimator, rates, roll damper, limits and termination rules.

        f = Flight(case, nominal)
        while not f.done:
            est, ref = f.observe()
            f.apply(command, est)
        result = f.result(name)
    """

    def __init__(self, case: Case, nominal: Vehicle, record: bool = False, make_estimator=Estimator) -> None:
        # make_estimator(imu_dt, pos_noise_std, accel_noise_std) lets the C port (tvcsim.cport) stand in.
        self.case, self.nominal = case, nominal
        v_true = case.vehicle
        rng = np.random.default_rng([case.seed, 7])
        wind = Wind(steady=case.wind_steady, gust_std=case.gust_std, gust_time_constant=1.0)
        self.sim = sim = RocketSim(
            v_true, physics_dt=PHYSICS_DT, wind=wind, gimbal_offset=case.gimbal_offset, seed=case.seed
        )
        q0 = tilt_quat(case.tilt0)
        pos0 = np.array([0.0, 0.0, HOLD_HEIGHT])
        sim.reset(pos=pos0, quat=q0, vel=case.vel0, angvel_body=case.rate0, thrust=v_true.hover_thrust)

        scfg = SensorConfig.from_vehicle(v_true, rng, case.noise_scale, case.bias_scale)
        self.imu, self.fix = Imu(scfg, rng), PositionFix(scfg, rng)
        self.est = make_estimator(1.0 / scfg.imu_rate, scfg.pos_noise_std[0], scfg.accel_noise_std)
        self.est.reset(pos=pos0, quat=q0, vel=case.vel0)

        self.imu_every = int(round(1.0 / (scfg.imu_rate * PHYSICS_DT)))
        self.fix_every = int(round(1.0 / (scfg.pos_rate * PHYSICS_DT)))
        self.ctrl_every = int(round(1.0 / (nominal.control_rate * PHYSICS_DT)))
        self.landed_height = nominal.com_height

        self.log_t, self.log_tilt, self.log_perr, self.log_gim, self.log_thr, self.sat = [], [], [], [], [], []
        self.trace = Trace() if record else None
        self.gimbal_cmd, self.thrust_cmd, self.diff_cmd = np.zeros(2), v_true.hover_thrust, 0.0
        self.failure, self.max_tilt = "", 0.0
        self.touchdown = None
        self.push_on = np.linalg.norm(case.push_force) > 0
        self.done = False
        self.k = 0
        self._ref: Reference | None = None
        self._sense()

    @property
    def t(self) -> float:
        return self.k * PHYSICS_DT

    def _sense(self) -> None:
        """Disturbances and sensor updates due at physics step k, before any control at k."""
        sim, case, k = self.sim, self.case, self.k
        if self.push_on and abs(self.t - case.push_time) < 0.5 * PHYSICS_DT:
            torque = np.cross([0.0, 0.0, PUSH_ARM], sim.rotation.T @ case.push_force)
            sim.push(case.push_force, sim.rotation @ torque, case.push_duration)
        if k % self.imu_every == 0:
            s = self.imu.sample(sim.angvel_body, sim.rotation, sim.data.qacc[:3].copy())
            self.est.update_imu(s.gyro, s.accel)
        if k % self.fix_every == 0:
            self.est.update_position(self.fix.sample(sim.pos))

    def observe(self) -> tuple[Estimate, Reference]:
        """The estimate and reference a controller sees at this control instant."""
        self._ref = reference(self.t, self.landed_height)
        return self.est.estimate(), self._ref

    def apply(self, gimbal: np.ndarray, thrust: float, est: Estimate, diff: float | None = None) -> None:
        """Hold this command for one control period (or until the episode ends).

        diff (roll differential thrust) defaults to the shared roll damper on the estimate; the C
        port passes its own, which its safety supervisor has already gated."""
        sim, nominal = self.sim, self.nominal
        ref = self._ref if self._ref is not None else reference(self.t, self.landed_height)
        self._ref = None
        self.gimbal_cmd = np.asarray(gimbal, dtype=float)
        self.thrust_cmd = float(thrust)
        self.diff_cmd = -ROLL_DAMPING * est.rate[2] if diff is None else float(diff)
        tilt_now = sim.tilt
        self.log_t.append(self.t)
        self.log_tilt.append(tilt_now)
        self.log_perr.append(np.linalg.norm(ref.pos - sim.pos))
        self.log_gim.append(self.gimbal_cmd.copy())
        self.log_thr.append(self.thrust_cmd)
        at_limit = np.any(np.abs(self.gimbal_cmd) >= 0.999 * nominal.gimbal_limit)
        self.sat.append(at_limit or self.thrust_cmd <= 0.0 or self.thrust_cmd >= nominal.thrust_max)
        if self.trace is not None:
            tr = self.trace
            tr.t.append(self.t)
            tr.pos.append(sim.pos)
            tr.tilt.append(tilt_now)
            tr.gimbal_cmd.append(self.gimbal_cmd.copy())
            tr.thrust_cmd.append(self.thrust_cmd)
            tr.ref.append(ref.pos.copy())
            tr.est_tilt.append(np.linalg.norm(est.tilt))
        while True:
            sim.step(self.gimbal_cmd, self.thrust_cmd, self.diff_cmd)
            self.k += 1
            tilt = sim.tilt
            self.max_tilt = max(self.max_tilt, tilt)
            if sim.data.ncon > 0:
                self.touchdown = (sim.vel.copy(), tilt, sim.pos.copy(), sim.time)
                if sim.time < HOLD_END:
                    self.failure = "ground contact during hold"
                self.done = True
            elif tilt > CRASH_TILT:
                self.failure = "tipped over in flight"
                self.done = True
            elif sim.time >= T_MAX:
                self.failure = "no touchdown before time limit"
                self.done = True
            if self.done:
                return
            self._sense()
            if self.k % self.ctrl_every == 0:
                return

    def result(self, controller_name: str) -> Result:
        case, sim, nominal = self.case, self.sim, self.nominal
        failure, max_tilt = self.failure, self.max_tilt
        t_arr, tilt_arr, perr = np.array(self.log_t), np.array(self.log_tilt), np.array(self.log_perr)
        hold = t_arr < HOLD_END
        gim = np.array(self.log_gim)
        thr = np.array(self.log_thr)
        nan = float("nan")
        td_vz = td_vh = td_tilt = land_err = nan
        if self.touchdown is not None:
            vel, td_tilt_rad, pos, _ = self.touchdown
            td_vz, td_vh = float(-vel[2]), float(np.linalg.norm(vel[:2]))
            td_tilt, land_err = float(np.degrees(td_tilt_rad)), float(np.linalg.norm(pos[:2]))
            if not failure:
                failure = touchdown_failure(max_tilt, td_vz, td_vh, np.radians(td_tilt), land_err)
        t0 = case.push_time if self.push_on else 0.0
        return Result(
            scenario=case.scenario,
            seed=case.seed,
            controller=controller_name,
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
            saturation_frac=float(np.mean(self.sat)),
            trace=self.trace,
        )


def touchdown_failure(max_tilt: float, vz: float, vh: float, tilt: float, landing_error: float) -> str:
    """First failed landing condition (docs/evaluation.md), or "" for a good landing. Angles in rad."""
    if max_tilt > MAX_FLIGHT_TILT:
        return "tilt over 30 deg in flight"
    if vz > MAX_TOUCHDOWN_VZ:
        return "hard touchdown"
    if vh > MAX_TOUCHDOWN_VH:
        return "sideways touchdown"
    if tilt > MAX_TOUCHDOWN_TILT:
        return "tilted touchdown"
    if landing_error > MAX_LANDING_ERROR:
        return "landed off target"
    return ""


def run_episode(controller: Controller, case: Case, nominal: Vehicle, record: bool = False) -> Result:
    controller.reset()
    flight = Flight(case, nominal, record)
    while not flight.done:
        est, ref = flight.observe()
        cmd = controller.act(est, ref)
        flight.apply(cmd.gimbal, cmd.thrust, est)
    return flight.result(controller.name)

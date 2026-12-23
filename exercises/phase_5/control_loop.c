/* Phase 5 exercises: the C control loop.
 *
 * Fill in each function, then run `uv run pytest exercises/phase_5`. The test compiles this file
 * with the same warnings as the flight code (-std=c99 -Wall -Wextra -Wpedantic -Werror) and checks
 * it against the reference in firmware/lib/tvc_c. Background in docs/learn/phase-5.md.
 *
 * Rules, as in the flight code: single precision (write 0.5f, not 0.5), no malloc, no recursion.
 */
#include <math.h>

/* 1. Gyro integration. q is body-to-world (w, x, y, z), w the body rate (rad/s).
 *    q <- q + q * (0, w dt / 2), then divide q by its norm. */
void ex_quat_step(float q[4], const float w[3], float dt) {
  (void)q;
  (void)w;
  (void)dt;
}

/* 2. Kalman prediction for one world axis. State x = (position, velocity, acceleration bias),
 *    a = measured acceleration on this axis (m/s^2, gravity already removed).
 *      F = [[1, dt, -dt^2/2], [0, 1, -dt], [0, 0, 1]],  B = (dt^2/2, dt, 0)
 *      x <- F x + B a
 *      P <- F P F^T + diag(0, q_acc, q_bias) */
void ex_kf_predict(float x[3], float p[3][3], float a, float dt, float q_acc, float q_bias) {
  (void)x;
  (void)p;
  (void)a;
  (void)dt;
  (void)q_acc;
  (void)q_bias;
}

/* 3. One axis of the two inner loops (tvcsim/control/pid.py steps 2 and 3).
 *      rate_cmd = clamp(att_kp (tilt_cmd - tilt), +-max_rate)
 *      e        = rate_cmd - rate
 *      alpha    = rate_kp e + *rate_i
 *      unsat    = -alpha inertia / (thrust lever_arm)
 *      gimbal   = clamp(unsat, +-gimbal_limit)
 *    Then conditional integration: unless the gimbal is saturated (gimbal != unsat) AND
 *    sign(-e) == sign(unsat), do *rate_i <- clamp(*rate_i + rate_ki e dt, +-rate_i_max).
 *    sign(0) is 0. Return the gimbal angle. */
typedef struct {
  float att_kp, rate_kp, rate_ki, max_rate, rate_i_max, inertia, lever_arm, gimbal_limit, dt;
} ex_gains;

float ex_axis_step(float *rate_i, const ex_gains *g, float tilt_cmd, float tilt, float rate, float thrust) {
  (void)rate_i;
  (void)g;
  (void)tilt_cmd;
  (void)tilt;
  (void)rate;
  (void)thrust;
  return 0.f;
}

/* 4. The supervisor's mode change (firmware/lib/tvc_c/tvc_safety.h), without the timers.
 *    Modes: 0 SAFE, 1 ARMED, 2 FLIGHT, 3 ABORT.
 *    - arm_switch off: SAFE, from any mode (it is the kill switch).
 *    - SAFE   -> ARMED  when arm_ok (all arming conditions met and held).
 *    - ARMED  -> SAFE   if the pin is inserted; else ABORT if faults; else FLIGHT if launch.
 *    - FLIGHT -> ABORT  if faults; else ARMED if launch is off.
 *    - ABORT stays ABORT. Any other mode value goes to ABORT. */
int ex_next_mode(int mode, int arm_switch, int rbf_inserted, int launch, int faults, int arm_ok) {
  (void)mode;
  (void)arm_switch;
  (void)rbf_inserted;
  (void)launch;
  (void)faults;
  (void)arm_ok;
  return 0;
}

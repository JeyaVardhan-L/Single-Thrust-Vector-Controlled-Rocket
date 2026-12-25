/* RK-1 flight controller in plain C99: state estimator, cascaded PID and roll damper.
 *
 * A port of tvcsim/estimator.py, tvcsim/control/pid.py and the roll damper in tvcsim/episode.py,
 * the controller chosen in docs/controller-choice.md. tests/test_cport.py checks it against the
 * Python version step by step and in closed loop with the simulator.
 *
 * Rules for this code: no dynamic memory, no recursion, single precision, fixed periods. Every
 * function runs in bounded time (no loops that depend on data). All state lives in one tvc_ctrl
 * struct the caller owns, so the flight software can allocate it statically.
 *
 * Frames and units are the simulator's (docs/conventions.md): SI units, world z up, body z along
 * the nose. The board glue converts the IMU's own axes into this frame before calling in.
 *
 * Rates: tvc_imu at the IMU rate (500 Hz), tvc_fix whenever a position fix arrives (20 Hz),
 * tvc_control at the control rate (100 Hz), after the IMU and fix updates due at that instant.
 */
#ifndef TVC_CTRL_H
#define TVC_CTRL_H

#include <stddef.h>

#ifdef __cplusplus
extern "C" {
#endif

typedef struct {
  /* vehicle (nominal; the controller never knows the true one) */
  float mass, inertia_lateral, lever_arm, thrust_max, thrust_time_constant, gimbal_limit;
  /* rates */
  float imu_dt, control_dt;
  /* estimator */
  float pos_noise_std, accel_noise_std, k_tilt, ki_bias, bias_walk, fix_delay;
  /* PID gains and limits */
  float pos_kp, pos_ki, pos_kd, alt_kp, alt_ki, alt_kd, att_kp, rate_kp, rate_ki;
  float max_tilt, max_rate, pos_i_max, alt_i_max, rate_i_max;
  /* shared roll damper, N of differential thrust per rad/s of roll rate */
  float roll_damping;
} tvc_config;

/* States kept for delayed position fixes, one every 10 ms: enough for 150 ms of delay. */
#define TVC_HISTORY 16

typedef struct {
  float q[4];          /* body-to-world quaternion (w, x, y, z) */
  float gyro_bias[3];  /* rad/s */
  float rate[3];       /* bias-corrected body rate, rad/s */
  float x[3][3];       /* per world axis: position, velocity, acceleration bias */
  float p[3][3][3];    /* per world axis: covariance */
  float r_pos, q_acc, q_bias;
  float hist[TVC_HISTORY][3][2]; /* ring of past position and velocity */
  int head, lag, every, samples;
} tvc_est;

typedef struct {
  float pos_i[2], alt_i, rate_i[2], thrust_model;
  float thrust_alpha; /* 1 - exp(-dt / tau), computed once */
} tvc_pid;

typedef struct {
  tvc_config c;
  tvc_est est;
  tvc_pid pid;
} tvc_ctrl;

typedef struct {
  float gimbal[2]; /* rad, about body x and y */
  float thrust;    /* N, total of the coaxial pair */
  float diff;      /* N, upper minus lower motor (roll) */
} tvc_cmd;

/* Copy the config, then reset (same as tvc_reset at the origin, level, at rest). */
void tvc_init(tvc_ctrl *s, const tvc_config *c);
void tvc_reset(tvc_ctrl *s, const float pos[3], const float quat[4], const float vel[3]);
/* Clear the PID integrators and thrust model only, keeping the estimate (on entry to flight). */
void tvc_reset_pid(tvc_ctrl *s);

void tvc_imu(tvc_ctrl *s, const float gyro[3], const float accel[3]);
void tvc_fix(tvc_ctrl *s, const float pos[3]);
/* Reference position and velocity (world). Writes the command and returns nothing: it cannot fail. */
void tvc_control(tvc_ctrl *s, const float ref_pos[3], const float ref_vel[3], tvc_cmd *out);
/* Tethered mode, for the bench and for flights with no position fix: the tilt and rate loops only,
 * holding tilt_cmd (rad, about body x and y, clamped to max_tilt) at an operator-set thrust (N).
 * The position, velocity and altitude estimates are not used. */
void tvc_control_attitude(tvc_ctrl *s, const float tilt_cmd[2], float thrust, tvc_cmd *out);

/* Estimator outputs, for logging and for the safety supervisor. */
void tvc_tilt(const tvc_ctrl *s, float tilt[2]); /* about body x and y, rad */
float tvc_tilt_angle(const tvc_ctrl *s);         /* angle between body z and world z, rad */

/* sizeof(tvc_ctrl), for bindings that allocate it from outside C. */
size_t tvc_ctrl_size(void);

#ifdef __cplusplus
}
#endif
#endif

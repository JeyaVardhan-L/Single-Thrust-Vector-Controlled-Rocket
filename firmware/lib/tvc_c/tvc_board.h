/* RK-1 board glue in plain C99: sensor axes in, actuator pulses out. No hardware access here; the
 * Teensy program (firmware/rk1-c) reads the pins and calls these, so every mapping is host-tested.
 *
 * Frames (docs/conventions.md). The IMU is mounted with its axes on the firmware's FRD body frame:
 * x along the nose. The controller uses the simulator's body frame: z along the nose. The mapping
 * is the cyclic permutation sim = (frd_y, frd_z, frd_x), which keeps the frame right-handed.
 *
 * Every number in tvc_board_default_config is a starting value to replace at the bench:
 * servo centre, direction and scale in the Gate A sign test (docs/phase2-rocket/05-gimbal-design.md),
 * and the thrust curve on the thrust stand (Gate B, docs/phase2-rocket/07-test-stand-procedure.md).
 */
#ifndef TVC_BOARD_H
#define TVC_BOARD_H

#include "tvc_ctrl.h"

#ifdef __cplusplus
extern "C" {
#endif

#define TVC_THRUST_POINTS 11

typedef struct {
  float center_us, us_per_servo_deg, trim_deg, min_us, max_us; /* servo */
  float gear_ratio;   /* servo angle per gimbal angle */
  float sign;         /* +1 or -1, from the Gate A sign test */
  int axis;           /* 0: gimbal about body x, 1: about body y (simulator frame) */
} tvc_servo_map;

typedef struct {
  tvc_servo_map servo[2];
  float gimbal_limit; /* rad */
  /* Thrust of ONE motor (N) at throttle 0, 0.1, ..., 1.0. Must increase; replaced by Gate B data. */
  float thrust_curve[TVC_THRUST_POINTS];
  float esc_min_us, esc_max_us; /* ESC pulse at throttle 0 and 1 */
} tvc_board_config;

void tvc_board_default_config(tvc_board_config *b, float gimbal_limit, float thrust_max);

/* IMU sample in the sensor's FRD axes (rad/s, g) to the controller's frame (rad/s, m/s^2). */
void tvc_imu_frd_to_sim(const float gyro_frd[3], const float accel_frd_g[3], float gyro[3], float accel[3]);

/* Servo pulses (us) for a gimbal command (rad). Clamped to the gimbal limit, then to the servo's range. */
void tvc_gimbal_to_us(const tvc_board_config *b, const float gimbal[2], float us[2]);

/* Total thrust and differential (N) to the two ESC pulses (us): upper = (T + dT) / 2, lower =
 * (T - dT) / 2, each inverted through the thrust curve. Zero thrust gives exactly esc_min_us. */
void tvc_thrust_to_us(const tvc_board_config *b, float thrust, float diff, float us[2]);

/* Attitude at rest from the mean accelerometer reading (controller frame): the shortest rotation
 * taking the measured up direction onto world z, so yaw is zero. For tvc_reset at boot. */
void tvc_quat_from_accel(const float accel[3], float quat[4]);

#ifdef __cplusplus
}
#endif
#endif

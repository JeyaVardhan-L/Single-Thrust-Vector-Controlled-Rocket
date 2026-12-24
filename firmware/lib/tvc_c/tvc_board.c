/* See tvc_board.h. */
#include "tvc_board.h"

#include <math.h>
#include <string.h>

#define RAD2DEG 57.29577951f
#define G0 9.80665f /* the IMU reports acceleration in units of standard gravity */

static float clampf(float v, float lo, float hi) { return v < lo ? lo : (v > hi ? hi : v); }

/* Defaults:
 *  - servo: 1500 us centre, 10 us per servo degree, 900 to 2100 us, 2.3:1 linkage: firmware/lib/tvc_core/mixers.h.
 *  - axis order and sign +1: assumed, to be set by the Gate A sign test.
 *  - thrust curve: assumed. Static thrust goes roughly with the square of prop speed, and prop speed
 *    roughly with throttle, so T(u) = (thrust_max / 2) u^2 per motor. Replace with Gate B data.
 *  - ESC 1000 to 2000 us: firmware/rocket/src/main.cpp escWrite. */
void tvc_board_default_config(tvc_board_config *b, float gimbal_limit, float thrust_max) {
  int i;
  memset(b, 0, sizeof *b);
  for (i = 0; i < 2; ++i) {
    b->servo[i].center_us = 1500.f;
    b->servo[i].us_per_servo_deg = 10.f;
    b->servo[i].trim_deg = 0.f;
    b->servo[i].min_us = 900.f;
    b->servo[i].max_us = 2100.f;
    b->servo[i].gear_ratio = 2.3f;
    b->servo[i].sign = 1.f;
    b->servo[i].axis = i;
  }
  b->gimbal_limit = gimbal_limit;
  for (i = 0; i < TVC_THRUST_POINTS; ++i) {
    const float u = (float)i / (float)(TVC_THRUST_POINTS - 1);
    b->thrust_curve[i] = 0.5f * thrust_max * u * u;
  }
  b->esc_min_us = 1000.f;
  b->esc_max_us = 2000.f;
}

void tvc_imu_frd_to_sim(const float gyro_frd[3], const float accel_frd_g[3], float gyro[3], float accel[3]) {
  gyro[0] = gyro_frd[1];
  gyro[1] = gyro_frd[2];
  gyro[2] = gyro_frd[0];
  accel[0] = accel_frd_g[1] * G0;
  accel[1] = accel_frd_g[2] * G0;
  accel[2] = accel_frd_g[0] * G0;
}

void tvc_gimbal_to_us(const tvc_board_config *b, const float gimbal[2], float us[2]) {
  int i;
  for (i = 0; i < 2; ++i) {
    const tvc_servo_map *m = &b->servo[i];
    const int ax = m->axis == 1 ? 1 : 0;
    const float g_deg = clampf(gimbal[ax], -b->gimbal_limit, b->gimbal_limit) * RAD2DEG;
    const float servo_deg = m->sign * m->gear_ratio * g_deg;
    us[i] = clampf(m->center_us + (servo_deg + m->trim_deg) * m->us_per_servo_deg, m->min_us, m->max_us);
  }
}

/* Throttle (0..1) giving thrust t of one motor, by linear interpolation of the curve. */
static float throttle_for(const tvc_board_config *b, float t) {
  const float *c = b->thrust_curve;
  int i;
  if (!(t > c[0])) return 0.f; /* also catches NaN */
  for (i = 1; i < TVC_THRUST_POINTS; ++i) {
    if (t <= c[i]) {
      const float f = (t - c[i - 1]) / (c[i] - c[i - 1]);
      return ((float)(i - 1) + f) / (float)(TVC_THRUST_POINTS - 1);
    }
  }
  return 1.f;
}

void tvc_thrust_to_us(const tvc_board_config *b, float thrust, float diff, float us[2]) {
  const float per[2] = {0.5f * (thrust + diff), 0.5f * (thrust - diff)};
  int i;
  for (i = 0; i < 2; ++i) us[i] = b->esc_min_us + throttle_for(b, per[i]) * (b->esc_max_us - b->esc_min_us);
}

void tvc_quat_from_accel(const float accel[3], float quat[4]) {
  const float n = sqrtf(accel[0] * accel[0] + accel[1] * accel[1] + accel[2] * accel[2]);
  float u[3], m;
  if (!(n > 0.f)) {
    quat[0] = 1.f;
    quat[1] = quat[2] = quat[3] = 0.f;
    return;
  }
  u[0] = accel[0] / n;
  u[1] = accel[1] / n;
  u[2] = accel[2] / n;
  /* q = (1 + u.z, u x z) normalised; undefined only for a vehicle upside down (u_z = -1). */
  quat[0] = 1.f + u[2];
  quat[1] = u[1];
  quat[2] = -u[0];
  quat[3] = 0.f;
  m = sqrtf(quat[0] * quat[0] + quat[1] * quat[1] + quat[2] * quat[2]);
  if (!(m > 1e-6f)) {
    quat[0] = 1.f;
    quat[1] = quat[2] = 0.f;
    return;
  }
  quat[0] /= m;
  quat[1] /= m;
  quat[2] /= m;
}

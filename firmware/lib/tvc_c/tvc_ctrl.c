/* See tvc_ctrl.h. Each block names the Python function it ports, so the two can be read side by side. */
#include "tvc_ctrl.h"

#include <math.h>
#include <string.h>

#define TVC_G 9.81f
#define TVC_HISTORY_STEP 0.01f /* s, estimator.HISTORY_STEP */

static float clampf(float v, float lo, float hi) { return v < lo ? lo : (v > hi ? hi : v); }
static float signf(float v) { return (float)((v > 0.f) - (v < 0.f)); }

/* estimator.quat_to_rot */
static void quat_to_rot(const float q[4], float r[3][3]) {
  const float w = q[0], x = q[1], y = q[2], z = q[3];
  r[0][0] = 1.f - 2.f * (y * y + z * z);
  r[0][1] = 2.f * (x * y - w * z);
  r[0][2] = 2.f * (x * z + w * y);
  r[1][0] = 2.f * (x * y + w * z);
  r[1][1] = 1.f - 2.f * (x * x + z * z);
  r[1][2] = 2.f * (y * z - w * x);
  r[2][0] = 2.f * (x * z - w * y);
  r[2][1] = 2.f * (y * z + w * x);
  r[2][2] = 1.f - 2.f * (x * x + y * y);
}

size_t tvc_ctrl_size(void) { return sizeof(tvc_ctrl); }

void tvc_init(tvc_ctrl *s, const tvc_config *c) {
  static const float zero3[3] = {0.f, 0.f, 0.f};
  static const float level[4] = {1.f, 0.f, 0.f, 0.f};
  memset(s, 0, sizeof *s);
  s->c = *c;
  s->est.r_pos = c->pos_noise_std * c->pos_noise_std;
  s->est.q_acc = c->accel_noise_std * c->accel_noise_std * c->imu_dt;
  s->est.q_bias = c->bias_walk * c->bias_walk * c->imu_dt;
  s->est.every = (int)(TVC_HISTORY_STEP / c->imu_dt + 0.5f);
  if (s->est.every < 1) s->est.every = 1;
  s->est.lag = (int)(c->fix_delay / ((float)s->est.every * c->imu_dt) + 0.5f);
  if (s->est.lag > TVC_HISTORY - 1) s->est.lag = TVC_HISTORY - 1;
  s->pid.thrust_alpha = 1.f - expf(-c->control_dt / c->thrust_time_constant);
  tvc_reset(s, zero3, level, zero3);
}

/* Estimator.reset and CascadedPid.reset */
void tvc_reset(tvc_ctrl *s, const float pos[3], const float quat[4], const float vel[3]) {
  tvc_est *e = &s->est;
  int i, j, k;
  for (i = 0; i < 4; ++i) e->q[i] = quat[i];
  for (i = 0; i < 3; ++i) {
    e->gyro_bias[i] = 0.f;
    e->rate[i] = 0.f;
    e->x[i][0] = pos[i];
    e->x[i][1] = vel[i];
    e->x[i][2] = 0.f;
    for (j = 0; j < 3; ++j)
      for (k = 0; k < 3; ++k) e->p[i][j][k] = 0.f;
    e->p[i][0][0] = 1e-4f;
    e->p[i][1][1] = 1e-4f;
    e->p[i][2][2] = 1e-2f;
  }
  for (j = 0; j < TVC_HISTORY; ++j)
    for (i = 0; i < 3; ++i) {
      e->hist[j][i][0] = pos[i];
      e->hist[j][i][1] = vel[i];
    }
  e->head = 0;
  e->samples = 0;
  tvc_reset_pid(s);
}

void tvc_reset_pid(tvc_ctrl *s) {
  s->pid.pos_i[0] = s->pid.pos_i[1] = 0.f;
  s->pid.rate_i[0] = s->pid.rate_i[1] = 0.f;
  s->pid.alt_i = 0.f;
  s->pid.thrust_model = s->c.mass * TVC_G;
}

/* Estimator.update_imu */
void tvc_imu(tvc_ctrl *s, const float gyro[3], const float accel[3]) {
  tvc_est *e = &s->est;
  const float dt = s->c.imu_dt;
  float r[3][3], cw[3], cb[3], w[3], aw[3], q[4], n;
  int i, j, k;

  /* Tilt error implied by the horizontal acceleration bias, as a world-frame correction rate. */
  quat_to_rot(e->q, r);
  cw[0] = -s->c.k_tilt * (-e->x[1][2] / TVC_G);
  cw[1] = -s->c.k_tilt * (e->x[0][2] / TVC_G);
  cw[2] = 0.f;
  for (i = 0; i < 3; ++i) cb[i] = r[0][i] * cw[0] + r[1][i] * cw[1] + r[2][i] * cw[2];
  for (i = 0; i < 3; ++i) {
    e->gyro_bias[i] -= s->c.ki_bias * cb[i] * dt;
    e->rate[i] = gyro[i] - e->gyro_bias[i];
    w[i] = 0.5f * (e->rate[i] + cb[i]) * dt;
  }
  /* q <- q + q * (0, w dt / 2), then renormalise */
  q[0] = e->q[0] - e->q[1] * w[0] - e->q[2] * w[1] - e->q[3] * w[2];
  q[1] = e->q[1] + e->q[0] * w[0] + e->q[2] * w[2] - e->q[3] * w[1];
  q[2] = e->q[2] + e->q[0] * w[1] - e->q[1] * w[2] + e->q[3] * w[0];
  q[3] = e->q[3] + e->q[0] * w[2] + e->q[1] * w[1] - e->q[2] * w[0];
  n = sqrtf(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]);
  for (i = 0; i < 4; ++i) e->q[i] = q[i] / n;

  quat_to_rot(e->q, r);
  for (i = 0; i < 3; ++i) aw[i] = r[i][0] * accel[0] + r[i][1] * accel[1] + r[i][2] * accel[2];
  aw[2] -= TVC_G;

  /* Per-axis Kalman prediction, F = [[1, dt, -dt^2/2], [0, 1, -dt], [0, 0, 1]], B = (dt^2/2, dt, 0). */
  {
    const float f[3][3] = {{1.f, dt, -0.5f * dt * dt}, {0.f, 1.f, -dt}, {0.f, 0.f, 1.f}};
    const float bu[3] = {0.5f * dt * dt, dt, 0.f};
    for (i = 0; i < 3; ++i) {
      float xn[3], fp[3][3];
      int a;
      for (j = 0; j < 3; ++j) {
        xn[j] = bu[j] * aw[i];
        for (k = 0; k < 3; ++k) xn[j] += f[j][k] * e->x[i][k];
      }
      for (j = 0; j < 3; ++j) e->x[i][j] = xn[j];
      for (j = 0; j < 3; ++j)
        for (k = 0; k < 3; ++k) {
          fp[j][k] = 0.f;
          for (a = 0; a < 3; ++a) fp[j][k] += f[j][a] * e->p[i][a][k];
        }
      for (j = 0; j < 3; ++j)
        for (k = 0; k < 3; ++k) {
          float v = 0.f;
          for (a = 0; a < 3; ++a) v += fp[j][a] * f[k][a];
          e->p[i][j][k] = v;
        }
      e->p[i][1][1] += e->q_acc;
      e->p[i][2][2] += e->q_bias;
    }
  }
  if (e->samples == 0) {
    e->head = (e->head + 1) % TVC_HISTORY;
    for (i = 0; i < 3; ++i) {
      e->hist[e->head][i][0] = e->x[i][0];
      e->hist[e->head][i][1] = e->x[i][1];
    }
  }
  e->samples = (e->samples + 1) % e->every;
}

/* Estimator.update_position: H = (1, 0, 0) on each axis. */
void tvc_fix(tvc_ctrl *s, const float pos[3]) {
  tvc_est *e = &s->est;
  const int then = (e->head - e->lag + TVC_HISTORY) % TVC_HISTORY;
  float step[3][2];
  int i, j, k;
  for (i = 0; i < 3; ++i) {
    float g[3], row0[3];
    const float sv = e->p[i][0][0] + e->r_pos;
    const float innov = pos[i] - e->hist[then][i][0]; /* against the state when the fix was taken */
    for (j = 0; j < 3; ++j) {
      g[j] = e->p[i][j][0] / sv;
      row0[j] = e->p[i][0][j];
    }
    for (j = 0; j < 3; ++j) e->x[i][j] += g[j] * innov;
    step[i][0] = g[0] * innov;
    step[i][1] = g[1] * innov;
    for (j = 0; j < 3; ++j)
      for (k = 0; k < 3; ++k) e->p[i][j][k] -= g[j] * row0[k];
  }
  /* Carry the correction into the stored states, so the next fix does not apply it again. */
  for (j = 0; j <= e->lag; ++j) {
    const int slot = (e->head - j + TVC_HISTORY) % TVC_HISTORY;
    const float age = (float)(j * e->every) * s->c.imu_dt;
    for (i = 0; i < 3; ++i) {
      e->hist[slot][i][0] += step[i][0] - step[i][1] * age;
      e->hist[slot][i][1] += step[i][1];
    }
  }
}

/* estimator.tilt_angles */
void tvc_tilt(const tvc_ctrl *s, float tilt[2]) {
  float r[3][3];
  quat_to_rot(s->est.q, r);
  tilt[0] = atan2f(r[2][1], r[2][2]);
  tilt[1] = -atan2f(r[2][0], r[2][2]);
}

float tvc_tilt_angle(const tvc_ctrl *s) {
  float r[3][3];
  quat_to_rot(s->est.q, r);
  return acosf(clampf(r[2][2], -1.f, 1.f));
}

/* Tilt loop, then rate loop to angular acceleration to gimbal angle (gain scheduled on thrust).
 * The inner two loops of CascadedPid.act; shared by the full cascade and the tethered mode. */
static void attitude_loops(tvc_ctrl *s, const float tilt_cmd[2], tvc_cmd *out) {
  const tvc_config *c = &s->c;
  const tvc_est *e = &s->est;
  tvc_pid *p = &s->pid;
  const float hover = c->mass * TVC_G;
  const float t_gain = p->thrust_model > 0.3f * hover ? p->thrust_model : 0.3f * hover;
  float tilt[2];
  int i;
  tvc_tilt(s, tilt);
  for (i = 0; i < 2; ++i) {
    const float rate_cmd = clampf(c->att_kp * (tilt_cmd[i] - tilt[i]), -c->max_rate, c->max_rate);
    const float e_rate = rate_cmd - e->rate[i];
    const float alpha = c->rate_kp * e_rate + p->rate_i[i];
    const float unsat = -alpha * c->inertia_lateral / (t_gain * c->lever_arm);
    const float gim = clampf(unsat, -c->gimbal_limit, c->gimbal_limit);
    /* Conditional integration: hold the integrator while saturated in the direction it would grow. */
    if (!(gim != unsat && signf(-e_rate) == signf(unsat)))
      p->rate_i[i] = clampf(p->rate_i[i] + c->rate_ki * e_rate * c->control_dt, -c->rate_i_max, c->rate_i_max);
    out->gimbal[i] = gim;
  }
  out->diff = -c->roll_damping * e->rate[2];
}

/* The controller's own model of the motor lag, used only to schedule the gimbal gain. */
static void thrust_model(tvc_ctrl *s, float thrust) {
  s->pid.thrust_model += s->pid.thrust_alpha * (thrust - s->pid.thrust_model);
}

/* CascadedPid.act, then the roll damper of tvcsim.episode.Flight.apply */
void tvc_control(tvc_ctrl *s, const float ref_pos[3], const float ref_vel[3], tvc_cmd *out) {
  const tvc_config *c = &s->c;
  const tvc_est *e = &s->est;
  tvc_pid *p = &s->pid;
  const float dt = c->control_dt;
  float r[3][3], aw[2], ah[2], tc[2];
  float yaw, cy, sy, norm, e_z, a_z, cos_tilt, thrust_unsat, thrust;
  int i;

  quat_to_rot(e->q, r);
  yaw = atan2f(r[1][0], r[0][0]);

  /* Position loop (world), rotated into the heading frame, to a tilt command. */
  for (i = 0; i < 2; ++i)
    aw[i] = c->pos_kp * (ref_pos[i] - e->x[i][0]) + c->pos_kd * (ref_vel[i] - e->x[i][1]) + p->pos_i[i];
  cy = cosf(yaw);
  sy = sinf(yaw);
  ah[0] = cy * aw[0] + sy * aw[1];
  ah[1] = -sy * aw[0] + cy * aw[1];
  tc[0] = -ah[1] / TVC_G;
  tc[1] = ah[0] / TVC_G;
  norm = sqrtf(tc[0] * tc[0] + tc[1] * tc[1]);
  if (norm > c->max_tilt) {
    tc[0] *= c->max_tilt / norm;
    tc[1] *= c->max_tilt / norm;
  } else {
    for (i = 0; i < 2; ++i)
      p->pos_i[i] = clampf(p->pos_i[i] + c->pos_ki * (ref_pos[i] - e->x[i][0]) * dt, -c->pos_i_max, c->pos_i_max);
  }

  attitude_loops(s, tc, out);

  /* Altitude loop. */
  e_z = ref_pos[2] - e->x[2][0];
  a_z = c->alt_kp * e_z + c->alt_kd * (ref_vel[2] - e->x[2][1]) + p->alt_i;
  cos_tilt = r[2][2] > 0.7f ? r[2][2] : 0.7f;
  thrust_unsat = c->mass * (TVC_G + a_z) / cos_tilt;
  thrust = clampf(thrust_unsat, 0.f, c->thrust_max);
  if (thrust == thrust_unsat || signf(e_z) != signf(thrust_unsat - thrust))
    p->alt_i = clampf(p->alt_i + c->alt_ki * e_z * dt, -c->alt_i_max, c->alt_i_max);
  thrust_model(s, thrust);
  out->thrust = thrust;
}

void tvc_control_attitude(tvc_ctrl *s, const float tilt_cmd[2], float thrust, tvc_cmd *out) {
  const float t = clampf(thrust, 0.f, s->c.thrust_max);
  float tc[2];
  tc[0] = clampf(tilt_cmd[0], -s->c.max_tilt, s->c.max_tilt);
  tc[1] = clampf(tilt_cmd[1], -s->c.max_tilt, s->c.max_tilt);
  attitude_loops(s, tc, out);
  thrust_model(s, t);
  out->thrust = t;
}

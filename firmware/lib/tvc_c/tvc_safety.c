/* See tvc_safety.h. */
#include "tvc_safety.h"

#include <math.h>
#include <string.h>

#define DEG 0.017453292f

/* Sources of the defaults:
 *  - arm tilt 10 deg, abort tilt 35 deg, link timeout 250 ms: the existing firmware
 *    (firmware/lib/tvc_core/flight_state.h FlightConfig, firmware/rocket/src/main.cpp RC_TIMEOUT_MS).
 *  - gyro 2000 deg/s and accel 16 g: ICM-42688-P full-scale ranges (datasheet). A reading at full
 *    scale is clipped, so the true value is unknown. The thresholds sit 1 % inside, because the
 *    largest raw count scales to just under full scale and the gyro offset shifts it further.
 *  - IMU 10 ms (5 samples at 500 Hz), fix 100 ms (5 fixes at 50 Hz), loop 20 ms (2 control periods),
 *    stuck 50 identical samples (0.1 s), arm hold 0.5 s: assumed. Each one tolerates a single
 *    late sample and trips well before the vehicle can drift far: at the 2 rad/s tilt-rate limit,
 *    20 ms is 2.3 deg. */
void tvc_safety_default_config(tvc_safety_config *c, float gimbal_limit, float thrust_max) {
  memset(c, 0, sizeof *c);
  c->arm_max_tilt = 10.f * DEG;
  c->abort_tilt = 35.f * DEG;
  c->gyro_max = 0.99f * 2000.f * DEG;
  c->accel_max = 0.99f * 16.f * 9.80665f;
  c->gimbal_limit = gimbal_limit;
  c->thrust_max = thrust_max;
  c->imu_timeout_us = 10000u;
  c->fix_timeout_us = 100000u;
  c->link_timeout_us = 250000u;
  c->loop_timeout_us = 20000u;
  c->arm_hold_us = 500000u;
  c->stuck_samples = 50u;
  c->require_fix = 1u;
}

size_t tvc_safety_size(void) { return sizeof(tvc_safety); }

void tvc_safety_init(tvc_safety *s, const tvc_safety_config *c) {
  memset(s, 0, sizeof *s);
  s->c = *c;
  s->mode = TVC_SAFE;
}

static int in_range(float v, float max) { return fabsf(v) < max; } /* false for NaN and inf */

void tvc_safety_imu(tvc_safety *s, const float gyro[3], const float accel[3], uint32_t now_us) {
  int i, ok = 1;
  for (i = 0; i < 3; ++i) ok = ok && in_range(gyro[i], s->c.gyro_max) && in_range(accel[i], s->c.accel_max);
  if (!ok) s->faults |= TVC_FAULT_IMU_RANGE;
  /* Real sensor noise never repeats every bit of six channels; a frozen bus does. */
  if (s->have_imu && memcmp(gyro, s->last_gyro, sizeof s->last_gyro) == 0 &&
      memcmp(accel, s->last_accel, sizeof s->last_accel) == 0) {
    if (s->same_count < 0xFFFFu) ++s->same_count;
    if (s->same_count >= s->c.stuck_samples) s->faults |= TVC_FAULT_IMU_STUCK;
  } else {
    s->same_count = 0;
  }
  memcpy(s->last_gyro, gyro, sizeof s->last_gyro);
  memcpy(s->last_accel, accel, sizeof s->last_accel);
  s->imu_us = now_us;
  s->have_imu = 1;
}

void tvc_safety_fix(tvc_safety *s, uint32_t now_us) {
  s->fix_us = now_us;
  s->have_fix = 1;
}

static int fresh(uint8_t have, uint32_t t, uint32_t now, uint32_t timeout) {
  return have && (uint32_t)(now - t) <= timeout;
}

static void off(tvc_cmd *out) {
  out->gimbal[0] = out->gimbal[1] = 0.f;
  out->thrust = 0.f;
  out->diff = 0.f;
}

static float clampf(float v, float lo, float hi) { return v < lo ? lo : (v > hi ? hi : v); }

tvc_mode tvc_safety_step(tvc_safety *s, const tvc_safety_inputs *in, const tvc_cmd *ctrl, tvc_cmd *out,
                         uint32_t now_us) {
  const tvc_safety_config *c = &s->c;
  const int pin_out = !in->rbf_inserted;
  const int link_up = in->have_link && (uint32_t)(now_us - in->link_us) <= c->link_timeout_us;
  const int cmd_finite =
      isfinite(ctrl->gimbal[0]) && isfinite(ctrl->gimbal[1]) && isfinite(ctrl->thrust) && isfinite(ctrl->diff);

  /* Health checks that run every period, in every mode. */
  if (s->have_tick && (uint32_t)(now_us - s->tick_us) > c->loop_timeout_us) s->faults |= TVC_FAULT_LOOP;
  s->tick_us = now_us;
  s->have_tick = 1;
  if (!fresh(s->have_imu, s->imu_us, now_us, c->imu_timeout_us)) s->faults |= TVC_FAULT_IMU_STALE;
  if (c->require_fix && !fresh(s->have_fix, s->fix_us, now_us, c->fix_timeout_us)) s->faults |= TVC_FAULT_FIX_STALE;
  if (!link_up) s->faults |= TVC_FAULT_LINK;
  if (s->mode == TVC_FLIGHT) {
    if (!(in->tilt <= c->abort_tilt)) s->faults |= TVC_FAULT_TILT; /* NaN counts as over */
    if (!cmd_finite) s->faults |= TVC_FAULT_CMD;
  }

  if (!in->arm_switch) {
    /* The kill switch: off from any mode, and the only way to clear latched faults. */
    s->mode = TVC_SAFE;
    s->faults = 0;
    if (link_up) s->seen_switch_off = 1;
    s->arm_timing = 0;
    /* Stale data is a fault again on the next period if it is still stale. */
  } else {
    switch (s->mode) {
      case TVC_SAFE:
        /* Arm only after the switch has been seen off since power-up (no arming at boot with the
         * switch left on), with the launch request off, held for arm_hold_us. */
        if (s->seen_switch_off && pin_out && !in->launch && s->faults == 0 && in->tilt < c->arm_max_tilt) {
          if (!s->arm_timing) {
            s->arm_timing = 1;
            s->arm_since_us = now_us;
          } else if ((uint32_t)(now_us - s->arm_since_us) >= c->arm_hold_us) {
            s->mode = TVC_ARMED;
            s->arm_timing = 0;
          }
        } else {
          s->arm_timing = 0;
        }
        break;
      case TVC_ARMED:
        if (in->rbf_inserted) s->mode = TVC_SAFE;
        else if (s->faults) s->mode = TVC_ABORT;
        else if (in->launch) {
          /* The checks FLIGHT makes apply on the way in too, so that no period drives a tipped vehicle. */
          if (!(in->tilt <= c->abort_tilt)) s->faults |= TVC_FAULT_TILT;
          if (!cmd_finite) s->faults |= TVC_FAULT_CMD;
          s->mode = s->faults ? TVC_ABORT : TVC_FLIGHT;
        }
        break;
      case TVC_FLIGHT:
        if (s->faults) s->mode = TVC_ABORT;
        else if (!in->launch) s->mode = TVC_ARMED;
        break;
      case TVC_ABORT:
        break;
      default:
        s->mode = TVC_ABORT; /* corrupted state: treat as a fault */
        break;
    }
  }

  if (s->mode == TVC_FLIGHT) {
    out->gimbal[0] = clampf(ctrl->gimbal[0], -c->gimbal_limit, c->gimbal_limit);
    out->gimbal[1] = clampf(ctrl->gimbal[1], -c->gimbal_limit, c->gimbal_limit);
    out->thrust = clampf(ctrl->thrust, 0.f, c->thrust_max);
    {
      /* Each motor of the pair stays within [0, thrust_max / 2] (tvcsim.actuators.Thrust). */
      const float head = out->thrust < c->thrust_max - out->thrust ? out->thrust : c->thrust_max - out->thrust;
      out->diff = clampf(ctrl->diff, -head, head);
    }
  } else {
    off(out);
  }
  return s->mode;
}

const char *tvc_mode_name(tvc_mode m) {
  switch (m) {
    case TVC_SAFE: return "SAFE";
    case TVC_ARMED: return "ARMED";
    case TVC_FLIGHT: return "FLIGHT";
    case TVC_ABORT: return "ABORT";
  }
  return "?";
}

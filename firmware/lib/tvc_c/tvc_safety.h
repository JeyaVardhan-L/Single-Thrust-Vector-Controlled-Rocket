/* RK-1 safety supervisor in plain C99: decides whether the motors may run, every control period.
 *
 *   SAFE --arm switch held, pin out, link up, sensors healthy, level--> ARMED --launch--> FLIGHT
 *     ^                                                                  |                 |
 *     |                     arm switch off (from any mode)              <--- launch off ---'
 *     '--------------------- ABORT <--- any fault, or tilt over the cutoff in FLIGHT
 *
 * Motors off is the default. Only FLIGHT passes the controller's command through. Every other
 * mode, including an unknown value of the mode field, outputs zero thrust and a centred gimbal.
 * A zeroed tvc_safety struct is in SAFE with the motors off before tvc_safety_init runs.
 *
 * Arming needs the switch to have been seen off with the link up: before the first frame the
 * radio's switch position is unknown.
 *
 * Faults latch until the arm switch is turned off. A fault in ARMED or FLIGHT goes to ABORT. ABORT
 * cuts the motors and the vehicle falls; for a hover vehicle at a metre or two this is the
 * intended failure mode, because a vehicle that keeps flying on bad data can fly away.
 *
 * Times are microsecond timestamps from a free-running counter. Differences use unsigned
 * subtraction, so the 71-minute wrap of a 32-bit counter does no harm.
 */
#ifndef TVC_SAFETY_H
#define TVC_SAFETY_H

#include <stddef.h>
#include <stdint.h>

#include "tvc_ctrl.h"

#ifdef __cplusplus
extern "C" {
#endif

typedef enum { TVC_SAFE = 0, TVC_ARMED = 1, TVC_FLIGHT = 2, TVC_ABORT = 3 } tvc_mode;

enum {
  TVC_FAULT_IMU_STALE = 1u << 0, /* no IMU sample within imu_timeout_us */
  TVC_FAULT_IMU_RANGE = 1u << 1, /* NaN, infinite or at the sensor's full scale */
  TVC_FAULT_IMU_STUCK = 1u << 2, /* identical samples: a frozen bus or sensor */
  TVC_FAULT_FIX_STALE = 1u << 3, /* no position fix within fix_timeout_us (when required) */
  TVC_FAULT_LINK = 1u << 4,      /* no control link frame within link_timeout_us */
  TVC_FAULT_LOOP = 1u << 5,      /* watchdog: control period overran loop_timeout_us */
  TVC_FAULT_TILT = 1u << 6,      /* tilt over abort_tilt in FLIGHT */
  TVC_FAULT_CMD = 1u << 7        /* controller output not finite */
};

typedef struct {
  float arm_max_tilt, abort_tilt; /* rad */
  float gyro_max, accel_max;      /* rad/s, m/s^2: the sensor's full scale */
  float gimbal_limit, thrust_max; /* rad, N: the command is clamped to these in FLIGHT */
  uint32_t imu_timeout_us, fix_timeout_us, link_timeout_us, loop_timeout_us, arm_hold_us;
  uint16_t stuck_samples;
  uint8_t require_fix; /* 0 for tethered attitude tests with no position fix */
} tvc_safety_config;

typedef struct {
  uint8_t arm_switch;   /* operator arm switch on (it is also the kill switch) */
  uint8_t rbf_inserted; /* remove-before-flight pin still in */
  uint8_t launch;       /* operator asks to fly */
  uint8_t have_link;    /* at least one valid control-link frame received; 0 means link_us is unset */
  uint32_t link_us;     /* time of the last valid control-link frame */
  float tilt;           /* estimated tilt from vertical, rad (tvc_tilt_angle) */
} tvc_safety_inputs;

typedef struct {
  tvc_safety_config c;
  tvc_mode mode;
  uint32_t faults;
  uint32_t imu_us, fix_us, tick_us, arm_since_us;
  uint8_t have_imu, have_fix, have_tick, seen_switch_off, arm_timing;
  uint16_t same_count;
  float last_gyro[3], last_accel[3];
} tvc_safety;

void tvc_safety_default_config(tvc_safety_config *c, float gimbal_limit, float thrust_max);
void tvc_safety_init(tvc_safety *s, const tvc_safety_config *c);

/* Call on every IMU sample (before tvc_imu) and every position fix. */
void tvc_safety_imu(tvc_safety *s, const float gyro[3], const float accel[3], uint32_t now_us);
void tvc_safety_fix(tvc_safety *s, uint32_t now_us);

/* Once per control period, after tvc_control. Updates the mode and writes the command to send to
 * the actuators: the controller's (clamped) in FLIGHT, motors off and gimbal centred otherwise.
 * Returns the new mode. When it returns TVC_FLIGHT and the previous mode was not, the caller
 * resets the controller's integrators (tvc_reset) before the next tvc_control. */
tvc_mode tvc_safety_step(tvc_safety *s, const tvc_safety_inputs *in, const tvc_cmd *ctrl, tvc_cmd *out,
                         uint32_t now_us);

const char *tvc_mode_name(tvc_mode m);

/* sizeof(tvc_safety), for bindings that allocate it from outside C. */
size_t tvc_safety_size(void);

#ifdef __cplusplus
}
#endif
#endif

/* Host tests for the plain C flight code in firmware/lib/tvc_c (safety supervisor).
 * Built and run by tests/test_safety.py, or by hand:
 *   cc -std=c99 -Wall -Wextra -Werror -I firmware/lib/tvc_c firmware/test/tvc_c_tests.c \
 *      firmware/lib/tvc_c/tvc_safety.c firmware/lib/tvc_c/tvc_ctrl.c -lm -o /tmp/t && /tmp/t
 */
#include <math.h>
#include <stdio.h>
#include <string.h>

#include "tvc_safety.h"

static int g_run = 0, g_fail = 0;
#define CHECK(cond, msg)                                               \
  do {                                                                 \
    ++g_run;                                                           \
    if (!(cond)) {                                                     \
      ++g_fail;                                                        \
      printf("  FAIL: %s  (%s:%d)\n", msg, __FILE__, __LINE__);        \
    }                                                                  \
  } while (0)

#define DEG 0.017453292f
static const tvc_cmd HOVER = {{0.01f, -0.02f}, 10.4f, 0.1f};

/* A bench: healthy sensors at their real rates, the supervisor ticked at 100 Hz. */
typedef struct {
  tvc_safety s;
  tvc_safety_inputs in;
  uint32_t t;   /* us */
  uint32_t n;   /* IMU samples so far */
  uint32_t slot; /* IMU sample slots (2 ms) so far, sent or not */
  int imu_on, fix_on, link_on;
  tvc_cmd out;
  tvc_mode mode;
} bench;

static void bench_init(bench *b, uint32_t t0) {
  tvc_safety_config c;
  tvc_safety_default_config(&c, 0.1134f, 26.f);
  memset(b, 0, sizeof *b);
  tvc_safety_init(&b->s, &c);
  b->t = t0;
  b->imu_on = b->fix_on = b->link_on = 1;
  b->in.rbf_inserted = 1;
}

/* Advance one 10 ms control period: 5 IMU samples, a fix every 20 ms, a link frame, then a tick. */
static tvc_mode period(bench *b, const tvc_cmd *ctrl) {
  int i;
  for (i = 0; i < 5; ++i) {
    b->t += 2000u;
    if (b->imu_on) {
      /* Small, never-repeating noise around a level, stationary reading. */
      const float k = (float)b->n++;
      const float g[3] = {1e-3f * sinf(k), 1e-3f * cosf(1.3f * k), 1e-3f * sinf(0.7f * k)};
      const float a[3] = {1e-2f * cosf(k), 1e-2f * sinf(1.1f * k), 9.81f + 1e-2f * sinf(0.3f * k)};
      tvc_safety_imu(&b->s, g, a, b->t);
    }
    if (++b->slot % 10u == 0u && b->fix_on) tvc_safety_fix(&b->s, b->t);
  }
  if (b->link_on) {
    b->in.link_us = b->t;
    b->in.have_link = 1;
  }
  b->mode = tvc_safety_step(&b->s, &b->in, ctrl, &b->out, b->t);
  return b->mode;
}

static void run_for(bench *b, float secs) {
  int i;
  for (i = 0; i < (int)(secs * 100.f + 0.5f); ++i) period(b, &HOVER);
}

static int motors_off(const tvc_cmd *o) {
  return o->thrust == 0.f && o->diff == 0.f && o->gimbal[0] == 0.f && o->gimbal[1] == 0.f;
}

/* Operator sequence: switch off, pin out, switch on and hold, then launch. */
static void arm_and_launch(bench *b) {
  b->in.arm_switch = 0;
  run_for(b, 0.1f);
  b->in.rbf_inserted = 0;
  b->in.arm_switch = 1;
  run_for(b, 0.6f);
  b->in.launch = 1;
  period(b, &HOVER);
}

static void test_motors_off_by_default(void) {
  tvc_safety zeroed;
  tvc_safety_inputs in;
  tvc_cmd out;
  bench b;
  printf("safety: motors off by default\n");
  memset(&zeroed, 0, sizeof zeroed);
  memset(&in, 0, sizeof in);
  in.arm_switch = 1;
  in.launch = 1;
  CHECK(zeroed.mode == TVC_SAFE, "a zeroed supervisor is in SAFE");
  tvc_safety_step(&zeroed, &in, &HOVER, &out, 1000u);
  CHECK(motors_off(&out), "a supervisor that was never configured keeps the motors off");

  bench_init(&b, 0u);
  b.in.arm_switch = 1;
  b.in.rbf_inserted = 0;
  b.in.launch = 1;
  run_for(&b, 2.f);
  CHECK(b.mode == TVC_SAFE && motors_off(&b.out), "switch on at power-up does not arm or fly");

  b.s.mode = (tvc_mode)7; /* corrupted memory */
  period(&b, &HOVER);
  CHECK(b.mode == TVC_ABORT && motors_off(&b.out), "an unknown mode value aborts with the motors off");
}

static void test_arming(void) {
  bench b;
  printf("safety: arming\n");
  bench_init(&b, 0u);
  run_for(&b, 0.1f); /* switch off */
  b.in.rbf_inserted = 0;
  b.in.arm_switch = 1;
  run_for(&b, 0.3f);
  CHECK(b.mode == TVC_SAFE, "not armed before the switch has been held 0.5 s");
  run_for(&b, 0.3f);
  CHECK(b.mode == TVC_ARMED && motors_off(&b.out), "armed after 0.5 s, motors still off");

  bench_init(&b, 0u);
  run_for(&b, 0.1f);
  b.in.arm_switch = 1; /* pin still in */
  run_for(&b, 1.f);
  CHECK(b.mode == TVC_SAFE, "refuses to arm with the pin inserted");

  bench_init(&b, 0u);
  run_for(&b, 0.1f);
  b.in.rbf_inserted = 0;
  b.in.arm_switch = 1;
  b.in.tilt = 15.f * DEG;
  run_for(&b, 1.f);
  CHECK(b.mode == TVC_SAFE, "refuses to arm when tilted 15 deg");

  bench_init(&b, 0u);
  run_for(&b, 0.1f);
  b.in.rbf_inserted = 0;
  b.in.arm_switch = 1;
  b.in.launch = 1;
  run_for(&b, 1.f);
  CHECK(b.mode == TVC_SAFE, "refuses to arm while launch is already requested");

  bench_init(&b, 0u);
  b.link_on = 0;
  run_for(&b, 0.1f);
  b.in.rbf_inserted = 0;
  b.in.arm_switch = 1;
  run_for(&b, 1.f);
  CHECK(b.mode == TVC_SAFE, "refuses to arm with no control link");

  bench_init(&b, 0u);
  arm_and_launch(&b);
  CHECK(b.mode == TVC_FLIGHT, "flies after arming and launch");
  CHECK(b.out.thrust == HOVER.thrust && b.out.gimbal[0] == HOVER.gimbal[0], "FLIGHT passes the command through");
  b.in.rbf_inserted = 1;
  period(&b, &HOVER);
  CHECK(b.mode == TVC_FLIGHT, "re-inserting the pin in flight does not cut the motors");
  b.in.launch = 0;
  period(&b, &HOVER);
  CHECK(b.mode == TVC_ARMED && motors_off(&b.out), "launch off in flight stops the motors");
}

static void test_kill_switch(void) {
  bench b;
  printf("safety: kill switch\n");
  bench_init(&b, 0u);
  arm_and_launch(&b);
  b.in.arm_switch = 0;
  period(&b, &HOVER);
  CHECK(b.mode == TVC_SAFE && motors_off(&b.out), "arm switch off in flight: motors off in the same period");
}

static void test_tilt_cutoff(void) {
  bench b;
  printf("safety: tilt cutoff\n");
  bench_init(&b, 0u);
  arm_and_launch(&b);
  b.in.tilt = 34.f * DEG;
  period(&b, &HOVER);
  CHECK(b.mode == TVC_FLIGHT, "34 deg is inside the cutoff");
  b.in.tilt = 36.f * DEG;
  period(&b, &HOVER);
  CHECK(b.mode == TVC_ABORT && motors_off(&b.out), "36 deg aborts with the motors off");
  CHECK((b.s.faults & TVC_FAULT_TILT) != 0, "the tilt fault is recorded");
  b.in.tilt = 0.f;
  run_for(&b, 1.f);
  CHECK(b.mode == TVC_ABORT, "abort latches when the tilt comes back");
  b.in.arm_switch = 0;
  period(&b, &HOVER);
  CHECK(b.mode == TVC_SAFE && b.s.faults == 0, "switch off clears the abort");

  bench_init(&b, 0u);
  arm_and_launch(&b);
  b.in.tilt = NAN;
  period(&b, &HOVER);
  CHECK(b.mode == TVC_ABORT, "a NaN tilt estimate aborts");
}

static void test_watchdog(void) {
  bench b;
  printf("safety: watchdog\n");
  bench_init(&b, 0u);
  arm_and_launch(&b);
  b.t += 15000u; /* the loop stalled for 15 ms; with the samples that follow, the gap is 25 ms */
  period(&b, &HOVER);
  CHECK(b.mode == TVC_ABORT && motors_off(&b.out), "a control period over 20 ms aborts");
  CHECK((b.s.faults & TVC_FAULT_LOOP) != 0, "the loop fault is recorded");

  bench_init(&b, 0xFFFFFFFFu - 300000u); /* the 32-bit microsecond counter wraps during the run */
  arm_and_launch(&b);
  run_for(&b, 1.f);
  CHECK(b.mode == TVC_FLIGHT, "no false trip when the microsecond counter wraps");
}

static void test_sensor_faults(void) {
  bench b;
  int i;
  const float g[3] = {0.f, 0.f, 0.f}, a[3] = {0.f, 0.f, 9.81f};
  printf("safety: sensor faults\n");

  bench_init(&b, 0u);
  arm_and_launch(&b);
  b.imu_on = 0;
  period(&b, &HOVER);
  CHECK(b.mode == TVC_FLIGHT, "a last IMU sample exactly 10 ms old is accepted");
  period(&b, &HOVER);
  CHECK(b.mode == TVC_ABORT && (b.s.faults & TVC_FAULT_IMU_STALE), "an IMU sample over 10 ms old aborts");

  bench_init(&b, 0u);
  arm_and_launch(&b);
  {
    const float bad[3] = {0.f, NAN, 0.f};
    tvc_safety_imu(&b.s, bad, a, b.t);
  }
  period(&b, &HOVER);
  CHECK(b.mode == TVC_ABORT && (b.s.faults & TVC_FAULT_IMU_RANGE), "a NaN gyro reading aborts");

  bench_init(&b, 0u);
  arm_and_launch(&b);
  {
    const float sat[3] = {0.f, 0.f, 16.f * 9.80665f};
    tvc_safety_imu(&b.s, g, sat, b.t);
  }
  period(&b, &HOVER);
  CHECK(b.mode == TVC_ABORT && (b.s.faults & TVC_FAULT_IMU_RANGE), "an accelerometer at full scale aborts");

  bench_init(&b, 0u);
  arm_and_launch(&b);
  for (i = 0; i < 49; ++i) tvc_safety_imu(&b.s, g, a, b.t);
  b.mode = tvc_safety_step(&b.s, &b.in, &HOVER, &b.out, b.t);
  CHECK(b.mode == TVC_FLIGHT, "49 identical samples are tolerated");
  for (i = 0; i < 2; ++i) tvc_safety_imu(&b.s, g, a, b.t);
  b.mode = tvc_safety_step(&b.s, &b.in, &HOVER, &b.out, b.t);
  CHECK(b.mode == TVC_ABORT && (b.s.faults & TVC_FAULT_IMU_STUCK), "50 identical samples (frozen sensor) abort");

  bench_init(&b, 0u);
  arm_and_launch(&b);
  b.fix_on = 0;
  run_for(&b, 0.09f);
  CHECK(b.mode == TVC_FLIGHT, "a position fix 90 ms old is still accepted");
  run_for(&b, 0.05f);
  CHECK(b.mode == TVC_ABORT && (b.s.faults & TVC_FAULT_FIX_STALE), "no position fix for over 100 ms aborts");

  bench_init(&b, 0u);
  b.s.c.require_fix = 0;
  b.fix_on = 0;
  arm_and_launch(&b);
  run_for(&b, 1.f);
  CHECK(b.mode == TVC_FLIGHT, "tethered mode (require_fix = 0) flies without a position fix");

  bench_init(&b, 0u);
  arm_and_launch(&b);
  b.link_on = 0;
  run_for(&b, 0.2f);
  CHECK(b.mode == TVC_FLIGHT, "200 ms without a link frame is tolerated");
  run_for(&b, 0.1f);
  CHECK(b.mode == TVC_ABORT && (b.s.faults & TVC_FAULT_LINK), "link loss over 250 ms aborts");
}

static void test_arming_needs_the_radio(void) {
  bench b;
  printf("safety: arming before and after the first radio frame\n");
  bench_init(&b, 0u);
  b.link_on = 0; /* no frame yet: the radio switch reads off whatever its position is */
  b.in.rbf_inserted = 0;
  run_for(&b, 1.f);
  b.link_on = 1;
  b.in.arm_switch = 1; /* the first frames say the switch was on all along */
  run_for(&b, 1.f);
  CHECK(b.mode == TVC_SAFE, "a switch not seen off over the link does not arm");
  b.in.arm_switch = 0;
  run_for(&b, 0.1f);
  b.in.arm_switch = 1;
  run_for(&b, 1.f);
  CHECK(b.mode == TVC_ARMED, "cycling the switch with the link up arms");

  bench_init(&b, 0u);
  b.in.rbf_inserted = 0;
  run_for(&b, 0.1f);
  b.in.arm_switch = 1;
  run_for(&b, 1.f);
  b.in.tilt = 50.f * DEG;
  b.in.launch = 1;
  period(&b, &HOVER);
  CHECK(b.mode == TVC_ABORT && motors_off(&b.out), "launch while tipped over never starts the motors");
}

static void test_clipped_readings(void) {
  bench b;
  const float zero[3] = {0.f, 0.f, 0.f}, up[3] = {0.f, 0.f, 9.81f};
  /* The largest count the ICM-42688-P can report, scaled as firmware/lib/tvc_hal/icm42688.h does. */
  const float accel_top[3] = {0.f, 0.f, 32767.f / 2048.f * 9.80665f};
  const float gyro_top[3] = {32767.f / 16.4f * DEG, 0.f, 0.f};
  printf("safety: clipped readings\n");
  bench_init(&b, 0u);
  tvc_safety_imu(&b.s, zero, accel_top, 0u);
  CHECK(b.s.faults & TVC_FAULT_IMU_RANGE, "the accelerometer's largest count is a range fault");
  bench_init(&b, 0u);
  tvc_safety_imu(&b.s, gyro_top, up, 0u);
  CHECK(b.s.faults & TVC_FAULT_IMU_RANGE, "the gyro's largest count is a range fault");
}

static void test_command_checks(void) {
  bench b;
  tvc_cmd wild = {{0.5f, -0.5f}, 40.f, 30.f}, nan_cmd = {{0.f, 0.f}, NAN, 0.f};
  printf("safety: command checks\n");
  bench_init(&b, 0u);
  arm_and_launch(&b);
  period(&b, &wild);
  CHECK(b.mode == TVC_FLIGHT, "a large but finite command is flown");
  CHECK(b.out.gimbal[0] == 0.1134f && b.out.gimbal[1] == -0.1134f, "gimbal clamped to the limit");
  CHECK(b.out.thrust == 26.f && b.out.diff == 0.f, "thrust clamped; no differential headroom at full thrust");
  period(&b, &nan_cmd);
  CHECK(b.mode == TVC_ABORT && motors_off(&b.out), "a NaN command aborts with the motors off");
}

int main(void) {
  test_motors_off_by_default();
  test_arming();
  test_kill_switch();
  test_tilt_cutoff();
  test_watchdog();
  test_sensor_faults();
  test_arming_needs_the_radio();
  test_clipped_readings();
  test_command_checks();
  printf("%d checks, %d failed\n", g_run, g_fail);
  return g_fail ? 1 : 0;
}

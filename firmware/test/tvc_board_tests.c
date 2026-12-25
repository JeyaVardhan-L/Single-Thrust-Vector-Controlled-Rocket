/* Host tests for the board glue in firmware/lib/tvc_c/tvc_board.c.
 * Built and run by tests/test_firmware.py, or by hand:
 *   cc -std=c99 -Wall -Wextra -Werror -I firmware/lib/tvc_c firmware/test/tvc_board_tests.c \
 *      firmware/lib/tvc_c/tvc_board.c -lm -o /tmp/t && /tmp/t
 */
#include <math.h>
#include <stdio.h>

#include "tvc_board.h"

static int g_run = 0, g_fail = 0;
#define CHECK(cond, msg)                                        \
  do {                                                          \
    ++g_run;                                                    \
    if (!(cond)) {                                              \
      ++g_fail;                                                 \
      printf("  FAIL: %s  (%s:%d)\n", msg, __FILE__, __LINE__); \
    }                                                           \
  } while (0)

#define DEG 0.017453292f

static void cross(const float a[3], const float b[3], float c[3]) {
  c[0] = a[1] * b[2] - a[2] * b[1];
  c[1] = a[2] * b[0] - a[0] * b[2];
  c[2] = a[0] * b[1] - a[1] * b[0];
}

static void test_imu_frame_mapping(void) {
  const float up_g[3] = {1.f, 0.f, 0.f}, zero[3] = {0.f, 0.f, 0.f};
  const float a[3] = {0.3f, -1.2f, 0.7f}, b[3] = {-0.4f, 0.5f, 2.f};
  float g[3], acc[3], ma[3], mb[3], axb[3], m_axb[3], ma_x_mb[3], dummy[3];
  int i, ok = 1;
  printf("board: IMU frame mapping\n");
  tvc_imu_frd_to_sim(zero, up_g, g, acc);
  CHECK(fabsf(acc[2] - 9.80665f) < 1e-5f && acc[0] == 0.f && acc[1] == 0.f,
        "standing on the pad (1 g along the FRD nose axis) reads +g along simulator body z");
  /* A rotation is a rotation in either frame: the mapping must keep the cross product (right-handed). */
  tvc_imu_frd_to_sim(a, zero, ma, dummy);
  tvc_imu_frd_to_sim(b, zero, mb, dummy);
  cross(a, b, axb);
  tvc_imu_frd_to_sim(axb, zero, m_axb, dummy);
  cross(ma, mb, ma_x_mb);
  for (i = 0; i < 3; ++i) ok = ok && fabsf(m_axb[i] - ma_x_mb[i]) < 1e-5f;
  CHECK(ok, "the mapping is a proper rotation (keeps handedness)");
}

static void test_gimbal_pulses(void) {
  tvc_board_config b;
  float us[2];
  const float centre[2] = {0.f, 0.f}, one_deg[2] = {DEG, -DEG}, far[2] = {1.f, -1.f};
  printf("board: gimbal pulses\n");
  tvc_board_default_config(&b, 0.1134f, 26.f);
  tvc_gimbal_to_us(&b, centre, us);
  CHECK(us[0] == 1500.f && us[1] == 1500.f, "centred gimbal is 1500 us");
  tvc_gimbal_to_us(&b, one_deg, us);
  CHECK(fabsf(us[0] - 1523.f) < 0.01f && fabsf(us[1] - 1477.f) < 0.01f, "1 deg of gimbal is 23 us (2.3:1 linkage)");
  tvc_gimbal_to_us(&b, far, us);
  CHECK(fabsf(us[0] - (1500.f + 23.f * 6.497f)) < 0.2f, "commands beyond the gimbal limit are clamped to it");
  b.servo[0].sign = -1.f;
  b.servo[0].axis = 1;
  b.servo[1].axis = 0;
  tvc_gimbal_to_us(&b, one_deg, us);
  CHECK(fabsf(us[0] - 1523.f) < 0.01f && fabsf(us[1] - 1523.f) < 0.01f, "axis swap and mirrored servo");
}

static void test_motor_pulses(void) {
  tvc_board_config b;
  float us[2], prev = 0.f;
  int i, mono = 1;
  printf("board: motor pulses\n");
  tvc_board_default_config(&b, 0.1134f, 26.f);
  tvc_thrust_to_us(&b, 0.f, 0.f, us);
  CHECK(us[0] == 1000.f && us[1] == 1000.f, "zero thrust is exactly the ESC minimum");
  tvc_thrust_to_us(&b, NAN, 0.f, us);
  CHECK(us[0] == 1000.f && us[1] == 1000.f, "a NaN thrust gives the ESC minimum");
  tvc_thrust_to_us(&b, 26.f, 0.f, us);
  CHECK(us[0] == 2000.f && us[1] == 2000.f, "full thrust is the ESC maximum");
  tvc_thrust_to_us(&b, 10.4f, 1.f, us);
  CHECK(us[0] > us[1], "positive differential runs the upper motor faster");
  for (i = 0; i <= 260; ++i) {
    tvc_thrust_to_us(&b, 0.1f * (float)i, 0.f, us);
    mono = mono && us[0] >= prev;
    prev = us[0];
  }
  CHECK(mono, "pulse increases with thrust");
}

int main(void) {
  test_imu_frame_mapping();
  test_gimbal_pulses();
  test_motor_pulses();
  printf("%d checks, %d failed\n", g_run, g_fail);
  return g_fail ? 1 : 0;
}

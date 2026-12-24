// RK-1 bench program on the plain C flight code (firmware/lib/tvc_c). Teensy 4.1.
//
// Status: builds for the board with PlatformIO; never run on it. tests/test_firmware.py runs it on a
// simulated board (firmware/test/bench_sim.cpp). Follow docs/bench-test.md before any bench stage.
// The existing flight program in firmware/rocket is unchanged.
//
// What it flies: the tethered attitude mode (tvc_control_attitude). There is no position fix on
// RK-1 yet, so the position and altitude loops are off; the throttle stick sets thrust, capped at
// TVC_THRUST_LIMIT_N, and the pitch and roll sticks offset the tilt set-point by up to 5 deg.
//
// Loop: every 2 ms read the IMU, every 10 ms run the controller and the safety supervisor, then
// write the servos and ESCs from the supervisor's output only. Motors are off unless the supervisor
// is in FLIGHT.
#include <Arduino.h>
#include <Servo.h>
#include <math.h>

#include "crsf.h"
#include "icm42688.h"
#include "pins.h"
#include "tvc_board.h"
#include "tvc_ctrl.h"
#include "tvc_params.h"
#include "tvc_safety.h"
#include "watchdog.h"

// Below the hover thrust (10.4 N), so the vehicle cannot lift off its restraint at full stick.
// Raise it only after the restrained stage of docs/bench-test.md is passed.
#ifndef TVC_THRUST_LIMIT_N
#define TVC_THRUST_LIMIT_N 5.0f
#endif

constexpr uint32_t IMU_PERIOD_US = 2000;  // 500 Hz: TVC_DEFAULT_CONFIG.imu_dt
constexpr uint32_t CONTROL_EVERY = 5;     // 100 Hz: TVC_DEFAULT_CONFIG.control_dt
constexpr float DEG2RAD = 0.017453293f;
constexpr float MAX_STICK_TILT = 5.f * DEG2RAD;
constexpr float LAUNCH_THROTTLE = 0.05f;  // throttle stick above this asks to fly
constexpr int CALIBRATION_SAMPLES = 1000;
constexpr uint32_t WATCHDOG_MS = 100;  // ten control periods; assumed, see docs/bench-test.md

static Icm42688 imu(PIN_IMU_CS);
static tvc::CrsfParser crsf;
static Servo servo1, servo2;
static tvc_ctrl ctrl;
static tvc_safety safety;
static tvc_board_config board;
static float gyroOffset[3] = {0.f, 0.f, 0.f};
static bool haveLink = false;
static uint32_t lastImuUs = 0, lastLinkUs = 0, nImu = 0, lastControlUs = 0, worstGapUs = 0;
static tvc_mode mode = TVC_SAFE;
static bool watchdogReset = false;  // the last restart was the watchdog's doing

static void writeEsc(int pin, float us) {  // 12-bit PWM at 400 Hz: period 2500 us
  analogWrite(pin, (int)(us / 2500.f * 4095.f));
}

static void writeOutputs(const tvc_cmd& out) {
  float sus[2], eus[2];
  tvc_gimbal_to_us(&board, out.gimbal, sus);
  tvc_thrust_to_us(&board, out.thrust, out.diff, eus);
  servo1.writeMicroseconds((int)sus[0]);
  servo2.writeMicroseconds((int)sus[1]);
  writeEsc(PIN_ESC_UPPER, eus[0]);
  writeEsc(PIN_ESC_LOWER, eus[1]);
}

static void readImu(float gyro[3], float accel[3]) {
  float g[3], a[3];
  imu.read(g, a);  // FRD axes as mounted, rad/s and g
  tvc_imu_frd_to_sim(g, a, gyro, accel);
}

// Limits for accepting the boot calibration as "still" (assumed). The offset of this gyro is well
// under 5 deg/s (datasheet: +-0.5), so a larger mean is rotation, and a spread is handling.
constexpr float STILL_MEAN_GYRO = 5.f * DEG2RAD;
constexpr float STILL_SPREAD_GYRO = 6.f * DEG2RAD;
constexpr float STILL_ACCEL_ERR = 0.1f * 9.80665f;

// Gyro offset and starting attitude, with the vehicle still on its stand. Without a position fix
// the estimator cannot learn the gyro bias in flight, so this calibration is what holds the tilt
// estimate; it drifts with whatever bias remains (docs/bench-test.md keeps each run short).
// Returns false, changing nothing, if the vehicle moved: that offset would tilt the whole run.
static bool calibrate() {
  float g[3], a[3], gs[3] = {0, 0, 0}, as[3] = {0, 0, 0}, lo[3], hi[3], q[4];
  for (int i = 0; i < CALIBRATION_SAMPLES; ++i) {
    readImu(g, a);
    for (int k = 0; k < 3; ++k) {
      gs[k] += g[k];
      as[k] += a[k];
      if (i == 0 || g[k] < lo[k]) lo[k] = g[k];
      if (i == 0 || g[k] > hi[k]) hi[k] = g[k];
    }
    delayMicroseconds(IMU_PERIOD_US);
  }
  for (int k = 0; k < 3; ++k) {
    gs[k] /= CALIBRATION_SAMPLES;
    as[k] /= CALIBRATION_SAMPLES;
    if (fabsf(gs[k]) > STILL_MEAN_GYRO || hi[k] - lo[k] > STILL_SPREAD_GYRO) return false;
  }
  if (fabsf(sqrtf(as[0] * as[0] + as[1] * as[1] + as[2] * as[2]) - 9.80665f) > STILL_ACCEL_ERR) return false;
  for (int k = 0; k < 3; ++k) gyroOffset[k] = gs[k];
  tvc_quat_from_accel(as, q);
  const float zero[3] = {0.f, 0.f, 0.f};
  tvc_reset(&ctrl, zero, q, zero);
  return true;
}

void setup() {
  // Motors off before anything else: ESC minimum pulse, gimbal centred.
  analogWriteResolution(12);
  analogWriteFrequency(PIN_ESC_UPPER, 400);
  analogWriteFrequency(PIN_ESC_LOWER, 400);
  tvc_board_default_config(&board, TVC_DEFAULT_CONFIG.gimbal_limit, TVC_DEFAULT_CONFIG.thrust_max);
  const tvc_cmd off = {{0.f, 0.f}, 0.f, 0.f};
  servo1.attach(PIN_SERVO_AXIS1, 900, 2100);
  servo2.attach(PIN_SERVO_AXIS2, 900, 2100);
  writeOutputs(off);

  Serial.begin(115200);
  Serial1.begin(420000);  // ELRS receiver
  pinMode(PIN_LED, OUTPUT);
  pinMode(PIN_RBF, INPUT_PULLUP);
  pinMode(PIN_ARM_SWITCH, INPUT_PULLUP);

  tvc_init(&ctrl, &TVC_DEFAULT_CONFIG);
  tvc_safety_config sc;
  tvc_safety_default_config(&sc, TVC_DEFAULT_CONFIG.gimbal_limit, TVC_DEFAULT_CONFIG.thrust_max);
  sc.require_fix = 0;  // tethered mode: no position fix
  tvc_safety_init(&safety, &sc);

  if (!imu.begin()) {
    while (true) { digitalWrite(PIN_LED, !digitalRead(PIN_LED)); delay(100); }  // fast blink: IMU fault, motors off
  }
  Serial.println("Calibrating: keep the vehicle still on its stand");
  while (!calibrate()) {  // motors stay off until one quiet pass
    Serial.println("Moved during calibration: trying again");
    digitalWrite(PIN_LED, !digitalRead(PIN_LED));
    delay(500);
  }
  // Armed last: calibration may wait as long as the vehicle keeps moving, with the motors off.
  watchdogReset = watchdogCausedReset();
  watchdogBegin(WATCHDOG_MS);
  lastImuUs = micros();
}

void loop() {
  const uint32_t now = micros();
  if ((uint32_t)(now - lastImuUs) < IMU_PERIOD_US) return;
  lastImuUs += IMU_PERIOD_US;

  // Stamp frames with `now`: a later micros() would be ahead of the supervisor's clock and, unsigned,
  // would read as a link lost 71 minutes ago.
  while (Serial1.available())
    if (crsf.feed(Serial1.read())) { lastLinkUs = now; haveLink = true; }
  // Forget a dead link, so that it cannot look fresh again when the 32-bit timer wraps.
  if (haveLink && (uint32_t)(now - lastLinkUs) > safety.c.link_timeout_us) haveLink = false;

  float gyro[3], accel[3];
  readImu(gyro, accel);
  for (int k = 0; k < 3; ++k) gyro[k] -= gyroOffset[k];
  tvc_safety_imu(&safety, gyro, accel, now);
  tvc_imu(&ctrl, gyro, accel);
  if (++nImu % CONTROL_EVERY != 0) return;
  if (lastControlUs != 0 && (uint32_t)(now - lastControlUs) > worstGapUs) worstGapUs = now - lastControlUs;
  lastControlUs = now;

  const float throttle = constrain((crsf.us(CH_THROTTLE) - 1000.f) / 1000.f, 0.f, 1.f);
  // Controller x is the airframe's pitch axis and y its yaw axis (tvc_imu_frd_to_sim). Same sticks and
  // signs as firmware/rocket: pitch stick about pitch, roll stick (negated) about yaw.
  const float tiltCmd[2] = {crsf.norm(CH_PITCH) * MAX_STICK_TILT, -crsf.norm(CH_ROLL) * MAX_STICK_TILT};
  // Outside FLIGHT nothing is actuated, so anything the integrators collect there would all be
  // released in the first command of the flight. Clear them before computing it.
  if (mode != TVC_FLIGHT) tvc_reset_pid(&ctrl);
  tvc_cmd cmd, out;
  tvc_control_attitude(&ctrl, tiltCmd, throttle * TVC_THRUST_LIMIT_N, &cmd);

  tvc_safety_inputs in;
  in.arm_switch = digitalRead(PIN_ARM_SWITCH) == LOW && crsf.us(CH_ARM) > 1700.f;  // both switches on
  in.rbf_inserted = digitalRead(PIN_RBF) == LOW;
  in.launch = throttle > LAUNCH_THROTTLE;
  in.have_link = haveLink;
  in.link_us = lastLinkUs;
  in.tilt = tvc_tilt_angle(&ctrl);
  mode = tvc_safety_step(&safety, &in, &cmd, &out, now);
  writeOutputs(out);
  watchdogFeed();  // only here: a whole control step has run and its outputs are on the pins

#ifdef TVC_HANG_TEST  // bench stage 1 only: send 'h' over USB to stop the program on purpose
  if (Serial.read() == 'h')
    while (true) {}
#endif

  digitalWrite(PIN_LED, mode == TVC_ARMED || mode == TVC_FLIGHT);
  // Print only when there is room: a blocked USB write can outlast the watchdog.
  if (nImu % 250 == 0 && Serial.availableForWrite() >= 128)
    Serial.printf("%s faults=0x%02lx tilt=%.1f thr=%.2f g=(%.2f,%.2f) worst_period_us=%lu%s\n",
                  tvc_mode_name(mode), (unsigned long)safety.faults, in.tilt / DEG2RAD, out.thrust,
                  out.gimbal[0] / DEG2RAD, out.gimbal[1] / DEG2RAD, (unsigned long)worstGapUs,
                  watchdogReset ? " RESTARTED-BY-WATCHDOG" : "");
}

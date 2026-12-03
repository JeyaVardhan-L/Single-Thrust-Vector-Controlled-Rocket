// Host-side unit tests for the portable firmware core. No framework needed.
// Build + run:  npm run test:firmware      (needs g++ or clang++)
#include <cmath>
#include <cstdio>
#include <cstdlib>

#include "ahrs.h"
#include "crsf.h"
#include "flight_state.h"
#include "manual_mode.h"
#include "mixers.h"
#include "phone_mode.h"
#include "tvc1_mode.h"
#include "tvc4_mode.h"
#include "pid.h"

static int g_fail = 0, g_run = 0;
#define CHECK(cond, msg)                                                  \
  do {                                                                    \
    ++g_run;                                                              \
    if (!(cond)) { ++g_fail; std::printf("  FAIL: %s  (%s:%d)\n", msg, __FILE__, __LINE__); } \
  } while (0)
#define NEAR(a, b, tol, msg) CHECK(std::fabs((a) - (b)) <= (tol), msg)

static const float DEG = 3.14159265f / 180.f;

static void test_pid_stabilises_double_integrator() {
  std::printf("pid: stabilises a double-integrator rocket model\n");
  // Same numbers as the JS PID lab rocket preset (G = 183 rad/s^2 per rad, kp 0.8, ki 0.1, kd 0.1).
  tvc::Pid pid({0.8f, 0.1f, 0.1f, 7.f * DEG, 0.05f});
  float theta = 5.f * DEG, omega = 0.f, delta = 0.f;
  const float dt = 0.002f;
  for (int i = 0; i < 2500; ++i) {              // 5 s
    float u = pid.update(0.f - theta, omega, dt);
    delta += (u - delta) / 0.03f * dt;          // first-order actuator lag
    omega += 183.f * delta * dt;
    theta += omega * dt;
  }
  NEAR(theta, 0.f, 0.5f * DEG, "attitude error settles below 0.5 deg");
  CHECK(std::fabs(omega) < 0.05f, "rate settles");
}

static void test_pid_saturation_and_antiwindup() {
  std::printf("pid: output saturates and the integrator is clamped\n");
  tvc::Pid pid({1.f, 10.f, 0.f, 0.2f, 0.1f});
  for (int i = 0; i < 1000; ++i) pid.update(1.f, 0.f, 0.01f);
  NEAR(pid.lastOutput(), 0.2f, 1e-6f, "output limited to outMax");
  CHECK(pid.integrator() <= 0.1f + 1e-6f, "integrator clamped to iMax");
}

static void test_mahony_static_tilts() {
  std::printf("ahrs: converges to static roll and pitch\n");
  {
    tvc::Mahony f(2.f);
    const float phi = 10.f * DEG;               // right wing down
    for (int i = 0; i < 2000; ++i) f.update(0, 0, 0, 0.f, -std::sin(phi), -std::cos(phi), 0.002f);
    NEAR(f.roll(), phi, 0.5f * DEG, "roll +10 deg");
    NEAR(f.pitch(), 0.f, 0.5f * DEG, "pitch 0");
  }
  {
    tvc::Mahony f(2.f);
    const float th = 15.f * DEG;                // nose up
    for (int i = 0; i < 2000; ++i) f.update(0, 0, 0, std::sin(th), 0.f, -std::cos(th), 0.002f);
    NEAR(f.pitch(), th, 0.5f * DEG, "pitch +15 deg");
  }
}

static void test_mahony_gyro_integration() {
  std::printf("ahrs: integrates gyro at 90 deg/s about X for 1 s\n");
  tvc::Mahony f(0.f);
  for (int i = 0; i < 1000; ++i) f.update(90.f * DEG, 0, 0, 0, 0, 0, 0.001f);   // zero accel => correction skipped
  NEAR(f.roll(), 90.f * DEG, 0.5f * DEG, "roll 90 deg");
}

static void test_nose_tilt() {
  std::printf("ahrs: nose tilt for a vertical rocket (body X up)\n");
  tvc::Mahony f(2.f);
  const float pitch = 60.f * DEG;               // nose 30 deg off vertical
  for (int i = 0; i < 4000; ++i) f.update(0, 0, 0, std::sin(pitch), 0.f, -std::cos(pitch), 0.002f);
  NEAR(f.noseTilt(), 30.f * DEG, 0.7f * DEG, "tilt 30 deg");
  tvc::Mahony g(2.f);
  for (int i = 0; i < 4000; ++i) g.update(0, 0, 0, 1.f, 0.f, 0.f, 0.002f);     // nose straight up
  NEAR(g.noseTilt(), 0.f, 0.7f * DEG, "tilt 0 when vertical");
}

static void test_mixers() {
  std::printf("mixers: vane mix and gimbal map\n");
  float o[4];
  tvc::mixMonocopter(0.5f, 0.f, 0.f, o);
  NEAR(o[0], -0.5f, 1e-6f, "roll: vane 1"); NEAR(o[2], 0.5f, 1e-6f, "roll: vane 3"); NEAR(o[1], 0.f, 1e-6f, "roll: vane 2");
  tvc::mixMonocopter(0.f, 0.f, 0.3f, o);
  for (int i = 0; i < 4; ++i) NEAR(o[i], 0.3f, 1e-6f, "yaw: all vanes equal");
  tvc::mixMonocopter(1.f, 1.f, 1.f, o);
  for (int i = 0; i < 4; ++i) CHECK(std::fabs(o[i]) <= 1.f + 1e-6f, "saturated mix within +-1");
  tvc::GimbalMap g;
  NEAR(g.toServoDeg(5.f), 10.f, 1e-6f, "5 deg gimbal -> 10 deg servo (2:1)");
  NEAR(g.toUs(5.f), 1600.f, 1e-3f, "5 deg gimbal -> 1600 us");
  NEAR(g.toServoDeg(20.f), 13.f, 1e-6f, "software limit 6.5 deg -> 13 deg servo");
}

static void test_coax_mixer() {
  std::printf("mixers: coaxial pair\n");
  float o[2];
  tvc::mixCoax(0.5f, 0.1f, o);
  NEAR(o[0], 0.6f, 1e-6f, "upper motor up"); NEAR(o[1], 0.4f, 1e-6f, "lower motor down");
  tvc::mixCoax(0.05f, 0.5f, o);
  CHECK(o[1] >= -1e-6f && o[0] <= 0.1f + 1e-6f, "spin limited near zero throttle");
  tvc::mixCoax(0.95f, -0.5f, o);
  CHECK(o[0] >= 0.9f - 1e-6f && o[1] <= 1.f + 1e-6f, "spin limited near full throttle");
}

static void test_flight_sequence() {
  std::printf("flight state: nominal hop\n");
  using namespace tvc;
  FlightStateMachine fsm;
  FlightInputs in;
  const float dt = 0.01f;
  auto run = [&](float secs) { for (float t = 0; t < secs; t += dt) fsm.update(in, dt); };

  in.armSwitch = true; in.rbfInserted = true; run(0.5f);
  CHECK(fsm.state() == FlightState::Safe, "stays SAFE while the RBF pin is in");
  in.rbfInserted = false; run(0.1f);
  CHECK(fsm.state() == FlightState::Armed, "ARMED with switch on and RBF removed");
  CHECK(!fsm.motorsEnabled() && !fsm.gimbalEnabled(), "motors and gimbal off in ARMED");
  in.throttle = 0.3f; run(0.3f);
  CHECK(fsm.state() == FlightState::Flight, "throttle up enters FLIGHT");
  CHECK(fsm.motorsEnabled() && fsm.gimbalEnabled(), "motors and gimbal on in FLIGHT");
  in.throttle = 0.0f; run(1.5f);
  CHECK(fsm.state() == FlightState::Armed, "idle throttle after landing returns to ARMED");
}

static void test_flight_abort_and_arming_rules() {
  std::printf("flight state: abort and arming rules\n");
  using namespace tvc;
  FlightStateMachine fsm;
  FlightInputs in; in.armSwitch = true; in.rbfInserted = false; in.tiltDeg = 20.f;
  for (int i = 0; i < 50; ++i) fsm.update(in, 0.01f);
  CHECK(fsm.state() == FlightState::Safe, "refuses to arm when tilted 20 deg");
  in.tiltDeg = 2.f; in.throttle = 0.3f;
  for (int i = 0; i < 50; ++i) fsm.update(in, 0.01f);
  CHECK(fsm.state() == FlightState::Safe, "refuses to arm with throttle up");
  in.throttle = 0.f;
  for (int i = 0; i < 50; ++i) fsm.update(in, 0.01f);
  CHECK(fsm.state() == FlightState::Armed, "arms when vertical with throttle low");
  in.throttle = 0.4f; for (int i = 0; i < 30; ++i) fsm.update(in, 0.01f);
  CHECK(fsm.state() == FlightState::Flight, "flight");
  in.tiltDeg = 40.f; fsm.update(in, 0.01f);
  CHECK(fsm.state() == FlightState::Abort, "tilt > 35 deg aborts");
  CHECK(!fsm.motorsEnabled() && !fsm.gimbalEnabled(), "abort: motors off, gimbal off");
  in.tiltDeg = 0.f; in.armSwitch = false; fsm.update(in, 0.01f);
  CHECK(fsm.state() == FlightState::Safe, "disarm returns to SAFE");

  FlightStateMachine f2; FlightInputs i2; i2.armSwitch = true; i2.rbfInserted = false;
  for (int i = 0; i < 20; ++i) f2.update(i2, 0.01f);
  i2.throttle = 0.4f; for (int i = 0; i < 30; ++i) f2.update(i2, 0.01f);
  i2.rcOk = false; f2.update(i2, 0.01f);
  CHECK(f2.state() == FlightState::Abort, "link loss in FLIGHT aborts (motors cut)");
}

static void test_crsf() {
  std::printf("crsf: decodes a packed RC frame and rejects a corrupt one\n");
  using namespace tvc;
  uint16_t ch[16]; for (int i = 0; i < 16; ++i) ch[i] = (uint16_t)(172 + i * 100);
  uint8_t frame[26] = {0xC8, 24, 0x16};
  uint32_t acc = 0; int bits = 0, pos = 3;
  for (int i = 0; i < 16; ++i) {
    acc |= (uint32_t)ch[i] << bits; bits += 11;
    while (bits >= 8) { frame[pos++] = acc & 0xFF; acc >>= 8; bits -= 8; }
  }
  frame[25] = crsfCrc8(&frame[2], 23);
  CrsfParser p; bool got = false;
  for (int i = 0; i < 26; ++i) got = p.feed(frame[i]) || got;
  CHECK(got, "frame decoded");
  for (int i = 0; i < 16; ++i) CHECK(p.ticks[i] == ch[i], "channel value round-trips");
  NEAR(CrsfParser::ticksToUs(992), 1500.f, 0.5f, "992 ticks = 1500 us");
  frame[10] ^= 0x55; CrsfParser q; got = false;
  for (int i = 0; i < 26; ++i) got = q.feed(frame[i]) || got;
  CHECK(!got && q.crcErrors == 1, "corrupt frame rejected");
}

static void test_manual_mode() {
  std::printf("manual mode (MC-1, no IMU): arming, failsafe, vane scaling\n");
  using namespace tvc;
  ManualMode m;
  ManualInput in; in.linkOk = true;
  in.armSwitchUs = 2000.f; in.throttle = 0.f;
  CHECK(!m.update(in).armed, "switch already on at start never arms (must be seen off first)");
  in.armSwitchUs = 1000.f; m.update(in);
  in.armSwitchUs = 2000.f; in.throttle = 0.5f;
  CHECK(!m.update(in).armed, "throttle up refuses to arm");
  in.throttle = 0.f;
  ManualOutput o = m.update(in);
  CHECK(o.armed && o.motorUs == 1000.f, "arms with switch on and throttle low; motor still at idle pulse");
  in.throttle = 0.5f; in.roll = 1.f; in.pitch = 0.f; in.yaw = 0.f;
  o = m.update(in);
  NEAR(o.motorUs, 1500.f, 0.01f, "throttle maps 1000..2000 us");
  CHECK(o.vane[0] < 0.f && o.vane[2] > 0.f && std::fabs(o.vane[1]) < 1e-6f, "roll deflects vanes 1 and 3 in opposite directions, 2 and 4 stay");
  in.throttle = 0.08f;
  o = m.update(in);
  CHECK(o.armed && o.vane[0] == 0.f && o.vane[2] == 0.f, "vanes centred below the minimum authority throttle");
  in.throttle = 0.9f; in.roll = 1.f;
  const float hi = std::fabs(m.update(in).vane[0]);
  in.throttle = 0.3f;
  const float lo = std::fabs(m.update(in).vane[0]);
  CHECK(lo > hi, "vane command is scaled up at low throttle and down at high throttle");
  in.linkOk = false;
  o = m.update(in);
  CHECK(!o.armed && o.motorUs == 1000.f && o.vane[0] == 0.f && o.vane[1] == 0.f, "link loss: motor off, vanes centred");
  in.linkOk = true;
  CHECK(m.update(in).armed == false, "does not re-arm by itself after a link loss with the switch still on");
  in.armSwitchUs = 1000.f; m.update(in);
  in.armSwitchUs = 2000.f; in.throttle = 0.f;
  CHECK(m.update(in).armed, "re-arms only after the switch is cycled with the throttle low");
  NEAR(ManualMode::expoCurve(0.5f, 0.f), 0.5f, 1e-6f, "expo 0 is linear");
  CHECK(ManualMode::expoCurve(0.5f, 0.5f) < 0.5f && ManualMode::expoCurve(1.f, 0.5f) == 1.f, "expo softens the centre and keeps full travel");
  ManualConfig c; c.yawTrim = 0.2f; ManualMode t(c);
  ManualInput x; x.linkOk = true; x.armSwitchUs = 1000.f; t.update(x);
  x.armSwitchUs = 2000.f; t.update(x);
  x.throttle = 0.45f; o = t.update(x);
  bool allEqual = true; for (int i = 1; i < 4; ++i) allEqual = allEqual && std::fabs(o.vane[i] - o.vane[0]) < 1e-6f;
  CHECK(allEqual && o.vane[0] > 0.19f, "yaw trim moves all four vanes together");
}


// Run the phone logic for `seconds` at 250 Hz with a fixed input; returns the last output.
static tvc::PhoneOutput runPhone(tvc::PhoneMode& m, tvc::PhoneInput in, float seconds) {
  tvc::PhoneOutput o;
  in.dt = 0.004f;
  for (int i = 0; i < (int)(seconds / in.dt); ++i) o = m.update(in);
  return o;
}

static void test_phone_mode() {
  std::printf("phone mode (MC-1, web app): arming, smooth throttle, direction wheel, kill, failsafe\n");
  using namespace tvc;
  PhoneConfig cfg;
  {
    PhoneMode m(cfg);
    PhoneInput in; in.msSinceCmd = 10; in.armReq = true;
    CHECK(!m.update(in).armed, "arm switch already on at power-up never arms (must be seen off first)");
    in.armReq = false; m.update(in);
    in.armReq = true; in.throttle = 0.30f;
    CHECK(!m.update(in).armed, "arming is refused with the throttle up");
    in.throttle = 0.f;
    PhoneOutput o = m.update(in);
    CHECK(o.armed && o.state == PhoneState::Armed && o.motorUs == 1000.f, "arms with the throttle at zero; motor stays at the idle pulse");
  }
  {
    // smooth ramps: a step to 60 % takes about 2 s up, and the way down is limited too
    PhoneMode m(cfg);
    PhoneInput in; in.msSinceCmd = 5; in.armReq = false; m.update(in);
    in.armReq = true; m.update(in);
    in.throttle = 0.6f;
    PhoneOutput o = runPhone(m, in, 0.5f);
    NEAR(o.throttle, 0.15f, 0.01f, "throttle ramps at the up rate (0.30 per second), no step");
    o = runPhone(m, in, 2.0f);
    NEAR(o.throttle, 0.6f, 1e-4f, "reaches the target");
    NEAR(o.motorUs, 1600.f, 0.2f, "throttle maps to 1000..2000 us");
    in.throttle = 0.f;
    o = runPhone(m, in, 0.5f);
    NEAR(o.throttle, 0.3f, 0.01f, "descends at the down rate (0.60 per second)");
    in.throttle = 1.f; in.limit = 0.5f;
    o = runPhone(m, in, 5.f);
    NEAR(o.throttle, 0.5f, 1e-4f, "the app's throttle limit caps the throttle");
  }
  {
    // direction wheel -> vanes (the sign convention of src/sim/mixer.js)
    PhoneMode m(cfg);
    float v[4];
    m.mixWheel(0.f, 1.f, 0.f, 1.f, 0.f, 0.f, v);
    CHECK(std::fabs(v[0]) < 1e-6f && std::fabs(v[2]) < 1e-6f, "wheel forward: front and rear vanes stay");
    CHECK(v[1] > 0.1f && v[3] < -0.1f && std::fabs(v[1] + v[3]) < 1e-6f, "wheel forward: right vane +, left vane - (rearward force below the CG = nose down)");
    m.mixWheel(1.f, 0.f, 0.f, 1.f, 0.f, 0.f, v);
    CHECK(std::fabs(v[1]) < 1e-6f && std::fabs(v[3]) < 1e-6f, "wheel right: right and left vanes stay");
    CHECK(v[0] < -0.1f && v[2] > 0.1f && std::fabs(v[0] + v[2]) < 1e-6f, "wheel right: front vane -, rear vane + (roll right)");
    float a[4], b[4];
    m.mixWheel(0.f, 1.f, 0.f, 1.f, 0.f, 0.f, a);
    m.mixWheel(0.f, -1.f, 0.f, 1.f, 0.f, 0.f, b);
    CHECK(std::fabs(a[1] + b[1]) < 1e-6f && std::fabs(a[3] + b[3]) < 1e-6f, "wheel backward is the mirror of forward");
    m.mixWheel(0.02f, 0.02f, 0.f, 1.f, 0.f, 0.f, v);
    CHECK(v[0] == 0.f && v[1] == 0.f && v[2] == 0.f && v[3] == 0.f, "the dead zone ignores a tiny wheel offset");
    m.mixWheel(3.f, 4.f, 0.f, 1.f, 0.f, 0.f, v);   // far outside the disc: clipped to radius 1, direction kept
    float ref[4]; m.mixWheel(0.6f, 0.8f, 0.f, 1.f, 0.f, 0.f, ref);
    CHECK(std::fabs(v[0] - ref[0]) < 1e-6f && std::fabs(v[1] - ref[1]) < 1e-6f, "a wheel outside the unit disc is clipped, the direction is kept");
    m.mixWheel(0.f, 0.f, 1.f, 1.f, 0.f, 0.f, v);
    bool same = true; for (int i = 1; i < 4; ++i) same = same && std::fabs(v[i] - v[0]) < 1e-6f;
    CHECK(same && v[0] > 0.1f, "yaw moves all four vanes the same way");
    m.mixWheel(0.f, 0.f, 0.f, 1.f, 0.f, 0.f, v);
    CHECK(v[0] == 0.f && v[1] == 0.f && v[2] == 0.f && v[3] == 0.f, "wheel centred: all vanes centred");
  }
  {
    // vanes: centred while armed at low throttle, scaled with throttle, preview when disarmed
    PhoneMode m(cfg);
    PhoneInput in; in.msSinceCmd = 5; in.wheelX = 1.f;
    PhoneOutput o = m.update(in);
    CHECK(!o.armed && std::fabs(o.vane[0]) > 0.1f, "disarmed: the vanes follow the wheel (bench check, motor off)");
    CHECK(o.motorUs == 1000.f, "disarmed: motor at the idle pulse");
    in.armReq = true; m.update(in);        // first sample with the switch on after power-up: not armed, the switch was never off
    in.armReq = false; m.update(in);
    in.armReq = true; m.update(in);
    in.throttle = 0.08f; o = runPhone(m, in, 1.f);
    CHECK(o.armed && o.vane[0] == 0.f && o.vane[2] == 0.f, "armed at idle: vanes centred (too little prop wash to steer)");
    in.throttle = 0.9f; o = runPhone(m, in, 4.f);
    const float hi = std::fabs(o.vane[0]);
    in.throttle = 0.3f; o = runPhone(m, in, 4.f);
    CHECK(std::fabs(o.vane[0]) > hi, "vane command is scaled up at low throttle and down at high throttle");
  }
  {
    // link loss: ramp down, vanes centred, then disarm; no automatic re-arm
    PhoneMode m(cfg);
    PhoneInput in; in.msSinceCmd = 5; m.update(in);
    in.armReq = true; m.update(in);
    in.throttle = 0.5f; PhoneOutput o = runPhone(m, in, 3.f);
    CHECK(o.armed && std::fabs(o.throttle - 0.5f) < 1e-3f, "hovering at 50 %");
    in.msSinceCmd = 1000; in.wheelX = 1.f;
    o = runPhone(m, in, 0.5f);
    CHECK(o.state == PhoneState::Failsafe && o.armed && o.throttle < 0.5f && o.throttle > 0.1f, "link lost: failsafe ramps the throttle down smoothly");
    CHECK(o.vane[0] == 0.f && o.vane[1] == 0.f && o.vane[2] == 0.f && o.vane[3] == 0.f, "link lost: vanes centred");
    in.msSinceCmd = 3000; o = m.update(in);
    CHECK(!o.armed && o.motorUs == 1000.f, "no link for 2.5 s: disarmed, motor off");
    in.msSinceCmd = 5; o = runPhone(m, in, 0.2f);
    CHECK(!o.armed, "does not re-arm by itself when the link returns with the arm switch still on");
    in.armReq = false; m.update(in);
    in.armReq = true; in.throttle = 0.f; in.wheelX = 0.f;
    CHECK(m.update(in).armed, "re-arms after the switch is cycled with the throttle at zero");
  }
  {
    // kill: motor off at once, stays off until the arm switch is cycled
    PhoneMode m(cfg);
    PhoneInput in; in.msSinceCmd = 5; m.update(in);
    in.armReq = true; m.update(in);
    in.throttle = 0.4f; runPhone(m, in, 2.f);
    in.kill = true;
    PhoneOutput o = m.update(in);
    CHECK(!o.armed && o.motorUs == 1000.f && o.state == PhoneState::Killed, "kill: motor off in one step, no ramp");
    in.kill = false; in.throttle = 0.f;
    CHECK(!m.update(in).armed, "after a kill the vehicle stays disarmed while the arm switch is on");
    in.armReq = false; m.update(in);
    in.armReq = true;
    CHECK(m.update(in).armed, "and can be armed again after the switch is cycled");
  }
}


static void test_tvc1() {
  std::printf("tvc1: gimbal stabilisation of a simulated single-motor vehicle\n");
  using namespace tvc;
  Tvc1Mode m;
  PhoneInput in; in.dt = 0.004f; in.msSinceCmd = 5;
  m.update(in, true, true, 0, 0, 0, 0);
  in.armReq = true; m.update(in, true, true, 0, 0, 0, 0);
  in.throttle = 0.7f;
  for (int i = 0; i < 1000; ++i) m.update(in, true, true, 0, 0, 0, 0);
  // plant: lean'' = (T h / I) * swing, T = 5.9 N, h = 0.027 m, I = 0.0035 kg m^2  ->  45.5 per second^2; servo lag 60 ms
  float lean = 8.f, rate = 0.f, servo = 0.f;
  Tvc1Output o;
  for (int i = 0; i < 1500; ++i) {                      // 6 s
    o = m.update(in, true, true, lean, 0, rate, 0);
    servo += (o.swingFront - servo) * (0.004f / 0.06f);
    rate += 45.5f * servo * 0.004f;
    lean += rate * 0.004f;
  }
  CHECK(std::fabs(lean) < 0.5f && std::fabs(rate) < 2.f, "an 8 degree lean is recovered and settles (60 ms servo lag)");
  Tvc1Mode s;
  PhoneInput b; b.dt = 0.1f; b.msSinceCmd = 5;
  o = s.update(b, true, true, 0, 5.f, 0, 0);
  CHECK(o.swingRight < 0.f && std::fabs(o.swingFront) < 1e-6f, "lean right: the prop end swings left");
  b.wheelY = 1.f;
  for (int i = 0; i < 5; ++i) o = s.update(b, false, false, 0, 0, 0, 0);
  NEAR(o.swingFront, 8.f, 1e-4f, "bench mode: full wheel is the full gimbal angle");
  CHECK(!o.flight.armed && o.flight.motorUs == 1000.f, "disarmed: motor off");
  Tvc1Mode n;
  PhoneInput a; a.dt = 0.004f; a.msSinceCmd = 5; n.update(a, true, false, 0, 0, 0, 0);
  a.armReq = true;
  CHECK(!n.update(a, true, false, 0, 0, 0, 0).flight.armed, "stabilised mode never arms without the IMU");
  Tvc1Mode k;
  a.armReq = false; k.update(a, true, true, 0, 0, 0, 0); a.armReq = true; CHECK(k.update(a, true, true, 0, 0, 0, 0).flight.armed, "arms level with IMU");
  o = k.update(a, true, true, 40.f, 0, 0, 0);
  CHECK(o.tiltAbort && !o.flight.armed && o.flight.motorUs == 1000.f, "more than 30 degrees of lean stops the motor");
}

// Simulated vehicle, one axis: thrust-proportional gimbal torque, servo lag, noisy gyro, off-centre weight.
using namespace tvc;
template <class Mode>
static float simulate(Mode& m, float throttle, float disturbance, float* peakSwing) {
  PhoneInput in; in.dt = 0.004f; in.msSinceCmd = 5;
  m.update(in, true, true, 0, 0, 0, 0);
  in.armReq = true; m.update(in, true, true, 0, 0, 0, 0);
  in.throttle = throttle;
  for (int i = 0; i < 1000; ++i) m.update(in, true, true, 0, 0, 0, 0);   // spool up on the stand
  float lean = 5.f, rate = 0.f, servo = 0.f, late = 0.f;
  for (int i = 0; i < 2000; ++i) {                                        // 8 s free
    const float noise = (i % 2 ? 1.5f : -1.5f);
    const Tvc1Output o = m.update(in, true, true, lean, 0, rate + noise, 0);
    servo += (o.swingFront - servo) * 0.004f / 0.05f;
    rate += (70.f * (throttle / 0.6f) * servo + disturbance) * 0.004f;
    lean += rate * 0.004f;
    if (peakSwing) *peakSwing = std::max(*peakSwing, std::fabs(o.swingFront));
    if (i >= 1500) late = std::max(late, std::fabs(lean));
  }
  return late;                                                            // worst lean in the last 2 s
}

static void test_tvc4() {
  for (float thr : {0.45f, 0.6f, 0.8f}) {
    Tvc4Mode m;
    float peak = 0;
    const float left = simulate(m, thr, 40.f, &peak);
    std::printf("  V4 throttle %.2f: lean left after 6 s %.2f deg, peak swing %.1f deg\n", thr, left, peak);
    CHECK(left < 0.5f, "V4 recovers from 5 degrees with off-centre weight");
    CHECK(peak <= 8.f + 1e-4f, "V4 stays inside the gimbal");
    Tvc1Config c; c.kp = 0.35f; c.kd = 0.11f; c.ki = 0.05f;
    Tvc1Mode old(c);
    std::printf("  V3 gains, same case: %.2f deg\n", simulate(old, thr, 40.f, nullptr));
  }
  Tvc4Mode n;
  PhoneInput a; a.dt = 0.004f; a.msSinceCmd = 5; n.update(a, true, false, 0, 0, 0, 0);
  a.armReq = true;
  CHECK(!n.update(a, true, false, 0, 0, 0, 0).flight.armed, "V4 never arms without the IMU in flight mode");
  Tvc4Mode k;
  a.armReq = false; k.update(a, true, true, 0, 0, 0, 0); a.armReq = true;
  CHECK(k.update(a, true, true, 0, 0, 0, 0).flight.armed, "V4 arms level");
  const Tvc1Output o = k.update(a, true, true, 40.f, 0, 0, 0);
  CHECK(o.tiltAbort && !o.flight.armed, "V4 stops the motors beyond 30 degrees");
}

int main() {
  test_crsf();
  test_pid_stabilises_double_integrator();
  test_pid_saturation_and_antiwindup();
  test_mahony_static_tilts();
  test_mahony_gyro_integration();
  test_nose_tilt();
  test_mixers();
  test_coax_mixer();
  test_flight_sequence();
  test_flight_abort_and_arming_rules();
  test_manual_mode();
  test_phone_mode();
  test_tvc1();
  test_tvc4();
  std::printf("\n%d checks, %d failed\n", g_run, g_fail);
  return g_fail ? 1 : 0;
}

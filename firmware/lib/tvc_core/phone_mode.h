// Phone flight logic: arming rules, smooth throttle ramps, kill and link-loss failsafe.
// Portable C++17, no Arduino calls, so it is covered by the host tests (firmware/test/host_tests.cpp).
// Used by Tvc1Mode and Tvc4Mode, which consume wheelX, wheelY and yaw.
#pragma once
#include <algorithm>
#include <cstdint>

namespace tvc {

struct PhoneConfig {
  float armMaxThrottle = 0.03f;   // arming needs the throttle (target and actual) below this
  float maxThrottle = 1.0f;       // hard cap in firmware; the app also sends its own limit (it starts at 50 %)
  float upRate = 0.30f;           // throttle slew limit, fraction of full throttle per second (a full climb takes about 3 s)
  float downRate = 0.60f;
  float failsafeRate = 0.50f;     // ramp-down rate once the link is lost
  uint32_t linkTimeoutMs = 400;   // no command for this long: failsafe ramp-down
  uint32_t disarmTimeoutMs = 2500;// no command for this long: disarmed
};

enum class PhoneState : uint8_t { Disarmed = 0, Armed = 1, Failsafe = 2, Killed = 3 };

struct PhoneInput {
  float dt = 0.004f;              // seconds since the previous update
  uint32_t msSinceCmd = 1000000;  // time since the last valid command from the phone
  bool armReq = false;            // the phone's arm switch (a toggle: on = wants to fly)
  bool kill = false;              // kill button: motor off at once, stays off until the arm switch is turned off
  float throttle = 0.f;           // target 0..1 (the app's slider)
  float limit = 1.f;              // the app's throttle limit 0..1
  float wheelX = 0.f, wheelY = 0.f;   // direction wheel, unit disc
  float yaw = 0.f;                // -1..1
};

struct PhoneOutput {
  PhoneState state = PhoneState::Disarmed;
  bool armed = false;
  float throttle = 0.f;           // actual (ramped) throttle 0..1
  float motorUs = 1000.f;         // ESC pulse
};

class PhoneMode {
 public:
  explicit PhoneMode(const PhoneConfig& c = PhoneConfig()) : c_(c) {}

  PhoneOutput update(const PhoneInput& in) {
    const bool linkOk = in.msSinceCmd < c_.linkTimeoutMs;
    const bool dead = in.msSinceCmd >= c_.disarmTimeoutMs;
    const float cap = std::clamp(std::min(in.limit, c_.maxThrottle), 0.f, 1.f);
    float target = std::clamp(in.throttle, 0.f, cap);

    // ---- arming: a rising edge of the app's arm switch, with the throttle low, after the switch has been seen off ----
    if (!in.armReq) { armed_ = false; seenOff_ = true; killed_ = false; }
    if (in.kill) { armed_ = false; killed_ = true; }
    if (dead) armed_ = false;
    if (!armed_ && in.armReq && seenOff_ && !killed_ && linkOk && target < c_.armMaxThrottle && thr_ < c_.armMaxThrottle) {
      armed_ = true;
      seenOff_ = false;                                       // a later re-arm needs the switch cycled off and on again
    }

    PhoneOutput o;
    if (!armed_) {
      thr_ = 0.f;
      o.state = killed_ ? PhoneState::Killed : PhoneState::Disarmed;
      return o;
    }

    // ---- armed: ramp the throttle ----
    float rateUp = c_.upRate, rateDown = c_.downRate;
    if (!linkOk) { target = 0.f; rateDown = c_.failsafeRate; }
    const float step = in.dt;
    if (thr_ < target) thr_ = std::min(target, thr_ + rateUp * step);
    else thr_ = std::max(target, thr_ - rateDown * step);
    thr_ = std::clamp(thr_, 0.f, 1.f);                         // a lowered limit is reached by the ramp, not by a jump

    o.armed = true;
    o.state = linkOk ? PhoneState::Armed : PhoneState::Failsafe;
    o.throttle = thr_;
    o.motorUs = 1000.f + thr_ * 1000.f;
    return o;
  }

  bool armed() const { return armed_; }
  float throttle() const { return thr_; }
  const PhoneConfig& config() const { return c_; }

 private:
  PhoneConfig c_;
  bool armed_ = false;
  bool seenOff_ = false;     // the arm switch must be seen off once (after power-up or a disarm) before it can arm
  bool killed_ = false;
  float thr_ = 0.f;
};

}  // namespace tvc

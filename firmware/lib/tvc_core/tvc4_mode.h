// V2 flight control for the two-axis gimbal. Same arming, ramps, kill and failsafe as the other builds (phone_mode.h).
// Compared with Tvc1Mode it adds:
//   * a cascade: lean error -> wanted lean rate (limited) -> gimbal swing from the rate error
//   * a low-pass on the gyro rate, so prop vibration does not reach the servos
//   * gain scheduling with throttle: more swing when there is less thrust
//   * an integrator that stops growing while the gimbal is at its limit
//   * gear backlash take-up: a small extra step in the direction of travel
// Portable C++17, covered by the host tests with a simulated vehicle.
// Directions are those of tvc1_mode.h: lean = top of the vehicle, swing = prop end.
#pragma once
#include <algorithm>
#include <cmath>
#include "tvc1_mode.h"

namespace tvc {

struct Tvc4Config {
  float ka = 2.8f;              // wanted lean rate (deg/s) per degree of lean error
  float kr = 0.12f;             // degrees of swing per deg/s of rate error
  float ki = 0.15f;             // degrees of swing per second per deg/s of rate error
  float maxRate = 40.f;         // deg/s
  float iLimitDeg = 2.5f;
  float gyroHz = 35.f;          // low-pass corner for the lean rates
  float refThrottle = 0.6f;     // throttle at which the gains apply unchanged
  float schedMin = 0.7f, schedMax = 1.6f;
  float backlashDeg = 0.3f;     // total play measured at the nozzle; 0 switches the take-up off
  float limitDeg = 8.f;
  float slewDegPerS = 150.f;
  float maxLeanDeg = 4.f;
  float abortLeanDeg = 30.f;
  float minControlThrottle = 0.15f;
};

class Tvc4Mode {
 public:
  explicit Tvc4Mode(const Tvc4Config& c = Tvc4Config(), const PhoneConfig& p = PhoneConfig()) : c_(c), phone_(p) {}
  Tvc4Config& config() { return c_; }       // change only while disarmed
  bool armed() const { return phone_.armed(); }

  Tvc1Output update(PhoneInput in, bool stabilise, bool imuOk, float leanFront, float leanRight, float rateFront, float rateRight) {
    Tvc1Output o;
    if (stabilise && !imuOk) in.kill = in.kill || phone_.armed();
    if (stabilise && !imuOk && !phone_.armed()) in.armReq = false;
    if (stabilise && phone_.armed() && (std::fabs(leanFront) > c_.abortLeanDeg || std::fabs(leanRight) > c_.abortLeanDeg)) { in.kill = true; o.tiltAbort = true; }
    o.flight = phone_.update(in);

    const float a = in.dt / (in.dt + 1.f / (6.2831853f * c_.gyroHz));
    f_.rate += a * (rateFront - f_.rate);
    r_.rate += a * (rateRight - r_.rate);

    float x = std::clamp(in.wheelX, -1.f, 1.f), y = std::clamp(in.wheelY, -1.f, 1.f);
    if (o.flight.state == PhoneState::Failsafe) { x = 0.f; y = 0.f; }
    const bool active = stabilise && imuOk && o.flight.armed && o.flight.throttle > c_.minControlThrottle;
    float front = 0.f, right = 0.f;
    if (!stabilise) {
      front = y * c_.limitDeg;
      right = x * c_.limitDeg;
    } else if (imuOk) {
      const float sched = active ? std::clamp(c_.refThrottle / o.flight.throttle, c_.schedMin, c_.schedMax) : 1.f;
      front = axis(f_, leanFront - y * c_.maxLeanDeg, sched, active, in.dt);
      right = axis(r_, leanRight - x * c_.maxLeanDeg, sched, active, in.dt);
    }
    o.swingFront = drive(f_, front, active, in.dt);
    o.swingRight = drive(r_, right, active, in.dt);
    return o;
  }

 private:
  struct Axis { float rate = 0, i = 0, out = 0, last = 0, dir = 0; };

  float axis(Axis& s, float error, float sched, bool active, float dt) const {
    const float wanted = std::clamp(-c_.ka * error, -c_.maxRate, c_.maxRate);
    const float e = wanted - s.rate;
    if (!active) s.i = 0.f;
    const float u = sched * (c_.kr * e) + s.i;
    // grow the integrator only if the gimbal still has room in that direction
    if (active && !(u > c_.limitDeg && e > 0) && !(u < -c_.limitDeg && e < 0)) s.i = std::clamp(s.i + c_.ki * e * dt, -c_.iLimitDeg, c_.iLimitDeg);
    return std::clamp(sched * (c_.kr * e) + s.i, -c_.limitDeg, c_.limitDeg);
  }

  float drive(Axis& s, float target, bool active, float dt) const {
    // which way the gears are loaded: changes only after a real reversal, so noise does not toggle it
    if (target > s.last + 0.25f) { s.dir = 1.f; s.last = target; }
    else if (target < s.last - 0.25f) { s.dir = -1.f; s.last = target; }
    const float comp = active ? 0.5f * c_.backlashDeg * s.dir : 0.f;
    const float goal = std::clamp(target + comp, -c_.limitDeg, c_.limitDeg);
    const float step = c_.slewDegPerS * dt;
    s.out += std::clamp(goal - s.out, -step, step);
    return s.out;
  }

  Tvc4Config c_;
  PhoneMode phone_;
  Axis f_, r_;
};

}  // namespace tvc

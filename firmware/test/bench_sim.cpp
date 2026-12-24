// Runs the real bench program (firmware/rk1-c/src/main.cpp) against a simulated board: a clock,
// an ExpressLRS radio, an ICM-42688-P on SPI, the switches, servos and ESCs. One scenario per
// process, because the program keeps its state in statics.  Usage: bench_sim <scenario>
#include <cmath>
#include <cstdarg>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <deque>

#include "../rk1-c/src/main.cpp"

namespace {

uint32_t g_us = 1000;
std::deque<uint8_t> g_radio;
uint32_t g_wdtTimeoutUs = 0, g_wdtFedUs = 0;  // 0: watchdog not armed

int g_escDuty[2] = {0, 0};
float escUs(int i) { return g_escDuty[i] * 2500.f / 4095.f; }
bool motorsOff() { return escUs(0) < 1000.5f && escUs(1) < 1000.5f; }

// The chip would reset here. Exit 4 reports it, after showing what the motors were doing.
void checkWatchdog() {
  if (g_wdtTimeoutUs != 0 && g_us - g_wdtFedUs > g_wdtTimeoutUs) {
    std::printf("watchdog reset, motors were %s\n", motorsOff() ? "off" : "running");
    std::exit(4);
  }
}

int g_servoUs[2] = {0, 0};

struct Sim {
  bool radioOn = true, radioArm = false, pin = false, armPin = true, moving = false;
  float throttle = 0.f, roll = 0.f, pitch = 0.f;  // sticks: 0..1, -1..1, -1..1
  float tiltDeg = 0.f;                            // about the FRD y (pitch) axis
  float gyroDps = 0.f;                            // about the FRD y axis
  bool clipAccel = false, hang = false;
} sim;

// --- ICM-42688-P -----------------------------------------------------------------------------
bool g_csLow = false;
int g_byte = 0;
uint8_t g_reg = 0;
int16_t g_sample[6];
uint32_t g_noise = 1;

int16_t noisy(float v) {
  g_noise = g_noise * 1103515245u + 12345u;
  const long r = std::lround(v) + (long)((g_noise >> 16) % 5u) - 2;
  return (int16_t)(r > 32767 ? 32767 : (r < -32768 ? -32768 : r));
}

void sample() {
  const float a = sim.tiltDeg * 0.017453293f;
  const float wobble = sim.moving ? 40.f * std::sin(g_us * 2e-5f) : 0.f;  // dps
  g_sample[0] = noisy(2048.f * std::cos(a));                              // accel x: along the nose
  g_sample[1] = noisy(0.f);
  g_sample[2] = noisy(2048.f * std::sin(a));
  if (sim.clipAccel) g_sample[0] = 32767;
  g_sample[3] = noisy(0.f);
  g_sample[4] = noisy(16.4f * (sim.gyroDps + wobble));
  g_sample[5] = noisy(0.f);
}

// --- radio -----------------------------------------------------------------------------------
void sendFrame() {
  uint16_t ch[16];
  for (auto& c : ch) c = 992;
  auto ticks = [](float us) { return (uint16_t)std::lround((us - 880.f) / 0.625f); };
  ch[CH_ROLL] = (uint16_t)std::lround(992 + sim.roll * 819.5f);
  ch[CH_PITCH] = (uint16_t)std::lround(992 + sim.pitch * 819.5f);
  ch[CH_THROTTLE] = ticks(1000.f + 1000.f * sim.throttle);
  ch[CH_ARM] = ticks(sim.radioArm ? 2000.f : 1000.f);
  uint8_t f[26] = {0xC8, 24, 0x16};
  uint32_t acc = 0;
  int bits = 0, n = 3;
  for (int i = 0; i < 16; ++i) {
    acc |= (uint32_t)ch[i] << bits;
    bits += 11;
    while (bits >= 8) {
      f[n++] = acc & 0xFF;
      acc >>= 8;
      bits -= 8;
    }
  }
  f[25] = tvc::crsfCrc8(&f[2], 23);
  g_radio.insert(g_radio.end(), f, f + 26);
}

void run(float seconds) {  // the radio sends at 150 Hz, loop() is polled every 20 us
  static uint32_t nextFrame = 0;
  const uint32_t end = g_us + (uint32_t)(seconds * 1e6f);
  while (g_us < end) {
    if (sim.radioOn && g_us >= nextFrame) {
      sendFrame();
      nextFrame = g_us + 6667;
    }
    loop();
    g_us += 20;
    checkWatchdog();
  }
}


int g_failed = 0;
#define EXPECT(cond)                                                                             \
  do {                                                                                           \
    if (!(cond)) {                                                                               \
      std::printf("line %d: %s  [mode=%s faults=0x%02lx esc=%.0f/%.0f servo=%d/%d]\n", __LINE__, \
                  #cond, tvc_mode_name(mode), (unsigned long)safety.faults, escUs(0), escUs(1),  \
                  g_servoUs[0], g_servoUs[1]);                                                   \
      ++g_failed;                                                                                \
    }                                                                                            \
  } while (0)

void boot() {
  setup();
  run(0.2f);
}
void arm() {
  sim.radioArm = false;
  run(0.2f);
  sim.radioArm = true;
  run(0.8f);
}
void launch() {
  arm();
  sim.throttle = 0.5f;
  run(0.5f);
}

}  // namespace

// --- the Arduino API -------------------------------------------------------------------------
HardwareSerialStub Serial, Serial1, Serial2;
SPIClass SPI;
SPISettings::SPISettings(uint32_t, int, int) {}
void SPIClass::begin() {}
void SPIClass::beginTransaction(const SPISettings&) {}
void SPIClass::endTransaction() {}
uint8_t SPIClass::transfer(uint8_t v) {
  while (sim.hang) {  // a driver stuck waiting on the bus: loop() never returns
    g_us += 100;
    checkWatchdog();
  }
  if (!g_csLow) return 0;
  const int i = g_byte++;
  if (i == 0) {
    g_reg = v & 0x7F;
    if (g_reg == 0x1F) sample();
    return 0;
  }
  if (g_reg == 0x75) return 0x47;
  if (g_reg == 0x1F && i <= 12) {
    const uint16_t w = (uint16_t)g_sample[(i - 1) / 2];
    return (i - 1) % 2 ? (w & 0xFF) : (w >> 8);
  }
  return 0;
}

void pinMode(int, int) {}
void digitalWrite(int pin, int value) {
  if (pin == PIN_IMU_CS) {
    g_csLow = value == LOW;
    g_byte = 0;
  }
}
int digitalRead(int pin) {
  if (pin == PIN_RBF) return sim.pin ? LOW : HIGH;
  if (pin == PIN_ARM_SWITCH) return sim.armPin ? LOW : HIGH;
  return HIGH;
}
void analogWrite(int pin, int value) { g_escDuty[pin == PIN_ESC_UPPER ? 0 : 1] = value; }
void analogWriteResolution(int) {}
void analogWriteFrequency(int, float) {}
uint32_t micros() { return g_us++; }
uint32_t millis() { return g_us / 1000; }
void delayMicroseconds(uint32_t us) { g_us += us; }
void delay(uint32_t ms) {
  g_us += ms * 1000;
  if (g_us > 60000000u) {  // stuck in a wait loop at boot: report the outputs and stop
    std::printf("waiting, motors %s\n", motorsOff() ? "off" : "ON");
    std::exit(motorsOff() ? 3 : 1);
  }
}
int HardwareSerialStub::availableForWrite() { return 4096; }
void watchdogBegin(uint32_t ms) {
  g_wdtTimeoutUs = ms * 1000;
  g_wdtFedUs = g_us;
}
void watchdogFeed() { g_wdtFedUs = g_us; }
bool watchdogCausedReset() { return false; }
void Servo::attach(int, int, int) {}
void Servo::writeMicroseconds(int us) { g_servoUs[this == &servo1 ? 0 : 1] = us; }
void HardwareSerialStub::begin(uint32_t) {}
int HardwareSerialStub::available() { return this == &Serial1 ? (int)g_radio.size() : 0; }
int HardwareSerialStub::read() {
  if (this != &Serial1 || g_radio.empty()) return -1;
  const int b = g_radio.front();
  g_radio.pop_front();
  return b;
}
size_t HardwareSerialStub::println(const char*) { return 0; }
int HardwareSerialStub::printf(const char*, ...) { return 0; }

// --- scenarios -------------------------------------------------------------------------------
int main(int argc, char** argv) {
  const char* s = argc > 1 ? argv[1] : "";
  auto is = [&](const char* n) { return std::strcmp(s, n) == 0; };

  if (is("program_hangs_in_flight")) {
    boot();
    launch();
    EXPECT(mode == TVC_FLIGHT && !motorsOff() && g_wdtTimeoutUs != 0);
    sim.hang = true;
    run(1.f);
    EXPECT(!"the watchdog did not fire");
  } else if (is("fly_and_disarm")) {
    boot();
    EXPECT(mode == TVC_SAFE && motorsOff());
    launch();
    run(20.f);
    EXPECT(mode == TVC_FLIGHT);
    EXPECT(!motorsOff() && safety.faults == 0);
    sim.radioArm = false;
    run(0.05f);
    EXPECT(mode == TVC_SAFE && motorsOff());
  } else if (is("radio_switch_on_at_boot")) {
    sim.radioArm = true;
    boot();
    run(3.f);
    EXPECT(mode == TVC_SAFE);
    sim.throttle = 0.5f;
    run(1.f);
    EXPECT(motorsOff());
  } else if (is("radio_connects_late_with_switch_on")) {
    sim.radioOn = false;
    sim.radioArm = true;
    boot();
    run(2.f);
    sim.radioOn = true;
    run(3.f);
    EXPECT(mode == TVC_SAFE && motorsOff());
  } else if (is("radio_lost_in_flight")) {
    boot();
    launch();
    sim.radioOn = false;
    run(0.3f);
    EXPECT(mode == TVC_ABORT && motorsOff() && (safety.faults & TVC_FAULT_LINK));
    EXPECT(g_servoUs[0] == 1500 && g_servoUs[1] == 1500);
  } else if (is("tilted_while_armed")) {
    boot();
    arm();
    sim.gyroDps = 0.2f;  // sit a fifth of a degree off level for 30 s, as on a stand, then level it
    sim.tiltDeg = 0.2f;
    run(1.f);
    sim.gyroDps = 0.f;
    run(30.f);
    sim.gyroDps = -0.2f;
    sim.tiltDeg = 0.f;
    run(1.f);
    sim.gyroDps = 0.f;
    run(0.2f);
    sim.throttle = 0.5f;
    for (int i = 0; i < 200 && mode != TVC_FLIGHT; ++i) run(0.002f);
    EXPECT(mode == TVC_FLIGHT);
    // level and at rest: the first command in flight must be close to centre (+-6.5 deg is 130 us)
    EXPECT(std::abs(g_servoUs[0] - 1500) < 25);
  } else if (is("launch_while_tipped_over")) {
    boot();
    arm();
    sim.gyroDps = 50.f;
    run(1.f);
    sim.gyroDps = 0.f;
    sim.tiltDeg = 50.f;
    run(0.2f);
    sim.throttle = 0.5f;
    for (int i = 0; i < 200; ++i) {
      run(0.002f);
      if (!motorsOff()) break;
    }
    EXPECT(motorsOff());
    EXPECT(mode == TVC_ABORT);
  } else if (is("accelerometer_clips")) {
    boot();
    launch();
    sim.clipAccel = true;
    run(0.05f);
    EXPECT(mode == TVC_ABORT && motorsOff() && (safety.faults & TVC_FAULT_IMU_RANGE));
  } else if (is("moved_during_calibration")) {
    sim.moving = true;
    boot();  // must keep waiting with the motors off (exit code 3 from delay)
    EXPECT(!"calibration accepted a moving vehicle");
  } else if (is("pitch_stick_drives_pitch_axis")) {
    boot();
    launch();
    sim.pitch = 1.f;
    run(0.05f);
    EXPECT(std::abs(g_servoUs[0] - 1500) > 50 && std::abs(g_servoUs[1] - 1500) < 25);
  } else {
    std::printf("unknown scenario '%s'\n", s);
    return 2;
  }
  return g_failed ? 1 : 0;
}

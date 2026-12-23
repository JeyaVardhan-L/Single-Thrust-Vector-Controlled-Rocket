# Firmware

```
lib/tvc_core/     portable C++17 (no Arduino): PID, AHRS, mixers, CRSF, flight state, phone flight modes
lib/tvc_hal/      Teensy drivers: icm42688.h
lib/tvc_c/        plain C99 port of the simulator's estimator + cascaded PID (docs/controller-choice.md)
rocket/           PlatformIO project, RK-1 (Teensy 4.1)
rk1-c/            RK-1 bench program on lib/tvc_c (not yet built for the board; docs/bench-test.md)
v1/  v2/          PlatformIO projects for those builds (ESP32)
mech/             V3 to V7 mechanisms, one environment each (ESP32)
rocket-app/       the phone page the ESP32 builds serve
test/             host-side tests for tvc_core (g++) and tvc_c (cc, run by `uv run pytest`)
```

## Test the core on a PC

```bash
npm run test:firmware      # compiles test/host_tests.cpp with g++/clang++ and runs the checks
```

## Build for the hardware

```bash
pip install platformio
cd firmware/rocket         # or v1, v2, mech
pio run                    # build (in mech: pio run -e v3)
pio run -t upload          # flash the board
pio device monitor         # 115200 baud
```

## Rules

- Anything touching arming, failsafes, the state machine or the actuator maps gets a host test first.
- Update the wiring docs when a pin changes.
- Rocket gains in `main.cpp` must equal the PID-lab presets (`src/sim/attitude.js`) or say why not.

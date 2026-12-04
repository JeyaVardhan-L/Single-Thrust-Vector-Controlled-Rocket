# V2: build guide

The look of the [main rocket (RK-1)](../../web/rocket.html), on V1's geared gimbal, with a stiffer frame and a better controller.

[Dashboard and assembly view](../../web/v2.html) · [all cut and print files](../../hardware/v2/v2-files.zip) · [exploded drawing](../../hardware/v2/drawings/exploded.svg) · [circuit diagram](../../hardware/v2/drawings/circuit.svg)

![Exploded drawing](../../hardware/v2/drawings/exploded.svg)

## 1. What changed from V1

| | V1 | V2 |
|---|---|---|
| Legs tied together at | deck and plates | base plate, gimbal deck and a guard ring |
| Stack | plates glued on the legs | three plates on four M5 rods with tube spacers |
| Controller | one PD loop, 250 Hz | angle loop over rate loop, 500 Hz |
| Also | | gyro filter, gains follow throttle, integrator limit, gear play take-up, tuning from the phone |

In the simulation in `firmware/test/host_tests.cpp` (5 degree start, off-centre weight) V2 is within 0.05 degrees after 6 s; V1's gains still show 0.4 to 0.9 degrees. This compares the controllers on a simple model; real gains need tuning.

## 2. Mechanism and motors

Gimbal, gears, bearings and motor options are the same as V1: see [V1 sections 1 and 2](../v1/README.md). V2 is heavier (about 1.2 kg, estimate), so with 2 x A2212 1000KV plan a ground demo; hops need measured thrust of at least 1.5 x measured weight, which points to the 2216-class, 4S option.

## 3. Buy

Everything in [V1 section 3](../v1/README.md), plus: four M5 threaded rods 300 mm, eight M5 nuts (four nylock), about 1 m of tube with 8 mm outside and 6 mm bore, and **5 mm birch plywood, about 800 x 600 mm**.

## 4. Make

**Laser** (`hardware/v2/laser/`): `leg` x 4 (cut a spare), `gimbal-deck`, `guard-ring` (380 mm across), `plate-base`, `plate-battery`, and `plate-brain` x 2 (one is the lower stack plate). If your sheet is not 5.0 mm, set `t` in `scripts/cad/v1.mjs` and run `npm run v2`.

**3D print** (`hardware/v2/print/`), PETG: as V1 section 4.

**Spacers:** three lengths per rod, 85, 75 and 75 mm.

## 5. Assemble

Follow the [assembly view](../../web/v2.html#assembly). Set each gear mesh with a strip of paper, and check both axes before the frame goes on.

## 6. Wire and flash

![Circuit diagram](../../hardware/v2/drawings/circuit.svg)

| From | To |
|---|---|
| Battery + | power switch, then both ESCs, the BEC input and the 47 k resistor |
| Battery − | both ESCs, BEC, one common ground |
| ESC upper / lower, signal | GPIO25 / GPIO14 |
| ESC three motor wires | its motor (swap any two to reverse) |
| ESC red BEC wire | **not connected**; cover it |
| BEC 5 V | ESP32 VIN and both servo red wires |
| BEC GND | ESP32 GND, servo brown wires |
| Servo A (outer) / B (inner), signal | GPIO26 / GPIO27 |
| IMU VCC, GND, SDA, SCL | 3V3, GND, GPIO21, GPIO22 |
| 47 k to 10 k junction | GPIO34; other end of the 10 k to GND |

Code: [`firmware/v2`](https://github.com/JeyaVardhan-L/Single-Thrust-Vector-Controlled-Rocket/tree/main/firmware/v2).

```bash
cd firmware/v2
pio run -t upload      # change WIFI_PASS in include/config.h first
```

Join `TVC-V2` and open `http://192.168.4.1/`. Keep the rocket still at power-up. IMU flat, face up, X arrow to the front.

## 7. Checks, in order (propellers off until check 6)

| | Do | Must see |
|---|---|---|
| 1 | Bench mode, wheel centred | motors square to the frame; trim `SERVO*_CENTRE_US` |
| 2 | Wheel forward, then right | bottom motor swings front, then right; else flip `SERVO1_SIGN` / `SERVO2_SIGN` |
| 3 | Full wheel | about 8 degrees each way, no buzzing |
| 4 | Flight mode, tip by hand | bottom motor swings **against** the tip. If not, stop |
| 5 | Low throttle | motors turn opposite ways |
| 6 | Props on, strapped to a scale behind a shield | record thrust and weight |
| 7 | Hung on a swivel, flight mode | spin stops; else flip `YAW_SIGN` |

## 8. Tuning

Disarmed, open `http://192.168.4.1/tune`. Values are kept after power-off.

| Value | Start | Change |
|---|---|---|
| Rate gain | 0.12 | raise until it starts to buzz, then take off a third |
| Angle gain | 2.8 | raise for a quicker return; lower if it overshoots |
| Integral gain | 0.15 | raise if it settles leaning |
| Gear play | 0.3 | measure the free rock at the lower motor, in degrees |

Ground demo: bolt the feet to a board, clear 2 m around, stand behind a shield. For hops, tether from above and below.

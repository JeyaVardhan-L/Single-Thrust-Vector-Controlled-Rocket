# V2: build guide

*An experiment on the way to the [main rocket](../../web/rocket.html).*

This experiment keeps the look of the first concept (three plates, four splayed legs, a coaxial pair below) and replaces the mechanics with ones that tolerate a rough build.

[Dashboard and assembly view](../../web/v2.html) · [all cut and print files](../../hardware/v2/v2-files.zip) · [exploded drawing](../../hardware/v2/drawings/exploded.svg) · [assembled drawing](../../hardware/v2/drawings/assembled.svg)

![Exploded drawing](../../hardware/v2/drawings/exploded.svg)

## 1. Why this mechanism

| Choice | What it forgives | Basis |
|---|---|---|
| Counter-rotating pair on a two-axis gimbal | no anti-spin vanes; torque largely cancels | the same layout flies on the E-Rocket testbed ([arXiv 2512.06535](https://arxiv.org/abs/2512.06535)): motor pair on an inner axis inside an outer ring |
| Pushrods with a ball link at each end | crooked servo seats, levers that are not square: a ball link cannot bind | standard model-aircraft linkage |
| Pushrod length adjusted after assembly | position errors of several millimetres | |
| Both servos fixed to the frame | no moving wires, less swinging mass | |
| Pivots on 623ZZ bearings carry the thrust | the servos only steer, so small servos are enough | |
| 1.6 : 1 linkage reduction | a degree of servo play is only 0.6° at the motors | |
| Carbon rods in 16 mm deep printed sockets | rods cut a few millimetres wrong | |

Two published 3D-printed gimbals name play and pin wear as their weak points ([arXiv 2509.00061](https://arxiv.org/abs/2509.00061)): that is why the pivots here are bearings, and why you check them after hard landings. The E-Rocket is far more powerful than this build; it supports the layout, not these exact parts.

## 2. Buy

| Part | Qty |
|---|---|
| A2212 1000KV motor | 2 |
| 10 x 4.5 propeller, one CW and one CCW | 1 pair |
| 30 A ESC | 2 |
| MG90S metal-gear servo | 2 |
| 623ZZ bearing (3 x 10 x 4) | 4 |
| M2 ball link + M2 threaded rod ("RC pushrod set"), about 100 mm | 2 sets |
| 3S 1500 mAh LiPo, 35C | 1 |
| 5 V 3 A BEC | 1 |
| ESP32 DevKit and MPU-9250 or MPU-6050 | 1 each |
| Carbon tube Ø8 mm, about 2 m; carbon rod or tube Ø6 mm, 0.7 m | |
| 3 mm plywood or acrylic sheet, 350 x 120 mm | |

## 3. Rods to cut

| Rod | Diameter | Length | Qty |
|---|---|---|---|
| Gimbal spoke | 8 | 89 mm | 4 |
| Landing leg | 8 | 148 mm | 4 |
| Upright | 8 | 91 mm | 4 |
| Top strut | 8 | 99 mm | 4 |
| Stack rod | 6 | 156 mm | 4 |

Within 3 mm is fine. Cut carbon with a fine saw, wet, with a mask.

## 4. Make

**Laser** (`hardware/v2/laser/`): `plate-base`, `plate-battery`, `plate-brain`, one each, 110 x 110 mm. 3 mm plywood or acrylic.

**3D print** (`hardware/v2/print/`), PETG unless noted:

| Part | Qty | Settings |
|---|---|---|
| `gimbal-frame` (about 151 x 152 mm) | 1 | 5 walls, 40 % |
| `gimbal-ring`, `cradle` | 1 each | 5 walls, 50 % |
| `cradle-lever` | 1 | solid |
| `motor-plate` | 2 | solid |
| `knee-joint`, `elbow-joint`, `stack-joint` | 4 each | 4 walls, 40 % |
| `foot` | 4 | TPU if you have it |
| `plate-collar` | 8 | solid |

Print the cradle, ring and frame first and try bearings and servos in them. If a bearing is tight, warm it in; if loose, a drop of retaining compound.

**Screws:** M3 x 8 (motors, 8), M3 x 40 + nylock (cradle, 4), M3 x 16 self-tapping (pivots, 4), M3 x 8 self-tapping (joint clamps and collars, about 40), M2 x 8 self-tapping (servo ears, 4; ball links, 2), epoxy.

## 5. Assemble

Follow the [assembly view](../../web/v2.html#assembly) step by step; each step highlights the parts. The one rule: **dry-fit everything, level it on a flat table, then tighten and glue.**

## 6. Wire and flash

| ESP32 pin | To |
|---|---|
| 25 / 14 | upper / lower ESC |
| 26 | servo, outer axis (front/back) |
| 27 | servo, inner axis (left/right) |
| 21 / 22 | IMU SDA / SCL |
| 34 | battery divider (47 k / 10 k) |
| VIN, GND | BEC 5 V |

```bash
cd firmware/v2
pio run -t upload      # change WIFI_PASS in include/config.h first
```

Join `TVC-V2` and open `http://192.168.4.1/`. Keep the rocket still and level at power-up. IMU flat on the top plate, face up, X arrow to the front.

## 7. Checks, in order

| | Do (propellers off until check 6) | Must see |
|---|---|---|
| 1 | Bench mode, wheel centred | gimbal square. Trim pushrod length, then `SERVO*_CENTRE_US` |
| 2 | Wheel forward, then right | bottom motor swings to the front, then the right. Else flip `SERVO1_SIGN` / `SERVO2_SIGN` |
| 3 | Full wheel | about 8° of gimbal; nothing touches. Adjust `US_PER_DEG` if not |
| 4 | Flight mode, tip the rocket by hand | the bottom motor swings **against** the tip. If not, do not fly |
| 5 | Low throttle | motors turn opposite ways, both push down |
| 6 | Props on, strapped to a scale behind a shield | thrust at least **1.3 x the weight** |
| 7 | Hung on a swivel, flight mode | spin stops; else flip `YAW_SIGN` |

Then tether from above and below and raise the throttle limit in steps.

## 8. Numbers and limits

* Mass about 0.9 kg (estimate: weigh it). Coaxial thrust of this motor and prop on 3S about 1.2 to 1.4 kg (estimate: measure it).
* Prop clearance at ±8° on both axes, pushrod reach and part collisions are checked in CAD at nine poses (`npm test`). Servos move at most 13°.
* Gains (Kp 0.35, Kd 0.11) are starting values to tune on the tether.
* No design is fail-proof, and this one has not been proven in flight.

# V2: build guide

The current design: a two-axis geared gimbal carrying a contra-rotating motor pair, in a frame of four one-piece legs and four plates.

[Dashboard and assembly view](../../web/v2.html) · [all cut and print files](../../hardware/v2/v2-files.zip) · [exploded drawing](../../hardware/v2/drawings/exploded.svg) · [assembled drawing](../../hardware/v2/drawings/assembled.svg)

![Exploded drawing](../../hardware/v2/drawings/exploded.svg)

## 1. The mechanism

| Axis | Moves | Servo | Gears (module 1.5) | Reduction | Servo travel for ±8° |
|---|---|---|---|---|---|
| Inner (left/right) | motor cradle in the ring | B, on the ring | 40-tooth sector, 16-tooth pinion | 2.5 : 1 | ±20° |
| Outer (front/back) | ring in the frame | A, on the frame | 64-tooth sector, 16-tooth pinion | 4 : 1 | ±32° |

Why it is easy to set up and hard to upset:

* **Four 623ZZ bearings carry the thrust.** The gears only steer.
* **Coarse teeth** (module 1.5) tolerate a centre distance a few tenths of a millimetre wrong. The backlash is set by hand with a strip of paper between the teeth, then the servo is screwed tight.
* **The sectors are printed as part of the cradle and the ring**, so a gear cannot come loose from what it turns.
* **The pivot is midway between the motors**, so the moving unit is balanced and the servos hold very little.
* **Remaining play** is taken up by a thin elastic from each sector to a servo screw.
* **No linkages, ball joints or tube joints.** The frame is eight flat pieces.

The layout (contra-rotating pair on a two-axis gimbal) is the one flown by the much larger [E-Rocket testbed](https://arxiv.org/abs/2512.06535). The gears and frame here are this project's own and have not been flown.

## 2. Motors: what you have, and when to change

| | Motors | Expect | Good for |
|---|---|---|---|
| **Start here** | 2 x A2212 1000KV (yours), 1045 CW + CCW, 3S | about 1.2 to 1.4 kg of thrust (estimate) | ground demo: vectoring and throttle on a stand |
| **For hops** | 2 x 2216-class, about 880KV, 4S, 40 A ESCs, 1045 | more thrust; check the maker's table for your motor and prop | hops |

The cradle takes motors up to 28 mm across and 38 mm long on the 16 x 19 mm hole pattern, so a 2216-class motor with that pattern drops in. **Check the drawing of the exact motor before ordering.**

**Rule for hops:** measured thrust at least **1.5 x the measured weight**. Weight is about 1.0 kg (estimate). With the current motors you will probably be below the line: do the ground demo first, measure, then decide.

## 3. Buy

| Part | Qty |
|---|---|
| Motors and props (section 2) | 2 + one CW/CCW pair |
| ESC (30 A on 3S; 40 A on 4S) | 2 |
| MG90S metal-gear servo, with its double-arm horn | 2 |
| 623ZZ bearing (3 x 10 x 4) | 4 |
| LiPo, 3S 1500 to 2200 mAh (4S for the upgrade) | 1 |
| 5 V 3 A BEC, ESP32 DevKit, MPU-9250 or MPU-6050 | 1 each |
| **5 mm birch plywood**, about 600 x 600 mm | |
| M3 x 8 (motors 8), M3 x 40 + nylock (cradle 4), M3 x 16 (pivots 4), M3 x 30 + nylock (frame to deck 4), M2 x 8 self-tapping (servos 4, pinion horns 4, elastics 2), wood glue | |

Plywood matters: in 5 mm acrylic the frame weighs about 0.2 kg more and cracks on a hard landing. Use acrylic only for a ground demo.

## 4. Make

**Laser** (`hardware/v2/laser/`): `leg` x 4 (cut a spare; 450 x 142 mm, grain along the height), `gimbal-deck` (262 x 262 mm), `plate-base`, `plate-battery`, `plate-brain` (110 x 110 mm). Measure your sheet and set `D.t` in `scripts/cad/v2.mjs` if it is not 5.0 mm, then `npm run v2`.

**3D print** (`hardware/v2/print/`), PETG:

| Part | Qty | Settings |
|---|---|---|
| `gimbal-frame` | 1 | 5 walls, 40 % |
| `gimbal-ring`, `cradle` | 1 each | 5 walls, 50 %, 0.2 mm layers or finer for the teeth |
| `pinion` | 2 | solid (nylon if you can) |
| `motor-plate` | 2 | solid |
| `foot-boot` | 4 | TPU if you have it |

Print the ring, cradle and pinions with the gear teeth flat to the bed where you can; use supports under the sectors.

## 5. Assemble

Follow the [assembly view](../../web/v2.html#assembly). Two things decide how well it works:

1. **Set each gear mesh with a strip of paper** between the teeth, then tighten the servo screws.
2. **Check both axes by hand and with a servo tester** before the frame goes on: free, no tight spot, hardly any rattle.

## 6. Wire and flash

| ESP32 pin | To |
|---|---|
| 25 / 14 | upper / lower ESC |
| 26 | servo A (outer, front/back) |
| 27 | servo B (inner, left/right) |
| 21 / 22 | IMU SDA / SCL |
| 34 | battery divider (47 k / 10 k) |
| VIN, GND | BEC 5 V |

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
| 3 | Full wheel | about 8° each way, no buzzing; adjust `US_PER_DEG1` / `US_PER_DEG2` |
| 4 | Flight mode, tip by hand | bottom motor swings **against** the tip. If not, stop |
| 5 | Low throttle | motors turn opposite ways |
| 6 | Props on, strapped to a scale behind a shield | record thrust and weight |
| 7 | Hung on a swivel, flight mode | spin stops; else flip `YAW_SIGN` |

## 8. Ground demo, then hops

**Ground demo:** bolt the feet to a board, clear 2 m around, stand behind a shield. Show wheel steering (bench mode), self-levelling (flight mode, tilt the board gently) and smooth throttle.

**Hops:** only with thrust 1.5 x weight or more. Tether from above and below, travel limited to half a metre, raise the throttle limit in steps. Start with gains Kp 0.35, Kd 0.11 and expect to tune them.

## 9. Limits

No design is fail-proof, and this one has not been built or flown. The CAD check covers collisions and gear engagement over the gimbal range, not strength, vibration or real play.

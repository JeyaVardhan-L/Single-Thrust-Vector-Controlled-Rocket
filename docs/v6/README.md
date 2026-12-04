# V6: Top-lever pushrod gimbal

Long levers on the motor carrier, pulled by flat rods from high servo seats. A two-axis thrust-vectoring mechanism for one 28 mm class motor, tilting ±8° on both axes, clamped to a stand.

[Interactive 3D model](../../web/mech.html?m=v6) · [All print files (zip)](../../hardware/v6/v6-files.zip)

![assembled](../../hardware/v6/drawings/assembled.svg)

![exploded](../../hardware/v6/drawings/exploded.svg)

## Why you might build it
- Good: Long flat rods, nearly independent axes, room around the motor.
- Cost: Tall levers add height and can flex; print them solid.
- Servo travel for ±8° of tilt: A ±37.6°, B ±37.3°
- Pushrod length between hole centres: A 40.0 mm, B 40.0 mm

## Parts
Printed (PETG, 0.2 mm layers, 4 walls, 40 % infill):

| File | Part | Size (mm) |
|---|---|---|
| [base.stl](../../hardware/v6/print/base.stl) | Mounting ring + two high servo seats | 92 × 92 × 64 |
| [ring.stl](../../hardware/v6/print/ring.stl) | Gimbal ring | 50 × 50 × 10 |
| [carrier.stl](../../hardware/v6/print/carrier.stl) | Motor carrier with two levers | 39 × 34 × 99 |

Bought: 2212-class motor (28 mm, 16 × 19 mm M3 holes, for example 2200 KV), 5 inch propeller, 30 A ESC, ESP32 DevKit, MPU-6050 or MPU-9250, 3S LiPo, 5 V 3 A BEC, 2 × MG90S, 2 × pushrod (1.5 mm wire), 4 × M3 × 10 pivot screws, M3 × 6 motor screws, 47 kΩ and 10 kΩ resistors.

## Assembly
1. **Print.** Print the base (with the servo seats), ring and carrier. Print the carrier with at least 5 walls.
2. **Gimbal.** Hang the carrier in the ring on two M3 screws, then the ring in the mounting ring on two M3 screws. Tighten until there is no play but the gimbal still swings under its own weight.
3. **Servos.** Screw both servos to the high seats. Power the ESP32 and both servos, leave the wheel centred, and fit the horns so the mechanism sits straight.
4. **Rods.** Bend two pushrods from 1.5 mm steel wire with a Z-bend at each end, to the length in the guide. Hook each rod from the outer hole of a servo horn to the top of a lever.
5. **Motor.** Fit the motor under the carrier with four M3 × 6. Propeller off.

## Wiring
![circuit](../../hardware/v6/drawings/circuit.svg)

| From | To |
|---|---|
| Battery + / − | switch, ESC power, BEC input |
| BEC 5 V / GND | ESP32 VIN / GND, both servos red / brown |
| GPIO25 | ESC signal (leave the ESC's red 5 V wire unconnected) |
| GPIO26 | servo A signal |
| GPIO27 | servo B signal |
| GPIO21 / GPIO22 / 3V3 / GND | IMU SDA / SCL / VCC / GND |
| Battery + through 47 kΩ, 10 kΩ to GND | GPIO34 (battery voltage) |

## Controller code
[firmware/mech](../../firmware/mech) with environment `v6`:

```
cd firmware/mech
pio run -e v6 -t upload
```

Join the Wi-Fi network TVC-MECH and open http://192.168.4.1. In direct mode the wheel tilts the motor; in stabilise mode the IMU (mounted flat on the fixed part, arrow to +X) tilts it against the lean of the stand. The servo angles come from `mech_table.h`, generated from this CAD, so the linkage geometry is already corrected.

## Bench checks (propeller off)
1. Set `SERVO1_CENTRE_US` and `SERVO2_CENTRE_US` so the motor hangs straight.
2. Move the wheel right: the propeller end must move right. Forward: it must move forward. Flip `SERVO1_SIGN` or `SERVO2_SIGN` if not.
3. Sweep to the corners: no binding, no buzzing, no wire pulled tight.

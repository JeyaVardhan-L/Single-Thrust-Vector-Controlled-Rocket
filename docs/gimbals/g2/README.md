# Gimbal 2: Direct-drive yoke

Each servo shaft sits on its own gimbal axis: no gears and no rods (1 : 1). Two axes, ±8°. It is the steering heart of the [V4 build](../../v4/README.md).

[Interactive 3D model](../../../web/model.html?m=g2) · [All print files (zip)](../../../hardware/gimbals/g2/g2-files.zip)

![assembled](../../../hardware/gimbals/g2/drawings/assembled.svg)

![exploded](../../../hardware/gimbals/g2/drawings/exploded.svg)

## Why you might build it
- Good: Fewest parts, no linkage to adjust.
- Cost: Each servo takes the load on its shaft, and steering is only 1 : 1.
- Servo travel for ±8° of tilt: A ±8°, B ±8°

## Parts
Printed (PETG, 0.2 mm layers, 4 walls, 40 % infill):

| File | Part | Qty | Size (mm) |
|---|---|---|---|
| [base.stl](../../../hardware/gimbals/g2/print/base.stl) | Hanging yoke | 1 | 40 × 84 × 68 |
| [ring.stl](../../../hardware/gimbals/g2/print/ring.stl) | Gimbal ring + inner servo seat | 1 | 63 × 53 × 38 |
| [carrier.stl](../../../hardware/gimbals/g2/print/carrier.stl) | Motor carrier | 1 | 37 × 34 × 52 |
| [hub-b.stl](../../../hardware/gimbals/g2/print/hub-b.stl) | Inner drive hub | 1 | 5 × 7 × 7 |

Bought: 2212-class motor (28 mm, 16 × 19 mm M3 holes), 5 inch propeller, 30 A ESC, ESP32 DevKit, MPU-6050 or MPU-9250, 3S LiPo, 5 V 3 A BEC, 2 × MG90S, 2 × M3 × 10 pivot screws, M3 × 6 motor screws, 47 kΩ and 10 kΩ resistors.

## Assembly
1. **Print.** Print the parts listed below.
2. **Inner axis.** Screw servo B into the seat on the ring. Screw the inner hub to its horn, key the hub into the carrier, and fit the pivot screw opposite.
3. **Outer axis.** Screw servo A into the yoke arm, shaft toward the middle. Fix its horn to the boss on the ring, and fit the pivot screw through the other arm.
4. **Centre.** Power the ESP32 and both servos, leave the wheel centred, and fit the horns so the gimbal sits straight.
5. **Motor.** Fit the motor under the carrier with four M3 × 6. Propeller off.

## Wiring
![circuit](../../../hardware/gimbals/g2/drawings/circuit.svg)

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
[firmware/mech](../../../firmware/mech) with environment `v4`:

```
cd firmware/mech
pio run -e v4 -t upload
```

Join the Wi-Fi network TVC-MECH and open http://192.168.4.1. In direct mode the wheel tilts the thrust; in stabilise mode the IMU (flat, arrow to +X) tilts it against the lean. The servo angles come from `mech_table.h`, generated from this CAD, so the linkage geometry is already corrected.

## Bench checks (propellers off)
1. Set `SERVO1_CENTRE_US` and `SERVO2_CENTRE_US` so the motor hangs straight.
2. Move the wheel right: the lower end must move right. Forward: it must move forward. Flip `SERVO1_SIGN` or `SERVO2_SIGN` if not.
3. Sweep to the corners: no binding, no buzzing, no wire pulled tight.

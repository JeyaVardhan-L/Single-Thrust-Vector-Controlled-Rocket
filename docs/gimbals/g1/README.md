# Gimbal 1: Curved-gear gimbal

Two curved gear racks above the gimbal, driven by small pinions (3 : 1). Two axes, ±8°. It is the steering heart of the [V3 build](../../v3/README.md).

[Interactive 3D model](../../../web/model.html?m=g1) · [All print files (zip)](../../../hardware/gimbals/g1/g1-files.zip)

![assembled](../../../hardware/gimbals/g1/drawings/assembled.svg)

![exploded](../../../hardware/gimbals/g1/drawings/exploded.svg)

## Why you might build it
- Good: Fine steering and no rods to bend.
- Cost: Gear play, and the gears sit tall above the gimbal.
- Servo travel for ±8° of tilt: A ±24°, B ±24°

## Parts
Printed (PETG, 0.2 mm layers, 4 walls, 40 % infill):

| File | Part | Qty | Size (mm) |
|---|---|---|---|
| [base.stl](../../../hardware/gimbals/g1/print/base.stl) | Mounting ring + outer servo post | 1 | 69 × 77 × 66 |
| [ring.stl](../../../hardware/gimbals/g1/print/ring.stl) | Gimbal ring + inner servo post | 1 | 51 × 50 × 66 |
| [carrier.stl](../../../hardware/gimbals/g1/print/carrier.stl) | Motor carrier | 1 | 39 × 34 × 52 |
| [sector-outer.stl](../../../hardware/gimbals/g1/print/sector-outer.stl) | Outer curved gear, 48 teeth | 1 | 30 × 36 × 5 |
| [sector-inner.stl](../../../hardware/gimbals/g1/print/sector-inner.stl) | Inner curved gear, 48 teeth | 1 | 18 × 30 × 5 |
| [pinion-a.stl](../../../hardware/gimbals/g1/print/pinion-a.stl) | Outer pinion, 16 teeth | 1 | 27 × 27 × 5 |
| [pinion-b.stl](../../../hardware/gimbals/g1/print/pinion-b.stl) | Inner pinion, 16 teeth | 1 | 27 × 27 × 5 |

Bought: 2212-class motor (28 mm, 16 × 19 mm M3 holes), 5 inch propeller, 30 A ESC, ESP32 DevKit, MPU-6050 or MPU-9250, 3S LiPo, 5 V 3 A BEC, 2 × MG90S servo, 4 × M3 × 10 pivot screws, M3 × 6 motor screws, 47 kΩ and 10 kΩ resistors.

## Assembly
1. **Print.** Print the parts listed below.
2. **Gimbal.** Hang the carrier in the ring on two M3 screws, then the ring in the mounting ring on two M3 screws. Tighten until there is no play but the gimbal still swings under its own weight.
3. **Servos.** Screw servo B into the ring post and servo A into the mounting ring post. Press a pinion on each spline and fit the centre screw.
4. **Mesh.** Slide each servo until a strip of paper just passes between the teeth, then tighten. Move both axes by hand: no tight spot.
5. **Motor.** Fit the motor under the carrier with four M3 × 6. Propeller off.

## Wiring
![circuit](../../../hardware/gimbals/g1/drawings/circuit.svg)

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
[firmware/mech](../../../firmware/mech) with environment `v3`:

```
cd firmware/mech
pio run -e v3 -t upload
```

Join the Wi-Fi network TVC-MECH and open http://192.168.4.1. In direct mode the wheel tilts the thrust; in stabilise mode the IMU (flat, arrow to +X) tilts it against the lean. The servo angles come from `mech_table.h`, generated from this CAD, so the linkage geometry is already corrected.

## Bench checks (propellers off)
1. Set `SERVO1_CENTRE_US` and `SERVO2_CENTRE_US` so the motor hangs straight.
2. Move the wheel right: the lower end must move right. Forward: it must move forward. Flip `SERVO1_SIGN` or `SERVO2_SIGN` if not.
3. Sweep to the corners: no binding, no buzzing, no wire pulled tight.

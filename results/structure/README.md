# Will RK-1's gimbal hold?

Stress analysis of the three printed parts that carry the motor: the motor carrier, the gimbal ring and the gimbal
frame. It is a calculation on the CAD solids, not a test of a printed part.

```bash
uv run --group fea python scripts/fea/gimbal.py     # writes summary.json and gimbal.png
```

## Result

| Part and load case | Load | Peak stress | Moves | Margin across layers |
|---|---|---|---|---|
| Carrier, full thrust | 19.2 N | 1.4 MPa | 0.11 mm | 18 |
| Ring, full thrust | 19.2 N | 1.5 MPa | 0.12 mm | 17 |
| Frame, full thrust | 19.2 N | 0.5 MPa | 0.02 mm | 50 |
| Frame, hard landing (5 g) | 55 N | 0.2 MPa | 0.01 mm | 150 |
| Frame, servo jammed at stall | 33 N | 5.6 MPa | 0.8 mm | 4.4 |
| Carrier, servo jammed at stall | 33 N | 10.4 MPa | 1.1 mm | 2.4 |

Margin is yield strength divided by peak stress, using the weaker direction of a printed part (25 MPa).

![stress in each load case](gimbal.png)

## The fault it found, and the fix

The first run showed the two arms the pushrods pull on reaching **42 MPa and bending 4.5 mm** with a jammed servo: above
the strength of printed PETG across its layers, and at about the yield strength along them. They were 5 mm rods. Each
now has a web under it (`scripts/cad/rk1.mjs`), which brought the figures to 10.4 MPa and 1.1 mm and adds about 1 g.
The vehicle still passes its CAD checks. A mesh 25 % finer gave 10.1 MPa and 1.2 mm.

In normal flight the servos use a small fraction of that force. This case matters when something jams or a horn hits a
stop.

## What was assumed

- PETG: modulus 1.5 GPa and yield 39 MPa along the layers, from Prusament's data sheets
  ([PETG](https://cdn.shopify.com/s/files/1/1745/6181/files/PETG_TechSheet_ENG.pdf),
  [PETG V0](https://cdn.shopify.com/s/files/1/1745/6181/files/prusament-petg-v0-technical-data-sheet.pdf)). The
  25 MPa across layers and the Poisson ratio of 0.38 are assumptions.
- **Parts printed solid (100 % infill).** These three must be printed that way for the figures to hold.
- Loads: the motor maker's 19.2 N of thrust; the servo maker's 6.8 kg cm stall torque on a 20 mm horn; 5 g on the
  1.11 kg vehicle for a hard landing.
- Stress is read more than 2 mm away from where a load or support is applied, because a mathematically sharp support
  gives a stress that grows without limit as the mesh gets finer. The figure is the 99.9th percentile of the rest.
- The solver is checked against beam theory in `tests/test_fea.py`.

## What it does not cover

Vibration, fatigue, creep, heat from the motor, loose press fits, bad layer adhesion and crashes. The knees, legs,
braces and carbon tubes were not analysed, nor were the side-rod and top-lever builds. The 3 mm steel pins were only
estimated by hand: about 10 N each, roughly 11 MPa in bending, far below what steel takes.

**Before trusting it:** print one carrier, hang a weight of about 3.4 kg from the tip of one ear (33 N) and check that
it bends about 1 mm and springs back.

// The build guide of one vehicle, written from the same data as its print files.
export function guide(b, info) {
  const n = info.numbers, rel = '../..';
  const row = (cells) => `| ${cells.join(' | ')} |`;
  return `# ${b.name}: ${b.tagline.toLowerCase()}

${b.text}

[Interactive 3D model](${rel}/web/model.html?m=${b.id}) · [All print files (zip)](${rel}/hardware/${b.id}/${b.id}-files.zip)

![assembled](${rel}/hardware/${b.id}/drawings/assembled.svg)

![exploded](${rel}/hardware/${b.id}/drawings/exploded.svg)

> A design that passes its CAD checks, not yet built or flown. Mass and performance are computed, not measured.

## Numbers from the CAD

| Quantity | Value |
|---|---|
| Take-off mass (estimate) | ${n.mass_kg} kg |
| Thrust to weight | ${n.thrust_to_weight} |
| Height, stance | ${n.height_mm} mm, ${n.foot_width_mm} mm between neighbouring feet |
| Tip-over angle | ${n.tip_over_deg}° |
| Gimbal range | ±${info.gimbal_limit_deg}° per axis, servo travel ±${n.servo_travel_deg}° |
| Play from the linkage joints | ${n.backlash_deg === null ? 'no linkage; the servo gear play applies' : `${n.backlash_deg}°`} |
| Centre of mass above the gimbal pivot | ${n.lever_mm} mm |
| Motor assembly centre of mass from the pivot | ${n.gimbal_imbalance_mm} mm |
| Propeller clearance over the full tilt range | ${n.prop_clearance_mm} mm |
| Hover time (momentum theory) | about ${Math.round(n.hover_minutes)} min |

## Printed parts

PETG (feet in TPU), 0.2 mm layers, 4 walls, 40 % infill. The masses assume 70 % of solid.

| File | Part | Qty | Size (mm) | g each |
|---|---|---|---|---|
${info.printed.map((p) => row([`[${p.id}.stl](${rel}/hardware/${b.id}/print/${p.id}.stl)`, p.name, p.qty, p.size_mm.map(Math.round).join(' × '), p.g])).join('\n')}

## Bought parts

| Part | Qty | Note |
|---|---|---|
${b.buy.map(row).join('\n')}
${b.extraDoc ? `\n${b.extraDoc}` : ''}
## Assembly

${b.steps.map(([t, x], i) => `${i + 1}. **${t}.** ${x}`).join('\n')}

## Measure before flying

${b.measure.map((x) => `* ${x}`).join('\n')}

Then follow the [bench plan](${rel}/docs/bench-test.md) and the [safety rules](${rel}/docs/safety.md). Propellers off until
a step says otherwise.

## What the checks cover

No overlapping parts and no blocked motion over the tilt range, propeller clearance, nothing left unattached, every
print fits a 220 mm bed, balance, tip-over angle, thrust to weight, servo torque and linkage play. They do not cover strength in a
crash, vibration, airflow over the frame or anything a bench has to measure.
`;
}

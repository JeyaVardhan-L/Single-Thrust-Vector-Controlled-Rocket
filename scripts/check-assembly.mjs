// Places every printable part in the rocket and reports any interference.
//   npm run cad:assembly
import { checkAssembly, POSES } from './cad/assembly.mjs';

let bad = 0;
const rk = checkAssembly(POSES, () => {});
console.log(`RK-1: ${rk.solids} solids, ${rk.pairs} overlapping-box pairs over ${POSES.length} gimbal poses`);
for (const i of rk.issues) { bad++; console.log(`INTERFERENCE at (${i.pose.join(', ')}): ${i.a} / ${i.b} = ${i.mm3} mm3`); }
console.log(bad ? `${bad} interference(s)` : 'no interference');
process.exit(bad ? 1 : 0);

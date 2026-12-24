# Contributing

Keep the models, documents and firmware telling the same story.

## Source of truth

| Thing | Edit here | Then run |
|---|---|---|
| Geometry and parts | `scripts/cad/*.mjs` | `npm run cad`, `npm test`, `npm run screenshots` |
| Vehicle figures used by the simulator | `tvcsim/config/rk1.toml` | `uv run pytest`, then retune and rerun the benchmark |
| Flight-code parameters | generated | `uv run python -m tvcsim.cport` |
| Theory page | `app/theory/` | `npm run theory` |
| Pin assignments | `firmware/*/include/` | update `docs/wiring.md` |

`hardware/`, the build guides in `docs/rk1`, `docs/side`, `docs/top` and `firmware/mech/include/mech_table.h` are generated.
Do not edit them by hand.

## Workflow

1. Branch from `main`.
2. Make the change; run `npm test`, `npm run test:firmware` and `uv run pytest`.
3. Open a pull request. Say what was checked on hardware, if anything.

## Safety rule

A change that touches arming, failsafes, the flight-state machine or motor outputs needs a host test and a bench-test step.

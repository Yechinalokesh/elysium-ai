# ELYSIUM AI – Electrolyte R&D Intelligence Platform

A working prototype (React + TypeScript + Tailwind CSS) with three modules:

1. **Chemical Intelligence Library** – search LiPF6, LiFSI, EC, DEC, DMC, EMC, FEC; detail pages with formula, MW, density, purity, safety summary and source/verification status.
2. **Electrolyte Formulation Calculator** – salt mass from molarity, final volume, molecular weight and purity, with every step shown; EC/DEC ratio entry; missing solvent information is flagged, never invented; formulation history saved in the browser.
3. **AI Research Assistant** – chat interface that answers from the demo database and the calculator engine, explains results and lists missing parameters.

> **All chemical data is demonstration data.** It is illustrative, not verified against supplier SDS/CoA documents, and must not be used for real formulation or safety decisions. Only molecular weights are cross-checked automatically against their formulas.

The assistant is **rule-based and runs offline** – no API key, no external service, no language model. It declines to estimate properties that are not in the database.

## Install and run

Requires Node.js 18 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
```

Other scripts: `npm test` (calculation and assistant tests), `npm run typecheck`, `npm run build`, `npm run preview`.

## Publish on GitHub Pages

1. Create a GitHub repository and push this folder to the `main` branch.
2. In the repository go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Each push to `main` runs `.github/workflows/deploy.yml` and publishes the site at `https://<user>.github.io/<repo>/`.

The app uses relative asset paths and hash routing, so no extra configuration is needed. (After your first `npm install`, commit `package-lock.json` and you may switch the workflow to `npm ci`.)

## Calculation

```
V (L)      = V (mL) / 1000
n (mol)    = C × V
m_pure (g) = n × M
m_weigh(g) = m_pure / (P / 100)
```

Molarity is per litre of **final solution**, so the final volume is not the solvent volume. Absolute EC/DEC amounts are calculated only when the apparent salt volume contribution is supplied (volume ratio). Otherwise only the normalised ratio is shown and the missing inputs are listed. Solubility limits and temperature effects are not modelled.

## Project structure

```
src/data/chemicals.ts    demo chemical database (edit/extend here)
src/lib/calc.ts          calculation engine
src/lib/formula.ts       formula parser, MW cross-check
src/lib/assistant.ts     rule-based assistant
src/lib/history.ts       history entries   src/lib/form.ts  form state
src/modules/             Library, Calculator, Assistant screens
src/components/          layout (sidebar / mobile bottom nav) and UI parts
```

To add a chemical, append an entry in `src/data/chemicals.ts` with a formula the parser understands; replace the demo `sourceNote` with real citations when you have verified data.

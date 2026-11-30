# Support Vector Machines

An illustrated explanation of Support Vector Machines: linear classifiers, maximum margin,
soft margin, hinge loss, the dual problem and the kernel trick, with interactive and animated figures.

The site is a single static page published with GitHub Pages.

## Structure

| Path | What it is |
|---|---|
| `svm_explained.md` | The article text and the specifications of the visualizations. This is the source of the page. |
| `site/template.html` | Page layout: header, hero and footer. |
| `site/styles.css` | Styles. |
| `site/svm-core.js` | SVM solver (SMO), kernels, datasets and cross-validation. |
| `site/figures.js` | All visualizations. |
| `site/tune.js` | Hyperparameter search for the playground; writes `site/tuning.js`. |
| `site/build.py` | Builds `site/index.html` from the Markdown and the template. |
| `.github/workflows/pages.yml` | Builds the page and deploys it to GitHub Pages on every push to `main`. |

## Editing

After changing `svm_explained.md` or `site/template.html`, rebuild the page:

```bash
python3 site/build.py
```

After changing the playground data or the solver in `site/svm-core.js`, run the hyperparameter
search again (it takes about ten seconds and needs Node.js), then rebuild:

```bash
node site/tune.js
python3 site/build.py
```

### Optional deep dives

Sections that walk through derivations are wrapped in a block with a short intuitive version:

```markdown
:::: deep-dive
::: intuition
A short explanation of the idea, without derivations.
:::

The full version with all formulas and proofs.
::::
```

On the page, each block starts with a "Short version / Full derivation" switch, and a line on the
left marks the passage that the switch replaces. The short version is shown by default. The "Derivations: Short / Full" switch under the title opens or closes
all blocks at once and remembers the choice in the browser.

## Local preview

```bash
python3 -m http.server 8000 --directory site
```

Then open http://localhost:8000.

## Deployment

Every push to `main` runs the workflow, which rebuilds `index.html` and publishes `index.html`,
`styles.css`, `svm-core.js`, `tuning.js` and `figures.js`.

One-time setup: in the repository settings, open **Pages** and set **Source** to **GitHub Actions**.

## Author

Written by Artem Lazarev, 2026.

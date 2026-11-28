# Independent library app comparison

[Live GitHub Pages site](https://milak-web.github.io/library-ai-comparison/) · [Repository](https://github.com/milak-web/library-ai-comparison)

Run `npm start` and open http://127.0.0.1:18948. The launcher links to the independent Codex and DeepSeek apps and a print-ready comparison report.

Run `npm test` to reproduce the shared logic checks and three exploratory diagnostics. Run `node build-report.js` to regenerate the HTML report from the results. No npm packages are needed; Python serves the static files.

The original prompt appears on the launcher and report. Codex files are copied unchanged from Library-Codex-Fresh commit ad61608c734abc1df6d203ba35abbdb6a879b5f7. DeepSeek files are user-supplied and preserved byte for byte, with a second copy in originals/deepseek-submitted.html. No app code was merged or corrected before evaluation.

Both apps use distinct localStorage keys. The launcher does not change their storage, features, or initial datasets. Clearing storage, switching origins, or switching browsers may reset the demos. Neither app implements authenticated administration or shared server inventory.

The score applies to these submitted artifacts only. DeepSeek model version, generation time, and generation cost were not supplied. The report distinguishes common acceptance checks from optional diagnostics and qualitative design judgments.

## GitHub Pages deployment

The complete source lives on `main`. GitHub Pages publishes the static `dist` files from the root of `gh-pages`. The persistent Home / Codex / DeepSeek / Results navigation works on the project Pages URL.

After making changes, run `npm test` and `node build-report.js`, commit the updated source, push `main`, then run `git subtree push --prefix dist origin gh-pages` to update the live site.

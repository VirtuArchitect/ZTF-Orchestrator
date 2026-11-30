# Console screenshot provenance

Captured 30 November 2026 from source `7b5d9dfeac9d99ce54df07abd76bdf689e6a88ec`.

These images show the unmodified standard console frontend with demo mode disabled,
in light mode at 1600 by 1050 pixels. The console sidebar and page header are retained.
The website-only public navigation is not part of this frontend mode. No screenshot
was cropped, composited, retouched or edited to remove UI elements.

All records are **simulated data** supplied by the repository demo fixtures in a
separate local page. No real appliance or cluster was contacted. The synthetic
session uses demo-admin. The browser clock is fixed to 2 November 2026 to match
the fixture dataset, not the capture date. These are interface illustrations,
not evidence of live deployment, hardware validation or completed UAT.

The README walkthrough thumbnail uses overview.png. The previously recorded video
is unchanged and still shows the public-demo site navigation. Historical galleries
and existing external media are preserved.

## Reproduction

Use existing development dependencies and `scripts/capture_readme_console.mjs`.
Start the standard Vite server at 127.0.0.1:18790 and a separate demo-mode Vite server
at 127.0.0.1:18791 with `VITE_ZTF_BASE=/`. Then run the helper from the repository root:

```sh
node scripts/capture_readme_console.mjs
```

The helper supplies synthetic API responses to the normal console, blocks external
requests, validates that public navigation is absent, and captures eight pages.
No backend service is needed. Capture routes, titles and browser errors are recorded
in capture-provenance.json. SHA256SUMS covers the eight PNG files.

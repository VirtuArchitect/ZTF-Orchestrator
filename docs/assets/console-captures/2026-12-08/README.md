# Stable console screenshot provenance

Captured 8 December 2026 at stable v1.8.5 source `3f280710941a11c015dc724138caeba756259a7c`.
The unmodified standard console runs with demo mode disabled. A separate local
demo fixture supplies anonymised simulated API responses; no real backend,
appliance or cluster is connected. External requests are blocked.

Figures retain the actual console sidebar and page header, in light mode at
1600 by 1050 pixels. Website navigation is absent. Screenshots are not retouched.
The synthetic browser clock remains fixed to 2 November 2026 to match the fixture
dataset; its displayed times are not capture time or fresh health evidence.
The account is example-admin. Access-control catalogue rows are synthetic.
These are interface illustrations, not completed UAT or production acceptance.

Reproduce using `node scripts/capture_stable_console.mjs` with the standard
console at 127.0.0.1:18790 and isolated demo fixture at 127.0.0.1:18791.
Capture routes, requests and browser checks are recorded in capture-provenance.json.
SHA256SUMS covers the new PNG files. Earlier editions retain their provenance.

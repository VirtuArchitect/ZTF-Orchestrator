# Offline documentation and video packages

The 14 December 2026 package edition uses the current ZTF-Orchestrator navy and
teal presentation. This refresh changes the offline libraries and navigation.
It retains original PDF/Word formatting, recordings, narration, captions and
chapter timing. It is documentation and media, not an appliance update.

Choose the 23-part core series, the complete 28-video collection, the complete
documentation and media collection, or a guide/tutorial package for Connection
Profiles, Cluster Workspace or Fleet Operations and deployment handover. Current
links are in [Video tutorials](https://virtuarchitect.github.io/ZTF-Orchestrator/tutorials/),
under **Download packs, guides and recording notes**. Each ZIP has a SHA-256
sidecar. Previous dated editions and historical Release assets are retained.

1. Download the ZIP and its matching `.zip.sha256` sidecar.
2. Verify the archive. On Ubuntu, run `sha256sum -c PACKAGE.zip.sha256` in the
   download directory, replacing `PACKAGE` with the actual filename. On Windows,
   compare `Get-FileHash .\PACKAGE.zip -Algorithm SHA256` with the sidecar value.
3. Extract the entire ZIP into a new directory. Keep its folder structure.
4. Open the extracted `index.html`. A local web server is not required.
5. Choose the local video library or the included documentation library. The
   core video-only package does not include PDF documentation.
6. Select a video, use its chapter buttons and download/open its transcript or
   caption companions. English captions are supplied locally. Optional captions
   are initially off on recordings that already contain visible English text.
7. For documentation, search or filter the included catalogue, then use **Open
   PDF**, **Download PDF** or the available Word companion. Browser PDF preview
   support varies; the original documents remain available in `documentation/files`.
8. Use the root `SHA256SUMS` to verify every extracted payload file. On Ubuntu,
   run `sha256sum -c SHA256SUMS` from the extracted directory.

The complete documentation package includes current guides and separately
labelled historical references, with their original edition labels retained.
GitHub, repository source links and release references require networking. Local
library search, included media, captions and chapter controls do not. File-based
caption cues are also provided as local script data so browser restrictions on
fetching files do not prevent caption display.

`package-manifest.json` records the package edition, source revision, included
file hashes and recording source revisions. A package date does not change the
underlying guide or recording date. Simulated tutorial records do not establish
site acceptance; the existing stable-release exceptions remain documented.

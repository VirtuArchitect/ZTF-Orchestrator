Part 24: Connectivity Calculator - 30 November 2026

English Joanna narration, light-mode calculator, 1920x1080 at 24 fps, natural
1.0x speed, approximately 3 minutes 51 seconds. Eight chapters and English
burned-in captions plus SRT/VTT and transcript.

This is a simulated Foundation Central + ZTF + Prism Central + Windows jump
server + LCM Darksite example, captured from an isolated source-pinned static
calculator. All endpoint addresses are reserved documentation addresses.
Reply handling remains unconfirmed. The exported matrix is explicitly incomplete;
no network-team confirmation, live infrastructure access or firewall testing is
claimed. The calculator does not submit requests or implement rules.

Existing Parts 00-23 and the dated 23-part ZIP remain unchanged. This supplement
has its own recording, verification and download assets. See publication.json,
verification.json and SHA256SUMS. Full stream decoding and all 61 caption samples
passed automated checks; representative encoded frames and rendered PDFs were
visually reviewed. No full human listening review was performed.

The companion archive contains captions, chapters, transcript, a current guide
PDF, approved script, narration audio/timings, screenshot timeline and reusable
authoring scripts. Extract fully. To rebuild after editing project/captions.ass
or project/timeline.ffconcat, use an existing FFmpeg with libass and libx264:

python render_captioned_still_timeline.py project/timeline.ffconcat project/captions.ass narration.m4a rebuilt.mp4 --fps 24 --frames 5550

Set ZTF_VIDEO_FFMPEG if FFmpeg is not on PATH. Python and FFmpeg are authoring
tools; no application runtime dependency was added. Rebuilding with a different
encoder/tool version can change binary checksums. Keep the original source files.

The simulated matrix, full source coverage, missing details and saved configuration
are under project/. They illustrate the exports and are not a real site design.

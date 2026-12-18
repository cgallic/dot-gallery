---
name: dot-gallery
description: Report task status to an enabled Dot Gallery on this same computer when the user requests local Dot updates.
---

Use this skill only when the user asks to share progress with Dot Gallery. It requires local Python 3 execution and access to the same home folder as Dot Gallery. If either is unavailable, say so. Never enable sharing yourself.

Choose one short, unique lowercase ID per task. Use the same ID throughout. Pick a generic title of up to 96 characters that can safely appear on a shared screen. Omit customer names, credentials, documents, prompts and message text.

From this skill folder, run the following command with the actual ID, status and title. Use python on Windows if python3 is unavailable. Pass values as separate arguments without shell interpolation.

    python3 report.py draft-843 working "Draft proposal"

Send working when work begins and at meaningful milestones. If still active, refresh within 15 minutes. Send approval only while waiting for a user decision, and ask the user directly in chat. Send working again when work resumes. Send completed after verifying the result, or interrupted if work stops early. The status display cannot grant approval.

The local file under ~/.dot-gallery expires from the gallery after 24 hours. Working and approval updates older than 15 minutes display as interrupted. Turning Dots off clears the inbox. If reporting fails, tell the user briefly and continue the original task. Never upload updates elsewhere.

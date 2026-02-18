JSONSanity
==========
“Valid JSON is not always sane.”

JSONSanity is a lightweight, offline JSON inspection tool designed for developers
who need deterministic validation and structural sanity checks — without AI,
guesswork, or cloud dependencies.

Paste JSON, analyze it locally, and immediately see whether it is:
- INVALID
- SANE
- VALID BUT CONTAINING STRUCTURAL ISSUES

Runs entirely in your browser. No backend. No data leaves your machine.


------------------------------------------------------------
WHAT JSONSANITY DOES
------------------------------------------------------------

Given a JSON document, JSONSanity will:

1. Validate syntax
   - Detect malformed JSON
   - Surface parse errors clearly

2. Compute deterministic structural statistics
   - Total object count
   - Total array count
   - Total key count
   - Maximum nesting depth (root = depth 1)

3. Emit deterministic “sanity warnings”
   These warnings highlight patterns that are often risky in real-world systems,
   even when the JSON is technically valid.


------------------------------------------------------------
STATUS MODEL
------------------------------------------------------------

JSONSanity assigns one of four explicit states:

EMPTY
  No input provided.

INVALID
  JSON.parse failed.

SANE
  Valid JSON with zero warnings.

ISSUES
  Valid JSON with one or more warnings.


------------------------------------------------------------
WARNINGS (DETERMINISTIC)
------------------------------------------------------------

All warnings are rule-based and deterministic.
There is no AI, inference, or heuristic guessing.

Current warning categories include:

• Mixed array element types
  Severity: RISK

• Empty arrays or empty objects
  Severity: INFO

• Excessive nesting depth (> 8 levels)
  Severity: WARN
  Path example: $

• Inconsistent keys in arrays of objects
  Triggered when ≥70% of elements are objects and
  a key is missing in ≥30% of them
  Severity: WARN
  Path example: base[*].key

• Null-heavy fields in arrays of objects
  Triggered when null appears in ≥50% of present values
  Severity: WARN

Warnings are always sorted deterministically by:
1. Severity (RISK → WARN → INFO)
2. Path
3. Warning title


------------------------------------------------------------
PERFORMANCE NOTE (IMPORTANT)
------------------------------------------------------------

JSONSanity is designed to remain responsive even with large JSON inputs.

To achieve this:

• Line numbering and basic UI updates occur immediately on every keystroke.
• JSON parsing, traversal, statistics, and warning analysis are intentionally
  debounced and run shortly after typing pauses.

This prevents expensive full-tree analysis from running on every character input,
while preserving fully deterministic output.

There is no loss of accuracy, and no analysis is skipped — only delayed slightly
for performance and usability reasons.


------------------------------------------------------------
PRIVACY & SECURITY
------------------------------------------------------------

• Runs entirely offline
• No network requests
• No telemetry
• No storage
• No tracking

Your JSON never leaves your machine.


------------------------------------------------------------
DISTRIBUTION
------------------------------------------------------------

This tool is distributed as a static ZIP archive containing:

- index.html
- styles.css
- script.js
- README.txt

Open index.html in any modern browser to use.


------------------------------------------------------------
LICENSE
------------------------------------------------------------

Commercial license.
Redistribution or resale without permission is prohibited.


------------------------------------------------------------
ABOUT
------------------------------------------------------------

JSONSanity is part of the Frosted//Logic micro-tool series.

Philosophy:
Simple tools.
Deterministic behavior.
No hidden magic.

“Valid JSON is not always sane.”

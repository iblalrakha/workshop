# Friday return • Northbank

Each CSV is one department. Count completed requests by unique ID. Dates
are UK DD/MM/YYYY or ISO YYYY-MM-DD. An identical repeat (after normalising)
counts once across all teams. Hold conflicting versions out for review.
Missing or invalid figures are unknown. Keep genuine zeroes. Use only whole
non-negative counts. A TOTAL is the team's claim, never a data row. Compare
it with accepted rows and flag differences. Quote filenames and row numbers.
Each report covers the Friday week of the supplied files (11 or 18 Sep 2026).

To reuse, copy friday.mjs, report.mjs and style.css together. Put one
CSV per team in a new folder beside them. Use a simple filename for the team
and a header of ID,Date,Completed. Ask the assistant to run friday.mjs on
that folder. Use one reporting week per folder. No quoted commas or multi-line
fields. The process stops on an unfamiliar structure. Output HTML and CSV files
go alongside the scripts. Keep a separate copy of any changes to these outputs.

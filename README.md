# TBC AI

A local construction management demo for Touch Bridge Contracting LLC. Explore attendance, payroll estimates, staffing and project progress across five fictional UAE sites.

## Run on Windows

1. Install Node.js 24 or later with built-in SQLite support.
2. Download and extract this repository or clone it with Git.
3. Double-click **START_TBC_AI.bat**. Keep the console open while using the app.

If the browser does not open, visit [the local dashboard](http://127.0.0.1:4185/). Demo credentials are generated in `local/accounts.txt` on first launch. Close the console to stop. No npm installation is required.

## Try it

- Switch between attendance trends, site allocation and project budgets.
- Ask the assistant “Who was absent today?” and follow up with “What about yesterday?”
- Review a proposed attendance correction before saving.
- Export a filtered Excel sheet or a complete operations workbook.

## Design and limitations

Node.js serves the browser interface and stores synthetic records in SQLite. The assistant uses local rules by default. Optional model routing can send questions to a configured provider. Financial calculations stay local. The payroll and forecasting assumptions are illustrative.

Keep the generated `local/` directory, downloaded reports and any provider credentials private. Use only synthetic records. This demo is designed for a trusted local computer.

## Tests

Run `node --test test.mjs` in the project folder. Tests use isolated databases.

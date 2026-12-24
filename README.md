# TBC AI

A local construction operations demo for Touch Bridge Contracting LLC. It brings attendance, staffing, payroll estimates, project progress, and Excel reporting together across five fictional UAE sites.

## How it works

A Node.js server serves the browser dashboard and stores synthetic records in SQLite. The conversational assistant uses local rules by default. A configured language model provider can receive questions when optional routing is enabled. Financial calculations stay local.

## Run on Windows

1. Install Node.js 24 or later with built-in SQLite support.
2. Clone or download this repository.
3. Double-click `START_TBC_AI.bat` and keep the console open while using the app.

If the browser does not open automatically, visit [the local dashboard](http://127.0.0.1:4185/). The first launch generates demo credentials in `local/accounts.txt`. Close the console to stop the server. No npm installation is required.

## Try it

- Compare attendance trends, site allocation, and project budgets.
- Ask “Who was absent today?” and then “What about yesterday?” to try a follow-up question.
- Review a proposed attendance correction before saving.
- Export a filtered Excel sheet or the complete operations workbook.

## Testing

Run from the project root. The tests use isolated databases.

```powershell
node --test test.mjs
```

## Design trade-offs and next steps

Local rules let reviewers try the assistant with only Node.js and demo data. Payroll and forecasting assumptions are illustrative. A next step would be to test representative questions against expected answers and record where the local rules need more coverage.

Use synthetic records and run the demo on a trusted local computer. Keep the generated `local/` directory, downloaded reports, and provider credentials private.

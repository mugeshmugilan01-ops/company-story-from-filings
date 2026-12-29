# Company Story from Filings

Company Story from Filings is a web application that converts company filing records (JSON data) into a simple and easy-to-understand business story.

It helps business owners, Chartered Accountants (CAs), lawyers and other users understand a company's financial performance, important events and possible data errors in one place.

The project uses a fictional company for demonstration purposes.

## Features

- **Company Overview:** Displays company information and important financial indicators.
- **Financial Analysis:** Shows yearly revenue, profit and loss through interactive charts.
- **Company Timeline:** Presents important company events in chronological order.
- **Financial Year Table:** Provides a searchable view of yearly financial information.
- **Data Quality Checks:** Identifies duplicate filings, missing information, suspicious financial units, loan date mismatches and other possible errors.
- **Severity Filters:** Allows users to filter detected issues based on their severity.
- **JSON Upload:** Allows users to upload company filing data or paste JSON directly.
- **JSON Download:** Allows users to download the filing data.
- **Print and Copy:** Supports printing reports and copying the company summary.
- **Light and Dark Themes:** Allows users to switch between display modes.
- **Responsive Design:** Supports desktop, laptop, tablet and mobile screens.

## Architecture

The project is organized into separate files to make the application easier to understand and maintain.

| File | Purpose |
|---|---|
| `index.html` | Contains the webpage structure and sample company data. |
| `styles.css` | Controls the design, layout and themes. |
| `story.js` | Handles filing data processing and validation rules. |
| `app.js` | Manages dashboard display and user interactions. |
| `tests/story.test.js` | Contains automated tests for data-processing functions. |

## How the Application Works

The application follows these steps to convert company filing data into a readable story:

1. **Read JSON Data:** Loads the company filing information.
2. **Validate Records:** Checks whether the filing data is in the correct format.
3. **Remove Duplicates:** Identifies and removes exact duplicate records for analysis.
4. **Identify Financial Years:** Groups company records according to the April-to-March financial year.
5. **Convert Financial Units:** Converts financial values into lakhs for easier comparison.
6. **Select Financial Accounts:** Selects the latest accounts filing available for each financial year.
7. **Detect Data Issues:** Identifies suspicious financial units, loan date mismatches and missing information.
8. **Generate Company Story:** Displays financial charts, company events, summaries and data-quality findings.

The original uploaded data is not modified. When a financial unit appears suspicious, the application displays the original value and a suggested correction separately. Suggested corrections are clearly marked as unverified.

## Data Quality and Limitations

The application helps users identify possible problems in company filing records.

It checks for duplicate records, missing information, suspicious financial values and other inconsistencies.

Filing lateness is compared against 30 October only. This is intended as a prompt for further verification, not an official legal or compliance finding.

All detected issues should be checked against the original company documents before making business or legal decisions.

## How to Run the Project

You can run the application locally using the following steps:

**Step 1:** Download or clone the project repository.

**Step 2:** Open the project folder.

**Step 3:** Start a local server using Python:

```bash
python3 -m http.server 8000
```

**Step 4:** Open the following address in your browser:

http://localhost:8000

You can also open `index.html` directly in your browser, although some features that load JSON files may require a local server.

## Automated Testing

The project includes automated tests to check the data-processing functions.

To run the tests, use:

```bash
node --test
```

Node.js 18 or later is recommended.

## Deployment

The application can be hosted for free using GitHub Pages or Vercel.

**GitHub Pages:**

1. Upload the project files to a public GitHub repository.
2. Open repository Settings.
3. Select Pages.
4. Choose Deploy from a branch.
5. Select the `main` branch and `/ (root)` folder.
6. Save the settings.

**Vercel:**

1. Open Vercel and connect your GitHub account.
2. Import the project repository.
3. Select Other as the framework.
4. Leave the build command empty.
5. Deploy the project.

## Testing Checklist

The following checks can be used to verify the application:

- [ ] Check the layout on Android, iPhone, tablet and laptop.
- [ ] Test light and dark themes.
- [ ] Check bar and pie chart switching.
- [ ] Test chart slice selection.
- [ ] Test search and severity filters.
- [ ] Check navigation using issue badges.
- [ ] Upload a JSON file.
- [ ] Paste JSON data directly.
- [ ] Test the reset option.
- [ ] Download JSON data.
- [ ] Test empty and invalid JSON inputs.
- [ ] Test very large input files.
- [ ] Test Print and Save as PDF.
- [ ] Test the Copy Summary option.
- [ ] Verify all features on the published website.

## Live Website

Visit the application:

https://mugeshmugilan01-ops.github.io/company-story-from-filings/

## GitHub Repository

View the complete source code:

https://github.com/mugeshmugilan01-ops/company-story-from-filings

## Project Objective

The main objective of this project is to make company filing information easier to understand.

By combining financial analysis, company events and data-quality checks in one application, users can understand a company's financial journey without manually going through multiple filing records.

**Developed as part of the FileSure Take-Home Project.**

# Visitor emails for simgill.io

The subject shows the source, estimated active time and the latest form result. If there was no result, the subject names the view with the most active time.

## Example email

**simgill.io · LinkedIn · 56s active · Contact sent**

LinkedIn → Home · Drone · Last viewed Contact form · 56s active of 1m 32s elapsed

| Field | Example |
| --- | --- |
| Referring site | linkedin.com |
| Approximate location | San Jose, California, United States |
| Active time by view | Flying 22s · Work 10s · Home · Drone 8s · Contact form 8s · Contact 4s · Flight briefing 2s · Flight results 2s |
| Path | Home · Drone (8s) → Flight briefing (2s) → Flying (22s) → Flight results (2s) → Work (10s) → Contact (4s) → Contact form (8s) |
| Projects in view | Stockpile 7s |
| Page scroll | 100% |
| Flights | 1 started · 1 landed |
| Sound demos | 0 started · 0 completed |
| Actions (excerpt) | +8s Home · Drone · Opened flight → +10s Started Cruise → +32s Landed Cruise → … → +90s Contact form · Contact submitted → +91s Contact sent |

The example uses fictional data. The approximate location comes from an IP lookup, which can be missing or inaccurate. It describes the visitor’s network. The referring site describes how the browser reached the portfolio. The San Jose location shown on the site is fixed.

Each visible visit starts a fresh lookup, including visits resumed after the idle timeout or restored from history. The browser asks GeoJS first. If it cannot return a city within 5 seconds, the browser tries Country.is for up to another 5 seconds. Each service contacted sees the visitor’s network IP. Neither request sends credentials or a referring page. The script keeps only the city, region and country in memory for the current visit.

A partial location is useful when a city is missing. If both lookups fail or a visitor leaves too quickly, **approximate_location** reads **Unavailable** and **location_status** explains whether the lookup was still pending, timed out, received an HTTP error or otherwise failed. The page never requests GPS permission or delays an exit report.

## Tell shared links apart

Some apps and browsers omit the referring site. Use distinct campaign tags wherever you control the link.

| Placement | Example link |
| --- | --- |
| LinkedIn profile | `https://simgill.io/?utm_source=linkedin&utm_medium=profile&utm_campaign=portfolio` |
| Résumé PDF | `https://simgill.io/?utm_source=resume&utm_medium=pdf&utm_campaign=portfolio` |
| Email signature | `https://simgill.io/?utm_source=email&utm_medium=signature&utm_campaign=portfolio` |

The source tag takes precedence over the referring host. Both remain visible when supplied. Without either signal the source reads **Direct or unknown**. Tags are labels supplied with the link and can be changed by visitors. Use short, non-personal labels. The report accepts source, medium, campaign and content tags of up to 64 letters, digits, spaces, dots, underscores, plus signs or hyphens.

## How to read a visit

- **Elapsed time** starts when the page first becomes visible and includes time away. Action timestamps use elapsed time.
- **Active time** counts visible views for up to 60 seconds after arrival, returning to the tab or interacting. Hidden tabs pause the clock. The largest visible section or open dialog receives the time. A visitor reading without input for longer than a minute can be undercounted.
- **Path** shows each view in order, including revisits and modal forms. The ranked totals combine revisits. Long paths and action lists keep the first entry and recent history with an ellipsis for omitted events. Rounding can make individual times differ slightly from the total.
- **Projects** appear after two cumulative active seconds in the selected showcase or its details dialog. For the showcase, at least half its height or half the usable viewport height must be visible, whichever is smaller. Visibility alone cannot establish that someone read the content.
- **Page scroll** tracks the furthest position reached across the whole page.
- **Flights** count launches and landings in Cruise and Sprint. Replays count as new launches. The sound demo has separate start and completion counts. Briefing, pause and result screens are separate views.
- **Actions** distinguish link clicks, submissions, errors and accepted requests. A résumé download start means the browser was asked to download the PDF. A successful chat request does not confirm a booked meeting.

## Delivery and data

`visit-report.js` runs on simgill.io and www.simgill.io, skipping recognized crawlers and WebDriver. It sends one report on page exit or 30 minutes of inactivity. Returning after timeout, reloading or restoring a page from history begins another visit. Switching tabs only pauses measurement so a single visit can include time before and after a switch.

The script queues the report at the existing FormSubmit endpoint without waiting for geolocation. If the browser refuses the beacon, the script tries a keepalive POST. Delivery is best effort. A discarded mobile tab, blocked request or offline exit can lose the report. A queued request is not a delivery receipt.

A local flag distinguishes returning browsers when storage is available. The report omits full URLs, raw IPs, precise coordinates and persistent visitor IDs. It retains the latest submitted résumé name, company and optional email because the report delivers that lead. Contact and chat forms send their own requests. Their message bodies are excluded from analytics.

## Offline checks

Run `node --test test/*.test.cjs` from the repository root. The suite runs the browser script with simulated time, visibility, scrolling and network transport. It sends no email.

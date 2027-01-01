# Open questions

Search first and write down where you looked. An answered question leaves this list, and the answer goes where it belongs: requirement, decision or contract.

| Id | Question | Why it matters | Used meanwhile | Who knows | Where we looked |
| --- | --- | --- | --- | --- | --- |
| Q1 | How long are positions kept? | Privacy, disk | 12 months, then deleted | Owner | Plan of 2026-12-31 |
| Q2 | How early are papers announced? | Reminders | 30, 7 and 1 days before (`GARAGE_REMINDER_DAYS`) | Owner | Plan of 2026-12-31 |
| Q3 | Does an alert reach the phone reliably without the services of Google? | Alerts are the point of steps 2 and 5 | Two ways side by side, measured on the real phone | Step 2 | Reports of users only |
| Q4 | How is a whole car with all its data deleted for good, and how do other services hear of it ([decision 0007](decisions/0007-readers-fetch-events-over-http.md))? | Privacy: name and plate are personal | It is kept until the owner of the server deletes it | Owner | Ticket #29, epic #1 and its tickets: #31 only archives |
| Q5 | Does the backend developer keep the tool `quarkus` ([how it is used](agents.md#changing-the-agents))? Decided on 2027-01-22 | It is experimental, and every run fetches it | It is on. Before it, until 2027-01-01: 1.7 runs for each first attempt (52 and 30), half of the runs took less than 9.7 minutes. It stays when neither number is higher and one is lower | `node tools/orchestrator/run-stats.mjs 21` on that day, row `backend-developer`: "Runs" divided by the number in brackets of "Finished at first attempt" says how many runs a pull request needs until it is approved; "Median duration" is the time of a run | Ticket #441, records of the runs since 2026-12-31 |
| Q6 | In which cities does the owner park by message, and after how many days is an entry about a zone old? | Prices and hours change; each city has to be checked by hand again and again | Sofia, Varna and Burgas; Plovdiv when its values stand on a page of the city (#354); 180 days | Owner | Tickets #333, #350 and #354, the requirements of the garage |

# FoundIt – Campus Lost & Found System

Course project for **Software Development and Documentation (A0423502)**, Middle East University.

Team: Hamza Baddad (leader), Shathe Almarwani.

FoundIt is a mobile-style web prototype that gathers lost and found items on campus in one place.
Campus Security keeps the items, checks ownership and records the handover. The interface is in Arabic.

**Live demo:** https://hbaddad9-star.github.io/FoundIt/

![User interface screens](docs/ui-screens.png)

## Features

| Student | Campus Security |
| --- | --- |
| Register and log in with a university email | Log in with a pre-created account |
| Report a lost item and close the report when found | Add held items and confirm receipt |
| Announce a found item | Approve or reject claims |
| Search by name or place, filter by category | Cancel an approval if the item is not collected |
| Claim an item and receive notifications | Record the handover, edit or delete reports |

## Run

Download the repository (**Code > Download ZIP**), extract it and open `index.html` in a modern browser.
No installation is needed.

Demo accounts (for trying the prototype only):

- Campus Security: `security@meu.edu.jo` / `Security123`
- Student: register with any `@meu.edu.jo` email.

## Try the main flow

1. Register a student and announce a found item.
2. Log in as Security and confirm receipt.
3. Register a second student and claim the item.
4. Log in as Security, approve the claim and record the handover.

## Structure

| Path | Layer |
| --- | --- |
| `index.html`, `css/style.css`, `js/app.js` | Presentation |
| `js/models.js`, `js/services.js` | Business logic |
| `js/dataStore.js` | Data (localStorage) |
| `docs/` | Screenshots |
| `fonts/`, `icons/`, `manifest.webmanifest` | IBM Plex Sans Arabic (OFL), app icons |

## Limitations

Data stays in one browser. There is no server, so authentication is for demonstration only
and is not secure. The target system is ASP.NET Core with SQL Server.

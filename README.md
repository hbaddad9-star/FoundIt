# FoundIt - Campus Lost & Found (course prototype)

Software Development and Documentation project. Frontend only: HTML, CSS and JavaScript.
The interface is in Arabic (right-to-left).

## Run

Open `index.html` in a modern browser. No installation is needed.

## Demo accounts

- Campus Security: `security@meu.edu.jo` / `Security123`
- Student: register with any `@meu.edu.jo` email.

## Structure (three layers)

| File | Layer |
| --- | --- |
| `index.html`, `css/style.css`, `js/app.js` | Presentation |
| `js/models.js`, `js/services.js` | Business logic |
| `js/dataStore.js` | Data (localStorage) |

## Limitations

Data stays in one browser. There is no server, so authentication is for demonstration only
and is not secure. The target system is ASP.NET Core with SQL Server.

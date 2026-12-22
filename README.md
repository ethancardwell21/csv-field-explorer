# CSV Field Explorer

A single offline HTML page with two separate tabs:

- **CSV**: triage CSV exports (SIEM, Kibana, Elastic), or paste JSON instead (see [Pasting JSON](#pasting-json)). Load a CSV, see every field (including subfields inside JSON columns), click a field to see all of its values, and dedup them with counts.
- **Pipeline**: paste a detection pipeline's YAML config and see, for every output field, which source field(s) it is built from. See [Pipeline tab](#pipeline-tab) below.

The two tabs do not share data. Switching tabs keeps what each one has loaded. The page reopens on the tab you used last.

## How to run (Windows)

1. Copy the `csv-field-explorer` folder anywhere, for example to your Desktop.
2. Double-click `explorer.html`. It opens in Edge or Chrome. If another app opens it, right-click the file, choose **Open with**, then pick Edge.
3. Click **Open CSV…** or drag a CSV file onto the window. For JSON, click **Paste JSON…** or just press Ctrl+V on the page.
   No file handy? Click **Load example data** on the start screen (or in the **⋯** menu) for 5,000 made-up SOC alerts generated in the tab. They cover 14 days, 9 detection rules and every IOC type, and include a JSON column. Some rules are noisy and ready to tune (SCCM encoded PowerShell, a vulnerability scanner's nightly failed logons, a backup service account), and a few rare true positives are hidden in the noise (a Run-key dropper and its beacon, Log4Shell probes, LSASS dumping, rclone exfiltration). Everything is fictional: `example.*` domains, documentation IP ranges (counted as non-public, so they get no lookup buttons), made-up hosts, users and hashes. The same rows come back every time.

No install, no admin rights, no Python. All code is inside the one HTML file, including a vendored copy of the js-yaml parser (MIT license, notice kept in the file).

### Offline and data handling

- No network calls, CDN scripts, telemetry or uploads. A Content-Security-Policy in the page blocks every outbound request, even if code tried.
- **One exception, always your click:** lookup buttons open a site in a new browser tab: AbuseIPDB (public IPs), VirusTotal (public domains and file hashes), NVD (CVEs), MITRE ATT&CK (technique IDs), and any lookup links you add yourself. That sends the one value you clicked to that site, nothing else. Private IPs (10.x, 172.16-31.x, 192.168.x, 127.x, link-local, CGNAT, documentation ranges) and internal domains (`.local`, `.corp`, `.internal`, `.lan` and similar) never get a built-in lookup button (your own links can opt in). Check your team's policy on submitting indicators to third-party sites.
- The file is read into memory in that browser tab only. Close the tab and it is gone. No values from the file are saved. What is kept is what you create yourself: hidden-field rules, highlight rules (including the values you type into them), your lookup links, grid columns and saved grid views (field names only).
- The page saves only a few preferences in browser storage: hidden-field rules, highlight rules, lookup links, grid columns, saved grid views (their columns and the field names of the file they were saved on), column widths, the time zone, the value panel view, the last tab used, dark mode, defang on/off, the last query formats (for one value, for all filters and for the regex builder), the last time-window size, the left pane width, the value panel height and (through the browser's file dialog) the last folder used.
- Values from the CSV are always rendered as plain text, never as HTML, so hostile strings in log data cannot run in the page.

## Features

**Loading**
- File picker (Ctrl+O) and drag and drop. The header shows file name, rows, columns, fields and JSON columns.
- RFC 4180 parser: quoted fields with line breaks, doubled quotes (`""`), commas inside quotes.
- UTF-8 with or without BOM. Also UTF-16 (with BOM) and a Windows-1252 fallback. Comma, tab and semicolon delimiters are detected from the header line.
- Parse warnings: a badge shows the count; click it to see the row, column and text of each problem. Bad cells never stop the load.

**Pasting JSON**
<a id="pasting-json"></a>
- Three ways in: **Paste JSON…** (a box to paste into, with error reporting), **Ctrl+V** anywhere on the CSV tab when no text box has focus (loads straight from the clipboard, the fastest way for large responses), or open/drop a `.json`, `.ndjson` or `.jsonl` file. Ctrl+V with CSV text on the clipboard loads it as a CSV.
- Understood shapes:
  - Kibana / Elasticsearch search responses (`hits.hits`, also inside Kibana Inspect's `rawResponse` and multi-search `responses[]`). Each hit is a row: `_index`, `_id`, then the `_source` fields (or `fields` when there is no `_source`). Response metadata (`took`, `_shards`), `highlight`, `sort` and `aggregations` are left out. If the response says more hits exist than it returned, the header says so (e.g. "3 of 120 total hits returned").
  - A JSON array of objects, NDJSON (one object per line), Splunk JSON exports (`{"result": {...}}` per line, unwrapped), records inside a wrapper such as `{"data": [...]}` or `{"results": [...]}`, or a single object (one row).
- Each record becomes a row. Nested objects become dotted fields (`meta.alert.facts.src_ip`). Arrays stay one field whose elements are separate values, exactly like a JSON array in a CSV cell, and arrays of objects also get subfields (`meta.alert.cites.unique`, `meta.id.details.lookup.kind`). JSON text inside a string value is flattened too. A key that only some records have counts the others as empty, and is listed next to its siblings.
- Numbers keep their original text: `600.0` stays `600.0` and long IDs keep every digit (Edge/Chrome 114 or later).
- Everything else works as for a CSV: time field (`@timestamp` is picked automatically), dedup with first/last seen, filters, time windows, pivot, IOCs and lookups, copy as query, regex builder, Show row and exports. **Export rows** writes one column per field, with arrays written as JSON.
- Bad JSON shows the line and column, a few lines of context and **Go to line**; your pasted text is kept.

**Field list (left)**
- Every column, plus subfields pulled out of JSON columns (e.g. `alert.facts.role`), indented under their column.
- Each field shows **Filled** (rows with a value) and **Distinct** (number of distinct values).
- Click the **Field**, **Filled** or **Distinct** header to sort the list (Filled and Distinct start with the most, Field with A to Z); click again to reverse, a third time to go back to file order. Counts follow the filters, and the sort is remembered.
- Filter box to search field names. Arrow keys move between fields. Drag the divider to resize the pane.
- Long names are cut from the left, so the last part (`src_ip`, `status_code`) stays visible; the parent path is dimmed. Hover for the full name.
- Right-click a field for **Add filter on this field…**, **Rows where it has a value** and **Rows where it is empty**, plus the grid and hide options below.
- **Hide fields**: hover a field and click the eye icon, right-click it, or press H on it, then pick "This field" or "Everything under" one of its parent names. For the Kibana sample, "Everything under meta.alert" hides all 54 meta.alert fields. **Hide…** (next to the filter box) manages the rules: type a prefix (`meta.alert`) or a wildcard over the whole name (`*.time`), see how many fields each rule hides, and unhide one rule or all. A prefix matches whole name parts only (`meta.alert` does not hide `meta.alerts`).
  - A bar above the list shows how many fields are hidden, with **Show them** (lists them dimmed; click a dimmed field's eye to unhide it) and **Manage…**.
  - Hidden fields leave the field list and the pivot pickers only. Their values still count in filters, searches, IOCs, Show row and exports, and a filter on a hidden field keeps working.
  - Rules are remembered in this browser and apply to every file you open.

**Value view (right)**
- **All values / Dedup / Pivot / Grid**:
  - All values: every value in row order, with Row and Time columns.
  - Dedup: distinct values with **Count** (occurrences), **Rows** (rows containing it), **Share** (a bar and the percentage of the rows in view that contain it), **First seen** and **Last seen**, sorted by count. Pivot shows the share of each pair the same way.
  - **Group IPs** (Dedup on an IP field): roll IPs up into /24, /16 or /8 subnets (IPv6 /64, /48, /32). Each group shows Count, Rows, the number of distinct IPs and first/last seen; the bottom panel lists its IPs. Filtering, excluding, ticking or copying a group as a query works on all of its IPs.
  - **Rare only** (Dedup and Pivot): show only values or combinations found in at most N rows (default 2), sorted rarest first. Useful for the long tail: the one user agent, country or process that appears once.
  - Pivot: pick up to 5 more fields to see each combination of values that occur in the same row. Click **+ fields** (or any field chip next to "with") to open the field picker: type to filter (several words must all match, so `facts ip` finds `meta.alert.facts.src_ip`), click or press Enter to tick fields, then **Apply** or Ctrl+Enter. You can tick several at once; the numbered chips at the top show the column order. Double-click a field to tick it and apply in one go. Esc or a click outside cancels. × next to a chip removes that field. The table shows each combination with Rows, First seen and Last seen. Rows where a pivot field is empty show "(empty)". If a cell holds several values (a JSON array), each one makes its own combination. Example: `src_ip` with `role` and `user.name` shows which IPs used which roles as which users. Search matches any column; each column header sorts.
  - Grid: rows as a table with the columns you choose (up to 30). **Columns (N) ▾** opens the same filterable picker to add, remove or reorder columns (hover it to see the current order). The first six fields are used until you pick your own, and your choice is remembered. You can also right-click a field in the field list (or press H on it) and pick **Add to grid view** or **Add and open grid view**; the same menu removes it. Row, Time and the first column stay in place while you scroll sideways. Every header sorts, search matches any column, and hovering a cell shows the full value and what any code in it means. The bottom panel shows the row's chosen fields, with IOCs and code explanations. Copy all and Export CSV write the grid with a header row.
  - **Fit columns to data** (in the line under the toolbar, next to the column count) sizes every Grid column to its widest value in the rows shown, and its header, up to 560 px so one long command line does not push the rest off screen. Search or filter first to fit only those rows. **Reset widths** puts every column back to its default; double-click one column edge to reset just that column.
  - **Saved grid views**: **Saved views ▾** (in Grid) saves the columns as a named view, such as "Azure sign-ins", and remembers the field names of the file. When you later open a file with the same fields (the next Azure sign-in export, even with a few fields added or missing), the view that fits best fills the grid by itself and a message says which one loaded. Tick "Open the grid straight away" when saving to land in Grid on load. A file matches when at least 75% of the view's columns are in it and its field names overlap the original file's; columns the file lacks are skipped, and files from other sources (Okta, CrowdStrike...) keep their own views. The button shows the view in use, with * when you change its columns; **Save changes** updates it. **Manage views…** renames, deletes, switches the auto-open option or applies a view by hand.
- Click a column header to sort (Count, Rows, First/Last seen, Row, Time, or Value A to Z / Z to A). Missing times always sort last.
- **Resize columns**: drag the right edge of a column header; double-click the edge to reset. Widths are remembered per view (grid and pivot columns by field name). When the columns are wider than the window, the table scrolls sideways.
- Search box: case-insensitive substring match. Tick **Regex** to use a regular expression. Ctrl+F jumps to the search box. **Filter** (next to it, when the box has text) turns the search into a filter, so every view and count follows it.
- **Grid cells**: right-click a cell to filter or exclude its value, copy it, copy it as a query, build a regex, look it up, or open its field in Dedup. An empty cell offers "is empty" and "has a value".
- Summary line: `N values shown / M distinct / K rows where the field is empty`.
- Click a value to see it in full in the bottom panel. **Show row** displays every column of that row.
- **Highlight rules** (link at the right of the summary line, or **Highlight…** in the bottom panel): color rows by field values, for example `action` is `failure` in red or `user.name` starts with `svc-` in orange. Tests: is, contains, starts with, matches regex (all ignore case). Six colors. Matching rows are tinted in All values and Grid; matching values in Dedup and Pivot. The first matching rule wins (↑ moves a rule up); each rule shows how many rows it matches and can be switched off. Rules are remembered and apply to every file with that field name.
- Handles very long lists: only visible rows are drawn, so 100k+ values scroll smoothly.

**Value panel (bottom)**
- **JSON** shows as a colored tree you can fold (Tree), indented text (Pretty) or as written (Raw). **Wrap** toggles long lines. Both are remembered.
- Until you pick a value the panel is a one-line strip, so the list gets the room; it opens at its saved height when you click a value.
- Drag the bar above the panel to make it taller or shorter (remembered; double-click the bar to reset). **Hide** folds it away.
- **What codes mean:** a built-in reference explains common codes, both in the panel and next to values in the lists (hover for the full text). It covers Windows Security event IDs, Sysmon event IDs (when the field or file looks like Sysmon), logon types, NTSTATUS codes and logon failure reasons (`%%2313`), Kerberos result codes, encryption types and ticket options, well-known ports, HTTP status codes, Microsoft Entra ID sign-in result codes (`ResultType`, `status.errorCode`, `AADSTS50126`) and well-known SIDs and RIDs (`S-1-5-18`, `-500`, `-512`). Explanations are picked by field name (`EventCode`, `LogonType`, `Status`, `dest_port`...) or by the shape of the value, so ordinary numbers are left alone.
- **Decode ▾**: Base64 (UTF-8 or UTF-16LE text), PowerShell `-EncodedCommand` (finds the argument in a full command line), gzip/deflate (also Base64-wrapped), URL encoding, hex, HTML entities, backslash escapes (`\x41`, `\u0041`) and reverse. Decoders that look likely for the value are listed first. Highlight part of the value first to decode only that part, and decode the result again to chain steps (Base64, then gzip, then Base64...). Binary results show as a hex dump with the file type when known (gzip, zip, PE). IOCs in the result are listed with lookup buttons. **Copy result** or **Show original**. Decoding happens in the page; nothing is sent anywhere.

**Time**
- The time column is detected automatically (`@timestamp`, `_time`, `timestamp` and similar names, or any column that is mostly timestamps). Change it with **Time** in the header, or pick "(none)".
- Understood formats: ISO 8601 with or without zone (`2026-01-01T05:00:00Z`, `+02:00`, `+0200`), Kibana (`Jan 1, 2026 @ 05:00:00.000`), US (`1/1/2026 5:00:00 PM`), and epoch seconds or milliseconds in time-named columns.
- **Zone** (header): show every time in UTC (the default), this computer's local time, or a fixed offset (UTC-12:00 to UTC+14:00, including half-hour zones). Lists, the bottom panel, filter chips, copies and exports all follow it, and column headers name the zone. Timestamps without a zone are read as UTC.

**Copy and export**
- Copy one value: the copy icon on the row, double-click the row, or select it and press Ctrl+C.
- **Defang copies** (header toggle, remembered): copied values have IPs, domains, URLs and emails defanged, e.g. `hxxp://evil[.]com`, `8[.]8[.]8[.]8`, `bob[@]x[.]org`. Applies to every value copy (rows, Copy all, ticked values, the IOC list). Exports and query copies are never defanged.
- **Copy as query** (bottom panel for one value, the selection bar for ticked values, or a Grid cell): Kibana KQL, Elastic Lucene, Elastic ES|QL (`| WHERE field == "a"`), Elastic EQL (`any where field in ("a","b")`), Splunk SPL (`field="a"` / `field IN ("a","b")`) or Microsoft Sentinel KQL. Hover a format to preview it; tick **Negate** for a NOT clause. Quotes and backslashes in values are escaped. To copy all your filters as one query, use **Copy as query ▾** in the filter bar (see Filters).
- **Export ▾** (toolbar) holds the next two items and the Excel-safe option.
- **Copy all visible values**: copies the current (filtered, sorted) list, one per line. The button turns green when done.
- **Export CSV**: saves the current view (deduped or not) as CSV with a header row. **Excel-safe** (on by default) puts an apostrophe in front of values that start with `=`, `+`, `-` or `@` (plain numbers excepted), so attacker-controlled log text cannot run as a formula when the export is opened in Excel. Column headers are always written exactly. Untick it to export exact values.

**Regex builder**
- Open it with the `.*` icon on any value row, or select a value and click **Build regex…** in the bottom panel. If you highlight part of the text in the bottom panel first, the builder starts with that part selected.
- In the builder, highlight any part of the value with the mouse to target only that part. **Use whole value** goes back to the full value.
- **Match the selection as:** exact text (special characters escaped), digits as `\d` (letters kept), digits and letters as `\d` / `[A-Za-z]`, or "anything up to the next character" (e.g. `[^:]+`, the usual extraction pattern). Pick **Same length** (`\d{12}`) or **Any length** (`\d+`).
- **Context before / after:** how many characters around the selection to include literally. **Anchor** ticks add `^` / `$` and include everything up to the start / end of the value. **Generalize digits in the context** turns numbers in the context into `\d`.
- **Capture the selection as a named group** wraps it in `(?<name>...)`.
- **As a search** writes the regex as a search line for **Elastic Lucene** (`field:/.../`), **Elastic ES|QL** (`| WHERE field RLIKE """..."""`), **Elastic EQL** (`field regex """..."""`), **Splunk** (`| regex`, or `| rex` with a capture group) or **Sentinel KQL** (`matches regex`, or `extract()` with a capture group). The choice is remembered.
- The Elastic forms are translated, because Elastic regex is a different dialect: it always matches the whole value, so `^` and `$` are dropped and an open end gets `.*`; `\d`, `\w` and `\s` become classes such as `[0-9]`; `@ # & < > ~ "` are escaped; named groups become plain groups and lazy quantifiers become greedy. Lookarounds and back-references cannot be translated and say so. **Ignore case** writes letters as `[aA]` for Elastic (Elastic regex is case-sensitive) and adds `(?i)` for Splunk and Sentinel. A note under the line lists every change, including the warning that a leading `.*` is slow on large indices.
- Live test: confirms the regex matches the selected value (and what it captures), counts how many values in the current field match (inside any drill-down filter), and lists a few other matches.
- **Copy regex**, **Copy** (the search line), or **Search values with it** (puts it in the value search box with Regex ticked).
- Example: value `arn:aws:iam::111122223333:role/ExampleRoleA`, highlight `ExampleRoleA`, letters and digits / any length, 5 characters of context before, capture as `role` gives `role\/(?<role>[A-Za-z]+)`, which captures ExampleRoleA, ExampleRoleB and ExampleRoleC.
- The syntax works in JavaScript, PCRE and Splunk. The builder's test is case-sensitive (like Splunk); the value search box ignores case. If a value contains backslashes, check the rex line in Splunk, since SPL quoting can need them doubled.

**Filters**
- The filter bar sits under the header whenever a file is open: **+ Add filter**, the filter chips, the match count, then ↶ ↷ (undo, redo), **Find in all fields…**, **Tune ▾**, **Copy as query ▾**, **Export rows** and **Clear all**.
- **+ Add filter** works like Kibana's filter editor. Pick a field (type to search, or `*` for any field), an operator and a value:
  - is / is not, is one of / is not one of (one value per line; the value box suggests the field's most common values)
  - exists / does not exist (rows where the field has a value, or is empty or missing)
  - contains / does not contain, starts with / does not start with (ignore case unless **Match case** is ticked)
  - matches wildcard / does not match wildcard (the whole value, `*` and `?`, as in Kibana exceptions)
  - matches regex / does not match regex (JavaScript regex, found anywhere in the value)
  - is between / is not between: numbers (`1,000` is fine) or IPv4 addresses, both ends included, either end optional (`http.response.status_code` 400 to 499)
  - is in CIDR range / is not in CIDR range: one or more IPv4 or IPv6 ranges (`10.0.0.0/8`, `2001:db8::/32`); a bare IP means that one address
  - Any field (`*`) works with contains, starts with, wildcard and regex, and searches every field except the original text of JSON columns.
  - The dialog shows how many rows the filter matches on its own and together with the other filters before you add it.
- **Chips**: click one to **Edit**, **Exclude results** / **Include results** (invert), **Switch off for now** (the chip stays, greyed out and struck through, and can be switched on again), **Copy as query** (that filter only) or **Remove**. × removes it too.
- **Undo / redo**: Ctrl+Z and Ctrl+Y (or Ctrl+Shift+Z) step back and forward through filter changes, including Clear all. The history is cleared when you load another file.
- **Copy as query ▾** (filter bar): every filter that is on, as one query in Kibana KQL, Elastic Lucene, ES|QL, EQL, Splunk SPL or Microsoft Sentinel KQL. Hover a language to preview it. Notes under the preview say what could not be expressed or was translated: KQL has no regex (use Lucene or ES|QL for that filter), EQL takes its time range from the rule, ES|QL needs a `FROM` line, and its `!=` would drop rows where the field is empty, so the query adds `IS NULL OR` to keep them. Multi-value fields may need `MV_EXPAND` in ES|QL, CIDR matching in KQL needs an ip-type field, and KQL and Lucene wildcards are case-sensitive on keyword fields. Time windows become a range on the time field (Splunk: `earliest=` / `latest=`).
- **Find in all fields…** (Ctrl+Shift+F): type a value (or a regex) to see every field that holds it, with rows, distinct matches and examples. Answers "which field has this IP, user or hash?". **Open** shows the field in Dedup, searched for the value; **Filter** adds a filter on that field; **Filter rows where any field matches** adds an any-field filter. Tick **Only filtered rows** to search inside the current filters.
- Funnel icon on a value (or Enter on a selected value): keep only rows that contain it.
- Circle-slash icon (or **Exclude this** in the bottom panel): remove rows that contain it. Rows where that field is empty are kept.
- **Tick several values** (checkbox column, Space on a selected value, or the header checkbox for every visible value). A bar appears with **Filter to these** (rows with any of them), **Exclude these**, **Copy**, **Copy as query**, **Exception…**, **Pattern…** and **Clear selection**.
- In Pivot, the funnel filters to the whole combination (every non-empty value in the row).
- **Time window** (**± Time…** in the bottom panel, or press **T** on a selected value): keep only rows within a range before and after the selected row's time. Pick before and after, before only, or after only, type an amount in seconds, minutes, hours or days (or click a preset: 1 min to 1 day), and the popover shows how many rows fall in the window before you apply it. In Dedup and Pivot the window is around the value's first to last seen. It shows as a **Time** chip and combines with the other filters; a new window replaces the old one. Rows without a readable time are left out while it is on.
- Field counts and value lists reflect only the matching rows. Filters combine with AND. Remove one with its ×, or click **Clear all**.
- **Export rows** (in the filter bar) saves every column of the matching rows as CSV with the original header, so you can hand a subset off or attach it to a case. The original file is never changed.

**Tuning** (**Tune ▾** in the filter bar)
- **Build exception from these filters…** turns the active filters into Kibana exception conditions; **from scratch…** starts empty. Ticked values have **Exception…** in the selection bar, and a filter chip has **Build exception…**.
  - Conditions: is, is not, is one of, is not one of, exists, does not exist, matches and does not match (`*` and `?`), joined with AND. Contains and starts with become wildcards. Regex, range, CIDR, time and any-field filters are listed as left out, because Kibana exceptions cannot hold them.
  - **Impact**: rows suppressed in this file and in the filtered rows, with the rules, hosts and users touched. Warnings for an exception that suppresses half the file or more, spans more than 10 hosts or users, matches nothing, has only "not" conditions, or keys only on attacker-chosen values (process name, command line, file name) without a path, hash, signer or host.
  - **Case**: Kibana exceptions are case-sensitive on keyword fields. Values that differ only by case (`CcmExec.exe`, `ccmexec.exe`) are listed and can be added with one click.
  - **Outputs**: Kibana form (one line per condition), **Import file** (`.ndjson`: a detection exception list plus the item, for Rules > Shared exception lists > Import, or `POST /api/exception_lists/_import`), **API body** (for `POST /api/exception_lists/items`), **Rule query** (`and not (...)` in KQL, EQL, Lucene, SPL and Sentinel; `| WHERE NOT COALESCE(..., false)` in ES|QL so rows with a missing field are kept) and **Value list** (`.txt` for Manage value lists). The list ID, tab and language are remembered; no values are stored.
  - **Show the rows it suppresses** replaces the filters with the conditions (Ctrl+Z brings yours back).
- **Noise finder…**: for the rows in view, each field's most common value, its share of rows, distinct values and hosts (click a header to sort by Field, Share, Rows, Distinct or Hosts), with Filter, Exclude and Exception… on every line. ID-like fields and the time field are skipped.
- **When it happens…**: a weekday by hour table in the chosen zone, the busiest hours, quiet weekends and the most common gap between rows. A narrow window or steady gap points at a scheduled job.
- **Pattern from ticked values…** (also **Pattern…** in the selection bar): wildcard or regex candidates from the examples, each with the rows it matches, the examples it catches and the other values it would also catch. Edit it, copy it for the Kibana exception form, KQL, EQL, ES|QL, Lucene, SPL or Sentinel, add it as a filter, or use it in an exception.
- **Matches wildcard** is also a filter operator: the whole value, `*` for any run of characters, `?` for one character.

**IOCs and reputation lookups**
- Fields whose values are mostly IPs, domains, URLs, emails, hashes, ARNs, CVEs, ATT&CK IDs, SIDs, registry keys or file paths get a tag in the field list, colored by family: IPs teal, domains, URLs and emails violet, hashes, paths and registry keys olive, CVEs, ATT&CK IDs, SIDs and ARNs rose. The same colors mark IOC chips in the value panel and the type column of the IOC list; a public IP or domain gets a filled teal **public** tag.
- **IOCs** (header) scans every cell, including text and JSON, and lists each IP, domain, URL, email, MD5/SHA1/SHA256 hash, AWS ARN, CVE (`CVE-2021-44228`), MITRE ATT&CK technique or tactic ID (`T1059.001`, `TA0008`), Windows SID, registry key (`HKLM\...`, `\REGISTRY\MACHINE\...`) and Windows or UNC file path (the host of a UNC path is listed too) with the number of rows it is in and the columns where it was seen. It respects drill-down filters. Filter by kind (public IPs, private IPs, domains...), search, copy the shown list, or export it. The magnifier icon jumps to the field and searches for that IOC.
- The bottom panel lists the IOCs found in the selected value.
- **Lookups:** public IPs get an **AbuseIPDB** button, public domains (including the host of a URL) and MD5/SHA1/SHA256 hashes a **VirusTotal** button, CVEs an **NVD** button and ATT&CK IDs a **MITRE ATT&CK** button: the green arrow icon on a value row, the buttons on an IOC chip in the bottom panel, or the icon in the IOC list. Lookups only search those sites; nothing is submitted for scanning.
- **Lookup links…** (bottom panel or IOC list): add your own links, such as Shodan, GreyNoise, urlscan.io, Cisco Talos (one-click presets) or an internal tool. A link is a URL with `{value}` where the value goes (`https://www.shodan.io/host/{value}`); pick which kinds of value it applies to (IP, domain, URL, hash, email, CVE, ATT&CK ID, SID, or any value). Links for IPs, domains and URLs apply to public values only unless you tick "also private IPs and internal domains". Only `https://` and `http://` links are accepted. Each link gets a lettered icon (its initials, such as Sh for Shodan or GN for GreyNoise, or one or two characters you type in **Icon**) next to the built-in lookup icon on value rows and in the IOC list, so you can open it in one click. The first 4 links get icons; every link is listed in the bottom panel. Links are remembered in this browser.
- Domain detection uses a list of real top-level domains, so field-like text such as `alert.facts`, `host.name` or `readme.md` is not treated as a domain. The trade-off: `.id`, `.name`, `.md`, `.py`, `.sh` and a few other TLDs that clash with file extensions or field names are skipped.

**Other**
- **Help** (header, or F1, or ? when not typing): every capability of both tabs and the keyboard shortcuts, with a search box.
- **⋯** (header, top right): dark mode (remembered), **Lookup links…**, **Highlight rules…**, **Hidden fields…** and **Run self-test**, which runs the acceptance tests in the page.

## Pipeline tab

For a config entry like

```yaml
acme.alert.account:
  - '{{ result.rget("SRC.accountRef") }}'
```

the table shows `acme.alert.account` → `SRC.accountRef`, without you reading the template syntax.

**Using it**
- Click **Pipeline** at the top. Paste the YAML into the text box, or click **Load file…** (`.yaml`, `.yml`, `.txt`; Ctrl+O), or drop a file on the window. Click **Parse** or press Ctrl+Enter. **Clear** empties the box and the results. **Hide editor** gives the table more room.
- **Parse errors** show the line and column, a few lines of context and a **Go to line** button. Your text is never cleared on an error, and the last good result stays on screen.
- **Main table:** Stage | Output field | Source field(s) | How | Template. Click ▸ in the Template column to see the full template, every `pipeline_code` snippet it uses (the whole chain) and any `pipeline_meta` values it uses. **Expand all** opens every row.
- **Highlight in the editor:** click a row and its entry is highlighted in yellow in the YAML editor, which scrolls to it: the output key and its template, the search item, `time_field`, `group_fields`, the lookup, or the setting. The `pipeline_code` snippets and `pipeline_meta` values it uses are highlighted in blue. A line under the editor gives the line numbers (click one to jump there) and a **Clear** link. Editing the text clears the highlight. If the editor is hidden, clicking a row opens it.
- **Source fields (left):** every source field referenced anywhere, with how many rows use it. Sort by name or by uses. **Every use** lists each reference as source → output · stage · how. Click a field to show only the rows that use it (click again, or the × on the chip, to clear). Fact refs are listed in their own group.
- **Stage filter**: the stage button above the table (**All stages ▾**) lists each stage with its output count. Tick the stages to show or click **only** next to one; clicking a stage name in the table shows just that stage (click again for all). The source field list and its counts, Copy all visible and Export CSV follow the selection, and it survives a re-parse while those stages still exist.
- **Search** matches output and source field names (Ctrl+F). **Stage settings** shows or hides other stage keys (`plugin:`, `pattern:`, `target:`, `template:`...), which are shown as raw values with no field extraction.
- Every field name has a copy icon. **Copy all visible** copies the listed source fields (left) or the visible rows as tab-separated text that pastes into Excel (right). Buttons turn green after copying. **Export CSV** saves the visible rows (Excel-safe by default).
- Unresolved references are counted in the summary line; click the count to see only those rows.

**What it reads**

| In the config | Shown as |
|---|---|
| `result.rget("X")` | `X`, direct |
| `result.rget(["X", "Y"])` | `X` then `Y`, fallback 1/2 and 2/2 |
| `result.rget("Prefix." ~ var)` | `Prefix.{key1\|key2}` when `var` comes from a `pipeline_meta` map or list (directly, through a `{% for %}` loop or through a `pipeline_code` snippet), otherwise `Prefix.<dynamic>`; dynamic, shown in orange |
| `result.rget("X") \| json_query("[].sub")` | `X[].sub`, direct + json_query (also when the filter is on the next line or after other filters) |
| `result.fget("Z")` | `Z` as a **fact ref** (purple): a field built earlier, not counted as a source field |
| `pipeline_code("name")` | The snippet's fields, with How = `via code: name`; nested snippets show the chain, e.g. `via code: target > name_param`. Cycles are reported, not followed. |
| `pipeline_meta("name")` | "uses meta: name" |
| A list of templates under one output | Alternatives tried in order, marked alt 1, alt 2... |
| `search:` strings | Field names directly before a `:` outside quoted text (also after `NOT`, `-` and `(`, and `_exists_:field`). `{{ pipeline_code(...) }}` inside a search is expanded too. |
| `group_fields:`, `time_field:` | The names as written |
| `lookups:` (map or list) | One row per lookup, labeled with its name and kind, from its `value:` template |

- Templates can span lines; arguments and filters can sit on later lines. Single and double quotes both work. Jinja comments `{# ... #}` are ignored.
- Duplicate source fields within one output are shown once.
- Anything that cannot be worked out shows as `unresolved: <raw snippet>` (for example `result.rget(somevar)` with no known value, or a `pipeline_code` name that is not defined). Parsing never stops because of one bad template.
- Unknown top-level keys are ignored.

## How JSON columns are handled

A column becomes a JSON column when at least one of its cells parses as a JSON object or array.

| Cell content | What you get |
|---|---|
| Object `{"role": ["a"], "src_ip": ["1.1.1.1","2.2.2.2"]}` | Field `alert.facts` keeps the original text. Subfields `alert.facts.role` and `alert.facts.src_ip`. Each array element is its own value (two IPs = two values, never `ip1\|ip2`). |
| Nested objects `{"user": {"name": "bob"}}` | Flattened recursively: `alert.facts.user.name`. |
| Array of objects `{"users": [{"name": "a"}, {"name": "b"}]}` | `alert.facts.users` lists each object as compact JSON; `alert.facts.users.name` lists a, b. |
| Bracketed list `["alertable","user"]` | The column field (`alert.tags`) lists each element. The original text is in `alert.tags (raw)`. |
| Array of JSON strings `["{\"user\":\"bob\"}"]` | Elements are shown as readable text, and valid inner JSON is parsed into subfields (`col.user`). |
| Looks like JSON but broken (`{ "role": [`) | Raw text kept as the value in the column field, counted as a parse warning. |
| Plain text in a JSON column | Kept as a value in the column field. |

Other rules:
- Column names with dots (`alert.facts`) are plain names, not paths.
- If a JSON subfield would have the same name as a real column, it gets a ` [json]` suffix so the two are never merged.
- Numbers are text. `3,463` stays `3,463`.
- Empty cells, empty arrays and JSON `null` are not values; they count as empty rows.
- Count in Dedup mode counts occurrences. If one row has the same value twice in an array, it counts twice. The Rows column counts each row once.

## Testing

**In the page:** open **⋯** and click **Run self-test**. It runs 271 checks (227 for the CSV tab including 27 for pasted JSON, 6 for hidden fields, 2 for the pivot field filter, 61 for time zones, decoders, code explanations, the new IOC types, lookup links and their icons, saved grid views, subnets, rare values, the grid and highlight rules, and 30 for the filter builder operators, any-field search, filters as KQL, Lucene, ES|QL, EQL, SPL and Sentinel queries, Elastic regex translation and Entra result codes, 16 for tuning: wildcard filters, exception entries, NDJSON, exclusion clauses, case variants, impact warnings, the noise finder, wildcard and regex candidates, pattern checks and time buckets; and 44 for the Pipeline tab): the acceptance sample (row count, role/IP/tag/title/size counts, dedup on and off), the malformed-JSON row, a plain CSV, UTF-8 BOM with CRLF line endings, nested and stringified JSON, column name collisions, drill-down, export quoting, Excel-safe output and filtered-row export, the regex builder, time parsing, first/last seen and time windows, include/exclude/multi-value filters, pivot with up to 5 extra fields, IOC detection (public vs private, no false hits on field names), lookup URLs, defanging, the six query formats, and tab delimiters. The Pipeline checks run the acceptance config from the spec (every output, source and How value), plus parse errors with line numbers, duplicate keys, snippet cycles, missing snippets, unresolved variables, constants, quoting, comments, search parsing, dynamic keys and where each row sits in the text for the editor highlight. The JSON checks use the Kibana sample (`sample_kibana.json`): hit detection, flattening, arrays and arrays of objects, number text, field order, first/last seen, filters, pivot, row export and IOC tags, plus NDJSON, Splunk, wrapped, `rawResponse` and fields-only shapes, mixed shapes and error line numbers. Buttons in the results load the built-in sample CSV, sample JSON or sample pipeline config.

**Sample files** (open them with the tool to check by eye):
- `sample.csv`: the acceptance sample (6 rows).
- `sample_malformed.csv`: the same plus a 7th row with broken JSON (expect 1 parse warning).
- `sample_plain.csv`: a normal CSV with no JSON.
- `sample_kibana.json`: a Kibana / Elasticsearch search response with 3 hits (paste it, or open it with Open CSV…).

**Command line (optional, needs Node.js):** runs the same checks (CSV checks against the sample files on disk).

```powershell
node tests\run-tests.js
```

**Performance:** a generated 20 MB export (59,174 rows, pretty-printed JSON in every row) loads in about 0.2 to 0.3 seconds; dedup (with first/last seen) and search on any field take under 30 ms, a 25 MB pretty-printed Elasticsearch response (3,577 hits) pastes in about 0.4 s; a two-field pivot about 0.1 s (a six-field pivot about 0.8 s), a time window about 1 ms, and a full IOC scan about 0.6 s. On the 20 MB export a 12-column grid builds in about 40 ms and sorts in about 90 ms, subnet grouping takes about 30 ms and highlight rules about 2 ms. Filter builder tests (contains, regex, range, CIDR) take under 15 ms, and Find in all fields about 20 ms. On a 21.7 MB, 140,000-row file the noise finder takes about 30 ms, exception impact about 6 ms and the weekday by hour table about 8 ms.

## Files

| File | Purpose |
|---|---|
| `explorer.html` | The tool (both tabs, with js-yaml 4.1.0 inlined). |
| `sample.csv`, `sample_malformed.csv`, `sample_plain.csv`, `sample_kibana.json` | Test data. |
| `tests/run-tests.js` | Optional Node test runner. |

## License

MIT, see [LICENSE](LICENSE). The page includes an unmodified copy of [js-yaml](https://github.com/nodeca/js-yaml) 4.1.0 (MIT); its license notice is kept in `explorer.html`.

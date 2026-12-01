# Responsive hotfix regression checks

These checks serve `cct-website/site` directly. They do not rebuild historical
generators, send inquiries, change Netlify, or deploy anything.

## Run locally

Use Node.js 22 or later and Git with the approved reference commit
`7847ff399cf3a2e45b0eac8c8e52e1435753d4f7` available locally:

```powershell
npm.cmd --prefix qa ci
npm.cmd --prefix qa exec -- playwright install chromium webkit
npm.cmd --prefix qa test
```

On Linux, install Playwright browser system dependencies as well. Reports,
failure screenshots and traces go to a timestamped `cct-regression-*` directory
in the system temporary directory. Set `CCT_TEST_OUTPUT` to choose another
artifact directory. The JSON report records individual outcomes and attachments.
Test servers use ports 4176 and 4177. Stop unrelated servers on these ports
before running. All POST requests are intercepted; the test server also refuses
to forward submissions if interception is missing.

For a local visual/interaction preview without running tests:

```powershell
node qa/server.cjs
```

Open `http://127.0.0.2:4176`. This loopback server returns a deliberate failure
for manual submissions. The private mobile preview below provides simulated
success. Neither server forwards any inquiry to production.

Create an HTML evidence report with extracted mobile screenshots:

```powershell
node qa/report.cjs "$env:TEMP\cct-review" "C:\path\to\results.json"
```

Additional JSON reports may follow the first to combine targeted reruns. The
report uses the latest execution per test and lists its sources. Keep report
artifacts outside the published site.

The suite discovers all 14 published routes. It covers viewport reflow, computed
font enlargement at 125/150/200%, Chromium CSS text inflation, estimate entry
points, form response states, repeated modal lifecycles, focus and scroll
restoration, viewport transitions, navigation, gallery interactions and axe
accessibility scans. Each overflow assertion compares document `scrollWidth`
with `clientWidth`, recording `innerWidth` and visual viewport metrics
separately. Deliberate zoom has a separate check: a smaller visual viewport
under user zoom is not itself evidence of document overflow.

Normal-size screenshots compare the candidate directly against the approved
Git commit in the same browser run. Never update the reference just to pass a
failure; inspect the actual difference. Browser font stress and simulated
viewport/keyboard changes do not replace physical-device testing.

Two existing headings exceeded their containers at normal size: the homepage
spotlight at 1440px and Narragansett hero at 375px. Their corrected wrapping is
an explicit, bounded screenshot exception; all pixels outside those headings
must match. The report attaches both screenshots and pixel counts.

## Private mobile preview

Use an official Cloudflare `cloudflared` executable stored outside this
repository. Launch from the repository root:

```powershell
node qa/start-preview.cjs --cloudflared C:\path\to\cloudflared.exe --state "$env:TEMP\cct-private-preview.json"
```

The launcher creates a random password, starts a loopback-only preview and a
temporary HTTPS tunnel, then writes the URL, password and eight-hour expiry to
the local state file. Do not publish or commit that file. The preview requires
password authentication, uses secure HttpOnly cookies, sends `X-Robots-Tag:
noindex, nofollow, noarchive`, and disallows crawling in `robots.txt`.
It serves the publish directory only. Forms return simulated success locally;
no inquiry is forwarded, saved or emailed. Use fictional details only.

Send the URL to your own Messenger conversation and open it inside Messenger.
Copy the password separately from the local state file and sign in. Keep this
computer awake and the launcher running. Ctrl+C stops both services; the
preview expires after eight hours. Restart to obtain a fresh URL/password.
This does not modify DNS, a hosting account or the production deployment.

## Physical-device release checklist

Record device model, OS version, app/browser version, text settings, date and
result separately for iOS Safari, Android Chrome, Messenger, Facebook and
Instagram. Test the actual embedded browser; browser emulation is insufficient.

- Open the private preview through a message/link in each app. Check 320–430px
  equivalent portrait widths where available, landscape and a tablet.
- Check Home, Services, Gallery, Contact and every remaining route at default
  text size and the device's larger-text/browser text settings through 200%.
  Check titles, service cards, contact details, menus and footer for clipped or
  horizontally overflowing text. Preserve pinch zoom and test intentional zoom.
- Open the estimate from header, body and footer. The keyboard should stay
  closed until an editable field is chosen. The heading should receive focus
  and be announced by VoiceOver/TalkBack where available.
- Scroll the form to Submit while Close stays reachable. Focus each field to
  show the real keyboard; switch fields, rotate, hide/show browser controls,
  dismiss the keyboard and confirm both buttons remain reachable. Check safe
  areas on a notched device.
- Close using Close, backdrop and Escape with a hardware keyboard. Reopen at
  least three times from different page scroll positions. Check restored scroll,
  focus, background links and absence of blank space on the right.
- With fictional data, test required fields, invalid email and successful
  simulated submission. Confirm the exact thank-you message is visible and
  announced. The private preview does not verify real email delivery.
- Test navigation dropdown, gallery filters/project overlay/photo zoom, gallery
  Play/Pause, photo swipe navigation, homepage slideshow, comparison slider and review controls. Test
  reduced motion, visible keyboard focus and screen-reader navigation.
- Capture screenshots/video of any failure with the device/app/text settings.
  Obtain owner approval before any production push or deployment.

Keep this suite in release review, archive its artifacts, and require the
physical-device matrix for changes affecting modals, typography or navigation.
Automated axe results supplement manual focus, reading-order and zoom checks.

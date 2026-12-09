/* Reserved-data tutorial capture. Run against an isolated build: no real console. */
const { chromium } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

(async () => {
  const target = process.argv[2];
  const output = process.argv[3];
  if (!target || target !== 'http://127.0.0.1:18790/firewall-planner' || !output) {
    throw new Error('Supply an isolated loopback standalone calculator URL and a new output folder.');
  }
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.mkdirSync(output, { recursive: false });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 4 / 3 });
    page.setDefaultTimeout(5000);
    await page.route('**/*', route => new URL(route.request().url()).origin === new URL(target).origin ? route.continue() : route.abort());
    
    await page.addInitScript(()=>{sessionStorage.setItem('ztf-ui-store',JSON.stringify({state:{sessionToken:'isolated-tutorial',user:{username:'example-admin',role:'admin'},settings:{},ztfInstalled:true,sidebarOpen:true,sidebarPreferenceInitialized:true},version:0}));localStorage.setItem('ztf-theme-mode','light')});
    await page.route('**/api/**',route=>route.fulfill({json:{}}));
    await page.route('**/health',route=>route.fulfill({json:{ztf:{installed:true}}}));
    await page.goto(target);

    await page.getByRole('heading', { name: 'Connectivity calculator', exact: true }).waitFor();
    const frames = [];
    async function shot(id, anchor, focus) {
      if (focus) await focus.scrollIntoViewIfNeeded();
      await page.evaluate(() => document.activeElement?.blur());
      await page.screenshot({ path: path.join(output, `${id}.png`) });
      frames.push({ id, anchor, file: `${id}.png` });
    }
    await shot('01-overview', 'You are deploying');
    await shot('02-simulated', 'We will use a simulated');
    await shot('03-versions', 'Start in Deployment', page.getByText('Your deployment', { exact: true }));
    await shot('04-services', 'Enable Prism Central', page.getByText('Workflows and company services', { exact: true }));
    const next = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Save configuration', exact: true }).click();
    const project = JSON.parse(fs.readFileSync(await (await next).path(), 'utf8'));
    fs.writeFileSync(path.join(output, 'simulated-configuration.json'), JSON.stringify(project, null, 2) + '\n');
    const profile = { schemaVersion: 1, kind: 'cluster-network-profile', name: 'Example site - simulated', owner: 'Example network team', scope: 'Documentation example only; not a real site confirmation', reference: 'SIMULATED-NETWORK-DESIGN-01', endpoints: Object.fromEntries(['dns', 'ntp', 'directory', 'jump'].map(role => [role, project.input.endpoints[role]])), directoryPort: project.input.directoryPort, returnMode: 'review', returnEvidence: '' };
    await page.getByLabel('Open company network profile file', { exact: true }).setInputFiles({ name: 'example-site-profile.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(profile)) });
    await shot('05-profile', 'Load your company', page.getByRole('button', { name: 'Load company / site network profile', exact: true }));
    await page.getByRole('button', { name: 'Addresses', exact: true }).click();
    await shot('06-addresses', 'In Addresses');
    const addresses = page.locator('textarea').first();
    await shot('07-inventory', 'Add the cluster virtual', addresses);
    await page.getByRole('button', { name: 'Deployment & services', exact: true }).click();
    await shot('08-darksite', 'Configuration questions explain', page.getByLabel('LCM repository URL', { exact: true }));
    await shot('09-downloaders', 'The configured URLs', page.getByLabel('LCM cvms exact sources', { exact: true }));
    await page.getByRole('button', { name: 'Configuration questions', exact: true }).click();
    await shot('10-questions', 'For each of the six ZTF');
    await page.getByRole('button', { name: /ZTF to Prism Element API/ }).click();
    await shot('11-ztf-path', 'supply the real caller', page.getByLabel('ZTF to Prism Element API: used', { exact: true }));
    await page.getByRole('button', { name: /Does the firewall track connections/ }).click();
    await shot('12-reply', 'Now consider replies', page.getByLabel(/How does the firewall handle TCP/));
    await shot('13-evidence', 'Only select Stateful', page.getByLabel(/Firewall-team confirmation reference/));
    const check = page.getByRole('button', { name: /Download.*checklist/i });
    if (await check.count()) {
      const download = page.waitForEvent('download'); await check.click();
      await (await download).saveAs(path.join(output, 'simulated-firewall-checklist.txt'));
    }
    await page.getByRole('button', { name: /How will administrators test CVM connectivity/ }).click();
    await shot('14-ping', 'For administrator diagnostics', page.getByLabel('Which administrator-to-CVM diagnostic access is actually needed?', { exact: true }));
    await page.getByRole('button', { name: 'Rules & gaps', exact: true }).click();
    await shot('15-rules', 'Open Rules and gaps');
    await page.getByLabel('Search connectivity', { exact: true }).fill('2106');
    await shot('16-2106', 'For the documented modern profile');
    await page.getByLabel('Search connectivity', { exact: true }).fill('');
    await shot('17-exports', 'Export the matrix CSV');
    for (const [button, file] of [['Export matrix CSV', 'simulated-matrix.csv'], ['Export full source coverage', 'simulated-source-coverage.csv'], ['Export missing details', 'simulated-missing-details.csv']]) {
      const download = page.waitForEvent('download');
      await page.getByRole('button', { name: button, exact: true }).click();
      await (await download).saveAs(path.join(output, file));
    }
    await shot('18-finish', 'A complete calculation still');
    fs.writeFileSync(path.join(output, 'frames.json'), JSON.stringify(frames, null, 2) + '\n');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

import { expect, test } from '@playwright/test';
import {
	dismissCookieBanner,
	END_ID,
	END_NAME,
	selectLocation,
	START_ID,
	START_NAME,
	waitForHydration
} from './testData';

test('homepage renders navigation data and opens a selected route', async ({ page }) => {
	const response = await page.goto('/');

	expect(response?.status()).toBe(200);
	await waitForHydration(page);
	await expect(page.getByRole('link', { name: 'GHB nav' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Mapa', exact: true })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Navigace' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Přednastavené cesty' })).toBeVisible();
	await dismissCookieBanner(page);

	const navigation = page.locator('.styled_select');
	const navigateButton = navigation.getByRole('button', { name: 'Navigovat', exact: true });
	await expect(navigateButton).toBeDisabled();

	await page.locator('#from').click();
	await expect(
		page.locator('.svelte-select-list .list-item').filter({ hasText: START_NAME })
	).toBeVisible();
	await page.keyboard.press('Escape');

	await selectLocation(page, '#from', START_NAME);
	await expect(navigateButton).toBeDisabled();
	await selectLocation(page, '#to', END_NAME);
	await expect(navigateButton).toBeEnabled();

	await navigateButton.click();
	await expect(page).toHaveURL(`/map/${START_ID}/${END_ID}`);
	await expect(page.locator('#map')).toBeVisible();
});

test('a preset route can be opened and cleared without reloading the map', async ({ page }) => {
	await page.goto('/');
	await waitForHydration(page);
	await dismissCookieBanner(page);
	const preset = page
		.getByRole('row')
		.filter({ hasText: START_NAME })
		.filter({ hasText: END_NAME });
	await preset.getByRole('button', { name: 'Navigovat' }).click();
	await expect(page).toHaveURL(`/map/${START_ID}/${END_ID}`);

	const map = page.locator('#map');
	const route = map.locator('.leaflet-overlay-pane path');
	await expect(route.first()).toHaveAttribute('d', /.+/);
	await map.evaluate((element) => element.setAttribute('data-e2e-map', 'original'));
	await page.getByRole('button', { name: 'Vymazat navigaci' }).click();
	await expect(page).toHaveURL('/map');
	await expect(map).toHaveAttribute('data-e2e-map', 'original');
	await expect(route).toHaveCount(0);
	await expect(page.getByRole('button', { name: 'Navigovat', exact: true })).toBeDisabled();
});

test('only anonymous navigation responses can be shared by the CDN', async ({ request }) => {
	for (const url of ['/', '/map']) {
		const anonymous = await request.get(url);
		expect(anonymous.status(), url).toBe(200);
		expect(anonymous.headers()['vercel-cache-tag']).toBe('ghbnav-public-navigation');
		expect(anonymous.headers()['vercel-cdn-cache-control']).toContain('public');

		const personalized = await request.get(url, { headers: { Cookie: 'theme=ghb_dark' } });
		expect(personalized.status(), url).toBe(200);
		expect(personalized.headers()['cache-control']).toContain('no-store');
		expect(personalized.headers()['cdn-cache-control']).toContain('private');
		expect(personalized.headers()['vercel-cdn-cache-control']).toContain('no-store');
		expect(personalized.headers()['vercel-cache-tag']).toBeUndefined();
	}
});

test('dark-mode switch is rendered correctly before JavaScript starts', async ({
	browser,
	baseURL
}) => {
	const context = await browser.newContext({ javaScriptEnabled: false });
	await context.addCookies([{ name: 'theme', value: 'ghb_dark', url: baseURL! }]);
	const page = await context.newPage();

	await page.goto('/');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'ghb_dark');
	const themeSwitch = page.locator('label[aria-label="modeChangeLabel"]');
	await expect(themeSwitch.locator('input')).toBeChecked();
	await expect(themeSwitch.locator('.swap-on')).toHaveCSS('opacity', '1');
	await expect(themeSwitch.locator('.swap-off')).toHaveCSS('opacity', '0');

	await context.close();
});

test('navigation selects use readable theme colors in dark mode', async ({ page, baseURL }) => {
	await page.context().addCookies([{ name: 'theme', value: 'ghb_dark', url: baseURL! }]);
	await page.goto('/');
	await waitForHydration(page);
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'ghb_dark');

	const input = page.locator('#from');
	await input.click();
	const option = page.locator('.svelte-select-list .item').filter({ hasText: START_NAME });
	await expect(option).toBeVisible();

	const themeTextColor = await page
		.locator('body')
		.evaluate((element) => getComputedStyle(element).color);
	await expect(input).toHaveCSS('color', themeTextColor);
	await expect(option).toHaveCSS('color', themeTextColor);
});

test('all supported direct map URL shapes survive a full page load', async ({ page }) => {
	for (const url of ['/map', `/map/${START_ID}`, `/map/${START_ID}/${END_ID}`]) {
		const response = await page.goto(url);
		const map = page.locator('#map');

		expect(response?.status(), url).toBe(200);
		await expect(map).toBeVisible();
		await expect(map).toHaveClass(/leaflet-container/);
		await expect(map.locator('.leaflet-map-pane')).toHaveCount(1);
		await expect(map.locator('.leaflet-image-layer')).not.toHaveCount(0);
	}

	const notFound = await page.goto(`/map/${START_ID}/${END_ID}/extra`);
	expect(notFound?.status()).toBe(404);
});

test('changing a map route preserves the map and avoids document/loading requests', async ({
	page
}) => {
	await page.goto(`/map/${START_ID}`);
	await waitForHydration(page);
	await expect(page.locator('#map')).toHaveClass(/leaflet-container/);
	await expect(page.locator('#map .leaflet-map-pane')).toHaveCount(1);
	const navigateButton = page.getByRole('button', { name: 'Navigovat', exact: true });
	const clearButton = page.getByRole('button', { name: 'Vymazat navigaci', exact: true });
	const [navigateBox, clearBox] = await Promise.all([
		navigateButton.boundingBox(),
		clearButton.boundingBox()
	]);
	expect(navigateBox).not.toBeNull();
	expect(clearBox).not.toBeNull();
	expect(Math.abs(navigateBox!.y - clearBox!.y)).toBeLessThanOrEqual(1);
	await page
		.locator('#map')
		.evaluate((element) => element.setAttribute('data-e2e-map', 'original'));

	const documentRequests: string[] = [];
	const loadingRequests: string[] = [];
	page.on('request', (request) => {
		if (request.isNavigationRequest()) documentRequests.push(request.url());
		if (new URL(request.url()).pathname === '/loading') loadingRequests.push(request.url());
	});

	await selectLocation(page, '#to', END_NAME);
	await page.locator('.styled_select').getByRole('button', { name: 'Navigovat' }).click();

	await expect(page).toHaveURL(`/map/${START_ID}/${END_ID}`);
	await expect(page.locator('#map')).toHaveAttribute('data-e2e-map', 'original');
	await expect(page.locator('#map .leaflet-overlay-pane path').first()).toHaveAttribute('d', /.+/);
	expect(documentRequests).toEqual([]);
	expect(loadingRequests).toEqual([]);
});

test('invalid map endpoints remain on the compatible route and show an error', async ({ page }) => {
	const response = await page.goto(`/map/not-a-marker/${END_ID}`);

	expect(response?.status()).toBe(200);
	await expect(page.getByRole('alert')).toContainText('Počáteční bod zadaný v adrese neexistuje');
});

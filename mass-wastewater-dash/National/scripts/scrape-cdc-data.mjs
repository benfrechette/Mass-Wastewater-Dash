import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const API_URL = 'https://data.cdc.gov/resource/j9g8-acpt.json';
const PAGE_SIZE = 50_000;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const dataDirectory = path.resolve(scriptDirectory, '../../data');
const outputFile = path.join(dataDirectory, 'cdc-wastewater.json');

async function getPreviousFetchTime() {
	try {
		const savedData = JSON.parse(await readFile(outputFile, 'utf8'));
		return Date.parse(savedData.fetchedAt);
	} catch {
		return Number.NaN;
	}
}

async function fetchAllRecords() {
	const records = [];

	for (let offset = 0; ; offset += PAGE_SIZE) {
		const url = new URL(API_URL);
		url.searchParams.set('$limit', String(PAGE_SIZE));
		url.searchParams.set('$offset', String(offset));

		const response = await fetch(url, {
			headers: { Accept: 'application/json' },
			signal: AbortSignal.timeout(60_000),
		});
		if (!response.ok) {
			throw new Error(`CDC API request failed (${response.status}): ${await response.text()}`);
		}

		const page = await response.json();
		if (!Array.isArray(page)) throw new Error('CDC API returned an unexpected response.');
		records.push(...page);
		if (page.length < PAGE_SIZE) break;
	}

	return records;
}

async function main() {
	const previousFetch = await getPreviousFetchTime();
	if (
		process.env.CDC_FORCE_REFRESH !== 'true' &&
		Number.isFinite(previousFetch) &&
		Date.now() - previousFetch < WEEK_MS
	) {
		console.log(`CDC data was fetched less than a week ago; skipping. Set CDC_FORCE_REFRESH=true to refresh.`);
		return;
	}

	const records = await fetchAllRecords();
	const output = `${JSON.stringify({ fetchedAt: new Date().toISOString(), records }, null, 2)}\n`;

	await mkdir(dataDirectory, { recursive: true });
	const temporaryFile = `${outputFile}.tmp`;
	await writeFile(temporaryFile, output, 'utf8');
	await rename(temporaryFile, outputFile);

	console.log(`Saved ${records.length} CDC wastewater records to ${outputFile}`);
}

main().catch((error) => {
	console.error(`CDC wastewater scrape failed: ${error.message}`);
	process.exitCode = 1;
});

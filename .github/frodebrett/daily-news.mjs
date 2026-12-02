import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const app = 'dagens-utfordring';
const folder = 'json/weekly-daily';
const dayLength = 86_400_000;
const timeZone = 'Europe/Oslo';
const dateFormat = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone });
const hourFormat = new Intl.DateTimeFormat('nn-NO', { hour: 'numeric', hourCycle: 'h23', timeZone });
const offset = (date, days) => new Date(Date.parse(date) + days * dayLength).toISOString().slice(0, 10);

export function packDailyQuestions(saturday, items) {
  const week = offset(saturday, 2);
  return {
    app, version: 1, week,
    questions: Object.fromEntries(items.map(({ question, answer, distractors, source }, index) => [
      offset(week, index), {
        question, answer, options: [answer, ...distractors],
        source: { title: source.title, publisher: source.publisher, url: source.url, published: source.published }
      }
    ]))
  };
}

export function writeDailyWeek(pack, appDirectory) {
  const directory = join(appDirectory, folder);
  mkdirSync(directory, { recursive: true });
  const filename = join(directory, pack.week + '.json');
  const json = JSON.stringify(pack, null, 2) + '\n';
  try {
    writeFileSync(filename, json, { flag: 'wx' });
  } catch (error) {
    if (error.code !== 'EEXIST' || readFileSync(filename, 'utf8') !== json) throw error;
  }
}

export function beforeDeadline(week, committedAt) {
  const committed = new Date(committedAt);
  if (!Number.isFinite(+committed)) return false;
  const date = dateFormat.format(committed);
  const sunday = offset(week, -1);
  return date < sunday || (date === sunday && Number(hourFormat.format(committed)) < 12);
}

export async function publishedQuestions(directory, { now = new Date(), committedAt } = {}) {
  const recent = offset(dateFormat.format(now), -13);
  const origin = join(directory, folder);
  const files = existsSync(origin) ? readdirSync(origin) : [];
  const questions = {};
  for (const file of files) {
    const week = file.slice(0, -5);
    if (!/^\d{4}-\d{2}-\d{2}\.json$/.test(file) || week < recent) continue;
    const pack = JSON.parse(readFileSync(join(origin, file), 'utf8'));
    if (pack.app !== app || pack.version !== 1 || pack.week !== week) throw Error('Ugyldig dagsveke ' + week);
    if (committedAt && !beforeDeadline(week, await committedAt('frodebrett/' + folder + '/' + file))) continue;
    Object.assign(questions, pack.questions);
  }
  return { app, version: 1, questions };
}

async function commitDate(path) {
  const { GITHUB_REPOSITORY, GITHUB_SHA, GITHUB_API_URL, GH_TOKEN } = process.env;
  const url = new URL(GITHUB_API_URL + '/repos/' + GITHUB_REPOSITORY + '/commits');
  url.search = new URLSearchParams({ path, sha: GITHUB_SHA, per_page: '1' });
  const response = await fetch(url, {
    headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + GH_TOKEN },
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw Error('Klarte ikkje å stadfeste publiseringsdatoen for ' + path + ' (' + response.status + ').');
  const [commit] = await response.json();
  if (!commit?.commit?.committer?.date) throw Error('Fann ingen commit for ' + path + '.');
  return commit.commit.committer.date;
}

async function main() {
  const site = process.argv[2];
  const committedAt = process.env.GITHUB_EVENT_NAME === 'push' ? commitDate : undefined;
  const data = await publishedQuestions(join(site, 'frodebrett'), { committedAt });
  writeFileSync(join(site, app, 'data/news.json'), JSON.stringify(data, null, 2) + '\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();

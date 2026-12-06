const fs = require('node:fs');
const path = require('node:path');

const username = 'k5iko945';
const timezone = 'Asia/Manila';
const outputPath = path.join('assets', 'cat-streak.svg');
const graphqlEndpoint = 'https://api.github.com/graphql';

const profileCreatedQuery = `
  query($login: String!) {
    user(login: $login) {
      createdAt
    }
  }
`;

const contributionQuery = `
  query($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      contributionsCollection(from: $from, to: $to) {
        contributionCalendar {
          weeks {
            contributionDays {
              date
              contributionCount
            }
          }
        }
      }
    }
  }
`;

function escapeXml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;'
  })[character]);
}

function parseDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`Invalid contribution date: ${date}`);
  }

  const [year, month, day] = date.split('-').map(Number);
  const timestamp = Date.UTC(year, month - 1, day);
  if (new Date(timestamp).toISOString().slice(0, 10) !== date) {
    throw new Error(`Invalid contribution date: ${date}`);
  }
  return timestamp;
}

function dateOffset(date, offset) {
  return new Date(parseDate(date) + offset * 86400000).toISOString().slice(0, 10);
}

function calculateStreaks(days, today = new Date().toISOString().slice(0, 10)) {
  parseDate(today);

  const byDate = new Map();
  for (const day of days) {
    if (!day || !Number.isInteger(day.contributionCount) || day.contributionCount < 0) {
      throw new Error('Contribution days must have a non-negative integer contributionCount.');
    }
    parseDate(day.date);
    if (byDate.has(day.date)) {
      throw new Error(`Duplicate contribution date: ${day.date}`);
    }
    byDate.set(day.date, day.contributionCount);
  }

  const sortedDates = [...byDate.keys()].sort();
  let longestStreak = 0;
  let runningStreak = 0;
  let previousActiveDate;

  for (const date of sortedDates) {
    if (byDate.get(date) === 0) {
      runningStreak = 0;
      previousActiveDate = undefined;
      continue;
    }

    runningStreak = previousActiveDate && dateOffset(previousActiveDate, 1) === date
      ? runningStreak + 1
      : 1;
    longestStreak = Math.max(longestStreak, runningStreak);
    previousActiveDate = date;
  }

  const todayHasContributions = (byDate.get(today) || 0) > 0;
  const streakEndDate = todayHasContributions ? today : dateOffset(today, -1);
  let currentStreak = 0;
  let cursor = streakEndDate;

  while ((byDate.get(cursor) || 0) > 0) {
    currentStreak += 1;
    cursor = dateOffset(cursor, -1);
  }

  return {
    currentStreak,
    longestStreak,
    todayContributions: byDate.get(today) || 0
  };
}

function catMood(streak) {
  if (streak >= 30) return 'legend';
  if (streak >= 7) return 'happy';
  if (streak > 0) return 'curious';
  return 'sleepy';
}

function renderCatStreakSvg({ days, totalContributions, updatedAt, today }) {
  if (!Array.isArray(days) || !Number.isInteger(totalContributions) || totalContributions < 0) {
    throw new Error('Cannot render cat streak without valid contribution data.');
  }

  const streaks = calculateStreaks(days, today);
  const mood = catMood(streaks.currentStreak);
  const updatedLabel = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(updatedAt);

  const mouth = mood === 'sleepy'
    ? '<path d="M171 157 Q180 163 189 157" fill="none" stroke="#90caf9" stroke-width="3" stroke-linecap="round"/>'
    : '<path d="M171 154 Q180 166 189 154" fill="none" stroke="#90caf9" stroke-width="3" stroke-linecap="round"/>';
  const eyes = mood === 'sleepy'
    ? '<path d="M151 132 Q160 126 169 132 M191 132 Q200 126 209 132" fill="none" stroke="#a78bfa" stroke-width="4" stroke-linecap="round"/>'
    : '<ellipse cx="160" cy="132" rx="5" ry="8" fill="#a78bfa"/><ellipse cx="200" cy="132" rx="5" ry="8" fill="#a78bfa"/>';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="260" viewBox="0 0 900 260" role="img" aria-labelledby="title description">
  <title id="title">Black cat GitHub contribution streak</title>
  <desc id="description">A ${mood} black cat. Current streak ${streaks.currentStreak} days, longest streak ${streaks.longestStreak} days, and ${totalContributions} total GitHub contributions.</desc>
  <rect width="900" height="260" rx="22" fill="#0A2B5E"/>
  <circle cx="150" cy="130" r="95" fill="#12396f"/>
  <path d="M122 187 C78 193 82 226 119 218 C139 213 135 197 123 198" fill="none" stroke="#080b12" stroke-width="17" stroke-linecap="round"/>
  <ellipse cx="164" cy="190" rx="59" ry="38" fill="#080b12"/>
  <path d="M125 131 L121 78 L159 103 Q180 94 201 103 L239 78 L235 132 Q239 170 180 177 Q121 170 125 131Z" fill="#080b12"/>
  <path d="M132 113 L129 88 L151 106 M208 106 L231 88 L228 113" fill="#a78bfa"/>
  ${eyes}
  <path d="M177 145 Q180 142 183 145 L180 149Z" fill="#ffb6d9"/>
  ${mouth}
  <path d="M151 149 L99 143 M151 158 L101 164 M209 149 L261 143 M209 158 L259 164" stroke="#c5d9ff" stroke-width="2" stroke-linecap="round"/>
  <text x="310" y="58" fill="#93c5fd" font-family="Arial, sans-serif" font-size="16" font-weight="700" letter-spacing="2">MIDNIGHT STREAK CAT</text>
  <text x="310" y="91" fill="#ffffff" font-family="Arial, sans-serif" font-size="19">GitHub contribution streak</text>
  <text x="310" y="171" fill="#ffffff" font-family="Arial, sans-serif" font-size="66" font-weight="700">${streaks.currentStreak}</text>
  <text x="424" y="169" fill="#c5d9ff" font-family="Arial, sans-serif" font-size="21">${streaks.currentStreak === 1 ? 'day' : 'days'} in a row</text>
  <line x1="608" y1="108" x2="608" y2="191" stroke="#335783" stroke-width="2"/>
  <text x="636" y="129" fill="#93c5fd" font-family="Arial, sans-serif" font-size="13" font-weight="700">LONGEST</text>
  <text x="636" y="158" fill="#ffffff" font-family="Arial, sans-serif" font-size="24" font-weight="700">${streaks.longestStreak} days</text>
  <text x="756" y="129" fill="#93c5fd" font-family="Arial, sans-serif" font-size="13" font-weight="700">TODAY</text>
  <text x="756" y="158" fill="#ffffff" font-family="Arial, sans-serif" font-size="24" font-weight="700">${streaks.todayContributions}</text>
  <text x="310" y="218" fill="#c5d9ff" font-family="Arial, sans-serif" font-size="14">${totalContributions.toLocaleString('en-US')} total contributions · updated ${escapeXml(updatedLabel)} PHT</text>
</svg>
`;
}

async function fetchContributionCalendar(token, now = new Date()) {
  async function queryGitHub(query, variables) {
    const response = await fetch(graphqlEndpoint, {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': username
      },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(30000)
    });

    if (!response.ok) {
      throw new Error(`GitHub GraphQL API error: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();
    if (result.errors?.length) {
      throw new Error(`GitHub GraphQL API rejected the contribution query: ${result.errors[0].message}`);
    }
    return result.data;
  }

  const profile = await queryGitHub(profileCreatedQuery, { login: username });
  const createdAt = profile?.user?.createdAt;
  if (!createdAt || !Number.isFinite(Date.parse(createdAt))) {
    throw new Error(`No account creation date was returned for ${username}.`);
  }

  const daysByDate = new Map();
  const dayInMilliseconds = 86400000;
  let from = new Date(`${createdAt.slice(0, 10)}T00:00:00Z`);

  while (from <= now) {
    const to = new Date(Math.min(from.getTime() + 365 * dayInMilliseconds - 1000, now.getTime()));
    const data = await queryGitHub(contributionQuery, {
      login: username,
      from: from.toISOString(),
      to: to.toISOString()
    });
    const calendar = data?.user?.contributionsCollection?.contributionCalendar;

    if (!calendar || !Array.isArray(calendar.weeks)) {
      throw new Error(`No contribution calendar was returned for ${username}.`);
    }

    for (const day of calendar.weeks.flatMap((week) => week.contributionDays || [])) {
      const previousCount = daysByDate.get(day.date);
      if (previousCount === undefined || day.contributionCount > previousCount) {
        daysByDate.set(day.date, day.contributionCount);
      }
    }

    from = new Date(to.getTime() + 1000);
  }

  const days = [...daysByDate].map(([date, contributionCount]) => ({ date, contributionCount }));
  if (!days.length) {
    throw new Error('GitHub returned an empty contribution calendar.');
  }

  return {
    days,
    totalContributions: days.reduce((total, day) => total + day.contributionCount, 0)
  };
}

async function generateCatStreak() {
  const token = process.env.METRICS_TOKEN;
  if (!token) {
    throw new Error('METRICS_TOKEN is required. Add a token with read:user scope to the repository Actions secrets.');
  }

  const now = new Date();
  const contributionData = await fetchContributionCalendar(token, now);
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(now);
  const svg = renderCatStreakSvg({
    ...contributionData,
    updatedAt: now,
    today
  });

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, svg);
  console.log(`Generated aggregate contribution streak SVG at ${outputPath}.`);
}

if (require.main === module) {
  generateCatStreak().catch((error) => {
    console.error('Unable to generate cat streak:', error.message);
    process.exitCode = 1;
  });
}

module.exports = { calculateStreaks, fetchContributionCalendar, generateCatStreak, renderCatStreakSvg };

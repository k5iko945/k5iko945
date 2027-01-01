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

function moodDisplayLabel(mood) {
  return {
    sleepy: 'SLEEPY',
    curious: 'CURIOUS',
    happy: 'IN THE FLOW',
    legend: 'LEGEND'
  }[mood] || 'CURIOUS';
}

function renderCatStreakSvg({ days, totalContributions, updatedAt, today }) {
  if (!Array.isArray(days) || !Number.isInteger(totalContributions) || totalContributions < 0) {
    throw new Error('Cannot render cat streak without valid contribution data.');
  }

  const streaks = calculateStreaks(days, today);
  const mood = catMood(streaks.currentStreak);
  const moodLabel = moodDisplayLabel(mood);
  const updatedLabel = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(updatedAt);

  const eyesByMood = {
    sleepy: '<path d="M151 132 Q160 125 169 132 M191 132 Q200 125 209 132" fill="none" stroke="#a78bfa" stroke-width="4" stroke-linecap="round"/>',
    curious: '<g class="cat-eyes"><ellipse cx="160" cy="132" rx="5.5" ry="8.5" fill="#a78bfa"/><circle cx="162" cy="128.5" r="2.1" fill="#ffffff"/><ellipse cx="200" cy="132" rx="5.5" ry="8.5" fill="#a78bfa"/><circle cx="202" cy="128.5" r="2.1" fill="#ffffff"/></g>',
    happy: '<g class="cat-eyes"><path d="M150 135 Q160 122 170 135 M190 135 Q200 122 210 135" fill="none" stroke="#7dd3fc" stroke-width="4.2" stroke-linecap="round"/><ellipse cx="145" cy="146" rx="8.5" ry="4.5" fill="#ffb6d9" fill-opacity="0.48"/><ellipse cx="215" cy="146" rx="8.5" ry="4.5" fill="#ffb6d9" fill-opacity="0.48"/></g>',
    legend: '<g class="cat-eyes"><path d="M160 121 L163 129 L171 132 L163 135 L160 143 L157 135 L149 132 L157 129 Z" fill="#7dd3fc"/><circle cx="160" cy="132" r="2.4" fill="#ffffff"/><path d="M200 121 L203 129 L211 132 L203 135 L200 143 L197 135 L189 132 L197 129 Z" fill="#7dd3fc"/><circle cx="200" cy="132" r="2.4" fill="#ffffff"/></g>'
  };

  const mouthByMood = {
    sleepy: '<path d="M172 156 Q180 161 188 156" fill="none" stroke="#90caf9" stroke-width="3" stroke-linecap="round"/>',
    curious: '<path d="M171 154 Q180 165 189 154" fill="none" stroke="#90caf9" stroke-width="3" stroke-linecap="round"/>',
    happy: '<path d="M169 152 Q175 164 180 156 Q185 164 191 152" fill="none" stroke="#7dd3fc" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    legend: '<path d="M168 151 Q180 169 192 151" fill="none" stroke="#7dd3fc" stroke-width="3.2" stroke-linecap="round"/>'
  };

  const propsByMood = {
    sleepy: `<g class="zzz" fill="#93c5fd" font-family="Consolas, 'Courier New', monospace" font-weight="700">
    <text x="228" y="88" font-size="14" opacity="0.9">z</text>
    <text x="242" y="70" font-size="18" opacity="0.75">Z</text>
    <text x="259" y="53" font-size="13" opacity="0.6">z</text>
  </g>`,
    curious: `<g class="twinkle" fill="#c5d9ff">
    <path d="M98 76 L100 82 L106 84 L100 86 L98 92 L96 86 L90 84 L96 82 Z" fill="#a78bfa"/>
    <path d="M244 82 L246 87 L251 89 L246 91 L244 96 L242 91 L237 89 L242 87 Z" fill="#7dd3fc"/>
    <path d="M248 186 L250 190 L254 192 L250 194 L248 198 L246 194 L242 192 L246 190 Z" fill="#ffffff"/>
  </g>`,
    happy: `<g class="twinkle">
    <path d="M96 78 L99 86 L107 89 L99 92 L96 100 L93 92 L85 89 L93 86 Z" fill="#7dd3fc"/>
    <path d="M246 72 L249 80 L257 83 L249 86 L246 94 L243 86 L235 83 L243 80 Z" fill="#38bdf8"/>
    <path d="M84 186 L86 192 L92 194 L86 196 L84 202 L82 196 L76 194 L82 192 Z" fill="#7dd3fc"/>
    <path d="M250 182 L252 188 L258 190 L252 192 L250 198 L248 192 L242 190 L248 188 Z" fill="#ffffff"/>
  </g>`,
    legend: `<circle cx="150" cy="130" r="102" fill="none" stroke="#7dd3fc" stroke-opacity="0.55" stroke-width="1.5" stroke-dasharray="6 5" class="legend-halo"/>
  <g class="crown">
    <polygon points="154,96 150,68 167,82 180,62 193,82 210,68 206,96" fill="#fbbf24" fill-opacity="0.22" stroke="#7dd3fc" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="150" cy="66" r="2.6" fill="#fbbf24"/>
    <circle cx="180" cy="60" r="3" fill="#ffffff"/>
    <circle cx="210" cy="66" r="2.6" fill="#fbbf24"/>
  </g>
  <g class="twinkle">
    <path d="M90 80 L93 88 L101 91 L93 94 L90 102 L87 94 L79 91 L87 88 Z" fill="#fbbf24"/>
    <path d="M248 76 L251 84 L259 87 L251 90 L248 98 L245 90 L237 87 L245 84 Z" fill="#7dd3fc"/>
    <path d="M252 180 L254 186 L260 188 L254 190 L252 196 L250 190 L244 188 L250 186 Z" fill="#ffffff"/>
  </g>`
  };

  const streakUnit = streaks.currentStreak === 1 ? 'day' : 'days';
  const longestUnit = streaks.longestStreak === 1 ? 'day' : 'days';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="260" viewBox="0 0 900 260" role="img" aria-labelledby="title description">
  <title id="title">Black cat GitHub contribution streak</title>
  <desc id="description">A ${mood} black cat. Current streak ${streaks.currentStreak} ${streakUnit}, longest streak ${streaks.longestStreak} ${longestUnit}, and ${totalContributions} total GitHub contributions.</desc>
  <defs>
    <pattern id="cat-minor" width="16" height="16" patternUnits="userSpaceOnUse">
      <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#ffffff" stroke-opacity="0.06" stroke-width="0.75"/>
    </pattern>
    <pattern id="cat-major" width="80" height="80" patternUnits="userSpaceOnUse">
      <rect width="80" height="80" fill="url(#cat-minor)"/>
      <path d="M 80 0 L 0 0 0 80" fill="none" stroke="#ffffff" stroke-opacity="0.13" stroke-width="1"/>
    </pattern>
    <linearGradient id="cat-bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0d3b82"/>
      <stop offset="100%" stop-color="#071b3d"/>
    </linearGradient>
    <style>
      .mono { font-family: 'JetBrains Mono', 'Fira Code', 'Cascadia Code', Consolas, 'Courier New', monospace; }
      .sans { font-family: 'Inter', 'Segoe UI', Arial, sans-serif; }
      .cat-tail {
        transform-box: fill-box;
        transform-origin: right center;
        animation: cat-tail 3.6s ease-in-out infinite;
      }
      @keyframes cat-tail {
        0%, 100% { transform: rotate(0deg); }
        50% { transform: rotate(9deg); }
      }
      .cat-eyes {
        transform-box: fill-box;
        transform-origin: center;
        animation: cat-blink 4.8s ease-in-out infinite;
      }
      @keyframes cat-blink {
        0%, 45%, 49%, 100% { transform: scaleY(1); }
        47% { transform: scaleY(0.14); }
      }
      .zzz {
        animation: float-zzz 3.2s ease-in-out infinite;
      }
      @keyframes float-zzz {
        0%, 100% { transform: translateY(0px); opacity: 0.9; }
        50% { transform: translateY(-9px); opacity: 0.45; }
      }
      .twinkle {
        transform-box: fill-box;
        transform-origin: center;
        animation: twinkle 2.8s ease-in-out infinite;
      }
      @keyframes twinkle {
        0%, 100% { opacity: 0.95; transform: scale(1); }
        50% { opacity: 0.4; transform: scale(0.84); }
      }
      .legend-halo {
        transform-box: fill-box;
        transform-origin: center;
        animation: halo-spin 36s linear infinite;
      }
      @keyframes halo-spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      .crown {
        animation: twinkle 2.4s ease-in-out infinite;
      }
    </style>
  </defs>

  <!-- Blueprint background & grid -->
  <rect width="900" height="260" rx="18" fill="url(#cat-bg)"/>
  <rect width="900" height="260" rx="18" fill="url(#cat-major)"/>

  <!-- Inner drafting frame & corner registration brackets -->
  <rect x="12" y="12" width="876" height="236" rx="14" fill="none" stroke="#ffffff" stroke-opacity="0.34" stroke-width="1"/>
  <path d="M12 36 L12 18 Q12 12 18 12 L36 12 M864 12 L882 12 Q888 12 888 18 L888 36 M12 224 L12 242 Q12 248 18 248 L36 248 M864 248 L882 248 Q888 248 888 242 L888 224" fill="none" stroke="#7dd3fc" stroke-width="1.8"/>

  <!-- Top-right mood pill -->
  <rect x="646" y="28" width="218" height="26" rx="4" fill="#071a38" fill-opacity="0.72" stroke="#38bdf8" stroke-opacity="0.7" stroke-width="1"/>
  <text x="755" y="45" class="mono" text-anchor="middle" fill="#7dd3fc" font-size="10" font-weight="700" letter-spacing="1.2">SHEET 01B // MOOD: ${moodLabel}</text>

  <!-- Moon halo behind cat -->
  <circle cx="150" cy="130" r="92" fill="#12396f" stroke="#7dd3fc" stroke-opacity="0.28" stroke-width="1"/>

  <!-- Animated tail -->
  <path class="cat-tail" d="M122 187 C78 193 82 226 119 218 C139 213 135 197 123 198" fill="none" stroke="#080b12" stroke-width="17" stroke-linecap="round"/>

  <!-- Body, head & ears -->
  <ellipse cx="164" cy="190" rx="59" ry="38" fill="#080b12"/>
  <path d="M125 131 L121 78 L159 103 Q180 94 201 103 L239 78 L235 132 Q239 170 180 177 Q121 170 125 131Z" fill="#080b12"/>
  <path d="M132 113 L129 88 L151 106 M208 106 L231 88 L228 113" fill="#a78bfa"/>

  <!-- Mood-specific face & props -->
  ${propsByMood[mood]}
  ${eyesByMood[mood]}
  <path d="M177 145 Q180 142 183 145 L180 149Z" fill="#ffb6d9"/>
  ${mouthByMood[mood]}
  <path d="M151 149 L99 143 M151 158 L101 164 M209 149 L261 143 M209 158 L259 164" stroke="#c5d9ff" stroke-width="2" stroke-linecap="round"/>

  <!-- Metrics copy -->
  <text x="310" y="47" class="mono" fill="#7dd3fc" font-size="13" font-weight="700" letter-spacing="2">MIDNIGHT STREAK CAT</text>
  <text x="310" y="82" class="sans" fill="#c5d9ff" font-size="18">GitHub contribution streak</text>
  <text x="310" y="168" class="sans"><tspan font-size="66" font-weight="700" fill="#ffffff">${streaks.currentStreak}</tspan><tspan dx="16" font-size="21" fill="#c5d9ff">${streakUnit} in a row</tspan></text>

  <line x1="608" y1="100" x2="608" y2="188" stroke="#7dd3fc" stroke-opacity="0.32" stroke-width="1.5"/>

  <text x="636" y="122" class="mono" fill="#7dd3fc" font-size="11.5" font-weight="700" letter-spacing="1.4">LONGEST</text>
  <text x="636" y="156" class="sans" fill="#ffffff" font-size="25" font-weight="700">${streaks.longestStreak} ${longestUnit}</text>

  <text x="768" y="122" class="mono" fill="#7dd3fc" font-size="11.5" font-weight="700" letter-spacing="1.4">TODAY</text>
  <text x="768" y="156" class="sans" fill="#ffffff" font-size="25" font-weight="700">${streaks.todayContributions}</text>

  <text x="310" y="218" class="mono" fill="#93c5fd" font-size="12.5">${totalContributions.toLocaleString('en-US')} total contributions · updated ${escapeXml(updatedLabel)} PHT</text>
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

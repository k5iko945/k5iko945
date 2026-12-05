const fs = require('node:fs');
const path = require('node:path');

const username = 'k5iko945';
const focusPath = path.join('profile', 'current-focus.json');
const readmePath = 'README.md';

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function replaceMarkedSection(readme, startTag, endTag, content) {
  const start = readme.indexOf(startTag);
  const end = readme.indexOf(endTag);

  if (
    start === -1 ||
    end === -1 ||
    start !== readme.lastIndexOf(startTag) ||
    end !== readme.lastIndexOf(endTag) ||
    end < start
  ) {
    throw new Error(`README must contain exactly one ordered ${startTag} / ${endTag} marker pair.`);
  }

  const contentStart = start + startTag.length;
  return `${readme.slice(0, contentStart)}\n${content}\n${readme.slice(end)}`;
}

function renderFocus(focusData) {
  if (
    !focusData ||
    typeof focusData.focus !== 'string' ||
    !focusData.focus.trim() ||
    !Array.isArray(focusData.milestones)
  ) {
    throw new Error(`${focusPath} must contain a non-empty focus and a milestones array.`);
  }

  const milestones = focusData.milestones.map((milestone, index) => {
    if (
      !milestone ||
      typeof milestone.title !== 'string' ||
      !milestone.title.trim() ||
      typeof milestone.status !== 'string' ||
      !milestone.status.trim()
    ) {
      throw new Error(`Milestone ${index + 1} must have non-empty title and status values.`);
    }

    return `<li><strong>${escapeHtml(milestone.title.trim())}</strong> — ${escapeHtml(milestone.status.trim())}</li>`;
  });

  const milestoneList = milestones.length
    ? `\n<ul>\n${milestones.join('\n')}\n</ul>`
    : '';

  return `<p><strong>Current focus:</strong> ${escapeHtml(focusData.focus.trim())}</p>${milestoneList}`;
}

function renderRecentRepositories(repositories) {
  const ownedRepositories = repositories
    .filter((repository) => (
      repository.name.toLowerCase() !== username.toLowerCase() &&
      !repository.fork &&
      repository.pushed_at
    ))
    .sort((left, right) => new Date(right.pushed_at) - new Date(left.pushed_at))
    .slice(0, 3);

  if (!ownedRepositories.length) {
    return '<p>No recent public repository updates found.</p>';
  }

  const items = ownedRepositories.map((repository) => {
    const repositoryUrl = `https://github.com/${username}/${encodeURIComponent(repository.name)}`;
    const updatedAt = new Date(repository.pushed_at);

    if (!Number.isFinite(updatedAt.getTime())) {
      throw new Error(`Invalid pushed_at date for repository ${repository.name}.`);
    }

    const details = [
      `updated ${updatedAt.toISOString().slice(0, 10)}`,
      repository.language && escapeHtml(repository.language)
    ].filter(Boolean).join(' · ');

    return `<li><a href="${repositoryUrl}">${escapeHtml(repository.name)}</a> — ${details}</li>`;
  });

  return `<ul>\n${items.join('\n')}\n</ul>`;
}

async function updateProfile() {
  const token = process.env.GITHUB_TOKEN;
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': username
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(
    `https://api.github.com/users/${username}/repos?type=owner&sort=pushed&per_page=100`,
    { headers }
  );

  if (!response.ok) {
    throw new Error(`GitHub API error: ${response.status} ${response.statusText}`);
  }

  const repositories = await response.json();
  if (!Array.isArray(repositories)) {
    throw new Error('GitHub API returned an unexpected repository response.');
  }

  const focusData = JSON.parse(fs.readFileSync(focusPath, 'utf8'));
  let readme = fs.readFileSync(readmePath, 'utf8');
  readme = replaceMarkedSection(
    readme,
    '<!-- PROFILE:FOCUS:START -->',
    '<!-- PROFILE:FOCUS:END -->',
    renderFocus(focusData)
  );
  readme = replaceMarkedSection(
    readme,
    '<!-- PROFILE:RECENT:START -->',
    '<!-- PROFILE:RECENT:END -->',
    renderRecentRepositories(repositories)
  );

  fs.writeFileSync(readmePath, readme);
  console.log('Profile focus and recent repository activity updated.');
}

if (require.main === module) {
  updateProfile().catch((error) => {
    console.error('Unable to update profile:', error.message);
    process.exitCode = 1;
  });
}

module.exports = { updateProfile };

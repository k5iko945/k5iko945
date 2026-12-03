const fs = require('fs');

const username = 'k5iko945'; // Your GitHub username
const token = process.env.GITHUB_TOKEN;

async function updateRepos() {
  try {
    // 1. Fetch your latest 3 repos, sorted by recently pushed
    const response = await fetch(`https://api.github.com/users/${username}/repos?sort=pushed&per_page=3`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/vnd.github.v3+json',
        'User-Agent': username
      }
    });
    
    if (!response.ok) throw new Error(`GitHub API error: ${response.status}`);
    const repos = await response.json();
    
    // 2. Format the data into Markdown
    let repoMarkdown = '';
    repos.forEach(repo => {
      repoMarkdown += `- **[${repo.name}](${repo.html_url})** - ${repo.description || 'No description provided'} \`${repo.language || 'Code'}\`\n`;
    });

    // 3. Update README.md
    const readmePath = 'README.md';
    let readme = fs.readFileSync(readmePath, 'utf8');

    const startTag = '<!-- REPOS:START -->';
    const endTag = '<!-- REPOS:END -->';
    
    // Regex to find everything between the tags
    const regex = new RegExp(`(${startTag})[\\s\\S]*?(${endTag})`);
    readme = readme.replace(regex, `${startTag}\n${repoMarkdown}\n${endTag}`);

    fs.writeFileSync(readmePath, readme);
    console.log('README updated successfully with recent repos!');
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

updateRepos();

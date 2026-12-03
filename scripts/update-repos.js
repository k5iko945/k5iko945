const fs = require('fs');

const username = 'k5iko945'; // Your GitHub username
const token = process.env.GITHUB_TOKEN;

async function updateRepos() {
  try {
    const response = await fetch(`https://api.github.com/users/${username}/repos?sort=pushed&per_page=3`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/vnd.github.v3+json',
        'User-Agent': username
      }
    });
    
    if (!response.ok) throw new Error(`GitHub API error: ${response.status}`);
    const repos = await response.json();
    
    // Format as styled HTML blocks instead of plain text
    let repoMarkdown = '';
    repos.forEach(repo => {
      repoMarkdown += `
<div style="background-color: #0A2B5E; padding: 15px; margin-bottom: 10px; border-radius: 8px; border-left: 5px solid #FFFFFF; text-align: left;">
  <a href="${repo.html_url}" style="color: #FFFFFF; font-size: 18px; font-weight: bold; text-decoration: none;">📁 ${repo.name}</a>
  <p style="color: #E2E8F0; margin: 5px 0 10px 0; font-size: 14px;">${repo.description || 'No description provided.'}</p>
  <span style="color: #FFFFFF; font-size: 12px; background: rgba(255,255,255,0.2); padding: 3px 8px; border-radius: 4px; font-weight: bold;">${repo.language || 'Code'}</span>
</div>
`;
    });

    const readmePath = 'README.md';
    let readme = fs.readFileSync(readmePath, 'utf8');

    const startTag = '<!-- REPOS:START -->';
    const endTag = '<!-- REPOS:END -->';
    
    const regex = new RegExp(`(${startTag})[\\s\\S]*?(${endTag})`);
    readme = readme.replace(regex, `${startTag}\n${repoMarkdown}\n${endTag}`);

    fs.writeFileSync(readmePath, readme);
    console.log('README updated successfully with styled HTML repos!');
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

updateRepos();

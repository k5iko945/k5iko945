const fs = require('fs');

const username = 'k5iko945'; 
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
    
    // Using HTML Tables instead of DIVs to bypass GitHub's sanitizer
    let repoMarkdown = '<table width="100%" style="border-collapse: separate; border-spacing: 0 12px;">\n';

    repos.forEach(repo => {
      repoMarkdown += `<tr>
  <td style="background-color: #0A2B5E; padding: 15px; border-radius: 8px; border-left: 4px solid #FFFFFF;">
    <h3 style="margin: 0; padding: 0; font-size: 18px;"><a href="${repo.html_url}" style="color: #FFFFFF; text-decoration: none;">📁 ${repo.name}</a></h3>
    <p style="color: #E2E8F0; margin: 8px 0; font-size: 14px;">${repo.description || 'No description provided.'}</p>
    <span style="background-color: #1E3A8A; color: #FFFFFF; padding: 4px 10px; border-radius: 4px; font-size: 12px; font-weight: bold;">${repo.language || 'Code'}</span>
  </td>
</tr>\n`;
    });
    repoMarkdown += '</table>';

    const readmePath = 'README.md';
    let readme = fs.readFileSync(readmePath, 'utf8');

    const startTag = '<!-- REPOS:START -->';
    const endTag = '<!-- REPOS:END -->';
    
    const regex = new RegExp(`(${startTag})[\\s\\S]*?(${endTag})`);
    readme = readme.replace(regex, `${startTag}\n${repoMarkdown}\n${endTag}`);

    fs.writeFileSync(readmePath, readme);
    console.log('README updated successfully with Table layout!');
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

updateRepos();

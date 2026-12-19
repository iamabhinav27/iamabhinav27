
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));

const config = JSON.parse(
  await fs.readFile(path.join(dir, "config.json"), "utf8")
);

const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log("No GitHub token. Skipping live data fetch.");
  process.exit(0);
}

async function graphql(query, variables) {
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ query, variables })
  });

  const result = await response.json();

  if (!response.ok || result.errors?.length) {
    throw new Error(
      result.errors?.map(e => e.message).join("; ") ||
      `GitHub API error: ${response.status}`
    );
  }

  return result.data;
}

const query = `
  query($login: String!, $cursor: String) {
    user(login: $login) {
      login

      followers {
        totalCount
      }

      contributionsCollection {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions

        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }

      repositories(
        first: 100
        after: $cursor
        privacy: PUBLIC
        ownerAffiliations: [OWNER]
      ) {
        totalCount

        pageInfo {
          hasNextPage
          endCursor
        }

        nodes {
          name
          isFork
          stargazerCount

          languages(first: 100) {
            pageInfo {
              hasNextPage
            }

            edges {
              size
              node {
                name
                color
              }
            }
          }
        }
      }
    }
  }
`;

let cursor = null;
let user = null;
let repositories = [];

do {
  const result = await graphql(query, {
    login: config.username,
    cursor
  });

  if (!result.user) {
    throw new Error("GitHub user not found");
  }

  user = result.user;

  repositories.push(
    ...user.repositories.nodes
  );

  cursor = user.repositories.pageInfo.hasNextPage
    ? user.repositories.pageInfo.endCursor
    : null;

} while (cursor);

const contributions = user.contributionsCollection;

const days = contributions.contributionCalendar.weeks
  .flatMap(week => week.contributionDays)
  .map(day => ({
    date: day.date,
    count: day.contributionCount,
    level: day.contributionLevel
  }));

const languageMap = {};

for (const repo of repositories) {
  if (repo.isFork) continue;

  if (repo.languages.pageInfo.hasNextPage) {
    throw new Error(
      `Language results incomplete for ${repo.name}`
    );
  }

  for (const edge of repo.languages.edges) {
    const name = edge.node.name;

    if (!languageMap[name]) {
      languageMap[name] = {
        name,
        bytes: 0,
        color: edge.node.color || "#E1141A"
      };
    }

    languageMap[name].bytes += edge.size;
  }
}

const data = {
  username: user.login,

  stats: {
    commits: contributions.totalCommitContributions,
    prs: contributions.totalPullRequestContributions,
    issues: contributions.totalIssueContributions,
    stars: repositories.reduce(
      (total, repo) => total + repo.stargazerCount,
      0
    ),
    repos: user.repositories.totalCount,
    followers: user.followers.totalCount
  },

  languages: Object.values(languageMap).sort(
    (a, b) => b.bytes - a.bytes
  ),

  days
};

await fs.mkdir(path.join(dir, "data"), {
  recursive: true
});

await fs.writeFile(
  path.join(dir, "data", "github.json"),
  JSON.stringify(data, null, 2)
);

console.log("GitHub data fetched successfully.");
console.log(data.stats);

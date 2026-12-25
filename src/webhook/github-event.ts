import type { NotificationLevel } from '../notification/notification-message';

interface Commit {
  id: string;
  message: string;
  url: string;
  author: { name: string };
}

/** Só os campos usados aqui; o GitHub envia muitos outros. */
export interface GithubPayload {
  action?: string;
  repository?: { full_name: string };
  zen?: string;
  ref?: string;
  created?: boolean;
  deleted?: boolean;
  forced?: boolean;
  compare?: string;
  commits?: Commit[];
  pull_request?: {
    number: number;
    title: string;
    html_url: string;
    merged: boolean;
    user: { login: string } | null;
    head: { ref: string };
    base: { ref: string };
  };
  issue?: {
    number: number;
    title: string;
    html_url: string;
    user: { login: string } | null;
  };
  workflow_run?: {
    name: string | null;
    html_url: string;
    conclusion: string | null;
    head_branch: string | null;
    head_sha: string;
  };
  release?: {
    name: string | null;
    tag_name: string;
    html_url: string;
    body: string | null;
  };
}

interface GithubNotification {
  title: string;
  message?: string;
  level?: NotificationLevel;
  url?: string;
  fields?: { name: string; value: string }[];
}

const MAX_LISTED_COMMITS = 10;
const MAX_COMMIT_SUMMARY_LENGTH = 100;

const PULL_REQUEST_ACTIONS: Record<string, string> = {
  opened: 'aberto',
  reopened: 'reaberto',
  ready_for_review: 'pronto para revisão',
  closed: 'fechado',
};

const ISSUE_ACTIONS: Record<string, string> = {
  opened: 'aberta',
  reopened: 'reaberta',
  closed: 'fechada',
};

const WORKFLOW_CONCLUSIONS: Record<string, [string, NotificationLevel]> = {
  success: ['passou', 'success'],
  failure: ['falhou', 'error'],
  timed_out: ['excedeu o tempo limite', 'error'],
  startup_failure: ['não conseguiu iniciar', 'error'],
  cancelled: ['foi cancelado', 'warning'],
  action_required: ['aguarda aprovação', 'warning'],
};

/** Converte a entrega para o formato do hub; `null` se ela não interessa ao canal. */
export function describeGithubEvent(
  event: string,
  payload: GithubPayload,
): GithubNotification | null {
  const notification = describe(event, payload);
  const repository = payload.repository?.full_name;
  return (
    notification && {
      ...notification,
      title: repository
        ? `[${repository}] ${notification.title}`
        : notification.title,
    }
  );
}

function describe(
  event: string,
  payload: GithubPayload,
): GithubNotification | null {
  switch (event) {
    case 'ping':
      return { title: 'GitHub conectado', message: payload.zen };
    case 'push':
      return describePush(payload);
    case 'pull_request':
      return describePullRequest(payload);
    case 'issues':
      return describeIssue(payload);
    case 'workflow_run':
      return describeWorkflowRun(payload);
    case 'release':
      return describeRelease(payload);
    default:
      return null;
  }
}

function describePush(payload: GithubPayload): GithubNotification {
  const { ref = '', commits = [], created, deleted, forced } = payload;
  const isTag = ref.startsWith('refs/tags/');
  const name = ref.replace(/^refs\/(heads|tags)\//, '');
  const target = `${isTag ? 'Tag' : 'Branch'} ${name}`;

  if (deleted) {
    return { title: `${target} apagada` };
  }
  if (!commits.length) {
    return {
      title: `${target} ${created ? 'criada' : 'atualizada'}`,
      url: payload.compare,
    };
  }

  const lines = commits.slice(0, MAX_LISTED_COMMITS).map((commit) => {
    const summary = commit.message
      .split('\n', 1)[0]
      .slice(0, MAX_COMMIT_SUMMARY_LENGTH);
    return `[\`${commit.id.slice(0, 7)}\`](${commit.url}) ${summary} (${commit.author.name})`;
  });
  if (commits.length > MAX_LISTED_COMMITS) {
    lines.push(`e mais ${commits.length - MAX_LISTED_COMMITS}`);
  }

  const count = `${commits.length} ${commits.length === 1 ? 'commit' : 'commits'}`;
  return {
    title: `${count} em ${name}${forced ? ' (push forçado)' : ''}`,
    message: lines.join('\n'),
    url: payload.compare,
  };
}

function describePullRequest({
  action = '',
  pull_request: pullRequest,
}: GithubPayload): GithubNotification | null {
  if (!pullRequest || !Object.hasOwn(PULL_REQUEST_ACTIONS, action)) {
    return null;
  }
  const isMerged = action === 'closed' && pullRequest.merged;
  return {
    title: `PR #${pullRequest.number} ${isMerged ? 'mesclado' : PULL_REQUEST_ACTIONS[action]}`,
    message: pullRequest.title,
    level: isMerged ? 'success' : 'info',
    url: pullRequest.html_url,
    fields: [
      { name: 'Autor', value: pullRequest.user?.login ?? 'ghost' },
      {
        name: 'Branch',
        value: `${pullRequest.head.ref} → ${pullRequest.base.ref}`,
      },
    ],
  };
}

function describeIssue({
  action = '',
  issue,
}: GithubPayload): GithubNotification | null {
  if (!issue || !Object.hasOwn(ISSUE_ACTIONS, action)) {
    return null;
  }
  return {
    title: `Issue #${issue.number} ${ISSUE_ACTIONS[action]}`,
    message: issue.title,
    url: issue.html_url,
    fields: [{ name: 'Autor', value: issue.user?.login ?? 'ghost' }],
  };
}

function describeWorkflowRun({
  action,
  workflow_run: run,
}: GithubPayload): GithubNotification | null {
  const conclusion = run?.conclusion ?? '';
  if (
    !run ||
    action !== 'completed' ||
    !Object.hasOwn(WORKFLOW_CONCLUSIONS, conclusion)
  ) {
    return null;
  }
  const [result, level] = WORKFLOW_CONCLUSIONS[conclusion];
  return {
    title: `${run.name || 'Workflow'} ${result}`,
    level,
    url: run.html_url,
    fields: [
      { name: 'Branch', value: run.head_branch ?? '—' },
      { name: 'Commit', value: run.head_sha.slice(0, 7) },
    ],
  };
}

function describeRelease({
  action,
  release,
}: GithubPayload): GithubNotification | null {
  if (!release || action !== 'published') {
    return null;
  }
  return {
    title: `Release ${release.name || release.tag_name} publicada`,
    message: release.body ?? undefined,
    level: 'success',
    url: release.html_url,
  };
}

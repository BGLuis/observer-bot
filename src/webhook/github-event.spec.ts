import { describeGithubEvent } from './github-event';
import type { GithubPayload } from './github-event';

const repository = { full_name: 'octo/loja' };

const commit = (id: number) => ({
  id: String(id).padStart(40, '0'),
  message: `commit ${id}\n\ndetalhes`,
  url: `https://github.com/octo/loja/commit/${id}`,
  author: { name: 'Mona' },
});

const workflowRun = (action: string, conclusion: string | null, name = 'ci') =>
  describeGithubEvent('workflow_run', {
    action,
    repository,
    workflow_run: {
      name,
      html_url: 'https://github.com/octo/loja/actions/runs/1',
      conclusion,
      head_branch: 'main',
      head_sha: 'abcdef1234567',
    },
  });

const pullRequest = (action: string, merged = false) =>
  describeGithubEvent('pull_request', {
    action,
    repository,
    pull_request: {
      number: 7,
      title: 'Corrige o frete',
      html_url: 'https://github.com/octo/loja/pull/7',
      merged,
      user: null,
      head: { ref: 'frete' },
      base: { ref: 'main' },
    },
  });

const push = (payload: GithubPayload) =>
  describeGithubEvent('push', {
    ref: 'refs/heads/feat/frete',
    repository,
    ...payload,
  });

describe('describeGithubEvent', () => {
  it('trata a falha do workflow como erro, para mencionar o cargo do canal', () => {
    expect(workflowRun('completed', 'failure')).toMatchObject({
      title: '[octo/loja] ci falhou',
      level: 'error',
    });
    expect(workflowRun('completed', 'success')?.level).toBe('success');
  });

  it('identifica como Workflow a execução que o GitHub envia sem nome', () => {
    expect(workflowRun('completed', 'success', '')?.title).toBe(
      '[octo/loja] Workflow passou',
    );
  });

  it('só avisa do workflow quando ele termina com um resultado útil', () => {
    expect(workflowRun('requested', null)).toBeNull();
    expect(workflowRun('completed', 'skipped')).toBeNull();
  });

  it('diferencia pull request mesclado de fechado', () => {
    expect(pullRequest('closed', true)?.title).toContain('mesclado');
    expect(pullRequest('closed')?.title).toContain('fechado');
    expect(pullRequest('labeled')).toBeNull();
  });

  it('lista os commits do push e resume o excesso', () => {
    const commits = Array.from({ length: 12 }, (_, id) => commit(id));
    const result = push({ commits, forced: true });

    expect(result?.title).toBe(
      '[octo/loja] 12 commits em feat/frete (push forçado)',
    );
    const lines = result!.message!.split('\n');
    expect(lines).toHaveLength(11);
    expect(lines[0]).toBe(
      '[`0000000`](https://github.com/octo/loja/commit/0) commit 0 (Mona)',
    );
    expect(lines[10]).toBe('e mais 2');
  });

  it('avisa quando uma branch ou tag é criada ou apagada', () => {
    expect(push({ commits: [], created: true })?.title).toContain(
      'Branch feat/frete criada',
    );
    expect(
      push({ ref: 'refs/tags/v1', commits: [], deleted: true })?.title,
    ).toContain('Tag v1 apagada');
  });

  it('ignora eventos que o canal não precisa ver', () => {
    expect(describeGithubEvent('star', { action: 'created' })).toBeNull();
  });
});

import { describe, expect, it, vi } from 'vitest';
import {
  assertAgentReady,
  runAgentFill,
  type AgentRunner,
} from './generate-topics-agent.js';

describe('assertAgentReady', () => {
  it('accepts a logged-in agent status', async () => {
    const runner: AgentRunner = {
      run: vi.fn().mockResolvedValue({
        code: 0,
        stdout: 'Logged in as user@example.com',
        stderr: '',
      }),
    };
    await expect(assertAgentReady(runner, '/api')).resolves.toBeUndefined();
  });

  it('fails when the agent is missing or logged out', async () => {
    const missing: AgentRunner = {
      run: vi
        .fn()
        .mockRejectedValue(
          new Error('Cursor Agent CLI (agent) is not installed or not on PATH'),
        ),
    };
    await expect(assertAgentReady(missing, '/api')).rejects.toThrow(
      /not installed/,
    );

    const loggedOut: AgentRunner = {
      run: vi.fn().mockResolvedValue({
        code: 1,
        stdout: 'Not logged in',
        stderr: '',
      }),
    };
    await expect(assertAgentReady(loggedOut, '/api')).rejects.toThrow(
      /not authenticated/,
    );
  });
});

describe('runAgentFill', () => {
  it('invokes print, force, trust, and the selected model', async () => {
    const run = vi.fn().mockResolvedValue({ code: 0, stdout: '', stderr: '' });
    await runAgentFill(
      { run },
      { workspace: '/api', model: 'auto', prompt: 'fill batch' },
    );
    expect(run).toHaveBeenCalledWith(
      [
        '-p',
        '--force',
        '--trust',
        '--model',
        'auto',
        '--workspace',
        '/api',
        'fill batch',
      ],
      '/api',
    );
  });
});

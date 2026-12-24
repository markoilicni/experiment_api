import { spawn } from 'node:child_process';

export type AgentCommandResult = {
  code: number;
  stdout: string;
  stderr: string;
};

export type AgentRunner = {
  run: (args: string[], cwd: string) => Promise<AgentCommandResult>;
};

/**
 * Runs the local Cursor Agent CLI and collects stdout/stderr.
 * @param args - Arguments after `agent`.
 * @param cwd - Working directory for the process.
 */
export function runAgentCommand(
  args: string[],
  cwd: string,
): Promise<AgentCommandResult> {
  return new Promise((resolve, reject) => {
    const child = spawn('agent', args, {
      cwd,
      shell: process.platform === 'win32',
      windowsHide: true,
    });
    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', (chunk: Buffer | string) => {
      stdout += chunk.toString();
    });
    child.stderr?.on('data', (chunk: Buffer | string) => {
      stderr += chunk.toString();
    });
    child.on('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') {
        reject(
          new Error('Cursor Agent CLI (agent) is not installed or not on PATH'),
        );
        return;
      }
      reject(error);
    });
    child.on('close', (code) => {
      resolve({ code: code ?? 1, stdout, stderr });
    });
  });
}

export const defaultAgentRunner: AgentRunner = {
  run: runAgentCommand,
};

/**
 * Fails unless `agent` is on PATH and `agent status` reports a login.
 * @param runner - Agent CLI runner or test double.
 * @param cwd - Working directory for `agent status`.
 */
export async function assertAgentReady(
  runner: AgentRunner,
  cwd: string,
): Promise<void> {
  let result: AgentCommandResult;
  try {
    result = await runner.run(['status'], cwd);
  } catch (error) {
    if (
      error instanceof Error &&
      /not installed|not on PATH/i.test(error.message)
    ) {
      throw error;
    }
    throw new Error('Cursor Agent CLI (agent) is not installed or not on PATH');
  }

  const output = `${result.stdout}\n${result.stderr}`;
  if (result.code !== 0 || !/logged in/i.test(output)) {
    throw new Error('Cursor Agent CLI is not authenticated. Run agent login.');
  }
}

/**
 * Starts a non-interactive agent fill run in the API workspace.
 * @param runner - Agent CLI runner or test double.
 * @param options - Workspace, model, and prompt.
 */
export async function runAgentFill(
  runner: AgentRunner,
  options: { workspace: string; model: string; prompt: string },
): Promise<void> {
  const result = await runner.run(
    [
      '-p',
      '--force',
      '--trust',
      '--model',
      options.model,
      '--workspace',
      options.workspace,
      options.prompt,
    ],
    options.workspace,
  );
  if (result.code !== 0) {
    const detail =
      result.stderr.trim() || result.stdout.trim() || `exit ${result.code}`;
    throw new Error(`Agent fill failed: ${detail}`);
  }
}

import { buildPrompt, PROMPT_TASKS } from './prompt-builder';

describe('buildPrompt', () => {
  it('puts the role, the request and a numbered output list in the prompt', () => {
    const text = buildPrompt({ task: 'ui-revamp', request: 'Update the UI of my icon page', context: '', constraints: '' });
    expect(text.startsWith(PROMPT_TASKS[0].role)).toBeTrue();
    expect(text).toContain('Task:\nUpdate the UI of my icon page');
    expect(text).toContain('1. Review the current UI and list the problems you find.');
  });

  it('says so when no project context is given', () => {
    const text = buildPrompt({ task: 'bug-fix', request: 'Fix the crash', context: '   ', constraints: '' });
    expect(text).toContain('No project details were given.');
  });

  it('includes the project context when it is given', () => {
    const text = buildPrompt({ task: 'bug-fix', request: 'Fix it', context: 'Angular 22 app', constraints: '' });
    expect(text).toContain('Context:\nAngular 22 app');
    expect(text).not.toContain('No project details');
  });

  it('adds the task constraints before the user constraints and drops blank lines', () => {
    const text = buildPrompt({
      task: 'code-review',
      request: 'Review the parser',
      context: '',
      constraints: '  Keep the public API  \n\n  Stay under 200 lines\n'
    });
    const constraintBlock = text.split('Constraints:\n')[1].split('\n\nExpected output:')[0];
    expect(constraintBlock).toBe(
      "- Don't change code unless I ask.\n- Keep the public API\n- Stay under 200 lines"
    );
  });

  it('trims the request and drops blank lines inside it', () => {
    const text = buildPrompt({ task: 'explain', request: '\n  How do signals work?  \n\n', context: '', constraints: '' });
    expect(text).toContain('Task:\nHow do signals work?\n');
  });

  it('falls back to the first task for an unknown id', () => {
    const text = buildPrompt({ task: 'nope' as never, request: 'Hi', context: '', constraints: '' });
    expect(text.startsWith(PROMPT_TASKS[0].role)).toBeTrue();
  });
});

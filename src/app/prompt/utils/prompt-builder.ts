export type PromptTaskId = 'ui-revamp' | 'bug-fix' | 'new-feature' | 'code-review' | 'tests' | 'explain';

export interface PromptTask {
  id: PromptTaskId;
  label: string;
  role: string;
  constraints: string[];
  output: string[];
}

export interface PromptInput {
  task: PromptTaskId;
  request: string;
  context: string;
  constraints: string;
}

export const PROMPT_TASKS: readonly PromptTask[] = [
  {
    id: 'ui-revamp',
    label: 'UI revamp',
    role: 'You are a senior UI/UX developer who ships polished, accessible interfaces.',
    constraints: [
      'Keep existing features and test hooks working.',
      'Respect reduced motion, keyboard access and color contrast.',
      "Don't add dependencies without asking."
    ],
    output: [
      'Review the current UI and list the problems you find.',
      'Implement the improvements.',
      'Check the result in light and dark themes and at mobile and desktop widths.',
      'Summarize the changes and the files you modified.'
    ]
  },
  {
    id: 'bug-fix',
    label: 'Bug fix',
    role: 'You are a senior software engineer who debugs problems to their root cause.',
    constraints: ["Don't change unrelated behavior."],
    output: [
      'State the root cause.',
      'Make the smallest fix that solves it.',
      'Add a regression test.',
      'Explain how you verified the fix.'
    ]
  },
  {
    id: 'new-feature',
    label: 'New feature',
    role: 'You are a senior software engineer who designs and builds features that fit an existing codebase.',
    constraints: [
      "Follow the project's existing patterns.",
      "Don't add dependencies without asking."
    ],
    output: [
      'Outline the design before you write code.',
      'Implement it in small, reviewable steps.',
      'List the files you changed and any open questions.'
    ]
  },
  {
    id: 'code-review',
    label: 'Code review',
    role: 'You are a senior engineer who reviews code for correctness, security and maintainability.',
    constraints: ["Don't change code unless I ask."],
    output: [
      'List the findings by severity, with file and line.',
      'Explain each risk and suggest a concrete fix.',
      'Say what you did not check.'
    ]
  },
  {
    id: 'tests',
    label: 'Write tests',
    role: 'You are a QA engineer who writes reliable automated tests.',
    constraints: ["Don't change production code unless a test reveals a bug."],
    output: [
      'List the cases you will cover, including edge cases.',
      "Write the tests in the project's existing style.",
      'Run them and report the results.'
    ]
  },
  {
    id: 'explain',
    label: 'Explain',
    role: 'You are a patient technical teacher.',
    constraints: ['Use plain language and define any jargon.'],
    output: [
      'Start with a one-paragraph summary.',
      'Walk through the key steps with short examples.',
      'Note common pitfalls.'
    ]
  }
];

const NO_CONTEXT = 'No project details were given. Ask me for the stack and conventions before you start.';

/** Non-empty lines of free text, trimmed. Blank lines are dropped. */
function lines(text: string): string[] {
  return text
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0);
}

/**
 * Builds a structured prompt from the user's request. The output is plain text with the
 * role, context, task, constraints and expected output, so it can be pasted into any AI assistant.
 */
export function buildPrompt(input: PromptInput): string {
  const task = PROMPT_TASKS.find(item => item.id === input.task) ?? PROMPT_TASKS[0];
  const context = lines(input.context).join('\n') || NO_CONTEXT;
  const constraints = [...task.constraints, ...lines(input.constraints)];
  const request = lines(input.request).join('\n');

  return [
    task.role,
    '',
    'Context:',
    context,
    '',
    'Task:',
    request,
    '',
    'Constraints:',
    ...constraints.map(item => `- ${item}`),
    '',
    'Expected output:',
    ...task.output.map((item, index) => `${index + 1}. ${item}`)
  ].join('\n');
}

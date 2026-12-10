export const ARCHITECTURES = ['amd64', 'arm64'];

export const LANGUAGES = ['PHP', 'Python', 'Node.js', 'Go', 'Ruby', 'Java', '.NET'];

export const FRONTEND_PROTOCOLS = ['AG-UI', 'the Vercel AI SDK', 'plain text'];

export interface Library {
  name: string;
  /** The command that installs the core package. */
  install: string;
  href: string;
  /** Where href points, for the link text. */
  host: 'GitHub' | 'npm';
  text: string;
  /** The frameworks it works with, and how: adapters, built-in support, or bridges. */
  frameworks: { label: string; items: Framework[] };
}

/** A framework, and the repository or README that shows how to use IQ-Stream with it. */
export interface Framework {
  label: string;
  href: string;
}

const PHP_REPO = 'https://github.com/neuron-core/iq-stream-php';
const JS_REPO = 'https://github.com/neuron-core/iq-stream-js';
const PYTHON_REPO = 'https://github.com/neuron-core/iq-stream-python';
const JS_PACKAGES = `${JS_REPO}/tree/main/packages`;
const PYTHON_PACKAGES = `${PYTHON_REPO}/tree/main/packages`;

const PHP_FRAMEWORKS: Framework[] = [
  { label: 'PHP', href: PHP_REPO },
  { label: 'Neuron AI', href: 'https://github.com/neuron-core/neuron-ai/blob/4.x/skills/neuron-streaming/SKILL.md#iqstreamchannel' },
  { label: 'Laravel AI SDK', href: 'https://github.com/neuron-core/iq-stream-laravel' },
];

/** The official client libraries: three backends, then the browser. */
export const LIBRARIES: Library[] = [
  {
    name: 'PHP',
    install: 'composer require neuron-core/iq-stream-php',
    href: PHP_REPO,
    host: 'GitHub',
    text: 'Tokens, tickets and a publisher for PHP 8.1 and later, with no dependencies.',
    frameworks: { label: 'Adapters for', items: PHP_FRAMEWORKS },
  },
  {
    name: 'JavaScript and TypeScript',
    install: 'npm install @neuron-core/iq-stream',
    href: JS_REPO,
    host: 'GitHub',
    text: 'Tokens, tickets and a publisher for Node.js backends, used directly or through an adapter.',
    frameworks: {
      label: 'Adapters for',
      items: [
        { label: 'LangChain JS', href: `${JS_PACKAGES}/iq-stream-langchain` },
        { label: 'LangGraph.js', href: `${JS_PACKAGES}/iq-stream-langchain` },
        { label: 'Mastra', href: `${JS_PACKAGES}/iq-stream-mastra` },
      ],
    },
  },
  {
    name: 'Python',
    install: 'pip install iq-stream',
    href: PYTHON_REPO,
    host: 'GitHub',
    text: 'Tokens, tickets and a publisher, in synchronous code or asyncio, used directly or through an adapter.',
    frameworks: {
      label: 'Adapters for',
      items: [
        { label: 'LangChain', href: `${PYTHON_PACKAGES}/iq-stream-langchain` },
        { label: 'LangGraph', href: `${PYTHON_PACKAGES}/iq-stream-langchain` },
        { label: 'Agno', href: `${PYTHON_PACKAGES}/iq-stream-agno` },
        { label: 'CrewAI', href: `${PYTHON_PACKAGES}/iq-stream-crewai` },
        { label: 'LlamaIndex', href: `${PYTHON_PACKAGES}/iq-stream-llamaindex` },
        { label: 'Haystack', href: `${PYTHON_PACKAGES}/iq-stream-haystack` },
      ],
    },
  },
  {
    name: 'In the browser',
    install: 'npm install @neuron-core/iq-stream',
    href: 'https://www.npmjs.com/package/@neuron-core/iq-stream',
    host: 'npm',
    text: 'Optional: a subscriber that tells your page how each answer ended, and bridges that plug the stream into your chat UI.',
    frameworks: {
      label: 'Bridges to',
      items: [
        { label: 'Vercel AI SDK', href: `${JS_PACKAGES}/iq-stream#vercel-ai-sdk` },
        { label: 'AG-UI', href: `${JS_PACKAGES}/iq-stream#ag-ui` },
        { label: 'CopilotKit', href: `${JS_PACKAGES}/iq-stream#ag-ui` },
      ],
    },
  },
];

/**
 * The frameworks in one short list, for the footer: PHP's one by one, JavaScript's and Python's as their library's
 * repository, which holds all their adapters (and, for JavaScript, the browser bridges).
 */
export const FRAMEWORK_LINKS: Framework[] = [
  ...PHP_FRAMEWORKS,
  { label: 'JavaScript', href: JS_REPO },
  { label: 'Python', href: PYTHON_REPO },
];

/** Stores IQ-Stream can read customers (apps, credentials, limits) from. */
export const CUSTOMER_STORES = ['PostgreSQL', 'MySQL', 'Redis'];

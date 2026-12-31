import { css } from 'styled-components'
import { ws } from '../../theme/workspace'

// Chat is drawn twice: light in the workspace, and dark in the panel inside the game. Both use the
// same parts, coloured by these variables.
export const lightChat = css`
  --c-text: ${ws.ink};
  --c-soft: ${ws.inkSoft};
  --c-line: ${ws.line};
  --c-surface: ${ws.paper};
  --c-list: ${ws.mist};
  --c-thread: #f5faf3;
  --c-other: ${ws.paper};
  --c-other-edge: ${ws.line};
  --c-own: #e1e6fb;
  --c-own-edge: #cfd7f6;
  --c-hover: rgb(18 38 43 / 0.06);
  --c-row: ${ws.paper};
  --c-row-shadow: 0 2px 0 rgb(18 38 43 / 0.1);
  --c-accent: ${ws.blue};
  --c-link: ${ws.blue};
  --c-mark: #ffe9a6;
  --c-field: ${ws.field};
  --c-ring: rgb(63 81 214 / 0.3);
  --c-size: 16px;
`

export const darkChat = css`
  --c-text: #fafafa;
  --c-soft: #a3a3a3;
  --c-line: #2e2e2e;
  --c-surface: #141414;
  --c-list: #141414;
  --c-thread: #101010;
  --c-other: #232323;
  --c-other-edge: #2e2e2e;
  --c-own: #1e3a78;
  --c-own-edge: #29498f;
  --c-hover: #1f1f1f;
  --c-row: #262626;
  --c-row-shadow: none;
  --c-accent: #2563eb;
  --c-link: #9cc0ff;
  --c-mark: #6b5310;
  --c-field: #5c5c5c;
  --c-ring: rgb(37 99 235 / 0.45);
  --c-size: 15px;
`

// What the message box can do to text. Goes inside a rule for the message.
export const formatted = css`
  ul,
  ol,
  blockquote,
  pre {
    margin: 4px 0;
  }

  ul,
  ol {
    padding-left: 24px;
  }

  blockquote {
    padding-left: 10px;
    border-left: 3px solid var(--c-soft);
    color: var(--c-soft);
  }

  code,
  pre {
    font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace;
    font-size: 0.9em;
    background: var(--c-hover);
  }

  code {
    padding: 1px 5px;
    border-radius: 5px;
  }

  pre {
    padding: 8px 10px;
    border-radius: 8px;
    overflow-x: auto;
    white-space: pre;
  }
`

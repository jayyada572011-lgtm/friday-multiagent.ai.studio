import type { ActiveToolModal } from '../components/ToolModals';

export interface SlashCommandItem {
  command: string;
  label: string;
  description: string;
  group: 'Create' | 'Search & AI' | 'Apps & Tools';
  argHint?: string;
}

export const CHAT_SLASH_COMMANDS: SlashCommandItem[] = [
  {
    command: '/ppt',
    label: 'Make PPT / Slides',
    description: 'Research & generate downloadable PPTX deck',
    group: 'Create',
    argHint: 'AI in Healthcare',
  },
  {
    command: '/pdf',
    label: 'Make PDF Report',
    description: 'Research & generate executive PDF report',
    group: 'Create',
    argHint: '2026 renewable energy market',
  },
  {
    command: '/word',
    label: 'Make Word Doc',
    description: 'Create formatted Word / Google Doc report',
    group: 'Create',
    argHint: 'project proposal for launch',
  },
  {
    command: '/excel',
    label: 'Make Sheet / CSV',
    description: 'Build structured tables for Excel & Sheets',
    group: 'Create',
    argHint: 'monthly budget breakdown',
  },
  {
    command: '/card',
    label: 'Make Card',
    description: 'Create a message card directly in chat',
    group: 'Create',
    argHint: 'birthday card for Mom',
  },
  {
    command: '/image',
    label: 'Make Image',
    description: 'Generate an AI image directly in chat',
    group: 'Create',
    argHint: 'glowing lotus pond at night',
  },
  {
    command: '/studio',
    label: 'Image & Card Studio',
    description: 'Open full studio with themes & export',
    group: 'Create',
  },
  {
    command: '/occasions',
    label: 'Occasion Cards',
    description: 'Send personalized cards to multiple contacts',
    group: 'Create',
  },
  {
    command: '/tools',
    label: 'All Tools Grid',
    description: 'Open every Friday tool inside chat',
    group: 'Apps & Tools',
  },
  {
    command: '/docs',
    label: 'Google Docs',
    description: 'Browse, create, read, and edit Google Docs',
    group: 'Apps & Tools',
  },
  {
    command: '/slides',
    label: 'Google Slides',
    description: 'Browse presentations and add slides',
    group: 'Apps & Tools',
  },
  {
    command: '/sheets',
    label: 'Google Sheets',
    description: 'Browse spreadsheets, tabs, and edit cells',
    group: 'Apps & Tools',
  },
  {
    command: '/meet',
    label: 'Google Meet',
    description: 'Create meeting links & check past calls',
    group: 'Apps & Tools',
  },
  {
    command: '/classroom',
    label: 'Google Classroom',
    description: 'View classes, assignments, and announcements',
    group: 'Apps & Tools',
  },
  {
    command: '/keep',
    label: 'Google Keep',
    description: 'Check Google Keep availability & open web',
    group: 'Apps & Tools',
  },
  {
    command: '/gmail',
    label: 'Gmail & Apps',
    description: 'Manage Gmail, Drive, Calendar & Tasks',
    group: 'Apps & Tools',
  },
  {
    command: '/calendar',
    label: 'Google Calendar',
    description: 'View schedule, birthdays & events',
    group: 'Apps & Tools',
  },
  {
    command: '/tasks',
    label: 'Google Tasks',
    description: 'Manage tasks & synced Google reminders',
    group: 'Apps & Tools',
  },
  {
    command: '/drive',
    label: 'Google Drive',
    description: 'Manage Drive files & cloud exports',
    group: 'Apps & Tools',
  },
  {
    command: '/research',
    label: 'Deep Research',
    description: 'Open Deep Research or run a query',
    group: 'Search & AI',
    argHint: 'topic to research',
  },
  {
    command: '/search',
    label: 'Smart Search',
    description: 'Run grounded web search in chat',
    group: 'Search & AI',
    argHint: 'query to search',
  },
  {
    command: '/code',
    label: 'Code Studio',
    description: 'Build, edit, and preview apps live',
    group: 'Apps & Tools',
  },
  {
    command: '/schedule',
    label: 'Auto-Message',
    description: 'Schedule WhatsApp, SMS, or Email wishes',
    group: 'Apps & Tools',
  },
  {
    command: '/instagram',
    label: 'Instagram Studio',
    description: 'Personal captions & chat auto-reply',
    group: 'Create',
  },
  {
    command: '/automate',
    label: 'Personal Automator',
    description: 'Automate wishes, reminders & personal routines',
    group: 'Apps & Tools',
  },
  {
    command: '/maps',
    label: 'Explore Maps',
    description: 'Search places with Google Maps',
    group: 'Search & AI',
  },
  {
    command: '/price',
    label: 'Price Compare',
    description: 'Compare product prices across stores',
    group: 'Search & AI',
  },
  {
    command: '/upload',
    label: 'Upload & Ask',
    description: 'Upload an image or file to analyze',
    group: 'Search & AI',
  },
  {
    command: '/apps',
    label: 'Connected Apps',
    description: 'Manage Gmail, Drive, Calendar & more',
    group: 'Apps & Tools',
  },
  {
    command: '/vault',
    label: 'Local Vault',
    description: 'View saved memories & self-heal logs',
    group: 'Apps & Tools',
  },
  {
    command: '/live',
    label: 'Friday Live',
    description: 'Start real-time voice conversation',
    group: 'Search & AI',
  },
  {
    command: '/settings',
    label: 'Settings & Profile',
    description: 'Theme, name, signature & backup',
    group: 'Apps & Tools',
  },
  {
    command: '/privacy',
    label: 'Privacy & Terms',
    description: 'Read privacy policy & data usage',
    group: 'Apps & Tools',
  },
];

export type DocumentOutputFormat = 'pptx' | 'pdf' | 'doc' | 'sheet' | null;

export function detectDocumentOutputIntent(rawInput: string): DocumentOutputFormat {
  const lower = String(rawInput || '').trim().toLowerCase();
  if (!lower) return null;
  if (
    /^(?:\/ppt|\/pptx|\/deck)\b/.test(lower) ||
    /\b(?:make|create|build|generate|prepare|draft|design|write)\b.{0,35}\b(?:ppt|pptx|powerpoint|slide\s*deck|slides|presentation|pitch\s*deck)\b/i.test(
      lower
    )
  ) {
    return 'pptx';
  }
  if (
    /^\/pdf\b/.test(lower) ||
    /\b(?:make|create|build|generate|prepare|draft|export|write)\b.{0,35}\bpdf\b/i.test(lower)
  ) {
    return 'pdf';
  }
  if (
    /^\/word\b/.test(lower) ||
    /\b(?:make|create|build|generate|prepare|draft|write)\b.{0,35}\b(?:word\s+doc(?:ument)?|docx|google\s+doc(?:ument)?|formal\s+report|executive\s+report|business\s+proposal)\b/i.test(
      lower
    )
  ) {
    return 'doc';
  }
  if (
    /^\/(?:excel|csv)\b/.test(lower) ||
    /\b(?:make|create|build|generate|prepare|draft)\b.{0,35}\b(?:excel\s+sheet|spreadsheet|google\s+sheet|csv|tracker\s+sheet|budget\s+sheet)\b/i.test(
      lower
    )
  ) {
    return 'sheet';
  }
  return null;
}

export type ChatCommandRoute =
  | {
      kind: 'open-modal';
      modal: Exclude<ActiveToolModal, null>;
      label: string;
      legalTab?: 'privacy' | 'terms' | 'oauth';
      initialQuery?: string;
    }
  | { kind: 'open-tools-grid'; tab: 'tools' | 'card' | 'image' }
  | { kind: 'open-upload' }
  | { kind: 'open-live' }
  | { kind: 'generate-card'; prompt: string }
  | { kind: 'generate-image'; prompt: string }
  | { kind: 'create-document'; format: Exclude<DocumentOutputFormat, null>; prompt: string }
  | { kind: 'run-search'; query: string }
  | { kind: 'run-research'; query: string }
  | { kind: 'run-maps'; query: string };

export function filterSlashCommands(input: string): SlashCommandItem[] {
  const trimmed = input.trimStart();
  if (!trimmed.startsWith('/')) return [];
  const firstToken = trimmed.split(/\s+/)[0].toLowerCase();
  // Stop showing autocomplete once user is already typing arguments after a space
  if (/\s/.test(trimmed)) return [];
  if (firstToken === '/') return CHAT_SLASH_COMMANDS;
  return CHAT_SLASH_COMMANDS.filter(
    (item) =>
      item.command.startsWith(firstToken) ||
      item.label.toLowerCase().includes(firstToken.slice(1))
  );
}

export function parseChatCommand(rawInput: string): ChatCommandRoute | null {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return null;

  // 1. Slash commands
  if (trimmed.startsWith('/')) {
    const match = trimmed.match(/^(\/[a-z-]+)(?:\s+([\s\S]+))?$/i);
    if (!match) return null;
    const cmd = match[1].toLowerCase();
    const arg = (match[2] || '').trim();

    switch (cmd) {
      case '/ppt':
      case '/pptx':
      case '/deck':
        return arg
          ? {
              kind: 'create-document',
              format: 'pptx',
              prompt: `Create a professional, deeply researched 7-slide PowerPoint presentation (PPTX) on: ${arg}`,
            }
          : { kind: 'open-modal', modal: 'google-slides', label: 'Google Slides' };
      case '/pdf':
        return arg
          ? {
              kind: 'create-document',
              format: 'pdf',
              prompt: `Create a professional, deeply researched executive PDF report on: ${arg}`,
            }
          : { kind: 'open-modal', modal: 'google-docs', label: 'Google Docs' };
      case '/word':
        return arg
          ? {
              kind: 'create-document',
              format: 'doc',
              prompt: `Create a professional, well-structured Word / Google Doc report on: ${arg}`,
            }
          : { kind: 'open-modal', modal: 'google-docs', label: 'Google Docs' };
      case '/excel':
      case '/csv':
        return arg
          ? {
              kind: 'create-document',
              format: 'sheet',
              prompt: `Create a clean, structured spreadsheet table (with headers, realistic verified figures, and summary rows) for: ${arg}`,
            }
          : { kind: 'open-modal', modal: 'google-sheets', label: 'Google Sheets' };
      case '/gmail':
      case '/mail':
      case '/email':
      case '/drive':
        return { kind: 'open-modal', modal: 'connected-apps', label: 'Google Apps' };
      case '/calendar':
      case '/cal':
      case '/tasks':
      case '/task':
        return { kind: 'open-modal', modal: 'schedule', label: 'Schedule & Google Tasks' };
      case '/card':
        return arg
          ? { kind: 'generate-card', prompt: `Make a message card: ${arg}` }
          : { kind: 'open-tools-grid', tab: 'card' };
      case '/image':
      case '/img':
        return arg
          ? { kind: 'generate-image', prompt: `Generate an image of ${arg}` }
          : { kind: 'open-tools-grid', tab: 'image' };
      case '/studio':
        return { kind: 'open-modal', modal: 'image-studio', label: 'Image & Card Studio' };
      case '/occasions':
      case '/occasion':
      case '/blast':
        return { kind: 'open-modal', modal: 'occasion-blast', label: 'Occasion Cards' };
      case '/docs':
      case '/doc':
        return {
          kind: 'open-modal',
          modal: 'google-docs',
          label: 'Google Docs',
          ...(arg ? { initialQuery: arg } : {}),
        };
      case '/slides':
      case '/slide':
      case '/presentation':
        return {
          kind: 'open-modal',
          modal: 'google-slides',
          label: 'Google Slides',
          ...(arg ? { initialQuery: arg } : {}),
        };
      case '/sheets':
      case '/sheet':
      case '/spreadsheet':
        return {
          kind: 'open-modal',
          modal: 'google-sheets',
          label: 'Google Sheets',
          ...(arg ? { initialQuery: arg } : {}),
        };
      case '/meet':
      case '/meeting':
        return {
          kind: 'open-modal',
          modal: 'google-meet',
          label: 'Google Meet',
          ...(arg ? { initialQuery: arg } : {}),
        };
      case '/classroom':
      case '/class':
      case '/courses':
        return { kind: 'open-modal', modal: 'google-classroom', label: 'Google Classroom' };
      case '/keep':
      case '/notes':
        return { kind: 'open-modal', modal: 'google-keep', label: 'Google Keep' };
      case '/tools':
      case '/grid':
      case '/menu':
        return { kind: 'open-tools-grid', tab: 'tools' };
      case '/research':
        return arg
          ? { kind: 'run-research', query: arg }
          : { kind: 'open-modal', modal: 'deep-research', label: 'Deep Research' };
      case '/search':
        return arg
          ? { kind: 'run-search', query: arg }
          : { kind: 'run-search', query: 'Search live news in India and globally today with top technology and economic updates' };
      case '/code':
        return { kind: 'open-modal', modal: 'code-studio', label: 'Code Studio' };
      case '/schedule':
      case '/automessage':
      case '/auto-message':
        return { kind: 'open-modal', modal: 'schedule', label: 'Schedule & Auto-Messages' };
      case '/instagram':
      case '/insta':
      case '/ig':
        return { kind: 'open-modal', modal: 'instagram-studio', label: 'Personal Instagram Studio' };
      case '/automate':
      case '/automation':
        return { kind: 'open-modal', modal: 'automation-studio', label: 'Personal Life Automator' };
      case '/maps':
      case '/map':
        return arg
          ? { kind: 'run-maps', query: arg }
          : { kind: 'open-modal', modal: 'maps', label: 'Google Maps' };
      case '/price':
      case '/compare':
        return { kind: 'open-modal', modal: 'price-compare', label: 'Price Compare' };
      case '/upload':
        return { kind: 'open-upload' };
      case '/apps':
        return { kind: 'open-modal', modal: 'connected-apps', label: 'Connected Apps' };
      case '/vault':
        return { kind: 'open-modal', modal: 'local-vault', label: 'Local Vault & Self-Heal' };
      case '/live':
      case '/voice':
        return { kind: 'open-live' };
      case '/settings':
      case '/profile':
        return { kind: 'open-modal', modal: 'settings', label: 'Settings & Profile' };
      case '/privacy':
      case '/terms':
      case '/legal':
        return { kind: 'open-modal', modal: 'legal', label: 'Privacy & Terms', legalTab: cmd === '/terms' ? 'terms' : 'privacy' };
      default:
        return null;
    }
  }

  // 2. Natural-language direct tool launchers (exact short commands so we never intercept normal questions)
  const lower = trimmed
    .toLowerCase()
    .replace(/^(?:hey\s+friday[,\s]+|friday[,\s]+|please\s+|can\s+you\s+|could\s+you\s+)/i, '')
    .replace(/[.!?]+$/, '')
    .trim();

  if (/^(?:show|open|view|launch)\s+(?:all\s+)?(?:the\s+)?(?:tools|grid|tools\s+grid|all\s+apps\s+grid|apps\s+grid|features|quick\s+actions)$/.test(lower)) {
    return { kind: 'open-tools-grid', tab: 'tools' };
  }
  if (/^(?:open|show|view|list|launch|go\s+to|create|new|start)\s+(?:my\s+|a\s+|the\s+)?(?:google\s+docs?|gdocs?|docs?|google\s+documents?|documents?)$/.test(lower)) {
    return { kind: 'open-modal', modal: 'google-docs', label: 'Google Docs' };
  }
  if (/^(?:open|show|view|list|launch|go\s+to|create|new|start)\s+(?:my\s+|a\s+|the\s+)?(?:google\s+slides?|slides?|presentations?|slide\s+decks?|decks?)$/.test(lower)) {
    return { kind: 'open-modal', modal: 'google-slides', label: 'Google Slides' };
  }
  if (/^(?:open|show|view|list|launch|go\s+to|create|new|start)\s+(?:my\s+|a\s+|the\s+)?(?:google\s+sheets?|sheets?|spreadsheets?|excel\s+sheets?)$/.test(lower)) {
    return { kind: 'open-modal', modal: 'google-sheets', label: 'Google Sheets' };
  }
  if (/^(?:open|show|view|launch|go\s+to|create|new|start|make)\s+(?:my\s+|a\s+|the\s+)?(?:google\s+meet(?:\s+link|\s+room|\s+call)?|meet\s+link|meeting(?:\s+room|\s+link)?|video\s+call)$/.test(lower)) {
    return { kind: 'open-modal', modal: 'google-meet', label: 'Google Meet' };
  }
  if (/^(?:open|show|view|list|launch|go\s+to|check)\s+(?:my\s+|the\s+)?(?:google\s+classroom|classroom|classes|courses|classroom\s+assignments?)$/.test(lower)) {
    return { kind: 'open-modal', modal: 'google-classroom', label: 'Google Classroom' };
  }
  if (/^(?:open|show|view|list|launch|go\s+to)\s+(?:my\s+|the\s+)?(?:google\s+keep(?:\s+notes?)?|keep(?:\s+notes?)?)$/.test(lower)) {
    return { kind: 'open-modal', modal: 'google-keep', label: 'Google Keep' };
  }
  if (/^(?:open|launch|go\s+to|send)\s+(?:the\s+)?(?:occasion\s+cards?|bulk\s+cards?|occasion\s+blast)$/.test(lower)) {
    return { kind: 'open-modal', modal: 'occasion-blast', label: 'Occasion Cards' };
  }
  if (/^(?:open|launch|go\s+to)\s+(?:the\s+)?(?:code\s+studio|coding\s+studio|app\s+runner)$/.test(lower)) {
    return { kind: 'open-modal', modal: 'code-studio', label: 'Code Studio' };
  }
  if (/^(?:open|launch|go\s+to)\s+(?:the\s+)?(?:price\s+compare|price\s+comparison)$/.test(lower)) {
    return { kind: 'open-modal', modal: 'price-compare', label: 'Price Compare' };
  }
  if (/^(?:open|launch|go\s+to)\s+(?:the\s+)?(?:connected\s+apps|google\s+apps|integrations)$/.test(lower)) {
    return { kind: 'open-modal', modal: 'connected-apps', label: 'Connected Apps' };
  }
  if (/^(?:open|launch|go\s+to)\s+(?:the\s+)?(?:local\s+vault|vault|memory\s+vault|self\s+heal|self-heal)$/.test(lower)) {
    return { kind: 'open-modal', modal: 'local-vault', label: 'Local Vault & Self-Heal' };
  }
  if (/^(?:open|launch|go\s+to)\s+(?:the\s+)?(?:settings|profile|preferences)$/.test(lower)) {
    return { kind: 'open-modal', modal: 'settings', label: 'Settings & Profile' };
  }
  if (/^(?:open|launch|go\s+to)\s+(?:the\s+)?(?:privacy|privacy\s+policy|terms|legal)$/.test(lower)) {
    return { kind: 'open-modal', modal: 'legal', label: 'Privacy & Terms', legalTab: lower.includes('terms') ? 'terms' : 'privacy' };
  }
  if (/^(?:open|launch|go\s+to)\s+(?:the\s+)?(?:deep\s+research)$/.test(lower)) {
    return { kind: 'open-modal', modal: 'deep-research', label: 'Deep Research' };
  }
  if (/^(?:open|launch|go\s+to)\s+(?:the\s+)?(?:schedule|auto\s+message|auto-message|auto\s+messages|scheduled\s+messages)$/.test(lower)) {
    return { kind: 'open-modal', modal: 'schedule', label: 'Schedule & Auto-Messages' };
  }
  if (/^(?:open|launch|go\s+to)\s+(?:the\s+)?(?:automation\s+studio|social\s+automator|personal\s+automator|personal\s+life\s+automator|personal\s+plan|automator|social\s+automation)$/.test(lower)) {
    return { kind: 'open-modal', modal: 'automation-studio', label: 'Personal Life Automator' };
  }
  if (/^(?:open|launch|go\s+to)\s+(?:the\s+)?(?:instagram\s+studio|instagram\s+creator\s+studio)$/.test(lower)) {
    return { kind: 'open-modal', modal: 'instagram-studio', label: 'Personal Instagram Studio' };
  }
  if (/^(?:open|launch|go\s+to)\s+(?:the\s+)?(?:image\s+studio|card\s+studio|image\s*(?:&|and)\s*card\s+studio)$/.test(lower)) {
    return { kind: 'open-modal', modal: 'image-studio', label: 'Image & Card Studio' };
  }
  if (/^(?:open|launch|go\s+to)\s+(?:the\s+)?(?:friday\s+live|voice\s+mode|live\s+voice)$/.test(lower)) {
    return { kind: 'open-live' };
  }
  if (/^(?:open|launch|start)\s+(?:the\s+)?(?:upload|file\s+upload|upload\s*(?:&|and)\s*ask)$/.test(lower)) {
    return { kind: 'open-upload' };
  }

  return null;
}

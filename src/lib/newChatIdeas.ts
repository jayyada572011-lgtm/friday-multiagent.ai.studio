export interface NewChatIdea {
  prompt: string;
  label: string;
}

const STORAGE_KEY = 'friday_new_chat_idea_cursor_v1';

export const NEW_CHAT_IDEAS: NewChatIdea[] = [
  {
    label: 'Start a home bakery',
    prompt: 'Help me plan a small homemade bakery idea',
  },
  {
    label: 'Design a birthday card',
    prompt: 'Make a warm birthday card for Mom',
  },
  {
    label: 'Learn inflation simply',
    prompt: 'Explain inflation in simple words with an everyday example',
  },
  {
    label: 'Build a habit tracker app',
    prompt: 'Build a simple daily habit tracker app in HTML',
  },
  {
    label: 'Plan a 3-day budget trip',
    prompt: 'Plan a relaxing 3-day weekend budget trip itinerary',
  },
  {
    label: 'Healthy 15-minute dinner',
    prompt: 'Give me 3 healthy high-protein dinners I can cook in 15 minutes',
  },
  {
    label: 'Start a YouTube Shorts channel',
    prompt: 'Give me a practical plan to start a small YouTube Shorts channel',
  },
  {
    label: 'Explain black holes like a story',
    prompt: 'Explain how black holes work in simple words for anyone',
  },
  {
    label: 'Create a glowing sunset image',
    prompt: 'Generate an image of a peaceful golden sunset over calm mountains',
  },
  {
    label: 'Compare mutual funds vs FD',
    prompt: 'Compare mutual funds vs fixed deposits simply for a beginner',
  },
  {
    label: 'Write a heartfelt thank-you note',
    prompt: 'Write a heartfelt thank-you message for a close friend who helped me',
  },
  {
    label: 'Plan a cozy family dinner',
    prompt: 'Plan a simple comforting Sunday family dinner menu with easy prep steps',
  },
  {
    label: 'Study smarter for exams',
    prompt: 'Give me a step-by-step daily study routine using active recall',
  },
  {
    label: 'Gift ideas for a birthday',
    prompt: 'Give me thoughtful personal birthday gift ideas under ₹1500 for family',
  },
  {
    label: 'Build a Pomodoro focus timer',
    prompt: 'Build a clean Pomodoro focus timer web app',
  },
  {
    label: 'Improve phone photography',
    prompt: 'Teach me 5 easy tricks to take sharper photos on my phone',
  },
  {
    label: 'Simple home workout plan',
    prompt: 'Give me a 20-minute beginner home workout plan with no equipment',
  },
  {
    label: 'Monthly salary budget rule',
    prompt: 'Explain the 50-30-20 budgeting rule in simple words with numbers',
  },
];

let inMemoryIdeaCursor: number | null = null;

/**
 * Returns a fresh, non-repeating batch of ideas every time a new chat is opened
 * (tracks rotation index in memory).
 */
export function pickNextNewChatIdeas(count = 3): NewChatIdea[] {
  const total = NEW_CHAT_IDEAS.length;
  const safeCount = Math.max(1, Math.min(count, total));

  let startIndex = 0;
  if (inMemoryIdeaCursor !== null && Number.isFinite(inMemoryIdeaCursor) && inMemoryIdeaCursor >= 0) {
    startIndex = inMemoryIdeaCursor % total;
  } else {
    startIndex = Math.floor(Math.random() * total);
  }
  inMemoryIdeaCursor = (startIndex + safeCount) % total;

  const picked: NewChatIdea[] = [];
  for (let i = 0; i < safeCount; i++) {
    picked.push(NEW_CHAT_IDEAS[(startIndex + i) % total]);
  }
  return picked;
}

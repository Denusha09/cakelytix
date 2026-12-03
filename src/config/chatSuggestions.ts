// Suggested questions shown in the chat widget, grouped by category.
// To add more questions: just push another string into the relevant category's `questions` array.
// To add a whole new category: add another entry to this array — the widget renders it automatically.
export type ChatSuggestionCategory = {
  id: string;
  label: string;
  icon: string;
  questions: string[];
};

export const CHAT_SUGGESTION_CATEGORIES: ChatSuggestionCategory[] = [
  {
    id: 'cake-ideas',
    label: 'Cake ideas',
    icon: '🎂',
    questions: [
      'Suggest a birthday cake',
      'Suggest a wedding cake',
      'Suggest an anniversary cake',
      'Suggest a graduation cake',
      'Suggest a baby shower cake',
      'Suggest a luxury cake design',
    ],
  },
  {
    id: 'pricing',
    label: 'Pricing',
    icon: '💰',
    questions: [
      'How much does a custom cake cost?',
      'What affects the price of a cake?',
    ],
  },
  {
    id: 'delivery',
    label: 'Delivery & tracking',
    icon: '🚚',
    questions: [
      'Do you deliver to my area?',
      'How can I track my order?',
    ],
  },
  {
    id: 'dietary',
    label: 'Dietary options',
    icon: '🍰',
    questions: [
      'Do you have eggless cakes?',
      'Do you have vegan cake options?',
      'Do you have gluten-free cakes?',
    ],
  },
  {
    id: 'bakery-info',
    label: 'Bakery info',
    icon: '🏬',
    questions: [
      'What are your opening hours?',
      'How can I contact you?',
    ],
  },
];

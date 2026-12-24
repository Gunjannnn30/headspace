export interface PromptStarter {
  id: string;
  label: string;
  summary: string;
  goals: string;
  text: string;
}

/**
 * Plain-English starter examples shown first to beginners in the Studio.
 * Technical presets (logs, JSON, code, diff, RAG) remain available under
 * Technical examples / Quick Local Trim.
 */
export const PROMPT_STARTERS: PromptStarter[] = [
  {
    id: 'starter-email',
    label: 'Work email draft',
    summary: 'A wordy prompt asking an AI to write a client update email.',
    goals: 'Keep Friday 2 PM deadline, mention design mockups are attached, and keep a warm tone.',
    text: `Hey there! I am hoping you can help me out with something important today. I need to write an email to one of my clients, and I want it to sound really warm, polite, friendly, and professional — definitely not robotic or stiff. Basically, the main thing I want to tell them is that I have finished putting together the updated design mockups and they are attached to the email for them to look at whenever they get a chance. I also really need to gently remind them that we need their feedback and approval by Friday at 2 PM so our team can stay on schedule for the launch next week. Please make sure the email is easy to read, not way too long, and ends on a positive note thanking them for working with us. Also, if possible, include a clear subject line that makes it obvious what the email is about.`,
  },
  {
    id: 'starter-blog',
    label: 'Article outline',
    summary: 'A rambling brief asking for a beginner-friendly guide outline.',
    goals: 'Keep 5 sections, beginner audience, avoid heavy jargon, include one real example per section.',
    text: `I want to write a helpful blog post for complete beginners who are just starting to learn about personal budgeting and saving money for the very first time. Could you please help me brainstorm and put together a really solid outline for this post? I don't want it to feel intimidating or use a lot of complicated finance jargon that would confuse someone who is brand new to this topic. Ideally, the outline should be broken into 5 clear sections that flow logically from first steps to staying consistent. For each of the 5 sections, please include a short, friendly bullet-point summary of what I should cover AND give me one simple, relatable real-life example (like coffee spending or automatic savings transfers) so readers can actually picture what to do. Keep the overall tone encouraging and practical.`,
  },
  {
    id: 'starter-review',
    label: 'Study notes summary',
    summary: 'A repetitive prompt asking to turn rough notes into flashcards.',
    goals: 'Keep Q&A flashcard format, max 10 cards, plain English, highlight dates and definitions.',
    text: `Please take the rough class notes that I am going to paste underneath this message and help me turn them into study flashcards that I can actually use to review before my test next Tuesday. I want each card to clearly follow a simple Question and Answer format so I can quiz myself easily. Please do not make more than 10 flashcards total, because I only want to focus on the most important ideas rather than every tiny detail. Write everything in plain, simple English that is easy to memorize quickly. Most importantly, please make sure you include any key dates, important definitions, and main cause-and-effect points that might show up on the exam.`,
  },
];

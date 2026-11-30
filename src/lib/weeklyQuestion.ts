const questions = [
  'What’s one thing I’d have missed this week if I hadn’t asked?',
  'What made an ordinary day better this week?',
  'What’s something you wish you could show us in person?',
  'What small win would you like to share?',
];

const millisecondsPerWeek = 7 * 24 * 60 * 60 * 1000;
const mondayEpoch = Date.UTC(1970, 0, 5);

export function weeklyQuestion(now: Date) {
  const localDay = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const week = Math.floor((localDay - mondayEpoch) / millisecondsPerWeek);
  const nextMonday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7 - (now.getDay() + 6) % 7);
  const index = ((week % questions.length) + questions.length) % questions.length;
  return { week, text: questions[index], nextMonday: nextMonday.getTime() };
}

export function appendWeeklyQuestion(content: string, question: string) {
  return content ? content + '\n\n' + question : question;
}

export function weeklyQuestionPreview(location: Pick<Location, 'hostname' | 'search'>) {
  return ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) &&
    new URLSearchParams(location.search).get('weekly-question') === '1';
}

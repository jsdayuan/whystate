const icons = {
  branch:
    'M6 8v8M5.9 7a2.5 2.5 0 1 1 .2 0ZM6 21a2.5 2.5 0 1 1 0-5 2.5 2.5 0 1 1 0 5ZM18 7a2.5 2.5 0 1 1 0-5 2.5 2.5 0 1 1 0 5ZM18 7v1a5 5 0 0 1-5 5H9a3 3 0 0 0-3 3',
  box: 'M12 2 2.5 7.5v10L12 23l9.5-5.5v-10zM3 7.5l9 5 9-5M12 12.5V23',
  flask: 'M9 3h6M10 3v7L4 19a1.3 1.3 0 0 0 1 2h14a1.3 1.3 0 0 0 1-2l-6-9V3M8 14h8',
  lock: 'M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM7 10V7a5 5 0 1 1 10 0v3',
  activity: 'M2 12h5l3-9 5 18 3-9h4',
  rocket:
    'M7 13C11 4 16 2 22 2c0 6-2 11-11 15ZM8 11H3l3-4 5-1M13 16v5l4-3 1-5M6 16q-3 0-4 6 6-1 6-4M17 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  reset: 'M3 12a9 9 0 1 1 2.7 6.4M3 4v8h8',
};
export function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      viewBox="0 0 24 24"
      strokeWidth="1.9"
      stroke="currentColor"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[name]} />
    </svg>
  );
}

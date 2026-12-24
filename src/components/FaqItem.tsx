interface FaqItemProps {
  question: string;
  answer: string;
}

/** Opens without JavaScript, and the browser says "collapsed" or "expanded". */
export default function FaqItem({ question, answer }: FaqItemProps) {
  return (
    <details className="group border-b border-border">
      <summary className="w-full py-6 flex justify-between items-center text-left text-lg font-medium text-text-primary cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <span>{question}</span>
        <svg
          className="w-6 h-6 shrink-0 ml-4 text-text-secondary transition-transform group-open:rotate-180"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
        </svg>
      </summary>
      <div className="-mt-2 pb-6 text-text-secondary leading-relaxed">{answer}</div>
    </details>
  );
}

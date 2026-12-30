import type { ReactNode } from 'react';
import { useIsWide } from '../screen';
import { Head } from './Head';

interface FormProps {
  // The screen above this one, and its name.
  above: string;
  name: string;
  title: string;
  cover: ReactNode;
  // In the heading, beside the way back.
  aside?: ReactNode;
  wayOut: { name: string; run: () => void };
  nextStep: { name: string; run: () => void; isOff: boolean };
  children: ReactNode;
}

// Everything that is filled in about one thing. It has the plan of the screen that shows it, so nothing moves when someone
// begins to change it. The next step stands at the top of a larger screen, and near the thumb on a phone.
export function Form({ above, name, title, cover, aside, wayOut, nextStep, children }: FormProps) {
  const isWide = useIsWide();
  const steps = (
    <>
      <button type="button" className="plain" onClick={wayOut.run}>
        {wayOut.name}
      </button>
      <button type="button" className="main" disabled={nextStep.isOff} onClick={nextStep.run}>
        {nextStep.name}
      </button>
    </>
  );
  return (
    <article className="thing form">
      <Head above={above} name={name} title={title}>
        {aside}
        {isWide && steps}
      </Head>
      <div className="stage">{cover}</div>
      <div className="about">{children}</div>
      {!isWide && <footer className="actions">{steps}</footer>}
    </article>
  );
}

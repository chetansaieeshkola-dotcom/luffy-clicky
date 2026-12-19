import { useState } from 'react';
import type { Step } from '../types';
import { copyText, openExternal } from '../lib/desktop';

export function StepPlan({ steps, onNotify }: { steps: Step[]; onNotify: (message: string) => void }) {
  const [done, setDone] = useState<Record<number, boolean>>({});
  const [running, setRunning] = useState(false);
  const allDone = steps.length > 0 && steps.every((_, i) => done[i]);
  const hasActions = steps.some((step) => step.action);

  const toggle = (index: number) => {
    setDone((current) => ({ ...current, [index]: !current[index] }));
  };

  const run = async () => {
    if (running || allDone) return;
    setRunning(true);
    const next: Record<number, boolean> = { ...done };
    let ranSomething = false;

    for (let i = 0; i < steps.length; i += 1) {
      const step = steps[i];
      if (next[i]) continue;
      if (step.action) {
        try {
          if (step.action.type === 'open') {
            await openExternal(step.action.value);
            ranSomething = true;
          } else {
            await copyText(step.action.value);
            ranSomething = true;
          }
        } catch {
          onNotify('That action did not work. Check the link and try again.');
        }
        await new Promise((resolve) => window.setTimeout(resolve, 450));
      }
      next[i] = true;
      setDone({ ...next });
    }

    setRunning(false);
    onNotify(
      ranSomething
        ? 'Set sail! The automatic steps are done. Tick off the rest as you go.'
        : 'No automatic steps in this plan. Tick each one off as you finish it.',
    );
  };

  return (
    <div className="plan">
      <div className="plan-head">
        <div>
          <div className="plan-kicker">Captain's orders</div>
          <div className="plan-title-main">Task plan</div>
        </div>
        <button className="btn btn-red btn-small" onClick={() => void run()} disabled={running || allDone}>
          {allDone ? 'All done! 🎉' : running ? 'Sailing…' : '⛵ Set Sail'}
        </button>
      </div>
      <ol className="plan-list">
        {steps.map((step, index) => (
          <li key={`${index}-${step.title}`} className={done[index] ? 'done' : ''}>
            <button
              className="plan-check"
              onClick={() => toggle(index)}
              aria-label={done[index] ? `Mark "${step.title}" as not done` : `Mark "${step.title}" as done`}
              aria-pressed={!!done[index]}
            >
              {done[index] ? '✓' : ''}
            </button>
            <div className="plan-body">
              <div className="plan-title">{step.title}</div>
              {step.detail && <div className="plan-detail">{step.detail}</div>}
              {step.action && (
                <div className="plan-action">
                  <span className="plan-action-kind">{step.action.type === 'open' ? '🌐 Opens' : '📋 Copies'}</span>
                  <span className="plan-action-value">{step.action.value}</span>
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

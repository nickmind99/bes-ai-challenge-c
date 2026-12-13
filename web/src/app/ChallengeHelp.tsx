import { useRef, useState, type KeyboardEvent } from 'react';
import { ChallengeGuideContent, guideSteps } from './ChallengeGuideContent';
import { ToolIcon } from './ToolIcon';

export function ChallengeHelp() {
  const dialog = useRef<HTMLDialogElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const [step, setStep] = useState(0);

  function selectStep(index: number, focus = false) {
    setStep(index);
    if (content.current) content.current.scrollTop = 0;
    if (focus) tabs.current[index]?.focus();
  }

  function open() {
    selectStep(0);
    dialog.current?.showModal();
    tabs.current[0]?.focus();
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    switch (event.key) {
      case 'ArrowRight': next = (index + 1) % guideSteps.length; break;
      case 'ArrowLeft': next = (index + guideSteps.length - 1) % guideSteps.length; break;
      case 'Home': next = 0; break;
      case 'End': next = guideSteps.length - 1; break;
      default: return;
    }
    event.preventDefault();
    selectStep(next, true);
  }

  return (
    <>
      <button type="button" className="theme-icon-button" title="Challenge assignment — task and requirements" aria-label="Challenge assignment" onClick={open}>
        <ToolIcon name="help" />
      </button>
      <dialog ref={dialog} className="help-dialog challenge-guide" aria-labelledby="help-title" onClick={event => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}>
        <div className="help-body">
          <div className="help-heading">
            <h2 id="help-title">Intelligent tag placement</h2>
            <button type="button" className="help-close" title="Close help" aria-label="Close help" onClick={() => dialog.current?.close()}>
              <ToolIcon name="close" />
            </button>
          </div>
          <p className="guide-subtitle">AI Engineer challenge · Up to 6 hours · Prototype, not production</p>
          <div className="guide-navigation">
            <button type="button" className="guide-arrow" title="Previous section" aria-label="Previous section" disabled={step === 0} onClick={() => selectStep(step - 1, true)}>
              <ToolIcon name="left" />
            </button>
            <nav className="guide-flow" role="tablist" aria-label="Assignment sections">
              {guideSteps.map((label, index) => (
                <button key={label} ref={node => { tabs.current[index] = node; }} type="button" role="tab"
                  id={`guide-tab-${index + 1}`} aria-selected={step === index} aria-controls={`guide-step-${index + 1}`}
                  tabIndex={step === index ? 0 : -1} title={`Section ${index + 1}: ${label}`}
                  onClick={() => selectStep(index)} onKeyDown={event => onTabKeyDown(event, index)}>
                  <b>{index + 1}</b><span>{label}</span>
                </button>
              ))}
            </nav>
            <button type="button" className="guide-arrow" title="Next section" aria-label="Next section" disabled={step === guideSteps.length - 1} onClick={() => selectStep(step + 1, true)}>
              <ToolIcon name="right" />
            </button>
          </div>
          <div className="guide-content" ref={content}>
            <ChallengeGuideContent step={step} />
          </div>
        </div>
      </dialog>
    </>
  );
}

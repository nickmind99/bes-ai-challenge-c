import { useRef, useState, type KeyboardEvent } from 'react';
import { PlatformGuideContent, platformSteps } from './PlatformGuideContent';
import { ToolIcon } from './ToolIcon';

export function PlatformHelp() {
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
      case 'ArrowRight': next = (index + 1) % platformSteps.length; break;
      case 'ArrowLeft': next = (index + platformSteps.length - 1) % platformSteps.length; break;
      case 'Home': next = 0; break;
      case 'End': next = platformSteps.length - 1; break;
      default: return;
    }
    event.preventDefault();
    selectStep(next, true);
  }

  return (
    <>
      <button type="button" className="theme-icon-button" title="Platform guide — how to use the viewer" aria-label="Platform guide" onClick={open}>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 5.5C9.5 3.5 6 3.5 3 4.5v15c3-1 6.5-1 9 1 2.5-2 6-2 9-1v-15c-3-1-6.5-1-9 1Z" />
          <path d="M12 5.5v15" />
        </svg>
      </button>
      <dialog ref={dialog} className="help-dialog challenge-guide" aria-labelledby="platform-help-title" onClick={event => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}>
        <div className="help-body">
          <div className="help-heading">
            <h2 id="platform-help-title">Platform guide</h2>
            <button type="button" className="help-close" title="Close platform guide" aria-label="Close platform guide" onClick={() => dialog.current?.close()}>
              <ToolIcon name="close" />
            </button>
          </div>
          <p className="guide-subtitle">BES AI Challenge · Viewer controls and file workflow</p>
          <div className="guide-navigation">
            <button type="button" className="guide-arrow" title="Previous section" aria-label="Previous section" disabled={step === 0} onClick={() => selectStep(step - 1, true)}>
              <ToolIcon name="left" />
            </button>
            <nav className="guide-flow" role="tablist" aria-label="Platform guide sections">
              {platformSteps.map((label, index) => (
                <button key={label} ref={node => { tabs.current[index] = node; }} type="button" role="tab"
                  id={`platform-tab-${index + 1}`} aria-selected={step === index} aria-controls={`platform-step-${index + 1}`}
                  tabIndex={step === index ? 0 : -1} title={`Section ${index + 1}: ${label}`}
                  onClick={() => selectStep(index)} onKeyDown={event => onTabKeyDown(event, index)}>
                  <b>{index + 1}</b><span>{label}</span>
                </button>
              ))}
            </nav>
            <button type="button" className="guide-arrow" title="Next section" aria-label="Next section" disabled={step === platformSteps.length - 1} onClick={() => selectStep(step + 1, true)}>
              <ToolIcon name="right" />
            </button>
          </div>
          <div className="guide-content" ref={content}>
            <PlatformGuideContent step={step} />
          </div>
        </div>
      </dialog>
    </>
  );
}

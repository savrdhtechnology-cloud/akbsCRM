import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Lock, X } from 'lucide-react';

type Language = 'English' | 'Hindi';
type Content = {
  title: string; intro: string; cancelButton: string; secureText: string;
  termsConsent: string; contactConsent: string;
  sections: Array<{ title: string; paragraphs: string[]; bullets?: string[] }>;
};
type Props = {
  language: Language; content: Content; version: string;
  onLanguageChange: (language: Language) => void;
  onReadComplete: (complete: boolean) => void;
  termsAccepted: boolean; contactAccepted: boolean;
  onTermsChange: (accepted: boolean) => void; onContactChange: (accepted: boolean) => void;
  onClose: () => void; onSubmit: () => void; submitting: boolean; error?: string;
};

const PAGE_SIZE = 4;

/** Keeps the full declaration accessible without forcing one long vertical document.
 * Every page must be visible in full or scrolled to its end before continuing.
 */
export function RegistrationConsentDialog({
  language, content, version, onLanguageChange, onReadComplete,
  termsAccepted, contactAccepted, onTermsChange, onContactChange,
  onClose, onSubmit, submitting, error,
}: Props) {
  const [page, setPage] = useState(0);
  const [readPages, setReadPages] = useState<number[]>([]);
  const reader = useRef<HTMLDivElement>(null);
  const pageCount = Math.ceil(content.sections.length / PAGE_SIZE);
  const confirming = page === pageCount;
  const readComplete = readPages.length === pageCount;
  const hindi = language === 'Hindi';

  const markVisiblePage = (node: HTMLDivElement) => {
    if (page < pageCount && node.clientHeight > 0 && node.scrollTop + node.clientHeight >= node.scrollHeight - 4) {
      setReadPages(previous => previous.includes(page) ? previous : [...previous, page]);
    }
  };

  useEffect(() => {
    const node = reader.current;
    if (!node) return;
    node.scrollTop = 0;
    const frame = requestAnimationFrame(() => markVisiblePage(node));
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => markVisiblePage(node)) : null;
    observer?.observe(node);
    if (node.firstElementChild) observer?.observe(node.firstElementChild);
    return () => { cancelAnimationFrame(frame); observer?.disconnect(); };
  }, [page, pageCount, language]);

  useEffect(() => { onReadComplete(readComplete); }, [readComplete, onReadComplete]);

  const pageRead = readPages.includes(page);
  const visible = content.sections.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <div className="akbs-registration-consent fixed inset-0 z-[100] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div role="dialog" aria-modal="true" aria-labelledby="akbs-consent-title" className="akbs-consent-dialog">
        <header className="akbs-consent-header">
          <div className="akbs-consent-title">
            <Lock aria-hidden="true" />
            <div><h2 id="akbs-consent-title">{content.title}</h2><p>{version}</p></div>
          </div>
          <button type="button" onClick={onClose} className="akbs-dialog-close" aria-label="Close declaration"><X /></button>
        </header>
        <div className="akbs-consent-toolbar">
          <div className="akbs-consent-bookmarks" aria-label={hindi ? 'घोषणा की प्रगति' : 'Declaration progress'}>
            {Array.from({length: pageCount}, (_, i) => <span key={i} data-active={i === page} data-read={readPages.includes(i)} aria-current={i === page ? 'step' : undefined}>{readPages.includes(i) ? <Check aria-hidden="true" /> : i+1}</span>)}
            <span data-active={confirming} aria-current={confirming ? 'step' : undefined}><Lock aria-hidden="true" /></span>
          </div>
          <span className="akbs-consent-page-label" aria-live="polite">{confirming ? (hindi ? 'सहमति' : 'Confirm consent') : (hindi ? `भाग ${page+1}/${pageCount}` : `Part ${page+1}/${pageCount}`)}</span>
          <select aria-label="Declaration language" value={language} onChange={e => onLanguageChange(e.target.value as Language)}>
            <option value="English">English</option><option value="Hindi">हिंदी</option>
          </select>
        </div>
        <div ref={reader} tabIndex={0} aria-label={confirming ? 'Consent confirmation' : 'Declaration reading area'} onScroll={e => markVisiblePage(e.currentTarget)} className="akbs-registration-consent-body" data-confirming={confirming}>
          {confirming ? (
            <div className="akbs-consent-confirm">
              <h3>{hindi ? 'घोषणा एवं सहमति की पुष्टि' : 'Review and confirm your consent'}</h3>
              <p>{hindi ? 'सभी भाग पढ़ लिए गए हैं। आवेदन जमा करने से पहले दोनों सहमतियाँ चुनें।' : 'All declaration parts have been read. Select both consents before submitting your application.'}</p>
              <label><input type="checkbox" disabled={!readComplete || submitting} checked={termsAccepted} onChange={e => onTermsChange(e.target.checked)} /><span>{content.termsConsent}</span></label>
              <label><input type="checkbox" disabled={!readComplete || submitting} checked={contactAccepted} onChange={e => onContactChange(e.target.checked)} /><span>{content.contactConsent}</span></label>
              <p className="akbs-consent-secure"><Lock aria-hidden="true" />{content.secureText}</p>
            </div>
          ) : (
            <div className="akbs-consent-reading">
              {page === 0 && <p className="akbs-consent-intro">{content.intro}</p>}
              <div className="akbs-consent-sections">
                {visible.map(section => <section key={section.title}>
                  <h3>{section.title}</h3>
                  {section.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
                  {section.bullets && <ul>{section.bullets.map(item => <li key={item}>{item}</li>)}</ul>}
                </section>)}
              </div>
            </div>
          )}
        </div>
        <footer className="akbs-registration-consent-actions">
          {!confirming && !pageRead && <p className="akbs-consent-hint" role="status">{hindi ? 'आगे बढ़ने के लिए इस भाग को अंत तक पढ़ें।' : 'Read to the end of this part to continue.'}</p>}
          {error && <p role="alert" className="akbs-consent-error">{error}</p>}
          <div className="akbs-consent-buttons">
            <button type="button" className="akbs-dialog-secondary" onClick={onClose} disabled={submitting}>{content.cancelButton}</button>
            {page > 0 && <button type="button" className="akbs-dialog-secondary" onClick={() => setPage(previous => previous - 1)} disabled={submitting}><ArrowLeft />{hindi ? 'पीछे' : 'Back'}</button>}
            {confirming ? <button type="button" className="akbs-dialog-primary" disabled={!readComplete || !termsAccepted || !contactAccepted || submitting} onClick={onSubmit}>
              {submitting ? (hindi ? 'जमा हो रहा है…' : 'Submitting…') : (hindi ? 'शर्तें स्वीकार करें एवं आवेदन जमा करें' : 'Accept Terms & Submit Application')}<ArrowRight />
            </button> : <button type="button" className="akbs-dialog-primary" disabled={!pageRead} onClick={() => { if (pageRead) setPage(previous => previous + 1); }}>
              {page === pageCount-1 ? (hindi ? 'सहमति पर जाएँ' : 'Continue to consent') : (hindi ? 'अगला भाग' : 'Next part')}<ArrowRight />
            </button>}
          </div>
        </footer>
      </div>
    </div>
  );
}

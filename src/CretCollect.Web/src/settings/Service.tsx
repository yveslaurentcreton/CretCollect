import { useEffect, useState } from 'react';
import { api, type LookupService } from '../api';
import { isInstalled, useInstallOffer } from '../install';
import { Icon } from '../parts/Icon';
import { Progress } from '../parts/Progress';
import { Rows } from '../parts/Rows';
import { useTexts } from '../texts';

// Whether CretProduct answers, and how much of its day is used.
export function LookupSettings() {
  const t = useTexts();
  const [service, setService] = useState<LookupService | null>(null);
  useEffect(() => {
    let isCurrent = true;
    api.lookupService().then(
      (loaded) => isCurrent && setService(loaded),
      () => undefined,
    );
    return () => {
      isCurrent = false;
    };
  }, []);
  const status = service?.status;
  const isReady = status?.hasProvider === true;
  const text = service === null ? '…' : !service.isOn ? t.lookupsOff : !status ? t.lookupsAway : isReady ? t.lookupsReady(status.version) : t.lookupsNoProvider;
  return (
    <Rows title={t.lookups}>
      <li>
        {isReady ? <Progress isDone /> : service !== null && <Icon name="notice" />}
        <span>
          {text}
          {status && <small>{t.lookupsToday(status.lookupsToday, status.maximumPerDay)}</small>}
        </span>
      </li>
    </Rows>
  );
}

export function PhoneSettings() {
  const t = useTexts();
  const install = useInstallOffer();
  return (
    <Rows title={t.onYourPhone}>
      <li>
        {isInstalled() && <Progress isDone />}
        <span>{isInstalled() ? t.isInstalled : window.isSecureContext ? t.installHow : t.installNeedsHttps}</span>
        {install && (
          <button type="button" className="tool" onClick={install}>
            {t.install}
          </button>
        )}
      </li>
    </Rows>
  );
}

export function DataSettings() {
  const t = useTexts();

  // A spreadsheet that writes 7,50 expects semicolons between the columns.
  const hasDecimalComma = (1.5).toLocaleString(navigator.language).includes(',');
  return (
    <Rows title={t.download}>
      <li>
        <span>
          {t.asTable}
          <small>{t.asTableHint}</small>
        </span>
        <a className="tool" href={`/api/export/collection.csv${hasDecimalComma ? '?separator=;' : ''}`} download aria-label={`${t.asTable} (CSV)`}>
          <Icon name="file" />
          CSV
        </a>
      </li>
      <li>
        <span>
          {t.asFile}
          <small>{t.asFileHint}</small>
        </span>
        <a className="tool" href="/api/export/collection.json" download aria-label={`${t.asFile} (JSON)`}>
          <Icon name="file" />
          JSON
        </a>
      </li>
    </Rows>
  );
}
